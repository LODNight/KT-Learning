import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getFirebaseDb } from './config';
import {
  MAX_MVP_LEVELS,
  MAX_MVP_STARS,
  type ItemProgress,
  type LeaderboardEntry,
  type UserProfile,
  type UserProgressMap,
} from '@/types/progress';

export const LOCAL_PROGRESS_STORAGE_KEY = 'kt-learning:progress:v1';

function clampStars(value: unknown): 0 | 1 | 2 | 3 {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

function sanitizeDisplayName(name: string | undefined | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) {
    return 'Học viên';
  }
  return trimmed.slice(0, 80);
}

function sanitizePhotoURL(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') {
    return null;
  }
  const trimmed = url.trim();
  if (
    trimmed.length > 0 &&
    trimmed.length <= 500 &&
    (trimmed.startsWith('https://') || trimmed.startsWith('http://'))
  ) {
    return trimmed;
  }
  return null;
}

export function sanitizeItemProgress(raw: unknown): ItemProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  if (typeof record.itemId !== 'string' || record.itemId.trim().length === 0) {
    return null;
  }
  if (record.type !== 'lesson' && record.type !== 'level') {
    return null;
  }

  const completed = Boolean(record.completed);
  const stars: 0 | 1 | 2 | 3 =
    record.type === 'lesson' || !completed ? 0 : clampStars(record.stars);

  const item: ItemProgress = {
    itemId: record.itemId.slice(0, 64),
    type: record.type,
    completed,
    stars,
    updatedAt:
      typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
        ? Math.max(0, Math.floor(record.updatedAt))
        : 0,
  };

  if (typeof record.bestCode === 'string') {
    item.bestCode = record.bestCode.slice(0, 10000);
  }

  return item;
}

export function sanitizeProgressMap(raw: unknown): UserProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const result: UserProgressMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const candidate =
      value && typeof value === 'object' && !Array.isArray(value)
        ? { itemId: key, ...(value as Record<string, unknown>) }
        : value;
    const sanitized = sanitizeItemProgress(candidate);
    if (sanitized) {
      result[sanitized.itemId] = sanitized;
    }
  }
  return result;
}

function mergeProgressItems(a: ItemProgress, b: ItemProgress): ItemProgress {
  const completed = Boolean(a.completed || b.completed);
  const type = a.type ?? b.type;
  const rawStars = Math.max(a.stars, b.stars) as 0 | 1 | 2 | 3;
  const stars: 0 | 1 | 2 | 3 = type === 'lesson' || !completed ? 0 : rawStars;
  const updatedAt = Math.max(a.updatedAt, b.updatedAt);

  let bestCode: string | undefined;
  if (a.stars > b.stars) {
    bestCode = a.bestCode ?? b.bestCode;
  } else if (b.stars > a.stars) {
    bestCode = b.bestCode ?? a.bestCode;
  } else if (b.updatedAt > a.updatedAt) {
    bestCode = b.bestCode ?? a.bestCode;
  } else {
    bestCode = a.bestCode ?? b.bestCode;
  }

  const merged: ItemProgress = {
    itemId: a.itemId,
    type,
    completed,
    stars,
    updatedAt,
  };

  if (bestCode !== undefined) {
    merged.bestCode = bestCode;
  }

  return merged;
}

export function mergeProgressMaps(
  local: UserProgressMap,
  remote: UserProgressMap
): UserProgressMap {
  const merged: UserProgressMap = {};
  const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);

  for (const key of keys) {
    const localItem = local[key];
    const remoteItem = remote[key];

    if (localItem && remoteItem) {
      merged[key] = mergeProgressItems(localItem, remoteItem);
    } else if (localItem) {
      merged[key] = { ...localItem };
    } else if (remoteItem) {
      merged[key] = { ...remoteItem };
    }
  }

  return merged;
}

export function computeTotals(progress: UserProgressMap): {
  totalStars: number;
  completedLevels: number;
  completedLessons: number;
} {
  let rawStars = 0;
  let rawCompletedLevels = 0;
  let completedLessons = 0;

  for (const item of Object.values(progress)) {
    if (item.type === 'level') {
      if (item.completed) {
        rawCompletedLevels += 1;
        rawStars += clampStars(item.stars);
      }
    } else if (item.type === 'lesson' && item.completed) {
      completedLessons += 1;
    }
  }

  const completedLevels = Math.min(MAX_MVP_LEVELS, rawCompletedLevels);
  const totalStars = Math.min(MAX_MVP_STARS, completedLevels * 3, rawStars);

  return {
    totalStars,
    completedLevels,
    completedLessons,
  };
}

export function getUserProgressStorageKey(uid: string): string {
  return `${LOCAL_PROGRESS_STORAGE_KEY}:user:${uid}`;
}

function readProgressKey(key: string): UserProgressMap {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeProgressMap(parsed);
  } catch {
    return {};
  }
}

