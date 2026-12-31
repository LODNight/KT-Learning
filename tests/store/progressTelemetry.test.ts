import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  firebaseConfigured: true,
  db: { fakeDb: true } as unknown,
  syncProgressToCloudSpy: vi.fn(),
  fetchRemoteProgressSpy: vi.fn(),
  setDoc: vi.fn<
    (_ref: { path: string }, _data: Record<string, unknown>) => Promise<void>
  >(async () => undefined),
  updateDoc: vi.fn<
    (_ref: { path: string }, _data: Record<string, unknown>) => Promise<void>
  >(async () => undefined),
  getDoc: vi.fn<
    (
      _ref: { path: string }
    ) => Promise<{ exists: () => boolean; data: () => Record<string, unknown> | undefined }>
  >(async () => ({
    exists: () => false,
    data: () => undefined,
  })),
  getDocs: vi.fn(async () => ({ docs: [] })),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  collection: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
}));

vi.mock('@/lib/firebase/env', () => ({
  get isFirebaseConfigured() {
    return mockState.firebaseConfigured;
  },
}));

vi.mock('@/lib/firebase/config', () => ({
  get isFirebaseConfigured() {
    return mockState.firebaseConfigured;
  },
  getFirebaseDb: () => (mockState.firebaseConfigured ? mockState.db : null),
  getFirebaseAuth: () => null,
}));

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    doc: mockState.doc,
    collection: mockState.collection,
    setDoc: mockState.setDoc,
    updateDoc: mockState.updateDoc,
    getDoc: mockState.getDoc,
    getDocs: mockState.getDocs,
  };
});

vi.mock('@/lib/firebase/progressSync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/firebase/progressSync')>();
  return {
    ...actual,
    syncProgressToCloud: (...args: Parameters<typeof actual.syncProgressToCloud>) =>
      mockState.syncProgressToCloudSpy(...args),
    fetchRemoteProgress: (...args: Parameters<typeof actual.fetchRemoteProgress>) =>
      mockState.fetchRemoteProgressSpy(...args),
  };
});

import { useProgressStore } from '@/store/useProgressStore';
import { resolveUserProfile } from '@/lib/firebase/auth';
import * as progressSyncActual from '@/lib/firebase/progressSync';
import type { User } from 'firebase/auth';
import type { UserProfile, UserProgressMap } from '@/types/progress';

const TEST_USER: UserProfile = {
  uid: 'learner-1',
  displayName: 'Minh Khôi',
  photoURL: null,
  email: 'khoi@example.com',
};

