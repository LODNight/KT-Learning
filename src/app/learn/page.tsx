'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  CHAPTERS,
  LESSON_CATALOG as LESSONS,
  getLessonCatalogByChapter as getLessonsByChapter,
  getLevelCatalogByChapter as getLevelsByChapter,
} from '@/content/catalog';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import type { ChapterMeta, LabSceneType } from '@/types/content';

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

export default function LearnMapPage() {
  const progress = useProgressStore((state) => state.progress);
  const { completedLessons } = computeTotals(progress);
  const percent =
    LESSONS.length > 0 ? Math.round((completedLessons / LESSONS.length) * 100) : 0;

  const nextLesson = useMemo(
    () => LESSONS.find((lesson) => !progress[lesson.id]?.completed) ?? null,
    [progress]
  );
  const autoChapterId =
    nextLesson?.chapterId ??
    CHAPTERS[CHAPTERS.length - 1]?.id ??
    CHAPTERS[0]?.id ??
    'ch1';

  const [pickedChapterId, setPickedChapterId] = useState<string | null>(null);
  const activeChapterId = pickedChapterId ?? autoChapterId;

  const stageGroups = useMemo(() => groupChaptersByStage(CHAPTERS), []);
  const activeChapter =
    CHAPTERS.find((c) => c.id === activeChapterId) ?? CHAPTERS[0];
  const activeLessons = useMemo(
    () => (activeChapter ? getLessonsByChapter(activeChapter.id) : []),
    [activeChapter]
  );
  const activeLevels = useMemo(
    () => (activeChapter ? getLevelsByChapter(activeChapter.id) : []),
    [activeChapter]
  );

  const activeDoneCount = activeLessons.filter((l) => progress[l.id]?.completed).length;
  const activePercent =
    activeLessons.length > 0
      ? Math.round((activeDoneCount / activeLessons.length) * 100)
      : 0;
  const activeSceneLabel = activeLessons[0]
    ? SCENE_LABELS[activeLessons[0].sceneType]
    : null;
  const firstLevel = activeLevels[0];
  const chapterPlayHref = firstLevel
    ? `/play/${activeChapter.id}/${firstLevel.id}`
    : '/play';

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
      {/* Compact Top Hero + 1-Click Resume CTA */}
      <section className="mb-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-blue-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-blue)]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lộ trình học trực quan {CHAPTERS.length} chương</span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Bản đồ Phòng thí nghiệm Python
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              Chọn chương bên trái để xem lộ trình bài học 2.5D, hoặc bấm học tiếp ngay vị trí đang dở.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-52 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                <span>Tiến độ toàn khóa</span>
                <span className="font-bold text-[var(--text-ink)]">
                  {completedLessons}/{LESSONS.length} bài ({percent}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-emerald)] transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>

            {nextLesson ? (
              <Link
                href={`/learn/${nextLesson.chapterId}/${nextLesson.id}`}
                data-testid="learn-resume-cta"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-blue)] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>
                  {completedLessons > 0 ? 'Học tiếp ngay' : 'Bắt đầu học ngay'}
                </span>
              </Link>
            ) : (
              <Link
                href="/play"
                data-testid="learn-resume-cta"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-emerald)] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
              >
                <Trophy className="h-4 w-4" aria-hidden="true" />
                <span>Hoàn thành 100% — Vào Game</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Mobile / Tablet Horizontal Chapter Pill Bar (< lg) */}
      <nav
        aria-label="Chọn nhanh chương học"
        className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {CHAPTERS.map((chapter) => {
          const chLessons = getLessonsByChapter(chapter.id);
          const done = chLessons.filter((l) => progress[l.id]?.completed).length;
          const isComplete = chLessons.length > 0 && done === chLessons.length;
          const isSelected = chapter.id === activeChapter.id;

          return (
            <button
              key={`mob-${chapter.id}`}
              type="button"
              onClick={() => setPickedChapterId(chapter.id)}
              aria-pressed={isSelected}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                isSelected
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
              }`}
            >
              <span>Ch.{chapter.order}</span>
              {isComplete && (
                <CheckCircle2
                  className="h-3.5 w-3.5 text-[var(--accent-emerald)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* 2-Column Master-Detail Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
        {/* Left Sidebar: 10 Chapters grouped into 3 Stages — unified calm palette */}
        <aside
          aria-label="Danh sách 10 chương Python"
          className="hidden space-y-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-2xs lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
        >
          {stageGroups.map((group) => (
            <div key={group.id} className="space-y-1.5">
              <h2 className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)]">
                {group.labelVi}
              </h2>
              <div className="space-y-1">
                {group.chapters.map((chapter) => {
                  const chLessons = getLessonsByChapter(chapter.id);
                  const done = chLessons.filter((l) => progress[l.id]?.completed).length;
                  const isComplete = chLessons.length > 0 && done === chLessons.length;
                  const isSelected = chapter.id === activeChapter.id;

                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      data-testid="chapter-card"
                      data-chapter-id={chapter.id}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => setPickedChapterId(chapter.id)}
                      className={`group flex w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-[var(--accent-blue)]/40 bg-[var(--accent-blue-soft)]/55 shadow-2xs'
                          : 'border-transparent bg-transparent hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold transition ${
                            isSelected
                              ? 'bg-[var(--accent-blue)] text-white'
                              : isComplete
                                ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] group-hover:text-[var(--text-ink)]'
                          }`}
                        >
                          {chapter.order}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`line-clamp-2 text-xs font-bold leading-snug ${
                              isSelected
                                ? 'text-[var(--accent-blue)]'
                                : 'text-[var(--text-ink)]'
                            }`}
                          >
                            {chapter.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-subtle)]">
                            {done}/{chLessons.length} bài
                          </div>
                        </div>
                      </div>

                      {isComplete ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 transition ${
                            isSelected
                              ? 'translate-x-0.5 text-[var(--accent-blue)]'
                              : 'text-[var(--text-subtle)] opacity-0 group-hover:opacity-100'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Right Detail Panel: Active Chapter Info + Vertical Lesson Roadmap */}
        {activeChapter && (
          <section
            data-testid="active-chapter-detail"
            className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xs"
          >
            <div className="p-6 sm:p-7">
              {/* Chapter Header — single 2.5D scene badge, unified blue accent */}
              <div className="border-b border-[var(--border-subtle)] pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-lg bg-[var(--accent-blue-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-blue)]">
                    Chương {activeChapter.order}
                  </span>
                  {activeSceneLabel && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                      <Sparkles className="h-3 w-3 text-[var(--accent-blue)]" aria-hidden="true" />
                      <span>Mô hình 2.5D: {activeSceneLabel}</span>
                    </span>
                  )}
                  <span className="text-xs font-semibold text-[var(--text-subtle)]">
                    • {activeDoneCount}/{activeLessons.length} bài ({activePercent}%)
                  </span>
                </div>

                <h2 className="mt-2.5 text-xl font-extrabold text-[var(--text-ink)] sm:text-2xl">
                  {activeChapter.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
                  {activeChapter.descriptionVi}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {activeChapter.concepts.map((concept) => (
                    <span
                      key={concept}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono text-xs text-[var(--text-muted)]"
                    >
                      {concept}
                    </span>
                  ))}
                </div>
              </div>

              {/* Vertical Lesson Stepper */}
              <ol className="relative mt-6 space-y-3">
                {activeLessons.map((lesson, idx) => {
                  const isCompleted = Boolean(progress[lesson.id]?.completed);
                  const isNextUp = nextLesson?.id === lesson.id;

                  return (
                    <li key={lesson.id} className="relative flex gap-3.5">
                      {/* Vertical timeline connector */}
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold ${
                            isCompleted
                              ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)] text-white'
                              : isNextUp
                                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white'
                                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            idx + 1
                          )}
                        </div>
                        <div
                          aria-hidden="true"
                          className={`my-1 w-0.5 flex-1 rounded-full ${
                            isCompleted
                              ? 'bg-[var(--accent-emerald)]/45'
                              : 'bg-[var(--border-subtle)]'
                          }`}
                        />
                      </div>

                      {/* Lesson Step Card */}
                      <Link
                        href={`/learn/${activeChapter.id}/${lesson.id}`}
                        className={`group mb-1 flex flex-1 flex-col justify-between gap-3 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
                          isNextUp
                            ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)]/30 hover:border-[var(--accent-blue)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/60'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-subtle)]">
                              Bài {lesson.order}
                            </span>
                            {isCompleted ? (
                              <span
                                data-testid={`lesson-completed-${lesson.id}`}
                                className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-emerald)]"
                              >
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                <span>Đã xong</span>
                              </span>
                            ) : isNextUp ? (
                              <span className="inline-flex items-center rounded-full bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-blue)]">
                                Đang học tiếp theo
                              </span>
                            ) : null}
                          </div>

                          <h3 className="text-base font-bold text-[var(--text-ink)] group-hover:text-[var(--accent-blue)]">
                            {lesson.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                            {lesson.subtitleVi}
                          </p>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl px-3.5 py-2 text-xs font-bold transition sm:self-center ${
                            isNextUp
                              ? 'bg-[var(--accent-blue)] text-white shadow-2xs group-hover:brightness-110'
                              : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-ink)] group-hover:border-[var(--accent-blue)] group-hover:text-[var(--accent-blue)]'
                          }`}
                        >
                          <span>{isCompleted ? 'Ôn lại' : 'Vào học'}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  );
                })}

                {/* Final Milestone: Calm Unified Bridge to Chapter's Game Challenge */}
                <li className="relative flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-ink)]">
                      <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>

                  <Link
                    href={chapterPlayHref}
                    data-testid="chapter-challenge-cta"
                    className="group flex flex-1 flex-col justify-between gap-3 rounded-2xl border border-[var(--border-strong)]/70 bg-[var(--bg-subtle)]/55 p-4 transition hover:border-[var(--accent-blue)] sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                        Thực chiến Chương {activeChapter.order} • {activeLevels.length} màn chơi
                      </div>
                      <div className="text-sm font-bold text-[var(--text-ink)] group-hover:text-[var(--accent-blue)]">
                        Áp dụng kiến thức Chương {activeChapter.order} vào Đấu trường Robot 2.5D
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-bold text-[var(--text-ink)] transition group-hover:border-[var(--accent-blue)] group-hover:bg-[var(--accent-blue)] group-hover:text-white sm:self-center">
                      <span>Chơi ngay</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              </ol>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
