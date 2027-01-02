'use client';

import React, { useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { motion, MotionConfig } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TraceStep } from '@/types/trace';

export interface LessonStepTimelineProps {
  steps: TraceStep[];
  currentStepIndex: number;
  onJumpToStep: (index: number) => void;
  lessonIndex?: number;
  totalLessons?: number;
  lessonTitle?: string;
  onOpenNav?: () => void;
  activeStepLabel?: string;
  onStepBack?: () => void;
  onStepForward?: () => void;
  isAtStart?: boolean;
  isAtLastStep?: boolean;
  nextLessonHref?: { href: string; label: string } | null;
  nextLevelHref?: string | null;
}

/**
 * Editorial connected circular step track tucked directly under the 2.5D stage
 * ("TRONG BÀI NÀY" + tactile Eco-Mint active node + compact nav buttons).
 */
export function LessonStepTimeline({
  steps,
  currentStepIndex,
  onJumpToStep,
  lessonIndex,
  totalLessons,
  activeStepLabel,
  onStepBack,
  onStepForward,
  isAtStart = false,
  isAtLastStep = false,
  nextLessonHref = null,
  nextLevelHref = null,
}: LessonStepTimelineProps) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const pillId = useId();
  const total = steps.length;
  const active =
    total > 0 ? Math.min(Math.max(currentStepIndex, 0), total - 1) : 0;

  useEffect(() => {
    if (total === 0) return;
    activeBtnRef.current?.scrollIntoView?.({
      inline: 'nearest',
      block: 'nearest',
    });
  }, [active, total]);

  const hasDockNav = Boolean(onStepBack || onStepForward);
  const shortActiveLabel =
    activeStepLabel && activeStepLabel.length > 22
      ? `${activeStepLabel.slice(0, 21)}…`
      : activeStepLabel;

  return (
    <MotionConfig reducedMotion="user">
      <nav
        data-testid="lesson-step-timeline"
        aria-label="Dòng thời gian các bước trong bài"
        className="flex flex-col gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 shadow-2xs"
      >
        {/* Top Row: Meta label + compact tactile Prev / Next */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.08em] text-[var(--text-subtle)]">
              {hasDockNav ? 'TRONG BÀI NÀY' : 'BƯỚC TRONG BÀI'}
            </span>
            {!hasDockNav && (
              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-subtle)]">
                ← → chuyển bước
              </span>
            )}
            {lessonIndex && totalLessons && (
              <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                Bài {lessonIndex}/{totalLessons}
              </span>
            )}
            <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
              {total > 0 ? `Bước ${active + 1} / ${total}` : 'Bước 0 / 0'}
            </span>
          </div>

          {hasDockNav && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Bước trước"
                title="Bước trước (←)"
                onClick={onStepBack}
                disabled={isAtStart}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--ink-border)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Trước</span>
              </button>

              {!isAtLastStep && total > 0 ? (
                <button
                  type="button"
                  data-testid="dock-next-btn"
                  title="Bước tiếp theo (→)"
                  onClick={onStepForward}
                  className="kt-tactile inline-flex h-8 items-center gap-1 rounded-xl bg-[var(--eco-pill-bg)] px-3 text-xs font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95 cursor-pointer"
                >
                  <span>Tiếp</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : isAtLastStep && nextLessonHref ? (
                <>
                  {nextLevelHref && (
                    <Link
                      href={nextLevelHref}
                      className="hidden h-8 items-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-[var(--accent-emerald)] transition hover:border-[var(--ink-border)] md:inline-flex"
                    >
                      <span>Thực chiến</span>
                    </Link>
                  )}
                  <Link
                    href={nextLessonHref.href}
                    data-testid="dock-next-lesson"
                    className="kt-tactile inline-flex h-8 items-center gap-1 rounded-xl bg-[var(--eco-pill-bg)] px-3 text-xs font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95"
                  >
                    <span>{nextLessonHref.label}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </>
              ) : isAtLastStep && nextLevelHref ? (
                <Link
                  href={nextLevelHref}
                  data-testid="dock-next-lesson"
                  className="kt-tactile inline-flex h-8 items-center gap-1 rounded-xl bg-[var(--eco-pill-bg)] px-3 text-xs font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95"
                >
                  <span>Thực chiến</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex h-8 items-center gap-1 rounded-xl bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-subtle)] cursor-not-allowed"
                >
                  <span>Hoàn tất</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Row: Connected Circular Step Nodes */}
        {total > 0 ? (
          <ol className="flex max-w-full items-center overflow-x-auto pb-0.5 pt-0.5">
            {steps.map((step, idx) => {
              const isActive = idx === active;
              const isVisited = idx < active;
              return (
                <li
                  key={`${step.stepIndex}-${idx}`}
                  className="flex shrink-0 items-center"
                >
                  <button
                    ref={isActive ? activeBtnRef : undefined}
                    type="button"
                    data-testid={`timeline-step-${idx + 1}`}
                    aria-current={isActive ? 'step' : undefined}
                    title={`Bước ${idx + 1} (Dòng ${step.line}): ${step.explanationVi}`}
                    onClick={() => onJumpToStep(idx)}
                    className={`relative flex h-7 min-w-7 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] ${
                      isActive
                        ? 'gap-1.5 px-2.5 text-[var(--eco-pill-ink)]'
                        : isVisited
                          ? 'border border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] hover:brightness-95'
                          : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--ink-border)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={`lesson-timeline-active-pill-${pillId}`}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="kt-tactile absolute inset-0 rounded-full bg-[var(--eco-pill-bg)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 tabular-nums">{idx + 1}</span>
                    {isActive && shortActiveLabel && (
                      <span className="relative z-10 hidden max-w-[155px] truncate text-[10.5px] font-bold sm:inline">
                        {shortActiveLabel}
                      </span>
                    )}
                  </button>

                  {idx < total - 1 && (
                    <span
                      aria-hidden="true"
                      className={`mx-1 h-[1.5px] w-3.5 shrink-0 rounded-full sm:w-5 ${
                        idx < active
                          ? 'bg-[var(--accent-emerald)]/55'
                          : 'bg-[var(--border-strong)]'
                      }`}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-xs text-[var(--text-subtle)]">
            Nhấn Chạy để hiển thị từng bước thực thi.
          </p>
        )}
      </nav>
    </MotionConfig>
  );
}
