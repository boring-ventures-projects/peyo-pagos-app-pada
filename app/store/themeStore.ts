import { create } from 'zustand';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';

export type ThemeMode = 'light' | 'dark' | 'auto';

type ThemeState = {
  theme: ThemeMode;
  isLoaded: boolean;
  systemTheme: 'light' | 'dark';
  setTheme: (theme: ThemeMode) => Promise<void>;
  loadTheme: () => Promise<void>;
  updateSystemTheme: (systemTheme: 'light' | 'dark') => void;
  getEffectiveTheme: () => 'light' | 'dark';
};

const THEME_STORAGE_KEY = 'app.theme';

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: 'auto',
  isLoaded: false,
  systemTheme: 'light',
  
  setTheme: async (theme: ThemeMode) => {
    try {
      await queuedAsyncStorage.setItem(THEME_STORAGE_KEY, theme);
      set({ theme, isLoaded: true });
    } catch (error) {
      console.error('Error saving theme:', error);
    }
  },
  
  loadTheme: async () => {
    try {
      const savedTheme = await queuedAsyncStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme) {
        set({ theme: savedTheme as ThemeMode, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch (error) {
      console.error('Error loading theme:', error);
      set({ isLoaded: true });
    }
  },

  updateSystemTheme: (systemTheme: 'light' | 'dark') => {
    // Only update if the system theme actually changed
    const currentSystemTheme = get().systemTheme;
    if (currentSystemTheme !== systemTheme) {
      set({ systemTheme });
    }
  },

  getEffectiveTheme: () => {
    const { theme, systemTheme } = get();
    return theme === 'auto' ? systemTheme : theme;
  },
}));

export default useThemeStore; 