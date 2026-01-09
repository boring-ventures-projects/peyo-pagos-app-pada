import { UserTagDisplay } from "@/app/components/profile/UserTagDisplay";
import { ProfileInfoRow } from "@/app/components/ProfileInfoRow";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { ThemeSelector } from "@/app/components/ThemeSelector";
import { UserAvatar } from "@/app/components/UserAvatar";
import LogoutErrorBoundary from "@/app/components/LogoutErrorBoundary";
import { CreateWalletModal } from "@/app/components/wallet/CreateWalletModal";
import { useBridgeRefreshOnScreen } from "@/app/hooks/useBridgeAutoRefresh";
import { kycService } from "@/app/services/kycService";
import { useBridgeStore } from "@/app/store";
import { useAuthStore, emergencyLogout } from "@/app/store/authStore";
import { Wallet } from "@/app/types/WalletTypes";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, View, Switch, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { appAuthenticationService, AppAuthenticationService } from '@/app/services/appAuthenticationService';
import { biometricService } from '@/app/services/biometricService';
import useSettingsStore from '@/app/store/settingsStore';
import { useThemeColor } from "@/app/hooks/useThemeColor";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, isAuthenticated, userTag, loadUserTag } =
    useAuthStore();
  const {
    bridgeCustomerId,
    isInitialized,
    isLoading: bridgeLoading,
    integrationError,
  } = useBridgeStore();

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

  // 💳 Use wallets from authStore instead of local state
  const {
    wallets: userWallets,
    walletsLoading,
    walletsError,
    loadUserWallets: authLoadUserWallets,
    syncWallets: authSyncWallets,
  } = useAuthStore();

  // Theme colors
  const cardBackgroundColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const iconColor = useThemeColor({}, "icon");
  const tintColor = useThemeColor({}, "tint");

  const [bridgeProgress, setBridgeProgress] = useState<
    "idle" | "in_progress" | "success" | "error"
  >("idle");
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUserTag, setIsLoadingUserTag] = useState(false);
  const [showCreateWalletModal, setShowCreateWalletModal] = useState(false);
  
  // Security settings local state
  const [bioToggle, setBioToggle] = useState(biometricEnabled);
  const [pinToggle, setPinToggle] = useState(pinEnabled);
  const [authOnReturnToggle, setAuthOnReturnToggle] = useState(requireAuthOnReturn);
  const [autoLockToggle, setAutoLockToggle] = useState(autoLockEnabled);

  // Sync security toggles with store
  useEffect(() => setBioToggle(biometricEnabled), [biometricEnabled]);
  useEffect(() => setPinToggle(pinEnabled), [pinEnabled]);
  useEffect(() => setAuthOnReturnToggle(requireAuthOnReturn), [requireAuthOnReturn]);
  useEffect(() => setAutoLockToggle(autoLockEnabled), [autoLockEnabled]);

  // Auto-refresh Bridge status on profile screen
  useBridgeRefreshOnScreen("profile");

  // Early return if not authenticated
  if (!isAuthenticated || !user) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.centerContainer}>
            <ThemedText>Redirigiendo...</ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // Add ref to track logout state and prevent navigation races
  const isLoggingOutRef = React.useRef(false);

  // Redirect if not authenticated (but not during logout)
  useEffect(() => {
    if (!isAuthenticated || !user) {
      // Don't redirect if we're in the middle of a logout process
      if (isLoggingOutRef.current) {
        console.log('🚪 Profile: Skipping navigation - logout in progress');
        return;
      }
      
      // Add a small delay to prevent race conditions
      const timeoutId = setTimeout(() => {
        const currentAuthState = useAuthStore.getState();
        if (!currentAuthState.isAuthenticated && !isLoggingOutRef.current) {
          console.log('🔄 Profile: Redirecting to get-started due to auth state change');
          router.replace("/(public)/get-started");
        }
      }, 300);
      
      return () => clearTimeout(timeoutId);
    }
  }, [isAuthenticated, user, router]);

  // Load user tag if not available
  useEffect(() => {
    const loadUserTagIfNeeded = async () => {
      if (isAuthenticated && user && !userTag) {
        console.log("🏷️ User tag not loaded, fetching from database...");
        setIsLoadingUserTag(true);
        try {
          await loadUserTag();
        } catch (error) {
          console.error("❌ Error loading user tag:", error);
        } finally {
          setIsLoadingUserTag(false);
        }
      }
    };

    loadUserTagIfNeeded();
  }, [isAuthenticated, user, userTag, loadUserTag]);

  // Load user wallets using authStore
  const loadUserWallets = async () => {
    if (!user?.id) return;
    console.log("💳 Loading wallets for user via authStore:", user.id);
    await authLoadUserWallets();
  };

  // Sync wallets from Bridge using authStore
  const syncWallets = async () => {
    if (!user?.id || !bridgeCustomerId) {
      Alert.alert(
        "Sync Not Available",
        "Bridge customer ID not found. Please complete KYC first.",
        [{ text: "OK" }]
      );
      return;
    }

    console.log("🔄 Syncing wallets from Bridge via authStore...");
    const result = await authSyncWallets();

    if (result.success) {
      Alert.alert(
        "Wallets Synchronized",
        `Successfully synced ${result.syncedCount} wallet${
          result.syncedCount !== 1 ? "s" : ""
        }${result.createdCount > 0 ? ` (${result.createdCount} new)` : ""}.`,
        [{ text: "Great!" }]
      );
    } else {
      Alert.alert(
        "Sync Failed",
        result.errors.length > 0
          ? result.errors.join(", ")
          : "Unknown error occurred.",
        [{ text: "OK" }]
      );
    }
  };

  // Handle wallet creation success
  const handleWalletCreated = async (wallet: Wallet) => {
    console.log("✅ New wallet created:", wallet.id);
    await authLoadUserWallets();
  };

  // Load wallets when component mounts or user changes
  useEffect(() => {
    if (isAuthenticated && user?.id && !walletsLoading) {
      if (!userWallets || userWallets.length === 0) {
        authLoadUserWallets();
      }
    }
  }, [isAuthenticated, user?.id]);

  const handleLogout = async () => {
    // Prevent double logout calls
    if (isLoggingOutRef.current || isLoading) {
      console.log('🚪 Profile: Logout already in progress, ignoring...');
      return;
    }

    isLoggingOutRef.current = true;
    setIsLoading(true);
    
    try {
      console.log('🚪 Profile: Starting comprehensive logout process...');
      
      // Step 1: Show user feedback
      Alert.alert(
        "Cerrando Sesión", 
        "Cerrando tu sesión de forma segura...", 
        [], 
        { cancelable: false }
      );
      
      // Step 2: Call the logout function with timeout protection
      const logoutPromise = useAuthStore.getState().logout();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Logout timeout')), 10000)
      );
      
      await Promise.race([logoutPromise, timeoutPromise]);
      console.log('✅ Profile: Logout completed successfully');
      
      // Step 3: Navigate to get-started screen with proper Expo Router navigation
      try {
        // Use replace to navigate to get-started screen and clear navigation stack
        router.replace("/(public)/get-started");
        console.log('✅ Profile: Navigation to get-started completed');
      } catch (navError) {
        console.error('⚠️ Profile: Navigation error, trying alternative approach:', navError);
        // Fallback: use setTimeout to ensure navigation happens after state updates
        setTimeout(() => {
          try {
            router.replace("/(public)/get-started");
          } catch (fallbackError) {
            console.error('⚠️ Profile: Fallback navigation also failed:', fallbackError);
            // Last resort: try push navigation
            router.push("/(public)/get-started");
          }
        }, 100);
      }
      
    } catch (error) {
      console.error("💥 Profile: Error during logout:", error);
      isLoggingOutRef.current = false;
      setIsLoading(false);
      
      // Show user-friendly error
      Alert.alert(
        "Error al Cerrar Sesión", 
        "Hubo un problema cerrando tu sesión. ¿Deseas intentar de nuevo o forzar el cierre?",
        [
          { 
            text: "Intentar de Nuevo", 
            onPress: () => {
              setTimeout(() => handleLogout(), 500);
            }
          },
          { 
            text: "Forzar Cierre", 
            style: "destructive",
            onPress: () => forceLogout()
          },
          { text: "Cancelar", style: "cancel" }
        ]
      );
    }
  };

  // Emergency logout fallback
  const forceLogout = async () => {
    try {
      console.log('🚨 Profile: Forcing emergency logout...');
      isLoggingOutRef.current = true;
      setIsLoading(true);
      
      // Use the centralized emergency logout function
      emergencyLogout();
      
      // Also clear AsyncStorage/SecureStore directly
      await Promise.allSettled([
        import('@/app/services/authService').then(module => {
          return module.authService.signOut();
        })
      ]);
      
      // Small delay then force navigation
      setTimeout(() => {
        try {
          router.replace("/(public)/get-started");
          console.log('✅ Profile: Emergency logout completed');
        } catch (navError) {
          console.error('⚠️ Profile: Emergency navigation failed:', navError);
          // Try alternative navigation
          router.push("/(public)/get-started");
        }
      }, 100);
      
    } catch (forceError) {
      console.error('💥 Profile: Emergency logout failed:', forceError);
      Alert.alert(
        "Error Crítico", 
        "No se pudo cerrar la sesión. Por favor reinicia la aplicación.",
        [{ text: "OK", onPress: () => {
          // Last resort: clear just the critical auth state
          emergencyLogout();
          router.replace("/(public)/get-started");
        } }]
      );
    }
  };

  const handleEditProfile = () => {
    router.push("/(private)/edit-profile");
  };

  const handleViewWallets = () => {
    Alert.alert(
      "Bridge Wallets",
      "Función de wallets Bridge será implementada próximamente"
    );
  };

  // Security Settings Handlers
  const handleBiometricToggle = async (value: boolean) => {
    setBioToggle(value);
    enableBiometric(value);

    if (value) {
      const isAvailable = await biometricService.isBiometricAvailable();
      if (!isAvailable) {
        Alert.alert('Biometría no disponible', 'Tu dispositivo no soporta biometría o no está configurada.');
        enableBiometric(false);
        setBioToggle(false);
        return;
      }
      await biometricService.setBiometricEnabled(true);
    } else {
      await biometricService.setBiometricEnabled(false);
    }
  };

  const handlePinToggle = (value: boolean) => {
    if (value) {
      // If enabling PIN, navigate to setup flow
      router.push('/(private)/change-pin?setup=true' as any);
    } else {
      Alert.alert('Deshabilitar PIN', '¿Estás seguro que deseas deshabilitar el PIN?', [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Deshabilitar', style: 'destructive', onPress: () => {
            enablePin(false);
            setPinToggle(false);
          }
        }
      ]);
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

  const confirmClearBiometrics = () => {
    Alert.alert('Borrar datos biométricos', 'Esto eliminará la configuración biométrica. ¿Continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: async () => {
        await biometricService.clearBiometricData();
        enableBiometric(false);
        setBioToggle(false);
      } },
    ]);
  };

  // Handler para iniciar/reintentar Bridge integration
  const handleBridgeSetup = async () => {
    setBridgeProgress("in_progress");
    setBridgeError(null);
    try {
      const { user } = useAuthStore.getState();
      if (!user) throw new Error("No user found");
      const result = await kycService.forceRetryBridgeIntegration();
      if (result.success) {
        setBridgeProgress("success");
      } else {
        setBridgeProgress("error");
        setBridgeError(result.error || "Error desconocido");
      }
    } catch (err) {
      setBridgeProgress("error");
      setBridgeError(err instanceof Error ? err.message : "Error desconocido");
    }
  };

  // Safe string helpers to prevent undefined errors
  const getDisplayName = () => {
    const firstName = profile?.first_name || "";
    const lastName = profile?.last_name || "";
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || "Usuario";
  };

  const getUserEmail = () => {
    return user?.email || "No especificado";
  };

  return (
    <LogoutErrorBoundary>
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* User Avatar and Name Section */}
          <View style={styles.avatarContainer}>
            <UserAvatar imageUrl={profile?.avatar_url} size={100} />

            <ThemedText type="title" style={styles.displayName}>
              {getDisplayName()}
            </ThemedText>

            <ThemedText style={styles.email}>{getUserEmail()}</ThemedText>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <ThemedButton
              title="Editar Perfil"
              type="outline"
              onPress={handleEditProfile}
              style={styles.actionButton}
            />
          </View>

          {/* Profile Information */}
          <View style={styles.sectionContainer}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Información Personal
            </ThemedText>

            <View style={[styles.infoCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ProfileInfoRow
                label="Nombre"
                value={profile?.first_name || "No especificado"}
                icon="person-outline"
              />
              <ProfileInfoRow
                label="Apellido"
                value={profile?.last_name || "No especificado"}
                icon="people-outline"
              />
              <ProfileInfoRow
                label="Email"
                value={getUserEmail()}
                icon="mail-outline"
              />
            </View>
          </View>

          {/* Security & Privacy Section */}
          <View style={styles.sectionContainer}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Seguridad y Privacidad
            </ThemedText>

            <View style={[styles.securityCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
              {/* Biometric Toggle */}
              <View style={styles.securityRow}>
                <View style={styles.securityRowContent}>
                  <View style={[styles.securityIconContainer, { backgroundColor: tintColor + '15' }]}>
                    <Ionicons name="finger-print" size={22} color={tintColor} />
                  </View>
                  <View style={styles.securityTextContainer}>
                    <ThemedText style={styles.securityLabel}>Autenticación Biométrica</ThemedText>
                    <ThemedText style={styles.securityDescription}>
                      Usar huella o Face ID para acceder
                    </ThemedText>
                  </View>
                </View>
                <Switch 
                  value={bioToggle} 
                  onValueChange={handleBiometricToggle}
                  trackColor={{ false: borderColor, true: tintColor + '50' }}
                  thumbColor={bioToggle ? tintColor : '#f4f3f4'}
                />
              </View>

              <View style={[styles.securityDivider, { backgroundColor: borderColor }]} />

              {/* PIN Toggle */}
              <View style={styles.securityRow}>
                <View style={styles.securityRowContent}>
                  <View style={[styles.securityIconContainer, { backgroundColor: tintColor + '15' }]}>
                    <Ionicons name="lock-closed" size={22} color={tintColor} />
                  </View>
                  <View style={styles.securityTextContainer}>
                    <ThemedText style={styles.securityLabel}>PIN de Seguridad</ThemedText>
                    <ThemedText style={styles.securityDescription}>
                      Código de acceso personalizado
                    </ThemedText>
                  </View>
                </View>
                <Switch 
                  value={pinToggle} 
                  onValueChange={handlePinToggle}
                  trackColor={{ false: borderColor, true: tintColor + '50' }}
                  thumbColor={pinToggle ? tintColor : '#f4f3f4'}
                />
              </View>

              <View style={[styles.securityDivider, { backgroundColor: borderColor }]} />

              {/* Auth on Return */}
              <View style={styles.securityRow}>
                <View style={styles.securityRowContent}>
                  <View style={[styles.securityIconContainer, { backgroundColor: tintColor + '15' }]}>
                    <Ionicons name="phone-portrait" size={22} color={tintColor} />
                  </View>
                  <View style={styles.securityTextContainer}>
                    <ThemedText style={styles.securityLabel}>Autenticación al Volver</ThemedText>
                    <ThemedText style={styles.securityDescription}>
                      Requiere auth cuando regreses a la app
                    </ThemedText>
                  </View>
                </View>
                <Switch 
                  value={authOnReturnToggle} 
                  onValueChange={handleAuthOnReturnToggle}
                  trackColor={{ false: borderColor, true: tintColor + '50' }}
                  thumbColor={authOnReturnToggle ? tintColor : '#f4f3f4'}
                />
              </View>

              <View style={[styles.securityDivider, { backgroundColor: borderColor }]} />

              {/* Session Timeout */}
              <TouchableOpacity 
                style={styles.securityRow} 
                onPress={showSessionTimeoutPicker} 
                disabled={!authOnReturnToggle}
              >
                <View style={styles.securityRowContent}>
                  <View style={[styles.securityIconContainer, { 
                    backgroundColor: !authOnReturnToggle ? borderColor + '30' : tintColor + '15' 
                  }]}>
                    <Ionicons 
                      name="time" 
                      size={22} 
                      color={!authOnReturnToggle ? borderColor : tintColor} 
                    />
                  </View>
                  <View style={styles.securityTextContainer}>
                    <ThemedText style={[
                      styles.securityLabel, 
                      !authOnReturnToggle && styles.disabledText
                    ]}>
                      Tiempo de Sesión
                    </ThemedText>
                    <ThemedText style={[
                      styles.securityDescription,
                      !authOnReturnToggle && styles.disabledText
                    ]}>
                      {(() => {
                        const minutes = sessionTimeoutMs / (1000 * 60);
                        if (minutes < 60) return `${minutes} minutos`;
                        const hours = minutes / 60;
                        return `${hours} hora${hours > 1 ? 's' : ''}`;
                      })()}
                    </ThemedText>
                  </View>
                </View>
                <Ionicons 
                  name="chevron-forward" 
                  size={20} 
                  color={!authOnReturnToggle ? borderColor : iconColor}
                  style={styles.chevronIcon}
                />
              </TouchableOpacity>

              <View style={[styles.securityDivider, { backgroundColor: borderColor }]} />

              {/* Auto Lock */}
              <View style={styles.securityRow}>
                <View style={styles.securityRowContent}>
                  <View style={[styles.securityIconContainer, { backgroundColor: tintColor + '15' }]}>
                    <Ionicons name="lock-open" size={22} color={tintColor} />
                  </View>
                  <View style={styles.securityTextContainer}>
                    <ThemedText style={styles.securityLabel}>Bloqueo Automático</ThemedText>
                    <ThemedText style={styles.securityDescription}>
                      Bloquea al pasar a segundo plano
                    </ThemedText>
                  </View>
                </View>
                <Switch 
                  value={autoLockToggle} 
                  onValueChange={handleAutoLockToggle}
                  trackColor={{ false: borderColor, true: tintColor + '50' }}
                  thumbColor={autoLockToggle ? tintColor : '#f4f3f4'}
                />
              </View>
            </View>

            {/* Security Action Buttons */}
            <View style={styles.securityActionsContainer}>
              <ThemedButton
                title="Cambiar PIN"
                onPress={() => router.push('/(private)/change-pin' as any)}
                type="outline"
                style={[styles.securityActionButton, { opacity: pinEnabled ? 1 : 0.5 }]}
                disabled={!pinEnabled}
              />
              <ThemedButton
                title="Borrar Datos Biométricos"
                onPress={confirmClearBiometrics}
                type="outline"
                style={[styles.securityActionButton, { opacity: bioToggle ? 1 : 0.5 }]}
                disabled={!bioToggle}
              />
            </View>
          </View>

          {/* User Tag Section */}
          <View style={styles.sectionContainer}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Mi Código de Usuario
            </ThemedText>

            <View style={[styles.infoCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
              {userTag ? (
                <UserTagDisplay
                  userTag={userTag}
                  isLoading={isLoadingUserTag}
                  size="medium"
                  showCopyButton={true}
                />
              ) : (
                <ThemedText style={styles.noDataText}>
                  {isLoadingUserTag ? "Cargando..." : "Código no disponible"}
                </ThemedText>
              )}
            </View>
          </View>

          {/* Preferences Section */}
          <View style={styles.sectionContainer}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Preferencias
            </ThemedText>

            <View style={[styles.infoCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <View style={styles.preferenceRow}>
                <View style={styles.preferenceIconContainer}>
                  <Ionicons name="color-palette-outline" size={20} color={iconColor} />
                </View>
                <View style={styles.preferenceContent}>
                  <ThemedText style={styles.preferenceLabel}>Tema</ThemedText>
                  <ThemeSelector />
                </View>
              </View>
              
              <View style={[styles.securityDivider, { backgroundColor: borderColor }]} />
              
              <ProfileInfoRow
                label="Notificaciones"
                value="Activadas"
                icon="notifications-outline"
              />
              
              <View style={[styles.securityDivider, { backgroundColor: borderColor }]} />
              
              <ProfileInfoRow
                label="Idioma"
                value="Español"
                icon="language-outline"
              />
            </View>
          </View>

          {/* Developer Section */}
          {/* <View style={styles.sectionContainer}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Desarrollador
            </ThemedText>

            <ActionCard
              title="Bridge Debug Panel"
              subtitle="Panel de testing y depuración Bridge"
              icon="code-outline"
              onPress={() => router.push("/(private)/bridge-debug")}
            />
          </View> */}

          {/* Bridge Setup Button for existing users without Bridge customer */}
          {/* {!bridgeCustomerId && !isInitialized && (
            <View style={styles.setupContainer}>
              <ThemedButton
                title={
                  bridgeProgress === "in_progress"
                    ? "Configurando Bridge..."
                    : bridgeProgress === "error"
                    ? "Reintentar Bridge"
                    : "Configurar Bridge"
                }
                onPress={handleBridgeSetup}
                loading={bridgeProgress === "in_progress" || bridgeLoading}
                type={bridgeProgress === "error" ? "primary" : "outline"}
                style={styles.setupButton}
                disabled={bridgeProgress === "in_progress" || bridgeLoading}
              />
              {bridgeProgress === "error" && bridgeError && (
                <ThemedText style={styles.errorText}>{bridgeError}</ThemedText>
              )}
              {bridgeProgress === "success" && (
                <ThemedText style={styles.successText}>
                  ¡Bridge configurado correctamente!
                </ThemedText>
              )}
            </View>
          )} */}

          {/* KYC Review Button */}
          {/* <View style={styles.setupContainer}>
            <ThemedButton
              title="Revisar Proceso KYC"
              onPress={() => router.push("/(auth)/document-review")}
              type="outline"
              style={styles.setupButton}
            />
            <ThemedText style={styles.helperText}>
              Accede al proceso completo de KYC y Bridge
            </ThemedText>
          </View> */}

          {/* Logout Button */}
          <View style={styles.logoutContainer}>
            <ThemedButton
              title="Cerrar Sesión"
              type="primary"
              onPress={handleLogout}
              loading={isLoading}
              style={styles.logoutButton}
            />
          </View>
        </ScrollView>

        {/* Create Wallet Modal */}
        <CreateWalletModal
          isVisible={showCreateWalletModal}
          onClose={() => setShowCreateWalletModal(false)}
          onSuccess={handleWalletCreated}
          profileId={user?.id || ""}
          customerId={bridgeCustomerId || ""}
        />
        </SafeAreaView>
      </ThemedView>
    </LogoutErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: 20,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarContainer: {
    alignItems: "center",
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  displayName: {
    marginTop: 16,
    textAlign: "center",
  },
  email: {
    marginTop: 4,
    textAlign: "center",
    opacity: 0.8,
  },
  buttonContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 30,
    justifyContent: 'center',
  },
  actionButton: {
    minWidth: 140,
    paddingHorizontal: 24,
  },
  sectionContainer: {
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  // Enhanced Card Styles
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  securityCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 60,
  },
  securityRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  securityIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  securityTextContainer: {
    flex: 1,
  },
  securityLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  securityDescription: {
    fontSize: 13,
    opacity: 0.7,
    lineHeight: 18,
  },
  securityDivider: {
    height: 1,
    marginHorizontal: 16,
    opacity: 0.3,
  },
  disabledText: {
    opacity: 0.4,
  },
  chevronIcon: {
    marginLeft: 8,
    opacity: 0.6,
  },
  securityActionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  securityActionButton: {
    flex: 1,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  preferenceIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  preferenceContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  preferenceLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  noDataText: {
    textAlign: "center",
    color: "#888",
    paddingVertical: 10,
  },
  walletSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  walletActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  createWalletButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#007bff",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  walletsContainer: {
    gap: 12,
  },
  walletItem: {
    padding: 12,
    backgroundColor: "rgba(0,0,0,0.02)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
  },
  walletName: {
    fontWeight: "600",
    marginBottom: 4,
  },
  walletAddress: {
    fontSize: 12,
    opacity: 0.7,
    fontFamily: "monospace",
  },
  progressContainer: {
    padding: 16,
    backgroundColor: "rgba(0,0,0,0.02)",
    borderRadius: 8,
  },
  bridgeInfoContainer: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#e0f7fa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#b2ebf2",
  },
  bridgeInfoText: {
    textAlign: "center",
    color: "#00796b",
    fontSize: 14,
  },
  setupContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: "center",
  },
  setupButton: {
    marginBottom: 8,
    width: 220,
  },
  errorText: {
    color: "#FF6B6B",
    textAlign: "center",
    marginTop: 4,
  },
  successText: {
    color: "#4ADE80",
    textAlign: "center",
    marginTop: 4,
  },
  helperText: {
    color: "#6B7280",
    textAlign: "center",
    fontSize: 12,
  },
  logoutContainer: {
    paddingHorizontal: 20,
    marginBottom: 40,
  },
  logoutButton: {
    width: "100%",
  },
});
