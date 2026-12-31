'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ClipboardList,
  Layers,
  Lightbulb,
  Menu,
  Moon,
  RotateCcw,
  Star,
  Sun,
} from 'lucide-react';
import {
  PlaybackBar,
  type PlaybackSpeed,
} from '@/components/editor/PlaybackBar';
import { IsoPuzzleStage } from '@/components/iso-stage/IsoPuzzleStage';
import { HintDrawer } from '@/components/play/HintDrawer';
import {
  FocusLayerPopover,
  StepHistoryBar,
} from '@/components/workspaces/FocusOverlays';
import { evaluateLevel, type EvaluationResult } from '@/engine/evaluator';
import { runPython } from '@/engine/python';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { ChapterMeta, LevelSpec } from '@/types/content';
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

const VictoryModal = dynamic(
  () => import('@/components/play/VictoryModal').then((m) => m.VictoryModal),
  { ssr: false }
);

const LessonNavDrawer = dynamic(
  () =>
    import('@/components/workspaces/LessonNavDrawer').then(
      (m) => m.LessonNavDrawer
    ),
  { ssr: false }
);

interface RobotCommandDoc {
  syntax: string;
  descVi: string;
}

const ALL_ROBOT_COMMANDS: Record<string, RobotCommandDoc> = {
  move: { syntax: 'move(n=1)', descVi: 'Tiến thẳng n ô theo hướng Robot đang quay mặt (mặc định 1 ô).' },
  turn_left: { syntax: 'turn_left()', descVi: 'Xoay Robot 90° sang bên trái tại chỗ.' },
  turn_right: { syntax: 'turn_right()', descVi: 'Xoay Robot 90° sang bên phải tại chỗ.' },
  pick: { syntax: 'pick()', descVi: 'Nhặt tinh thể tại ô hiện tại và trả về giá trị của nó (ví dụ: a = pick()).' },
  use_switch: { syntax: 'use_switch()', descVi: 'Gạt công tắc tại ô hiện tại để mở cổng năng lượng liên kết.' },
  is_blocked: { syntax: 'is_blocked()', descVi: 'Trả về True nếu ô ngay trước mặt là tường, vực hoặc cổng đóng.' },
  has_item: { syntax: 'has_item()', descVi: 'Trả về True nếu Robot đang giữ ít nhất 1 vật phẩm trong túi.' },
  scan_tile: { syntax: 'scan_tile()', descVi: 'Đọc và trả về dữ liệu từ trạm mã ngay tại ô hoặc trước mặt Robot.' },
  send_code: { syntax: 'send_code(ma)', descVi: 'Gửi mật mã tới trạm dữ liệu để mở cổng có mã tương ứng.' },
  get_crates: { syntax: 'get_crates()', descVi: 'Trả về danh sách (list) các giá trị kiện hàng trong kho của màn chơi.' },
};

const CHAPTER_COMMANDS: Record<string, string[]> = {
  ch1: ['move', 'turn_left', 'turn_right', 'pick', 'scan_tile', 'send_code'],
  ch2: ['move', 'turn_left', 'turn_right', 'pick', 'use_switch', 'is_blocked', 'has_item', 'scan_tile', 'send_code'],
  ch3: ['move', 'turn_left', 'turn_right', 'pick', 'is_blocked'],
  ch4: ['move', 'turn_left', 'turn_right', 'pick', 'get_crates', 'send_code'],
  ch5: ['move', 'turn_left', 'turn_right', 'pick', 'scan_tile', 'send_code'],
  ch6: ['move', 'pick', 'scan_tile', 'send_code'],
  ch7: ['move', 'pick', 'scan_tile', 'get_crates', 'send_code'],
  ch8: ['move', 'pick', 'scan_tile', 'send_code'],
  ch9: ['move', 'pick', 'scan_tile', 'get_crates', 'send_code'],
  ch10: ['move', 'pick', 'scan_tile', 'get_crates', 'send_code'],
};

export interface PlayWorkspaceProps {
  level: LevelSpec;
  chapter?: ChapterMeta;
  nextLevelHref?: string | null;
}

type ActiveLayer = 'mission' | 'hints' | 'inspector' | null;

