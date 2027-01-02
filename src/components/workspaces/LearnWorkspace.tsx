'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, MotionConfig, type Variants } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  Lightbulb,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { PlaybackSpeed } from '@/components/editor/PlaybackBar';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import { LessonStepTimeline } from '@/components/workspaces/LessonStepTimeline';
import { LiveStateCard } from '@/components/workspaces/LiveStateCard';
import { LESSON_CATALOG } from '@/content/catalog';
import { runPython } from '@/engine/python';
import { formatPyValue } from '@/engine/python/builtins';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { ChapterMeta, LessonGuide, LessonSpec } from '@/types/content';
import type { ExecutionResult, PyValue, TraceEvent, TraceStep } from '@/types/trace';

const CodeEditor = dynamic(
  () => import('@/components/editor/CodeEditor').then((m) => m.CodeEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[180px] flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
        Đang tải khung soạn thảo Python…
      </div>
    ),
  }
);

const LessonNavDrawer = dynamic(
  () =>
    import('@/components/workspaces/LessonNavDrawer').then(
      (m) => m.LessonNavDrawer
    ),
  { ssr: false }
);

export interface LearnWorkspaceProps {
  lesson: LessonSpec;
  chapter?: ChapterMeta;
  guide?: LessonGuide;
  nextLessonHref?: { href: string; label: string } | null;
  nextLevelHref?: string | null;
}

const EVENT_TAG_MAP: Record<TraceEvent, { label: string; badgeClass: string }> = {
  assign: {
    label: 'KHỞI TẠO',
    badgeClass:
      'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]/30',
  },
  call: {
    label: 'GỌI HÀM',
    badgeClass:
      'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/35',
  },
  branch: {
    label: 'ĐIỀU KIỆN',
    badgeClass:
      'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/35',
  },
  loop: {
    label: 'VÒNG LẶP',
    badgeClass:
      'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]/30',
  },
  return: {
    label: 'TRẢ VỀ',
    badgeClass:
      'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/35',
  },
  print: {
    label: 'IN RA',
    badgeClass:
      'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/35',
  },
  world_action: {
    label: 'THỰC THI',
    badgeClass:
      'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]',
  },
};

export interface StepChange {
  mark: '+' | '~' | '−';
  text: string;
}

function mergedVars(step: TraceStep | null): Map<string, PyValue> {
  const map = new Map<string, PyValue>();
  if (!step) return map;
  for (const [k, v] of Object.entries(step.variables.global)) map.set(k, v);
  for (const [k, v] of Object.entries(step.variables.local ?? {})) map.set(k, v);
  return map;
}

function frameLabel(frame: TraceStep['callStack'][number]): string {
  return `${frame.functionName}(${Object.values(frame.args).map(formatPyValue).join(', ')})`;
}

/** "VỪA THAY ĐỔI" diff between two trace steps: new vars (+), updated vars (~), calls, returns, prints. Max 3 rows. */
export function describeStepChanges(prev: TraceStep | null, curr: TraceStep | null): StepChange[] {
  if (!curr) return [];
  const changes: StepChange[] = [];
  const before = mergedVars(prev);
  const after = mergedVars(curr);

  const prevDepth = prev?.callStack.length ?? 0;
  if (curr.callStack.length > prevDepth) {
    changes.push({ mark: '+', text: `Gọi ${frameLabel(curr.callStack[curr.callStack.length - 1])}` });
  } else if (prev && curr.callStack.length < prevDepth) {
    changes.push({ mark: '−', text: `${frameLabel(prev.callStack[prevDepth - 1])} trả về xong` });
  }

  for (const name of curr.changedVars) {
    if (!after.has(name)) continue;
    const next = formatPyValue(after.get(name)!);
    if (!before.has(name)) {
      changes.push({ mark: '+', text: `${name} = ${next}` });
    } else {
      const old = formatPyValue(before.get(name)!);
      changes.push({ mark: '~', text: old === next ? `${name} = ${next}` : `${name}: ${old} → ${next}` });
    }
  }

  if (curr.output.length > (prev?.output.length ?? 0)) {
    changes.push({ mark: '+', text: `In ra: ${curr.output[curr.output.length - 1]}` });
  }

  return changes.slice(0, 3);
}

