import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockDbRef = vi.hoisted(() => ({ current: null as unknown }));
const mockAuthRef = vi.hoisted(() => ({ current: null as { currentUser: unknown } | null }));
const mockAuthStateCallback = vi.hoisted(() => ({
  cb: null as ((user: unknown) => void) | null,
}));
const mockCreateUserWithEmailAndPassword = vi.hoisted(() =>
  vi.fn(async (auth: { currentUser: unknown }, _email: string, _password: string) => {
    const fbUser = {
      uid: 'new-uid',
      displayName: null as string | null,
      photoURL: null,
      email: 'secret.prefix@example.com',
    };
    auth.currentUser = fbUser;
    // Firebase Auth fires onAuthStateChanged immediately before updateProfile completes
    mockAuthStateCallback.cb?.(fbUser);
    return { user: fbUser };
  })
);
const mockUpdateProfile = vi.hoisted(() =>
  vi.fn(async (user: { displayName: string | null }, data: { displayName?: string }) => {
    if (data.displayName !== undefined) {
      user.displayName = data.displayName;
    }
  })
);
const mockOnAuthStateChanged = vi.hoisted(() =>
  vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    mockAuthStateCallback.cb = cb;
    return () => {
      if (mockAuthStateCallback.cb === cb) {
        mockAuthStateCallback.cb = null;
      }
    };
  })
);
const mockDoc = vi.hoisted(() =>
  vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }))
);
const mockCollection = vi.hoisted(() =>
  vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }))
);
const mockSetDoc = vi.hoisted(() =>
  vi.fn<(_ref: { path: string }, _data: Record<string, unknown>, _opts?: unknown) => Promise<void>>(
    async () => undefined
  )
);
const mockUpdateDoc = vi.hoisted(() =>
  vi.fn<(_ref: { path: string }, _data: Record<string, unknown>) => Promise<void>>(
    async () => undefined
  )
);
const mockGetDoc = vi.hoisted(() =>
  vi.fn<(_ref: { path: string }) => Promise<{ exists: () => boolean; data: () => Record<string, unknown> | undefined }>>(
    async () => ({
      exists: () => false,
      data: () => undefined,
    })
  )
);
const mockGetDocs = vi.hoisted(() =>
  vi.fn<(_ref: unknown) => Promise<{ docs: Array<{ id: string; data: () => Record<string, unknown> }> }>>(
    async () => ({ docs: [] })
  )
);

vi.mock('@/lib/firebase/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/firebase/env')>();
  return {
    ...actual,
    get isFirebaseConfigured() {
      return Boolean(mockDbRef.current) || actual.isFirebaseConfigured;
    },
  };
});

vi.mock('@/lib/firebase/app', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/firebase/app')>();
  return {
    ...actual,
    get isFirebaseConfigured() {
      return Boolean(mockDbRef.current) || actual.isFirebaseConfigured;
    },
    getFirebaseAuth: () => mockAuthRef.current ?? actual.getFirebaseAuth(),
  };
});

vi.mock('@/lib/firebase/config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/firebase/config')>();
  return {
    ...actual,
    get isFirebaseConfigured() {
      return Boolean(mockDbRef.current) || actual.isFirebaseConfigured;
    },
    getFirebaseDb: () => mockDbRef.current ?? actual.getFirebaseDb(),
    getFirebaseAuth: () => mockAuthRef.current ?? actual.getFirebaseAuth(),
  };
});

vi.mock('firebase/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/auth')>();
  return {
    ...actual,
    createUserWithEmailAndPassword: mockCreateUserWithEmailAndPassword,
    updateProfile: mockUpdateProfile,
    onAuthStateChanged: mockOnAuthStateChanged,
  };
});

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    doc: mockDoc,
    collection: mockCollection,
    setDoc: mockSetDoc,
    updateDoc: mockUpdateDoc,
    getDoc: mockGetDoc,
    getDocs: mockGetDocs,
  };
});

