'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CloudOff,
  Gamepad2,
  Medal,
  RefreshCw,
  Star,
  Trophy,
  User,
} from 'lucide-react';
import { isFirebaseConfigured } from '@/lib/firebase/env';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import { MAX_MVP_LEVELS, MAX_MVP_STARS, type LeaderboardEntry } from '@/types/progress';

function renderRankBadge(rank: number) {
  if (rank === 1) {
    return (
      <span
        data-testid="rank-medal-1"
        aria-label="Hạng 1"
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
      >
        <Trophy className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        data-testid="rank-medal-2"
        aria-label="Hạng 2"
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]"
      >
        <Medal className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        data-testid="rank-medal-3"
        aria-label="Hạng 3"
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
      >
        <Award className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-bold text-[var(--text-muted)]">
      #{rank}
    </span>
  );
}

export default function LeaderboardPage() {
  const user = useProgressStore((state) => state.user);
  const progress = useProgressStore((state) => state.progress);
  const { totalStars, completedLevels } = computeTotals(progress);

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setEntries([]);
      setLoading(false);
      setErrorMessage(null);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const { fetchLeaderboard } = await import('@/lib/firebase/progressSync');
      const data = await fetchLeaderboard(20);
      setEntries(data);
    } catch {
      setErrorMessage('Không thể tải bảng xếp hạng lúc này. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <section className="mb-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-amber-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-amber)]">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Top 20 học viên xuất sắc</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-ink)] sm:text-3xl">
              Bảng xếp hạng
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
              Xếp hạng theo tổng số sao đạt được và số màn chơi đã vượt qua. Mỗi màn giải tối ưu sẽ mang lại tối đa 3 sao!
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Thành tích hiện tại của bạn
              </p>
              <div className="mt-1 flex items-center gap-3 text-sm font-extrabold text-[var(--text-ink)]">
                <span className="inline-flex items-center gap-1 text-[var(--accent-amber)]">
                  <Star className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>
                    {totalStars}/{MAX_MVP_STARS} ★
                  </span>
                </span>
                <span className="text-[var(--text-subtle)]">•</span>
                <span>
                  {completedLevels}/{MAX_MVP_LEVELS} màn
                </span>
              </div>
            </div>

            {isFirebaseConfigured && (
              <button
                type="button"
                onClick={() => void loadEntries()}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] disabled:opacity-55"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Làm mới</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {!isFirebaseConfigured ? (
        <section
          role="status"
          className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center shadow-2xs"
        >
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
            <CloudOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-[var(--text-ink)]">
            Chế độ ngoại tuyến
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">
            Bảng xếp hạng trực tuyến chưa khả dụng vì Firebase chưa được cấu hình. Bạn vẫn có thể tiếp tục chinh phục 17 màn chơi và lưu toàn bộ tiến độ ngay trên trình duyệt!
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/play"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              <span>Chơi thử thách ngay</span>
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Xem hồ sơ cá nhân</span>
            </Link>
          </div>
        </section>
      ) : loading ? (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center shadow-2xs">
          <p className="text-sm font-semibold text-[var(--text-muted)]">
            Đang tải bảng xếp hạng...
          </p>
        </section>
      ) : errorMessage ? (
        <section
          role="alert"
          className="rounded-3xl border border-[var(--accent-rose)]/30 bg-[var(--accent-rose-soft)] p-6 text-center text-sm font-semibold text-[var(--accent-rose)]"
        >
          {errorMessage}
        </section>
      ) : entries.length === 0 ? (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center shadow-2xs">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
            <Trophy className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-[var(--text-ink)]">
            Chưa có học viên nào trên bảng xếp hạng
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
            Hãy đăng nhập và hoàn thành màn chơi đầu tiên để ghi danh lên bảng vàng KT-Learning!
          </p>
          <div className="mt-5">
            <Link
              href="/play"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              <span>Bắt đầu thử thách</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xs">
          <div className="divide-y divide-[var(--border-subtle)]">
            {entries.map((entry, index) => {
              const rank = index + 1;
              const isCurrentUser = Boolean(user && user.uid === entry.uid);

              return (
                <div
                  key={entry.uid}
                  data-testid={`leaderboard-row-${entry.uid}`}
                  data-current-user={isCurrentUser ? 'true' : 'false'}
                  className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition sm:px-6 ${
                    isCurrentUser
                      ? 'bg-[var(--accent-blue-soft)]/60'
                      : rank <= 3
                        ? 'bg-[var(--bg-surface)]/65'
                        : 'hover:bg-[var(--bg-subtle)]/50'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    {renderRankBadge(rank)}

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[var(--text-ink)]">
                          {entry.displayName}
                        </span>
                        {isCurrentUser && (
                          <span className="rounded-full bg-[var(--accent-blue)] px-2 py-0.5 text-[11px] font-bold text-white">
                            Bạn
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Đã hoàn thành {entry.completedLevels}/{MAX_MVP_LEVELS} màn chơi
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-extrabold text-[var(--accent-amber)]">
                      <Star className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>
                        {entry.totalStars} / {MAX_MVP_STARS} ★
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
