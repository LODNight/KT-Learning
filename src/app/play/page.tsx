'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  Play,
  Star,
  Trophy,
} from 'lucide-react';
import { ChallengeArenaSection } from '@/components/challenges/ChallengeArenaSection';
import { IsoOverworldMap } from '@/components/play/IsoOverworldMap';
import {
  CHAPTERS,
  LEVEL_CATALOG,
  getLessonCatalogByChapter,
  getLevelCatalogByChapter as getLevelsByChapter,
} from '@/content/catalog';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import type { EditorMode } from '@/types/content';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';

const ISLAND_NAMES: Record<string, string> = {
  ch1: 'Đảo Khởi Nguồn',
  ch2: 'Trạm Cổng Logic',
  ch3: 'Khu Vườn Vòng Lặp',
  ch4: 'Kho Kiện Hàng',
  ch5: 'Xưởng Chế Tạo Hàm',
  ch6: 'Tháp Giải Mã Chuỗi',
  ch7: 'Tủ Khóa Kho Báu',
  ch8: 'Đỉnh Tháp Đệ Quy',
  ch9: 'Bến Xưởng Robot OOP',
  ch10: 'Đấu Trường Tổng Kết',
};

const MODE_BADGE: Record<EditorMode, { label: string; toneClass: string }> = {
  'fill-blank': {
    label: 'Điền khuyết',
    toneClass: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  },
  debug: {
    label: 'Sửa lỗi',
    toneClass:
      'bg-[var(--accent-amber-soft)] text-amber-800 [[data-theme=dark]_&]:text-[var(--accent-amber)]',
  },
  free: {
    label: 'Tự viết',
    toneClass: 'bg-[var(--eco-pill-bg)] text-[var(--eco-pill-ink)]',
  },
};

function getPlayerRank(totalStars: number): string {
  if (totalStars >= 90) return 'Bậc thầy Python';
  if (totalStars >= 45) return 'Đội trưởng Đảo';
  if (totalStars >= 15) return 'Kỹ sư Robot';
  return 'Tân binh Vườn';
}

type PlayHubTab = 'chapters' | 'challenges';

