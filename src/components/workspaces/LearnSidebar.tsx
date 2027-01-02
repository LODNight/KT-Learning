'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Gamepad2,
  Home,
  Search,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  CHAPTERS,
  LESSON_CATALOG,
  getLessonCatalogByChapter,
  getLevelCatalogByChapter,
} from '@/content/catalog';
import { useProgressStore } from '@/store/useProgressStore';
import type { ChapterMeta } from '@/types/content';

export interface LearnSidebarProps {
  currentChapterId: string;
  currentLessonId: string;
  onSelectLesson?: (lessonId: string) => void;
  onCloseMobile?: () => void;
}

interface StageGroup {
  id: string;
  labelVi: string;
  chapters: ChapterMeta[];
}

function groupChaptersByStage(chapters: ChapterMeta[]): StageGroup[] {
  const groups: StageGroup[] = [
    { id: 'stage-1', labelVi: 'Chặng 1 • Nền tảng', chapters: [] },
    { id: 'stage-2', labelVi: 'Chặng 2 • Dữ liệu & Tư duy', chapters: [] },
    { id: 'stage-3', labelVi: 'Chặng 3 • Kỹ sư Python', chapters: [] },
  ];
  for (const ch of chapters) {
    if (ch.order <= 5) groups[0].chapters.push(ch);
    else if (ch.order <= 8) groups[1].chapters.push(ch);
    else groups[2].chapters.push(ch);
  }
  return groups.filter((g) => g.chapters.length > 0);
}

