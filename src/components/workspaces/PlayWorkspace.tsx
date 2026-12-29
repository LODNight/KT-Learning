'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  RotateCcw,
  Star,
} from 'lucide-react';
import { CodeEditor } from '@/components/editor/CodeEditor';
import {
  PlaybackBar,
  type PlaybackSpeed,
} from '@/components/editor/PlaybackBar';
import { IsoPuzzleStage } from '@/components/iso-stage/IsoPuzzleStage';
import { HintDrawer } from '@/components/play/HintDrawer';
import { VictoryModal } from '@/components/play/VictoryModal';
import { ExecutionVisualizer } from '@/components/visualizer/ExecutionVisualizer';
import {
  LEVELS,
  getChapter,
  getLevelsByChapter,
} from '@/content';
import { evaluateLevel, type EvaluationResult } from '@/engine/evaluator';
import { runPython } from '@/engine/python';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { EditorMode, LevelSpec } from '@/types/content';
import type { ExecutionResult } from '@/types/trace';

const MODE_BADGE: Record<EditorMode, { label: string; toneClass: string }> = {
  'fill-blank': {
    label: 'Điền khuyết',
    toneClass: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  },
  debug: {
    label: 'Sửa lỗi',
    toneClass: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
  },
  free: {
    label: 'Tự viết',
    toneClass: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]',
  },
};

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
};

export interface PlayWorkspaceProps {
  level: LevelSpec;
}

