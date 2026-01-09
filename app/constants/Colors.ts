/**
 * Enhanced color palette for Peyo Pagos with improved dark mode.
 * 
 * Design Philosophy:
 * - Light Theme: Clean and professional with navy and cyan
 * - Dark Theme: Sophisticated with blue tones adapted from light mode
 * - Minimal approach with better contrast and accessibility
 */

const brandColors = {
  // Primary brand colors
  navy: '#0B1E3D',
  navyLight: '#1A2F4D',
  navyDark: '#051426',
  
  cyan: '#6DDADB',
  cyanLight: '#8AE4E5',
  cyanDark: '#4BC7C8',
  
  // Enhanced blue palette for dark mode
  blue: '#3B82F6',
  blueLight: '#60A5FA',
  blueDark: '#1D4ED8',
  
  // Supporting colors
  green: '#10B981',
  white: '#FFFFFF',
  gray: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
    950: '#030712',
  },
};

// Enhanced tint colors for better brand consistency
const tintColorLight = brandColors.cyan;
const tintColorDark = brandColors.blueLight;

export const Colors = {
  // Enhanced brand colors for better consistency
  brand: {
    primary: brandColors.cyan,
    primaryDark: brandColors.navy,
    primaryLight: brandColors.blue,
    secondary: brandColors.blueLight,
    accent: brandColors.green,
  },
  
  light: {
    // Text colors
    text: brandColors.navy,
    textSecondary: brandColors.gray[600],
    textMuted: brandColors.gray[500],
    
    // Background colors
    background: brandColors.white,
    backgroundSecondary: brandColors.gray[50],
    backgroundTertiary: brandColors.gray[100],
    
    // Interactive colors
    tint: tintColorLight,
    primary: brandColors.cyan,
    secondary: brandColors.navy,
    
    // UI elements
    icon: brandColors.navy,
    iconSecondary: brandColors.gray[600],
    tabIconDefault: brandColors.gray[500],
    tabIconSelected: tintColorLight,
    border: brandColors.gray[200],
    borderLight: brandColors.gray[100],
    
    // Cards and surfaces
    card: brandColors.white,
    cardSecondary: brandColors.gray[50],
    
    // Status colors
    success: brandColors.green,
    error: '#EF4444',
    warning: '#F59E0B',
    info: brandColors.cyan,
    notification: '#EF4444',
  },
  
  dark: {
    // Text colors - using blue tones instead of green
    text: brandColors.gray[100],
    textSecondary: brandColors.blueLight,
    textMuted: brandColors.gray[400],
    
    // Background colors - sophisticated dark with blue undertones
    background: brandColors.gray[950],
    backgroundSecondary: brandColors.gray[900],
    backgroundTertiary: brandColors.gray[800],
    
    // Interactive colors - blue-based instead of green
    tint: tintColorDark,
    primary: brandColors.blueLight,
    secondary: brandColors.blue,
    
    // UI elements
    icon: brandColors.blueLight,
    iconSecondary: brandColors.gray[400],
    tabIconDefault: brandColors.gray[500],
    tabIconSelected: tintColorDark,
    border: brandColors.gray[700],
    borderLight: brandColors.gray[800],
    
    // Cards and surfaces
    card: brandColors.gray[900],
    cardSecondary: brandColors.gray[800],
    
    // Status colors - slightly adjusted for dark mode
    success: '#22C55E',
    error: '#F87171',
    warning: '#FBBF24',
    info: brandColors.blueLight,
    notification: '#F87171',
  },
};

export default Colors; 