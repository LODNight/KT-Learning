export const MAX_MVP_LEVELS = 40;
export const MAX_MVP_STARS = 120;

export interface ItemProgress {
  itemId: string;
  type: 'lesson' | 'level';
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestCode?: string;
  updatedAt: number;
  attempts?: number;
  failedAttempts?: number;
  hintsUsed?: number;
  firstOpenedAt?: number;
  lastOpenedAt?: number;
  lastError?: string | null;
}

export type UserProgressMap = Record<string, ItemProgress>;

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string | null;
  email?: string | null;
  theme?: 'light' | 'dark';
  isAdmin?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL?: string | null;
  totalStars: number;
  completedLevels: number;
  updatedAt: number;
}
