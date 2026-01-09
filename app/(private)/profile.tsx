import { UserTagDisplay } from "@/app/components/profile/UserTagDisplay";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { UserAvatar } from "@/app/components/UserAvatar";
import LogoutErrorBoundary from "@/app/components/LogoutErrorBoundary";
import { SyncStatusIndicator, SyncStatusData } from "@/app/components/SyncStatusIndicator";
import { useAuthStore, emergencyLogout } from "@/app/store/authStore";
import { useRouter } from "expo-router";
import React, { useState, useRef } from "react";
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View, Platform, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';

interface ProfileOptionProps {
  title: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  rightElement?: 'chevron' | 'badge' | 'toggle';
  badgeText?: string;
  badgeColor?: string;
}

const ProfileOption: React.FC<ProfileOptionProps> = ({
  title,
  subtitle,
  icon,
  onPress,
  rightElement = 'chevron',
  badgeText,
  badgeColor,
}) => {
  const cardBackgroundColor = useThemeColor({}, "card");
  const iconColor = useThemeColor({}, "icon");
  const tintColor = useThemeColor({}, "tint");
  const borderColor = useThemeColor({}, "border");

  return (
    <View>
      <TouchableOpacity
        style={[styles.profileOption, { backgroundColor: cardBackgroundColor, borderColor }]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <View style={styles.profileOptionContent}>
          <View style={[styles.profileOptionIcon, { backgroundColor: tintColor + '15' }]}>
            <Ionicons name={icon} size={22} color={tintColor} />
          </View>
          <View style={styles.profileOptionText}>
            <ThemedText style={styles.profileOptionTitle}>{title}</ThemedText>
            {subtitle && (
              <ThemedText style={styles.profileOptionSubtitle}>{subtitle}</ThemedText>
            )}
          </View>
        </View>
        <View style={styles.profileOptionRight}>
          {rightElement === 'badge' && badgeText && (
            <View style={[styles.badge, { backgroundColor: badgeColor || tintColor }]}>
              <ThemedText style={styles.badgeText}>{badgeText}</ThemedText>
            </View>
          )}
          {rightElement === 'chevron' && (
            <Ionicons name="chevron-forward" size={18} color={iconColor} style={styles.chevron} />
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
};

interface ProfileSectionProps {
  title: string;
  children: React.ReactNode;
}

const ProfileSection: React.FC<ProfileSectionProps> = ({ title, children }) => {
  return (
    <View style={styles.section}>
      <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
      <View style={styles.sectionContent}>
        {children}
      </View>
    </View>
  );
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, isAuthenticated, userTag } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Sync status modal state
  const [showSyncStatusModal, setShowSyncStatusModal] = useState(false);
  const [syncStatusData, setSyncStatusData] = useState<SyncStatusData>({
    isVisible: false,
    status: 'hidden',
    overallProgress: 0,
    progressItems: [],
    message: 'Sin sincronización reciente',
  });

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  const successColor = useThemeColor({}, "success");

  // Subscribe to background sync coordinator for real-time sync status
  React.useEffect(() => {
    const setupSyncListener = async () => {
      const { backgroundSyncCoordinator } = await import('../services/backgroundSyncCoordinator');
      
      // Listen for sync status updates
      const handleSyncStatusUpdate = (status: SyncStatusData) => {
        console.log('📊 [PROFILE] Sync status updated:', status);
        setSyncStatusData(status);
      };
      
      // Subscribe to sync updates
      backgroundSyncCoordinator.on('syncStatusUpdate', handleSyncStatusUpdate);
      
      // Get current sync status
      const currentStatus = backgroundSyncCoordinator.getSyncStatus();
      if (currentStatus) {
        setSyncStatusData(currentStatus);
      }
      
      // Cleanup listener on unmount
      return () => {
        backgroundSyncCoordinator.removeListener('syncStatusUpdate', handleSyncStatusUpdate);
      };
    };
    
    setupSyncListener();
  }, []);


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

  const isLoggingOutRef = React.useRef(false);

  const handleLogout = async () => {
    if (isLoggingOutRef.current || isLoading) {
      return;
    }

    Alert.alert(
      "Cerrar Sesión",
      "¿Estás seguro que deseas cerrar tu sesión?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar Sesión",
          style: "destructive",
          onPress: async () => {
            isLoggingOutRef.current = true;
            setIsLoading(true);
            
            try {
              await useAuthStore.getState().logout();
              router.replace("/(public)/get-started");
            } catch (error) {
              console.error("Logout error:", error);
              emergencyLogout();
              router.replace("/(public)/get-started");
            }
          }
        }
      ]
    );
  };

  const getDisplayName = () => {
    const firstName = profile?.first_name || "";
    const lastName = profile?.last_name || "";
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || "Usuario";
  };

  const getUserHandle = () => {
    return userTag ? `@${userTag}` : "@usuario";
  };

  const handleCopyUserTag = async () => {
    if (userTag) {
      await Clipboard.setStringAsync(userTag);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Alert.alert("Copiado", "Tu código de usuario ha sido copiado al portapapeles");
    }
  };

  const handleManualSync = async () => {
    if (isSyncing || !user?.id) {
      return;
    }

    setIsSyncing(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Importar dinámicamente los servicios necesarios
      const { backgroundSyncCoordinator } = await import('../services/backgroundSyncCoordinator');
      const { useBridgeStore } = await import('../store/bridgeStore');

      const bridgeCustomerId = useBridgeStore.getState().bridgeCustomerId;

      if (!bridgeCustomerId) {
        throw new Error('No se encontró el ID de cliente');
      }

      // Forzar sincronización completa
      await backgroundSyncCoordinator.startBackgroundSync(bridgeCustomerId, user.id, {
        includeBridgeStatus: true,
        skipTransactions: false,
        skipBalances: false,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Sincronización completa",
        "Tus transacciones han sido actualizadas exitosamente"
      );
    } catch (error: any) {
      console.error('[PROFILE] Error en sincronización manual:', error);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Error de sincronización",
        error.message || "No se pudo completar la sincronización. Intenta nuevamente."
      );
    } finally {
      setIsSyncing(false);
    }
  };


  return (
    <LogoutErrorBoundary>
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <SafeAreaView style={styles.safeArea}>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header with user info */}
            <View style={styles.header}>
              <UserAvatar imageUrl={profile?.avatar_url} size={80} />
              <View style={styles.headerInfo}>
                <ThemedText style={styles.displayName}>
                  {getDisplayName()}
                </ThemedText>
                <TouchableOpacity style={styles.handleContainer} onPress={handleCopyUserTag}>
                  <ThemedText style={styles.userHandle}>
                    {getUserHandle()}
                  </ThemedText>
                  <Ionicons 
                    name="copy-outline" 
                    size={16} 
                    color={tintColor} 
                    style={styles.copyIcon}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Mis datos section */}
            <ProfileSection title="Mis datos">
              <ProfileOption
                title="Datos personales"
                subtitle="Nombre, apellido, email"
                icon="person-outline"
                onPress={() => router.push("/(private)/profile/personal-data")}
              />
              <ProfileOption
                title="Verificación de identidad"
                subtitle="Estado: Verificado"
                icon="shield-checkmark-outline"
                onPress={() => {}}
                rightElement="badge"
                badgeText="Verificado"
                badgeColor="#4ADE80"
              />
            </ProfileSection>

            {/* Mi cuenta section */}
            <ProfileSection title="Mi cuenta">
              <ProfileOption
                title="Datos de mis cuentas virtuales"
                subtitle="Información bancaria virtual"
                icon="card-outline"
                onPress={() => router.push("/(private)/virtual-accounts")}
              />
              {/* <ProfileOption
                title="Cuentas guardadas"
                subtitle="Contactos y beneficiarios"
                icon="bookmark-outline"
                onPress={() => {}}
              /> */}
            </ProfileSection>

            {/* Seguridad section */}
            <ProfileSection title="Seguridad">
              <ProfileOption
                title="Autenticación y Seguridad"
                subtitle="Biométrica, PIN y configuración"
                icon="finger-print-outline"
                onPress={() => router.push("/(private)/profile/security")}
              />
              <ProfileOption
                title="Cambiar contraseña"
                subtitle="Actualiza tu contraseña de acceso"
                icon="key-outline"
                onPress={() => router.push("/(private)/profile/change-password")}
              />
            </ProfileSection>

            {/* Extras section */}
            <ProfileSection title="Extras">
              <ProfileOption
                title="Sincronizar ahora"
                subtitle={isSyncing ? "Sincronizando..." : "Actualizar transacciones manualmente"}
                icon={isSyncing ? "sync" : "refresh-outline"}
                onPress={handleManualSync}
                rightElement={isSyncing ? 'badge' : 'chevron'}
                badgeText={isSyncing ? "..." : undefined}
                badgeColor={tintColor}
              />
              <ProfileOption
                title="Estado de sincronización"
                subtitle="Ver progreso de datos y transferencias"
                icon="sync-outline"
                onPress={() => {
                  console.log('📊 [PROFILE] Opening sync status modal');
                  setShowSyncStatusModal(true);
                }}
              />
              <ProfileOption
                title="Soporte"
                subtitle="Preguntas frecuentes y chat en vivo"
                icon="help-circle-outline"
                onPress={() => router.push("/(private)/support" as any)}
              />
              <ProfileOption
                title="Preferencias"
                subtitle="Tema y configuración"
                icon="settings-outline"
                onPress={() => router.push("/(private)/profile/preferences")}
              />
            </ProfileSection>

            {/* App version */}
            <View style={styles.versionContainer}>
              <ThemedText style={styles.versionText}>
                Versión 1.0.0
              </ThemedText>
            </View>

            {/* Logout button */}
            <View style={styles.logoutContainer}>
              <TouchableOpacity
                style={[styles.logoutButton]}
                onPress={handleLogout}
                disabled={isLoading}
              >
                <Ionicons 
                  name="log-out-outline" 
                  size={20} 
                  color="#FF3B30" 
                  style={styles.logoutIcon}
                />
                <ThemedText style={styles.logoutText}>
                  Cerrar Sesión
                </ThemedText>
              </TouchableOpacity>
            </View>

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </SafeAreaView>

        {/* Sync Status Modal - only shows when manually opened from profile */}
        <SyncStatusIndicator
          syncData={syncStatusData}
          forceShowModal={showSyncStatusModal}
          onModalClose={() => setShowSyncStatusModal(false)}
        />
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
    paddingTop: Platform.OS === 'ios' ? 10 : 20,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  headerInfo: {
    marginLeft: 16,
    flex: 1,
  },
  displayName: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  handleContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  userHandle: {
    fontSize: 16,
    opacity: 0.7,
    fontWeight: "500",
  },
  copyIcon: {
    marginLeft: 8,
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
  profileOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 2,
    borderWidth: 0.5,
  },
  profileOptionContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  profileOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  profileOptionText: {
    flex: 1,
  },
  profileOptionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  profileOptionSubtitle: {
    fontSize: 13,
    opacity: 0.6,
    lineHeight: 16,
  },
  profileOptionRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  chevron: {
    opacity: 0.5,
  },
  versionContainer: {
    alignItems: "center",
    marginVertical: 24,
  },
  versionText: {
    fontSize: 14,
    opacity: 0.5,
    fontWeight: "500",
  },
  logoutContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: "rgba(255, 59, 48, 0.1)",
  },
  logoutIcon: {
    marginRight: 8,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FF3B30",
  },
  bottomSpacer: {
    height: 40,
  },
});