describe('useProgressStore telemetry & deferred sync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T10:00:00.000Z'));
    window.localStorage.clear();
    mockState.firebaseConfigured = true;
    mockState.syncProgressToCloudSpy.mockReset();
    mockState.syncProgressToCloudSpy.mockResolvedValue(undefined);
    mockState.fetchRemoteProgressSpy.mockReset();
    mockState.fetchRemoteProgressSpy.mockResolvedValue({});
    mockState.setDoc.mockReset();
    mockState.setDoc.mockResolvedValue(undefined);
    mockState.updateDoc.mockReset();
    mockState.updateDoc.mockResolvedValue(undefined);
    mockState.getDoc.mockReset();
    mockState.getDoc.mockResolvedValue({
      exists: () => false,
      data: () => undefined,
    });
    useProgressStore.getState().clearUser();
    useProgressStore.setState({
      progress: {},
      user: TEST_USER,
      isAuthLoading: false,
      isSyncing: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('markItemOpened sets firstOpenedAt once and updates lastOpenedAt without syncing', () => {
    const firstTime = Date.now();
    useProgressStore.getState().markItemOpened('ch1-l1', 'lesson');

    const afterFirst = useProgressStore.getState().progress['ch1-l1'];
    expect(afterFirst).toMatchObject({
      itemId: 'ch1-l1',
      type: 'lesson',
      completed: false,
      stars: 0,
      firstOpenedAt: firstTime,
      lastOpenedAt: firstTime,
      updatedAt: firstTime,
    });
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(5000);
    const secondTime = Date.now();
    useProgressStore.getState().markItemOpened('ch1-l1', 'lesson');

    const afterSecond = useProgressStore.getState().progress['ch1-l1'];
    expect(afterSecond.firstOpenedAt).toBe(firstTime);
    expect(afterSecond.lastOpenedAt).toBe(secondTime);
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();
  });

  it('recordLevelAttempt increments attempts/failedAttempts, truncates lastError to 300 chars, defers sync until flushPendingSync', async () => {
    const longError = '  ' + 'Lỗi biên dịch '.repeat(40) + '  ';
    const expectedError = longError.trim().slice(0, 300);

    useProgressStore.getState().recordLevelAttempt('ch1-lv1', false, longError);
    useProgressStore.getState().recordLevelAttempt('ch1-lv1', false, 'Lỗi lần 2');

    const item = useProgressStore.getState().progress['ch1-lv1'];
    expect(item).toMatchObject({
      itemId: 'ch1-lv1',
      type: 'level',
      completed: false,
      stars: 0,
      attempts: 2,
      failedAttempts: 2,
      lastError: 'Lỗi lần 2',
    });
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();

    // Check truncation on long error
    useProgressStore.getState().recordLevelAttempt('ch1-lv1', false, longError);
    expect(useProgressStore.getState().progress['ch1-lv1'].lastError).toBe(expectedError);
    expect(useProgressStore.getState().progress['ch1-lv1'].lastError?.length).toBe(300);
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();

    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(1);
    expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledWith(
      TEST_USER.uid,
      {
        displayName: TEST_USER.displayName,
        photoURL: null,
        email: TEST_USER.email,
      },
      expect.objectContaining({
        'ch1-lv1': expect.objectContaining({
          attempts: 3,
          failedAttempts: 3,
          lastError: expectedError,
        }),
      }),
      ['ch1-lv1']
    );
  });

  it('recordHintUsed tracks max hintsUsed capped at 20 without syncing', () => {
    useProgressStore.getState().recordHintUsed('ch1-lv2', 2);
    expect(useProgressStore.getState().progress['ch1-lv2'].hintsUsed).toBe(2);

    // Lower count must not overwrite higher count
    useProgressStore.getState().recordHintUsed('ch1-lv2', 1);
    expect(useProgressStore.getState().progress['ch1-lv2'].hintsUsed).toBe(2);

    // Capped at 20
    useProgressStore.getState().recordHintUsed('ch1-lv2', 99);
    expect(useProgressStore.getState().progress['ch1-lv2'].hintsUsed).toBe(20);
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();
  });

  it('recordLevelResult with stars > 0 preserves telemetry, clears lastError, and syncs immediately', async () => {
    const openTime = Date.now();
    useProgressStore.getState().markItemOpened('ch1-lv3', 'level');
    vi.advanceTimersByTime(1000);
    useProgressStore.getState().recordLevelAttempt('ch1-lv3', false, 'Sai bước 2');
    useProgressStore.getState().recordHintUsed('ch1-lv3', 1);
    useProgressStore.getState().recordLevelAttempt('ch1-lv3', true, null);

    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();

    useProgressStore.getState().recordLevelResult('ch1-lv3', 2, 'move(3)');
    await vi.waitFor(() =>
      expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(1)
    );

    const saved = useProgressStore.getState().progress['ch1-lv3'];
    expect(saved).toMatchObject({
      itemId: 'ch1-lv3',
      type: 'level',
      completed: true,
      stars: 2,
      bestCode: 'move(3)',
      attempts: 2,
      failedAttempts: 1,
      hintsUsed: 1,
      firstOpenedAt: openTime,
      lastOpenedAt: openTime,
      lastError: null,
    });
  });

  it('markLessonCompleted preserves open timestamps without adding level-only counters', async () => {
    const openTime = Date.now();
    useProgressStore.getState().markItemOpened('ch1-l2', 'lesson');
    vi.advanceTimersByTime(2000);
    useProgressStore.getState().markLessonCompleted('ch1-l2');

    await vi.waitFor(() =>
      expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(1)
    );

    const saved = useProgressStore.getState().progress['ch1-l2'];
    expect(saved.completed).toBe(true);
    expect(saved.firstOpenedAt).toBe(openTime);
    expect(saved.lastOpenedAt).toBe(openTime);
    expect(saved).not.toHaveProperty('attempts');
    expect(saved).not.toHaveProperty('failedAttempts');
    expect(saved).not.toHaveProperty('hintsUsed');
    expect(saved).not.toHaveProperty('lastError');
  });

  it('flushPendingSync keeps failed IDs in pendingSyncIds and retries on next flush', async () => {
    useProgressStore.getState().recordLevelAttempt('ch2-lv1', false, 'Timeout');
    useProgressStore.getState().recordHintUsed('ch2-lv2', 1);

    mockState.syncProgressToCloudSpy.mockRejectedValueOnce(new Error('offline'));
    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(1);

    mockState.syncProgressToCloudSpy.mockResolvedValueOnce(undefined);
    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(2);
    const secondCallIds = mockState.syncProgressToCloudSpy.mock.calls[1][3] as string[];
    expect(secondCallIds).toEqual(expect.arrayContaining(['ch2-lv1', 'ch2-lv2']));

    // Subsequent flush should be a no-op once succeeded
    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(2);
  });

  it('flushPendingSync is a no-op when signed out or offline', async () => {
    useProgressStore.getState().recordLevelAttempt('ch1-lv1', false, 'Err');
    useProgressStore.setState({ user: null });
    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();

    useProgressStore.setState({ user: TEST_USER });
    mockState.firebaseConfigured = false;
    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).not.toHaveBeenCalled();
  });

  it('syncProgressToCloud writes email only to users/{uid}, never leaderboard/{uid}, and omits undefined properties', async () => {
    const actualMod = await vi.importActual<typeof progressSyncActual>(
      '@/lib/firebase/progressSync'
    );
    mockState.getDoc.mockResolvedValueOnce({
      exists: () => false,
      data: () => undefined,
    });

    const progress: UserProgressMap = {
      'ch1-lv1': {
        itemId: 'ch1-lv1',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        attempts: 3,
        failedAttempts: 3,
        lastError: 'Sai hướng',
        firstOpenedAt: 900,
        lastOpenedAt: 950,
      },
      'ch1-l1': {
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: 1000,
        firstOpenedAt: 800,
        lastOpenedAt: 999,
      },
    };

    await actualMod.syncProgressToCloud(
      'u1',
      { displayName: 'An', photoURL: null, email: '  an@example.com  ' },
      progress
    );

    const userWrite = mockState.setDoc.mock.calls.find((c) => c[0].path === 'users/u1');
    expect(userWrite?.[1].email).toBe('an@example.com');

    const lbWrite = mockState.setDoc.mock.calls.find((c) => c[0].path === 'leaderboard/u1');
    expect(lbWrite?.[1]).not.toHaveProperty('email');

    const levelWrite = mockState.setDoc.mock.calls.find(
      (c) => c[0].path === 'users/u1/progress/ch1-lv1'
    );
    expect(levelWrite?.[1]).toMatchObject({
      attempts: 3,
      failedAttempts: 3,
      lastError: 'Sai hướng',
      firstOpenedAt: 900,
      lastOpenedAt: 950,
    });
    expect(Object.values(levelWrite![1])).not.toContain(undefined);

    const lessonWrite = mockState.setDoc.mock.calls.find(
      (c) => c[0].path === 'users/u1/progress/ch1-l1'
    );
    expect(lessonWrite?.[1]).toMatchObject({
      firstOpenedAt: 800,
      lastOpenedAt: 999,
    });
    expect(lessonWrite?.[1]).not.toHaveProperty('attempts');
    expect(Object.values(lessonWrite![1])).not.toContain(undefined);

    // Also verify updateDoc path writes sanitized email (null when invalid/empty)
    mockState.getDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({}),
    });
    await actualMod.syncProgressToCloud(
      'u1',
      { displayName: 'An', photoURL: null, email: '   ' },
      progress
    );
    expect(mockState.updateDoc).toHaveBeenCalledWith(
      { path: 'users/u1' },
      expect.objectContaining({ email: null })
    );
  });

  it('resolveUserProfile maps admin custom claim and defaults to false on token error', async () => {
    const adminUser = {
      uid: 'admin-1',
      displayName: 'Giáo viên',
      photoURL: null,
      email: 'admin@example.com',
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { admin: true } }),
    } as unknown as User;
    const adminProfile = await resolveUserProfile(adminUser);
    expect(adminProfile).toMatchObject({ uid: 'admin-1', isAdmin: true });

    const learnerUser = {
      uid: 'learner-2',
      displayName: 'Lan',
      photoURL: null,
      email: 'lan@example.com',
      getIdTokenResult: vi.fn().mockRejectedValue(new Error('network')),
    } as unknown as User;
    const learnerProfile = await resolveUserProfile(learnerUser);
    expect(learnerProfile).toMatchObject({ uid: 'learner-2', isAdmin: false });
  });

  it('keeps item dirty when a new attempt happens while an earlier flush is in flight', async () => {
    let resolveFirstFlush!: () => void;
    const firstFlushPromise = new Promise<void>((resolve) => {
      resolveFirstFlush = resolve;
    });

    mockState.syncProgressToCloudSpy
      .mockImplementationOnce(() => firstFlushPromise)
      .mockResolvedValueOnce(undefined);

    useProgressStore.getState().recordLevelAttempt('ch1-lv1', false, 'Lỗi 1');
    const flush1 = useProgressStore.getState().flushPendingSync();
    await vi.waitFor(() =>
      expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(1)
    );
    expect(mockState.syncProgressToCloudSpy.mock.calls[0][2]['ch1-lv1'].attempts).toBe(1);

    // Concurrent attempt #2 while flush #1 is still in flight
    useProgressStore.getState().recordLevelAttempt('ch1-lv1', false, 'Lỗi 2');

    // Finish flush #1; item must remain dirty because revision bumped
    resolveFirstFlush();
    await flush1;

    // Next flush must sync attempts: 2
    await useProgressStore.getState().flushPendingSync();
    expect(mockState.syncProgressToCloudSpy).toHaveBeenCalledTimes(2);
    expect(mockState.syncProgressToCloudSpy.mock.calls[1][2]['ch1-lv1']).toMatchObject({
      attempts: 2,
      failedAttempts: 2,
      lastError: 'Lỗi 2',
    });
    expect(mockState.syncProgressToCloudSpy.mock.calls[1][3]).toEqual(['ch1-lv1']);
  });
});
