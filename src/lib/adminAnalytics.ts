import { CHAPTERS, LESSONS, LEVELS } from '@/content/index';
import { computeTotals } from '@/lib/progressUtils';
import type { ItemProgress } from '@/types/progress';

const DAY_MS = 86_400_000;

export type TimeRange = '7d' | '30d' | 'all';

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface AdminProgressRecord extends ItemProgress {
  uid: string;
}

export interface ChapterOverviewStat {
  chapterId: string;
  order: number;
  title: string;
  activeUsers: number;
  completedUsers: number;
  /** Fraction in [0, 1] of chapter levels completed across all users. */
  avgCompletionRate: number;
}

export interface OverviewStats {
  totalUsers: number;
  activeUsers7d: number;
  totalCompletedLevels: number;
  avgStarsPerUser: number;
  chapterStats: ChapterOverviewStat[];
}

export interface LevelAnalyticsRow {
  itemId: string;
  title: string;
  chapterId: string;
  chapterOrder: number;
  type: 'lesson' | 'level';
  openedCount: number;
  completedCount: number;
  passRate: number | null;
  avgFailedAttempts: number | null;
  avgHintsUsed: number | null;
  topError: string | null;
  stuckScore: number;
}

export interface UserSummaryRow {
  uid: string;
  displayName: string;
  email: string | null;
  totalStars: number;
  completedLevels: number;
  completedLessons: number;
  lastActiveAt: number;
  createdAt: number;
}

export interface UserDetailData {
  user: AdminUserRecord;
  totalStars: number;
  completedLevels: number;
  completedLessons: number;
  progressByItemId: Record<string, AdminProgressRecord>;
}

interface StaticItemMeta {
  itemId: string;
  title: string;
  chapterId: string;
  chapterOrder: number;
  type: 'lesson' | 'level';
}

const SORTED_CHAPTERS = [...CHAPTERS].sort((a, b) => a.order - b.order);
const CHAPTER_ORDER_BY_ID = new Map(SORTED_CHAPTERS.map((c) => [c.id, c.order]));

const STATIC_ITEMS: StaticItemMeta[] = [
  ...LEVELS.map((level) => ({
    itemId: level.id,
    title: level.title,
    chapterId: level.chapterId,
    chapterOrder: CHAPTER_ORDER_BY_ID.get(level.chapterId) ?? 0,
    type: 'level' as const,
  })),
  ...LESSONS.map((lesson) => ({
    itemId: lesson.id,
    title: lesson.title,
    chapterId: lesson.chapterId,
    chapterOrder: CHAPTER_ORDER_BY_ID.get(lesson.chapterId) ?? 0,
    type: 'lesson' as const,
  })),
];

const STATIC_ITEM_BY_ID = new Map(STATIC_ITEMS.map((item) => [item.itemId, item]));

const CHAPTER_LEVEL_IDS = new Map<string, string[]>(
  SORTED_CHAPTERS.map((ch) => [
    ch.id,
    LEVELS.filter((l) => l.chapterId === ch.id).map((l) => l.id),
  ])
);

function getRecordActivityTime(record: ItemProgress): number {
  return Math.max(record.updatedAt, record.lastOpenedAt ?? 0);
}

function getCutoffMs(timeRange: TimeRange, nowMs: number): number | null {
  if (timeRange === '7d') return nowMs - 7 * DAY_MS;
  if (timeRange === '30d') return nowMs - 30 * DAY_MS;
  return null;
}

function groupProgressByUid(
  progress: AdminProgressRecord[]
): Map<string, Record<string, AdminProgressRecord>> {
  const byUid = new Map<string, Record<string, AdminProgressRecord>>();
  for (const record of progress) {
    let userMap = byUid.get(record.uid);
    if (!userMap) {
      userMap = {};
      byUid.set(record.uid, userMap);
    }
    const existing = userMap[record.itemId];
    if (!existing || getRecordActivityTime(record) >= getRecordActivityTime(existing)) {
      userMap[record.itemId] = record;
    }
  }
  return byUid;
}

function pickTopError(records: AdminProgressRecord[]): string | null {
  const counts = new Map<string, number>();
  for (const record of records) {
    if (record.completed || typeof record.lastError !== 'string') continue;
    const trimmed = record.lastError.trim();
    if (!trimmed) continue;
    counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
  }
  let topError: string | null = null;
  let topCount = 0;
  for (const [message, count] of counts.entries()) {
    if (count > topCount || (count === topCount && topError !== null && message.localeCompare(topError) < 0)) {
      topError = message;
      topCount = count;
    }
  }
  return topError;
}

