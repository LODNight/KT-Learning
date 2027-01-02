'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Gamepad2,
  Home,
  Star,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  CHAPTERS,
  LESSON_CATALOG,
  LEVEL_CATALOG,
  getLessonCatalogByChapter,
  getLevelCatalogByChapter,
} from '@/content/catalog';
import { useProgressStore } from '@/store/useProgressStore';

export interface LessonNavDrawerProps {
  isOpen: boolean;
  mode: 'learn' | 'play';
  currentChapterId: string;
  currentItemId: string;
  onClose: () => void;
}

/**
 * Compact slide-over navigation menu inside Focus Mode (/learn/... & /play/...).
 * Lets learners jump directly to any chapter, lesson, level, or main page without leaving the workspace.
 */
export function LessonNavDrawer({
  isOpen,
  mode,
  currentChapterId,
  currentItemId,
  onClose,
}: LessonNavDrawerProps) {
  const progress = useProgressStore((state) => state.progress);
  const [expandedChapterId, setExpandedChapterId] = useState<string>(currentChapterId);

  useEffect(() => {
    setExpandedChapterId(currentChapterId);
  }, [currentChapterId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const allItems = mode === 'learn' ? LESSON_CATALOG : LEVEL_CATALOG;
  const totalDoneCount = allItems.filter((item) => progress[item.id]?.completed).length;
  const progressPct = allItems.length > 0 ? Math.round((totalDoneCount / allItems.length) * 100) : 0;

  return (
    <div
      data-testid="lesson-nav-drawer"
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="Menu chuyển hướng bài học"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel (OS Visualized clean tree style, kept as non-fixed drawer) */}
      <aside className="relative z-10 flex h-full w-[min(86vw,320px)] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
            <span className="text-sm font-bold text-[var(--text-ink)]">
              {mode === 'learn' ? 'Khóa học' : 'Thử thách'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[var(--text-subtle)] tabular-nums">
              {allItems.length} {mode === 'learn' ? 'bài' : 'màn'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu"
              className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Quick Site Navigation */}
        <nav
          aria-label="Chuyển trang nhanh"
          className="grid shrink-0 grid-cols-5 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-2.5 py-2"
        >
          {[
            { href: '/', label: 'Trang chủ', icon: Home },
            { href: '/learn', label: 'Học', icon: BookOpen },
            { href: '/play', label: 'Game', icon: Gamepad2 },
            { href: '/leaderboard', label: 'Xếp hạng', icon: Trophy },
            { href: '/profile', label: 'Hồ sơ', icon: User },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-blue)]"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        {/* Flat, airy collapsible curriculum tree (OS Visualized style) */}
        <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {CHAPTERS.map((chapter) => {
            const items =
              mode === 'learn'
                ? getLessonCatalogByChapter(chapter.id)
                : getLevelCatalogByChapter(chapter.id);
            const doneCount = items.filter((item) => progress[item.id]?.completed).length;
            const isExpanded = expandedChapterId === chapter.id;
            const isCurrentChapter = chapter.id === currentChapterId;
            const chapterNum = String(chapter.order).padStart(2, '0');

            return (
              <section key={chapter.id} className="py-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedChapterId((curr) => (curr === chapter.id ? '' : chapter.id))
                  }
                  aria-expanded={isExpanded}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-[var(--bg-subtle)]/70 cursor-pointer ${
                    isCurrentChapter
                      ? 'text-[var(--accent-blue)]'
                      : 'text-[var(--text-ink)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                    )}
                    <span className="truncate text-xs font-bold">
                      {chapterNum}. {chapter.title}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-[var(--text-subtle)] tabular-nums">
                    {doneCount}/{items.length}
                  </span>
                </button>

                {isExpanded && (
                  <ul className="mt-1 ml-3.5 space-y-0.5 border-l border-[var(--border-subtle)] pl-2.5">
                    {items.map((item) => {
                      const isActive = item.id === currentItemId;
                      const itemProgress = progress[item.id];
                      const isDone = Boolean(itemProgress?.completed);
                      const href =
                        mode === 'learn'
                          ? `/learn/${chapter.id}/${item.id}`
                          : `/play/${chapter.id}/${item.id}`;

                      return (
                        <li key={item.id}>
                          <Link
                            href={href}
                            prefetch={false}
                            onClick={onClose}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition ${
                              isActive
                                ? 'bg-[var(--accent-blue-soft)] font-bold text-[var(--accent-blue)]'
                                : 'font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-ink)]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              {isDone ? (
                                <CheckCircle2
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
                                  className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--border-strong)]/65"
                                />
                              )}
                              <span className="min-w-0 truncate">{item.title}</span>
                            </span>
                            {mode === 'play' && itemProgress?.stars ? (
                              <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-bold text-[var(--accent-amber)]">
                                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                                {itemProgress.stars}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>

        {/* Single-row Progress Footer (OS Visualized style) */}
        <div
          role="status"
          data-testid="nav-drawer-progress"
          className="flex shrink-0 items-center gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 px-4 py-3 text-xs"
        >
          <span className="shrink-0 font-bold text-[var(--text-ink)]">Tiến độ</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-blue)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
            {totalDoneCount} / {allItems.length}
          </span>
        </div>
      </aside>
    </div>
  );
}
