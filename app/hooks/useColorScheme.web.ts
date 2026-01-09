import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import { useThemeStore } from '@/app/store/themeStore';

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  const [hasHydrated, setHasHydrated] = useState(false);
  const { theme, isLoaded, loadTheme, updateSystemTheme, getEffectiveTheme } = useThemeStore();
  const colorScheme = useRNColorScheme();

  useEffect(() => {
    setHasHydrated(true);
    loadTheme();
  }, [loadTheme]);

  // Listen for system theme changes on web
  useEffect(() => {
    if (!hasHydrated) return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      const newSystemTheme = e.matches ? 'dark' : 'light';
      updateSystemTheme(newSystemTheme);
    };

    // Set initial value
    const initialSystemTheme = mediaQuery.matches ? 'dark' : 'light';
    updateSystemTheme(initialSystemTheme);
    
    // Listen for changes
    mediaQuery.addEventListener('change', handleChange);

    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [hasHydrated, updateSystemTheme]);

  if (!hasHydrated || !isLoaded) {
    return colorScheme || 'light';
  }

  // Return the effective theme based on current settings
  return getEffectiveTheme();
} 