const NARRATIVE_VARIANTS: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const NARRATIVE_ITEM: Variants = {
  hidden: (dir: number) => ({ opacity: 0, x: dir * 24 }),
  show: { opacity: 1, x: 0, transition: { duration: 0.28, ease: [0.2, 0.7, 0.2, 1] } },
};

const CALLOUT_STYLE = {
  analogy: {
    label: 'Hình dung',
    box: 'border-[var(--accent-blue)]/30 bg-[var(--accent-blue-soft)]/55',
    ink: 'text-[var(--accent-blue)]',
  },
  pitfall: {
    label: 'Lưu ý',
    box: 'border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)]/55',
    ink: 'text-[var(--accent-amber)]',
  },
  machine: {
    label: 'Máy đang làm',
    box: 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70',
    ink: 'text-[var(--text-muted)]',
  },
} as const;

/** Renders lightweight inline `code`, **bold**, and *italic* spans in Vietnamese mentor copy. */
function RichInlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={idx}
              className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[0.9em] font-semibold text-[var(--accent-blue)]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong
              key={idx}
              className="bg-[linear-gradient(transparent_58%,var(--accent-amber-soft)_58%)] px-0.5 font-bold text-[var(--text-ink)]"
            >
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <em key={idx} className="italic">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

export function LearnWorkspace({
  lesson,
  chapter,
  guide,
  nextLessonHref = null,
  nextLevelHref = null,
}: LearnWorkspaceProps) {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const isCompleted = useProgressStore(
    (state) => Boolean(state.progress[lesson.id]?.completed)
  );
  const markLessonCompleted = useProgressStore(
    (state) => state.markLessonCompleted
  );
  const markItemOpened = useProgressStore((state) => state.markItemOpened);
  const flushPendingSync = useProgressStore((state) => state.flushPendingSync);

  // Unified 1-screen Hướng A: auto-trace starterCode on mount at step 0 (paused)
  const [code, setCode] = useState(lesson.starterCode);
  const [execution, setExecution] = useState<ExecutionResult>(() =>
    runPython(lesson.starterCode)
  );
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [isCodeDirty, setIsCodeDirty] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [hasStepped, setHasStepped] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [selectedPredict, setSelectedPredict] = useState<number | null>(null);

  useEffect(() => {
    setSelectedPredict(null);
  }, [lesson.id]);

  useEffect(() => {
    markItemOpened(lesson.id, 'lesson');
  }, [lesson.id, markItemOpened]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSync();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void flushPendingSync();
    };
  }, [flushPendingSync]);

  const steps = execution.steps;
  const totalSteps = steps.length;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(Math.max(currentStepIndex, 0), totalSteps - 1) : 0;
  const currentStep = totalSteps > 0 ? steps[clampedStepIndex] : null;
  const lessonLineNote = currentStep
    ? lesson.lineExplanationsVi[currentStep.line]
    : undefined;

  useEffect(() => {
    if (!isPlaying || totalSteps <= 1) return;
    const intervalMs = Math.round(800 / speed);
    const timer = window.setInterval(() => {
      setHasStepped(true);
      setCurrentStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalSteps, speed]);

  useEffect(() => {
    if (isPlaying && (totalSteps === 0 || currentStepIndex >= totalSteps - 1)) {
      setIsPlaying(false);
    }
  }, [isPlaying, currentStepIndex, totalSteps]);

  // Mark lesson completed when learner steps/plays through to the final step
  useEffect(() => {
    if (
      hasStepped &&
      totalSteps > 0 &&
      clampedStepIndex === totalSteps - 1 &&
      !execution.error
    ) {
      markLessonCompleted(lesson.id);
    }
  }, [
    hasStepped,
    totalSteps,
    clampedStepIndex,
    execution.error,
    lesson.id,
    markLessonCompleted,
  ]);

  const handleRun = () => {
    const result = runPython(code);
    setExecution(result);
    setCurrentStepIndex(0);
    setHasStepped(true);
    setIsPlaying(result.steps.length > 1);
    setIsCodeDirty(false);
    setIsGuideOpen(false);
  };

  const handleCodeChange = (next: string) => {
    setCode(next);
    setIsCodeDirty(true);
    setIsPlaying(false);
  };

  const handleRestoreStarter = () => {
    setCode(lesson.starterCode);
    setExecution(runPython(lesson.starterCode));
    setCurrentStepIndex(0);
    setIsPlaying(false);
    setIsCodeDirty(false);
    setIsGuideOpen(false);
  };

  const handleClearCode = () => {
    setCode('');
    setExecution({ steps: [] });
    setCurrentStepIndex(0);
    setIsPlaying(false);
    setIsCodeDirty(true);
  };

  const handleResetPlayback = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    setIsGuideOpen(false);
    setHasStepped(true);
    setStepDirection(-1);
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    setIsGuideOpen(false);
    setHasStepped(true);
    setStepDirection(1);
    setCurrentStepIndex((prev) =>
      Math.min(Math.max(0, totalSteps - 1), prev + 1)
    );
  }, [totalSteps]);

  const handleJumpToStep = useCallback(
    (index: number) => {
      setIsPlaying(false);
      setIsGuideOpen(false);
      setHasStepped(true);
      if (totalSteps === 0) return;
      const target = Math.min(Math.max(0, index), totalSteps - 1);
      setCurrentStepIndex((prev) => {
        setStepDirection(target >= prev ? 1 : -1);
        return target;
      });
    },
    [totalSteps]
  );

  const handleTogglePlay = () => {
    if (isCodeDirty || totalSteps === 0) {
      handleRun();
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      setHasStepped(true);
      setIsGuideOpen(false);
      if (clampedStepIndex >= totalSteps - 1) setCurrentStepIndex(0);
      setIsPlaying(true);
    }
  };

  // Global keyboard shortcuts: ArrowLeft / ArrowRight to step, Escape to close guide overlay
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isGuideOpen) {
          setIsGuideOpen(false);
        }
        return;
      }

      if (isNavOpen || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
        return;
      }

      const target = e.target;
      const activeEl = document.activeElement;
      const isEditing = Boolean(
        (target instanceof Element &&
          target.closest('.cm-editor, input, textarea, select')) ||
          (activeEl instanceof Element &&
            activeEl.closest('.cm-editor, input, textarea, select'))
      );
      if (isEditing) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isGuideOpen, isNavOpen, handleStepBack, handleStepForward]);

  const eventMeta = currentStep
    ? EVENT_TAG_MAP[currentStep.event] ?? EVENT_TAG_MAP.world_action
    : EVENT_TAG_MAP.world_action;

  const isAtStart = clampedStepIndex <= 0 || totalSteps === 0;
  const isAtLastStep = totalSteps > 0 && clampedStepIndex === totalSteps - 1;
  const SPEED_ORDER: PlaybackSpeed[] = [0.5, 1, 1.5, 2];
  const handleCycleSpeed = () => {
    const idx = SPEED_ORDER.indexOf(speed);
    setSpeed(SPEED_ORDER[(idx + 1) % SPEED_ORDER.length]);
  };

  const narrativeText =
    lessonLineNote ?? currentStep?.explanationVi ?? lesson.goalVi;

  let callout: { kind: keyof typeof CALLOUT_STYLE; text: string } | null = null;
  if (!execution.error) {
    if (clampedStepIndex === 0 && guide?.analogyVi) {
      callout = { kind: 'analogy', text: guide.analogyVi };
    } else if (isAtLastStep && guide?.pitfallVi) {
      callout = { kind: 'pitfall', text: guide.pitfallVi };
    } else if (
      lessonLineNote &&
      currentStep?.explanationVi &&
      lessonLineNote !== currentStep.explanationVi
    ) {
      callout = { kind: 'machine', text: currentStep.explanationVi };
    }
  }

  // Step titles are the executed source line; skipped while the editor holds unrun edits.
  const sourceLines = isCodeDirty ? [] : code.split('\n');
  const lineText = (line?: number) => (line ? sourceLines[line - 1]?.trim() ?? '' : '');
  const stepTitle = lineText(currentStep?.line);
  const stepChanges = describeStepChanges(
    clampedStepIndex > 0 ? steps[clampedStepIndex - 1] : null,
    currentStep
  );
  const lessonCatalogIdx = LESSON_CATALOG.findIndex((item) => item.id === lesson.id);
  const lessonNumber = lessonCatalogIdx >= 0 ? lessonCatalogIdx + 1 : undefined;

  return (
    <main className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Slim 48px Focus Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="workspace-nav-toggle"
            onClick={() => setIsNavOpen(true)}
            aria-label="Mở menu chuyển hướng"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
          >
            <Menu className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Mục lục</span>
          </button>

          <Link
            href="/learn"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Lộ trình</span>
          </Link>

          {chapter && (
            <span className="hidden shrink-0 items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-ink)] sm:inline-flex">
              Ch.{chapter.order} • B.{lesson.order}
            </span>
          )}

          <h1 className="truncate text-sm font-bold text-[var(--text-ink)] sm:text-base">
            {lesson.title}
          </h1>

          {isCompleted && (
            <span
              title="Đã hoàn thành"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-emerald)]"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden xl:inline">Hoàn thành</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Chuyển giao diện Sáng / Tối"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:text-[var(--text-ink)] cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {isNavOpen && (
        <LessonNavDrawer
          isOpen={isNavOpen}
          mode="learn"
          currentChapterId={lesson.chapterId}
          currentItemId={lesson.id}
          onClose={() => setIsNavOpen(false)}
        />
      )}

      {/* Unified 2-Column Hướng A Layout (Desktop: 1.32fr Left Stage / 1fr Right Narrative + Code + Live State) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:grid-cols-[1.32fr_1fr] lg:overflow-hidden">
        {/* Left Column: Full-height 2.5D Stage with compact floating playback HUD */}
        <section className="flex min-h-0 min-w-0 flex-col">
          <div className="relative flex min-h-[300px] flex-1 flex-col lg:min-h-0">
            <IsoLabStage
              sceneType={lesson.sceneType}
              visualMode={lesson.visualMode}
              step={currentStep}
              allSteps={steps}
              sourceCode={code}
            />

            {/* Compact floating playback HUD (bottom-right of stage, never collides with top controls) */}
            <div
              data-testid="stage-playback-hud"
              className="absolute right-3 bottom-3 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 p-1.5 shadow-sm backdrop-blur-sm"
            >
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={totalSteps === 0}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--accent-emerald-soft)] px-3 text-xs font-bold text-[var(--accent-emerald)] transition hover:brightness-95 disabled:opacity-45 cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isAtLastStep ? 'Phát lại' : 'Phát'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetPlayback}
                disabled={isAtStart}
                aria-label="Về bước đầu"
                title="Về bước đầu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:text-[var(--text-ink)] disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="speed-cycle-btn"
                onClick={handleCycleSpeed}
                aria-label={`Tốc độ mô phỏng ${speed}x, nhấn để đổi`}
                title="Nhấn để đổi tốc độ (0.5x / 1x / 1.5x / 2x)"
                className="inline-flex h-8 min-w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs font-bold text-[var(--accent-blue)] transition hover:border-[var(--border-strong)] cursor-pointer"
              >
                {speed}x
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Card ① Narrative + Guide Overlay, Card ② Code Editor, Card ③ LiveStateCard */}
        <section className="flex min-h-0 min-w-0 flex-col gap-2.5">
          {/* Card ①: Step Narrative + Absolute Floating Guide Overlay */}
          <div
            data-testid="step-narrative-card"
            className="relative shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 shadow-2xs"
          >
            {/* Header row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.075em] text-[var(--text-muted)] tabular-nums">
                  BƯỚC {clampedStepIndex + 1} / {Math.max(1, totalSteps)}
                </span>
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${eventMeta.badgeClass}`}
                >
                  {eventMeta.label}
                </span>
              </div>

              {guide && (
                <button
                  type="button"
                  onClick={() => setIsGuideOpen((v) => !v)}
                  aria-expanded={isGuideOpen}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    isGuideOpen
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cú pháp · Ý chính · Dự đoán</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      isGuideOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            {/* Body */}
            <div className="mt-2 space-y-2">
              {execution.error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[var(--accent-rose)]/45 bg-[var(--accent-rose-soft)]/70 px-3 py-2 text-xs leading-relaxed text-[var(--text-ink)]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-rose)]"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[var(--accent-rose)]">
                      Dòng {execution.error.line}: {execution.error.messageVi}
                    </p>
                    {execution.error.hintVi && (
                      <p className="text-[var(--text-ink)]">
                        {execution.error.hintVi}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <MotionConfig reducedMotion="user">
                  <motion.div
                    key={`${clampedStepIndex}-${execution.steps.length}`}
                    custom={stepDirection}
                    variants={NARRATIVE_VARIANTS}
                    initial="hidden"
                    animate="show"
                    className="space-y-2.5"
                  >
                    {stepTitle && (
                      <motion.h2
                        custom={stepDirection}
                        variants={NARRATIVE_ITEM}
                        data-testid="step-title"
                        className="flex items-baseline gap-2 text-[15px] font-bold tracking-tight text-[var(--text-ink)]"
                      >
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--text-subtle)] tabular-nums">
                          dòng {currentStep?.line}
                        </span>
                        <code className="truncate font-mono">{stepTitle}</code>
                      </motion.h2>
                    )}

                    <motion.p
                      custom={stepDirection}
                      variants={NARRATIVE_ITEM}
                      className="text-sm leading-relaxed text-[var(--text-ink)]"
                    >
                      <RichInlineText text={narrativeText} />
                    </motion.p>

                    {callout && (
                      <motion.div
                        custom={stepDirection}
                        variants={NARRATIVE_ITEM}
                        data-testid="step-callout"
                        data-kind={callout.kind}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 ${CALLOUT_STYLE[callout.kind].box}`}
                      >
                        {callout.kind === 'analogy' ? (
                          <Sparkles className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CALLOUT_STYLE.analogy.ink}`} aria-hidden="true" />
                        ) : callout.kind === 'pitfall' ? (
                          <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CALLOUT_STYLE.pitfall.ink}`} aria-hidden="true" />
                        ) : (
                          <Lightbulb className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CALLOUT_STYLE.machine.ink}`} aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className={`text-[10px] font-bold uppercase tracking-[0.075em] ${CALLOUT_STYLE[callout.kind].ink}`}>
                            {CALLOUT_STYLE[callout.kind].label}
                          </p>
                          <p className="text-xs leading-relaxed text-[var(--text-ink)]">
                            <RichInlineText text={callout.text} />
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {stepChanges.length > 0 && (
                      <motion.div
                        custom={stepDirection}
                        variants={NARRATIVE_ITEM}
                        data-testid="step-changes"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[0.075em] text-[var(--text-subtle)]">
                          Vừa thay đổi
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {stepChanges.map((change, idx) => (
                            <li key={idx} className="flex items-baseline gap-2 font-mono text-xs text-[var(--text-ink)]">
                              <span
                                aria-hidden="true"
                                className={`w-3 shrink-0 text-center font-bold ${
                                  change.mark === '+'
                                    ? 'text-[var(--accent-emerald)]'
                                    : change.mark === '~'
                                      ? 'text-[var(--accent-amber)]'
                                      : 'text-[var(--accent-rose)]'
                                }`}
                              >
                                {change.mark}
                              </span>
                              <span className="truncate" title={change.text}>
                                {change.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </motion.div>
                </MotionConfig>
              )}
            </div>

            {/* Absolute Floating Guide Overlay (anchored under Card ①; never crushes CodeEditor) */}
            {guide && isGuideOpen && (
              <div
                data-testid="lesson-guide-overlay"
                className="absolute top-full inset-x-0 z-30 mt-1.5 max-h-[55dvh] space-y-3.5 overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 shadow-xl"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--accent-blue)]">
                    {lesson.subtitleVi}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--text-ink)]">
                    {lesson.goalVi}
                  </p>
                </div>

                {/* Syntax Card */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent-emerald)]">
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cú pháp: {guide.syntaxTitleVi}</span>
                  </div>
                  <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 font-mono text-xs leading-5 text-[var(--text-ink)]">
                    <code>{guide.syntaxCode}</code>
                  </pre>
                </div>

                {/* Key Points */}
                <ul className="space-y-1.5">
                  {guide.keyPointsVi.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-ink)] sm:text-[13px]"
                    >
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-blue-soft)] font-mono text-[10px] font-bold text-[var(--accent-blue)]">
                        {idx + 1}
                      </span>
                      <span>
                        <RichInlineText text={point} />
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Pitfall */}
                <div className="flex items-start gap-2 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)]/50 px-3 py-2 text-xs leading-relaxed text-[var(--text-ink)]">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="mr-1">Lưu ý:</strong>
                    <RichInlineText text={guide.pitfallVi} />
                  </span>
                </div>

                {/* Predict Prompt */}
                {guide.predictPrompt && (
                  <div
                    data-testid="lesson-predict-card"
                    className="space-y-2 rounded-xl border border-[var(--accent-blue)]/30 bg-[var(--accent-blue-soft)]/35 p-3"
                  >
                    <p className="text-xs font-bold text-[var(--text-ink)]">
                      <RichInlineText text={guide.predictPrompt.questionVi} />
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {guide.predictPrompt.optionsVi.map((opt, idx) => {
                        const isPicked = selectedPredict === idx;
                        const isCorrect =
                          idx === guide.predictPrompt!.answerIndex;
                        const showResult = selectedPredict !== null;
                        const cls = !showResult
                          ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-ink)] hover:border-[var(--accent-blue)]'
                          : isCorrect
                            ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] font-bold'
                            : isPicked
                              ? 'border-[var(--accent-rose)] bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] opacity-70';
                        return (
                          <button
                            key={idx}
                            type="button"
                            data-testid={`predict-option-${idx}`}
                            aria-pressed={isPicked}
                            onClick={() => setSelectedPredict(idx)}
                            className={`rounded-lg border px-2.5 py-1 text-xs transition cursor-pointer ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {selectedPredict !== null && (
                      <p
                        data-testid="predict-feedback"
                        className="text-xs leading-relaxed text-[var(--text-ink)]"
                      >
                        <strong
                          className={`mr-1 ${
                            selectedPredict === guide.predictPrompt.answerIndex
                              ? 'text-[var(--accent-emerald)]'
                              : 'text-[var(--accent-rose)]'
                          }`}
                        >
                          {selectedPredict === guide.predictPrompt.answerIndex
                            ? 'Chính xác!'
                            : 'Chưa đúng — xem lại:'}
                        </strong>
                        {guide.predictPrompt.explanationVi}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card ②: Code Editor */}
          <div className="flex min-h-[180px] flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Mã Python tương tác
                </h2>
                {isCodeDirty && (
                  <span className="rounded-md bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                    Đã chỉnh sửa — nhấn Chạy
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {(isCodeDirty || totalSteps === 0 || Boolean(execution.error)) && (
                  <button
                    type="button"
                    onClick={handleRun}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-blue)] px-3 py-1 text-xs font-bold text-white shadow-2xs ring-2 ring-[var(--accent-amber)]/60 transition hover:brightness-110 cursor-pointer"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Chạy</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRestoreStarter}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Khôi phục code mẫu</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearCode}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  <span>Xóa trắng</span>
                </button>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col">
              <CodeEditor
                value={code}
                onChange={handleCodeChange}
                activeLine={isCodeDirty ? null : (currentStep?.line ?? null)}
                errorLine={execution.error?.line ?? null}
                mode="free"
                theme={theme}
                spotlightActiveLine={!isCodeDirty}
              />
            </div>
          </div>

          {/* Card ③: Live Execution State */}
          <div className="shrink-0">
            <LiveStateCard step={currentStep} />
          </div>
        </section>
      </div>
      {/* Full-Width OS Visualized-style Floating Bottom Dock */}
      <div className="shrink-0 px-3 pb-3 pt-0">
        <LessonStepTimeline
          steps={steps}
          currentStepIndex={clampedStepIndex}
          onJumpToStep={handleJumpToStep}
          lessonIndex={lessonNumber}
          totalLessons={LESSON_CATALOG.length}
          lessonTitle={lesson.title}
          onOpenNav={() => setIsNavOpen(true)}
          activeStepLabel={
            stepTitle || (currentStep ? `Dòng ${currentStep.line}` : undefined)
          }
          onStepBack={handleStepBack}
          onStepForward={handleStepForward}
          isAtStart={isAtStart}
          isAtLastStep={isAtLastStep}
          nextLessonHref={nextLessonHref}
          nextLevelHref={nextLevelHref}
        />
      </div>
    </main>
  );
}
