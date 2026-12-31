import { describe, expect, it } from 'vitest';
import { CHAPTERS, LESSONS, LEVELS } from '@/content/index';
import {
  computeLevelStats,
  computeOverviewStats,
  computeUserDetail,
  computeUserSummaries,
  type AdminProgressRecord,
  type AdminUserRecord,
} from '@/lib/adminAnalytics';

const DAY_MS = 86_400_000;
const NOW = new Date('2026-12-31T12:00:00.000Z').getTime();

function makeUser(overrides: Partial<AdminUserRecord> & { uid: string }): AdminUserRecord {
  return {
    displayName: `User ${overrides.uid}`,
    email: `${overrides.uid}@example.com`,
    photoURL: null,
    createdAt: NOW - 30 * DAY_MS,
    updatedAt: NOW - 20 * DAY_MS,
    ...overrides,
  };
}

function makeProgress(
  overrides: Partial<AdminProgressRecord> & { uid: string; itemId: string }
): AdminProgressRecord {
  return {
    type: overrides.itemId.includes('-lv') ? 'level' : 'lesson',
    completed: false,
    stars: 0,
    updatedAt: NOW - 10 * DAY_MS,
    ...overrides,
  };
}

describe('adminAnalytics', () => {
  it('returns zeroed overview, null level metrics, and no NaN for empty inputs', () => {
    const overview = computeOverviewStats([], [], NOW);
    expect(overview.totalUsers).toBe(0);
    expect(overview.activeUsers7d).toBe(0);
    expect(overview.totalCompletedLevels).toBe(0);
    expect(overview.avgStarsPerUser).toBe(0);
    expect(Number.isNaN(overview.avgStarsPerUser)).toBe(false);
    expect(overview.chapterStats).toHaveLength(CHAPTERS.length);
    for (const ch of overview.chapterStats) {
      expect(ch.activeUsers).toBe(0);
      expect(ch.completedUsers).toBe(0);
      expect(ch.avgCompletionRate).toBe(0);
      expect(Number.isNaN(ch.avgCompletionRate)).toBe(false);
    }

    const levelRows = computeLevelStats([], { timeRange: 'all' }, NOW);
    expect(levelRows).toHaveLength(LEVELS.length + LESSONS.length);
    for (const row of levelRows) {
      expect(row.openedCount).toBe(0);
      expect(row.completedCount).toBe(0);
      expect(row.passRate).toBeNull();
      expect(row.avgFailedAttempts).toBeNull();
      expect(row.avgHintsUsed).toBeNull();
      expect(row.topError).toBeNull();
      expect(row.stuckScore).toBe(0);
    }

    expect(computeUserSummaries([], [])).toEqual([]);
    expect(computeUserDetail('missing', [], [])).toBeNull();
  });

  it('counts activeUsers7d from both user.updatedAt and progress updatedAt/lastOpenedAt', () => {
    const users: AdminUserRecord[] = [
      // Active via user.updatedAt within 7d
      makeUser({ uid: 'u1', updatedAt: NOW - 2 * DAY_MS }),
      // Active via progress.updatedAt within 7d
      makeUser({ uid: 'u2', updatedAt: NOW - 20 * DAY_MS }),
      // Active via progress.lastOpenedAt within 7d (even if updatedAt is older)
      makeUser({ uid: 'u3', updatedAt: NOW - 15 * DAY_MS }),
      // Inactive: both user.updatedAt and progress older than 7d
      makeUser({ uid: 'u4', updatedAt: NOW - 8 * DAY_MS }),
    ];

    const ch1Levels = LEVELS.filter((l) => l.chapterId === 'ch1');
    const progress: AdminProgressRecord[] = [
      makeProgress({
        uid: 'u1',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        updatedAt: NOW - 10 * DAY_MS,
      }),
      makeProgress({
        uid: 'u2',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 2,
        updatedAt: NOW - 6 * DAY_MS,
      }),
      makeProgress({
        uid: 'u3',
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: NOW - 15 * DAY_MS,
        lastOpenedAt: NOW - 1 * DAY_MS,
      }),
      makeProgress({
        uid: 'u4',
        itemId: 'ch1-lv2',
        completed: false,
        stars: 0,
        updatedAt: NOW - 7 * DAY_MS - 1,
        lastOpenedAt: NOW - 7 * DAY_MS - 1,
      }),
      // Complete all ch1 levels for u1 so ch1 completedUsers === 1
      ...ch1Levels
        .filter((l) => l.id !== 'ch1-lv1')
        .map((l) =>
          makeProgress({
            uid: 'u1',
            itemId: l.id,
            completed: true,
            stars: 3,
            updatedAt: NOW - 10 * DAY_MS,
          })
        ),
    ];

    const overview = computeOverviewStats(users, progress, NOW);
    expect(overview.totalUsers).toBe(4);
    expect(overview.activeUsers7d).toBe(3);
    expect(overview.totalCompletedLevels).toBe(ch1Levels.length + 1);
    expect(overview.avgStarsPerUser).toBe((ch1Levels.length * 3 + 2) / 4);

    const ch1Stat = overview.chapterStats.find((c) => c.chapterId === 'ch1');
    expect(ch1Stat).toBeDefined();
    expect(ch1Stat!.order).toBe(1);
    expect(ch1Stat!.activeUsers).toBe(4);
    expect(ch1Stat!.completedUsers).toBe(1);
    expect(ch1Stat!.avgCompletionRate).toBeGreaterThan(0);
    expect(ch1Stat!.avgCompletionRate).toBeLessThanOrEqual(1);
  });

  it('ignores legacy progress docs without attempts when computing avgFailedAttempts and avgHintsUsed', () => {
    const progress: AdminProgressRecord[] = [
      // Legacy completed doc without telemetry fields
      makeProgress({
        uid: 'legacy-1',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
      }),
      // Legacy incomplete doc without telemetry fields
      makeProgress({
        uid: 'legacy-2',
        itemId: 'ch1-lv1',
        completed: false,
        stars: 0,
      }),
      // Telemetry-enabled doc
      makeProgress({
        uid: 'modern-1',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 2,
        attempts: 5,
        failedAttempts: 4,
        hintsUsed: 2,
      }),
      // Telemetry-enabled doc with 0 failedAttempts and 0 hints
      makeProgress({
        uid: 'modern-2',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        attempts: 1,
        failedAttempts: 0,
        hintsUsed: 0,
      }),
      // Doc with hintsUsed only (no attempts yet): counts for avgHintsUsed, ignored for avgFailedAttempts
      makeProgress({
        uid: 'hints-only',
        itemId: 'ch1-lv1',
        completed: false,
        stars: 0,
        hintsUsed: 4,
      }),
      // Only legacy docs on ch1-lv2 -> averages must remain null, not 0 or NaN
      makeProgress({
        uid: 'legacy-1',
        itemId: 'ch1-lv2',
        completed: true,
        stars: 3,
      }),
    ];

    const rows = computeLevelStats(
      progress,
      { timeRange: 'all', chapterId: 'ch1', type: 'level' },
      NOW
    );

    const lv1 = rows.find((r) => r.itemId === 'ch1-lv1')!;
    expect(lv1.openedCount).toBe(5);
    expect(lv1.completedCount).toBe(3);
    expect(lv1.passRate).toBeCloseTo(0.6);
    // Only modern-1 (4) and modern-2 (0) have attempts -> avg = 2
    expect(lv1.avgFailedAttempts).toBeCloseTo(2);
    // modern-1 (2), modern-2 (0), hints-only (4) -> avg = 2
    expect(lv1.avgHintsUsed).toBeCloseTo(2);

    const lv2 = rows.find((r) => r.itemId === 'ch1-lv2')!;
    expect(lv2.openedCount).toBe(1);
    expect(lv2.completedCount).toBe(1);
    expect(lv2.passRate).toBe(1);
    expect(lv2.avgFailedAttempts).toBeNull();
    expect(lv2.avgHintsUsed).toBeNull();
  });

  it('ranks stuck levels above easy levels and places unopened levels last', () => {
    const progress: AdminProgressRecord[] = [
      // Easy level: ch1-lv1 (100% pass, 0 failed)
      makeProgress({
        uid: 'u1',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        attempts: 1,
        failedAttempts: 0,
        hintsUsed: 0,
      }),
      // Moderate level: ch1-lv2 (100% pass, 2 failed)
      makeProgress({
        uid: 'u1',
        itemId: 'ch1-lv2',
        completed: true,
        stars: 2,
        attempts: 3,
        failedAttempts: 2,
        hintsUsed: 1,
      }),
      // Stuck level: ch2-lv1 (0% pass, 6 failed, 2 hints)
      makeProgress({
        uid: 'u1',
        itemId: 'ch2-lv1',
        completed: false,
        stars: 0,
        attempts: 6,
        failedAttempts: 6,
        hintsUsed: 2,
        lastError: 'NameError: x is not defined',
      }),
    ];

    const rows = computeLevelStats(
      progress,
      { timeRange: 'all', type: 'level' },
      NOW
    );

    expect(rows[0].itemId).toBe('ch2-lv1');
    expect(rows[1].itemId).toBe('ch1-lv2');
    expect(rows[2].itemId).toBe('ch1-lv1');
    expect(rows[0].stuckScore).toBeGreaterThan(rows[1].stuckScore);
    expect(rows[1].stuckScore).toBeGreaterThan(rows[2].stuckScore);

    // Remaining rows are unopened and appear after opened rows
    const unopened = rows.slice(3);
    expect(unopened.length).toBe(LEVELS.length - 3);
    for (const row of unopened) {
      expect(row.openedCount).toBe(0);
      expect(row.stuckScore).toBe(0);
    }
  });

  it('filters by timeRange/chapterId/type, computes topError from uncompleted docs, and ignores unknown itemIds', () => {
    const progress: AdminProgressRecord[] = [
      // Unknown itemId that does not exist in LESSONS/LEVELS
      makeProgress({
        uid: 'u1',
        itemId: 'ch99-nonexistent',
        completed: false,
        stars: 0,
        updatedAt: NOW - DAY_MS,
        lastError: 'Should be ignored',
      }),
      // Outside 7d, inside 30d
      makeProgress({
        uid: 'u1',
        itemId: 'ch1-lv1',
        completed: false,
        stars: 0,
        updatedAt: NOW - 10 * DAY_MS,
        lastError: 'Old error',
      }),
      // Inside 7d, uncompleted errors
      makeProgress({
        uid: 'u2',
        itemId: 'ch1-lv1',
        completed: false,
        stars: 0,
        updatedAt: NOW - 2 * DAY_MS,
        lastError: '  SyntaxError: invalid syntax  ',
      }),
      makeProgress({
        uid: 'u3',
        itemId: 'ch1-lv1',
        completed: false,
        stars: 0,
        updatedAt: NOW - 1 * DAY_MS,
        lastError: 'SyntaxError: invalid syntax',
      }),
      // Completed doc with a stale lastError should NOT be counted in topError
      makeProgress({
        uid: 'u4',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        updatedAt: NOW - 1 * DAY_MS,
        lastError: 'Completed error should be ignored',
      }),
      makeProgress({
        uid: 'u5',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        updatedAt: NOW - 1 * DAY_MS,
        lastError: 'Completed error should be ignored',
      }),
      makeProgress({
        uid: 'u6',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        updatedAt: NOW - 1 * DAY_MS,
        lastError: 'Completed error should be ignored',
      }),
      // Lesson inside 7d
      makeProgress({
        uid: 'u2',
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: NOW - 1 * DAY_MS,
      }),
    ];

    const rows7d = computeLevelStats(
      progress,
      { timeRange: '7d', chapterId: 'ch1', type: 'level' },
      NOW
    );
    const ch1Levels = LEVELS.filter((l) => l.chapterId === 'ch1');
    expect(rows7d).toHaveLength(ch1Levels.length);
    expect(rows7d.some((r) => r.itemId === 'ch99-nonexistent')).toBe(false);

    const lv1_7d = rows7d.find((r) => r.itemId === 'ch1-lv1')!;
    expect(lv1_7d.openedCount).toBe(5);
    expect(lv1_7d.completedCount).toBe(3);
    expect(lv1_7d.topError).toBe('SyntaxError: invalid syntax');

    const rows30d = computeLevelStats(
      progress,
      { timeRange: '30d', chapterId: 'ch1', type: 'all' },
      NOW
    );
    const ch1Lessons = LESSONS.filter((l) => l.chapterId === 'ch1');
    expect(rows30d).toHaveLength(ch1Levels.length + ch1Lessons.length);
    const lv1_30d = rows30d.find((r) => r.itemId === 'ch1-lv1')!;
    expect(lv1_30d.openedCount).toBe(6);

    const lessonRow = rows30d.find((r) => r.itemId === 'ch1-l1')!;
    expect(lessonRow.type).toBe('lesson');
    expect(lessonRow.openedCount).toBe(1);
    expect(lessonRow.completedCount).toBe(1);
    expect(lessonRow.avgFailedAttempts).toBeNull();
    expect(lessonRow.avgHintsUsed).toBeNull();
  });

  it('computes user summaries sorted by lastActiveAt desc and returns user detail or null', () => {
    const users: AdminUserRecord[] = [
      makeUser({
        uid: 'u1',
        displayName: 'An',
        email: 'an@example.com',
        createdAt: NOW - 20 * DAY_MS,
        updatedAt: NOW - 10 * DAY_MS,
      }),
      makeUser({
        uid: 'u2',
        displayName: 'Bình',
        email: null,
        createdAt: NOW - 15 * DAY_MS,
        updatedAt: NOW - 3 * DAY_MS,
      }),
    ];

    const progress: AdminProgressRecord[] = [
      // u1 has a more recent lastOpenedAt than u2's updatedAt
      makeProgress({
        uid: 'u1',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 3,
        updatedAt: NOW - 8 * DAY_MS,
        lastOpenedAt: NOW - 1 * DAY_MS,
      }),
      makeProgress({
        uid: 'u1',
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: NOW - 9 * DAY_MS,
      }),
      makeProgress({
        uid: 'u2',
        itemId: 'ch1-lv1',
        completed: true,
        stars: 2,
        updatedAt: NOW - 4 * DAY_MS,
      }),
    ];

    const summaries = computeUserSummaries(users, progress);
    expect(summaries).toHaveLength(2);
    expect(summaries[0]).toMatchObject({
      uid: 'u1',
      displayName: 'An',
      email: 'an@example.com',
      totalStars: 3,
      completedLevels: 1,
      completedLessons: 1,
      lastActiveAt: NOW - 1 * DAY_MS,
    });
    expect(summaries[1]).toMatchObject({
      uid: 'u2',
      displayName: 'Bình',
      email: null,
      totalStars: 2,
      completedLevels: 1,
      completedLessons: 0,
      lastActiveAt: NOW - 3 * DAY_MS,
    });

    const detail = computeUserDetail('u1', users, progress);
    expect(detail).not.toBeNull();
    expect(detail!.user.uid).toBe('u1');
    expect(detail!.totalStars).toBe(3);
    expect(detail!.completedLevels).toBe(1);
    expect(detail!.completedLessons).toBe(1);
    expect(Object.keys(detail!.progressByItemId)).toEqual(['ch1-lv1', 'ch1-l1']);

    expect(computeUserDetail('does-not-exist', users, progress)).toBeNull();
  });
});
