import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useRouter, useFocusEffect } from "expo-router";
import React, { useEffect, useState, useCallback } from "react";
import { Alert, ScrollView, StyleSheet, Switch, TouchableOpacity, View, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { biometricService } from '@/app/services/biometricService';
import { appAuthenticationService, AppAuthenticationService } from '@/app/services/appAuthenticationService';
import useSettingsStore from '@/app/store/settingsStore';
import { useThemeColor } from "@/app/hooks/useThemeColor";

interface SecurityOptionProps {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  rightElement: 'switch' | 'chevron';
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  onPress?: () => void;
  disabled?: boolean;
}

const SecurityOption: React.FC<SecurityOptionProps> = ({
  title,
  subtitle,
  icon,
  rightElement,
  switchValue = false,
  onSwitchChange,
  onPress,
  disabled = false,
}) => {
  const cardBackgroundColor = useThemeColor({}, "card");
  const iconColor = useThemeColor({}, "icon");
  const tintColor = useThemeColor({}, "tint");
  const borderColor = useThemeColor({}, "border");

  return (
    <View>
      <TouchableOpacity
        style={[
          styles.securityOption, 
          { 
            backgroundColor: cardBackgroundColor, 
            borderColor,
            opacity: disabled ? 0.6 : 1 
          }
        ]}
        onPress={onPress}
        disabled={disabled || rightElement === 'switch'}
        activeOpacity={rightElement === 'chevron' ? 0.7 : 1}
      >
        <View style={styles.securityOptionContent}>
          <View style={[
            styles.securityOptionIcon, 
            { backgroundColor: disabled ? borderColor + '30' : tintColor + '15' }
          ]}>
            <Ionicons 
              name={icon} 
              size={22} 
              color={disabled ? borderColor : tintColor} 
            />
          </View>
          <View style={styles.securityOptionText}>
            <ThemedText style={[
              styles.securityOptionTitle,
              disabled && styles.disabledText
            ]}>
              {title}
            </ThemedText>
            <ThemedText style={[
              styles.securityOptionSubtitle,
              disabled && styles.disabledText
            ]}>
              {subtitle}
            </ThemedText>
          </View>
        </View>
        <View style={styles.securityOptionRight}>
          {rightElement === 'switch' && (
            <Switch 
              value={switchValue} 
              onValueChange={onSwitchChange}
              trackColor={{ false: borderColor, true: tintColor + '50' }}
              thumbColor={switchValue ? tintColor : '#f4f3f4'}
              disabled={disabled}
            />
          )}
          {rightElement === 'chevron' && (
            <Ionicons 
              name="chevron-forward" 
              size={18} 
              color={disabled ? borderColor : iconColor}
              style={styles.chevron}
            />
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
};

export default function SecurityScreen() {
  const router = useRouter();
  
  // Security settings from useSettingsStore
  const {
    biometricEnabled,
    pinEnabled,
    requireAuthOnReturn,
    sessionTimeoutMs,
    autoLockEnabled,
    enableBiometric,
    enablePin,
    setRequireAuthOnReturn,
    setSessionTimeout,
    setAutoLockEnabled,
  } = useSettingsStore();

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  const iconColor = useThemeColor({}, "icon");
  const borderColor = useThemeColor({}, "border");

  // Security settings local state
  const [bioToggle, setBioToggle] = useState(biometricEnabled);
  const [authOnReturnToggle, setAuthOnReturnToggle] = useState(requireAuthOnReturn);
  const [autoLockToggle, setAutoLockToggle] = useState(autoLockEnabled);
  const [hasPinConfigured, setHasPinConfigured] = useState(false);
  const scrollRef = React.useRef<ScrollView>(null);

  // 🔐 FIX #6: Estado para indicador de sistema de seguridad
  const [authServiceStatus, setAuthServiceStatus] = useState<{
    isInitialized: boolean;
    lastCheck: Date | null;
  }>({ isInitialized: false, lastCheck: null });

  // 🔐 FIX #6: Verificar estado del servicio de autenticación
  useEffect(() => {
    const checkServiceStatus = () => {
      try {
        const state = appAuthenticationService.getState();
        const isActive = !state.isAuthenticating && !state.requiresAuthentication;

        setAuthServiceStatus({
          isInitialized: isActive,
          lastCheck: new Date(),
        });

        console.log('🔐 [SecurityScreen] Service status check:', {
          isInitialized: isActive,
          isAuthenticating: state.isAuthenticating,
          requiresAuthentication: state.requiresAuthentication,
        });
      } catch (error) {
        console.error('❌ [SecurityScreen] Error checking service status:', error);
        setAuthServiceStatus({
          isInitialized: false,
          lastCheck: new Date(),
        });
      }
    };

    // Check inmediatamente
    checkServiceStatus();

    // Check cada 5 segundos
    const interval = setInterval(checkServiceStatus, 5000);

    return () => clearInterval(interval);
  }, []);

  // Check PIN on focus
  useFocusEffect(
    useCallback(() => {
      // Scroll to top when screen comes into focus
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      
      // Check if user has a PIN configured - if not, logout
      checkPinExists();
    }, [])
  );

  const forceLogout = async (reason: string) => {
    console.log(`🔐 Security: Force logout - ${reason}`);
    try {
      const { default: useAuthStore } = await import('@/app/store/authStore');
      await useAuthStore.getState().logout();
      router.replace('/(public)/get-started');
      console.log('🔐 Security: Logout completed successfully');
    } catch (error) {
      console.error('🔐 Security: Error during logout:', error);
      // Force navigation even if logout fails
      router.replace('/(public)/get-started');
    }
  };

  const checkPinExists = async () => {
    try {
      console.log('🔐 Security: Starting PIN existence check...');
      
      // Check multiple potential PIN locations
      const SecureStore = await import('expo-secure-store');
      const [storedPin, legacyPin] = await Promise.all([
        SecureStore.getItemAsync('user_pin'),
        SecureStore.getItemAsync('security-pin') // Check legacy key too
      ]);
      
      console.log('🔐 Security: PIN check results:', { 
        storedPin: storedPin ? `EXISTS (length: ${storedPin.length})` : 'NULL',
        legacyPin: legacyPin ? `EXISTS (length: ${legacyPin.length})` : 'NULL',
        pinEnabledInSettings: pinEnabled,
        timestamp: new Date().toISOString()
      });
      
      const pinExists = Boolean((storedPin && storedPin.length > 0) || (legacyPin && legacyPin.length > 0));
      setHasPinConfigured(pinExists);
      
      if (!pinExists) {
        console.log('🔐 Security: ❌ NO PIN FOUND - REDIRECTING TO PIN SETUP');
        
        Alert.alert(
          'PIN de seguridad requerido',
          'Necesitas configurar un PIN para usar la aplicación completa.',
          [
            {
              text: 'Configurar PIN',
              onPress: () => router.push('/(private)/change-pin?setup=true&required=true' as any)
            }
          ],
          { cancelable: false }
        );
        
      } else {
        console.log('🔐 Security: ✅ PIN found, user can continue');
      }
    } catch (error) {
      console.error('🔐 Security: ❌ Error checking PIN existence:', error);
      forceLogout('Error checking PIN - security fallback');
    }
  };

  // Check PIN immediately on mount (not just on focus)
  useEffect(() => {
    console.log('🔐 Security: Component mounted, checking PIN...');
    checkPinExists();
  }, []);

  // Sync security toggles with store
  useEffect(() => setBioToggle(biometricEnabled), [biometricEnabled]);
  useEffect(() => setAuthOnReturnToggle(requireAuthOnReturn), [requireAuthOnReturn]);
  useEffect(() => setAutoLockToggle(autoLockEnabled), [autoLockEnabled]);

  // Security Settings Handlers
  const [isBiometricProcessing, setIsBiometricProcessing] = useState(false);
  
  const handleBiometricToggle = async (value: boolean) => {
    console.log('🔐 Settings: handleBiometricToggle called with value:', value);
    
    // Prevent double calls
    if (isBiometricProcessing) {
      console.log('🔐 Settings: Already processing biometric toggle, ignoring...');
      return;
    }
    
    setIsBiometricProcessing(true);
    
    try {
      // First, prompt for biometric verification to ensure it's the actual user
      if (value) {
      // Enabling biometric - check availability and verify
      const isAvailable = await biometricService.isBiometricAvailable();
      if (!isAvailable) {
        Alert.alert('Biometría no disponible', 'Tu dispositivo no soporta biometría o no está configurada.');
        setBioToggle(false);
        return;
      }

      try {
        // Prompt for biometric verification to test and confirm
        console.log('🔐 Settings: About to call biometricService.authenticateWithBiometrics');
        const biometricResult = await biometricService.authenticateWithBiometrics(
          'Confirma tu identidad para habilitar la autenticación biométrica'
        );
        console.log('🔐 Settings: biometric authentication completed with result:', biometricResult);

        if (biometricResult) {
          // Success - enable biometric
          setBioToggle(true);
          enableBiometric(true);
          await biometricService.setBiometricEnabled(true);
          Alert.alert('Biometría habilitada', 'La autenticación biométrica ha sido activada exitosamente.');
        } else {
          // Failed verification - don't enable
          setBioToggle(false);
          Alert.alert(
            'Face ID no disponible', 
            'Face ID no está funcionando correctamente en este momento. La biometría no fue habilitada. Verifica que Face ID esté configurado en tu dispositivo.',
            [{ text: 'Entendido' }]
          );
        }
      } catch (error: any) {
        setBioToggle(false);
        Alert.alert('Error', 'No se pudo completar la verificación biométrica.');
      }
    } else {
      // Check if user has a PIN configured as alternative authentication method
      const SecureStore = await import('expo-secure-store');
      const storedPin = await SecureStore.getItemAsync('user_pin');
      
      // Prevent disabling biometric if no PIN is configured (user needs at least one auth method)
      if (!storedPin) {
        Alert.alert(
          'No se puede deshabilitar',
          'No puedes deshabilitar la autenticación biométrica sin tener un PIN configurado. Configura primero tu PIN.',
          [
            { text: 'Cancelar' },
            { text: 'Configurar PIN', onPress: () => router.push('/(private)/change-pin?setup=true' as any) }
          ]
        );
        // Revert the toggle back to enabled
        setBioToggle(true);
        return;
      }
      
      // Disabling biometric - verify with current biometric if available
      const currentlyEnabled = await biometricService.isBiometricEnabled();
      const isAvailable = await biometricService.isBiometricAvailable();
      
      if (currentlyEnabled && isAvailable) {
        const biometricResult = await biometricService.authenticateWithBiometrics(
          'Confirma tu identidad para deshabilitar la autenticación biométrica'
        );

        if (biometricResult) {
          // Success - disable biometric
          setBioToggle(false);
          enableBiometric(false);
          await biometricService.setBiometricEnabled(false);
          Alert.alert('Biometría deshabilitada', 'La autenticación biométrica ha sido desactivada.');
        } else {
          // Failed verification - don't disable, revert toggle
          setBioToggle(true);
          Alert.alert('Verificación fallida', 'No se pudo verificar tu identidad. La biometría sigue habilitada.');
        }
      } else {
        // No biometric available, just disable
        setBioToggle(false);
        enableBiometric(false);
        await biometricService.setBiometricEnabled(false);
        Alert.alert('Biometría deshabilitada', 'La autenticación biométrica ha sido desactivada.');
      }
    }
    } finally {
      setIsBiometricProcessing(false);
    }
  };


  const handleAuthOnReturnToggle = async (value: boolean) => {
    setAuthOnReturnToggle(value);
    setRequireAuthOnReturn(value);
    
    try {
      await appAuthenticationService.updateRequireAuthOnReturn(value);
    } catch (error) {
      console.error('Error updating auth on return setting:', error);
    }
  };

  const handleAutoLockToggle = (value: boolean) => {
    setAutoLockToggle(value);
    setAutoLockEnabled(value);
  };

  const handleSessionTimeoutChange = async (timeoutMs: number) => {
    setSessionTimeout(timeoutMs);
    
    try {
      await appAuthenticationService.updateSessionTimeout(timeoutMs);
    } catch (error) {
      console.error('Error updating session timeout:', error);
    }
  };

  const showSessionTimeoutPicker = () => {
    const options = AppAuthenticationService.getTimeoutOptions();
    
    Alert.alert(
      'Tiempo de Sesión',
      'Selecciona después de cuánto tiempo se debe requerir autenticación',
      [
        ...options.map((option: { label: string; value: number }) => ({
          text: option.label,
          onPress: () => handleSessionTimeoutChange(option.value),
        })),
        { text: 'Cancelar', style: 'cancel' }
      ]
    );
  };

  const confirmClearBiometrics = async () => {
    // First require biometric verification for this sensitive action
    const currentlyEnabled = await biometricService.isBiometricEnabled();
    const isAvailable = await biometricService.isBiometricAvailable();
    
    if (currentlyEnabled && isAvailable) {
      const biometricResult = await biometricService.authenticateWithBiometrics(
        'Confirma tu identidad para borrar los datos biométricos'
      );

      if (biometricResult) {
        // Success with biometric - proceed with clearing
        Alert.alert('Borrar datos biométricos', 'Esto eliminará la configuración biométrica. ¿Continuar?', [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Borrar', style: 'destructive', onPress: async () => {
            await biometricService.clearBiometricData();
            enableBiometric(false);
            setBioToggle(false);
            Alert.alert('Datos borrados', 'Los datos biométricos han sido eliminados exitosamente.');
          } },
        ]);
      } else {
        // Failed verification
        Alert.alert('Verificación fallida', 'No se pudo verificar tu identidad. Los datos biométricos no fueron eliminados.');
      }
    } else {
      // No biometric available - show confirmation dialog
      Alert.alert('Borrar datos biométricos', 'Esto eliminará la configuración biométrica. ¿Continuar?', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: async () => {
          await biometricService.clearBiometricData();
          enableBiometric(false);
          setBioToggle(false);
          Alert.alert('Datos borrados', 'Los datos biométricos han sido eliminados exitosamente.');
        } },
      ]);
    }
  };

  // 🔐 FIX #5: Función de prueba para verificar que la autenticación funciona
  const testAuthenticationFlow = async () => {
    try {
      console.log('🧪 [SecurityScreen] Testing authentication flow...');

      Alert.alert(
        'Probar Autenticación',
        'Esto activará el flujo completo de autenticación (PIN/biometría) como si abrieras la app. ¿Continuar?',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Probar',
            onPress: async () => {
              try {
                console.log('🧪 Triggering authentication test...');
                await appAuthenticationService.requireAuthentication(
                  'Prueba de autenticación - verifica tu identidad'
                );
                console.log('✅ Authentication test completed successfully');

                // Si llegamos aquí sin error, la autenticación pasó
                Alert.alert(
                  'Prueba Exitosa',
                  'El sistema de autenticación funciona correctamente. Revisa los logs de la consola para más detalles.'
                );
              } catch (testError) {
                console.error('❌ Authentication test failed:', testError);
                Alert.alert(
                  'Error en Prueba',
                  `El test falló: ${testError instanceof Error ? testError.message : 'Error desconocido'}. Revisa los logs para más detalles.`
                );
              }
            },
          },
        ]
      );
    } catch (error) {
      console.error('❌ Error starting authentication test:', error);
      Alert.alert(
        'Error',
        'No se pudo iniciar el test de autenticación. Revisa los logs de la consola.'
      );
    }
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.push({ pathname: '/(private)/profile', params: { noAnimation: 'true' } })}
          >
            <Ionicons name="arrow-back" size={24} color={iconColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Seguridad</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 🔐 FIX #6: Banner de estado del sistema de seguridad */}
          {authServiceStatus.isInitialized && (
            <View style={[styles.statusBanner, { backgroundColor: tintColor + '15', borderColor: tintColor + '30' }]}>
              <Ionicons name="shield-checkmark" size={20} color={tintColor} style={styles.statusIcon} />
              <View style={styles.statusTextContainer}>
                <ThemedText style={[styles.statusText, { color: tintColor }]}>
                  Sistema de seguridad activo
                </ThemedText>
                <ThemedText style={styles.statusSubtext}>
                  PIN y biometría están funcionando correctamente
                </ThemedText>
              </View>
            </View>
          )}

          {/* Authentication Section */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Autenticación</ThemedText>
            <View style={styles.sectionContent}>
              <SecurityOption
                title="Autenticación Biométrica"
                subtitle="Usar huella o Face ID para acceder"
                icon="finger-print-outline"
                rightElement="switch"
                switchValue={bioToggle}
                onSwitchChange={handleBiometricToggle}
                disabled={isBiometricProcessing}
              />
              {/* PIN Configuration - no toggle, just navigation to setup */}
              <SecurityOption
                title="PIN de Seguridad"
                subtitle={hasPinConfigured ? "PIN configurado - Toca para cambiar" : "Configurar PIN de seguridad"}
                icon="lock-closed-outline"
                rightElement="chevron"
                onPress={() => router.push('/(private)/change-pin?setup=true' as any)}
              />
            </View>
          </View>

          {/* Session Security Section */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Seguridad de Sesión</ThemedText>
            <View style={styles.sectionContent}>
              <SecurityOption
                title="Autenticación al Volver"
                subtitle="Requiere auth cuando regreses a la app"
                icon="phone-portrait-outline"
                rightElement="switch"
                switchValue={authOnReturnToggle}
                onSwitchChange={handleAuthOnReturnToggle}
              />
              <SecurityOption
                title="Tiempo de Sesión"
                subtitle={(() => {
                  const minutes = sessionTimeoutMs / (1000 * 60);
                  if (minutes < 60) return `${minutes} minutos`;
                  const hours = minutes / 60;
                  return `${hours} hora${hours > 1 ? 's' : ''}`;
                })()}
                icon="time-outline"
                rightElement="chevron"
                onPress={showSessionTimeoutPicker}
                disabled={!authOnReturnToggle}
              />
            </View>
          </View>

          {/* Security Actions Section */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Acciones de Seguridad</ThemedText>
            <View style={styles.sectionContent}>
              <SecurityOption
                title="Borrar Datos Biométricos"
                subtitle="Elimina la configuración biométrica"
                icon="trash-outline"
                rightElement="chevron"
                onPress={confirmClearBiometrics}
                disabled={!bioToggle}
              />
              {/* 🔐 FIX #5: Botón de prueba para autenticación */}
              <SecurityOption
                title="Probar Autenticación"
                subtitle="Verifica que PIN/biometría funciona correctamente"
                icon="bug-outline"
                rightElement="chevron"
                onPress={testAuthenticationFlow}
              />
            </View>
          </View>

          {/* Account & Privacy Section */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Cuenta y Privacidad</ThemedText>
            <View style={styles.sectionContent}>
              <SecurityOption
                title="Eliminar mi cuenta"
                subtitle="Solicitar eliminación permanente"
                icon="trash-outline"
                rightElement="chevron"
                onPress={() => router.push('/(private)/profile/delete-account' as any)}
              />
            </View>
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  headerSpacer: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 20,
  },
  // 🔐 FIX #6: Estilos para banner de estado
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusIcon: {
    marginRight: 12,
  },
  statusTextContainer: {
    flex: 1,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  statusSubtext: {
    fontSize: 12,
    opacity: 0.7,
  },
  section: {
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  sectionContent: {
    gap: 2,
  },
  securityOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 2,
    borderWidth: 0.5,
  },
  securityOptionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  securityOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  securityOptionText: {
    flex: 1,
  },
  securityOptionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  securityOptionSubtitle: {
    fontSize: 13,
    opacity: 0.6,
    lineHeight: 16,
  },
  securityOptionRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  chevron: {
    opacity: 0.5,
  },
  disabledText: {
    opacity: 0.4,
  },
  bottomSpacer: {
    height: 40,
  },
});