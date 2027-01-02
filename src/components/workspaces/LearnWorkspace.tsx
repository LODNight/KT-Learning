'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, MotionConfig, type Variants } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Gamepad2,
  Lightbulb,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { PlaybackSpeed } from '@/components/editor/PlaybackBar';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import { LearnSidebar } from '@/components/workspaces/LearnSidebar';
import { LessonStepTimeline } from '@/components/workspaces/LessonStepTimeline';
import { LiveStateCard } from '@/components/workspaces/LiveStateCard';
import { LESSON_CATALOG } from '@/content/catalog';
import { runPython } from '@/engine/python';
import { formatPyValue } from '@/engine/python/builtins';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { ChapterMeta, LessonGuide, LessonSpec } from '@/types/content';
import type { ExecutionResult, PyValue, TraceEvent, TraceStep } from '@/types/trace';

const CodeEditor = dynamic(
  () => import('@/components/editor/CodeEditor').then((m) => m.CodeEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[180px] flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
        Đang tải khung soạn thảo Python…
      </div>
    ),
  }
);

export interface LearnWorkspaceProps {
  lesson: LessonSpec;
  chapter?: ChapterMeta;
  guide?: LessonGuide;
  nextLessonHref?: { href: string; label: string } | null;
  nextLevelHref?: string | null;
  onSelectLesson?: (lessonId: string) => void;
}

const EVENT_TAG_MAP: Record<TraceEvent, { label: string; badgeClass: string }> = {
  assign: {
    label: 'KHỞI TẠO',
    badgeClass:
      'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]/30',
  },
  call: {
    label: 'GỌI HÀM',
    badgeClass:
      'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/35',
  },
  branch: {
    label: 'ĐIỀU KIỆN',
    badgeClass:
      'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/35',
  },
  loop: {
    label: 'VÒNG LẶP',
    badgeClass:
      'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--accent-blue)]/30',
  },
  return: {
    label: 'TRẢ VỀ',
    badgeClass:
      'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/35',
  },
  print: {
    label: 'IN RA',
    badgeClass:
      'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/35',
  },
  world_action: {
    label: 'THỰC THI',
    badgeClass:
      'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]',
  },
};

export interface StepChange {
  mark: '+' | '~' | '−';
  text: string;
}

function mergedVars(step: TraceStep | null): Map<string, PyValue> {
  const map = new Map<string, PyValue>();
  if (!step) return map;
  for (const [k, v] of Object.entries(step.variables.global)) map.set(k, v);
  for (const [k, v] of Object.entries(step.variables.local ?? {})) map.set(k, v);
  return map;
}

function frameLabel(frame: TraceStep['callStack'][number]): string {
  return `${frame.functionName}(${Object.values(frame.args).map(formatPyValue).join(', ')})`;
}

/** "VỪA THAY ĐỔI" diff between two trace steps: new vars (+), updated vars (~), calls, returns, prints. Max 3 rows. */
export function describeStepChanges(prev: TraceStep | null, curr: TraceStep | null): StepChange[] {
  if (!curr) return [];
  const changes: StepChange[] = [];
  const before = mergedVars(prev);
  const after = mergedVars(curr);

  const prevDepth = prev?.callStack.length ?? 0;
  if (curr.callStack.length > prevDepth) {
    changes.push({ mark: '+', text: `Gọi ${frameLabel(curr.callStack[curr.callStack.length - 1])}` });
  } else if (prev && curr.callStack.length < prevDepth) {
    changes.push({ mark: '−', text: `${frameLabel(prev.callStack[prevDepth - 1])} trả về xong` });
  }

  for (const name of curr.changedVars) {
    if (!after.has(name)) continue;
    const next = formatPyValue(after.get(name)!);
    if (!before.has(name)) {
      changes.push({ mark: '+', text: `${name} = ${next}` });
    } else {
      const old = formatPyValue(before.get(name)!);
      changes.push({ mark: '~', text: old === next ? `${name} = ${next}` : `${name}: ${old} → ${next}` });
    }
  }

  if (curr.output.length > (prev?.output.length ?? 0)) {
    changes.push({ mark: '+', text: `In ra: ${curr.output[curr.output.length - 1]}` });
  }

  return changes.slice(0, 3);
}