function computeStuckScore(
  openedCount: number,
  passRate: number | null,
  avgFailedAttempts: number | null,
  avgHintsUsed: number | null
): number {
  if (openedCount === 0) return 0;
  const unpassedRate = 1 - (passRate ?? 0);
  const failedNorm = Math.min(1, (avgFailedAttempts ?? 0) / 10);
  const hintsNorm = Math.min(1, (avgHintsUsed ?? 0) / 5);
  return Number((unpassedRate * 60 + failedNorm * 30 + hintsNorm * 10).toFixed(2));
}

export function computeOverviewStats(
  users: AdminUserRecord[],
  progress: AdminProgressRecord[],
  nowMs = Date.now()
): OverviewStats {
  const cutoff7d = nowMs - 7 * DAY_MS;
  const progressByUid = groupProgressByUid(progress);

  let totalCompletedLevels = 0;
  let totalStars = 0;
  const active7dUids = new Set<string>();

  const chapterActiveUids = new Map<string, Set<string>>();
  const chapterCompletedUids = new Map<string, Set<string>>();
  const chapterCompletedLevelCounts = new Map<string, number>();
  for (const ch of SORTED_CHAPTERS) {
    chapterActiveUids.set(ch.id, new Set());
    chapterCompletedUids.set(ch.id, new Set());
    chapterCompletedLevelCounts.set(ch.id, 0);
  }

  for (const user of users) {
    const userMap = progressByUid.get(user.uid) ?? {};
    const totals = computeTotals(userMap);
    totalCompletedLevels += totals.completedLevels;
    totalStars += totals.totalStars;

    const userItems = Object.values(userMap);
    if (
      user.updatedAt >= cutoff7d ||
      userItems.some((item) => getRecordActivityTime(item) >= cutoff7d)
    ) {
      active7dUids.add(user.uid);
    }

    for (const item of userItems) {
      const meta = STATIC_ITEM_BY_ID.get(item.itemId);
      if (!meta) continue;
      chapterActiveUids.get(meta.chapterId)?.add(user.uid);
    }

    for (const ch of SORTED_CHAPTERS) {
      const levelIds = CHAPTER_LEVEL_IDS.get(ch.id) ?? [];
      if (levelIds.length === 0) continue;
      let userChapterCompleted = 0;
      for (const levelId of levelIds) {
        if (userMap[levelId]?.completed) {
          userChapterCompleted += 1;
        }
      }
      if (userChapterCompleted > 0) {
        chapterCompletedLevelCounts.set(
          ch.id,
          (chapterCompletedLevelCounts.get(ch.id) ?? 0) + userChapterCompleted
        );
      }
      if (userChapterCompleted === levelIds.length) {
        chapterCompletedUids.get(ch.id)?.add(user.uid);
      }
    }
  }

  const totalUsers = users.length;
  const chapterStats: ChapterOverviewStat[] = SORTED_CHAPTERS.map((ch) => {
    const levelCount = CHAPTER_LEVEL_IDS.get(ch.id)?.length ?? 0;
    const completedSum = chapterCompletedLevelCounts.get(ch.id) ?? 0;
    return {
      chapterId: ch.id,
      order: ch.order,
      title: ch.title,
      activeUsers: chapterActiveUids.get(ch.id)?.size ?? 0,
      completedUsers: chapterCompletedUids.get(ch.id)?.size ?? 0,
      avgCompletionRate:
        totalUsers > 0 && levelCount > 0 ? completedSum / (totalUsers * levelCount) : 0,
    };
  });

  return {
    totalUsers,
    activeUsers7d: active7dUids.size,
    totalCompletedLevels,
    avgStarsPerUser: totalUsers > 0 ? totalStars / totalUsers : 0,
    chapterStats,
  };
}

