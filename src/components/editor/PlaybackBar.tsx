'use client';

import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Zap,
} from 'lucide-react';

export type PlaybackSpeed = 0.5 | 1 | 1.5 | 2;

export interface PlaybackBarProps {
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onRun: () => void;
  onReset: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [0.5, 1, 1.5, 2];

export function PlaybackBar({
  currentStep,
  totalSteps,
  isPlaying,
  speed,
  onRun,
  onReset,
  onStepBack,
  onStepForward,
  onTogglePlay,
  onSpeedChange,
}: PlaybackBarProps) {
  const isAtStart = currentStep <= 0;
  const isAtEnd = totalSteps === 0 || currentStep >= totalSteps - 1;
  const displayStep =
    totalSteps === 0 ? 0 : Math.min(Math.max(currentStep + 1, 1), totalSteps);

  return (
    <div
      data-testid="playback-bar"
      role="toolbar"
      aria-label="Điều khiển chạy mô phỏng"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onRun}
          aria-label="Chạy"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 text-sm font-semibold text-white shadow-xs transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)] cursor-pointer"
        >
          <Zap className="h-4 w-4" aria-hidden="true" />
          <span>Chạy</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          aria-label="Về đầu"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-ink)] transition hover:border-[var(--border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Về đầu</span>
        </button>

        <div className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

        <button
          type="button"
          onClick={onStepBack}
          disabled={isAtStart}
          aria-label="Lùi 1 bước"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)] cursor-pointer"
        >
          <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lùi 1 bước</span>
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={
            isPlaying ? 'Tạm dừng' : isAtEnd && totalSteps > 0 ? 'Phát lại' : 'Tiếp tục'
          }
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-emerald-soft)] px-2.5 py-1.5 text-xs font-semibold text-emerald-700 [[data-theme=dark]_&]:text-[var(--accent-emerald)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-emerald)] cursor-pointer"
        >
          {isPlaying ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tạm dừng</span>
            </>
          ) : isAtEnd && totalSteps > 0 ? (
            <>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phát lại</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tiếp tục</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onStepForward}
          disabled={isAtEnd}
          aria-label="Bước tiếp"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)] cursor-pointer"
        >
          <span>Bước tiếp</span>
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          data-testid="playback-step-indicator"
          className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--text-muted)]"
        >
          Bước {displayStep} / {totalSteps}
        </span>

        <div
          role="group"
          aria-label="Tốc độ mô phỏng"
          className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
        >
          {SPEED_OPTIONS.map((option) => {
            const active = speed === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onSpeedChange(option)}
                aria-pressed={active}
                className={`rounded-md px-2 py-1 font-mono text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--accent-blue)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {option}x
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
