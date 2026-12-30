'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, History, Lightbulb, X } from 'lucide-react';
import type { FriendlyError, TraceStep } from '@/types/trace';

export interface StepHistoryBarProps {
  steps: TraceStep[];
  currentStepIndex: number;
  onJumpToStep: (index: number) => void;
  error?: FriendlyError;
  lessonNote?: string;
}

/**
 * Compact floating overlay pinned to the bottom of the 2.5D Model pane.
 * Replaces the bulky inline Stepper block with a sleek <select> history layer +
 * current step explanation (or error banner).
 */
export function StepHistoryBar({
  steps,
  currentStepIndex,
  onJumpToStep,
  error,
  lessonNote,
}: StepHistoryBarProps) {
  const totalSteps = steps.length;
  const currentStep =
    totalSteps > 0 ? steps[Math.min(Math.max(currentStepIndex, 0), totalSteps - 1)] : null;

  if (!currentStep && !error) {
    return null;
  }

  return (
    <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-20 flex flex-col gap-2">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-rose)]/45 bg-[var(--accent-rose-soft)]/95 px-3.5 py-2.5 text-xs text-[var(--text-ink)] shadow-md backdrop-blur-md"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-rose)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-[var(--accent-rose)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  Dòng {error.line}
                </span>
                <span className="font-semibold text-[var(--text-ink)]">
                  {error.messageVi}
                </span>
              </div>
              {error.hintVi && (
                <p className="text-[11px] text-[var(--text-muted)]">{error.hintVi}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {currentStep && (
        <div
          data-testid="step-explanation-banner"
          className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/94 px-3.5 py-2.5 shadow-md backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Step History Select Layer */}
            <label className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--accent-blue)]/35 bg-[var(--accent-blue-soft)]/70 px-2 py-1 text-xs font-semibold text-[var(--accent-blue)]">
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only">Lịch sử bước chạy</span>
              <select
                data-testid="step-history-select"
                aria-label="Lịch sử bước chạy"
                value={currentStepIndex}
                onChange={(e) => onJumpToStep(Number(e.target.value))}
                className="max-w-[190px] cursor-pointer bg-transparent font-mono text-xs font-bold text-[var(--accent-blue)] focus:outline-none sm:max-w-[230px]"
              >
                {steps.map((s, idx) => (
                  <option
                    key={s.stepIndex}
                    value={idx}
                    className="bg-[var(--bg-elevated)] text-[var(--text-ink)]"
                  >
                    {`Bước ${idx + 1}/${totalSteps} (Dòng ${s.line}): ${s.explanationVi.slice(0, 48)}${s.explanationVi.length > 48 ? '…' : ''}`}
                  </option>
                ))}
              </select>
            </label>

            <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-[var(--text-ink)] sm:text-sm">
              {currentStep.explanationVi}
            </p>
          </div>

          {lessonNote && (
            <div
              data-testid="lesson-line-explanation"
              className="mt-1.5 flex items-start gap-1.5 border-t border-[var(--border-subtle)] pt-1.5 text-xs text-[var(--text-muted)]"
            >
              <Lightbulb
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]"
                aria-hidden="true"
              />
              <span>{lessonNote}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface FocusLayerPopoverProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  widthClass?: string;
}

/**
 * Floating layer popover anchored under the slim 48px Focus Header.
 * Keeps Mission, Hints, and Variables/Console accessible without crowding the 2 panes.
 */
export function FocusLayerPopover({
  isOpen,
  title,
  onClose,
  children,
  widthClass = 'w-[min(92vw,440px)]',
}: FocusLayerPopoverProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="focus-layer-popover"
      role="dialog"
      aria-label={title}
      className={`absolute top-14 right-3 z-40 max-h-[calc(100dvh-4.5rem)] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 shadow-xl ${widthClass}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng"
          className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {children}
    </div>
  );
}