export function computeLevelStats(
  progress: AdminProgressRecord[],
  filters: {
    timeRange: TimeRange;
    chapterId?: string;
    type?: 'all' | 'level' | 'lesson';
  },
  nowMs = Date.now()
): LevelAnalyticsRow[] {
  const cutoffMs = getCutoffMs(filters.timeRange, nowMs);
  const byItemId = new Map<string, Map<string, AdminProgressRecord>>();

  for (const record of progress) {
    if (!STATIC_ITEM_BY_ID.has(record.itemId)) continue;
    if (cutoffMs !== null && getRecordActivityTime(record) < cutoffMs) continue;

    let itemUsers = byItemId.get(record.itemId);
    if (!itemUsers) {
      itemUsers = new Map();
      byItemId.set(record.itemId, itemUsers);
    }
    const existing = itemUsers.get(record.uid);
    if (!existing || getRecordActivityTime(record) >= getRecordActivityTime(existing)) {
      itemUsers.set(record.uid, record);
    }
  }

  const rows: LevelAnalyticsRow[] = [];
  for (const item of STATIC_ITEMS) {
    if (filters.chapterId && filters.chapterId !== 'all' && item.chapterId !== filters.chapterId) {
      continue;
    }
    if (filters.type && filters.type !== 'all' && item.type !== filters.type) {
      continue;
    }

    const records = Array.from(byItemId.get(item.itemId)?.values() ?? []);
    const openedCount = records.length;
    const completedCount = records.filter((r) => r.completed).length;
    const passRate = openedCount > 0 ? completedCount / openedCount : null;

    let avgFailedAttempts: number | null = null;
    let avgHintsUsed: number | null = null;
    if (item.type === 'level') {
      const attemptRecords = records.filter((r) => r.attempts !== undefined);
      if (attemptRecords.length > 0) {
        const failedSum = attemptRecords.reduce((sum, r) => sum + (r.failedAttempts ?? 0), 0);
        avgFailedAttempts = failedSum / attemptRecords.length;
      }

      const hintRecords = records.filter(
        (r) => r.attempts !== undefined || r.hintsUsed !== undefined
      );
      if (hintRecords.length > 0) {
        const hintsSum = hintRecords.reduce((sum, r) => sum + (r.hintsUsed ?? 0), 0);
        avgHintsUsed = hintsSum / hintRecords.length;
      }
    }

    rows.push({
      itemId: item.itemId,
      title: item.title,
      chapterId: item.chapterId,
      chapterOrder: item.chapterOrder,
      type: item.type,
      openedCount,
      completedCount,
      passRate,
      avgFailedAttempts,
      avgHintsUsed,
      topError: pickTopError(records),
      stuckScore: computeStuckScore(openedCount, passRate, avgFailedAttempts, avgHintsUsed),
    });
  }

  return rows.sort((a, b) => {
    const aOpened = a.openedCount > 0 ? 1 : 0;
    const bOpened = b.openedCount > 0 ? 1 : 0;
    if (aOpened !== bOpened) return bOpened - aOpened;
    if (a.stuckScore !== b.stuckScore) return b.stuckScore - a.stuckScore;
    if (a.chapterOrder !== b.chapterOrder) return a.chapterOrder - b.chapterOrder;
    return a.itemId.localeCompare(b.itemId);
  });
}

export function computeUserSummaries(
  users: AdminUserRecord[],
  progress: AdminProgressRecord[]
): UserSummaryRow[] {
  const progressByUid = groupProgressByUid(progress);

  return users
    .map((user) => {
      const userMap = progressByUid.get(user.uid) ?? {};
      const totals = computeTotals(userMap);
      let lastActiveAt = user.updatedAt;
      for (const item of Object.values(userMap)) {
        const activityTime = getRecordActivityTime(item);
        if (activityTime > lastActiveAt) {
          lastActiveAt = activityTime;
        }
      }
      return {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        totalStars: totals.totalStars,
        completedLevels: totals.completedLevels,
        completedLessons: totals.completedLessons,
        lastActiveAt,
        createdAt: user.createdAt,
      };
    })
    .sort(
      (a, b) =>
        b.lastActiveAt - a.lastActiveAt ||
        b.createdAt - a.createdAt ||
        a.uid.localeCompare(b.uid)
    );
}

export function computeUserDetail(
  uid: string,
  users: AdminUserRecord[],
  progress: AdminProgressRecord[]
): UserDetailData | null {
  const user = users.find((u) => u.uid === uid);
  if (!user) return null;

  const progressByItemId = groupProgressByUid(
    progress.filter((record) => record.uid === uid)
  ).get(uid) ?? {};
  const totals = computeTotals(progressByItemId);

  return {
    user,
    ...totals,
    progressByItemId,
  };
}
