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
  computeTotals,
  sanitizeDisplayName,
  sanitizePhotoURL,
  sanitizeProgressMap,
} from '@/lib/progressUtils';
import type {
  ItemProgress,
  LeaderboardEntry,
  UserProfile,
  UserProgressMap,
} from '@/types/progress';

export {
  LOCAL_PROGRESS_STORAGE_KEY,
  clearLocalProgress,
  clearUserLocalProgress,
  computeTotals,
  getUserProgressStorageKey,
  loadLocalProgress,
  loadUserLocalProgress,
  mergeProgressMaps,
  sanitizeItemProgress,
  sanitizeProgressMap,
  saveLocalProgress,
  saveUserLocalProgress,
} from '@/lib/progressUtils';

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

function sanitizeEmail(email: string | null | undefined): string | null {
  if (typeof email !== 'string') {
    return null;
  }
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254 || !trimmed.includes('@')) {
    return null;
  }
  return trimmed;
}

export async function syncProgressToCloud(
  uid: string,
  profile: Pick<UserProfile, 'displayName' | 'photoURL' | 'email'>,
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
    const userPayload: Record<string, unknown> = {
      displayName,
      photoURL,
      updatedAt: now,
    };
    if (profile.email !== undefined) {
      userPayload.email = sanitizeEmail(profile.email);
    }
    writes.push(
      userSnap.exists()
        ? updateDoc(userRef, userPayload)
        : setDoc(userRef, {
            ...userPayload,
            createdAt: now,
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
    if (item.firstOpenedAt !== undefined) {
      payload.firstOpenedAt = item.firstOpenedAt;
    }
    if (item.lastOpenedAt !== undefined) {
      payload.lastOpenedAt = item.lastOpenedAt;
    }
    if (item.type === 'level') {
      if (item.attempts !== undefined) payload.attempts = item.attempts;
      if (item.failedAttempts !== undefined) payload.failedAttempts = item.failedAttempts;
      if (item.hintsUsed !== undefined) payload.hintsUsed = item.hintsUsed;
      if (item.lastError !== undefined) payload.lastError = item.lastError;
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
    if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
    if (b.completedLevels !== a.completedLevels) return b.completedLevels - a.completedLevels;
    return a.updatedAt - b.updatedAt;
  });
}
