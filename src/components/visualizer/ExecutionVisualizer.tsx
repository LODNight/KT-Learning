'use client';

import React from 'react';
import { motion, MotionConfig } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  Layers,
  Lightbulb,
  Play,
  Repeat,
  Terminal,
  XCircle,
} from 'lucide-react';
import { formatPyValue, pyTypeName } from '@/engine/python/builtins';
import type { FriendlyError, PyValue, TraceStep } from '@/types/trace';

export interface ExecutionVisualizerProps {
  step: TraceStep | null;
  error?: FriendlyError;
  totalSteps?: number;
  currentStepIndex?: number;
  onJumpToStep?: (index: number) => void;
  lessonNote?: string;
}

type PyTypeLabel =
  | 'int'
  | 'float'
  | 'str'
  | 'bool'
  | 'list'
  | 'dict'
  | 'tuple'
  | 'set'
  | 'object'
  | 'None';

const TYPE_BADGE_STYLES: Record<PyTypeLabel, string> = {
  int: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]/25',
  float:
    'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]/25',
  str: 'bg-[var(--accent-amber-soft)] text-amber-800 [[data-theme=dark]_&]:text-[var(--accent-amber)] border-[var(--accent-amber)]/30',
  bool: 'bg-[var(--accent-emerald-soft)] text-emerald-800 [[data-theme=dark]_&]:text-[var(--accent-emerald)] border-[var(--accent-emerald)]/30',
  list: 'bg-[#8B5CF6]/15 text-[#6D28D9] [[data-theme=dark]_&]:text-[#A78BFA] border-[#8B5CF6]/30',
  dict: 'bg-[#6366F1]/15 text-[#4338CA] [[data-theme=dark]_&]:text-[#818CF8] border-[#6366F1]/30',
  tuple: 'bg-[#06B6D4]/15 text-[#0E7490] [[data-theme=dark]_&]:text-[#22D3EE] border-[#06B6D4]/30',
  set: 'bg-[#14B8A6]/15 text-[#0F766E] [[data-theme=dark]_&]:text-[#2DD4BF] border-[#14B8A6]/30',
  object: 'bg-[#A855F7]/15 text-[#7E22CE] [[data-theme=dark]_&]:text-[#C084FC] border-[#A855F7]/30',
  None: 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

function getPyTypeLabel(value: PyValue): PyTypeLabel {
  const name = pyTypeName(value);
  return name in TYPE_BADGE_STYLES ? (name as PyTypeLabel) : 'None';
}

interface VariableGroupProps {
  title: string;
  scope: 'global' | 'local';
  entries: Array<[string, PyValue]>;
  changedSet: Set<string>;
}

