import { create } from 'zustand';
import { isFirebaseConfigured } from '@/lib/firebase/env';
import {
  clearLocalProgress,
  clearUserLocalProgress,
  loadLocalProgress,
  loadUserLocalProgress,
  mergeProgressMaps,
  sanitizeProgressMap,
  saveLocalProgress,
  saveUserLocalProgress,
} from '@/lib/progressUtils';
import type { ItemProgress, UserProfile, UserProgressMap } from '@/types/progress';

export interface ImportProgressResult {
  ok: boolean;
  importedCount: number;
  error?: string;
}

export interface ProgressStoreState {
  progress: UserProgressMap;
  user: UserProfile | null;
  isAuthLoading: boolean;
  isSyncing: boolean;
  hydrateFromLocal: () => void;
  markLessonCompleted: (lessonId: string) => void;
  recordLevelResult: (levelId: string, stars: 0 | 1 | 2 | 3, code: string) => void;
  markItemOpened: (itemId: string, type: 'lesson' | 'level') => void;
  recordLevelAttempt: (levelId: string, passed: boolean, errorMessage: string | null) => void;
  recordHintUsed: (levelId: string, revealedCount: number) => void;
  flushPendingSync: () => Promise<void>;
  syncOnLogin: (user: UserProfile) => Promise<void>;
  clearUser: () => void;
  exportProgressJson: () => string;
  importProgressJson: (raw: string) => ImportProgressResult;
}

