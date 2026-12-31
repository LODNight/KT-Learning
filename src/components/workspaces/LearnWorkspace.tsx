'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  FlaskConical,
  Gamepad2,
  Layers,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  PlaybackBar,
  type PlaybackSpeed,
} from '@/components/editor/PlaybackBar';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import {
  FocusLayerPopover,
  StepHistoryBar,
} from '@/components/workspaces/FocusOverlays';
import { runPython } from '@/engine/python';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { ChapterMeta, LessonGuide, LessonSpec } from '@/types/content';
import type { ExecutionResult } from '@/types/trace';

const CodeEditor = dynamic(
  () => import('@/components/editor/CodeEditor').then((m) => m.CodeEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[260px] flex-1 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
        Đang tải khung soạn thảo Python…
      </div>
    ),
  }
);

const ExecutionVisualizer = dynamic(
  () =>
    import('@/components/visualizer/ExecutionVisualizer').then(
      (m) => m.ExecutionVisualizer
    ),
  { ssr: false }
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

type LearnStage = 'guide' | 'practice';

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
            <strong key={idx} className="font-bold text-[var(--text-ink)]">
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

  // Module 1 (I Do): Start with guided core-concept walkthrough, then transition to preloaded 2.5D Lab.
  const [stage, setStage] = useState<LearnStage>(guide ? 'guide' : 'practice');
  const [code, setCode] = useState(lesson.starterCode);
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [activeTab, setActiveTab] = useState<'code' | 'stage'>('code');
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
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

  // Live 2.5D preview trace for Stage 1 (1. Kiến thức) so concepts are visual-first
  const previewTrace = useMemo(() => runPython(lesson.starterCode).steps, [lesson.starterCode]);
  const defaultPreviewIdx = useMemo(() => {
    if (previewTrace.length === 0) return 0;
    const branchIdx = previewTrace.findIndex((s) => s.conditionEval !== undefined);
    if (branchIdx >= 0) return Math.min(branchIdx + 1, previewTrace.length - 1);
    const loopIdx = previewTrace.findIndex((s) => s.loopInfo && s.loopInfo.iteration >= 2);
    if (loopIdx >= 0) return loopIdx;
    return Math.min(previewTrace.length - 1, Math.max(0, Math.floor(previewTrace.length / 2)));
  }, [previewTrace]);
  const [previewIdx, setPreviewIdx] = useState(defaultPreviewIdx);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);

  useEffect(() => {
    if (!isPreviewPlaying || previewTrace.length <= 1) return;
    const timer = window.setInterval(() => {
      setPreviewIdx((prev) => {
        if (prev >= previewTrace.length - 1) {
          setIsPreviewPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 750);
    return () => window.clearInterval(timer);
  }, [isPreviewPlaying, previewTrace.length]);

  const previewStep =
    previewTrace.length > 0
      ? previewTrace[Math.min(Math.max(previewIdx, 0), previewTrace.length - 1)]
      : null;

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
    setIsInspectorOpen(false);
    if (!result.error && result.steps.length > 0) {
      markLessonCompleted(lesson.id);
    }
  };

  const handleRestoreStarter = () => {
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

  return (
    <main className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Slim 48px Focus Header with 2-Stage Switcher (① Kiến thức trọng tâm → ② Thực hành 2.5D) */}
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

        {/* Center/Right 2-stage segmented control */}
        <div className="flex shrink-0 items-center gap-1.5">
          {guide && (
            <div
              role="tablist"
              aria-label="Chặng bài học"
              className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
            >
              <button
                type="button"
                role="tab"
                data-testid="learn-stage-guide"
                aria-selected={stage === 'guide'}
                onClick={() => setStage('guide')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  stage === 'guide'
                    ? 'bg-[var(--bg-elevated)] text-[var(--accent-blue)] shadow-2xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>1. Kiến thức</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="learn-stage-practice"
                aria-selected={stage === 'practice'}
                onClick={() => setStage('practice')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  stage === 'practice'
                    ? 'bg-[var(--bg-elevated)] text-[var(--accent-emerald)] shadow-2xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>2. Thực hành 2.5D</span>
              </button>
            </div>
          )}

          {stage === 'practice' && (
            <button
              type="button"
              onClick={() => setIsInspectorOpen((v) => !v)}
              aria-expanded={isInspectorOpen}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                isInspectorOpen
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Biến</span>
            </button>
          )}

          {nextLevelHref && (
            <Link
              href={nextLevelHref}
              className="hidden items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)] lg:inline-flex"
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thực chiến</span>
            </Link>
          )}

          {nextLessonHref && (
            <Link
              href={nextLessonHref.href}
              className="hidden items-center gap-1 rounded-lg bg-[var(--accent-blue)] px-2.5 py-1 text-xs font-bold text-white transition hover:brightness-110 xl:inline-flex"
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

      {/* Floating Inspector Layer (Biến & Console) in Practice Stage */}
      {isNavOpen && (
        <LessonNavDrawer
          isOpen={isNavOpen}
          mode="learn"
          currentChapterId={lesson.chapterId}
          currentItemId={lesson.id}
          onClose={() => setIsNavOpen(false)}
        />
      )}

      <FocusLayerPopover
        isOpen={stage === 'practice' && isInspectorOpen}
        title="Biến, Kết quả in & Ngăn xếp"
        onClose={() => setIsInspectorOpen(false)}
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

      {/* STAGE 1: Visual-First Guided Concept View (Live 2.5D Model + Compact Syntax & Key Points) */}
      {stage === 'guide' && guide ? (
        <div
          data-testid="lesson-guide-view"
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:grid-cols-[1fr_1.15fr] lg:overflow-hidden"
        >
          {/* Left Column: Compact Syntax + Crisp Key Points + Pitfall + Primary CTA */}
          <section className="flex min-h-0 min-w-0 flex-col justify-between gap-3 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-2xs sm:p-5">
            <div className="space-y-3.5">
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

              {/* Compact Key Points */}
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

              {/* Compact 1-line Pitfall */}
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
              {/* Optional Predict-before-running prompt */}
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
                      const isCorrect = idx === guide.predictPrompt!.answerIndex;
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

            <button
              type="button"
              data-testid="start-practice-btn"
              onClick={() => {
                setIsPreviewPlaying(false);
                setStage('practice');
              }}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--accent-blue)] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
            >
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <span>Bắt đầu thực hành trên mô hình 2.5D</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </section>

          {/* Right Column: Live 2.5D Concept Model Preview */}
          <section className="flex min-h-[340px] min-w-0 flex-col gap-2.5 lg:min-h-0">
            <div className="relative flex min-h-0 flex-1 flex-col">
              <IsoLabStage
                sceneType={lesson.sceneType}
                visualMode={lesson.visualMode}
                step={previewStep}
                allSteps={previewTrace}
                sourceCode={lesson.starterCode}
              />

              {/* Compact floating preview playback bar */}
              {previewTrace.length > 0 && (
                <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-20 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/94 px-3 py-2 shadow-md backdrop-blur-md">
                  <button
                    type="button"
                    data-testid="guide-preview-play"
                    onClick={() => {
                      if (isPreviewPlaying) {
                        setIsPreviewPlaying(false);
                      } else {
                        setPreviewIdx(0);
                        setIsPreviewPlaying(true);
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-blue)] px-2.5 py-1 text-xs font-bold text-white transition hover:brightness-110 cursor-pointer"
                  >
                    {isPreviewPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tạm dừng</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xem mô phỏng</span>
                      </>
                    )}
                  </button>
                  <p className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--text-ink)]">
                    {previewStep ? `Dòng ${previewStep.line}: ${previewStep.explanationVi}` : lesson.subtitleVi}
                  </p>
                  <span className="shrink-0 font-mono text-[11px] font-bold text-[var(--text-muted)]">
                    {previewIdx + 1}/{previewTrace.length}
                  </span>
                </div>
              )}
            </div>

            {/* Single concise visual analogy strip */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              <span className="mr-1.5 inline-flex items-center gap-1 font-bold text-[var(--accent-blue)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Hình dung:
              </span>
              <RichInlineText text={guide.analogyVi} />
            </div>
          </section>
        </div>
      ) : (
        /* STAGE 2: Pure 2-Pane Interactive 2.5D Lab (Preloaded starterCode + Step History Select Layer) */
        <>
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

          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-2">
            {/* Left Pane: PlaybackBar + Codebase (Preloaded starterCode, freely editable) */}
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
                  Mã Python tương tác (chạy thử &amp; tự chỉnh sửa)
                </h2>
                <div className="flex items-center gap-1.5">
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
                visualMode={lesson.visualMode}
                step={currentStep}
                allSteps={steps}
                sourceCode={code}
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
        </>
      )}
    </main>
  );
}
