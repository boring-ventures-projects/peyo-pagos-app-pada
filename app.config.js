module.exports = ({ config }) => {
  return {
    ...config,
    // Enable new architecture globally
    newArchEnabled: true,
    plugins: [
      ...(config.plugins || []),
      'expo-secure-store',
    ],
    // Platform-specific new architecture settings
    android: {
      ...config.android,
      newArchEnabled: true,
    },
    ios: {
      ...config.ios,
      newArchEnabled: true,
    },
    // Experiments configuration
    experiments: {
      ...(config.experiments || {}),
    },
    extra: {
      ...config.extra,
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY,
      // Bridge.xyz Configuration
      // ⚠️ SECURITY: Bridge API key is fetched from backend, NOT exposed here
      // REMOVED: EXPO_PUBLIC_BRIDGE_API_KEY (security risk)
      // API key retrieved via app/lib/bridge-config.ts from Supabase Edge Function
      EXPO_PUBLIC_BRIDGE_API_URL: process.env.EXPO_PUBLIC_BRIDGE_API_URL,
      EXPO_PUBLIC_BRIDGE_SANDBOX_MODE: process.env.EXPO_PUBLIC_BRIDGE_SANDBOX_MODE,
      EXPO_PUBLIC_APP_URL: process.env.EXPO_PUBLIC_APP_URL,
      // Backend API Configuration
      EXPO_PUBLIC_BACKEND_API_URL: process.env.EXPO_PUBLIC_BACKEND_API_URL,
      // Moon API Configuration
      EXPO_PUBLIC_MOON_API_BASE_URL: process.env.EXPO_PUBLIC_MOON_API_BASE_URL,
      EXPO_PUBLIC_MOON_API_KEY: process.env.EXPO_PUBLIC_MOON_API_KEY,
      EXPO_PUBLIC_MOON_CARD_PRODUCT_ID: process.env.EXPO_PUBLIC_MOON_CARD_PRODUCT_ID,
      // SIP API Configuration
      EXPO_PUBLIC_SIP_API_BASE_URL: process.env.EXPO_PUBLIC_SIP_API_BASE_URL,
      EXPO_PUBLIC_SIP_API_KEY: process.env.EXPO_PUBLIC_SIP_API_KEY,
      EXPO_PUBLIC_SIP_USERNAME: process.env.EXPO_PUBLIC_SIP_USERNAME,
      EXPO_PUBLIC_SIP_PASSWORD: process.env.EXPO_PUBLIC_SIP_PASSWORD,
    },
  };
}; 