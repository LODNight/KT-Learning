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

const pendingSyncIds = new Set<string>();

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
      pendingSyncIds.add(id);
    }
  }
  const idsToSync = changedItemIds ? Array.from(pendingSyncIds) : undefined;

  setSyncing(true);
  try {
    const { syncProgressToCloud } = await import('@/lib/firebase/progressSync');
    await syncProgressToCloud(
      user.uid,
      { displayName: user.displayName, photoURL: user.photoURL ?? null },
      progress,
      idsToSync
    );
    if (idsToSync) {
      for (const id of idsToSync) {
        pendingSyncIds.delete(id);
      }
    } else {
      pendingSyncIds.clear();
    }
  } catch {
    // Keep failed IDs in pendingSyncIds so the next online sync retries them automatically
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

    const nextProgress: UserProgressMap = {
      ...current,
      [lessonId]: updatedItem,
    };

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

    const nextProgress: UserProgressMap = {
      ...current,
      [levelId]: updatedItem,
    };

    persistActiveProgress(get().user, nextProgress);
    set({ progress: nextProgress });

    void syncProgressIfSignedIn(
      get().user,
      nextProgress,
      (isSyncing) => set({ isSyncing }),
      [levelId]
    );
  },

  syncOnLogin: async (user: UserProfile) => {
    const prevUser = get().user;
    if (prevUser && prevUser.uid !== user.uid) {
      clearUserLocalProgress(prevUser.uid);
      pendingSyncIds.clear();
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

        await syncProgressToCloud(
          user.uid,
          { displayName: user.displayName, photoURL: user.photoURL ?? null },
          merged
        );
        pendingSyncIds.clear();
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
    pendingSyncIds.clear();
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
