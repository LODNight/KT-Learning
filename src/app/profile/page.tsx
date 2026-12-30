'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Gamepad2,
  LogIn,
  Sparkles,
  Star,
  Trophy,
  Upload,
  User,
} from 'lucide-react';
import { AuthModal } from '@/components/auth/AuthModal';
import {
  CHAPTERS,
  LESSON_CATALOG as LESSONS,
  getLessonCatalogByChapter as getLessonsByChapter,
  getLevelCatalogByChapter as getLevelsByChapter,
} from '@/content/catalog';
import { isFirebaseConfigured } from '@/lib/firebase/env';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';

interface BackupStatus {
  kind: 'success' | 'error';
  message: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export default function ProfilePage() {
  const user = useProgressStore((state) => state.user);
  const progress = useProgressStore((state) => state.progress);
  const isSyncing = useProgressStore((state) => state.isSyncing);
  const exportProgressJson = useProgressStore((state) => state.exportProgressJson);
  const importProgressJson = useProgressStore((state) => state.importProgressJson);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null);

  const { totalStars, completedLevels, completedLessons } = computeTotals(progress);
  const starPercent =
    MAX_MVP_STARS > 0 ? Math.min(100, Math.round((totalStars / MAX_MVP_STARS) * 100)) : 0;
  const lessonPercent =
    LESSONS.length > 0 ? Math.min(100, Math.round((completedLessons / LESSONS.length) * 100)) : 0;
  const levelPercent =
    MAX_MVP_LEVELS > 0 ? Math.min(100, Math.round((completedLevels / MAX_MVP_LEVELS) * 100)) : 0;

