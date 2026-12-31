'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Loader2,
  Star,
  Trophy,
  UserX,
} from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminDataProvider';
import { CHAPTERS, LESSONS, LEVELS } from '@/content/index';
import { computeUserDetail } from '@/lib/adminAnalytics';
import type { ItemProgress } from '@/types/progress';

const SORTED_CHAPTERS = [...CHAPTERS].sort((a, b) => a.order - b.order);

function formatDate(timestamp: number): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function CopyCodeButton({ code }: { code: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(code);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
    timerRef.current = setTimeout(() => {
      setStatus('idle');
    }, 2000);
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)]"
    >
      {status === 'copied' ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
          <span className="text-[var(--accent-emerald)]">Đã chép</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{status === 'error' ? 'Không thể chép' : 'Sao chép'}</span>
        </>
      )}
    </button>
  );
}

function StatusBadge({
  record,
  isLevel,
}: {
  record: ItemProgress | undefined;
  isLevel: boolean;
}) {
  if (!record) {
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
        Chưa mở
      </span>
    );
  }
  if (record.completed) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-emerald)]">
        <span>Hoàn thành</span>
        {isLevel ? (
          <span className="inline-flex items-center gap-0.5 tabular-nums">
            · {record.stars}
            <Star
              className="h-3 w-3 fill-[var(--accent-amber)] text-[var(--accent-amber)]"
              aria-hidden="true"
            />
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--accent-rose-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-rose)]">
      Đang kẹt
    </span>
  );
}

export default function AdminUserDetailPage() {
  const params = useParams<{ uid: string }>();
  const rawUid = typeof params?.uid === 'string' ? params.uid : '';
  const uid = useMemo(() => {
    try {
      return decodeURIComponent(rawUid);
    } catch {
      return rawUid;
    }
  }, [rawUid]);

  const { dataset, isLoading, error, refresh } = useAdminData();

  const detail = useMemo(() => {
    if (!dataset || !uid) return null;
    return computeUserDetail(uid, dataset.users, dataset.progress);
  }, [dataset, uid]);

  const backLink = (
    <Link
      href="/admin/users"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-ink)]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span>Quay lại danh sách người học</span>
    </Link>
  );

  if (isLoading && !dataset) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <div className="flex min-h-[32vh] flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
          <Loader2
            className="h-6 w-6 animate-spin text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[var(--text-muted)]">
            Đang tải chi tiết người học...
          </p>
        </div>
      </div>
    );
  }

  if (error && !dataset) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <div className="flex min-h-[32vh] flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--text-ink)]">
              Không thể tải thông tin người học
            </h2>
            <p className="text-sm text-[var(--text-muted)]">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center rounded-xl bg-[var(--accent-blue)] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <div className="flex min-h-[32vh] flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-muted)]">
            <UserX className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-bold text-[var(--text-ink)]">
            Không tìm thấy người học này
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Tài khoản có thể chưa được đồng bộ hoặc không tồn tại trong hệ thống.
          </p>
        </div>
      </div>
    );
  }

  const { user, totalStars, completedLevels, completedLessons, progressByItemId } =
    detail;

  return (
    <div className="flex flex-col gap-5">
      {backLink}

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-rose-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm font-medium text-[var(--accent-rose)]">{error}</p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] sm:self-auto"
          >
            Thử lại
          </button>
        </div>
      ) : null}

      <section className="flex flex-col gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-ink)]">
            {user.displayName}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">{user.email ?? '—'}</p>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Ngày tạo: {formatDate(user.createdAt)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-center">
            <span className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
              <Star className="h-3.5 w-3.5 text-[var(--accent-amber)]" aria-hidden="true" />
              <span>Tổng sao</span>
            </span>
            <span className="text-xl font-extrabold tabular-nums text-[var(--text-ink)]">
              {totalStars}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-center">
            <span className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
              <Trophy className="h-3.5 w-3.5 text-[var(--accent-emerald)]" aria-hidden="true" />
              <span>Màn xong</span>
            </span>
            <span className="text-xl font-extrabold tabular-nums text-[var(--text-ink)]">
              {completedLevels}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-center">
            <span className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden="true" />
              <span>Bài xong</span>
            </span>
            <span className="text-xl font-extrabold tabular-nums text-[var(--text-ink)]">
              {completedLessons}
            </span>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-4">
        {SORTED_CHAPTERS.map((chapter) => {
          const chapterLessons = LESSONS.filter(
            (lesson) => lesson.chapterId === chapter.id
          ).sort((a, b) => a.order - b.order);
          const chapterLevels = LEVELS.filter(
            (level) => level.chapterId === chapter.id
          ).sort((a, b) => a.order - b.order);

          const items = [
            ...chapterLessons.map((lesson) => ({
              id: lesson.id,
              title: lesson.title,
              type: 'lesson' as const,
            })),
            ...chapterLevels.map((level) => ({
              id: level.id,
              title: level.title,
              type: 'level' as const,
            })),
          ];

          return (
            <section
              key={chapter.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5"
            >
              <h3 className="mb-4 text-base font-extrabold text-[var(--text-ink)]">
                Chương {chapter.order}: {chapter.title}
              </h3>

              <ul className="flex flex-col gap-3">
                {items.map((item) => {
                  const record = progressByItemId[item.id];
                  const isLevel = item.type === 'level';
                  const hasLastError =
                    typeof record?.lastError === 'string' &&
                    record.lastError.trim().length > 0;
                  const hasBestCode =
                    typeof record?.bestCode === 'string' &&
                    record.bestCode.trim().length > 0;

                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                              isLevel
                                ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            {isLevel ? 'Màn chơi' : 'Bài học'}
                          </span>
                          <span className="text-sm font-bold text-[var(--text-ink)]">
                            {item.title}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {item.id}
                          </span>
                        </div>
                        <StatusBadge record={record} isLevel={isLevel} />
                      </div>

                      {record ? (
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium tabular-nums text-[var(--text-muted)]">
                          <span>Lần thử: {record.attempts ?? '—'}</span>
                          <span>Sai: {record.failedAttempts ?? '—'}</span>
                          <span>Gợi ý: {record.hintsUsed ?? '—'}</span>
                        </div>
                      ) : null}

                      {hasLastError && record?.lastError ? (
                        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-rose-soft)] px-3 py-2 text-xs">
                          <span className="font-bold text-[var(--accent-rose)]">
                            Lỗi gần nhất:{' '}
                          </span>
                          <span className="font-mono text-[var(--accent-rose)]">
                            {record.lastError}
                          </span>
                        </div>
                      ) : null}

                      {hasBestCode && record?.bestCode ? (
                        <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                          <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-[var(--accent-blue)] transition hover:bg-[var(--bg-subtle)]">
                            Xem mã nguồn tốt nhất
                          </summary>
                          <div className="border-t border-[var(--border-subtle)] p-3">
                            <div className="mb-2 flex justify-end">
                              <CopyCodeButton code={record.bestCode} />
                            </div>
                            <pre className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-mono text-xs leading-relaxed text-[var(--text-ink)]">
                              <code>{record.bestCode}</code>
                            </pre>
                          </div>
                        </details>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