function VariableGroup({ title, scope, entries, changedSet }: VariableGroupProps) {
  if (entries.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
        {title}
      </div>
      <ul className="grid grid-cols-1 gap-1.5">
        {entries.map(([name, value]) => {
          const isChanged = changedSet.has(name);
          const typeLabel = getPyTypeLabel(value);
          const formattedValue = formatPyValue(value);

          return (
            <motion.li
              key={`${scope}-${name}`}
              layout
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              data-testid={`var-item-${scope}-${name}`}
              data-changed={String(isChanged)}
              className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 transition-colors duration-200 ${
                isChanged
                  ? 'bg-[var(--accent-emerald-soft)]/55 ring-1 ring-[var(--accent-emerald)]/60'
                  : 'bg-[var(--bg-subtle)]/75'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-mono text-xs font-semibold text-[var(--text-ink)]">
                  {name}
                </span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${TYPE_BADGE_STYLES[typeLabel]}`}
                >
                  {typeLabel}
                </span>
              </div>
              <motion.span
                key={`${scope}-${name}-${formattedValue}`}
                initial={isChanged ? { scale: 0.88, opacity: 0.5 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                title={formattedValue}
                className="max-w-[50%] truncate font-mono text-xs font-medium text-[var(--text-ink)]"
              >
                {formattedValue}
              </motion.span>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Displays the beginner-friendly Vietnamese execution diagram for a Python trace step
 * and/or a friendly Vietnamese runtime/syntax error banner.
 */
export function ExecutionVisualizer({
  step,
  error,
  totalSteps = 0,
  currentStepIndex,
  onJumpToStep,
  lessonNote,
}: ExecutionVisualizerProps) {
  const changedSet = new Set(step?.changedVars ?? []);
  const globalEntries = step ? Object.entries(step.variables.global) : [];
  const localEntries = step?.variables.local
    ? Object.entries(step.variables.local)
    : [];
  const hasVariables = globalEntries.length > 0 || localEntries.length > 0;
  const activeStepIdx = currentStepIndex ?? step?.stepIndex ?? 0;
  const showStepper = totalSteps > 1 && Boolean(onJumpToStep);

  return (
    <MotionConfig reducedMotion="user">
    <section
      data-testid="execution-visualizer"
      aria-label="Sơ đồ thực thi từng bước"
      className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-sm divide-y divide-[var(--border-subtle)]"
    >
      {error && (
        <div
          role="alert"
          className="bg-[var(--accent-rose-soft)] p-3.5 text-[var(--text-ink)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-rose)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[var(--accent-rose)] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                  Dòng {error.line}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wide text-rose-800 [[data-theme=dark]_&]:text-[var(--accent-rose)]">
                  Cần sửa lỗi nhỏ
                </span>
              </div>
              <p className="text-sm font-medium leading-relaxed text-[var(--text-ink)]">
                {error.messageVi}
              </p>
              {error.hintVi && (
                <div className="flex items-start gap-1.5 rounded-lg border border-[var(--accent-amber)]/35 bg-[var(--bg-elevated)]/85 px-2.5 py-2 text-xs text-[var(--text-muted)]">
                  <Lightbulb
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]"
                    aria-hidden="true"
                  />
                  <span>{error.hintVi}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!step && !error && (
        <div className="flex flex-col items-center justify-center gap-2 bg-[var(--bg-subtle)]/40 px-4 py-8 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
            <Play className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[var(--text-ink)]">
            Sẵn sàng quan sát chương trình chạy
          </p>
          <p className="max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
            Nhấn <strong className="font-semibold text-[var(--text-ink)]">Chạy</strong> hoặc{' '}
            <strong className="font-semibold text-[var(--text-ink)]">Bước tiếp</strong> để xem
            từng dòng lệnh giải thích bằng tiếng Việt, giá trị biến và kết quả in ra.
          </p>
        </div>
      )}

      {step && (
        <>
          {/* 0. Interactive Stepper */}
          {showStepper && onJumpToStep && (
            <nav
              data-testid="execution-stepper"
              aria-label="Tiến trình các bước thực thi"
              className="flex items-center gap-2.5 bg-[var(--bg-surface)]/65 px-4 py-2.5"
            >
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Tiến trình
              </span>
              <ol className="flex flex-1 items-center gap-1 overflow-x-auto py-0.5">
                {Array.from({ length: totalSteps }, (_, idx) => {
                  const isCurrent = idx === activeStepIdx;
                  const isPast = idx < activeStepIdx;
                  return (
                    <li key={idx} className="flex shrink-0 items-center">
                      <button
                        type="button"
                        data-testid={`stepper-step-${idx + 1}`}
                        aria-label={`Nhảy tới bước ${idx + 1}`}
                        aria-current={isCurrent ? 'step' : undefined}
                        onClick={() => onJumpToStep(idx)}
                        className={`relative flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold transition-colors duration-200 cursor-pointer ${
                          isCurrent
                            ? 'text-white'
                            : isPast
                              ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] hover:brightness-95'
                              : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]'
                        }`}
                      >
                        {isCurrent && (
                          <motion.span
                            layoutId="stepper-active-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                            className="absolute inset-0 rounded-full bg-[var(--accent-blue)] shadow-2xs ring-2 ring-[var(--accent-blue)]/30"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{idx + 1}</span>
                      </button>
                      {idx < totalSteps - 1 && (
                        <span
                          aria-hidden="true"
                          className={`mx-0.5 h-0.5 w-2.5 rounded-full ${
                            isPast ? 'bg-[var(--accent-blue)]/55' : 'bg-[var(--border-subtle)]'
                          }`}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}

          {/* 1. Unified Step Explanation Card */}
          <div
            data-testid="step-explanation-banner"
            className="bg-[var(--accent-blue-soft)]/35 px-4 py-3"
          >
            <motion.div
              key={`step-${step.stepIndex}-${step.line}`}
              initial={{ opacity: 0.35, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-[var(--accent-blue)] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                  Dòng {step.line}
                </span>
                <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
                  Bước {step.stepIndex + 1}
                  {totalSteps > 0 ? ` / ${totalSteps}` : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {step.conditionEval && (
                  <span
                    data-testid="condition-eval-pill"
                    data-result={String(step.conditionEval.result)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      step.conditionEval.result
                        ? 'border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)] text-emerald-800 [[data-theme=dark]_&]:text-[var(--accent-emerald)]'
                        : 'border-[var(--accent-rose)]/35 bg-[var(--accent-rose-soft)] text-rose-800 [[data-theme=dark]_&]:text-[var(--accent-rose)]'
                    }`}
                  >
                    {step.conditionEval.result ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <code className="font-mono text-[11px]">
                      {step.conditionEval.expr}
                    </code>
                    <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{step.conditionEval.result ? 'Đúng ✓' : 'Sai ✗'}</span>
                  </span>
                )}

                {step.loopInfo && (
                  <span
                    data-testid="loop-info-badge"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-xs font-semibold text-amber-900 [[data-theme=dark]_&]:text-[var(--accent-amber)]"
                  >
                    <Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <code className="font-mono text-[11px]">{step.loopInfo.label}</code>
                    <span>
                      • Lần {step.loopInfo.iteration}
                      {step.loopInfo.total !== undefined ? `/${step.loopInfo.total}` : ''}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm font-medium leading-relaxed text-[var(--text-ink)]">
              {step.explanationVi}
            </p>

            {lessonNote && (
              <div
                data-testid="lesson-line-explanation"
                className="mt-2 flex items-start gap-1.5 border-t border-[var(--accent-blue)]/20 pt-2 text-xs leading-relaxed text-[var(--text-muted)]"
              >
                <Lightbulb
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]"
                  aria-hidden="true"
                />
                <span>{lessonNote}</span>
              </div>
            )}
            </motion.div>
          </div>

          {/* 2. Side-by-side Variables & Console Output (clean divider, no nested boxes) */}
          <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] sm:grid-cols-[1.35fr_1fr] sm:divide-x sm:divide-y-0">
            {/* Variable Inspector */}
            <div
              data-testid="variable-inspector"
              className="p-3.5"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Box className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Biến hiện tại
                  </h3>
                </div>
                {step.changedVars.length > 0 && (
                  <span className="truncate text-[11px] font-medium text-[var(--accent-emerald)]">
                    Mới: {step.changedVars.join(', ')}
                  </span>
                )}
              </div>

              {hasVariables ? (
                <div className="space-y-2.5">
                  <VariableGroup
                    title={localEntries.length > 0 ? 'Biến toàn cục' : 'Trong bộ nhớ'}
                    scope="global"
                    entries={globalEntries}
                    changedSet={changedSet}
                  />
                  <VariableGroup
                    title="Biến cục bộ (trong hàm)"
                    scope="local"
                    entries={localEntries}
                    changedSet={changedSet}
                  />
                </div>
              ) : (
                <p className="text-xs italic text-[var(--text-subtle)]">
                  Chưa có biến nào được tạo ở bước này.
                </p>
              )}
            </div>

            {/* Console Output */}
            <div
              data-testid="console-output-section"
              className="flex flex-col bg-[var(--bg-surface)]/35 p-3.5"
            >
              <div className="mb-2 flex items-center gap-1.5">
                <Terminal className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Kết quả in
                </h3>
              </div>

              {step.output.length > 0 ? (
                <pre className="max-h-40 flex-1 overflow-y-auto rounded-lg bg-[var(--bg-subtle)]/90 px-3 py-2 font-mono text-xs leading-relaxed text-[var(--text-ink)]">
                  {step.output.map((line, idx) => (
                    <motion.div
                      key={`${idx}-${line}`}
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {line || '\u00A0'}
                    </motion.div>
                  ))}
                </pre>
              ) : (
                <p className="font-mono text-xs italic text-[var(--text-subtle)]">
                  Chưa có kết quả in (dùng print(...) để hiển thị).
                </p>
              )}
            </div>
          </div>

          {/* 3. Call Stack (Ngăn xếp hàm) */}
          {step.callStack.length > 0 && (
            <div
              data-testid="call-stack-section"
              className="bg-[var(--bg-surface)]/45 p-3.5"
            >
              <div className="mb-2 flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Ngăn xếp hàm
                </h3>
              </div>
              <ol className="space-y-1.5">
                {[...step.callStack].reverse().map((frame, idx) => {
                  const isActiveFrame = idx === 0;
                  const argPairs = Object.entries(frame.args).map(
                    ([k, v]) => `${k}=${formatPyValue(v)}`
                  );
                  return (
                    <li
                      key={`${frame.functionName}-${frame.callLine}-${idx}`}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                        isActiveFrame
                          ? 'border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)]/50'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60'
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold text-[var(--text-ink)]">
                        {frame.functionName}({argPairs.join(', ')})
                      </span>
                      <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        Dòng {frame.callLine}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
    </MotionConfig>
  );
}
