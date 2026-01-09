# Peyo Pagos Theme System Implementation

## Overview
The theme system in Peyo Pagos supports light, dark, and auto modes with proper device system integration. The system was enhanced to fix device theme switching issues.

## Architecture Components

### 1. Theme Store (`app/store/themeStore.ts`)
- Manages theme preferences with Zustand
- Supports three modes: 'light', 'dark', 'auto'
- Persists theme preference to AsyncStorage
- Tracks system theme changes
- Provides `getEffectiveTheme()` method for computed theme resolution

### 2. Color Scheme Hook (`app/hooks/useColorScheme.ts`)
- Main hook for theme detection and system integration
- Listens to React Native Appearance API changes
- Updates theme store when system theme changes
- Returns effective theme based on user preference

### 3. Web Color Scheme Hook (`app/hooks/useColorScheme.web.ts`)
- Web-specific implementation for system theme detection
- Uses `matchMedia('(prefers-color-scheme: dark)')` for system changes
- Handles hydration properly for SSR compatibility

### 4. Theme Color Hook (`app/hooks/useThemeColor.ts`)
- Provides themed colors based on current color scheme
- Integrates with Colors constant for consistent theming
- Used by all themed components

### 5. Colors Configuration (`app/constants/Colors.ts`)
- Comprehensive color palette for light and dark themes
- Brand-consistent color scheme
- Organized by component types (text, background, UI elements)

### 6. Theme Selector Component (`app/components/ThemeSelector.tsx`)
- User interface for theme selection
- Three-button interface: Light, Dark, Auto
- Located in user profile screen
- Visual feedback for current selection
- Helpful explanatory text

## Theme Modes

### Light Mode
- Clean, professional appearance with navy and cyan brand colors
- High contrast for readability
- Traditional mobile app appearance

### Dark Mode
- Sophisticated blue-tone palette adapted from light mode
- Reduced eye strain in low-light conditions
- Modern dark interface standards

### Auto Mode
- Follows device system preference automatically
- Switches between light and dark based on system settings
- Updates in real-time when user changes device settings

## Key Features

### Real-time System Integration
- Listens to device appearance changes via Appearance.addChangeListener
- Updates theme immediately when system preference changes
- Maintains user preference while respecting "auto" mode selection

### Persistence
- User theme preference saved to AsyncStorage
- Loads automatically on app startup
- Queued AsyncStorage operations for performance

### Performance Optimizations
- Efficient re-rendering only when theme actually changes
- Proper cleanup of event listeners
- Minimal state updates

## Usage in Components

### Basic Theme Color Usage
```typescript
import { useThemeColor } from '@/app/hooks/useThemeColor';

const MyComponent = () => {
  const textColor = useThemeColor({}, 'text');
  const backgroundColor = useThemeColor({}, 'background');
  // Use colors in styles
};
```

### Theme Detection
```typescript
import { useColorScheme } from '@/app/hooks/useColorScheme';

const MyComponent = () => {
  const theme = useColorScheme();
  // theme will be 'light' or 'dark'
};
```

### Theme Management
```typescript
import { useThemeStore } from '@/app/store/themeStore';

const MyComponent = () => {
  const { theme, setTheme } = useThemeStore();
  
  const switchToLight = () => setTheme('light');
  const switchToDark = () => setTheme('dark');  
  const switchToAuto = () => setTheme('auto');
};
```

## Integration Points

### Root Layout
- Initializes theme store on app startup
- Applies theme to React Navigation
- Sets StatusBar appearance based on theme

### Profile Screen
- Contains ThemeSelector component for user preference
- Integrated with other app preferences
- Clear visual indication of current theme

## Troubleshooting

### Common Issues
1. **Theme not updating**: Ensure useColorScheme hook is being called in component
2. **System changes ignored**: Check that Appearance listeners are properly set up
3. **Persistence not working**: Verify AsyncStorage permissions and queueing system

### Debug Information
- Theme store provides current state via Zustand devtools
- Console logs for theme changes in development
- Performance monitoring for AsyncStorage operations

## Testing
- Theme changes are immediate and persist across app restarts
- System theme changes are reflected in real-time
- All themed components update consistently
- Web version respects system preferences

## Future Enhancements
- Additional theme variants (e.g., high contrast)
- Theme scheduling (automatic time-based switching)
- Per-screen theme preferences
- Theme transition animations