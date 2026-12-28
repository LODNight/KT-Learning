import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

export const LOCAL_THEME_STORAGE_KEY = 'kt-learning:theme';

export interface ThemeStoreState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  hydrateTheme: () => void;
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

function saveThemeToStorage(theme: ThemeMode): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(LOCAL_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export const useThemeStore = create<ThemeStoreState>((set, get) => ({
  theme: 'light',

  setTheme: (theme: ThemeMode) => {
    applyThemeToDocument(theme);
    saveThemeToStorage(theme);
    set({ theme });
  },

  toggleTheme: () => {
    const nextTheme: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
    get().setTheme(nextTheme);
  },

  hydrateTheme: () => {
    if (typeof window === 'undefined') {
      return;
    }

    let resolved: ThemeMode = 'light';
    try {
      const saved = window.localStorage.getItem(LOCAL_THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        resolved = saved;
      }
    } catch {
      resolved = 'light';
    }

    applyThemeToDocument(resolved);
    set({ theme: resolved });
  },
}));