export function PlayWorkspace({ level }: PlayWorkspaceProps) {
  const theme = useThemeStore((state) => state.theme);
  const bestStars = useProgressStore(
    (state) => state.progress[level.id]?.stars ?? 0
  );
  const recordLevelResult = useProgressStore(
    (state) => state.recordLevelResult
  );

  const [code, setCode] = useState(level.starterCode);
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

  const chapterCommands = useMemo(() => {
    const keys = CHAPTER_COMMANDS[level.chapterId] ?? Object.keys(ALL_ROBOT_COMMANDS);
    return keys.map((key) => ({ key, ...ALL_ROBOT_COMMANDS[key] }));
  }, [level.chapterId]);
  const activeCommandDoc = selectedCmd ? ALL_ROBOT_COMMANDS[selectedCmd] : null;

  const executedCodeRef = useRef(level.starterCode);
  const recordedRunIdRef = useRef(0);

  const chapter = useMemo(() => getChapter(level.chapterId), [level.chapterId]);
  const modeBadge = MODE_BADGE[level.editorMode];
  const usedHints = revealedHints > 0;

  const nextLevelHref = useMemo(() => {
    const chapterLevels = getLevelsByChapter(level.chapterId);
    const localIdx = chapterLevels.findIndex((item) => item.id === level.id);
    if (localIdx >= 0 && localIdx + 1 < chapterLevels.length) {
      const next = chapterLevels[localIdx + 1];
      return `/play/${next.chapterId}/${next.id}`;
    }
    const globalIdx = LEVELS.findIndex((item) => item.id === level.id);
    if (globalIdx >= 0 && globalIdx + 1 < LEVELS.length) {
      const next = LEVELS[globalIdx + 1];
      return `/play/${next.chapterId}/${next.id}`;
    }
    return null;
  }, [level.chapterId, level.id]);

  const totalSteps = execution?.steps.length ?? 0;
  const clampedStepIndex =
    totalSteps > 0 ? Math.min(Math.max(currentStepIndex, 0), totalSteps - 1) : 0;
  const currentStep =
    execution && totalSteps > 0 ? execution.steps[clampedStepIndex] : null;
  const isAtFinalStep = totalSteps > 0 && clampedStepIndex >= totalSteps - 1;
  const showFailureBanner =
    evaluation !== null &&
    !evaluation.passed &&
    (totalSteps === 0 || isAtFinalStep || Boolean(execution?.error));

  // Auto-play timer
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

  // Stop auto-play cleanly when reaching the last step
  useEffect(() => {
    if (isPlaying && (totalSteps === 0 || currentStepIndex >= totalSteps - 1)) {
      setIsPlaying(false);
    }
  }, [isPlaying, currentStepIndex, totalSteps]);

  // Trigger completion once playback finishes on the final step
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
    executedCodeRef.current = code;
    setExecution(result);
    setEvaluation(evalResult);
    setRunId((prev) => prev + 1);
    setCurrentStepIndex(0);
    setIsVictoryOpen(false);
    setIsPlaying(result.steps.length > 1);
  };

  const handleResetCode = () => {
    setCode(level.starterCode);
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

  const handleRevealNextHint = () => {
    setRevealedHints((prev) => Math.min(level.hintsVi.length, prev + 1));
  };

  const handleReplay = () => {
    setIsVictoryOpen(false);
    setIsPlaying(false);
    setCurrentStepIndex(0);
    setExecution(null);
    setEvaluation(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6">
      {/* Header */}
      <header className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/play"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bản đồ màn chơi</span>
              </Link>
              {chapter && (
                <span
                  className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold text-white"
                  style={{ backgroundColor: chapter.accentColor }}
                >
                  Chương {chapter.order} • Màn {level.order}
                </span>
              )}
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${modeBadge.toneClass}`}
              >
                {modeBadge.label}
              </span>
            </div>

            <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-ink)] sm:text-2xl">
              {level.title}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
              <span className="mr-1 font-semibold text-[var(--text-ink)]">Nhiệm vụ:</span>
              {level.descriptionVi}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[var(--text-muted)]">
            <div className="flex items-center gap-0.5" aria-label={`Kỷ lục ${bestStars}/3 sao`}>
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`h-4 w-4 ${
                    idx <= bestStars
                      ? 'fill-[var(--accent-amber)] text-[var(--accent-amber)]'
                      : 'text-[var(--border-strong)]'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <span>Chuẩn {level.starThresholds.parLines} dòng</span>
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
          aria-controls="play-pane-code"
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
          aria-controls="play-pane-stage"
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
        {/* Left column: CodeEditor + ExecutionVisualizer */}
        <div
          id="play-pane-code"
          className={`${
            activeTab === 'code' ? 'flex' : 'hidden'
          } min-w-0 flex-col gap-4 lg:flex`}
        >
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Lệnh điều khiển Robot
              </h2>
              <button
                type="button"
                onClick={handleResetCode}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đặt lại code</span>
              </button>
            </div>
            <div
              data-testid="robot-command-chips"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2.5 py-2"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-subtle)]">
                  Lệnh nhanh:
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
                      className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold transition cursor-pointer ${
                        isActive
                          ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {cmd.syntax}
                    </button>
                  );
                })}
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

            <CodeEditor
              value={code}
              onChange={setCode}
              activeLine={currentStep?.line ?? null}
              errorLine={execution?.error?.line ?? null}
              mode={level.editorMode}
              lockedLines={level.lockedLines}
              theme={theme}
            />
          </section>

          <ExecutionVisualizer
            step={currentStep}
            error={execution?.error}
            totalSteps={totalSteps}
            currentStepIndex={clampedStepIndex}
            onJumpToStep={handleJumpToStep}
          />
        </div>

        {/* Right column: IsoPuzzleStage + HintDrawer + evaluation feedback */}
        <div
          id="play-pane-stage"
          className={`${
            activeTab === 'stage' ? 'flex' : 'hidden'
          } min-w-0 flex-col gap-4 lg:flex`}
        >
          <IsoPuzzleStage
            world={currentStep?.worldState ?? level.initialWorld}
            lastActionVi={currentStep?.explanationVi}
          />

          <HintDrawer
            hintsVi={level.hintsVi}
            revealedCount={revealedHints}
            onRevealNext={handleRevealNextHint}
          />

          {showFailureBanner && evaluation && (
            <div
              data-testid="evaluation-feedback"
              role="status"
              className="rounded-2xl border border-[var(--accent-rose)]/40 bg-[var(--accent-rose-soft)] p-4 text-[var(--text-ink)] shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-rose)]"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[var(--accent-rose)]">
                    Chưa đạt yêu cầu màn chơi
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--text-ink)]">
                    {evaluation.reasonsVi.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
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
