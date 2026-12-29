'use client';

import React, { useEffect, useRef } from 'react';
import { python } from '@codemirror/lang-python';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import {
  Annotation,
  Compartment,
  EditorState,
  RangeSetBuilder,
  type Extension,
  type Text,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  GutterMarker,
  gutter,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { EditorMode } from '@/types/content';

export interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  activeLine?: number | null;
  errorLine?: number | null;
  mode?: EditorMode;
  lockedLines?: number[];
  theme?: 'light' | 'dark';
  readOnly?: boolean;
}

/**
 * Checks whether an edit spanning 1-based inclusive lines [startLine, endLine]
 * is permitted given a list of 1-based locked line numbers.
 */
export function canEditRange(
  lockedLines: number[],
  startLine: number,
  endLine: number
): boolean {
  if (lockedLines.length === 0) {
    return true;
  }
  const minLine = Math.min(startLine, endLine);
  const maxLine = Math.max(startLine, endLine);
  return lockedLines.every((line) => line < minLine || line > maxLine);
}

const externalSyncAnnotation = Annotation.define<boolean>();

class LockGutterMarker extends GutterMarker {
  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'cm-lock-indicator';
    span.title = 'Dòng cố định';
    span.setAttribute('aria-label', 'Dòng cố định');
    span.innerHTML =
      '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
    return span;
  }
}

const lockGutterMarker = new LockGutterMarker();

function buildLineDecorations(
  doc: Text,
  activeLine: number | null,
  errorLine: number | null,
  lockedLines: number[]
) {
  const lineClasses = new Map<number, string[]>();

  const addClass = (lineNumber: number | null | undefined, cls: string) => {
    if (!lineNumber || lineNumber < 1 || lineNumber > doc.lines) {
      return;
    }
    const existing = lineClasses.get(lineNumber);
    if (existing) {
      existing.push(cls);
    } else {
      lineClasses.set(lineNumber, [cls]);
    }
  };

  for (const locked of lockedLines) {
    addClass(locked, 'cm-locked-line');
  }
  addClass(activeLine, 'cm-active-exec-line');
  addClass(errorLine, 'cm-error-line');

  const builder = new RangeSetBuilder<Decoration>();
  const sortedLines = Array.from(lineClasses.keys()).sort((a, b) => a - b);

  for (const lineNumber of sortedLines) {
    const classes = lineClasses.get(lineNumber);
    if (!classes || classes.length === 0) {
      continue;
    }
    const line = doc.line(lineNumber);
    builder.add(
      line.from,
      line.from,
      Decoration.line({ attributes: { class: classes.join(' ') } })
    );
  }

  return builder.finish();
}

function buildThemeExtension(theme: 'light' | 'dark'): Extension {
  const isDark = theme === 'dark';

  const editorTheme = EditorView.theme(
    {
      '&': {
        backgroundColor: isDark ? '#1A202C' : '#FFFFFF',
        color: isDark ? '#F1F5F9' : '#1E2430',
        fontFamily: 'var(--font-mono, ui-monospace, monospace)',
        fontSize: '14px',
        lineHeight: '1.6',
        height: '100%',
        minHeight: '168px',
      },
      '.cm-scroller': {
        overflow: 'auto',
        minHeight: '168px',
        fontFamily: 'var(--font-mono, ui-monospace, monospace)',
      },
      '.cm-content': {
        padding: '12px 0',
        caretColor: isDark ? '#60A5FA' : '#3B82F6',
      },
      '.cm-line': {
        padding: '0 14px 0 10px',
        borderLeft: '3px solid transparent',
        transition: 'background-color 220ms ease, border-left-color 220ms ease',
      },
      '.cm-gutters': {
        backgroundColor: isDark ? '#151A24' : '#FAF7F2',
        color: isDark ? '#64748B' : '#7C8596',
        borderRight: `1px solid ${isDark ? '#2A3241' : '#E5DEC9'}`,
        userSelect: 'none',
      },
      '.cm-lineNumbers .cm-gutterElement': {
        padding: '0 8px 0 10px',
        minWidth: '32px',
      },
      '.cm-lock-gutter': {
        width: '20px',
      },
      '.cm-lock-gutter .cm-gutterElement': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 2px',
      },
      '.cm-lock-indicator': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: isDark ? '#64748B' : '#9CA3AF',
        opacity: '0.85',
      },
      '.cm-activeLine': {
        backgroundColor: isDark
          ? 'rgba(148, 163, 184, 0.06)'
          : 'rgba(210, 200, 178, 0.14)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: isDark
          ? 'rgba(148, 163, 184, 0.1)'
          : 'rgba(210, 200, 178, 0.25)',
        color: isDark ? '#E2E8F0' : '#1E2430',
      },
      '.cm-locked-line': {
        backgroundColor: isDark
          ? 'rgba(15, 23, 42, 0.35)'
          : 'rgba(242, 236, 225, 0.65)',
        color: isDark ? 'rgba(241, 245, 249, 0.72)' : 'rgba(30, 36, 48, 0.72)',
      },
      '.cm-active-exec-line': {
        backgroundColor: isDark
          ? 'rgba(59, 130, 246, 0.22)'
          : 'rgba(59, 130, 246, 0.14)',
        borderLeftColor: isDark ? '#60A5FA' : '#3B82F6',
      },
      '.cm-error-line': {
        backgroundColor: isDark
          ? 'rgba(239, 68, 68, 0.22)'
          : 'rgba(239, 68, 68, 0.14)',
        borderLeftColor: isDark ? '#F87171' : '#EF4444',
      },
      '&.cm-focused': {
        outline: 'none',
      },
      '.cm-selectionBackground, ::selection': {
        backgroundColor: isDark
          ? 'rgba(96, 165, 250, 0.28)'
          : 'rgba(59, 130, 246, 0.2)',
      },
    },
    { dark: isDark }
  );

  const highlightStyle = HighlightStyle.define([
    { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword], color: isDark ? '#93C5FD' : '#2563EB', fontWeight: '600' },
    { tag: [tags.string, tags.docString], color: isDark ? '#FCD34D' : '#B45309' },
    { tag: [tags.number, tags.integer, tags.float], color: isDark ? '#6EE7B7' : '#059669' },
    { tag: [tags.bool, tags.null, tags.atom], color: isDark ? '#C4B5FD' : '#7C3AED', fontWeight: '600' },
    { tag: [tags.comment, tags.lineComment], color: isDark ? '#64748B' : '#94A3B8', fontStyle: 'italic' },
    { tag: [tags.function(tags.variableName), tags.macroName], color: isDark ? '#38BDF8' : '#0284C7' },
    { tag: [tags.operator, tags.arithmeticOperator], color: isDark ? '#CBD5E1' : '#475569' },
  ]);

  return [editorTheme, syntaxHighlighting(highlightStyle)];
}

