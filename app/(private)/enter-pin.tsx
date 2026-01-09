import { NumericKeypad } from '@/app/components/NumericKeypad';
import { OTPInput } from '@/app/components/OTPInput';
import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { biometricService } from '@/app/services/biometricService';
import useSettingsStore from '@/app/store/settingsStore';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { Alert, SafeAreaView, StyleSheet, TouchableOpacity, View, Animated, Vibration } from 'react-native';

const PIN_LENGTH = 4;
const MAX_ATTEMPTS = 3;
const LOCKOUT_TIME = 30000; // 30 seconds

export default function EnterPinScreen() {
  const router = useRouter();
  const { biometricEnabled } = useSettingsStore();
  const iconColor = useThemeColor({}, 'icon');
  const primaryColor = useThemeColor({}, 'tint');
  const errorColor = '#FF3B30';
  
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [isLockedOut, setIsLockedOut] = useState(false);
  const [lockoutTime, setLockoutTime] = useState(0);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<'none' | 'fingerprint' | 'facial' | 'iris'>('none');
  const [showError, setShowError] = useState(false);
  
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const fadeAnimation = useRef(new Animated.Value(0)).current;

  // Clear PIN and reset state when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      console.log('🔐 Enter PIN screen focused - clearing PIN');
      setPin('');
      setShowError(false);
      
      // Listen for authentication service state changes
      const checkAuthState = async () => {
        const { appAuthenticationService } = await import('@/app/services/appAuthenticationService');
        const state = appAuthenticationService.getState();
        
        // If authentication is no longer required, navigate back
        if (!state.requiresAuthentication && !state.isAuthenticating) {
          console.log('🔐 Authentication no longer required, navigating back');
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(private)/home');
          }
        }
      };
      
      // Check immediately and then periodically
      checkAuthState();
      const interval = setInterval(checkAuthState, 500);
      
      return () => {
        console.log('🔐 Enter PIN screen unfocused');
        clearInterval(interval);
      };
    }, [router])
  );

  useEffect(() => {
    const checkBiometric = async () => {
      try {
        const available = await biometricService.isBiometricAvailable();
        const enabled = await biometricService.isBiometricEnabled();
        const type = await biometricService.getBiometricType();
        
        const shouldShow = available && enabled && biometricEnabled;
        setIsBiometricAvailable(shouldShow);
        setBiometricType(type);
        
        // Don't auto-trigger biometric here anymore
        // The appAuthenticationService handles it before navigating here
        // This screen only shows if biometric failed or was cancelled
      } catch (error) {
        console.error('Error checking biometric availability:', error);
        setIsBiometricAvailable(false);
        setBiometricType('none');
      }
    };
    
    checkBiometric();
    
    // Fade in animation on mount
    Animated.timing(fadeAnimation, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [biometricEnabled, isLockedOut]); // Run when biometric settings change or lockout status changes

  // Lockout timer
  useEffect(() => {
    let interval: any;
    if (isLockedOut && lockoutTime > 0) {
      interval = setInterval(() => {
        setLockoutTime(prev => {
          if (prev <= 1) {
            setIsLockedOut(false);
            setAttempts(0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isLockedOut, lockoutTime]);

  const handleKeyPress = useCallback((key: string) => {
    if (isLockedOut) return;
    
    setShowError(false); // Hide error when user starts typing
    setPin((prev) => (prev.length < PIN_LENGTH ? prev + key : prev));
  }, [isLockedOut]);

  const handleDelete = useCallback(() => {
    if (isLockedOut) return;
    
    setShowError(false); // Hide error when user starts deleting
    setPin((prev) => prev.slice(0, -1));
  }, [isLockedOut]);

  const handleVerifyPin = async () => {
    if (isLockedOut) return;

    setIsLoading(true);
    
    try {
      // Mock PIN verification - accept any 4-digit PIN after brief delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const isValid = await biometricService.verifyPin(pin);
      
      if (isValid) {
        // Reset attempts and clear authentication state
        setAttempts(0);
        
        // Clear authentication state in the service
        const { appAuthenticationService } = await import('@/app/services/appAuthenticationService');
        appAuthenticationService.clearAuthenticationState();
        
        // Navigate back or to home
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(private)/home');
        }
      } else {
        // Trigger shake animation and vibration for wrong PIN
        triggerErrorFeedback();
        
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        
        if (newAttempts >= MAX_ATTEMPTS) {
          setIsLockedOut(true);
          setLockoutTime(LOCKOUT_TIME / 1000);
          Alert.alert(
            'Demasiados intentos',
            `Has excedido el número máximo de intentos. Inténtalo de nuevo en ${LOCKOUT_TIME / 1000} segundos.`
          );
        } else {
          setShowError(true);
          // Auto-hide error after 3 seconds
          setTimeout(() => setShowError(false), 3000);
        }
        
        // Clear PIN with delay to show the error state
        setTimeout(() => setPin(''), 800);
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo verificar el PIN');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBiometricAuth = useCallback(async (): Promise<boolean> => {
    try {
      // Double-check biometric availability
      const isAvailable = await biometricService.isBiometricAvailable();
      const isEnabled = await biometricService.isBiometricEnabled();
      
      if (!isAvailable) {
        console.log('🔐 EnterPinScreen: Biometric not available on device');
        Alert.alert(
          'No disponible', 
          'La autenticación biométrica no está disponible en tu dispositivo'
        );
        return false;
      }
      
      if (!isEnabled) {
        console.log('🔐 EnterPinScreen: Biometric not enabled in app');
        Alert.alert(
          'No habilitada', 
          'La autenticación biométrica no está habilitada. Ve a Configuración > Seguridad para habilitarla.'
        );
        return false;
      }
      
      console.log('🔐 EnterPinScreen: Starting biometric authentication...');
      
      const result = await biometricService.authenticateWithBiometrics(
        'Usa tu huella dactilar o Face ID para acceder a tu billetera digital'
      );
      
      if (result) {
        console.log('🔐 EnterPinScreen: Biometric authentication successful');
        setAttempts(0);
        
        // Clear authentication state in the service
        const { appAuthenticationService } = await import('@/app/services/appAuthenticationService');
        appAuthenticationService.clearAuthenticationState();
        
        // Navigate back or to home
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(private)/home');
        }
        return true;
      } else {
        console.log('🔐 EnterPinScreen: Biometric authentication failed or cancelled');
        // Don't show alert for user cancellation, just let them use PIN
        return false;
      }
    } catch (error: any) {
      console.error('🔐 EnterPinScreen: Biometric authentication error:', error);
      
      if (error.message === 'BIOMETRIC_LOCKOUT') {
        Alert.alert(
          'Biometría bloqueada', 
          'La autenticación biométrica está temporalmente bloqueada. Usa tu PIN para acceder.',
          [{ text: 'Usar PIN' }]
        );
      } else if (error.message !== 'USER_CANCEL') {
        // Don't show alert for user cancellation
        Alert.alert(
          'Error de autenticación', 
          'Ocurrió un error con la autenticación biométrica. Usa tu PIN para continuar.',
          [{ text: 'Usar PIN' }]
        );
      }
      return false;
    }
  }, [router]);

  const triggerErrorFeedback = () => {
    // Vibration feedback
    Vibration.vibrate([0, 100, 50, 100]);
    
    // Shake animation
    Animated.sequence([
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const getBiometricIcon = () => {
    switch (biometricType) {
      case 'facial':
        return 'scan' as const;
      case 'fingerprint':
        return 'finger-print' as const;
      case 'iris':
        return 'eye' as const;
      default:
        return 'finger-print' as const;
    }
  };

  const getBiometricText = () => {
    switch (biometricType) {
      case 'facial':
        return 'Usar Face ID';
      case 'fingerprint':
        return 'Usar Touch ID';
      case 'iris':
        return 'Usar reconocimiento de iris';
      default:
        return 'Usar biometría';
    }
  };

  const handleForgotPin = () => {
    Alert.alert(
      'PIN Olvidado',
      'Para recuperar tu PIN necesitas volver a iniciar sesión. Se cerrará tu sesión actual.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Cerrar sesión', 
          style: 'destructive',
          onPress: async () => {
            try {
              console.log('🔐 EnterPin: User forgot PIN - logging out...');
              const { default: useAuthStore } = await import('@/app/store/authStore');
              await useAuthStore.getState().logout();
              router.replace('/(public)/get-started');
            } catch (error) {
              console.error('🔐 EnterPin: Error during forgot PIN logout:', error);
              // Still navigate even if logout fails
              router.replace('/(public)/get-started');
            }
          }
        }
      ]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <Animated.View style={[styles.content, { opacity: fadeAnimation }]}>
          <ThemedText type="title" style={styles.title}>
            {isLockedOut ? 'Cuenta bloqueada' : 'Ingresa tu PIN'}
          </ThemedText>
          
          {isLockedOut ? (
            <ThemedText style={styles.subtitle}>
              Inténtalo de nuevo en {lockoutTime} segundos
            </ThemedText>
          ) : (
            <ThemedText style={styles.subtitle}>
              {showError ? 'PIN incorrecto. Inténtalo de nuevo' : 'Ingresa el código de 4 dígitos para continuar'}
            </ThemedText>
          )}

          <Animated.View style={{ transform: [{ translateX: shakeAnimation }] }}>
            <OTPInput 
              value={pin} 
              length={PIN_LENGTH}
              error={showError}
            />
          </Animated.View>
          
          {attempts > 0 && !isLockedOut && (
            <Animated.View style={styles.attemptsContainer}>
              <Ionicons 
                name="warning" 
                size={16} 
                color={errorColor} 
                style={styles.warningIcon}
              />
              <ThemedText style={[styles.attemptsText, { color: errorColor }]}>
                Intentos restantes: {MAX_ATTEMPTS - attempts}
              </ThemedText>
            </Animated.View>
          )}
        </Animated.View>

        <View style={styles.keypadContainer}>
          <NumericKeypad 
            onKeyPress={handleKeyPress} 
            onDelete={handleDelete}
            disabled={isLockedOut}
          />
          
          <ThemedButton
            title="Ingresar"
            type="primary"
            size="large"
            onPress={handleVerifyPin}
            loading={isLoading}
            disabled={isLoading || pin.length !== PIN_LENGTH || isLockedOut}
            style={styles.button}
          />
          
          {/* Enhanced Biometric option */}
          {isBiometricAvailable && !isLockedOut && (
            <TouchableOpacity 
              style={[styles.biometricButton, { borderColor: primaryColor }]}
              onPress={handleBiometricAuth}
              activeOpacity={0.7}
            >
              <View style={[styles.biometricIconContainer, { backgroundColor: primaryColor }]}>
                <Ionicons name={getBiometricIcon()} size={20} color="white" />
              </View>
              <ThemedText style={styles.biometricText}>
                {getBiometricText()}
              </ThemedText>
            </TouchableOpacity>
          )}
          
          {/* Forgot PIN */}
          <TouchableOpacity 
            style={styles.forgotButton}
            onPress={handleForgotPin}
          >
            <ThemedText type="link">¿Olvidaste tu PIN?</ThemedText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  title: {
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    textAlign: 'center',
    opacity: 0.7,
    marginBottom: 48,
    maxWidth: '85%',
  },
  keypadContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  button: {
    marginTop: 16,
  },
  attemptsText: {
    marginTop: 16,
    textAlign: 'center',
  },
  biometricButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginTop: 12,
    borderWidth: 1.5,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  biometricIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  biometricText: {
    fontSize: 16,
    fontWeight: '500',
  },
  forgotButton: {
    marginTop: 16,
    padding: 12,
    alignItems: 'center',
  },
  attemptsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    borderRadius: 8,
  },
  warningIcon: {
    marginRight: 6,
  },
}); 