'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, Gamepad2, Sparkles } from 'lucide-react';
import {
  CHAPTERS,
  LESSON_CATALOG as LESSONS,
  getLessonCatalogByChapter as getLessonsByChapter,
} from '@/content/catalog';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import type { LabSceneType } from '@/types/content';

const SCENE_LABELS: Record<LabSceneType, string> = {
  variables: 'Khối biến & Kiểu',
  branching: 'Cổng logic rẽ nhánh',
  loop: 'Đường ray vòng lặp',
  list: 'Khay chỉ số List',
  function: 'Trạm hàm & Stack',
  string: 'Băng ký tự & Slicing',
  dict: 'Tủ khóa Key–Value',
  oop: 'Xưởng Bản thiết kế OOP',
  algo: 'Cầu chì & Sàn Thuật toán',
};

export default function LearnMapPage() {
  const progress = useProgressStore((state) => state.progress);
  const { completedLessons } = computeTotals(progress);
  const percent = LESSONS.length > 0 ? Math.round((completedLessons / LESSONS.length) * 100) : 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <section className="mb-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-blue-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-blue)]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lộ trình học trực quan {CHAPTERS.length} chương</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Bản đồ Phòng thí nghiệm Python
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              Mỗi bài học cho phép bạn chạy từng dòng mã và quan sát sự thay đổi của biến,
              cổng điều kiện, vòng lặp, danh sách và hàm ngay trên sân khấu 2.5D.
            </p>
          </div>

          <div className="min-w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span>Tiến độ học tập</span>
              <span className="font-bold text-[var(--text-ink)]">
                {completedLessons}/{LESSONS.length} bài
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-emerald)] transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--text-subtle)]">
              Hoàn thành từng bài rồi chuyển sang chế độ Game để thực chiến!
            </p>
          </div>
        </div>
      </section>

      <div className="space-y-6">
        {CHAPTERS.map((chapter) => {
          const lessons = getLessonsByChapter(chapter.id);
          const doneCount = lessons.filter((l) => progress[l.id]?.completed).length;

          return (
            <article
              key={chapter.id}
              data-testid="chapter-card"
              className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xs"
            >
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: chapter.accentColor }}
                aria-hidden="true"
              />
              <div className="p-6 sm:p-7">
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 md:flex-row md:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: chapter.accentColor }}
                      >
                        Chương {chapter.order}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)]">
                        {doneCount}/{lessons.length} bài hoàn thành
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-[var(--text-ink)]">
                      {chapter.title}
                    </h2>
                    <p className="text-sm font-medium text-[var(--text-muted)]">
                      {chapter.subtitleVi}
                    </p>
                    <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-subtle)]">
                      {chapter.descriptionVi}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {chapter.concepts.map((concept) => (
                        <span
                          key={concept}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono text-xs text-[var(--text-muted)]"
                        >
                          {concept}
                        </span>
                      ))}
                    </div>
                  </div>

                  <Link
                    href="/play"
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Gamepad2 className="h-3.5 w-3.5 text-[var(--accent-amber)]" aria-hidden="true" />
                    <span>Thử thách Chương {chapter.order}</span>
                  </Link>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {lessons.map((lesson) => {
                    const isCompleted = Boolean(progress[lesson.id]?.completed);
                    return (
                      <Link
                        key={lesson.id}
                        href={`/learn/${chapter.id}/${lesson.id}`}
                        className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                      >
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--text-muted)]">
                              Bài {lesson.order}
                            </span>

                            {isCompleted ? (
                              <span
                                data-testid={`lesson-completed-${lesson.id}`}
                                className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-emerald)]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Đã xong</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-subtle)]">
                                <Sparkles className="h-3 w-3" aria-hidden="true" />
                                <span>{SCENE_LABELS[lesson.sceneType]}</span>
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-[var(--text-ink)] group-hover:text-[var(--accent-blue)]">
                            {lesson.title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                            {lesson.subtitleVi}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs font-semibold text-[var(--accent-blue)]">
                          <span>{isCompleted ? 'Ôn lại bài học' : 'Mở phòng thí nghiệm'}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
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