function buildLockExtension(mode: EditorMode, lockedLines: number[]): Extension {
  const isFillBlank = mode === 'fill-blank' && lockedLines.length > 0;
  if (!isFillBlank) {
    return [];
  }

  const lockedSet = new Set(lockedLines);

  const filter = EditorState.transactionFilter.of((tr) => {
    if (!tr.docChanged || tr.annotation(externalSyncAnnotation)) {
      return tr;
    }

    let allowed = true;
    tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
      if (!allowed) {
        return;
      }
      if (inserted.lines > 1) {
        allowed = false;
        return;
      }
      const startLine = tr.startState.doc.lineAt(fromA).number;
      const endLine = tr.startState.doc.lineAt(toA).number;
      if (!canEditRange(lockedLines, startLine, endLine)) {
        allowed = false;
      }
    });

    return allowed ? tr : [];
  });

  const lockGutter = gutter({
    class: 'cm-lock-gutter',
    lineMarker(view, line) {
      const lineNum = view.state.doc.lineAt(line.from).number;
      return lockedSet.has(lineNum) ? lockGutterMarker : null;
    },
  });

  return [filter, lockGutter];
}

function buildDecorationsExtension(
  activeLine: number | null,
  errorLine: number | null,
  mode: EditorMode,
  lockedLines: number[]
): Extension {
  const activeLocked = mode === 'fill-blank' ? lockedLines : [];
  return EditorView.decorations.compute(['doc'], (state) =>
    buildLineDecorations(state.doc, activeLine, errorLine, activeLocked)
  );
}

export function CodeEditor({
  value,
  onChange,
  activeLine = null,
  errorLine = null,
  mode = 'free',
  lockedLines = [],
  theme = 'light',
  readOnly = false,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const compartmentsRef = useRef<{
    theme: Compartment;
    readOnly: Compartment;
    lock: Compartment;
    decorations: Compartment;
  } | null>(null);

  if (!compartmentsRef.current) {
    compartmentsRef.current = {
      theme: new Compartment(),
      readOnly: new Compartment(),
      lock: new Compartment(),
      decorations: new Compartment(),
    };
  }

  useEffect(() => {
    const host = hostRef.current;
    const compartments = compartmentsRef.current;
    if (!host || !compartments) {
      return;
    }

    const tabKeymap = keymap.of([
      {
        key: 'Tab',
        run(view) {
          if (view.state.readOnly) {
            return false;
          }
          const { from, to } = view.state.selection.main;
          view.dispatch({
            changes: { from, to, insert: '    ' },
            selection: { anchor: from + 4 },
          });
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        compartments.lock.of(buildLockExtension(mode, lockedLines)),
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        bracketMatching(),
        indentUnit.of('    '),
        indentOnInput(),
        tabKeymap,
        python(),
        compartments.theme.of(buildThemeExtension(theme)),
        compartments.readOnly.of([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
        compartments.decorations.of(
          buildDecorationsExtension(activeLine, errorLine, mode, lockedLines)
        ),
        EditorView.contentAttributes.of({
          'aria-label': 'Trình soạn thảo mã Python',
        }),
        EditorView.updateListener.of((update) => {
          if (
            update.docChanged &&
            !update.transactions.some((tr) =>
              tr.annotation(externalSyncAnnotation)
            )
          ) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; prop updates are synced via compartments and external transactions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) {
      return;
    }
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
        annotations: externalSyncAnnotation.of(true),
      });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    const compartments = compartmentsRef.current;
    if (!view || !compartments) {
      return;
    }
    view.dispatch({
      effects: compartments.theme.reconfigure(buildThemeExtension(theme)),
    });
  }, [theme]);

  useEffect(() => {
    const view = viewRef.current;
    const compartments = compartmentsRef.current;
    if (!view || !compartments) {
      return;
    }
    view.dispatch({
      effects: compartments.readOnly.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
  }, [readOnly]);

  const lockedKey = lockedLines.join(',');

  useEffect(() => {
    const view = viewRef.current;
    const compartments = compartmentsRef.current;
    if (!view || !compartments) {
      return;
    }
    view.dispatch({
      effects: [
        compartments.lock.reconfigure(buildLockExtension(mode, lockedLines)),
        compartments.decorations.reconfigure(
          buildDecorationsExtension(activeLine, errorLine, mode, lockedLines)
        ),
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, lockedKey, activeLine, errorLine]);

  return (
    <div
      data-testid="code-editor"
      data-mode={mode}
      data-theme={theme}
      data-readonly={readOnly ? 'true' : 'false'}
      className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-sm transition-colors"
    >
      <div ref={hostRef} className="min-h-[168px] w-full" />
    </div>
  );
}
