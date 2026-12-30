'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCode2,
  Gamepad2,
  Layers,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { CodeEditor } from '@/components/editor/CodeEditor';
import {
  PlaybackBar,
  type PlaybackSpeed,
} from '@/components/editor/PlaybackBar';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import { ExecutionVisualizer } from '@/components/visualizer/ExecutionVisualizer';
import {
  FocusLayerPopover,
  StepHistoryBar,
} from '@/components/workspaces/FocusOverlays';
import { runPython } from '@/engine/python';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { ChapterMeta, LessonSpec } from '@/types/content';
import type { ExecutionResult } from '@/types/trace';

export interface LearnWorkspaceProps {
  lesson: LessonSpec;
  chapter?: ChapterMeta;
  nextLessonHref?: { href: string; label: string } | null;
  nextLevelHref?: string | null;
}

type ActiveLayer = 'goal' | 'inspector' | null;

export function LearnWorkspace({
  lesson,
  chapter,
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

  // Start empty so learners type Python from scratch; they can click "Nạp code mẫu" anytime.
  const [code, setCode] = useState('');
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [activeTab, setActiveTab] = useState<'code' | 'stage'>('code');
  const [activeLayer, setActiveLayer] = useState<ActiveLayer>('goal');

  const steps = execution?.steps ?? [];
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
      setCurrentStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalSteps, speed]);

  useEffect(() => {
    if (isPlaying && (totalSteps === 0 || currentStepIndex >= totalSteps - 1)) {
      setIsPlaying(false);
    }
  }, [isPlaying, currentStepIndex, totalSteps]);

  const handleRun = () => {
    const result = runPython(code);
    setExecution(result);
    setCurrentStepIndex(0);
    setIsPlaying(result.steps.length > 1);
    setActiveLayer(null);
    if (!result.error && result.steps.length > 0) {
      markLessonCompleted(lesson.id);
    }
  };

  const handleLoadSample = () => {
    setCode(lesson.starterCode);
    setExecution(null);
    setCurrentStepIndex(0);
    setIsPlaying(false);
  };

  const handleClearCode = () => {
    setCode('');
    setExecution(null);
    setCurrentStepIndex(0);
    setIsPlaying(false);
  };

  const handleResetPlayback = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  const handleStepBack = () => {
    setIsPlaying(false);
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    setCurrentStepIndex((prev) => Math.min(Math.max(0, totalSteps - 1), prev + 1));
  };

  const handleJumpToStep = (index: number) => {
    setIsPlaying(false);
    if (totalSteps === 0) return;
    setCurrentStepIndex(Math.min(Math.max(0, index), totalSteps - 1));
  };

  const handleTogglePlay = () => {
    if (!execution) {
      handleRun();
      return;
    }
    if (totalSteps === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentStepIndex >= totalSteps - 1) setCurrentStepIndex(0);
      setIsPlaying(true);
    }
  };

  const toggleLayer = (layer: Exclude<ActiveLayer, null>) => {
    setActiveLayer((curr) => (curr === layer ? null : layer));
  };

  return (
    <main className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Slim 48px Focus Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/learn"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Lộ trình</span>
          </Link>

          {chapter && (
            <span
              className="hidden shrink-0 items-center rounded-md px-2 py-0.5 text-[11px] font-bold text-white sm:inline-flex"
              style={{ backgroundColor: chapter.accentColor }}
            >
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
              <span className="hidden md:inline">Hoàn thành</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleLayer('goal')}
            aria-expanded={activeLayer === 'goal'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              activeLayer === 'goal'
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Mục tiêu</span>
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('inspector')}
            aria-expanded={activeLayer === 'inspector'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              activeLayer === 'inspector'
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Biến &amp; Console</span>
          </button>

          {nextLevelHref && (
            <Link
              href={nextLevelHref}
              className="hidden items-center gap-1 rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:brightness-95 md:inline-flex [[data-theme=dark]_&]:text-[var(--accent-amber)]"
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thực chiến</span>
            </Link>
          )}

          {nextLessonHref && (
            <Link
              href={nextLessonHref.href}
              className="hidden items-center gap-1 rounded-lg bg-[var(--accent-blue)] px-2.5 py-1 text-xs font-bold text-white transition hover:brightness-110 lg:inline-flex"
            >
              <span>{nextLessonHref.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}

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

      {/* Floating Popover Layers (Mục tiêu / Biến & Console) */}
      <FocusLayerPopover
        isOpen={activeLayer === 'goal'}
        title="Mục tiêu bài học"
        onClose={() => setActiveLayer(null)}
      >
        <div className="space-y-3 text-sm">
          <p className="text-xs font-semibold text-[var(--accent-blue)]">
            {lesson.subtitleVi}
          </p>
          <p className="leading-relaxed text-[var(--text-ink)]">{lesson.goalVi}</p>
          <p className="text-xs text-[var(--text-muted)]">
            Tự gõ mã Python vào khung bên trái rồi nhấn <strong>Chạy</strong>, hoặc bấm{' '}
            <strong>Nạp code mẫu</strong> để xem mô phỏng 2.5D từng dòng.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {nextLevelHref && (
              <Link
                href={nextLevelHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-3 py-1.5 text-xs font-bold text-amber-800 [[data-theme=dark]_&]:text-[var(--accent-amber)]"
              >
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử thách liên kết</span>
              </Link>
            )}
            {nextLessonHref && (
              <Link
                href={nextLessonHref.href}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 text-xs font-bold text-white"
              >
                <span>{nextLessonHref.label}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </FocusLayerPopover>

      <FocusLayerPopover
        isOpen={activeLayer === 'inspector'}
        title="Biến, Kết quả in & Ngăn xếp"
        onClose={() => setActiveLayer(null)}
        widthClass="w-[min(94vw,520px)]"
      >
        <ExecutionVisualizer
          step={currentStep}
          error={execution?.error}
          totalSteps={totalSteps}
          currentStepIndex={clampedStepIndex}
          onJumpToStep={handleJumpToStep}
          lessonNote={lessonLineNote}
        />
      </FocusLayerPopover>

      {/* Mobile tab switcher */}
      <div
        role="tablist"
        aria-label="Chuyển đổi khung nhìn"
        className="grid shrink-0 grid-cols-2 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'code'}
          aria-controls="learn-pane-code"
          onClick={() => setActiveTab('code')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'code'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-2xs'
              : 'text-[var(--text-muted)]'
          }`}
        >
          Codebase
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'stage'}
          aria-controls="learn-pane-stage"
          onClick={() => setActiveTab('stage')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
            activeTab === 'stage'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-2xs'
              : 'text-[var(--text-muted)]'
          }`}
        >
          Mô hình 2.5D
        </button>
      </div>

      {/* Pure 2-Pane Split Screen: Codebase (Left) | 2.5D Model (Right) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-2">
        {/* Left Pane: 100% Codebase + Compact Playback Toolbar */}
        <section
          id="learn-pane-code"
          className={`${
            activeTab === 'code' ? 'flex' : 'hidden'
          } min-h-0 min-w-0 flex-col gap-2.5 lg:flex`}
        >
          <PlaybackBar
            currentStep={clampedStepIndex}
            totalSteps={totalSteps}
            isPlaying={isPlaying}
            speed={speed}
            onRun={handleRun}
            onReset={handleResetPlayback}
            onStepBack={handleStepBack}
            onStepForward={handleStepForward}
            onTogglePlay={handleTogglePlay}
            onSpeedChange={setSpeed}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h2 className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Codebase Python (Tự gõ từ đầu)
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-blue)]/35 bg-[var(--accent-blue-soft)]/70 px-2.5 py-1 text-xs font-semibold text-[var(--accent-blue)] transition hover:brightness-95 cursor-pointer"
              >
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nạp code mẫu</span>
              </button>
              <button
                type="button"
                onClick={handleClearCode}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa trắng</span>
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <CodeEditor
              value={code}
              onChange={setCode}
              activeLine={currentStep?.line ?? null}
              errorLine={execution?.error?.line ?? null}
              mode="free"
              theme={theme}
            />
          </div>
        </section>

        {/* Right Pane: 100% 2.5D Model + Floating Step History Select Layer */}
        <section
          id="learn-pane-stage"
          className={`${
            activeTab === 'stage' ? 'flex' : 'hidden'
          } relative min-h-0 min-w-0 flex-col lg:flex`}
        >
          <IsoLabStage
            sceneType={lesson.sceneType}
            step={currentStep}
            allSteps={steps}
          />
          <StepHistoryBar
            steps={steps}
            currentStepIndex={clampedStepIndex}
            onJumpToStep={handleJumpToStep}
            error={execution?.error}
            lessonNote={lessonLineNote}
          />
        </section>
      </div>
    </main>
  );
}
