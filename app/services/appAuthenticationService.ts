import { AppState, AppStateStatus } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { biometricService } from './biometricService';
import useSettingsStore from '../store/settingsStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthNavigationStore } from '../hooks/useAuthNavigation';

// Authentication state keys
const APP_BACKGROUND_TIME_KEY = 'app_background_time';
const SESSION_TIMEOUT_KEY = 'session_timeout';
const REQUIRE_AUTH_ON_RETURN_KEY = 'require_auth_on_return';

// Default session timeout (15 minutes)
const DEFAULT_SESSION_TIMEOUT = 15 * 60 * 1000; // 15 minutes in milliseconds

export interface AppAuthenticationConfig {
  sessionTimeoutMs?: number;
  requireAuthOnReturn?: boolean;
  immediateAuthenticationRoutes?: string[];
}

export interface AppAuthenticationState {
  isInBackground: boolean;
  lastBackgroundTime: number | null;
  requiresAuthentication: boolean;
  isAuthenticating: boolean;
  isBiometricInProgress?: boolean;
  sessionTimeoutMs: number;
  requireAuthOnReturn: boolean;
}

class AppAuthenticationService {
  private static instance: AppAuthenticationService;
  private appStateSubscription: any;
  private state: AppAuthenticationState = {
    isInBackground: false,
    lastBackgroundTime: null,
    requiresAuthentication: false,
    isAuthenticating: false,
    isBiometricInProgress: false,
    sessionTimeoutMs: DEFAULT_SESSION_TIMEOUT,
    requireAuthOnReturn: true,
  };

  private listeners: Array<(state: AppAuthenticationState) => void> = [];
  private config: AppAuthenticationConfig = {};

  private constructor() {}

  static getInstance(): AppAuthenticationService {
    if (!AppAuthenticationService.instance) {
      AppAuthenticationService.instance = new AppAuthenticationService();
    }
    return AppAuthenticationService.instance;
  }

  async initialize(config: AppAuthenticationConfig = {}) {
    console.log('🔐 AppAuthenticationService: Initializing...');
    
    this.config = {
      sessionTimeoutMs: DEFAULT_SESSION_TIMEOUT,
      requireAuthOnReturn: true,
      immediateAuthenticationRoutes: [
        '/(private)/home',
        '/(private)/cards',
        '/(private)/profile',
        '/(private)/transactions',
        '/(private)/transfer',
        '/(private)/withdraw',
        '/(private)/deposit',
      ],
      ...config,
    };

    // Load persisted settings
    await this.loadPersistedSettings();

    // Set up app state listener
    this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange);

