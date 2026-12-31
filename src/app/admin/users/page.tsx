'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Search, Star } from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminDataProvider';
import { computeUserSummaries } from '@/lib/adminAnalytics';

type UserSortKey = 'lastActiveAt' | 'totalStars' | 'createdAt';

function formatDateTime(timestamp: number): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function AdminUsersPage() {
  const router = useRouter();
  const { dataset, isLoading, error, refresh } = useAdminData();
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<UserSortKey>('lastActiveAt');

  const summaries = useMemo(() => {
    if (!dataset) return [];
    return computeUserSummaries(dataset.users, dataset.progress);
  }, [dataset]);

  const filteredUsers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const matched = normalized
      ? summaries.filter(
          (user) =>
            user.displayName.toLowerCase().includes(normalized) ||
            (user.email?.toLowerCase().includes(normalized) ?? false)
        )
      : summaries;

    return [...matched].sort((a, b) => {
      if (sortBy === 'totalStars') {
        return (
          b.totalStars - a.totalStars ||
          b.completedLevels - a.completedLevels ||
          b.lastActiveAt - a.lastActiveAt ||
          a.uid.localeCompare(b.uid)
        );
      }
      if (sortBy === 'createdAt') {
        return b.createdAt - a.createdAt || a.uid.localeCompare(b.uid);
      }
      return (
        b.lastActiveAt - a.lastActiveAt ||
        b.createdAt - a.createdAt ||
        a.uid.localeCompare(b.uid)
      );
    });
  }, [summaries, query, sortBy]);

  if (isLoading && !dataset) {
    return (
      <div className="flex min-h-[32vh] flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
        <Loader2
          className="h-6 w-6 animate-spin text-[var(--accent-blue)]"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-[var(--text-muted)]">
          Đang tải danh sách người học...
        </p>
      </div>
    );
  }

  if (error && !dataset) {
    return (
      <div className="flex min-h-[32vh] flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--text-ink)]">
            Không thể tải danh sách người học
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
    );
  }

  return (
    <div className="flex flex-col gap-5">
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

      <section
        aria-label="Tìm kiếm và sắp xếp người học"
        className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative flex-1 sm:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <label htmlFor="admin-users-search" className="sr-only">
            Tìm theo tên hoặc email
          </label>
          <input
            id="admin-users-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc email..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-sm text-[var(--text-ink)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent-blue)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="admin-users-sort"
            className="text-xs font-semibold text-[var(--text-muted)]"
          >
            Sắp xếp
          </label>
          <select
            id="admin-users-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as UserSortKey)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] outline-none transition focus:border-[var(--accent-blue)]"
          >
            <option value="lastActiveAt">Hoạt động gần nhất</option>
            <option value="totalStars">Nhiều sao nhất</option>
            <option value="createdAt">Mới tạo</option>
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
        {summaries.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            Chưa có người học nào trong hệ thống.
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            Không tìm thấy người học phù hợp với từ khóa &ldquo;{query.trim()}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-muted)]">
                  <th scope="col" className="px-4 py-3">
                    Tên &amp; Email
                  </th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
                    Tổng sao
                  </th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
                    Màn xong
                  </th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
                    Bài xong
                  </th>
                  <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                    Hoạt động gần nhất
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredUsers.map((user) => {
                  const detailHref = `/admin/users/${encodeURIComponent(user.uid)}`;
                  return (
                    <tr
                      key={user.uid}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('a,button')) return;
                        router.push(detailHref);
                      }}
                      className="cursor-pointer transition hover:bg-[var(--bg-surface)]"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={detailHref}
                          className="group flex flex-col gap-0.5 focus:outline-none"
                        >
                          <span className="font-bold text-[var(--text-ink)] group-hover:text-[var(--accent-blue)]">
                            {user.displayName}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">
                            {user.email ?? '—'}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span className="inline-flex items-center justify-end gap-1 font-bold text-[var(--text-ink)]">
                          <Star
                            className="h-3.5 w-3.5 fill-[var(--accent-amber)] text-[var(--accent-amber)]"
                            aria-hidden="true"
                          />
                          <span>{user.totalStars}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-ink)]">
                        {user.completedLevels}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-ink)]">
                        {user.completedLessons}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs tabular-nums text-[var(--text-muted)]">
                        {formatDateTime(user.lastActiveAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
