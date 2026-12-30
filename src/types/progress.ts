export const MAX_MVP_LEVELS = 39;
export const MAX_MVP_STARS = 117;

export interface ItemProgress {
  itemId: string;
  type: 'lesson' | 'level';
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestCode?: string;
  updatedAt: number;
}

export type UserProgressMap = Record<string, ItemProgress>;

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string | null;
  email?: string | null;
  theme?: 'light' | 'dark';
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