export default function PlayMapPage() {
  const progress = useProgressStore((state) => state.progress);
  const { totalStars, completedLevels } = computeTotals(progress);
  const [activeTab, setActiveTab] = useState<PlayHubTab>('chapters');
  const [pickedChapterId, setPickedChapterId] = useState<string | null>(null);
  const [pickedLevelId, setPickedLevelId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'challenges') {
      setActiveTab('challenges');
    }
  }, []);

  const handleSelectTab = (tab: PlayHubTab) => {
    setActiveTab(tab);
    const url = tab === 'challenges' ? '/play?tab=challenges' : '/play';
    window.history.replaceState(null, '', url);
  };

  const nextUnfinishedLevel = useMemo(
    () => LEVEL_CATALOG.find((lvl) => !progress[lvl.id]?.completed) ?? null,
    [progress]
  );

  const activeChapterId =
    pickedChapterId ?? nextUnfinishedLevel?.chapterId ?? CHAPTERS[0].id;
  const activeChapter =
    CHAPTERS.find((c) => c.id === activeChapterId) ?? CHAPTERS[0];
  const activeLevels = useMemo(
    () => getLevelsByChapter(activeChapter.id),
    [activeChapter.id]
  );
  const activeLessons = useMemo(
    () => getLessonCatalogByChapter(activeChapter.id),
    [activeChapter.id]
  );

  const selectedLevel = useMemo(() => {
    if (pickedLevelId) {
      const explicit = activeLevels.find((l) => l.id === pickedLevelId);
      if (explicit) return explicit;
    }
    return activeLevels.find((l) => !progress[l.id]?.completed) ?? activeLevels[0];
  }, [activeLevels, pickedLevelId, progress]);

  const handleSelectIsland = (chapterId: string) => {
    setPickedChapterId(chapterId);
    setPickedLevelId(null);
  };

  const rankLabel = getPlayerRank(totalStars);
  const resumeTarget = nextUnfinishedLevel ?? LEVEL_CATALOG[0];
  const resumeHref = resumeTarget
    ? `/play/${resumeTarget.chapterId}/${resumeTarget.id}`
    : '/play';

  const selectedItem = progress[selectedLevel.id];
  const earnedStars = selectedItem?.stars ?? 0;
  const isSelectedDone = Boolean(selectedItem?.completed);
  const selectedBadge = MODE_BADGE[selectedLevel.editorMode];
  const firstLesson = activeLessons[0];
  const learnHref = firstLesson
    ? `/learn/${activeChapter.id}/${firstLesson.id}`
    : '/learn';

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-8 sm:py-6">
      {/* Arcade HUD Top Bar */}
      <div className="mb-5 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Chế độ Thực hành và Bài thi"
          className="inline-flex w-fit flex-wrap gap-1.5 rounded-2xl border-[1.5px] border-[var(--ink-border)] bg-[var(--bg-elevated)] p-1 shadow-[0_2px_0_var(--ink-border)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chapters'}
            onClick={() => handleSelectTab('chapters')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm cursor-pointer ${
              activeTab === 'chapters'
                ? 'bg-[var(--eco-pill-bg)] text-[var(--eco-pill-ink)] border border-[var(--ink-border)]/40'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Bản đồ Chiến dịch ({CHAPTERS.length} đảo)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'challenges'}
            onClick={() => handleSelectTab('challenges')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm cursor-pointer ${
              activeTab === 'challenges'
                ? 'bg-[var(--eco-pill-bg)] text-[var(--eco-pill-ink)] border border-[var(--ink-border)]/40'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
            <span>Thử thách &amp; Bài thi Robot</span>
          </button>
        </div>

        {/* Player HUD Status Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2.5 rounded-2xl border-[1.5px] border-[var(--ink-border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs shadow-[0_2px_0_var(--ink-border)]">
            <span className="inline-flex items-center gap-1 font-extrabold text-[var(--text-ink)]">
              <Trophy className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
              <span>{rankLabel}</span>
            </span>
            <span className="h-4 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 font-mono font-extrabold text-[var(--accent-amber)] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {totalStars}/{MAX_MVP_STARS}
            </span>
            <span className="h-4 w-px bg-[var(--border-strong)]" aria-hidden="true" />
            <span className="font-mono font-bold text-[var(--text-muted)] tabular-nums">
              {completedLevels}/{MAX_MVP_LEVELS} màn
            </span>
          </div>

          <Link
            href={resumeHref}
            data-testid="play-resume-cta"
            className="kt-tactile inline-flex items-center gap-1.5 rounded-2xl bg-[var(--eco-pill-bg)] px-4 py-2 text-xs font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95 sm:text-sm"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{completedLevels > 0 && nextUnfinishedLevel ? 'Chơi tiếp' : 'Bắt đầu'}</span>
          </Link>
        </div>
      </div>

      {activeTab === 'challenges' ? (
        <ChallengeArenaSection />
      ) : (
        <div className="space-y-4">
          {/* 10-Island Expedition Picker Strip */}
          <nav
            aria-label="Chọn đảo trong chiến dịch"
            className="flex gap-2 overflow-x-auto pb-1.5"
          >
            {CHAPTERS.map((chapter) => {
              const chLevels = getLevelsByChapter(chapter.id);
              const maxStars = chLevels.length * 3;
              const stars = chLevels.reduce(
                (sum, lv) => sum + (progress[lv.id]?.stars ?? 0),
                0
              );
              const allDone =
                chLevels.length > 0 &&
                chLevels.every((lv) => progress[lv.id]?.completed);
              const isActive = chapter.id === activeChapter.id;
              const islandName = ISLAND_NAMES[chapter.id] ?? chapter.title;

              return (
                <button
                  key={chapter.id}
                  type="button"
                  data-testid="play-chapter-card"
                  aria-pressed={isActive}
                  onClick={() => handleSelectIsland(chapter.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-left transition cursor-pointer ${
                    isActive
                      ? 'kt-tactile bg-[var(--eco-pill-bg)] text-[var(--eco-pill-ink)]'
                      : 'border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-ink)] hover:border-[var(--ink-border)]'
                  }`}
                >
                  <span
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--ink-border)]/25 font-mono text-xs font-extrabold text-[var(--text-ink)]"
                    style={{ backgroundColor: `${chapter.accentColor}2E` }}
                  >
                    {allDone ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
                    ) : (
                      chapter.order
                    )}
                  </span>
                  <div className="leading-tight">
                    <div className="whitespace-nowrap text-xs font-extrabold">
                      {islandName}
                    </div>
                    <div className="font-mono text-[10px] font-bold opacity-75 tabular-nums">
                      ★ {stars}/{maxStars}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Main 2-Column Game Overworld + Mission Briefing Card */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.9fr)]">
            {/* Left: Interactive 2.5D Isometric Island Map */}
            <IsoOverworldMap
              chapter={activeChapter}
              islandName={ISLAND_NAMES[activeChapter.id] ?? activeChapter.title}
              levels={activeLevels}
              selectedLevelId={selectedLevel.id}
              nextUnfinishedLevelId={nextUnfinishedLevel?.id ?? null}
              progress={progress}
              onSelectLevel={(id) => setPickedLevelId(id)}
            />

            {/* Right: Tactile Mission Briefing Card */}
            <aside
              data-testid="mission-briefing-card"
              className="flex flex-col justify-between gap-4 rounded-3xl border-[1.5px] border-[var(--ink-border)] bg-[var(--bg-elevated)] p-5 shadow-[0_3px_0_var(--ink-border)]"
            >
              <div className="space-y-3.5">
                {/* Island & Mode Tag Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                    Đảo {activeChapter.order} •{' '}
                    {selectedLevel.order === 0
                      ? 'Màn đệm'
                      : `Màn ${selectedLevel.order}`}
                  </span>
                  <span
                    className={`rounded-full border border-[var(--ink-border)]/20 px-2.5 py-0.5 text-[11px] font-extrabold ${selectedBadge.toneClass}`}
                  >
                    {selectedBadge.label}
                  </span>
                </div>

                {/* Mission Title & Story */}
                <div className="space-y-1.5">
                  <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-ink)]">
                    {selectedLevel.title}
                  </h1>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-[13px]">
                    {selectedLevel.descriptionVi}
                  </p>
                </div>

                {/* 3-Star Trophy Box */}
                <div
                  data-testid={`level-stars-${selectedLevel.id}`}
                  data-stars={earnedStars}
                  aria-label={`Đạt ${earnedStars}/3 sao`}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3"
                >
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={`h-6 w-6 transition ${
                          idx <= earnedStars
                            ? 'fill-[var(--accent-amber)] text-[var(--ink-border)]'
                            : 'fill-[var(--bg-subtle)] text-[var(--border-strong)]'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-extrabold text-[var(--text-ink)] tabular-nums">
                      {earnedStars}/3 sao
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {isSelectedDone ? 'Đã chinh phục' : 'Sẵn sàng xuất phát'}
                    </div>
                  </div>
                </div>

                {/* Primary Arcade Launch Button */}
                <Link
                  href={`/play/${activeChapter.id}/${selectedLevel.id}`}
                  data-testid="play-mission-cta"
                  prefetch={false}
                  className="kt-tactile flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--eco-pill-bg)] px-5 py-3 text-sm font-extrabold text-[var(--eco-pill-ink)] transition hover:brightness-95"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>{isSelectedDone ? 'CHƠI LẠI MÀN NÀY' : 'BẮT ĐẦU MÀN CHƠI'}</span>
                </Link>

                {/* Island Stage Quick Switcher */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wide text-[var(--text-subtle)]">
                    Các màn trên {ISLAND_NAMES[activeChapter.id] ?? activeChapter.title}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeLevels.map((lvl) => {
                      const active = lvl.id === selectedLevel.id;
                      const st = progress[lvl.id]?.stars ?? 0;
                      const done = Boolean(progress[lvl.id]?.completed);
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setPickedLevelId(lvl.id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-mono text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'border-[1.5px] border-[var(--ink-border)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                              : done
                                ? 'border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                                : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--ink-border)] hover:text-[var(--text-ink)]'
                          }`}
                        >
                          <span>{lvl.order === 0 ? 'Đệm' : `M${lvl.order}`}</span>
                          <span className="text-[10px]">
                            {done ? `★${st}` : '○'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Compact Theory Bridge */}
              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Bí ý tưởng? Xem lại mẹo Chương {activeChapter.order}
                </span>
                <Link
                  href={learnHref}
                  prefetch={false}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-ink)] transition hover:border-[var(--ink-border)]"
                >
                  <BookOpen className="h-3 w-3" aria-hidden="true" />
                  <span>Ôn lý thuyết</span>
                </Link>
              </div>
            </aside>
          </div>
        </div>
      )}
    </main>
  );
}
