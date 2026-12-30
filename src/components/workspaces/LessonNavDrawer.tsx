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

      {/* Slide-over Panel */}
      <aside className="relative z-10 flex h-full w-[min(86vw,340px)] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <span className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-ink)]">
            {mode === 'learn'
              ? `Mục lục Bài học (${CHAPTERS.length} chương)`
              : `Mục lục Thử thách (${LEVEL_CATALOG.length} màn)`}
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

        {/* Quick Site Navigation */}
        <nav
          aria-label="Chuyển trang nhanh"
          className="grid shrink-0 grid-cols-5 gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-2"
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

        {/* Collapsible 10-Chapter Curriculum List */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-1.5">
          {CHAPTERS.map((chapter) => {
            const items =
              mode === 'learn'
                ? getLessonCatalogByChapter(chapter.id)
                : getLevelCatalogByChapter(chapter.id);
            const doneCount = items.filter((item) => progress[item.id]?.completed).length;
            const isExpanded = expandedChapterId === chapter.id;
            const isCurrentChapter = chapter.id === currentChapterId;

            return (
              <div
                key={chapter.id}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedChapterId((curr) => (curr === chapter.id ? '' : chapter.id))
                  }
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-[var(--bg-subtle)]/70 cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold ${
                        isCurrentChapter
                          ? 'bg-[var(--accent-blue)] text-white'
                          : doneCount === items.length && items.length > 0
                            ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {chapter.order}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[var(--text-ink)]">
                        {chapter.title}
                      </div>
                      <div className="text-[10px] text-[var(--text-subtle)]">
                        {doneCount}/{items.length} {mode === 'learn' ? 'bài' : 'màn'}
                      </div>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  )}
                </button>

                {isExpanded && (
                  <ul className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 space-y-0.5">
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
                            onClick={onClose}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition ${
                              isActive
                                ? 'bg-[var(--accent-blue-soft)] font-bold text-[var(--accent-blue)]'
                                : 'font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)]'
                            }`}
                          >
                            <span className="min-w-0 truncate">
                              {mode === 'learn'
                                ? `B.${item.order}`
                                : item.order === 0
                                  ? 'Đệm'
                                  : `M.${item.order}`}
                              : {item.title}
                            </span>
                            {mode === 'play' && itemProgress?.stars ? (
                              <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-bold text-[var(--accent-amber)]">
                                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                                {itemProgress.stars}
                              </span>
                            ) : isDone ? (
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-emerald)]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