function normalizeVi(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function LearnSidebar({
  currentChapterId,
  currentLessonId,
  onSelectLesson,
  onCloseMobile,
}: LearnSidebarProps) {
  const progress = useProgressStore((state) => state.progress);
  const [expandedChapterId, setExpandedChapterId] = useState<string>(currentChapterId);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setExpandedChapterId(currentChapterId);
  }, [currentChapterId]);

  const stageGroups = useMemo(() => groupChaptersByStage(CHAPTERS), []);
  const chapterById = useMemo(
    () => new Map(CHAPTERS.map((ch) => [ch.id, ch])),
    []
  );

  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = normalizeVi(trimmedQuery);
  const isSearching = normalizedQuery.length > 0;

  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    return LESSON_CATALOG.filter((lesson) => {
      const ch = chapterById.get(lesson.chapterId);
      const haystack = normalizeVi(
        [
          lesson.title,
          lesson.subtitleVi,
          ch?.title ?? '',
          ch?.subtitleVi ?? '',
          ...(ch?.concepts ?? []),
        ].join(' ')
      );
      return haystack.includes(normalizedQuery);
    });
  }, [isSearching, normalizedQuery, chapterById]);

  const totalDoneCount = LESSON_CATALOG.filter(
    (item) => progress[item.id]?.completed
  ).length;
  const progressPct =
    LESSON_CATALOG.length > 0
      ? Math.round((totalDoneCount / LESSON_CATALOG.length) * 100)
      : 0;

  return (
    <div className="flex h-full w-full flex-col bg-[var(--bg-elevated)]">
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
          <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-ink)]">
            Mục lục • {CHAPTERS.length} chương
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
            {LESSON_CATALOG.length} bài
          </span>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng mục lục"
              className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)] cursor-pointer lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Compact site nav */}
      <nav
        aria-label="Chuyển trang nhanh"
        className="grid shrink-0 grid-cols-5 gap-0.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-2 py-1.5"
      >
        {[
          { href: '/', label: 'Chính', icon: Home },
          { href: '/play', label: 'Game', icon: Gamepad2 },
          { href: '/challenges', label: 'Đấu', icon: Bot },
          { href: '/leaderboard', label: 'Top', icon: Trophy },
          { href: '/profile', label: 'Hồ sơ', icon: User },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onCloseMobile}
            className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-blue)]"
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      {/* Instant accent-insensitive search */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] px-2.5 py-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Tìm kiếm bài lý thuyết hoặc khái niệm"
            placeholder="Tìm bài học, khái niệm..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-7 text-xs font-medium text-[var(--text-ink)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent-blue)]"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Tree or Search Results */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2.5">
        {isSearching ? (
          <div data-testid="learn-sidebar-search-results" className="space-y-1">
            <div className="flex items-center justify-between px-1.5 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Tìm thấy {searchResults.length} bài</span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[var(--accent-blue)] hover:underline cursor-pointer"
              >
                Xóa lọc
              </button>
            </div>
            {searchResults.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-strong)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
                Không tìm thấy bài phù hợp với “{trimmedQuery}”.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {searchResults.map((item) => {
                  const ch = chapterById.get(item.chapterId);
                  const isActive = item.id === currentLessonId;
                  const isDone = Boolean(progress[item.id]?.completed);
                  const content = (
                    <>
                      <span className="flex min-w-0 items-center gap-2">
                        {isDone ? (
                          <CheckCircle2
                            data-testid={`lesson-completed-${item.id}`}
                            className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[10px] font-bold text-[var(--text-subtle)]">
                            {ch?.order ?? '?'}.{item.order}
                          </span>
                        )}
                        <span className="min-w-0 truncate">{item.title}</span>
                      </span>
                    </>
                  );
                  const cls = `flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                    isActive
                      ? 'bg-[var(--accent-blue-soft)] font-bold text-[var(--accent-blue)]'
                      : 'font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]/70'
                  }`;
                  return (
                    <li key={item.id}>
                      {onSelectLesson ? (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectLesson(item.id);
                            onCloseMobile?.();
                          }}
                          aria-current={isActive ? 'page' : undefined}
                          className={`${cls} cursor-pointer`}
                        >
                          {content}
                        </button>
                      ) : (
                        <Link
                          href={`/learn/${item.chapterId}/${item.id}`}
                          prefetch={false}
                          onClick={onCloseMobile}
                          aria-current={isActive ? 'page' : undefined}
                          className={cls}
                        >
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {stageGroups.map((stage) => (
              <div key={stage.id} className="space-y-0.5">
                <div className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-[0.07em] text-[var(--text-subtle)]">
                  {stage.labelVi}
                </div>
                {stage.chapters.map((chapter) => {
                  const lessons = getLessonCatalogByChapter(chapter.id);
                  const levels = getLevelCatalogByChapter(chapter.id);
                  const doneCount = lessons.filter(
                    (item) => progress[item.id]?.completed
                  ).length;
                  const isExpanded = expandedChapterId === chapter.id;
                  const isCurrentChapter = chapter.id === currentChapterId;
                  const firstLevel = levels[0];

                  return (
                    <section key={chapter.id} className="py-0.5">
                      <button
                        type="button"
                        data-testid={`sidebar-chapter-${chapter.id}`}
                        onClick={() =>
                          setExpandedChapterId((curr) =>
                            curr === chapter.id ? '' : chapter.id
                          )
                        }
                        aria-expanded={isExpanded}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-[var(--bg-subtle)]/70 cursor-pointer ${
                          isCurrentChapter
                            ? 'text-[var(--accent-blue)]'
                            : 'text-[var(--text-ink)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          {isExpanded ? (
                            <ChevronDown
                              className="h-3.5 w-3.5 shrink-0 opacity-70"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-3.5 w-3.5 shrink-0 opacity-60"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate text-xs font-bold">
                            {String(chapter.order).padStart(2, '0')}. {chapter.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-semibold text-[var(--text-subtle)] tabular-nums">
                          {doneCount}/{lessons.length}
                        </span>
                      </button>

                      {isExpanded && (
                        <ul className="mt-1 ml-3.5 space-y-0.5 border-l border-[var(--border-subtle)] pl-2">
                          {lessons.map((item) => {
                            const isActive = item.id === currentLessonId;
                            const isDone = Boolean(progress[item.id]?.completed);
                            const cls = `flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                              isActive
                                ? 'bg-[var(--accent-blue-soft)] font-bold text-[var(--accent-blue)]'
                                : 'font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-ink)]'
                            }`;
                            const body = (
                              <>
                                {isDone ? (
                                  <CheckCircle2
                                    data-testid={`lesson-completed-${item.id}`}
                                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]"
                                    aria-hidden="true"
                                  />
                                ) : isActive ? (
                                  <span
                                    aria-hidden="true"
                                    className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent-blue)]"
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-blue)]" />
                                  </span>
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--border-strong)]/60"
                                  />
                                )}
                                <span className="min-w-0 truncate">{item.title}</span>
                              </>
                            );

                            return (
                              <li key={item.id}>
                                {onSelectLesson ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectLesson(item.id);
                                      onCloseMobile?.();
                                    }}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`${cls} cursor-pointer`}
                                  >
                                    {body}
                                  </button>
                                ) : (
                                  <Link
                                    href={`/learn/${chapter.id}/${item.id}`}
                                    prefetch={false}
                                    onClick={onCloseMobile}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={cls}
                                  >
                                    {body}
                                  </Link>
                                )}
                              </li>
                            );
                          })}

                          {firstLevel && (
                            <li className="pt-1">
                              <Link
                                href={`/play/${chapter.id}/${firstLevel.id}`}
                                prefetch={false}
                                data-testid="chapter-challenge-cta"
                                onClick={onCloseMobile}
                                className="flex items-center justify-between gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)]/70 bg-[var(--bg-surface)]/70 px-2 py-1 text-[11px] font-bold text-[var(--text-ink)] transition hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <Gamepad2 className="h-3 w-3" aria-hidden="true" />
                                  <span>Thực chiến Ch.{chapter.order}</span>
                                </span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </Link>
                            </li>
                          )}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer progress bar */}
      <div
        role="status"
        data-testid="nav-drawer-progress"
        className="flex shrink-0 items-center gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 px-3 py-2.5 text-[11px]"
      >
        <span className="shrink-0 font-bold text-[var(--text-ink)]">Tiến độ</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent-emerald)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="shrink-0 font-mono font-bold text-[var(--text-muted)] tabular-nums">
          {totalDoneCount}/{LESSON_CATALOG.length} ({progressPct}%)
        </span>
      </div>
    </div>
  );
}