  const handleExport = () => {
    try {
      const json = exportProgressJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'kt-learning-progress.json';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      setBackupStatus({
        kind: 'success',
        message: 'Đã tải xuống tệp sao lưu tiến độ JSON.',
      });
    } catch {
      setBackupStatus({
        kind: 'error',
        message: 'Không thể xuất tệp tiến độ lúc này.',
      });
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    try {
      const rawText =
        typeof file.text === 'function'
          ? await file.text()
          : await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result ?? ''));
              reader.onerror = () => reject(reader.error);
              reader.readAsText(file);
            });
      const result = importProgressJson(rawText);
      if (result.ok) {
        setBackupStatus({
          kind: 'success',
          message: `Đã nhập thành công ${result.importedCount} mục tiến độ vào hồ sơ.`,
        });
      } else {
        setBackupStatus({
          kind: 'error',
          message: result.error ?? 'Tệp tiến độ không hợp lệ.',
        });
      }
    } catch {
      setBackupStatus({
        kind: 'error',
        message: 'Không thể đọc tệp JSON đã chọn.',
      });
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header & Identity Banner */}
      <section className="mb-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-blue-soft)] text-lg font-extrabold text-[var(--accent-blue)]">
              {user ? getInitials(user.displayName) : <User className="h-7 w-7" aria-hidden="true" />}
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-blue-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-blue)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hành trình Python 2.5D</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-ink)] sm:text-3xl">
                Hồ sơ học tập
              </h1>

              {user ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
                  <span className="font-bold text-[var(--text-ink)]">{user.displayName}</span>
                  {user.email && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>{user.email}</span>
                    </>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-emerald)]">
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSyncing ? 'Đang đồng bộ...' : 'Đã đồng bộ đám mây'}</span>
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-amber)]">
                    <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chế độ khách</span>
                  </span>
                  <span>
                    Tiến độ đang được lưu trên trình duyệt này. Đăng nhập để đồng bộ và thi đua!
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:brightness-110"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Đăng nhập đồng bộ</span>
              </button>
            )}
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
            >
              <Trophy className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
              <span>Xem Bảng xếp hạng</span>
            </Link>
          </div>
        </div>

        {!user && !isFirebaseConfigured && (
          <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
            Hệ thống đang chạy ngoại tuyến. Bạn vẫn có thể học trọn bộ 12 bài và 17 màn chơi, sau đó dùng tính năng <strong>Xuất / Nhập JSON</strong> bên dưới để sao lưu hoặc chuyển sang máy khác.
          </div>
        )}
      </section>

      {/* Overall Summary Cards */}
      <section aria-label="Tổng quan thành tích" className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Tổng số sao
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Star className="h-5 w-5 fill-current" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[var(--text-ink)]">
            {totalStars} / {MAX_MVP_STARS} ★
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-amber)] transition-all"
              style={{ width: `${starPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--text-subtle)]">
            Đạt {starPercent}% tổng số sao toàn khóa
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Bài học trực quan
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[var(--text-ink)]">
            {completedLessons} / {LESSONS.length}
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-blue)] transition-all"
              style={{ width: `${lessonPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--text-subtle)]">
            Đã hoàn thành {lessonPercent}% bài giảng tương tác
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Thử thách Game
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[var(--text-ink)]">
            {completedLevels} / {MAX_MVP_LEVELS}
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-emerald)] transition-all"
              style={{ width: `${levelPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--text-subtle)]">
            Đã vượt qua {levelPercent}% màn chơi Robot 2.5D
          </p>
        </div>
      </section>

      {/* 5-Chapter Breakdown */}
      <section aria-labelledby="chapter-progress-heading" className="mb-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="chapter-progress-heading"
              className="text-xl font-bold text-[var(--text-ink)]"
            >
              Tiến độ theo từng chương
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Hoàn thành cả bài học trực quan và thử thách game để nhận huy hiệu chương.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {CHAPTERS.map((chapter) => {
            const chapterLessons = getLessonsByChapter(chapter.id);
            const chapterLevels = getLevelsByChapter(chapter.id);
            const doneLessons = chapterLessons.filter(
              (lesson) => progress[lesson.id]?.completed
            ).length;
            const doneLevels = chapterLevels.filter(
              (level) => progress[level.id]?.completed
            ).length;
            const earnedStars = chapterLevels.reduce(
              (sum, level) =>
                sum + (progress[level.id]?.completed ? progress[level.id].stars : 0),
              0
            );
            const maxChapterStars = chapterLevels.length * 3;
            const totalItems = chapterLessons.length + chapterLevels.length;
            const doneItems = doneLessons + doneLevels;
            const chapterPercent =
              totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
            const isChapterComplete = totalItems > 0 && doneItems === totalItems;

            return (
              <article
                key={chapter.id}
                data-testid="profile-chapter-card"
                className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xs"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: chapter.accentColor }}
                  aria-hidden="true"
                />
                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: chapter.accentColor }}
                      >
                        Chương {chapter.order}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-[var(--text-ink)]">
                        {chapter.title}
                      </h3>
                    </div>

                    {isChapterComplete ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-emerald)]">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hoàn thành chương!</span>
                      </span>
                    ) : doneItems > 0 ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-blue-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-blue)]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Đang tiến bộ</span>
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]">
                        Chưa bắt đầu
                      </span>
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                      <span>Hoàn thành tổng hợp</span>
                      <span className="font-bold text-[var(--text-ink)]">
                        {chapterPercent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${chapterPercent}%`,
                          backgroundColor: chapter.accentColor,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-center">
                    <div>
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Bài học
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--text-ink)]">
                        {doneLessons}/{chapterLessons.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Màn chơi
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--text-ink)]">
                        {doneLevels}/{chapterLevels.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Số sao
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--accent-amber)]">
                        {earnedStars}/{maxChapterStars} ★
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/learn/${chapter.id}/${chapterLessons[0]?.id ?? 'ch1-l1'}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden="true" />
                      <span>Học chương {chapter.order}</span>
                    </Link>
                    <Link
                      href={`/play/${chapter.id}/${chapterLevels[0]?.id ?? 'ch1-lv1'}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                    >
                      <Gamepad2 className="h-3.5 w-3.5 text-[var(--accent-amber)]" aria-hidden="true" />
                      <span>Chơi thử thách</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Guest JSON Export / Import */}
      <section
        aria-labelledby="backup-heading"
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xs"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <h2 id="backup-heading" className="text-lg font-bold text-[var(--text-ink)]">
              Sao lưu &amp; Khôi phục tiến độ (JSON)
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Tải xuống toàn bộ số sao và bài giải đã lưu để chuyển sang thiết bị khác hoặc lưu trữ an toàn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)]"
            >
              <Download className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
              <span>Xuất tiến độ JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-emerald)] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:brightness-110"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Nhập tiến độ JSON</span>
            </button>

            <input
              ref={fileInputRef}
              data-testid="import-progress-input"
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="Chọn tệp tiến độ JSON để nhập"
            />
          </div>
        </div>

        {backupStatus && (
          <p
            role={backupStatus.kind === 'error' ? 'alert' : 'status'}
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              backupStatus.kind === 'error'
                ? 'border-[var(--accent-rose)]/30 bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                : 'border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
            }`}
          >
            {backupStatus.message}
          </p>
        )}
      </section>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </main>
  );
}
