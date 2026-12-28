import { create } from 'zustand';
import { isFirebaseConfigured } from '@/lib/firebase/config';
import {
  fetchRemoteProgress,
  loadLocalProgress,
  mergeProgressMaps,
  sanitizeProgressMap,
  saveLocalProgress,
  syncProgressToCloud,
} from '@/lib/firebase/progressSync';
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

async function syncProgressIfSignedIn(
  user: UserProfile | null,
  progress: UserProgressMap,
  setSyncing: (isSyncing: boolean) => void
): Promise<void> {
  if (!user || !isFirebaseConfigured) {
    return;
  }

  setSyncing(true);
  try {
    await syncProgressToCloud(
      user.uid,
      { displayName: user.displayName, photoURL: user.photoURL ?? null },
      progress
    );
  } catch {
    // Local progress is already persisted; ignore transient network failures
  } finally {
    setSyncing(false);
  }
}

export const useProgressStore = create<ProgressStoreState>((set, get) => ({
  progress: {},
  user: null,
  isAuthLoading: isFirebaseConfigured,
  isSyncing: false,

  hydrateFromLocal: () => {
    const local = loadLocalProgress();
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

    saveLocalProgress(nextProgress);
    set({ progress: nextProgress });

    void syncProgressIfSignedIn(get().user, nextProgress, (isSyncing) =>
      set({ isSyncing })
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

    saveLocalProgress(nextProgress);
    set({ progress: nextProgress });

    void syncProgressIfSignedIn(get().user, nextProgress, (isSyncing) =>
      set({ isSyncing })
    );
  },

  syncOnLogin: async (user: UserProfile) => {
    set({ user, isAuthLoading: false, isSyncing: true });
    try {
      const local = mergeProgressMaps(loadLocalProgress(), get().progress);
      const remote = await fetchRemoteProgress(user.uid);
      const merged = mergeProgressMaps(local, remote);

      saveLocalProgress(merged);
      set({ progress: merged, user, isAuthLoading: false });

      await syncProgressToCloud(
        user.uid,
        { displayName: user.displayName, photoURL: user.photoURL ?? null },
        merged
      );
    } catch {
      const fallbackLocal = mergeProgressMaps(loadLocalProgress(), get().progress);
      set({ progress: fallbackLocal, user, isAuthLoading: false });
    } finally {
      set({ isSyncing: false });
    }
  },

  clearUser: () => {
    set({ user: null, isAuthLoading: false, isSyncing: false });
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
    saveLocalProgress(merged);
    set({ progress: merged });

    void syncProgressIfSignedIn(get().user, merged, (isSyncing) =>
      set({ isSyncing })
    );

    return { ok: true, importedCount };
  },
}));
