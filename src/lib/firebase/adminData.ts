import { collection, collectionGroup, getDocs } from 'firebase/firestore';
import type { AdminProgressRecord, AdminUserRecord } from '@/lib/adminAnalytics';
import {
  sanitizeDisplayName,
  sanitizeItemProgress,
  sanitizePhotoURL,
} from '@/lib/progressUtils';
import { getFirebaseDb } from './config';

export interface AdminDataset {
  users: AdminUserRecord[];
  progress: AdminProgressRecord[];
  fetchedAt: number;
}

function toOptionalMillis(val: unknown): number | undefined {
  if (val === null || val === undefined) {
    return undefined;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(0, Math.floor(val));
  }
  if (
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    const ms = (val as { toMillis: () => number }).toMillis();
    return typeof ms === 'number' && Number.isFinite(ms)
      ? Math.max(0, Math.floor(ms))
      : undefined;
  }
  return undefined;
}

function toMillis(val: unknown): number {
  return toOptionalMillis(val) ?? 0;
}

// shortcut: loads all users and progress docs on client, upgrade to server pagination/aggregation if users > 500
export async function fetchAdminDataset(): Promise<AdminDataset> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase chưa được cấu hình hoặc Firestore chưa sẵn sàng.');
  }

  const [usersSnap, progressSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collectionGroup(db, 'progress')),
  ]);

  const users: AdminUserRecord[] = usersSnap.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      uid: docSnap.id,
      displayName: sanitizeDisplayName(
        typeof data.displayName === 'string' ? data.displayName : undefined
      ),
      email:
        typeof data.email === 'string' && data.email.trim().length > 0
          ? data.email.trim()
          : null,
      photoURL: sanitizePhotoURL(
        typeof data.photoURL === 'string' ? data.photoURL : null
      ),
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
    };
  });

  const progress: AdminProgressRecord[] = [];
  for (const docSnap of progressSnap.docs) {
    const uid = docSnap.ref.parent.parent?.id;
    if (!uid) {
      continue;
    }
    const data = docSnap.data();
    const sanitized = sanitizeItemProgress({
      ...data,
      itemId: docSnap.id,
      firstOpenedAt: toOptionalMillis(data.firstOpenedAt),
      lastOpenedAt: toOptionalMillis(data.lastOpenedAt),
      updatedAt: toMillis(data.updatedAt),
    });
    if (sanitized) {
      progress.push({ ...sanitized, uid });
    }
  }

  return {
    users,
    progress,
    fetchedAt: Date.now(),
  };
}
