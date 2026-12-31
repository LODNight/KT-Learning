import {
  MAX_MVP_LEVELS,
  MAX_MVP_STARS,
  type ItemProgress,
  type UserProgressMap,
} from '@/types/progress';

export const LOCAL_PROGRESS_STORAGE_KEY = 'kt-learning:progress:v1';

export function clampStars(value: unknown): 0 | 1 | 2 | 3 {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

export function sanitizeDisplayName(name: string | undefined | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) {
    return 'Học viên';
  }
  return trimmed.slice(0, 80);
}

export function sanitizePhotoURL(url: string | null | undefined): string | null {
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

function sanitizePositiveInt(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  const floored = Math.floor(value);
  return floored > 0 ? floored : undefined;
}

function sanitizeClampedInt(value: unknown, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  return Math.min(max, Math.max(0, Math.floor(value)));
}

function sanitizeLastError(value: unknown): string | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 300) : null;
}

function maxClampedInt(a: unknown, b: unknown, max: number): number | undefined {
  const ca = sanitizeClampedInt(a, max);
  const cb = sanitizeClampedInt(b, max);
  if (ca === undefined) return cb;
  if (cb === undefined) return ca;
  return Math.max(ca, cb);
}

function assignLevelTelemetry(
  item: ItemProgress,
  attempts: number | undefined,
  failedAttempts: number | undefined,
  hintsUsed: number | undefined,
  lastError: string | null | undefined
): void {
  if (failedAttempts !== undefined) {
    const boundedAttempts = attempts === undefined ? failedAttempts : attempts;
    item.attempts = boundedAttempts;
    item.failedAttempts = Math.min(failedAttempts, boundedAttempts);
  } else if (attempts !== undefined) {
    item.attempts = attempts;
  }
  if (hintsUsed !== undefined) {
    item.hintsUsed = hintsUsed;
  }
  if (lastError !== undefined) {
    item.lastError = lastError;
  }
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

  const firstOpenedAt = sanitizePositiveInt(record.firstOpenedAt);
  if (firstOpenedAt !== undefined) {
    item.firstOpenedAt = firstOpenedAt;
  }
  const lastOpenedAt = sanitizePositiveInt(record.lastOpenedAt);
  if (lastOpenedAt !== undefined) {
    item.lastOpenedAt = lastOpenedAt;
  }

  if (record.type === 'level') {
    assignLevelTelemetry(
      item,
      sanitizeClampedInt(record.attempts, 10000),
      sanitizeClampedInt(record.failedAttempts, 10000),
      sanitizeClampedInt(record.hintsUsed, 20),
      sanitizeLastError(record.lastError)
    );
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

function mergeProgressItems(rawA: ItemProgress, rawB: ItemProgress): ItemProgress {
  const a = sanitizeItemProgress(rawA) ?? rawA;
  const b = sanitizeItemProgress(rawB) ?? rawB;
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

  const aFirst = sanitizePositiveInt(a.firstOpenedAt);
  const bFirst = sanitizePositiveInt(b.firstOpenedAt);
  if (aFirst !== undefined && bFirst !== undefined) {
    merged.firstOpenedAt = Math.min(aFirst, bFirst);
  } else if (aFirst !== undefined || bFirst !== undefined) {
    merged.firstOpenedAt = aFirst ?? bFirst;
  }

  const aLast = sanitizePositiveInt(a.lastOpenedAt);
  const bLast = sanitizePositiveInt(b.lastOpenedAt);
  if (aLast !== undefined && bLast !== undefined) {
    merged.lastOpenedAt = Math.max(aLast, bLast);
  } else if (aLast !== undefined || bLast !== undefined) {
    merged.lastOpenedAt = aLast ?? bLast;
  }

  if (type === 'level') {
    const primary = b.updatedAt > a.updatedAt ? b : a;
    const secondary = primary === a ? b : a;
    const primaryErr = sanitizeLastError(primary.lastError);
    const secondaryErr = sanitizeLastError(secondary.lastError);
    const chosenError =
      primaryErr !== undefined
        ? primaryErr
        : secondaryErr !== undefined
          ? completed
            ? null
            : secondaryErr
          : undefined;
    assignLevelTelemetry(
      merged,
      maxClampedInt(a.attempts, b.attempts, 10000),
      maxClampedInt(a.failedAttempts, b.failedAttempts, 10000),
      maxClampedInt(a.hintsUsed, b.hintsUsed, 20),
      chosenError
    );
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
      merged[key] = sanitizeItemProgress(localItem) ?? { ...localItem };
    } else if (remoteItem) {
      merged[key] = sanitizeItemProgress(remoteItem) ?? { ...remoteItem };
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
