import { useThemeStore } from '@/app/store/themeStore';
import { useEffect } from 'react';
import { useColorScheme as useNativeColorScheme, Appearance } from 'react-native';

export function useColorScheme() {
  const nativeColorScheme = useNativeColorScheme() || 'light';
  const { theme, isLoaded, systemTheme, loadTheme, updateSystemTheme, getEffectiveTheme } = useThemeStore();

  // Ensure the theme is loaded exactly once
  useEffect(() => {
    if (!isLoaded) {
      loadTheme();
    }
  }, [isLoaded, loadTheme]);

  // Subscribe to system appearance changes and update store
  useEffect(() => {
    // Initialize with current system scheme only once
    const currentSystemScheme = Appearance.getColorScheme() || 'light';
    if (systemTheme !== currentSystemScheme) {
      updateSystemTheme(currentSystemScheme);
    }

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      const newSystemTheme = colorScheme || 'light';
      // Only update if different to prevent unnecessary re-renders
      if (useThemeStore.getState().systemTheme !== newSystemTheme) {
        updateSystemTheme(newSystemTheme);
      }
    });

    return () => subscription?.remove();
  }, []); // Empty dependency array - only run once on mount

  // While the persisted preference is not retrieved yet, fall back to OS
  if (!isLoaded) {
    return nativeColorScheme;
  }

  // Return the effective theme based on current settings
  return getEffectiveTheme();
}

export default useColorScheme;
