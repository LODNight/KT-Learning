'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Gamepad2, Star } from 'lucide-react';
import {
  CHAPTERS,
  getLevelCatalogByChapter as getLevelsByChapter,
} from '@/content/catalog';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import type { EditorMode } from '@/types/content';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';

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

export default function PlayMapPage() {
  const progress = useProgressStore((state) => state.progress);
  const { totalStars, completedLevels } = computeTotals(progress);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <section className="mb-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-amber-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-amber)]">
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chinh phục {MAX_MVP_LEVELS} màn chơi Robot 2.5D</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Bản đồ Thử thách Giải đố
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              Mỗi chương gồm các màn chơi tăng dần từ điền khuyết, tìm và sửa lỗi đến
              tự viết mã hoàn chỉnh. Hoàn thành ngắn gọn để giành trọn 3 sao mỗi màn!
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4">
            <div className="text-center">
              <div className="inline-flex items-center gap-1 text-xl font-extrabold text-[var(--accent-amber)]">
                <Star className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>
                  {totalStars}/{MAX_MVP_STARS}
                </span>
              </div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Tổng số sao</p>
            </div>
            <div className="h-8 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
            <div className="text-center">
              <div className="text-xl font-extrabold text-[var(--text-ink)]">
                {completedLevels}/{MAX_MVP_LEVELS}
              </div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Màn đã vượt qua</p>
            </div>
          </div>
        </div>
      </section>

      <div className="space-y-6">
        {CHAPTERS.map((chapter) => {
          const levels = getLevelsByChapter(chapter.id);
          const chapterMaxStars = levels.length * 3;
          const chapterStars = levels.reduce(
            (sum, lvl) => sum + (progress[lvl.id]?.stars ?? 0),
            0
          );

          return (
            <article
              key={chapter.id}
              data-testid="play-chapter-card"
              className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xs"
            >
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: chapter.accentColor }}
                aria-hidden="true"
              />
              <div className="p-6 sm:p-7">
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 md:flex-row md:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: chapter.accentColor }}
                      >
                        Chương {chapter.order}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-amber)]">
                        <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>
                          {chapterStars}/{chapterMaxStars} sao
                        </span>
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-[var(--text-ink)]">
                      {chapter.title}
                    </h2>
                    <p className="text-sm text-[var(--text-muted)]">
                      {chapter.subtitleVi}
                    </p>
                  </div>

                  <Link
                    href="/learn"
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] md:self-center"
                  >
                    <span>Xem lại lý thuyết Chương {chapter.order}</span>
                  </Link>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {levels.map((level) => {
                    const item = progress[level.id];
                    const earnedStars = item?.stars ?? 0;
                    const isCompleted = Boolean(item?.completed);
                    const badge = MODE_BADGE[level.editorMode];

                    return (
                      <Link
                        key={level.id}
                        href={`/play/${chapter.id}/${level.id}`}
                        className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                      >
                        <div>
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
                              <span>Màn {level.order}</span>
                              {isCompleted && (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 text-[var(--accent-emerald)]"
                                  aria-hidden="true"
                                />
                              )}
                            </span>

                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.toneClass}`}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-[var(--text-ink)] group-hover:text-[var(--accent-blue)]">
                            {level.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                            {level.descriptionVi}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                          <div
                            data-testid={`level-stars-${level.id}`}
                            data-stars={earnedStars}
                            aria-label={`Đạt ${earnedStars}/3 sao`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-muted)]"
                          >
                            {[1, 2, 3].map((idx) => (
                              <Star
                                key={idx}
                                className={`h-3.5 w-3.5 ${
                                  idx <= earnedStars
                                    ? 'fill-[var(--accent-amber)] text-[var(--accent-amber)]'
                                    : 'text-[var(--border-strong)]'
                                }`}
                                aria-hidden="true"
                              />
                            ))}
                            <span className="ml-1">{earnedStars}/3</span>
                          </div>

                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-blue)]">
                            <span>{isCompleted ? 'Chơi lại' : 'Thử sức'}</span>
                            <ArrowRight
                              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
