'use client';

import React, { useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { motion, MotionConfig } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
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
 * OS Visualized-style floating bottom dock spanning the workspace:
 * Left: lesson counter & title (opens nav) | Center: expanding active step pill | Right: < / Next > (morphs to next lesson on last step).
 */
export function LessonStepTimeline({
  steps,
  currentStepIndex,
  onJumpToStep,
  lessonIndex,
  totalLessons,
  lessonTitle,
  onOpenNav,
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
    activeStepLabel && activeStepLabel.length > 26
      ? `${activeStepLabel.slice(0, 25)}…`
      : activeStepLabel;

  return (
    <MotionConfig reducedMotion="user">
      <nav
        data-testid="lesson-step-timeline"
        aria-label="Dòng thời gian các bước trong bài"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 shadow-sm"
      >
        {/* Left: Compact progress badge (Mục lục button already lives in top-left Header) */}
        {lessonIndex && totalLessons ? (
          <div className="hidden shrink-0 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 sm:flex">
            <BookOpen className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="font-mono text-xs font-bold text-[var(--text-ink)] tabular-nums">
              Bài {lessonIndex}/{totalLessons}
            </span>
          </div>
        ) : lessonTitle ? (
          <button
            type="button"
            onClick={onOpenNav}
            title="Mở mục lục bài học"
            className="hidden shrink-0 items-center gap-2 rounded-xl px-2 py-1 text-left transition hover:bg-[var(--bg-subtle)] cursor-pointer sm:flex"
          >
            <BookOpen className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="max-w-[160px] truncate text-xs font-bold text-[var(--text-ink)]">
              {lessonTitle}
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              BƯỚC TRONG BÀI
            </span>
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-subtle)]">
              ← → chuyển bước
            </span>
          </div>
        )}

        {/* Center: OS Visualized-style Expanding Step Pills */}
        <div className="flex min-w-0 flex-1 items-center justify-center overflow-hidden">
          {total > 0 ? (
            <ol className="flex max-w-full items-center gap-2 overflow-x-auto py-0.5">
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
                      className={`relative flex h-10 items-center justify-center rounded-xl font-mono text-sm font-bold transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)] ${
                        isActive
                          ? 'gap-2 px-3.5 text-white'
                          : isVisited
                            ? 'min-w-11 bg-[var(--accent-blue-soft)] px-3 text-[var(--accent-blue)] hover:brightness-95'
                            : 'min-w-11 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId={`lesson-timeline-active-pill-${pillId}`}
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[var(--accent-blue)] shadow-2xs"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`relative z-10 tabular-nums ${
                          isActive && shortActiveLabel
                            ? 'inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-white/20 px-1.5 text-xs font-bold text-white'
                            : ''
                        }`}
                      >
                        {idx + 1}
                      </span>
                      {isActive && shortActiveLabel && (
                        <span className="relative z-10 hidden max-w-[230px] truncate text-sm font-semibold text-white sm:inline">
                          {shortActiveLabel}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-[var(--text-subtle)]">
              Nhấn Chạy để hiển thị từng bước thực thi.
            </p>
          )}
        </div>

        {/* Right: Step count or "< Trước" / "Tiếp >" dock buttons */}
        {hasDockNav ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label="Bước trước"
              title="Bước trước (←)"
              onClick={onStepBack}
              disabled={isAtStart}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-sm font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Trước</span>
            </button>

            {!isAtLastStep && total > 0 ? (
              <button
                type="button"
                data-testid="dock-next-btn"
                title="Bước tiếp theo (→)"
                onClick={onStepForward}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 text-sm font-bold text-white shadow-2xs transition hover:brightness-110 cursor-pointer"
              >
                <span>Tiếp</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : isAtLastStep && nextLessonHref ? (
              <>
                {nextLevelHref && (
                  <Link
                    href={nextLevelHref}
                    className="hidden h-10 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--accent-emerald)] transition hover:border-[var(--accent-emerald)] md:inline-flex"
                  >
                    <span>Thực chiến</span>
                  </Link>
                )}
                <Link
                  href={nextLessonHref.href}
                  data-testid="dock-next-lesson"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 text-sm font-bold text-white shadow-2xs transition hover:brightness-110"
                >
                  <span>{nextLessonHref.label}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </>
            ) : isAtLastStep && nextLevelHref ? (
              <Link
                href={nextLevelHref}
                data-testid="dock-next-lesson"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-emerald)] px-4 text-sm font-bold text-white shadow-2xs transition hover:brightness-110"
              >
                <span>Thực chiến</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex h-10 items-center gap-1 rounded-xl bg-[var(--bg-subtle)] px-4 text-sm font-bold text-[var(--text-subtle)] cursor-not-allowed"
              >
                <span>Hoàn tất</span>
              </button>
            )}
          </div>
        ) : (
          <span className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--text-muted)] tabular-nums">
            {total > 0 ? `Bước ${active + 1} / ${total}` : 'Bước 0 / 0'}
          </span>
        )}
      </nav>
    </MotionConfig>
  );
}