import {
  mergeProgressMaps,
  computeTotals,
  getUserProgressStorageKey,
  loadLocalProgress,
  loadUserLocalProgress,
  saveLocalProgress,
  syncProgressToCloud,
} from '@/lib/firebase/progressSync';
import { sanitizeItemProgress } from '@/lib/progressUtils';
import { isFirebaseConfigured, getFirebaseAuth, getFirebaseDb } from '@/lib/firebase/config';
import {
  signOutUser,
  signUpWithEmail,
  subscribeAuthState,
  toUserProfile,
} from '@/lib/firebase/auth';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import { MAX_MVP_LEVELS, MAX_MVP_STARS, type UserProgressMap } from '@/types/progress';

describe('progressSync pure helpers & merge logic', () => {
  it('merges local and remote progress keeping highest stars, matching bestCode, and remote-only items', () => {
    const local: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 1,
        bestCode: 'move()\nmove()\nmove()\nmove()',
        updatedAt: 2000,
      },
      'ch1-l1': {
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: 1500,
      },
    };

    const remote: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'for i in range(2):\n    move()',
        updatedAt: 1000,
      },
      'ch1-lvl2': {
        itemId: 'ch1-lvl2',
        type: 'level',
        completed: true,
        stars: 2,
        bestCode: 'move()\nturn_left()',
        updatedAt: 1800,
      },
    };

    const merged = mergeProgressMaps(local, remote);

    expect(merged['ch1-lvl1']).toEqual({
      itemId: 'ch1-lvl1',
      type: 'level',
      completed: true,
      stars: 3,
      bestCode: 'for i in range(2):\n    move()',
      updatedAt: 2000,
    });
    expect(merged['ch1-lvl2']).toEqual(remote['ch1-lvl2']);
    expect(merged['ch1-l1']).toEqual(local['ch1-l1']);
  });

  it('breaks bestCode tie by newer updatedAt timestamp', () => {
    const local: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'older_code()',
        updatedAt: 1000,
      },
    };
    const remote: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'newer_code()',
        updatedAt: 3000,
      },
    };

    const merged = mergeProgressMaps(local, remote);
    expect(merged['ch1-lvl1'].bestCode).toBe('newer_code()');
    expect(merged['ch1-lvl1'].updatedAt).toBe(3000);
  });

  it('computes accurate totals and caps at MVP limits', () => {
    const progress: UserProgressMap = {
      'ch1-l1': { itemId: 'ch1-l1', type: 'lesson', completed: true, stars: 0, updatedAt: 1 },
      'ch1-l2': { itemId: 'ch1-l2', type: 'lesson', completed: false, stars: 0, updatedAt: 2 },
      'ch1-lvl1': { itemId: 'ch1-lvl1', type: 'level', completed: true, stars: 3, updatedAt: 3 },
      'ch1-lvl2': { itemId: 'ch1-lvl2', type: 'level', completed: true, stars: 2, updatedAt: 4 },
    };

    expect(computeTotals(progress)).toEqual({
      totalStars: 5,
      completedLevels: 2,
      completedLessons: 1,
    });

    const overMax: UserProgressMap = {};
    for (let i = 1; i <= MAX_MVP_LEVELS + 10; i++) {
      overMax[`lvl-${i}`] = {
        itemId: `lvl-${i}`,
        type: 'level',
        completed: true,
        stars: 3,
        updatedAt: i,
      };
    }

    expect(computeTotals(overMax)).toEqual({
      totalStars: MAX_MVP_STARS,
      completedLevels: MAX_MVP_LEVELS,
      completedLessons: 0,
    });
  });

  it('handles localStorage persistence and corrupt data safely', () => {
    localStorage.clear();
    expect(loadLocalProgress()).toEqual({});

    const sample: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'move()',
        updatedAt: 1234,
      },
    };
    saveLocalProgress(sample);
    expect(loadLocalProgress()).toEqual(sample);

    localStorage.setItem('kt-learning:progress:v1', '{invalid-json');
    expect(loadLocalProgress()).toEqual({});
  });

  it('falls back gracefully when Firebase env vars are unset', () => {
    expect(isFirebaseConfigured).toBe(false);
    expect(getFirebaseAuth()).toBeNull();
    expect(getFirebaseDb()).toBeNull();
  });
});

