'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { useAdminData } from '@/components/admin/AdminDataProvider';
import { CHAPTERS } from '@/content/index';
import {
  computeLevelStats,
  type LevelAnalyticsRow,
  type TimeRange,
} from '@/lib/adminAnalytics';

type ItemTypeFilter = 'all' | 'level' | 'lesson';
type SortKey = 'stuck' | 'opened' | 'completed' | 'passRate' | 'failed' | 'hints';

const TIME_RANGE_OPTIONS: { value: TimeRange; label: string }[] = [
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
  { value: 'all', label: 'Tất cả' },
];

const TYPE_OPTIONS: { value: ItemTypeFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'level', label: 'Màn chơi' },
  { value: 'lesson', label: 'Bài học' },
];

const SORTED_CHAPTERS = [...CHAPTERS].sort((a, b) => a.order - b.order);

function formatNullableMetric(value: number | null, suffix = ''): string {
  if (value === null) return '—';
  return suffix === '%' ? `${Math.round(value * 100)}%` : value.toFixed(1);
}

function getNumericSortValue(
  row: LevelAnalyticsRow,
  key: Exclude<SortKey, 'stuck'>
): number | null {
  switch (key) {
    case 'opened':
      return row.openedCount;
    case 'completed':
      return row.completedCount;
    case 'passRate':
      return row.passRate;
    case 'failed':
      return row.avgFailedAttempts;
    case 'hints':
      return row.avgHintsUsed;
  }
}

export default function AdminLevelsPage() {
  const { dataset, isLoading, error, refresh } = useAdminData();
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [chapterId, setChapterId] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<ItemTypeFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('stuck');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const rows = useMemo(() => {
    if (!dataset) return [];
    const base = computeLevelStats(dataset.progress, {
      timeRange,
      chapterId,
      type: typeFilter,
    });
    if (sortKey === 'stuck') return base;

    return [...base].sort((a, b) => {
      const aVal = getNumericSortValue(a, sortKey);
      const bVal = getNumericSortValue(b, sortKey);
      if (aVal === null && bVal === null) return a.itemId.localeCompare(b.itemId);
      if (aVal === null) return 1;
      if (bVal === null) return -1;
      const diff = sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      return diff !== 0 ? diff : a.itemId.localeCompare(b.itemId);
    });
  }, [dataset, timeRange, chapterId, typeFilter, sortKey, sortDir]);

  const handleSort = (nextKey: Exclude<SortKey, 'stuck'>) => {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === 'passRate' ? 'asc' : 'desc');
    }
  };

  if (isLoading && !dataset) {
    return (
      <div className="flex min-h-[32vh] flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
        <Loader2
          className="h-6 w-6 animate-spin text-[var(--accent-blue)]"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-[var(--text-muted)]">
          Đang tải thống kê màn chơi & bài học...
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
            Không thể tải dữ liệu màn chơi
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

  const hasAnyProgress = rows.some((row) => row.openedCount > 0);

  const renderSortButton = (
    key: Exclude<SortKey, 'stuck'>,
    label: string
  ) => {
    const isActive = sortKey === key;
    return (
      <button
        type="button"
        onClick={() => handleSort(key)}
        className={`inline-flex items-center gap-1 whitespace-nowrap font-bold transition hover:text-[var(--text-ink)] ${
          isActive ? 'text-[var(--accent-blue)]' : ''
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sortDir === 'asc' ? (
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          )
        ) : null}
      </button>
    );
  };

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
        aria-label="Bộ lọc thống kê màn chơi"
        className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Khoảng thời gian"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
            >
              {TIME_RANGE_OPTIONS.map((option) => {
                const active = timeRange === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTimeRange(option.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--accent-blue)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Loại nội dung"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
            >
              {TYPE_OPTIONS.map((option) => {
                const active = typeFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(option.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="admin-levels-chapter" className="sr-only">
              Lọc theo chương
            </label>
            <select
              id="admin-levels-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] outline-none transition focus:border-[var(--accent-blue)]"
            >
              <option value="all">Tất cả chương</option>
              {SORTED_CHAPTERS.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  Chương {chapter.order}: {chapter.title}
                </option>
              ))}
            </select>

            {sortKey !== 'stuck' ? (
              <button
                type="button"
                onClick={() => setSortKey('stuck')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mặc định (kẹt nhất)</span>
              </button>
            ) : null}
          </div>
        </div>

        <p className="text-xs font-medium text-[var(--text-muted)]">
          {sortKey === 'stuck'
            ? 'Mặc định sắp xếp: màn kẹt nhất lên đầu. Các chỉ số cũ chưa có dữ liệu chi tiết hiển thị “—”.'
            : 'Đang sắp xếp theo cột đã chọn. Các dòng thiếu dữ liệu hiển thị “—” ở cuối bảng.'}
        </p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
        {!hasAnyProgress ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            Chưa có lượt học nào trong bộ lọc này.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-muted)]">
                  <th scope="col" className="px-4 py-3">
                    Màn
                  </th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">
                    Chương
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    {renderSortButton('opened', 'Mở')}
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    {renderSortButton('completed', 'Qua')}
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    {renderSortButton('passRate', 'Tỉ lệ qua')}
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    {renderSortButton('failed', 'Sai TB')}
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    {renderSortButton('hints', 'Gợi ý TB')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Lỗi phổ biến
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((row) => {
                  const isLowPass = row.passRate !== null && row.passRate < 0.5;
                  const isHighPass = row.passRate !== null && row.passRate >= 0.8;
                  return (
                    <tr
                      key={row.itemId}
                      className="transition hover:bg-[var(--bg-surface)]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[var(--text-ink)]">
                              {row.title}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                                row.type === 'level'
                                  ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                              }`}
                            >
                              {row.type === 'level' ? 'Màn chơi' : 'Bài học'}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {row.itemId}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-semibold text-[var(--text-muted)]">
                        Ch{row.chapterOrder}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-ink)]">
                        {row.openedCount}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-ink)]">
                        {row.completedCount}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span
                          className={
                            row.passRate === null
                              ? 'text-[var(--text-muted)]'
                              : isLowPass
                                ? 'font-bold text-[var(--accent-rose)]'
                                : isHighPass
                                  ? 'font-bold text-[var(--accent-emerald)]'
                                  : 'font-semibold text-[var(--accent-amber)]'
                          }
                        >
                          {formatNullableMetric(row.passRate, '%')}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-ink)]">
                        {formatNullableMetric(row.avgFailedAttempts)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-ink)]">
                        {formatNullableMetric(row.avgHintsUsed)}
                      </td>
                      <td className="max-w-[260px] px-4 py-3 text-xs text-[var(--text-muted)]">
                        {row.topError ? (
                          <span
                            title={row.topError}
                            className="block truncate font-mono text-[var(--accent-rose)]"
                          >
                            {row.topError}
                          </span>
                        ) : (
                          '—'
                        )}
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