function writeProgressKey(key: string, progress: UserProgressMap): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const sanitized = sanitizeProgressMap(progress);
    window.localStorage.setItem(key, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-browsing errors cleanly
  }
}

function removeProgressKey(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors cleanly
  }
}

export function loadLocalProgress(): UserProgressMap {
  return readProgressKey(LOCAL_PROGRESS_STORAGE_KEY);
}

export function saveLocalProgress(progress: UserProgressMap): void {
  writeProgressKey(LOCAL_PROGRESS_STORAGE_KEY, progress);
}

export function clearLocalProgress(): void {
  removeProgressKey(LOCAL_PROGRESS_STORAGE_KEY);
}

export function loadUserLocalProgress(uid: string): UserProgressMap {
  if (!uid) {
    return {};
  }
  return readProgressKey(getUserProgressStorageKey(uid));
}

export function saveUserLocalProgress(uid: string, progress: UserProgressMap): void {
  if (!uid) {
    return;
  }
  writeProgressKey(getUserProgressStorageKey(uid), progress);
}

export function clearUserLocalProgress(uid: string): void {
  if (!uid) {
    return;
  }
  removeProgressKey(getUserProgressStorageKey(uid));
}

export async function fetchRemoteProgress(uid: string): Promise<UserProgressMap> {
  const db = getFirebaseDb();
  if (!db || !uid) {
    return {};
  }

  const progressCol = collection(db, 'users', uid, 'progress');
  const snap = await getDocs(progressCol);
  const remoteMap: Record<string, unknown> = {};

  snap.docs.forEach((docSnap) => {
    remoteMap[docSnap.id] = { itemId: docSnap.id, ...docSnap.data() };
  });

  return sanitizeProgressMap(remoteMap);
}

export async function syncProgressToCloud(
  uid: string,
  profile: Pick<UserProfile, 'displayName' | 'photoURL'>,
  progress: UserProgressMap,
  changedItemIds?: string[]
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || !uid) {
    return;
  }

  const cleanProgress = sanitizeProgressMap(progress);
  const { totalStars, completedLevels } = computeTotals(cleanProgress);
  const now = Math.max(1, Date.now());
  const displayName = sanitizeDisplayName(profile.displayName);
  const photoURL = sanitizePhotoURL(profile.photoURL);

  const writes: Promise<unknown>[] = [];

  // Only sync user profile doc on full sync (login/import); single-item updates skip redundant read+write
  if (!changedItemIds) {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    writes.push(
      userSnap.exists()
        ? updateDoc(userRef, {
            displayName,
            photoURL,
            updatedAt: now,
          })
        : setDoc(userRef, {
            displayName,
            photoURL,
            createdAt: now,
            updatedAt: now,
          })
    );
  }

  const itemsToWrite = changedItemIds
    ? changedItemIds
        .map((id) => cleanProgress[id])
        .filter((item): item is ItemProgress => Boolean(item))
    : Object.values(cleanProgress);

  const progressWrites = itemsToWrite.map((item) => {
    const itemRef = doc(db, 'users', uid, 'progress', item.itemId);
    const payload: ItemProgress = {
      itemId: item.itemId,
      type: item.type,
      completed: item.completed,
      stars: item.stars,
      updatedAt: item.updatedAt > 0 ? Math.floor(item.updatedAt) : now,
    };
    if (item.bestCode !== undefined) {
      payload.bestCode = item.bestCode.slice(0, 10000);
    }
    return setDoc(itemRef, payload);
  });

  const leaderboardRef = doc(db, 'leaderboard', uid);
  // Public leaderboard document must never contain email or PII
  const leaderboardWrite = setDoc(leaderboardRef, {
    displayName,
    photoURL,
    totalStars,
    completedLevels,
    updatedAt: now,
  });

  await Promise.all([...writes, leaderboardWrite, ...progressWrites]);
}

export async function fetchLeaderboard(limitCount = 50): Promise<LeaderboardEntry[]> {
  const db = getFirebaseDb();
  if (!db) {
    return [];
  }

  const safeLimit = Math.max(1, Math.min(100, Math.floor(limitCount)));
  const q = query(
    collection(db, 'leaderboard'),
    orderBy('totalStars', 'desc'),
    limit(safeLimit)
  );
  const snap = await getDocs(q);

  const entries: LeaderboardEntry[] = snap.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      uid: docSnap.id,
      displayName: typeof data.displayName === 'string' ? data.displayName : 'Học viên',
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
      totalStars: typeof data.totalStars === 'number' ? data.totalStars : 0,
      completedLevels: typeof data.completedLevels === 'number' ? data.completedLevels : 0,
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
    };
  });

  return entries.sort((a, b) => {
    if (b.totalStars !== a.totalStars) {
      return b.totalStars - a.totalStars;
    }
    if (b.completedLevels !== a.completedLevels) {
      return b.completedLevels - a.completedLevels;
    }
    return a.updatedAt - b.updatedAt;
  });
}
