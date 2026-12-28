'use client';

import React from 'react';
import { Lightbulb } from 'lucide-react';

export interface HintDrawerProps {
  hintsVi: string[];
  revealedCount: number;
  onRevealNext: () => void;
}

export function HintDrawer({
  hintsVi,
  revealedCount,
  onRevealNext,
}: HintDrawerProps) {
  const totalHints = hintsVi.length;
  const clampedCount = Math.min(Math.max(revealedCount, 0), totalHints);
  const allRevealed = totalHints === 0 || clampedCount >= totalHints;
  const visibleHints = hintsVi.slice(0, clampedCount);

  return (
    <section
      data-testid="hint-drawer"
      aria-label="Ngăn gợi ý theo cấp độ"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-ink)]">
            <Lightbulb
              className="h-4 w-4 text-[var(--accent-amber)]"
              aria-hidden="true"
            />
            <span>Gợi ý theo cấp độ</span>
            <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
              {clampedCount}/{totalHints}
            </span>
          </div>
          {!allRevealed && (
            <p className="text-[11px] text-[var(--text-subtle)]">
              Mở gợi ý sẽ trừ tối đa 1 sao khi hoàn thành màn chơi.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onRevealNext}
          disabled={allRevealed}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 [[data-theme=dark]_&]:text-[var(--accent-amber)] cursor-pointer"
        >
          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {allRevealed
              ? totalHints === 0
                ? 'Không có gợi ý'
                : 'Đã mở hết gợi ý'
              : clampedCount === 0
                ? 'Gợi ý'
                : 'Gợi ý tiếp theo'}
          </span>
        </button>
      </div>

      {visibleHints.length > 0 && (
        <ol className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
          {visibleHints.map((hint, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 rounded-xl border border-[var(--accent-amber)]/30 bg-[var(--accent-amber-soft)]/45 px-3 py-2 text-xs leading-relaxed text-[var(--text-ink)]"
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber)] text-[11px] font-bold text-white">
                {idx + 1}
              </span>
              <span>{hint}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
