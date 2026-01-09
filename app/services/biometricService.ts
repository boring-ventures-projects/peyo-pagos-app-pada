import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
const PIN_KEY = 'user_pin'; // Match the key used in settingsStore

export type BiometricType = 'none' | 'fingerprint' | 'facial' | 'iris';

class BiometricService {
  private static instance: BiometricService;

  private constructor() {}

  static getInstance(): BiometricService {
    if (!BiometricService.instance) {
      BiometricService.instance = new BiometricService();
    }
    return BiometricService.instance;
  }

  async isBiometricAvailable(): Promise<boolean> {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    if (!compatible) return false;

    const enrolled = await LocalAuthentication.isEnrolledAsync();
    return enrolled;
  }

  async getBiometricType(): Promise<BiometricType> {
    try {
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        return 'facial';
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        return 'fingerprint';
      } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
        return 'iris';
      }
      
      return 'none';
    } catch (error) {
      console.error('Error getting biometric type:', error);
      return 'none';
    }
  }

  // 🔐 FIX #7: Mejorar mensajes y logs para debugging
  async authenticateWithBiometrics(promptMessage: string = 'Authenticate to continue'): Promise<boolean> {
    try {
      console.log('🔐 BiometricService: Starting authentication flow');
      console.log('📱 Prompt message:', promptMessage);

      // First check if biometric is available
      const isAvailable = await this.isBiometricAvailable();
      const biometricType = await this.getBiometricType();

      console.log('⚙️ Biometric availability check:', {
        isAvailable,
        biometricType,
        platform: Platform.OS
      });

      if (!isAvailable) {
        console.log('⚠️ BiometricService: Biometric NOT available');
        console.log('ℹ️ Possible reasons:');
        console.log('  - Running in Expo Go (biometrics not supported)');
        console.log('  - No biometric hardware on device');
        console.log('  - Biometrics not configured by user');
        console.log('🔄 Falling back to device passcode...');

        // In development (Expo Go) or when biometrics not available, allow device passcode
        return await this.authenticateWithDevicePasscode(promptMessage);
      }

      console.log(`✅ Biometric available - Type: ${biometricType}`);
      console.log('🔐 Attempting biometric authentication...');

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        fallbackLabel: 'Usar código del dispositivo',
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false, // Allow device passcode as fallback
        requireConfirmation: false,
      });

      console.log('🔐 BiometricService: Authentication result:', {
        success: result.success,
        error: 'error' in result ? result.error : undefined,
        warning: 'warning' in result ? result.warning : undefined
      });

      // Check for permission-related errors
      if (!result.success && result.error === 'missing_usage_description' as any) {
        console.warn('⚠️ BiometricService: Face ID permissions not configured. Falling back to device passcode.');
        // Fall back to device passcode when permissions missing
        return await this.authenticateWithDevicePasscode(promptMessage);
      }

      // Handle user cancelled
      if (!result.success && result.error === 'user_cancel') {
        console.log('🔐 BiometricService: User cancelled authentication');
        return false;
      }

      // Handle system cancelled (like app backgrounded)
      if (!result.success && result.error === 'system_cancel') {
        console.log('🔐 BiometricService: System cancelled authentication');
        return false;
      }

      // Handle biometric lockout - offer device passcode as alternative
      if (!result.success && result.error === 'biometric_lockout' as any) {
        console.log('🔐 BiometricService: Biometric locked out, trying device passcode');
        return await this.authenticateWithDevicePasscode('Biométrico bloqueado. ' + promptMessage);
      }

      // Handle not available error - fall back to device passcode
      if (!result.success && result.error === 'not_available') {
        console.log('🔐 BiometricService: Biometric not available during authentication, trying device passcode');
        return await this.authenticateWithDevicePasscode(promptMessage);
      }

      return result.success;
    } catch (error: any) {
      console.error('🔐 BiometricService: Authentication error:', error);
      
      // On any error, try device passcode as fallback
      console.log('🔐 BiometricService: Falling back to device passcode due to error');
      return await this.authenticateWithDevicePasscode(promptMessage);
    }
  }

  private async authenticateWithDevicePasscode(promptMessage: string): Promise<boolean> {
    try {
      console.log('🔐 BiometricService: Attempting device passcode authentication...');
      
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false, // Allow device passcode
        requireConfirmation: false,
      });

      console.log('🔐 BiometricService: Device passcode result:', result);
      return result.success;
    } catch (error) {
      console.error('🔐 BiometricService: Device passcode authentication error:', error);
      return false;
    }
  }

  async setBiometricEnabled(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, JSON.stringify(enabled));
    } catch (error) {
      console.error('Error saving biometric preference:', error);
      throw error;
    }
  }

  async isBiometricEnabled(): Promise<boolean> {
    try {
      const value = await AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY);
      return value ? JSON.parse(value) : false;
    } catch (error) {
      console.error('Error reading biometric preference:', error);
      return false;
    }
  }

  async savePin(pin: string): Promise<void> {
    try {
      // Validate PIN parameter
      if (!pin || typeof pin !== 'string' || pin.trim().length === 0) {
        throw new Error('PIN must be a non-empty string');
      }
      
      // Validate PIN format (should be numeric)
      if (!/^\d+$/.test(pin)) {
        throw new Error('PIN must contain only numbers');
      }
      
      await SecureStore.setItemAsync(PIN_KEY, pin, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED,
      });
    } catch (error) {
      console.error('Error saving PIN:', error);
      throw error;
    }
  }

  async verifyPin(pin: string): Promise<boolean> {
    try {
      // Validate input
      if (!pin || typeof pin !== 'string') {
        console.error('PIN verification failed: invalid input');
        return false;
      }

      const savedPin = await SecureStore.getItemAsync(PIN_KEY);
      
      if (!savedPin) {
        console.error('PIN verification failed: no saved PIN found');
        return false;
      }

      return savedPin === pin;
    } catch (error) {
      console.error('Error verifying PIN:', error);
      return false;
    }
  }

  async clearBiometricData(): Promise<void> {
    try {
      await Promise.all([
        AsyncStorage.removeItem(BIOMETRIC_ENABLED_KEY),
        SecureStore.deleteItemAsync(PIN_KEY),
      ]);
    } catch (error) {
      console.error('Error clearing biometric data:', error);
      throw error;
    }
  }

  async checkPermissionsStatus(): Promise<{ hasPermissions: boolean; needsRebuild: boolean }> {
    try {
      if (Platform.OS !== 'ios') {
        return { hasPermissions: true, needsRebuild: false };
      }

      // Check if biometric is available on device
      const isAvailable = await this.isBiometricAvailable();
      if (!isAvailable) {
        console.log('🔐 BiometricService: No biometric hardware available');
        return { hasPermissions: false, needsRebuild: false };
      }

      // For iOS, we need to actually attempt authentication to check permissions
      // This is a non-destructive way to test if permissions are configured
      console.log('🔐 BiometricService: Checking permissions with test authentication...');
      
      try {
        // Use a quick test with immediate cancellation to check permissions
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Verificando permisos...',
          cancelLabel: 'Cancelar',
          disableDeviceFallback: true,
          requireConfirmation: false,
        });

        // If we get missing_usage_description error, permissions are not configured
        if (!result.success && result.error === 'missing_usage_description' as any) {
          console.warn('🔐 BiometricService: Missing usage description - app needs rebuild');
          return { hasPermissions: false, needsRebuild: true };
        }

        // Any other result means permissions are configured correctly
        console.log('🔐 BiometricService: Permissions check passed');
        return { hasPermissions: true, needsRebuild: false };

      } catch (error: any) {
        console.error('🔐 BiometricService: Permission check error:', error);
        
        // If error contains missing permission info, app needs rebuild
        if (error.message && error.message.includes('usage description')) {
          return { hasPermissions: false, needsRebuild: true };
        }
        
        // Other errors might be temporary
        return { hasPermissions: false, needsRebuild: false };
      }
    } catch (error) {
      console.error('🔐 BiometricService: Error checking permissions status:', error);
      return { hasPermissions: false, needsRebuild: false };
    }
  }
}

export const biometricService = BiometricService.getInstance(); 