describe('useProgressStore guest flow', () => {
  beforeEach(() => {
    localStorage.clear();
    useProgressStore.setState({
      progress: {},
      user: null,
      isAuthLoading: false,
      isSyncing: false,
    });
  });

  it('marks lessons completed and persists to localStorage', () => {
    useProgressStore.getState().markLessonCompleted('ch1-l1');

    const state = useProgressStore.getState();
    expect(state.progress['ch1-l1']).toMatchObject({
      itemId: 'ch1-l1',
      type: 'lesson',
      completed: true,
      stars: 0,
    });
    expect(loadLocalProgress()['ch1-l1']?.completed).toBe(true);
  });

  it('records level results without downgrading 3 stars to 1 star or losing 3-star bestCode', () => {
    const store = useProgressStore.getState();
    store.recordLevelResult('ch1-lvl1', 3, 'move()\nmove()');
    store.recordLevelResult('ch1-lvl1', 1, 'move()\nmove()\n# extra lines');

    const item = useProgressStore.getState().progress['ch1-lvl1'];
    expect(item.stars).toBe(3);
    expect(item.completed).toBe(true);
    expect(item.bestCode).toBe('move()\nmove()');
  });

  it('upgrades level stars and bestCode when a better solution is submitted', () => {
    const store = useProgressStore.getState();
    store.recordLevelResult('ch1-lvl1', 1, 'slow_solution()');
    store.recordLevelResult('ch1-lvl1', 3, 'fast_solution()');

    const item = useProgressStore.getState().progress['ch1-lvl1'];
    expect(item.stars).toBe(3);
    expect(item.bestCode).toBe('fast_solution()');
  });

  it('hydrates from localStorage on startup', () => {
    saveLocalProgress({
      'ch2-lvl1': {
        itemId: 'ch2-lvl1',
        type: 'level',
        completed: true,
        stars: 2,
        bestCode: 'for i in range(3):\n    move()',
        updatedAt: 500,
      },
    });

    useProgressStore.getState().hydrateFromLocal();
    expect(useProgressStore.getState().progress['ch2-lvl1']?.stars).toBe(2);
  });

  it('exports and imports progress JSON cleanly without downgrading existing progress', () => {
    useProgressStore.getState().recordLevelResult('ch1-lvl1', 3, 'best_code()');
    const exported = useProgressStore.getState().exportProgressJson();

    expect(exported).toContain('ch1-lvl1');
    expect(exported).toContain('best_code()');

    // Reset and import
    localStorage.clear();
    useProgressStore.setState({ progress: {} });
    useProgressStore.getState().recordLevelResult('ch1-lvl1', 1, 'worse_code()');

    const res = useProgressStore.getState().importProgressJson(exported);
    expect(res.ok).toBe(true);
    expect(useProgressStore.getState().progress['ch1-lvl1'].stars).toBe(3);
    expect(useProgressStore.getState().progress['ch1-lvl1'].bestCode).toBe('best_code()');

    // Rejects invalid JSON safely
    const badRes = useProgressStore.getState().importProgressJson('not valid json');
    expect(badRes.ok).toBe(false);
    expect(useProgressStore.getState().progress['ch1-lvl1'].stars).toBe(3);
  });
});

describe('useThemeStore', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    useThemeStore.setState({ theme: 'light' });
  });

  it('toggles theme, updates data-theme attribute, and persists to localStorage', () => {
    useThemeStore.getState().hydrateTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('kt-learning:theme')).toBe('dark');

    useThemeStore.setState({ theme: 'light' });
    useThemeStore.getState().hydrateTheme();
    expect(useThemeStore.getState().theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});

