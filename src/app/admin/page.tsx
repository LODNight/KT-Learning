'use client';

import React, { useMemo } from 'react';
import {
  Activity,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminDataProvider';
import {
  AdminErrorBanner,
  AdminErrorState,
  AdminLoadingState,
} from '@/components/admin/AdminStateViews';
import { computeOverviewStats } from '@/lib/adminAnalytics';

export default function AdminOverviewPage() {
  const { dataset, isLoading, error, refresh } = useAdminData();

  const stats = useMemo(() => {
    if (!dataset) return null;
    return computeOverviewStats(dataset.users, dataset.progress);
  }, [dataset]);

  if (isLoading && !dataset) {
    return <AdminLoadingState message="Đang tải thống kê tổng quan..." />;
  }

  if (error && !dataset) {
    return (
      <AdminErrorState
        title="Không thể tải dữ liệu tổng quan"
        error={error}
        onRetry={() => void refresh()}
      />
    );
  }

  if (!stats) {
    return null;
  }

  const kpis = [
    {
      label: 'Tổng người học',
      value: String(stats.totalUsers),
      icon: Users,
      iconClass: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
    },
    {
      label: 'Hoạt động 7 ngày',
      value: String(stats.activeUsers7d),
      icon: Activity,
      iconClass: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]',
    },
    {
      label: 'Tổng màn hoàn thành',
      value: String(stats.totalCompletedLevels),
      icon: Trophy,
      iconClass: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
    },
    {
      label: 'Sao TB/người',
      value: stats.avgStarsPerUser.toFixed(1),
      icon: Star,
      iconClass: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <AdminErrorBanner error={error} onRetry={() => void refresh()} />
      ) : null}

      <section
        aria-label="Chỉ số tổng quan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {kpis.map(({ label, value, icon: Icon, iconClass }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5"
          >
            <span
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--text-muted)]">
                {label}
              </p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-[var(--text-ink)]">
                {value}
              </p>
            </div>
          </article>
        ))}
      </section>

      <section
        aria-labelledby="chapter-progress-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 sm:p-6"
      >
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2
            id="chapter-progress-heading"
            className="text-lg font-extrabold tracking-tight text-[var(--text-ink)]"
          >
            Tiến độ 10 chương
          </h2>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Tỉ lệ hoàn thành trung bình các màn chơi trên tổng số người học
          </p>
        </div>

        {stats.totalUsers === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
            Chưa có người học nào trong hệ thống. Số liệu từng chương sẽ hiển thị tại đây khi có dữ liệu.
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {stats.chapterStats.map((chapter) => {
              const pct = Math.max(
                0,
                Math.min(100, Math.round(chapter.avgCompletionRate * 100))
              );
              const isComplete = pct === 100;
              return (
                <li
                  key={chapter.chapterId}
                  className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm font-bold text-[var(--text-ink)]">
                      Chương {chapter.order}: {chapter.title}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium tabular-nums text-[var(--text-muted)]">
                      <span>{chapter.activeUsers} đang học</span>
                      <span>{chapter.completedUsers} hoàn thành</span>
                      <span
                        className={`font-bold ${
                          isComplete
                            ? 'text-[var(--accent-emerald)]'
                            : 'text-[var(--accent-blue)]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Tiến độ Chương ${chapter.order}: ${chapter.title}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isComplete
                          ? 'bg-[var(--accent-emerald)]'
                          : 'bg-[var(--accent-blue)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