const NARRATIVE_VARIANTS: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const NARRATIVE_ITEM: Variants = {
  hidden: (dir: number) => ({ opacity: 0, x: dir * 24 }),
  show: { opacity: 1, x: 0, transition: { duration: 0.28, ease: [0.2, 0.7, 0.2, 1] } },
};

const CALLOUT_STYLE = {
  analogy: {
    label: 'Hình dung',
    box: 'border-[var(--accent-blue)]/30 bg-[var(--accent-blue-soft)]/55',
    ink: 'text-[var(--accent-blue)]',
  },
  pitfall: {
    label: 'Lưu ý',
    box: 'border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)]/55',
    ink: 'text-[var(--accent-amber)]',
  },
  machine: {
    label: 'Máy đang làm',
    box: 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70',
    ink: 'text-[var(--text-muted)]',
  },
} as const;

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
            <strong
              key={idx}
              className="bg-[linear-gradient(transparent_58%,var(--accent-amber-soft)_58%)] px-0.5 font-bold text-[var(--text-ink)]"
            >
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
  onSelectLesson,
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

  // Unified workspace: auto-trace starterCode on mount at step 0 with core theory open upfront
  const [code, setCode] = useState(lesson.starterCode);
  const [execution, setExecution] = useState<ExecutionResult>(() =>
    runPython(lesson.starterCode)
  );
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [isCodeDirty, setIsCodeDirty] = useState(false);
  const [isTheoryOpen, setIsTheoryOpen] = useState(true);
  const [hasStepped, setHasStepped] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [selectedPredict, setSelectedPredict] = useState<number | null>(null);
  const [activeScenarioIdx, setActiveScenarioIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedPredict(null);
    setActiveScenarioIdx(null);
    setIsTheoryOpen(true);
  }, [lesson.id]);

  useEffect(() => {
    markItemOpened(lesson.id, 'lesson');
  }, [lesson.id, markItemOpened]);

  const steps = execution.steps;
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
      setHasStepped(true);
      setCurrentStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalSteps, speed]);

  useEffect(() => {
    if (isPlaying && (totalSteps === 0 || currentStepIndex >= totalSteps - 1)) {
      setIsPlaying(false);
    }
  }, [isPlaying, currentStepIndex, totalSteps]);

  // Mark lesson completed when learner steps/plays through to the final step
  useEffect(() => {
    if (
      hasStepped &&
      totalSteps > 0 &&
      clampedStepIndex === totalSteps - 1 &&
      !execution.error
    ) {
      markLessonCompleted(lesson.id);
    }
  }, [
    hasStepped,
    totalSteps,
    clampedStepIndex,
    execution.error,
    lesson.id,
    markLessonCompleted,
  ]);

  const handleRun = () => {
    const result = runPython(code);
    setExecution(result);
    setCurrentStepIndex(0);
    setHasStepped(true);
    setIsPlaying(result.steps.length > 1);
    setIsCodeDirty(false);
  };

  const handleCodeChange = (next: string) => {
    setCode(next);
    setIsCodeDirty(true);
    setIsPlaying(false);
    setActiveScenarioIdx(null);
  };

  const handleRestoreStarter = () => {
    setCode(lesson.starterCode);
    setExecution(runPython(lesson.starterCode));
    setCurrentStepIndex(0);
    setIsPlaying(false);
    setIsCodeDirty(false);
    setActiveScenarioIdx(null);
  };

  const handleSelectScenario = (index: number) => {
    const scenario = guide?.scenarios?.[index];
    if (!scenario) return;
    setCode(scenario.code);
    setExecution(runPython(scenario.code));
    setCurrentStepIndex(0);
    setHasStepped(true);
    setIsPlaying(false);
    setIsCodeDirty(false);
    setActiveScenarioIdx(index);
  };

  const handleClearCode = () => {
    setCode('');
    setExecution({ steps: [] });
    setCurrentStepIndex(0);
    setIsPlaying(false);
    setIsCodeDirty(true);
    setActiveScenarioIdx(null);
  };

  const handleResetPlayback = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    setHasStepped(true);
    setStepDirection(-1);
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    setHasStepped(true);
    setStepDirection(1);
    setCurrentStepIndex((prev) =>
      Math.min(Math.max(0, totalSteps - 1), prev + 1)
    );
  }, [totalSteps]);

  const handleJumpToStep = useCallback(
    (index: number) => {
      setIsPlaying(false);
      setHasStepped(true);
      if (totalSteps === 0) return;
      const target = Math.min(Math.max(0, index), totalSteps - 1);
      setCurrentStepIndex((prev) => {
        setStepDirection(target >= prev ? 1 : -1);
        return target;
      });
    },
    [totalSteps]
  );

  const handleTogglePlay = () => {
    if (isCodeDirty || totalSteps === 0) {
      handleRun();
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      setHasStepped(true);
      if (clampedStepIndex >= totalSteps - 1) setCurrentStepIndex(0);
      setIsPlaying(true);
    }
  };

  // Global keyboard shortcuts: Escape closes modal/drawer, ArrowLeft/ArrowRight step through trace
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isTheoryOpen) {
          setIsTheoryOpen(false);
        } else if (isMobileDrawerOpen) {
          setIsMobileDrawerOpen(false);
        }
        return;
      }

      if (isTheoryOpen || isMobileDrawerOpen || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
        return;
      }

      const target = e.target;
      const activeEl = document.activeElement;
      const isEditing = Boolean(
        (target instanceof Element &&
          target.closest('.cm-editor, input, textarea, select')) ||
          (activeEl instanceof Element &&
            activeEl.closest('.cm-editor, input, textarea, select'))
      );
      if (isEditing) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTheoryOpen, isMobileDrawerOpen, handleStepBack, handleStepForward]);

  const eventMeta = currentStep
    ? EVENT_TAG_MAP[currentStep.event] ?? EVENT_TAG_MAP.world_action
    : EVENT_TAG_MAP.world_action;

  const isAtStart = clampedStepIndex <= 0 || totalSteps === 0;
  const isAtLastStep = totalSteps > 0 && clampedStepIndex === totalSteps - 1;
  const SPEED_ORDER: PlaybackSpeed[] = [0.5, 1, 1.5, 2];
  const handleCycleSpeed = () => {
    const idx = SPEED_ORDER.indexOf(speed);
    setSpeed(SPEED_ORDER[(idx + 1) % SPEED_ORDER.length]);
  };

  const narrativeText =
    lessonLineNote ?? currentStep?.explanationVi ?? lesson.goalVi;

  let callout: { kind: keyof typeof CALLOUT_STYLE; text: string } | null = null;
  if (!execution.error) {
    if (!isTheoryOpen && clampedStepIndex === 0 && guide?.analogyVi) {
      callout = { kind: 'analogy', text: guide.analogyVi };
    } else if (!isTheoryOpen && isAtLastStep && guide?.pitfallVi) {
      callout = { kind: 'pitfall', text: guide.pitfallVi };
    } else if (
      lessonLineNote &&
      currentStep?.explanationVi &&
      lessonLineNote !== currentStep.explanationVi
    ) {
      callout = { kind: 'machine', text: currentStep.explanationVi };
    }
  }

  // Step titles are the executed source line; skipped while the editor holds unrun edits.
  const sourceLines = isCodeDirty ? [] : code.split('\n');
  const lineText = (line?: number) => (line ? sourceLines[line - 1]?.trim() ?? '' : '');
  const stepTitle = lineText(currentStep?.line);
  const stepChanges = describeStepChanges(
    clampedStepIndex > 0 ? steps[clampedStepIndex - 1] : null,
    currentStep
  );
  const lessonCatalogIdx = LESSON_CATALOG.findIndex((item) => item.id === lesson.id);
  const lessonNumber = lessonCatalogIdx >= 0 ? lessonCatalogIdx + 1 : undefined;

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsDesktopSidebarOpen((v) => !v);
    } else {
      setIsMobileDrawerOpen((v) => !v);
    }
  };

  return (
    <main className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Top Full-Width Editorial Navigation Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            data-testid="workspace-nav-toggle"
            onClick={handleToggleSidebar}
            aria-label="Mở hoặc thu gọn mục lục"
            aria-expanded={isDesktopSidebarOpen}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--ink-border)] cursor-pointer"
          >
            <Menu className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Mục lục</span>
          </button>

          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl px-1 py-0.5 text-sm font-extrabold tracking-tight text-[var(--text-ink)] transition hover:opacity-85"
          >
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
              <polygon points="16,3 28,10 16,17 4,10" fill="var(--accent-blue)" stroke="var(--ink-border)" strokeWidth="1.4" />
              <polygon points="4,10 16,17 16,29 4,22" fill="var(--accent-amber)" stroke="var(--ink-border)" strokeWidth="1.4" />
              <polygon points="16,17 28,10 28,22 16,29" fill="var(--accent-emerald)" stroke="var(--ink-border)" strokeWidth="1.4" />
            </svg>
            <span className="hidden sm:inline">KT-Learning</span>
          </Link>
        </div>

        {/* Center horizontal navigation pills (inspired by System Design editorial top bar) */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1.5 md:flex">
          <Link
            href="/learn"
            aria-current="page"
            className="kt-tactile inline-flex h-8 items-center gap-1.5 rounded-xl bg-[var(--eco-pill-bg)] px-3 text-xs font-extrabold text-[var(--eco-pill-ink)]"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Học trực quan</span>
          </Link>
          <Link
            href="/play"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
          >
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Game</span>
          </Link>
          <Link
            href="/challenges"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đấu trường</span>
          </Link>
          <Link
            href="/leaderboard"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xếp hạng</span>
          </Link>
          <Link
            href="/profile"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hồ sơ</span>
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Chuyển giao diện Sáng / Tối"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:border-[var(--ink-border)] hover:text-[var(--text-ink)] cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Body below top bar: 3-Zone Editorial Layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Zone 1: Persistent Desktop Grouped Sidebar (Mục lục) */}
        {isDesktopSidebarOpen && (
          <aside
            data-testid="learn-sidebar-desktop"
            aria-label="Mục lục khóa học"
            className="hidden h-full w-[256px] shrink-0 border-r border-[var(--border-strong)] lg:flex"
          >
            <LearnSidebar
              currentChapterId={lesson.chapterId}
              currentLessonId={lesson.id}
              onSelectLesson={onSelectLesson}
            />
          </aside>
        )}

        {/* Mobile Slide-Over Sidebar Drawer (< lg) */}
        {isMobileDrawerOpen && (
          <div
            data-testid="lesson-nav-drawer"
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mục lục khóa học"
          >
            <div
              className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
              onClick={() => setIsMobileDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex h-full w-[min(86vw,310px)] border-r border-[var(--border-strong)] shadow-2xl">
              <LearnSidebar
                currentChapterId={lesson.chapterId}
                currentLessonId={lesson.id}
                onSelectLesson={onSelectLesson}
                onCloseMobile={() => setIsMobileDrawerOpen(false)}
              />
            </aside>
          </div>
        )}

      {/* Centered Core Theory Modal Dialog (zero layout footprint) */}
      {guide && isTheoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsTheoryOpen(false);
          }}
        >
          <div
            data-testid="core-theory-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Kiến thức trọng tâm"
            className="relative flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-2xl"
          >
            {/* Dialog Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-blue)]">
                    <BookOpen className="h-3 w-3" aria-hidden="true" />
                    <span>Kiến thức trọng tâm</span>
                  </span>
                  {chapter && (
                    <span className="text-[11px] font-bold text-[var(--text-muted)]">
                      Ch.{chapter.order} • B.{lesson.order}
                    </span>
                  )}
                </div>
                <h2 className="text-base font-extrabold text-[var(--text-ink)] sm:text-lg">
                  {lesson.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsTheoryOpen(false)}
                aria-label="Đóng kiến thức trọng tâm"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <p className="text-sm font-semibold text-[var(--text-ink)]">
                {lesson.goalVi}
              </p>

              <p className="rounded-xl bg-[var(--accent-blue-soft)]/35 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-ink)] sm:text-[13px]">
                <strong className="mr-1 text-[var(--accent-blue)]">Hình dung:</strong>
                <RichInlineText text={guide.analogyVi} />
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent-emerald)]">
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cú pháp: {guide.syntaxTitleVi}</span>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 font-mono text-xs leading-5 text-[var(--text-ink)]">
                  <code>{guide.syntaxCode}</code>
                </pre>
              </div>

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
                      const isCorrect =
                        idx === guide.predictPrompt!.answerIndex;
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

            {/* Dialog Footer */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 px-5 py-3">
              <button
                type="button"
                data-testid="core-theory-start-btn"
                onClick={() => setIsTheoryOpen(false)}
                className="kt-tactile inline-flex items-center gap-1.5 rounded-xl bg-[var(--eco-pill-bg)] px-4 py-2 text-xs font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95 cursor-pointer"
              >
                <span>Bắt đầu thực hành 2.5D</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zones 2 & 3: Center Editorial Stage + Connected Timeline | Right Python Mentor & Editor */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3.5 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.95fr)] lg:overflow-hidden">
        {/* Zone 2 (Center): Editorial Title + 2.5D Eco-Lab Stage + Connected Circular Step Timeline */}
        <section className="flex min-h-0 min-w-0 flex-col gap-2.5">
          {/* Editorial Lesson Header */}
          <div className="shrink-0 space-y-1 px-0.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
              {chapter && (
                <span>
                  {String(chapter.order).padStart(2, '0')}. {chapter.title} / Bài {lesson.order}
                </span>
              )}
              {isCompleted && (
                <span
                  title="Đã hoàn thành"
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald-soft)] px-2 py-0.5 font-sans text-[10.5px] font-bold text-[var(--accent-emerald)]"
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Hoàn thành</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-lg font-extrabold tracking-tight text-[var(--text-ink)] sm:text-2xl">
                  {lesson.title}
                </h1>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {lesson.subtitleVi}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                <span className="hidden items-center rounded-full border border-[var(--ink-border)]/35 bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--text-ink)] tabular-nums sm:inline-flex">
                  {Math.max(1, totalSteps)} bước
                </span>
                {guide && (
                  <button
                    type="button"
                    data-testid="core-theory-toggle"
                    onClick={() => setIsTheoryOpen((v) => !v)}
                    aria-expanded={isTheoryOpen}
                    className={`kt-tactile inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition cursor-pointer ${
                      isTheoryOpen
                        ? 'bg-[var(--eco-pill-bg)] text-[var(--eco-pill-ink)]'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-ink)] hover:bg-[var(--eco-pill-bg)]'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Kiến thức trọng tâm
                      {guide.predictPrompt && selectedPredict !== null ? ' ✓' : ''}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 2.5D Eco-Lab Stage with Tactile Playback HUD */}
          <div className="relative flex min-h-[290px] flex-1 flex-col lg:min-h-0">
            <IsoLabStage
              sceneType={lesson.sceneType}
              visualMode={lesson.visualMode}
              step={currentStep}
              allSteps={steps}
              sourceCode={code}
            />

            {/* Tactile floating playback HUD (bottom-right of stage) */}
            <div
              data-testid="stage-playback-hud"
              className="absolute right-3 bottom-3 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/95 p-1 shadow-sm backdrop-blur-sm"
            >
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={totalSteps === 0}
                className="kt-tactile inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--eco-pill-bg)] px-3 text-xs font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95 disabled:opacity-45 cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tạm dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isAtLastStep ? 'Phát lại' : 'Phát'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetPlayback}
                disabled={isAtStart}
                aria-label="Về bước đầu"
                title="Về bước đầu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-ink)] transition hover:border-[var(--ink-border)] disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-testid="speed-cycle-btn"
                onClick={handleCycleSpeed}
                aria-label={`Tốc độ mô phỏng ${speed}x, nhấn để đổi`}
                title="Nhấn để đổi tốc độ (0.5x / 1x / 1.5x / 2x)"
                className="inline-flex h-8 min-w-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 font-mono text-xs font-bold text-[var(--text-ink)] transition hover:border-[var(--ink-border)] cursor-pointer"
              >
                {speed}x
              </button>
            </div>
          </div>

          {/* Connected Circular Step Track tucked right under the 2.5D stage */}
          <div className="shrink-0">
            <LessonStepTimeline
              steps={steps}
              currentStepIndex={clampedStepIndex}
              onJumpToStep={handleJumpToStep}
              lessonIndex={lessonNumber}
              totalLessons={LESSON_CATALOG.length}
              lessonTitle={lesson.title}
              onOpenNav={handleToggleSidebar}
              activeStepLabel={
                stepTitle || (currentStep ? `Dòng ${currentStep.line}` : undefined)
              }
              onStepBack={handleStepBack}
              onStepForward={handleStepForward}
              isAtStart={isAtStart}
              isAtLastStep={isAtLastStep}
              nextLessonHref={nextLessonHref}
              nextLevelHref={nextLevelHref}
            />
          </div>
        </section>

        {/* Zone 3 (Right): Python Step Mentor + Interactive Code Editor + Live State */}
        <section className="flex min-h-0 min-w-0 flex-col gap-2.5 lg:border-l lg:border-[var(--border-subtle)] lg:pl-3.5">
          {/* Card ①: Step Narrative + Absolute Floating Guide Overlay */}
          <div
            data-testid="step-narrative-card"
            className="relative shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 shadow-2xs"
          >
            {/* Header row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.075em] text-[var(--text-muted)] tabular-nums">
                  BƯỚC {clampedStepIndex + 1} / {Math.max(1, totalSteps)}
                </span>
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${eventMeta.badgeClass}`}
                >
                  {eventMeta.label}
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="mt-2 space-y-2">
              {execution.error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[var(--accent-rose)]/45 bg-[var(--accent-rose-soft)]/70 px-3 py-2 text-xs leading-relaxed text-[var(--text-ink)]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-rose)]"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[var(--accent-rose)]">
                      Dòng {execution.error.line}: {execution.error.messageVi}
                    </p>
                    {execution.error.hintVi && (
                      <p className="text-[var(--text-ink)]">
                        {execution.error.hintVi}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <MotionConfig reducedMotion="user">
                  <motion.div
                    key={`${clampedStepIndex}-${execution.steps.length}`}
                    custom={stepDirection}
                    variants={NARRATIVE_VARIANTS}
                    initial="hidden"
                    animate="show"
                    className="space-y-2.5"
                  >
                    {stepTitle && (
                      <motion.h2
                        custom={stepDirection}
                        variants={NARRATIVE_ITEM}
                        data-testid="step-title"
                        className="flex items-baseline gap-2 text-[15px] font-bold tracking-tight text-[var(--text-ink)]"
                      >
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--text-subtle)] tabular-nums">
                          dòng {currentStep?.line}
                        </span>
                        <code className="truncate font-mono">{stepTitle}</code>
                      </motion.h2>
                    )}

                    <motion.p
                      custom={stepDirection}
                      variants={NARRATIVE_ITEM}
                      className="text-sm leading-relaxed text-[var(--text-ink)]"
                    >
                      <RichInlineText text={narrativeText} />
                    </motion.p>

                    {callout && (
                      <motion.div
                        custom={stepDirection}
                        variants={NARRATIVE_ITEM}
                        data-testid="step-callout"
                        data-kind={callout.kind}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 ${CALLOUT_STYLE[callout.kind].box}`}
                      >
                        {callout.kind === 'analogy' ? (
                          <Sparkles className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CALLOUT_STYLE.analogy.ink}`} aria-hidden="true" />
                        ) : callout.kind === 'pitfall' ? (
                          <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CALLOUT_STYLE.pitfall.ink}`} aria-hidden="true" />
                        ) : (
                          <Lightbulb className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CALLOUT_STYLE.machine.ink}`} aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className={`text-[10px] font-bold uppercase tracking-[0.075em] ${CALLOUT_STYLE[callout.kind].ink}`}>
                            {CALLOUT_STYLE[callout.kind].label}
                          </p>
                          <p className="text-xs leading-relaxed text-[var(--text-ink)]">
                            <RichInlineText text={callout.text} />
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {stepChanges.length > 0 && (
                      <motion.div
                        custom={stepDirection}
                        variants={NARRATIVE_ITEM}
                        data-testid="step-changes"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[0.075em] text-[var(--text-subtle)]">
                          Vừa thay đổi
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {stepChanges.map((change, idx) => (
                            <li key={idx} className="flex items-baseline gap-2 font-mono text-xs text-[var(--text-ink)]">
                              <span
                                aria-hidden="true"
                                className={`w-3 shrink-0 text-center font-bold ${
                                  change.mark === '+'
                                    ? 'text-[var(--accent-emerald)]'
                                    : change.mark === '~'
                                      ? 'text-[var(--accent-amber)]'
                                      : 'text-[var(--accent-rose)]'
                                }`}
                              >
                                {change.mark}
                              </span>
                              <span className="truncate" title={change.text}>
                                {change.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </motion.div>
                </MotionConfig>
              )}

              {guide?.predictPrompt &&
                selectedPredict === null &&
                isAtLastStep &&
                !isTheoryOpen &&
                !execution.error && (
                  <button
                    type="button"
                    data-testid="lesson-quick-quiz-cta"
                    onClick={() => setIsTheoryOpen(true)}
                    className="mt-1 inline-flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--accent-blue)]/40 bg-[var(--accent-blue-soft)]/70 px-3 py-1.5 text-xs font-bold text-[var(--accent-blue)] transition hover:bg-[var(--accent-blue-soft)] cursor-pointer"
                  >
                    <span>Kiểm tra nhanh hiểu bài</span>
                    <span aria-hidden="true">Mở câu hỏi →</span>
                  </button>
                )}
            </div>
          </div>

          {/* Card ②: Code Editor */}
          <div className="flex min-h-[180px] flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Mã Python tương tác
                </h2>
                {isCodeDirty && (
                  <span className="rounded-md bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                    Đã chỉnh sửa — nhấn Chạy
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {(isCodeDirty || totalSteps === 0 || Boolean(execution.error)) && (
                  <button
                    type="button"
                    onClick={handleRun}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-blue)] px-3 py-1 text-xs font-bold text-white shadow-2xs ring-2 ring-[var(--accent-amber)]/60 transition hover:brightness-110 cursor-pointer"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Chạy</span>
                  </button>
                )}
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

            {guide?.scenarios && guide.scenarios.length > 0 && (
              <div
                data-testid="lesson-scenarios"
                role="group"
                aria-label="Kịch bản code thử nhanh"
                className="flex flex-wrap items-center gap-1.5 px-0.5"
              >
                <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Thử nhanh:
                </span>
                <button
                  type="button"
                  aria-pressed={activeScenarioIdx === null && !isCodeDirty}
                  onClick={handleRestoreStarter}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    activeScenarioIdx === null && !isCodeDirty
                      ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  Mẫu gốc
                </button>
                {guide.scenarios.map((scenario, idx) => {
                  const isActive = activeScenarioIdx === idx;
                  return (
                    <button
                      key={scenario.labelVi}
                      type="button"
                      data-testid={`lesson-scenario-${idx}`}
                      aria-pressed={isActive}
                      onClick={() => handleSelectScenario(idx)}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                        isActive
                          ? 'bg-[var(--accent-blue)] text-white [[data-theme=dark]_&]:text-slate-950'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {scenario.labelVi}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col">
              <CodeEditor
                value={code}
                onChange={handleCodeChange}
                activeLine={isCodeDirty ? null : (currentStep?.line ?? null)}
                errorLine={execution.error?.line ?? null}
                mode="free"
                theme={theme}
                spotlightActiveLine={!isCodeDirty}
              />
            </div>
          </div>

          {/* Card ③: Live Execution State */}
          <div className="shrink-0">
            <LiveStateCard step={currentStep} />
          </div>
        </section>
      </div>
      </div>
    </main>
  );
}