describe('cloud sync, leaderboard PII guard, and auth fallback', () => {
  beforeEach(() => {
    localStorage.clear();
    mockDbRef.current = null;
    mockAuthRef.current = null;
    mockAuthStateCallback.cb = null;
    mockCreateUserWithEmailAndPassword.mockClear();
    mockUpdateProfile.mockClear();
    mockOnAuthStateChanged.mockClear();
    mockDoc.mockClear();
    mockCollection.mockClear();
    mockSetDoc.mockClear();
    mockUpdateDoc.mockClear();
    mockGetDoc.mockClear();
    mockGetDocs.mockClear();
    useProgressStore.setState({
      progress: {},
      user: null,
      isAuthLoading: false,
      isSyncing: false,
    });
  });

  it('writes users/{uid}, users/{uid}/progress/{itemId}, and leaderboard/{uid} matching Firestore rules with zero PII', async () => {
    mockDbRef.current = { fakeDb: true };
    const progress: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'move()',
        updatedAt: 100,
      },
    };

    await syncProgressToCloud(
      'user-123',
      { displayName: 'Minh Anh', photoURL: null },
      progress
    );

    expect(mockSetDoc).toHaveBeenCalledTimes(3);

    const userCall = mockSetDoc.mock.calls.find(
      (call) => call[0].path === 'users/user-123'
    );
    expect(userCall).toBeDefined();
    expect(Object.keys(userCall![1]).sort()).toEqual([
      'createdAt',
      'displayName',
      'photoURL',
      'updatedAt',
    ]);

    const itemCall = mockSetDoc.mock.calls.find(
      (call) => call[0].path === 'users/user-123/progress/ch1-lvl1'
    );
    expect(itemCall).toBeDefined();
    expect(itemCall![1]).toMatchObject({
      itemId: 'ch1-lvl1',
      type: 'level',
      completed: true,
      stars: 3,
      bestCode: 'move()',
      updatedAt: 100,
    });

    const leaderboardCall = mockSetDoc.mock.calls.find(
      (call) => call[0].path === 'leaderboard/user-123'
    );
    expect(leaderboardCall).toBeDefined();

    const payload = leaderboardCall![1];
    expect(Object.keys(payload).sort()).toEqual([
      'completedLevels',
      'displayName',
      'photoURL',
      'totalStars',
      'updatedAt',
    ]);
    expect(payload).toMatchObject({
      displayName: 'Minh Anh',
      photoURL: null,
      totalStars: 3,
      completedLevels: 1,
    });
    expect(payload).not.toHaveProperty('email');
    expect(payload).not.toHaveProperty('progress');
  });

  it('syncProgressToCloud writes only changedItemIds when provided while still updating full leaderboard totals', async () => {
    mockDbRef.current = { fakeDb: true };
    const progress: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'move()',
        updatedAt: 100,
      },
      'ch1-lvl2': {
        itemId: 'ch1-lvl2',
        type: 'level',
        completed: true,
        stars: 2,
        bestCode: 'move(2)',
        updatedAt: 200,
      },
    };

    await syncProgressToCloud(
      'user-123',
      { displayName: 'Minh Anh', photoURL: null },
      progress,
      ['ch1-lvl2']
    );

    const writtenPaths = mockSetDoc.mock.calls.map((call) => call[0].path);
    expect(writtenPaths).toContain('users/user-123/progress/ch1-lvl2');
    expect(writtenPaths).not.toContain('users/user-123/progress/ch1-lvl1');
    expect(writtenPaths).not.toContain('users/user-123');
    expect(mockGetDoc).not.toHaveBeenCalled();

    const leaderboardCall = mockSetDoc.mock.calls.find(
      (call) => call[0].path === 'leaderboard/user-123'
    );
    expect(leaderboardCall![1]).toMatchObject({ totalStars: 5, completedLevels: 2 });
  });

  it('retries failed single-item cloud sync on the next completion via pendingSyncIds', async () => {
    mockDbRef.current = { fakeDb: true };
    useProgressStore.setState({
      user: { uid: 'user-retry', displayName: 'An', email: null, photoURL: null },
      progress: {},
      isAuthLoading: false,
      isSyncing: false,
    });

    // First write fails (offline blip)
    mockSetDoc.mockRejectedValueOnce(new Error('offline'));
    useProgressStore.getState().recordLevelResult('ch1-lvl1', 3, 'move(2)');
    await vi.waitFor(() => expect(useProgressStore.getState().isSyncing).toBe(false));

    mockSetDoc.mockClear();
    // Back online: completing lvl2 retries lvl1 AND pushes lvl2
    useProgressStore.getState().recordLevelResult('ch1-lvl2', 2, 'move(3)');
    await vi.waitFor(() => {
      const paths = mockSetDoc.mock.calls.map((call) => call[0].path);
      expect(paths).toContain('users/user-retry/progress/ch1-lvl1');
      expect(paths).toContain('users/user-retry/progress/ch1-lvl2');
    });
  });

  it('subscribes to auth state and signs out gracefully when unconfigured', async () => {
    const callback = vi.fn();
    const unsub = subscribeAuthState(callback);
    expect(callback).toHaveBeenCalledWith(null);
    expect(() => unsub()).not.toThrow();
    await expect(signOutUser()).resolves.toBeUndefined();
  });

  it('toUserProfile falls back to Học viên and never leaks an email prefix', () => {
    const profile = toUserProfile({
      uid: 'u-pii',
      displayName: null,
      photoURL: null,
      email: 'nguyen.van.a@example.com',
    } as Parameters<typeof toUserProfile>[0]);

    expect(profile.displayName).toBe('Học viên');
    expect(profile.displayName).not.toContain('nguyen');

    const blankName = toUserProfile({
      uid: 'u-pii-2',
      displayName: '   ',
      photoURL: null,
      email: 'secret@example.com',
    } as Parameters<typeof toUserProfile>[0]);
    expect(blankName.displayName).toBe('Học viên');
  });

  it('suppresses intermediate onAuthStateChanged during signUpWithEmail and emits finalized displayName once', async () => {
    mockAuthRef.current = { currentUser: null };
    const listener = vi.fn();
    const unsub = subscribeAuthState(listener);

    const profile = await signUpWithEmail(
      'secret.prefix@example.com',
      'password123',
      'Minh Khôi'
    );

    expect(profile.displayName).toBe('Minh Khôi');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: 'new-uid',
        displayName: 'Minh Khôi',
      })
    );
    unsub();
  });

  it('merges guest local progress on login, clears guest bucket, and resets progress on clearUser', async () => {
    mockDbRef.current = { fakeDb: true };
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id: 'ch1-lvl2',
          data: () => ({
            itemId: 'ch1-lvl2',
            type: 'level',
            completed: true,
            stars: 3,
            bestCode: 'remote_code()',
            updatedAt: 500,
          }),
        },
      ],
    });

    useProgressStore.getState().recordLevelResult('ch1-lvl1', 2, 'local_code()');
    await useProgressStore.getState().syncOnLogin({
      uid: 'u1',
      displayName: 'Lan',
      photoURL: null,
      email: 'lan@example.com',
    });

    const state = useProgressStore.getState();
    expect(state.user?.uid).toBe('u1');
    expect(state.progress['ch1-lvl1']?.stars).toBe(2);
    expect(state.progress['ch1-lvl2']?.stars).toBe(3);
    expect(state.isSyncing).toBe(false);
    expect(loadLocalProgress()).toEqual({});
    expect(loadUserLocalProgress('u1')['ch1-lvl2']?.stars).toBe(3);

    state.clearUser();
    expect(useProgressStore.getState().user).toBeNull();
    expect(useProgressStore.getState().progress).toEqual({});
    expect(localStorage.getItem(getUserProgressStorageKey('u1'))).toBeNull();
    expect(loadLocalProgress()).toEqual({});
  });

  it('isolates progress across User A sign-out and User B sign-in on shared browsers', async () => {
    mockDbRef.current = { fakeDb: true };
    mockGetDocs
      .mockResolvedValueOnce({ docs: [] }) // User A remote progress
      .mockResolvedValueOnce({
        docs: [
          {
            id: 'ch2-lvl1',
            data: () => ({
              itemId: 'ch2-lvl1',
              type: 'level',
              completed: true,
              stars: 1,
              bestCode: 'user_b_code()',
              updatedAt: 900,
            }),
          },
        ],
      }); // User B remote progress

    await useProgressStore.getState().syncOnLogin({
      uid: 'user-a',
      displayName: 'Học viên A',
      photoURL: null,
      email: 'a@example.com',
    });
    useProgressStore.getState().recordLevelResult('ch1-lvl1', 3, 'user_a_secret_code()');
    expect(loadLocalProgress()).toEqual({});
    expect(loadUserLocalProgress('user-a')['ch1-lvl1']?.stars).toBe(3);

    useProgressStore.getState().clearUser();
    expect(useProgressStore.getState().progress).toEqual({});
    expect(loadUserLocalProgress('user-a')).toEqual({});

    await useProgressStore.getState().syncOnLogin({
      uid: 'user-b',
      displayName: 'Học viên B',
      photoURL: null,
      email: 'b@example.com',
    });

    const userBState = useProgressStore.getState();
    expect(userBState.user?.uid).toBe('user-b');
    expect(userBState.progress['ch1-lvl1']).toBeUndefined();
    expect(userBState.progress['ch2-lvl1']).toMatchObject({
      stars: 1,
      bestCode: 'user_b_code()',
    });

    // Ensure User A's progress was NOT uploaded to User B's Firestore path
    const leakedWrite = mockSetDoc.mock.calls.find(
      (call) => call[0].path === 'users/user-b/progress/ch1-lvl1'
    );
    expect(leakedWrite).toBeUndefined();
  });

  it('preserves guest local progress when clearUser is called while already signed out', () => {
    useProgressStore.getState().recordLevelResult('ch1-lvl1', 2, 'guest_code()');
    useProgressStore.getState().clearUser();

    expect(useProgressStore.getState().user).toBeNull();
    expect(useProgressStore.getState().progress['ch1-lvl1']?.stars).toBe(2);
    expect(loadLocalProgress()['ch1-lvl1']?.stars).toBe(2);
  });

  it('deduplicates concurrent syncOnLogin calls for the same uid', async () => {
    mockDbRef.current = { fakeDb: true };
    mockGetDocs.mockResolvedValue({ docs: [] });

    const user = {
      uid: 'same-uid',
      displayName: 'Khôi',
      photoURL: null,
      email: 'khoi@example.com',
    };

    await Promise.all([
      useProgressStore.getState().syncOnLogin(user),
      useProgressStore.getState().syncOnLogin(user),
    ]);

    expect(mockGetDocs).toHaveBeenCalledTimes(1);
  });
});