export function PlayWorkspace({
  level,
  chapter,
  nextLevelHref = null,
}: PlayWorkspaceProps) {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const bestStars = useProgressStore(
    (state) => state.progress[level.id]?.stars ?? 0
  );
  const recordLevelResult = useProgressStore(
    (state) => state.recordLevelResult
  );
  const markItemOpened = useProgressStore((state) => state.markItemOpened);
  const recordLevelAttempt = useProgressStore(
    (state) => state.recordLevelAttempt
  );
  const recordHintUsed = useProgressStore((state) => state.recordHintUsed);
  const flushPendingSync = useProgressStore((state) => state.flushPendingSync);

  // Only bridge levels flagged with prefillStarter preload starterCode + lockedLines; all others stay blank.
  const initialCode = level.prefillStarter ? level.starterCode : '';
  const [code, setCode] = useState(initialCode);
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [revealedHints, setRevealedHints] = useState(0);
  const [isVictoryOpen, setIsVictoryOpen] = useState(false);
  const [runId, setRunId] = useState(0);
  const [activeTab, setActiveTab] = useState<'code' | 'stage'>('code');
  const [selectedCmd, setSelectedCmd] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<ActiveLayer>('mission');
  const [isNavOpen, setIsNavOpen] = useState(false);

  const chapterCommands = useMemo(() => {
    const keys = CHAPTER_COMMANDS[level.chapterId] ?? Object.keys(ALL_ROBOT_COMMANDS);
    return keys.map((key) => ({ key, ...ALL_ROBOT_COMMANDS[key] }));
  }, [level.chapterId]);
  const activeCommandDoc = selectedCmd ? ALL_ROBOT_COMMANDS[selectedCmd] : null;

  const executedCodeRef = useRef('');
  const recordedRunIdRef = useRef(0);

  const usedHints = revealedHints > 0;
  const steps = execution?.steps ?? [];
  const totalSteps = steps.length;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(Math.max(currentStepIndex, 0), totalSteps - 1) : 0;
  const currentStep = totalSteps > 0 ? steps[clampedStepIndex] : null;
  const isAtFinalStep = totalSteps > 0 && clampedStepIndex >= totalSteps - 1;
  const showFailureBanner =
    evaluation !== null &&
    !evaluation.passed &&
    (totalSteps === 0 || isAtFinalStep || Boolean(execution?.error));

  useEffect(() => {
    markItemOpened(level.id, 'level');
  }, [level.id, markItemOpened]);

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

  useEffect(() => {
    if (
      !evaluation?.passed ||
      runId === 0 ||
      totalSteps === 0 ||
      currentStepIndex < totalSteps - 1 ||
      recordedRunIdRef.current === runId
    ) {
      return;
    }

    recordedRunIdRef.current = runId;
    setIsPlaying(false);
    recordLevelResult(level.id, evaluation.stars, executedCodeRef.current);
    setIsVictoryOpen(true);
  }, [evaluation, runId, totalSteps, currentStepIndex, level.id, recordLevelResult]);

  const handleRun = () => {
    const result = runPython(code, level.initialWorld);
    const evalResult = evaluateLevel(level, code, result, usedHints);
    const errMsg =
      result.error?.messageVi ??
      (evalResult.passed ? null : evalResult.reasonsVi[0] ?? null);
    recordLevelAttempt(level.id, evalResult.passed, errMsg);
    executedCodeRef.current = code;
    setExecution(result);
    setEvaluation(evalResult);
    setRunId((prev) => prev + 1);
    setCurrentStepIndex(0);
    setIsVictoryOpen(false);
    setIsPlaying(result.steps.length > 1);
    setActiveLayer(null);
  };

  const handleResetCode = () => {
    setCode(level.prefillStarter ? level.starterCode : '');
    setExecution(null);
    setEvaluation(null);
    setCurrentStepIndex(0);
    setIsPlaying(false);
    setIsVictoryOpen(false);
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

  const handleRevealNextHint = () => {
    const nextCount = Math.min(level.hintsVi.length, revealedHints + 1);
    setRevealedHints(nextCount);
    if (nextCount > revealedHints) {
      recordHintUsed(level.id, nextCount);
    }
  };

  const handleReplay = () => {
    setIsVictoryOpen(false);
    setIsPlaying(false);
    setCurrentStepIndex(0);
    setExecution(null);
    setEvaluation(null);
  };

  const toggleLayer = (layer: Exclude<ActiveLayer, null>) => {
    setActiveLayer((curr) => (curr === layer ? null : layer));
  };

  return (
    <main className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Slim 48px Focus Header */}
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
            href="/play"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Bản đồ</span>
          </Link>

          {chapter && (
            <span className="hidden shrink-0 items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-ink)] sm:inline-flex">
              Ch.{chapter.order} • M.{level.order}
            </span>
          )}

          <h1 className="truncate text-sm font-bold text-[var(--text-ink)] sm:text-base">
            {level.title}
          </h1>

          <div
            className="hidden shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] md:inline-flex"
            aria-label={`Kỷ lục ${bestStars}/3 sao`}
          >
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`h-3 w-3 ${
                  idx <= bestStars
                    ? 'fill-[var(--accent-amber)] text-[var(--accent-amber)]'
                    : 'text-[var(--border-strong)]'
                }`}
                aria-hidden="true"
              />
            ))}
            <span className="ml-0.5">≤{level.starThresholds.parLines}d</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleLayer('mission')}
            aria-expanded={activeLayer === 'mission'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              activeLayer === 'mission'
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Đề bài</span>
          </button>

          <button
            type="button"
            onClick={() => toggleLayer('hints')}
            aria-expanded={activeLayer === 'hints'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              activeLayer === 'hints'
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-amber-800 [[data-theme=dark]_&]:text-[var(--accent-amber)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              Gợi ý{revealedHints > 0 ? ` (${revealedHints}/${level.hintsVi.length})` : ''}
            </span>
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
            <span className="hidden sm:inline">Biến</span>
          </button>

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

      {/* Floating Popover Layers (Đề bài / Gợi ý / Biến & Console) */}
      {isNavOpen && (
        <LessonNavDrawer
          isOpen={isNavOpen}
          mode="play"
          currentChapterId={level.chapterId}
          currentItemId={level.id}
          onClose={() => setIsNavOpen(false)}
        />
      )}

      <FocusLayerPopover
        isOpen={activeLayer === 'mission'}
        title="Nhiệm vụ màn chơi"
        onClose={() => setActiveLayer(null)}
      >
        <div className="space-y-2.5 text-sm">
          <p className="leading-relaxed text-[var(--text-ink)]">
            {level.descriptionVi}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Chuẩn 3 sao: <strong>≤ {level.starThresholds.parLines} dòng lệnh</strong> và không dùng gợi ý.
          </p>
        </div>
      </FocusLayerPopover>

      <FocusLayerPopover
        isOpen={activeLayer === 'hints'}
        title="Gợi ý từng bước"
        onClose={() => setActiveLayer(null)}
      >
        <HintDrawer
          hintsVi={level.hintsVi}
          revealedCount={revealedHints}
          onRevealNext={handleRevealNextHint}
        />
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
          aria-controls="play-pane-code"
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
          aria-controls="play-pane-stage"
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
        {/* Left Pane: 100% Codebase + Playback + Quick Commands */}
        <section
          id="play-pane-code"
          className={`${
            activeTab === 'code' ? 'flex' : 'hidden'
          } min-h-0 min-w-0 flex-col gap-2 lg:flex`}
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

          <div
            data-testid="robot-command-chips"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-2.5 py-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-subtle)]">
                  Lệnh:
                </span>
                {chapterCommands.map((cmd) => {
                  const isActive = selectedCmd === cmd.key;
                  return (
                    <button
                      key={cmd.key}
                      type="button"
                      data-testid={`cmd-chip-${cmd.key}`}
                      aria-pressed={isActive}
                      title={cmd.descVi}
                      onClick={() =>
                        setSelectedCmd((curr) => (curr === cmd.key ? null : cmd.key))
                      }
                      className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold transition cursor-pointer ${
                        isActive
                          ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {cmd.syntax}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleResetCode}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{level.prefillStarter ? 'Khôi phục mẫu' : 'Xóa trắng'}</span>
              </button>
            </div>
            {activeCommandDoc && (
              <p
                data-testid="cmd-chip-description"
                className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5 text-xs text-[var(--text-muted)]"
              >
                <code className="mr-1.5 font-mono font-semibold text-[var(--text-ink)]">
                  {activeCommandDoc.syntax}
                </code>
                {activeCommandDoc.descVi}
              </p>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <CodeEditor
              value={code}
              onChange={setCode}
              activeLine={currentStep?.line ?? null}
              errorLine={execution?.error?.line ?? null}
              mode={level.prefillStarter ? level.editorMode : 'free'}
              lockedLines={level.prefillStarter ? level.lockedLines : undefined}
              theme={theme}
            />
          </div>
        </section>

        {/* Right Pane: 100% 2.5D Model + Floating Step History Select Layer + Failure Alert */}
        <section
          id="play-pane-stage"
          className={`${
            activeTab === 'stage' ? 'flex' : 'hidden'
          } relative min-h-0 min-w-0 flex-col lg:flex`}
        >
          <IsoPuzzleStage
            world={currentStep?.worldState ?? level.initialWorld}
          />

          {showFailureBanner && evaluation && (
            <div
              data-testid="evaluation-feedback"
              role="status"
              className="pointer-events-auto absolute top-3 right-3 left-3 z-20 rounded-xl border border-[var(--accent-rose)]/45 bg-[var(--accent-rose-soft)]/95 px-3.5 py-2.5 text-[var(--text-ink)] shadow-md backdrop-blur-md"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-rose)]"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[var(--accent-rose)]">
                    Chưa đạt yêu cầu màn chơi
                  </p>
                  <ul className="list-disc space-y-0.5 pl-4 text-xs leading-snug text-[var(--text-ink)]">
                    {evaluation.reasonsVi.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <StepHistoryBar
            steps={steps}
            currentStepIndex={clampedStepIndex}
            onJumpToStep={handleJumpToStep}
            error={execution?.error}
          />
        </section>
      </div>

      <VictoryModal
        isOpen={isVictoryOpen}
        evaluation={evaluation}
        level={level}
        nextLevelHref={nextLevelHref}
        onReplay={handleReplay}
        onClose={() => setIsVictoryOpen(false)}
      />
    </main>
  );
}
