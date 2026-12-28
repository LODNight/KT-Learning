'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import { CodeEditor } from '@/components/editor/CodeEditor';
import {
  PlaybackBar,
  type PlaybackSpeed,
} from '@/components/editor/PlaybackBar';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import { ExecutionVisualizer } from '@/components/visualizer/ExecutionVisualizer';
import {
  LESSONS,
  LEVELS,
  getChapter,
  getLessonsByChapter,
} from '@/content';
import { runPython } from '@/engine/python';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { LessonSpec } from '@/types/content';
import type { ExecutionResult } from '@/types/trace';

export interface LearnWorkspaceProps {
  lesson: LessonSpec;
}

export function LearnWorkspace({ lesson }: LearnWorkspaceProps) {
  const theme = useThemeStore((state) => state.theme);
  const isCompleted = useProgressStore(
    (state) => Boolean(state.progress[lesson.id]?.completed)
  );
  const markLessonCompleted = useProgressStore(
    (state) => state.markLessonCompleted
  );

  const [code, setCode] = useState(lesson.starterCode);
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [activeTab, setActiveTab] = useState<'code' | 'stage'>('code');

  const chapter = useMemo(() => getChapter(lesson.chapterId), [lesson.chapterId]);

  const nextLessonHref = useMemo(() => {
    const chapterLessons = getLessonsByChapter(lesson.chapterId);
    const localIdx = chapterLessons.findIndex((item) => item.id === lesson.id);
    if (localIdx >= 0 && localIdx + 1 < chapterLessons.length) {
      const next = chapterLessons[localIdx + 1];
      return { href: `/learn/${next.chapterId}/${next.id}`, label: 'Bài tiếp theo' };
    }
    const globalIdx = LESSONS.findIndex((item) => item.id === lesson.id);
    if (globalIdx >= 0 && globalIdx + 1 < LESSONS.length) {
      const next = LESSONS[globalIdx + 1];
      return { href: `/learn/${next.chapterId}/${next.id}`, label: 'Sang chương tiếp' };
    }
    return null;
  }, [lesson.chapterId, lesson.id]);

  const nextLevelHref = useMemo(() => {
    if (!lesson.nextLevelId) return null;
    const target = LEVELS.find((lvl) => lvl.id === lesson.nextLevelId);
    return target ? `/play/${target.chapterId}/${target.id}` : null;
  }, [lesson.nextLevelId]);

  const totalSteps = execution?.steps.length ?? 0;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(Math.max(currentStepIndex, 0), totalSteps - 1) : 0;
  const currentStep =
    execution && totalSteps > 0 ? execution.steps[clampedStepIndex] : null;
  const lessonLineNote = currentStep
    ? lesson.lineExplanationsVi[currentStep.line]
    : undefined;

  useEffect(() => {
    if (!isPlaying || totalSteps <= 1) {
      return;
    }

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
    if (!result.error) {
      markLessonCompleted(lesson.id);
    }
  };

  const handleRestoreStarter = () => {
    setCode(lesson.starterCode);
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

  const handleTogglePlay = () => {
    if (!execution) {
      handleRun();
      return;
    }
    if (totalSteps === 0) {
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentStepIndex >= totalSteps - 1) {
        setCurrentStepIndex(0);
      }
      setIsPlaying(true);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6">
      {/* Header */}
      <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/learn"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lộ trình học</span>
              </Link>
              {chapter && (
                <span
                  className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold text-white"
                  style={{ backgroundColor: chapter.accentColor }}
                >
                  Chương {chapter.order} • Bài {lesson.order}
                </span>
              )}
              {isCompleted && (
                <span
                  data-testid="lesson-status-completed"
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-emerald)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đã hoàn thành</span>
                </span>
              )}
            </div>

            <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-ink)] sm:text-2xl">
              {lesson.title}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
              <span className="mr-1 font-semibold text-[var(--text-ink)]">Mục tiêu:</span>
              {lesson.goalVi}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-blue)]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>{lesson.subtitleVi}</span>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet tab switcher */}
      <div
        role="tablist"
        aria-label="Chuyển đổi khung nhìn"
        className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'code'}
          aria-controls="learn-pane-code"
          onClick={() => setActiveTab('code')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer ${
            activeTab === 'code'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          Code &amp; Sơ đồ
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'stage'}
          aria-controls="learn-pane-stage"
          onClick={() => setActiveTab('stage')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer ${
            activeTab === 'stage'
              ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
              : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          Mô hình 2.5D
        </button>
      </div>

      {/* Responsive 2-column split screen */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left column: Editor + Execution visualizer */}
        <div
          id="learn-pane-code"
          className={`${
            activeTab === 'code' ? 'flex' : 'hidden'
          } min-w-0 flex-col gap-4 lg:flex`}
        >
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Mã Python tương tác
              </h2>
              <button
                type="button"
                onClick={handleRestoreStarter}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Khôi phục code mẫu</span>
              </button>
            </div>
            <CodeEditor
              value={code}
              onChange={setCode}
              activeLine={currentStep?.line ?? null}
              errorLine={execution?.error?.line ?? null}
              mode="free"
              theme={theme}
            />
          </section>

          {lessonLineNote && currentStep && (
            <div
              data-testid="lesson-line-explanation"
              className="flex items-start gap-2 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)]/55 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-ink)]"
            >
              <Lightbulb
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]"
                aria-hidden="true"
              />
              <div>
                <span className="mr-1.5 font-semibold text-amber-800 [[data-theme=dark]_&]:text-[var(--accent-amber)]">
                  Ghi chú bài học (dòng {currentStep.line}):
                </span>
                <span>{lessonLineNote}</span>
              </div>
            </div>
          )}

          <ExecutionVisualizer step={currentStep} error={execution?.error} />
        </div>

        {/* Right column: Isometric lab stage + next CTA */}
        <div
          id="learn-pane-stage"
          className={`${
            activeTab === 'stage' ? 'flex' : 'hidden'
          } min-w-0 flex-col gap-4 lg:flex`}
        >
          <IsoLabStage sceneType={lesson.sceneType} step={currentStep} />

          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-sm">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[var(--text-ink)]">
                Bước tiếp theo
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Nhấn Chạy để thử nghiệm code, sau đó tiếp tục bài mới hoặc thực chiến giải đố.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {nextLevelHref && (
                <Link
                  href={nextLevelHref}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-3.5 py-2 text-xs font-bold text-amber-900 transition hover:brightness-95 [[data-theme=dark]_&]:text-[var(--accent-amber)]"
                >
                  <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                  <span>Thử thách liên kết</span>
                </Link>
              )}

              {nextLessonHref && (
                <Link
                  href={nextLessonHref.href}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-105"
                >
                  <span>{nextLessonHref.label}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom playback bar */}
      <div className="sticky bottom-3 z-20">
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
      </div>
    </main>
  );
}