describe('progress telemetry sanitization & merge', () => {
  it('sanitizeItemProgress preserves legacy items with no telemetry fields omitted', () => {
    const legacy = sanitizeItemProgress({
      itemId: 'ch1-lvl1',
      type: 'level',
      completed: true,
      stars: 3,
      bestCode: 'move()',
      updatedAt: 1000,
    });

    expect(legacy).toEqual({
      itemId: 'ch1-lvl1',
      type: 'level',
      completed: true,
      stars: 3,
      bestCode: 'move()',
      updatedAt: 1000,
    });
    expect('attempts' in legacy!).toBe(false);
    expect('failedAttempts' in legacy!).toBe(false);
    expect('hintsUsed' in legacy!).toBe(false);
    expect('firstOpenedAt' in legacy!).toBe(false);
    expect('lastOpenedAt' in legacy!).toBe(false);
    expect('lastError' in legacy!).toBe(false);
  });

  it('sanitizeItemProgress clamps telemetry bounds, enforces failedAttempts <= attempts, truncates lastError, and strips lesson counters', () => {
    const longError = '  ' + 'E'.repeat(350) + '  ';
    const level = sanitizeItemProgress({
      itemId: 'ch1-lvl2',
      type: 'level',
      completed: false,
      stars: 0,
      updatedAt: 2000,
      attempts: 15000,
      failedAttempts: 20000,
      hintsUsed: 42,
      firstOpenedAt: 1000.9,
      lastOpenedAt: 2000.4,
      lastError: longError,
    });

    expect(level).toEqual({
      itemId: 'ch1-lvl2',
      type: 'level',
      completed: false,
      stars: 0,
      updatedAt: 2000,
      attempts: 10000,
      failedAttempts: 10000,
      hintsUsed: 20,
      firstOpenedAt: 1000,
      lastOpenedAt: 2000,
      lastError: 'E'.repeat(300),
    });

    const clampedToAttempts = sanitizeItemProgress({
      itemId: 'ch1-lvl3',
      type: 'level',
      completed: false,
      stars: 0,
      updatedAt: 2000,
      attempts: 2,
      failedAttempts: 5,
      hintsUsed: -3,
      firstOpenedAt: 0,
      lastOpenedAt: -10,
      lastError: '   ',
    });

    expect(clampedToAttempts).toEqual({
      itemId: 'ch1-lvl3',
      type: 'level',
      completed: false,
      stars: 0,
      updatedAt: 2000,
      attempts: 2,
      failedAttempts: 2,
      hintsUsed: 0,
      lastError: null,
    });
    expect('firstOpenedAt' in clampedToAttempts!).toBe(false);
    expect('lastOpenedAt' in clampedToAttempts!).toBe(false);

    const inferredAttempts = sanitizeItemProgress({
      itemId: 'ch1-lvl4',
      type: 'level',
      completed: false,
      stars: 0,
      updatedAt: 2000,
      failedAttempts: 4,
    });
    expect(inferredAttempts).toMatchObject({
      attempts: 4,
      failedAttempts: 4,
    });

    const lesson = sanitizeItemProgress({
      itemId: 'ch1-l1',
      type: 'lesson',
      completed: true,
      stars: 0,
      updatedAt: 3000,
      attempts: 5,
      failedAttempts: 2,
      hintsUsed: 3,
      firstOpenedAt: 1200,
      lastOpenedAt: 3000,
      lastError: 'should be stripped',
    });

    expect(lesson).toEqual({
      itemId: 'ch1-l1',
      type: 'lesson',
      completed: true,
      stars: 0,
      updatedAt: 3000,
      firstOpenedAt: 1200,
      lastOpenedAt: 3000,
    });
    expect('attempts' in lesson!).toBe(false);
    expect('failedAttempts' in lesson!).toBe(false);
    expect('hintsUsed' in lesson!).toBe(false);
    expect('lastError' in lesson!).toBe(false);
  });

  it('mergeProgressMaps merges telemetry across local and remote while keeping legacy pairs clean', () => {
    const local: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        attempts: 4,
        failedAttempts: 4,
        hintsUsed: 1,
        firstOpenedAt: 900,
        lastOpenedAt: 1000,
        lastError: 'NameError: x is not defined',
      },
      'ch1-legacy': {
        itemId: 'ch1-legacy',
        type: 'level',
        completed: true,
        stars: 2,
        updatedAt: 500,
      },
      'ch1-l1': {
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: 1500,
        firstOpenedAt: 1100,
        lastOpenedAt: 1500,
      },
    };

    const remote: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'move()',
        updatedAt: 2000,
        attempts: 2,
        failedAttempts: 1,
        hintsUsed: 3,
        firstOpenedAt: 700,
        lastOpenedAt: 2000,
        lastError: null,
      },
      'ch1-legacy': {
        itemId: 'ch1-legacy',
        type: 'level',
        completed: true,
        stars: 3,
        updatedAt: 600,
      },
      'ch1-l1': {
        itemId: 'ch1-l1',
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: 1800,
        firstOpenedAt: 800,
        lastOpenedAt: 1800,
      },
    };

    const merged = mergeProgressMaps(local, remote);

    expect(merged['ch1-lvl1']).toEqual({
      itemId: 'ch1-lvl1',
      type: 'level',
      completed: true,
      stars: 3,
      bestCode: 'move()',
      updatedAt: 2000,
      attempts: 4,
      failedAttempts: 4,
      hintsUsed: 3,
      firstOpenedAt: 700,
      lastOpenedAt: 2000,
      lastError: null,
    });

    expect(merged['ch1-legacy']).toEqual({
      itemId: 'ch1-legacy',
      type: 'level',
      completed: true,
      stars: 3,
      updatedAt: 600,
    });
    expect('attempts' in merged['ch1-legacy']).toBe(false);
    expect('lastError' in merged['ch1-legacy']).toBe(false);

    expect(merged['ch1-l1']).toEqual({
      itemId: 'ch1-l1',
      type: 'lesson',
      completed: true,
      stars: 0,
      updatedAt: 1800,
      firstOpenedAt: 800,
      lastOpenedAt: 1800,
    });
    expect('attempts' in merged['ch1-l1']).toBe(false);
    expect('lastError' in merged['ch1-l1']).toBe(false);
  });

  it('mergeProgressMaps picks lastError from newer updatedAt and enforces failedAttempts <= attempts on dirty input', () => {
    const local: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 3000,
        attempts: 2,
        failedAttempts: 5,
        lastError: 'local error',
      },
      'ch1-lvl2': {
        itemId: 'ch1-lvl2',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        lastError: 'tie error A',
      },
    };

    const remote: UserProgressMap = {
      'ch1-lvl1': {
        itemId: 'ch1-lvl1',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 2000,
        attempts: 1,
        failedAttempts: 1,
        lastError: 'remote error',
      },
      'ch1-lvl2': {
        itemId: 'ch1-lvl2',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        lastError: 'tie error B',
      },
    };

    const merged = mergeProgressMaps(local, remote);

    expect(merged['ch1-lvl1'].lastError).toBe('local error');
    expect(merged['ch1-lvl1'].attempts).toBe(2);
    expect(merged['ch1-lvl1'].failedAttempts).toBe(2);
    expect(merged['ch1-lvl2'].lastError).toBe('tie error A');
  });

  it('mergeProgressMaps clamps dirty failedAttempts per side, suppresses stale lastError on newer completed legacy doc, and falls back on corrupt non-string lastError', () => {
    const local: UserProgressMap = {
      'ch1-dirty': {
        itemId: 'ch1-dirty',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        attempts: 2,
        failedAttempts: 5,
      },
      'ch1-legacy-win': {
        itemId: 'ch1-legacy-win',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        lastError: 'NameError',
      },
      'ch1-corrupt-err': {
        itemId: 'ch1-corrupt-err',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 2000,
        lastError: 123 as unknown as string,
      },
    };

    const remote: UserProgressMap = {
      'ch1-dirty': {
        itemId: 'ch1-dirty',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 2000,
        attempts: 10,
        failedAttempts: 1,
      },
      'ch1-legacy-win': {
        itemId: 'ch1-legacy-win',
        type: 'level',
        completed: true,
        stars: 2,
        updatedAt: 2000,
      },
      'ch1-corrupt-err': {
        itemId: 'ch1-corrupt-err',
        type: 'level',
        completed: false,
        stars: 0,
        updatedAt: 1000,
        lastError: 'SyntaxError',
      },
    };

    const merged = mergeProgressMaps(local, remote);

    expect(merged['ch1-dirty'].attempts).toBe(10);
    expect(merged['ch1-dirty'].failedAttempts).toBe(2);
    expect(merged['ch1-legacy-win'].lastError).toBeNull();
    expect(merged['ch1-corrupt-err'].lastError).toBe('SyntaxError');
  });
});