function clampStars(stars: number): 0 | 1 | 2 | 3 {
  const rounded = Math.round(stars);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

let pendingSyncRev = 0;
const pendingSyncVersions = new Map<string, number>();

function markPendingSync(itemId: string): void {
  pendingSyncRev += 1;
  pendingSyncVersions.set(itemId, pendingSyncRev);
}

function clearSyncedVersions(sentVersions: Map<string, number>): void {
  for (const [id, sentVersion] of sentVersions) {
    if (pendingSyncVersions.get(id) === sentVersion) {
      pendingSyncVersions.delete(id);
    }
  }
}

async function syncProgressIfSignedIn(
  user: UserProfile | null,
  progress: UserProgressMap,
  setSyncing: (isSyncing: boolean) => void,
  changedItemIds?: string[]
): Promise<void> {
  if (!user || !isFirebaseConfigured) {
    return;
  }

  if (changedItemIds) {
    for (const id of changedItemIds) {
      if (!pendingSyncVersions.has(id)) {
        markPendingSync(id);
      }
    }
  }
  const idsToSync = changedItemIds ? Array.from(pendingSyncVersions.keys()) : undefined;
  const sentVersions = new Map<string, number>(
    idsToSync
      ? idsToSync.map((id) => [id, pendingSyncVersions.get(id)!])
      : pendingSyncVersions
  );

  setSyncing(true);
  try {
    const { syncProgressToCloud } = await import('@/lib/firebase/progressSync');
    await syncProgressToCloud(
      user.uid,
      {
        displayName: user.displayName,
        photoURL: user.photoURL ?? null,
        email: user.email ?? null,
      },
      progress,
      idsToSync
    );
    clearSyncedVersions(sentVersions);
  } catch {
    // Keep failed IDs in pendingSyncVersions so the next online sync retries them automatically
  } finally {
    setSyncing(false);
  }
}

let syncSeq = 0;
let activeSync: { uid: string; seq: number; promise: Promise<void> } | null = null;

function persistActiveProgress(user: UserProfile | null, progress: UserProgressMap): void {
  if (user) {
    saveUserLocalProgress(user.uid, progress);
  } else {
    saveLocalProgress(progress);
  }
}

function copyDefinedTelemetry(
  target: ItemProgress,
  source: ItemProgress | undefined,
  includeLevelCounters: boolean
): void {
  if (!source) return;
  if (source.firstOpenedAt !== undefined) target.firstOpenedAt = source.firstOpenedAt;
  if (source.lastOpenedAt !== undefined) target.lastOpenedAt = source.lastOpenedAt;
  if (!includeLevelCounters) return;
  if (source.attempts !== undefined) target.attempts = source.attempts;
  if (source.failedAttempts !== undefined) target.failedAttempts = source.failedAttempts;
  if (source.hintsUsed !== undefined) target.hintsUsed = source.hintsUsed;
  if (source.lastError !== undefined) target.lastError = source.lastError;
}

export const useProgressStore = create<ProgressStoreState>((set, get) => ({
  progress: {},
  user: null,
  isAuthLoading: isFirebaseConfigured,
  isSyncing: false,

  hydrateFromLocal: () => {
    const user = get().user;
    const local = user
      ? mergeProgressMaps(loadLocalProgress(), loadUserLocalProgress(user.uid))
      : loadLocalProgress();
    const merged = mergeProgressMaps(local, get().progress);
    set({ progress: merged });
  },

  markLessonCompleted: (lessonId: string) => {
    const now = Date.now();
    const current = get().progress;
    const existing = current[lessonId];

    const updatedItem: ItemProgress = {
      itemId: lessonId,
      type: 'lesson',
      completed: true,
      stars: existing?.stars ?? 0,
      updatedAt: now,
    };

    if (existing?.bestCode !== undefined) {
      updatedItem.bestCode = existing.bestCode;
    }
    copyDefinedTelemetry(updatedItem, existing, false);

    const nextProgress: UserProgressMap = {
      ...current,
      [lessonId]: updatedItem,
    };

    markPendingSync(lessonId);
    persistActiveProgress(get().user, nextProgress);
    set({ progress: nextProgress });

    void syncProgressIfSignedIn(
      get().user,
      nextProgress,
      (isSyncing) => set({ isSyncing }),
      [lessonId]
    );
  },

  recordLevelResult: (levelId: string, stars: 0 | 1 | 2 | 3, code: string) => {
    const now = Date.now();
    const current = get().progress;
    const existing = current[levelId];
    const earnedStars = clampStars(stars);
    const existingStars = existing?.stars ?? 0;
    const bestStars = Math.max(existingStars, earnedStars) as 0 | 1 | 2 | 3;

    let bestCode = existing?.bestCode;
    if (!existing || earnedStars >= existingStars) {
      bestCode = code;
    }

    const updatedItem: ItemProgress = {
      itemId: levelId,
      type: 'level',
      completed: Boolean(existing?.completed) || earnedStars > 0,
      stars: bestStars,
      updatedAt: now,
    };

    if (bestCode !== undefined) {
      updatedItem.bestCode = bestCode;
    }
    copyDefinedTelemetry(updatedItem, existing, true);
    if (earnedStars > 0) {
      updatedItem.lastError = null;
    }

    const nextProgress: UserProgressMap = {
      ...current,
      [levelId]: updatedItem,
    };

    markPendingSync(levelId);
    persistActiveProgress(get().user, nextProgress);
    set({ progress: nextProgress });

    void syncProgressIfSignedIn(
      get().user,
      nextProgress,
      (isSyncing) => set({ isSyncing }),
      [levelId]
    );
  },

  markItemOpened: (itemId: string, type: 'lesson' | 'level') => {
    const now = Date.now();
    const current = get().progress;
    const existing = current[itemId];
    const resolvedType = existing?.type ?? type;

    const updatedItem: ItemProgress = {
      itemId,
      type: resolvedType,
      completed: existing?.completed ?? false,
      stars: existing?.stars ?? 0,
      updatedAt: existing?.updatedAt ?? now,
    };

    if (existing?.bestCode !== undefined) {
      updatedItem.bestCode = existing.bestCode;
    }
    copyDefinedTelemetry(updatedItem, existing, resolvedType === 'level');
    updatedItem.firstOpenedAt =
      existing?.firstOpenedAt && existing.firstOpenedAt > 0
        ? existing.firstOpenedAt
        : now;
    updatedItem.lastOpenedAt = now;

    const nextProgress: UserProgressMap = {
      ...current,
      [itemId]: updatedItem,
    };

    markPendingSync(itemId);
    persistActiveProgress(get().user, nextProgress);
    set({ progress: nextProgress });
  },

  recordLevelAttempt: (levelId: string, passed: boolean, errorMessage: string | null) => {
    const now = Date.now();
    const current = get().progress;
    const existing = current[levelId];
    const attempts = Math.min(10000, (existing?.attempts ?? 0) + 1);
    const prevFailed = existing?.failedAttempts ?? 0;
    const failedAttempts = passed
      ? Math.min(attempts, prevFailed)
      : Math.min(attempts, prevFailed + 1);
    const trimmedError = errorMessage?.trim();
    const lastError = passed
      ? null
      : trimmedError
        ? trimmedError.slice(0, 300)
        : null;

    const updatedItem: ItemProgress = {
      itemId: levelId,
      type: 'level',
      completed: existing?.completed ?? false,
      stars: existing?.stars ?? 0,
      updatedAt: now,
      attempts,
      failedAttempts,
      lastError,
    };

    if (existing?.bestCode !== undefined) {
      updatedItem.bestCode = existing.bestCode;
    }
    if (existing?.hintsUsed !== undefined) {
      updatedItem.hintsUsed = existing.hintsUsed;
    }
    if (existing?.firstOpenedAt !== undefined) {
      updatedItem.firstOpenedAt = existing.firstOpenedAt;
    }
    if (existing?.lastOpenedAt !== undefined) {
      updatedItem.lastOpenedAt = existing.lastOpenedAt;
    }

    const nextProgress: UserProgressMap = {
      ...current,
      [levelId]: updatedItem,
    };

    markPendingSync(levelId);
    persistActiveProgress(get().user, nextProgress);
    set({ progress: nextProgress });
  },

  recordHintUsed: (levelId: string, revealedCount: number) => {
    const now = Date.now();
    const current = get().progress;
    const existing = current[levelId];
    const safeCount = Math.max(0, Math.floor(revealedCount));
    const hintsUsed = Math.min(20, Math.max(existing?.hintsUsed ?? 0, safeCount));

    const updatedItem: ItemProgress = {
      itemId: levelId,
      type: 'level',
      completed: existing?.completed ?? false,
      stars: existing?.stars ?? 0,
      updatedAt: now,
      hintsUsed,
    };

    if (existing?.bestCode !== undefined) {
      updatedItem.bestCode = existing.bestCode;
    }
    copyDefinedTelemetry(updatedItem, existing, true);
    updatedItem.hintsUsed = hintsUsed;

    const nextProgress: UserProgressMap = {
      ...current,
      [levelId]: updatedItem,
    };

    markPendingSync(levelId);
    persistActiveProgress(get().user, nextProgress);
    set({ progress: nextProgress });
  },

  flushPendingSync: async () => {
    const user = get().user;
    if (pendingSyncVersions.size === 0 || !user || !isFirebaseConfigured) {
      return;
    }
    await syncProgressIfSignedIn(
      user,
      get().progress,
      (isSyncing) => set({ isSyncing }),
      Array.from(pendingSyncVersions.keys())
    );
  },

  syncOnLogin: async (user: UserProfile) => {
    const prevUser = get().user;
    if (prevUser && prevUser.uid !== user.uid) {
      clearUserLocalProgress(prevUser.uid);
      pendingSyncVersions.clear();
    }

    if (activeSync && activeSync.uid === user.uid) {
      return activeSync.promise;
    }

    const seq = ++syncSeq;
    const baseInMemory = !prevUser || prevUser.uid === user.uid ? get().progress : {};
    const localSnapshot = mergeProgressMaps(
      mergeProgressMaps(loadLocalProgress(), loadUserLocalProgress(user.uid)),
      baseInMemory
    );

    set({ user, isAuthLoading: false, isSyncing: true });

    const promise = (async () => {
      try {
        const { fetchRemoteProgress, syncProgressToCloud } = await import(
          '@/lib/firebase/progressSync'
        );
        const remote = await fetchRemoteProgress(user.uid);
        if (seq !== syncSeq || get().user?.uid !== user.uid) {
          return;
        }
        const merged = mergeProgressMaps(
          mergeProgressMaps(localSnapshot, get().progress),
          remote
        );

        saveUserLocalProgress(user.uid, merged);
        clearLocalProgress();
        set({ progress: merged, user, isAuthLoading: false });

        const sentVersions = new Map(pendingSyncVersions);
        await syncProgressToCloud(
          user.uid,
          {
            displayName: user.displayName,
            photoURL: user.photoURL ?? null,
            email: user.email ?? null,
          },
          merged
        );
        if (seq === syncSeq && get().user?.uid === user.uid) {
          clearSyncedVersions(sentVersions);
        }
      } catch {
        if (seq !== syncSeq || get().user?.uid !== user.uid) {
          return;
        }
        const fallbackLocal = mergeProgressMaps(localSnapshot, get().progress);
        saveUserLocalProgress(user.uid, fallbackLocal);
        clearLocalProgress();
        set({ progress: fallbackLocal, user, isAuthLoading: false });
      } finally {
        if (activeSync && activeSync.seq === seq) {
          activeSync = null;
        }
        if (seq === syncSeq) {
          set({ isSyncing: false });
        }
      }
    })();

    activeSync = { uid: user.uid, seq, promise };
    return promise;
  },

  clearUser: () => {
    const prevUser = get().user;
    pendingSyncVersions.clear();
    if (!prevUser) {
      set({ isAuthLoading: false, isSyncing: false });
      return;
    }
    syncSeq += 1;
    activeSync = null;
    clearUserLocalProgress(prevUser.uid);
    clearLocalProgress();
    set({ progress: {}, user: null, isAuthLoading: false, isSyncing: false });
  },

  exportProgressJson: () => {
    return JSON.stringify(get().progress, null, 2);
  },

  importProgressJson: (raw: string): ImportProgressResult => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        ok: false,
        importedCount: 0,
        error: 'Dữ liệu JSON không hợp lệ.',
      };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        importedCount: 0,
        error: 'Cấu trúc tệp tiến độ không hợp lệ.',
      };
    }

    const container = parsed as Record<string, unknown>;
    const candidateMap =
      container.progress &&
      typeof container.progress === 'object' &&
      !Array.isArray(container.progress)
        ? container.progress
        : parsed;

    const imported = sanitizeProgressMap(candidateMap);
    const importedCount = Object.keys(imported).length;
    if (importedCount === 0 && Object.keys(candidateMap as Record<string, unknown>).length > 0) {
      return {
        ok: false,
        importedCount: 0,
        error: 'Không tìm thấy mục tiến độ hợp lệ nào trong tệp.',
      };
    }

    const merged = mergeProgressMaps(get().progress, imported);
    persistActiveProgress(get().user, merged);
    set({ progress: merged });

    void syncProgressIfSignedIn(get().user, merged, (isSyncing) =>
      set({ isSyncing })
    );

    return { ok: true, importedCount };
  },
}));