    console.log('✅ AppAuthenticationService: Initialized with config', this.config);
  }

  private async loadPersistedSettings() {
    try {
      const [sessionTimeout, requireAuth] = await Promise.all([
        AsyncStorage.getItem(SESSION_TIMEOUT_KEY),
        AsyncStorage.getItem(REQUIRE_AUTH_ON_RETURN_KEY),
      ]);

      this.state.sessionTimeoutMs = sessionTimeout ? 
        parseInt(sessionTimeout, 10) : this.config.sessionTimeoutMs || DEFAULT_SESSION_TIMEOUT;
      
      this.state.requireAuthOnReturn = requireAuth !== null ? 
        JSON.parse(requireAuth) : (this.config.requireAuthOnReturn ?? true);

      console.log('🔐 Loaded authentication settings:', {
        sessionTimeoutMs: this.state.sessionTimeoutMs,
        requireAuthOnReturn: this.state.requireAuthOnReturn,
      });
    } catch (error) {
      console.error('❌ Error loading authentication settings:', error);
    }
  }

  private handleAppStateChange = async (nextAppState: AppStateStatus) => {
    console.log(`🔐 AppState changed: ${AppState.currentState} -> ${nextAppState}`);

    if (nextAppState === 'background' || nextAppState === 'inactive') {
      await this.handleAppGoingBackground();
    } else if (nextAppState === 'active' && this.state.isInBackground) {
      await this.handleAppComingForeground();
    }
  };

  private async handleAppGoingBackground() {
    const backgroundTime = Date.now();
    console.log('📱 App going to background at:', new Date(backgroundTime).toLocaleTimeString());

    this.state.isInBackground = true;
    this.state.lastBackgroundTime = backgroundTime;

    // Persist background time
    await AsyncStorage.setItem(APP_BACKGROUND_TIME_KEY, backgroundTime.toString());

    this.notifyListeners();
  }

  // 🔐 FIX #4: Mejorar logs de timeout de sesión
  private async handleAppComingForeground() {
    console.log('📱 App coming to foreground');
    console.log('⚙️ Current state:', {
      isInBackground: this.state.isInBackground,
      requireAuthOnReturn: this.state.requireAuthOnReturn,
      sessionTimeoutMs: this.state.sessionTimeoutMs,
      hasBackgroundTime: !!this.state.lastBackgroundTime
    });

    const currentTime = Date.now();
    const backgroundTime = this.state.lastBackgroundTime;

    this.state.isInBackground = false;

    if (backgroundTime && this.state.requireAuthOnReturn) {
      const backgroundDuration = currentTime - backgroundTime;
      const backgroundDurationSeconds = Math.round(backgroundDuration / 1000);
      const timeoutSeconds = Math.round(this.state.sessionTimeoutMs / 1000);

      console.log(`⏰ Background duration: ${backgroundDurationSeconds}s (${Math.floor(backgroundDurationSeconds / 60)}m ${backgroundDurationSeconds % 60}s)`);
      console.log(`⚙️ Session timeout configured: ${timeoutSeconds}s (${Math.floor(timeoutSeconds / 60)}m ${timeoutSeconds % 60}s)`);

      // Check if authentication is required based on timeout
      if (backgroundDuration >= this.state.sessionTimeoutMs) {
        const exceededBy = backgroundDuration - this.state.sessionTimeoutMs;
        console.log(`🔒 Session timeout EXCEEDED by ${Math.round(exceededBy / 1000)}s - requiring authentication`);
        await this.requireAuthentication('Session timeout - please authenticate to continue');
      } else {
        const remainingTime = this.state.sessionTimeoutMs - backgroundDuration;
        const remainingSeconds = Math.round(remainingTime / 1000);
        console.log(`✅ Session still VALID - ${remainingSeconds}s remaining (${Math.floor(remainingSeconds / 60)}m ${remainingSeconds % 60}s)`);
      }
    } else {
      if (!backgroundTime) {
        console.log('ℹ️ No background time recorded (first foreground or fresh session)');
      }
      if (!this.state.requireAuthOnReturn) {
        console.log('ℹ️ requireAuthOnReturn is DISABLED - no authentication check needed');
      }
    }

    this.notifyListeners();
  }

  async requireAuthentication(reason: string = 'Authentication required') {
    console.log('🔐 RequireAuthentication:', reason);
    
    if (this.state.isAuthenticating) {
      console.log('⚠️ Already authenticating, skipping...');
      return;
    }

    // Check if PIN should be required based on KYC completion status
    const shouldRequirePin = await this.shouldRequirePinBasedOnKycStatus();
    
    if (!shouldRequirePin) {
      console.log('🔐 PIN requirement disabled during KYC flow - skipping authentication');
      return;
    }

    // Set authentication state
    this.state.requiresAuthentication = true;
    this.state.isAuthenticating = true;
    this.notifyListeners();

    try {
      // Check user settings
      const settings = useSettingsStore.getState();
      let authenticationSuccessful = false;
      
      // Try biometric authentication first if enabled
      if (settings.biometricEnabled) {
        console.log('🔐 Checking biometric availability...');
        const isBiometricAvailable = await biometricService.isBiometricAvailable();
        
        if (isBiometricAvailable) {
          console.log('🔐 Biometric available, attempting authentication...');
          
          // Set a flag to prevent PIN navigation while biometric is in progress
          this.state.isBiometricInProgress = true;
          this.notifyListeners();
          
          // Important: Wait for UI to be ready before showing biometric prompt
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          try {
            const biometricResult = await biometricService.authenticateWithBiometrics(
              reason || 'Confirma tu identidad para continuar'
            );
            
            // Clear the biometric in progress flag
            this.state.isBiometricInProgress = false;
            
            if (biometricResult === true) {
              console.log('✅ Biometric authentication successful! No PIN screen needed.');
              authenticationSuccessful = true;
              // Clear state and don't navigate to PIN
              this.clearAuthenticationState();
              return; // EXIT HERE - no PIN screen needed
            } else {
              console.log('❌ Biometric authentication was cancelled or failed');
              // Continue to PIN screen below
            }
          } catch (biometricError) {
            console.error('❌ Biometric authentication error:', biometricError);
            // Clear the biometric in progress flag
            this.state.isBiometricInProgress = false;
            // Continue to PIN screen below
          }
        } else {
          console.log('⚠️ Biometric not available on this device');
        }
      } else {
        console.log('⚠️ Biometric not enabled in settings');
      }

      // Only show PIN screen if biometric failed or wasn't available
      if (!authenticationSuccessful) {
        console.log('📱 Biometric not successful, triggering PIN navigation...');

        // 🔐 FIX #2: Usar AuthNavigationStore en lugar de router directo
        // Esto permite que los componentes React manejen la navegación
        useAuthNavigationStore.getState().triggerPinNavigation(reason);

        console.log('✅ PIN navigation triggered via store');
      }
      
      // Reset flag after completion
      setTimeout(() => {
        this.state.isAuthenticating = false;
        this.notifyListeners();
      }, 2000);
      
    } catch (error) {
      console.error('❌ Error in requireAuthentication:', error);
      this.state.isAuthenticating = false;
      this.notifyListeners();

      // 🔐 FIX #2: Fallback usando AuthNavigationStore
      console.log('⚠️ Fallback: triggering PIN navigation after error');
      useAuthNavigationStore.getState().triggerPinNavigation('Autenticación requerida (fallback)');
    }
  }

  async authenticateUser(): Promise<boolean> {
    console.log('🔐 Starting user authentication...');

    try {
      const settings = useSettingsStore.getState();
      
      // First try biometric if available and enabled
      if (settings.biometricEnabled) {
        const isBiometricAvailable = await biometricService.isBiometricAvailable();
        
        if (isBiometricAvailable) {
          console.log('👆 Attempting biometric authentication...');
          const biometricResult = await biometricService.authenticateWithBiometrics(
            'Confirma tu identidad para acceder a la aplicación'
          );
          
          if (biometricResult) {
            console.log('✅ Biometric authentication successful');
            return await this.onAuthenticationSuccess();
          } else {
            console.log('❌ Biometric authentication failed');
            // Don't return false immediately - let user try PIN
          }
        }
      }

      // If biometric failed or not available, user will need to use PIN
      // This will be handled by the re-entry auth screen
      return false;

    } catch (error) {
      console.error('❌ Error during authentication:', error);
      return false;
    }
  }

  async authenticateWithPin(pin: string): Promise<boolean> {
    console.log('🔐 Authenticating with PIN...');

    try {
      const isValid = await biometricService.verifyPin(pin);
      
      if (isValid) {
        console.log('✅ PIN authentication successful');
        return await this.onAuthenticationSuccess();
      } else {
        console.log('❌ PIN authentication failed');
        return false;
      }
    } catch (error) {
      console.error('❌ Error during PIN authentication:', error);
      return false;
    }
  }

  private async onAuthenticationSuccess(): Promise<boolean> {
    console.log('✅ Authentication successful, clearing requirements');
    
    this.state.requiresAuthentication = false;
    this.state.isAuthenticating = false;
    this.state.lastBackgroundTime = null;

    // Clear background time
    await AsyncStorage.removeItem(APP_BACKGROUND_TIME_KEY);

    this.notifyListeners();
    return true;
  }

  onAuthenticationFailure() {
    console.log('❌ Authentication failed');
    this.state.isAuthenticating = false;
    this.notifyListeners();
  }

  // Settings management
  async updateSessionTimeout(timeoutMs: number) {
    console.log('⏰ Updating session timeout to:', timeoutMs);
    
    this.state.sessionTimeoutMs = timeoutMs;
    await AsyncStorage.setItem(SESSION_TIMEOUT_KEY, timeoutMs.toString());
    this.notifyListeners();
  }

  async updateRequireAuthOnReturn(required: boolean) {
    console.log('🔐 Updating require auth on return to:', required);
    
    this.state.requireAuthOnReturn = required;
    await AsyncStorage.setItem(REQUIRE_AUTH_ON_RETURN_KEY, JSON.stringify(required));
    this.notifyListeners();
  }

  // State management
  getState(): AppAuthenticationState {
    return { ...this.state };
  }

  addListener(listener: (state: AppAuthenticationState) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener(this.state);
      } catch (error) {
        console.error('❌ Error in authentication listener:', error);
      }
    });
  }

  // Check if current route requires immediate authentication
  shouldRequireImmediateAuth(pathname: string): boolean {
    const immediateRoutes = this.config.immediateAuthenticationRoutes || [];
    return immediateRoutes.some(route => pathname.startsWith(route));
  }

  // Clear authentication state
  clearAuthenticationState() {
    console.log('🔐 Clearing authentication state');
    this.state.requiresAuthentication = false;
    this.state.isAuthenticating = false;
    // Also reset the background time to prevent immediate re-authentication
    this.state.lastBackgroundTime = null;
    this.notifyListeners();
  }

  // 🔐 CORREGIDO: Check if PIN should be required based on KYC completion status
  async shouldRequirePinBasedOnKycStatus(): Promise<boolean> {
    try {
      // Import auth store to check if user completed KYC flow (fuente de verdad)
      const { useAuthStore } = await import('../store/authStore');
      const { kycStatus } = useAuthStore.getState();

      // Import KYC store for additional context
      const { default: useKycStore } = await import('../store/kycStore');
      const { verificationStatus, currentStep } = useKycStore.getState();

      console.log('🔐 Checking KYC status for PIN requirement:', {
        kycStatus_authStore: kycStatus,
        verificationStatus_kycStore: verificationStatus,
        currentStep_kycStore: currentStep,
      });

      // ✅ PRIORIDAD #1: Si el KYC está completado en authStore, SIEMPRE requerir PIN
      // authStore es la fuente de verdad para kycStatus
      if (kycStatus === 'completed') {
        console.log('✅ KYC completed (authStore) - PIN requirement ENABLED');
        return true;
      }

      // ⚠️ PRIORIDAD #2: Si KYC está en progreso, NO requerir PIN (permite completar KYC)
      if (kycStatus === 'in_progress' || kycStatus === 'pending') {
        console.log('⚠️ KYC in progress/pending - PIN requirement DISABLED to allow KYC completion');
        return false;
      }

      // ❌ PRIORIDAD #3: Si KYC fue rechazado, requerir PIN por seguridad
      if (kycStatus === 'rejected') {
        console.log('❌ KYC rejected - PIN requirement ENABLED for security');
        return true;
      }

      // 🔒 DEFAULT: Por seguridad, requerir PIN si no hay información clara
      console.log('🔒 Unknown KYC status - PIN requirement ENABLED by default (security)');
      return true;

    } catch (error) {
      console.error('❌ Error checking KYC status for PIN requirement:', error);
      // On error, default to requiring PIN for security
      console.log('🔒 Error occurred - PIN requirement ENABLED by default (security fallback)');
      return true;
    }
  }


  // Cleanup
  destroy() {
    console.log('🧹 AppAuthenticationService: Cleaning up...');
    
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }
    
    this.listeners = [];
  }

  // Utility methods
  isSessionExpired(): boolean {
    const { lastBackgroundTime, sessionTimeoutMs } = this.state;
    
    if (!lastBackgroundTime) return false;
    
    const currentTime = Date.now();
    return (currentTime - lastBackgroundTime) >= sessionTimeoutMs;
  }

  getRemainingSessionTime(): number {
    const { lastBackgroundTime, sessionTimeoutMs } = this.state;
    
    if (!lastBackgroundTime) return sessionTimeoutMs;
    
    const currentTime = Date.now();
    const elapsed = currentTime - lastBackgroundTime;
    return Math.max(0, sessionTimeoutMs - elapsed);
  }

  // Predefined timeout options for UI
  static getTimeoutOptions() {
    return [
      { label: 'Inmediatamente', value: 0 },
      { label: '1 minuto', value: 1 * 60 * 1000 },
      { label: '5 minutos', value: 5 * 60 * 1000 },
      { label: '15 minutos', value: 15 * 60 * 1000 },
      { label: '30 minutos', value: 30 * 60 * 1000 },
      { label: '1 hora', value: 60 * 60 * 1000 },
      { label: 'Nunca', value: 24 * 60 * 60 * 1000 }, // 24 hours
    ];
  }
}

export const appAuthenticationService = AppAuthenticationService.getInstance();
export { AppAuthenticationService };
export default appAuthenticationService;