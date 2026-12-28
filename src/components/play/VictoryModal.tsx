'use client';

import React, { useEffect, useId } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Code2,
  Footprints,
  RotateCcw,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import type { EvaluationResult } from '@/engine/evaluator';
import type { LevelSpec } from '@/types/content';

export interface VictoryModalProps {
  isOpen: boolean;
  evaluation: EvaluationResult | null;
  level: LevelSpec;
  nextLevelHref: string | null;
  onReplay: () => void;
  onClose: () => void;
}

export function VictoryModal({
  isOpen,
  evaluation,
  level,
  nextLevelHref,
  onReplay,
  onClose,
}: VictoryModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !evaluation) {
    return null;
  }

  const exceededPar =
    evaluation.effectiveLines > level.starThresholds.parLines ||
    evaluation.stepCount > level.starThresholds.maxSteps;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        data-testid="victory-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 text-[var(--text-ink)] shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo hoàn thành"
          className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-ink)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] shadow-xs">
            <Trophy className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-emerald)]">
            Hoàn thành màn chơi!
          </p>
          <h2 id={titleId} className="mt-1 text-xl font-extrabold tracking-tight">
            {level.title}
          </h2>

          <div
            data-testid="victory-stars"
            data-stars={evaluation.stars}
            aria-label={`Đạt ${evaluation.stars}/3 sao`}
            className="mt-4 flex items-center justify-center gap-2"
          >
            {[1, 2, 3].map((idx) => {
              const filled = idx <= evaluation.stars;
              return (
                <Star
                  key={idx}
                  data-filled={String(filled)}
                  className={`h-9 w-9 transition ${
                    filled
                      ? 'fill-[var(--accent-amber)] text-[var(--accent-amber)] drop-shadow-xs'
                      : 'text-[var(--border-strong)]'
                  }`}
                  aria-hidden="true"
                />
              );
            })}
          </div>
          <p className="mt-1.5 text-sm font-bold text-[var(--accent-amber)]">
            Đạt {evaluation.stars}/3 sao
          </p>

          <div className="mt-5 grid w-full grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden="true" />
                <span>Số dòng lệnh</span>
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-[var(--text-ink)]">
                {evaluation.effectiveLines}
                <span className="ml-1 text-xs font-medium text-[var(--text-subtle)]">
                  / chuẩn {level.starThresholds.parLines}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Footprints className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
                <span>Số bước chạy</span>
              </div>
              <div className="mt-1 font-mono text-lg font-extrabold text-[var(--text-ink)]">
                {evaluation.stepCount}
                <span className="ml-1 text-xs font-medium text-[var(--text-subtle)]">
                  / tối đa {level.starThresholds.maxSteps}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
            {evaluation.stars === 3
              ? 'Xuất sắc! Bạn đã giải màn chơi ngắn gọn và không cần gợi ý.'
              : exceededPar
                ? `Thử tối ưu dưới ${level.starThresholds.parLines} dòng và ${level.starThresholds.maxSteps} bước để nhận thêm sao!`
                : 'Thử giải lại không dùng gợi ý để giành trọn 3 sao!'}
          </p>

          <div className="mt-5 flex w-full flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Chơi lại</span>
            </button>

            {nextLevelHref ? (
              <Link
                href={nextLevelHref}
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-105"
              >
                <span>Màn tiếp theo</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href="/play"
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-emerald)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-105"
              >
                <span>Về bản đồ màn chơi</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
