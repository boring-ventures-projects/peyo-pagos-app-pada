import { AuthProvider } from "@/app/components/AuthContext";
import { ErrorBoundary } from "@/app/components/ErrorBoundary";
import { SafeInitializer } from "@/app/components/SafeInitializer";
import { Colors } from "@/app/constants/Colors";
import { useColorScheme } from "@/app/hooks/useColorScheme";
import { QueryProvider } from "@/app/providers/QueryProvider";
import { appAuthenticationService } from "@/app/services/appAuthenticationService";
import { useAuthStore } from "@/app/store/authStore";
import useSettingsStore from "@/app/store/settingsStore";
import { useThemeStore } from "@/app/store/themeStore";
import { useFeeStore } from "@/app/store/feeStore";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as NavigationBar from "expo-navigation-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Custom themes that incorporate Peyo's brand colors
const PeyoLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.brand.primary,
    background: Colors.light.background,
    card: Colors.light.card,
    text: Colors.light.text,
    border: Colors.light.border,
    notification: Colors.light.notification,
  },
};

const PeyoDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.brand.primaryLight,
    background: Colors.dark.background,
    card: Colors.dark.card,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.notification,
  },
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const initialize = useAuthStore(state => state.initialize);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const loadTheme = useThemeStore(state => state.loadTheme);
  const initializeFees = useFeeStore(state => state.initializeFees);
  const settings = useSettingsStore();

  // Initialize auth, theme, and fee stores once
  useEffect(() => {
    console.log('🚀 Initializing Peyo Pagos app...');
    initialize();
    loadTheme();
    initializeFees();
  }, [initialize, loadTheme, initializeFees]);

  // Configure system navigation and status bars
  useEffect(() => {
    const configureSystemUI = async () => {
      try {
        if (Platform.OS === 'android') {
          // Hide navigation bar and make it immersive
          await NavigationBar.setVisibilityAsync("hidden");
          await NavigationBar.setBehaviorAsync("overlay-swipe");

          // Set navigation bar colors to match app theme
          await NavigationBar.setBackgroundColorAsync(
            colorScheme === 'dark' ? Colors.dark.background : Colors.light.background
          );
        }

        // Configure system UI root background
        await SystemUI.setBackgroundColorAsync(
          colorScheme === 'dark' ? Colors.dark.background : Colors.light.background
        );

        console.log('✅ System UI configured successfully');
      } catch (error) {
        console.error('❌ Error configuring system UI:', error);
      }
    };

    configureSystemUI();
  }, [colorScheme]);

  // Initialize/destroy app authentication service based on auth state
  useEffect(() => {
    const initializeAuthService = async () => {
      if (isAuthenticated) {
        console.log('🔐 User authenticated - initializing app authentication service...');
        try {
          await appAuthenticationService.initialize({
            sessionTimeoutMs: settings.sessionTimeoutMs,
            requireAuthOnReturn: settings.requireAuthOnReturn,
            immediateAuthenticationRoutes: [
              '/(private)/home',
              '/(private)/cards',
              '/(private)/profile',
              '/(private)/transactions',
              '/(private)/transfer',
              '/(private)/withdraw',
              '/(private)/deposit',
              '/(private)/virtual-accounts',
              '/(private)/p2p',
            ],
          });

          console.log('✅ App authentication service initialized successfully');

          // 🔐 FIX #1: Verificar si debe requerir autenticación al abrir la app
          try {
            const shouldRequirePin = await appAuthenticationService.shouldRequirePinBasedOnKycStatus();
            const pinOrBiometricEnabled = settings.pinEnabled || settings.biometricEnabled;

            console.log('🔐 Authentication check on app open:', {
              shouldRequirePin,
              pinEnabled: settings.pinEnabled,
              biometricEnabled: settings.biometricEnabled,
              willRequireAuth: shouldRequirePin && pinOrBiometricEnabled
            });

            if (shouldRequirePin && pinOrBiometricEnabled) {
              console.log('🔐 Triggering authentication requirement on app open...');
              await appAuthenticationService.requireAuthentication('Verifica tu identidad para continuar');
              console.log('✅ Authentication requirement triggered successfully');
            } else {
              console.log('ℹ️ No authentication required on app open');
            }
          } catch (authError) {
            console.error('❌ Error checking/triggering authentication:', authError);
            // No bloqueamos el flujo si falla, pero lo registramos
          }
        } catch (error) {
          console.error('❌ Error initializing authentication service:', error);
        }
      } else {
        console.log('🔐 User not authenticated - destroying app authentication service...');
        try {
          appAuthenticationService.clearAuthenticationState();
          appAuthenticationService.destroy();
          console.log('✅ App authentication service destroyed');
        } catch (error) {
          console.error('❌ Error destroying authentication service:', error);
        }
      }
    };

    initializeAuthService();
  }, [isAuthenticated, settings.sessionTimeoutMs, settings.requireAuthOnReturn]);

  const theme = colorScheme === 'dark' ? PeyoDarkTheme : PeyoLightTheme;

  return (
    <ErrorBoundary>
      <SafeInitializer>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <QueryProvider>
            <ThemeProvider value={theme}>
              <StatusBar 
                style={colorScheme === 'dark' ? 'light' : 'dark'} 
                backgroundColor={theme.colors.background}
              />
              <AuthProvider>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(public)" />
                  <Stack.Screen name="(private)" />
                  <Stack.Screen name="(auth)" />
                  <Stack.Screen name="index" redirect={true} />
                </Stack>
              </AuthProvider>
            </ThemeProvider>
          </QueryProvider>
        </GestureHandlerRootView>
      </SafeInitializer>
    </ErrorBoundary>
  );
}
