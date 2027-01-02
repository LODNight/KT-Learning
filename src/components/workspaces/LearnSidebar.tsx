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
    <div className="flex h-full w-full flex-col bg-[var(--bg-surface)]">
      {/* Editorial Course Header */}
      <div className="flex shrink-0 items-center justify-between px-4 pt-3.5 pb-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[var(--text-ink)]" aria-hidden="true" />
          <span className="text-xs font-extrabold tracking-tight text-[var(--text-ink)]">
            Khóa học
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] font-medium text-[var(--text-subtle)] tabular-nums">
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

      {/* Compact site nav ONLY inside mobile drawer (desktop has full top navbar) */}
      {onCloseMobile && (
        <nav
          aria-label="Chuyển trang nhanh"
          className="grid shrink-0 grid-cols-5 gap-0.5 border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 px-2 py-1.5 lg:hidden"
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
              className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      )}

      {/* Search bar */}
      <div className="shrink-0 px-3 pb-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Tìm kiếm bài lý thuyết hoặc khái niệm"
            placeholder="Tìm bài học, khái niệm..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-1.5 pl-8 pr-7 text-xs font-medium text-[var(--text-ink)] placeholder:text-[var(--text-subtle)] outline-none transition focus:border-[var(--ink-border)]"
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
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        {isSearching ? (
          <div data-testid="learn-sidebar-search-results" className="space-y-1">
            <div className="flex items-center justify-between px-1.5 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>Tìm thấy {searchResults.length} bài</span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="font-bold text-[var(--accent-emerald)] hover:underline cursor-pointer"
              >
                Xóa lọc
              </button>
            </div>
            {searchResults.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-strong)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
                Không tìm thấy bài phù hợp với “{trimmedQuery}”.
              </p>
            ) : (
              <ul className="space-y-1">
                {searchResults.map((item) => {
                  const ch = chapterById.get(item.chapterId);
                  const isActive = item.id === currentLessonId;
                  const isDone = Boolean(progress[item.id]?.completed);
                  const cls = `flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                    isActive
                      ? 'kt-tactile bg-[var(--eco-pill-bg)] font-bold text-[var(--eco-pill-ink)]'
                      : 'font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                  }`;
                  const content = (
                    <>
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
                <div className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[var(--text-subtle)]">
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
                  const chapterNum = String(chapter.order).padStart(2, '0');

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
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-[var(--bg-subtle)] cursor-pointer ${
                          isCurrentChapter
                            ? 'text-[var(--text-ink)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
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
                              className="h-3.5 w-3.5 shrink-0 opacity-50"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--ink-border)]/25 font-mono text-[10px] font-extrabold text-[var(--text-ink)]"
                            style={{ backgroundColor: `${chapter.accentColor}26` }}
                            aria-hidden="true"
                          >
                            {chapterNum}
                          </span>
                          <span
                            className={`truncate text-xs ${
                              isCurrentChapter ? 'font-extrabold' : 'font-semibold'
                            }`}
                          >
                            {chapter.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-semibold text-[var(--text-subtle)] tabular-nums">
                          {doneCount}/{lessons.length}
                        </span>
                      </button>

                      {isExpanded && (
                        <ul className="mt-1 ml-4 space-y-1 border-l border-[var(--border-strong)] pl-2.5">
                          {lessons.map((item) => {
                            const isActive = item.id === currentLessonId;
                            const isDone = Boolean(progress[item.id]?.completed);
                            const cls = `flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                              isActive
                                ? 'kt-tactile bg-[var(--eco-pill-bg)] font-bold text-[var(--eco-pill-ink)]'
                                : 'font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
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
                                    className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--eco-pill-ink)]"
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--eco-pill-ink)]" />
                                  </span>
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-[var(--border-strong)]"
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
                            <li className="pt-0.5">
                              <Link
                                href={`/play/${chapter.id}/${firstLevel.id}`}
                                prefetch={false}
                                data-testid="chapter-challenge-cta"
                                onClick={onCloseMobile}
                                className="flex items-center justify-between gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/70 px-2.5 py-1 text-[11px] font-bold text-[var(--text-ink)] transition hover:border-[var(--ink-border)] hover:bg-[var(--bg-elevated)]"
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

      {/* Editorial Progress Footer */}
      <div
        role="status"
        data-testid="nav-drawer-progress"
        className="flex shrink-0 flex-col gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/75 px-4 py-3"
      >
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono font-bold uppercase tracking-[0.07em] text-[var(--text-subtle)]">
            Tiến độ
          </span>
          <span className="font-mono font-extrabold text-[var(--text-ink)] tabular-nums">
            {totalDoneCount} / {LESSON_CATALOG.length} ({progressPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent-emerald)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
