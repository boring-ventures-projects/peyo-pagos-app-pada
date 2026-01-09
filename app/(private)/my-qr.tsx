import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { WalletSelectorModal } from "@/app/components/wallet/WalletSelectorModal";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useAuthStore } from "@/app/store/authStore";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { launchImageLibrary } from "react-native-image-picker";
import React, { useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";

interface PeyoQRData {
  peyo_wallet_id: string; // PW-XXXXXX format
  wallet_name: string;
  owner_first_name: string;
  owner_last_name: string;
}

const { width: screenWidth } = Dimensions.get("window");

export default function MyQRScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const fromWithdrawal = params.fromWithdrawal === 'true';
  const { user, profile, userTag, wallets, loadUserWallets } = useAuthStore();
  const [showShareModal, setShowShareModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<any>(null);
  const qrRef = useRef<any>(null);
  const shareQrRef = useRef<any>(null);
  const qrCardRef = useRef<View>(null);
  const shareCardRef = useRef<View>(null);
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const dotsAnim = useRef(new Animated.Value(0)).current;

  const backgroundColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");

  // Load user wallets on mount
  React.useEffect(() => {
    const loadWallets = async () => {
      if (user?.id) {
        setIsLoadingWallets(true);
        try {
          await loadUserWallets();
        } catch (error) {
          console.error("Error loading wallets:", error);
        } finally {
          setIsLoadingWallets(false);
        }
      }
    };

    loadWallets();
  }, [user?.id, loadUserWallets]);

  // Set selected wallet when wallets load
  React.useEffect(() => {
    if (wallets && wallets.length > 0 && !selectedWallet) {
      const defaultWallet = getPrimaryWallet();
      setSelectedWallet(defaultWallet);
    }
  }, [wallets, selectedWallet]);

  // Enhanced entrance animations
  React.useEffect(() => {
    // Initial entrance animation
    Animated.sequence([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Simple opacity animation for subtle glow effect
    const startGlowAnimation = () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 2500,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 2500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };

    // Animated dots animation
    const startDotsAnimation = () => {
      Animated.loop(
        Animated.timing(dotsAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        })
      ).start();
    };

    // Start subtle animations after entrance
    const timer = setTimeout(() => {
      startGlowAnimation();
      startDotsAnimation();
    }, 1000);

    return () => clearTimeout(timer);
  }, [scaleAnim, opacityAnim, glowAnim, dotsAnim]);

  // Use main icon for QR center
  const getQRLogo = () => {
    return require("@/assets/main-icon.png");
  };

  // Glow interpolation for subtle background effect
  const glowInterpolate = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1], // Very subtle opacity change
  });

  // Dots animation interpolation
  const dot1Opacity = dotsAnim.interpolate({
    inputRange: [0, 0.2, 0.4, 1],
    outputRange: [0.3, 1, 0.3, 0.3],
  });

  const dot2Opacity = dotsAnim.interpolate({
    inputRange: [0, 0.2, 0.4, 0.6, 1],
    outputRange: [0.3, 0.3, 1, 0.3, 0.3],
  });

  const dot3Opacity = dotsAnim.interpolate({
    inputRange: [0, 0.4, 0.6, 0.8, 1],
    outputRange: [0.3, 0.3, 0.3, 1, 0.3],
  });

  // Get the primary/default wallet
  const getPrimaryWallet = () => {
    if (!wallets || wallets.length === 0) return null;

    // First try to find the default wallet
    const defaultWallet = wallets.find((w) => w.is_default);
    if (defaultWallet) return defaultWallet;

    // If no default, return the first active wallet
    const activeWallet = wallets.find((w) => w.isActive);
    if (activeWallet) return activeWallet;

    // Fallback to first wallet
    return wallets[0];
  };

  // Generate QR data with wallet information using selectedWallet
  const displayWallet = selectedWallet || getPrimaryWallet();

  const qrData: PeyoQRData = {
    peyo_wallet_id: displayWallet?.peyo_wallet_id || "",
    wallet_name: displayWallet?.wallet_name || "Mi Wallet",
    owner_first_name: profile?.first_name || "",
    owner_last_name: profile?.last_name || "",
  };

  const qrValue = JSON.stringify(qrData);

  // Debug: Log QR data to ensure consistency
  React.useEffect(() => {
    if (displayWallet) {
      console.log("🔍 QR Data:", qrData);
      console.log("🔍 QR Value:", qrValue);
    }
  }, [qrValue, displayWallet]);

  const handleSaveQR = async () => {
    setSaving(true);
    try {
      if (!qrCardRef.current) {
        Alert.alert("Error", "No se pudo preparar la tarjeta QR.");
        return;
      }

      // Capture the entire QR card as image
      const uri = await captureRef(qrCardRef, {
        format: "png",
        quality: 1.0,
        result: "tmpfile",
      });

      // Use sharing dialog instead of directly saving to gallery
      // This doesn't require permissions on modern Android/iOS
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert("Error", "No se puede compartir en este dispositivo.");
        return;
      }

      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: "Guardar código QR",
        UTI: "public.png",
      });

      // Note: User can now choose to save to gallery from the share dialog
    } catch (error) {
      console.error("Error saving QR:", error);
      Alert.alert("Error", "No se pudo guardar la tarjeta QR");
    } finally {
      setSaving(false);
    }
  };

  const handleShareQR = () => {
    setShowShareModal(true);
  };

  const handleWalletSelect = (wallet: any) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
  };

  const handleShareFromModal = async () => {
    try {
      if (!shareCardRef.current) {
        Alert.alert("Error", "No se pudo preparar la tarjeta QR.");
        return;
      }

      console.log("📱 Starting QR share process...");
      console.log("📱 QR Data for sharing:", qrData);

      // Wait a bit to ensure the modal content is fully rendered
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Capture the entire share card as image without fixed dimensions to prevent distortion
      const uri = await captureRef(shareCardRef, {
        format: "png",
        quality: 1.0,
        result: "tmpfile",
        // Remove fixed dimensions to maintain aspect ratio
      });

      console.log("📱 Image captured successfully:", uri);

      if (Platform.OS === "ios") {
        await Share.share({
          url: uri,
          message: `Escanea mi código QR de Peyo Pagos\nMi Peyo ID: @${userTag}`,
        });
      } else {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Compartir código QR",
        });
      }

      setShowShareModal(false);
      console.log("📱 Share completed successfully");
    } catch (error) {
      console.error("❌ Error sharing QR:", error);
      Alert.alert("Error", "No se pudo compartir el código QR");
    }
  };

  const handleUploadQR = async () => {
    setUploading(true);
    try {
      // Use Android Photo Picker (no permissions required on Android 13+)
      launchImageLibrary(
        {
          mediaType: 'photo',
          quality: 1,
          includeBase64: false,
          selectionLimit: 1,
        },
        (response) => {
          setUploading(false);

          if (response.didCancel) {
            return;
          }

          if (response.errorCode) {
            if (response.errorCode === 'permission') {
              Alert.alert(
                "Permiso requerido",
                "Necesitamos acceso a tu galería para cargar códigos QR."
              );
            } else {
              Alert.alert(
                "Error",
                "No se pudo seleccionar la imagen. Por favor, intenta nuevamente."
              );
            }
            return;
          }

          if (!response.assets || !response.assets[0]) {
            return;
          }

          const imageUri = response.assets[0].uri || '';
          console.log("📸 Image selected:", imageUri);

          // For now, redirect to QR scanner as image QR decoding requires additional native libraries
          Alert.alert(
            "Usar escáner de cámara",
            "Para escanear códigos QR, por favor usa el escáner de cámara. ¿Deseas abrir el escáner ahora?",
            [
              {
                text: "Cancelar",
                style: "cancel",
              },
              {
                text: "Abrir escáner",
                onPress: () => router.push("/(private)/qr" as any),
              },
            ]
          );
        }
      );
    } catch (error) {
      console.error("❌ Error uploading QR:", error);
      Alert.alert(
        "Error",
        "No se pudo acceder a la galería. Por favor, intenta nuevamente."
      );
      setUploading(false);
    }
  };

  const handleBackPress = () => {
    if (fromWithdrawal) {
      router.push('/(private)/withdraw/withdrawal-method' as any);
    } else {
      router.push('/(private)/qr' as any);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handleBackPress}>
              <Ionicons name="arrow-back" size={24} color={textColor} />
            </TouchableOpacity>
            <ThemedText style={styles.headerTitle}>Mi código QR</ThemedText>
            {/* Wallet Selector Button - Only show if user has multiple wallets */}
            {wallets && wallets.length > 1 ? (
              <TouchableOpacity
                style={[
                  styles.walletSelectorButton,
                  {
                    backgroundColor: cardColor,
                    borderColor: tintColor + "30",
                  },
                ]}
                onPress={() => setShowWalletSelector(true)}
                activeOpacity={0.7}
              >
                <ThemedText
                  style={[styles.walletSelectorText, { color: tintColor }]}
                >
                  Cambiar
                </ThemedText>
                <Ionicons name="chevron-down" size={14} color={tintColor} />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 24 }} />
            )}
          </View>

          {/* Description */}
          <ThemedText style={[styles.description, { color: subtextColor }]}>
            Otros pueden escanearlo con su app de Peyo para enviarte dinero
          </ThemedText>

          {/* Transaction Time Information */}
          {displayWallet && (
            <View
              style={[
                styles.timeInfoCard,
                { backgroundColor: cardColor, borderColor: borderColor },
              ]}
            >
              <View style={styles.timeInfoHeader}>
                <Ionicons name="time-outline" size={20} color={tintColor} />
                <ThemedText
                  style={[styles.timeInfoTitle, { color: textColor }]}
                >
                  Sobre los tiempos de transacción
                </ThemedText>
              </View>
              <View style={styles.timeInfoContent}>
                <View style={styles.timeInfoRow}>
                  <Ionicons name="flash-outline" size={16} color="#34C759" />
                  <ThemedText
                    style={[styles.timeInfoLabel, { color: subtextColor }]}
                  >
                    Recepción del pago:
                  </ThemedText>
                  <ThemedText
                    style={[styles.timeInfoValue, { color: textColor }]}
                  >
                    Instántanea
                  </ThemedText>
                </View>
                <View style={styles.timeInfoRow}>
                  <Ionicons
                    name="hourglass-outline"
                    size={16}
                    color="#FF9500"
                  />
                  <ThemedText
                    style={[styles.timeInfoLabel, { color: subtextColor }]}
                  >
                    Confirmación en blockchain:
                  </ThemedText>
                  <ThemedText
                    style={[styles.timeInfoValue, { color: textColor }]}
                  >
                    1-5 minutos
                  </ThemedText>
                </View>
                <ThemedText
                  style={[styles.timeInfoNote, { color: subtextColor }]}
                >
                  A diferencia de los bancos tradicionales, las transacciones en
                  blockchain pueden tardar algunos minutos en confirmarse
                  completamente, aunque el dinero se ve reflejado de inmediato
                  en tu balance.
                </ThemedText>
              </View>
            </View>
          )}

          {/* QR Code Card */}
          <Animated.View
            ref={qrCardRef}
            style={[
              styles.qrCard,
              {
                backgroundColor: "white",
                transform: [{ scale: scaleAnim }],
                opacity: Animated.multiply(opacityAnim, glowInterpolate),
              },
            ]}
          >
            {/* Enhanced Header with Icon */}
            <View style={styles.cardHeader}>
              <View style={styles.brandingSection}>
                <Image
                  source={require("@/assets/images/icon-light.png")}
                  style={styles.headerIcon}
                  resizeMode="contain"
                />
                {/* <ThemedText style={[styles.brandSubtitle, { color: "#666" }]}>Mi Código QR</ThemedText> */}
              </View>
            </View>

            {isLoadingWallets ? (
              <View style={styles.loadingContainer}>
                <ThemedText style={[styles.loadingText, { color: "#666" }]}>
                  Cargando información del wallet...
                </ThemedText>
              </View>
            ) : displayWallet ? (
              <>
                <View style={styles.qrContainer}>
                  <QRCode
                    value={qrValue}
                    size={250}
                    color="#000"
                    backgroundColor="white"
                    logo={getQRLogo()}
                    logoSize={50}
                    logoBackgroundColor="white"
                    logoMargin={8}
                    logoBorderRadius={6}
                    getRef={(c) => (qrRef.current = c)}
                  />
                </View>

                {/* Enhanced User Info */}
                <View style={styles.walletInfo}>
                  <ThemedText style={[styles.walletName, { color: "#000" }]}>
                    {profile?.first_name} {profile?.last_name}
                  </ThemedText>
                  <ThemedText style={[styles.walletId, { color: "#4A90E2" }]}>
                    {displayWallet.peyo_wallet_id || "Sin Wallet ID"}
                  </ThemedText>
                  <ThemedText style={[styles.walletChain, { color: "#666" }]}>
                    {displayWallet.chain?.toUpperCase()}
                  </ThemedText>
                </View>

                {/* Enhanced Footer with Animated Dots */}
                <View style={styles.cardFooter}>
                  {/* <View style={styles.footerDots}>
                    <Animated.View style={[
                      styles.dot, 
                      { backgroundColor: "#4A90E2", opacity: dot1Opacity }
                    ]} />
                    <Animated.View style={[
                      styles.dot, 
                      { backgroundColor: "#4A90E2", opacity: dot2Opacity }
                    ]} />
                    <Animated.View style={[
                      styles.dot, 
                      { backgroundColor: "#4A90E2", opacity: dot3Opacity }
                    ]} />
                  </View> */}
                  <ThemedText style={[styles.footerText, { color: "#666" }]}>
                    Escanea para pagar
                  </ThemedText>
                </View>
              </>
            ) : (
              <View style={styles.errorContainer}>
                <Ionicons name="wallet-outline" size={60} color="#666" />
                <ThemedText style={[styles.errorText, { color: "#666" }]}>
                  No se encontró wallet activo
                </ThemedText>
                <ThemedText style={[styles.errorSubtext, { color: "#999" }]}>
                  Necesitas tener un wallet activo para generar un código QR
                </ThemedText>
              </View>
            )}
          </Animated.View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[
                styles.actionButton,
                {
                  backgroundColor: displayWallet ? tintColor : borderColor,
                  opacity: displayWallet ? 1 : 0.5,
                },
              ]}
              onPress={handleSaveQR}
              disabled={saving || !displayWallet}
            >
              <Ionicons name="download-outline" size={24} color="white" />
              <ThemedText style={styles.actionButtonText}>
                {saving ? "Guardando..." : "Guardar tarjeta QR"}
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionButton,
                {
                  backgroundColor: backgroundColor,
                  borderWidth: 1,
                  borderColor,
                  opacity: displayWallet ? 1 : 0.5,
                },
              ]}
              onPress={handleShareQR}
              disabled={!displayWallet}
            >
              <Ionicons name="share-outline" size={24} color={tintColor} />
              <ThemedText
                style={[styles.actionButtonText, { color: tintColor }]}
              >
                Compartir tarjeta QR
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionButton,
                {
                  backgroundColor: backgroundColor,
                  borderWidth: 1,
                  borderColor,
                  opacity: displayWallet ? 1 : 0.5,
                },
              ]}
              onPress={handleUploadQR}
              disabled={uploading || !displayWallet}
            >
              <Ionicons name="image-outline" size={24} color={tintColor} />
              <ThemedText
                style={[styles.actionButtonText, { color: tintColor }]}
              >
                {uploading ? "Cargando..." : "Subir código QR"}
              </ThemedText>
            </TouchableOpacity>
          </View>

          {/* Additional Info */}
          <View style={[styles.infoCard, { backgroundColor: cardColor }]}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={tintColor}
            />
            <ThemedText style={[styles.infoText, { color: subtextColor }]}>
              {displayWallet
                ? "Tu código QR contiene tu Wallet ID y nombre. Otros pueden escanearlo para enviarte dinero."
                : "Necesitas tener un wallet activo para generar un código QR de pago."}
            </ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Share Modal */}
      <Modal
        visible={showShareModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowShareModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: cardColor }]}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setShowShareModal(false)}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>

            <View
              ref={shareCardRef}
              style={[styles.shareContent, { backgroundColor: "white" }]}
              collapsable={false}
            >
              {/* Enhanced Share Header with Icon */}
              <View style={styles.shareHeader}>
                <Image
                  source={require("@/assets/images/icon-light.png")}
                  style={styles.shareHeaderIcon}
                  resizeMode="contain"
                />
              </View>

              {/* QR Code */}
              <View style={styles.shareQRContainer}>
                <QRCode
                  value={qrValue}
                  size={220}
                  color="#000"
                  backgroundColor="white"
                  logo={getQRLogo()}
                  logoSize={45}
                  logoBackgroundColor="white"
                  logoMargin={8}
                  logoBorderRadius={6}
                  getRef={(c) => (shareQrRef.current = c)}
                />
              </View>

              {/* Enhanced Share User Info */}
              <View style={styles.shareWalletInfo}>
                <ThemedText style={[styles.shareWalletName, { color: "#000" }]}>
                  {profile?.first_name} {profile?.last_name}
                </ThemedText>
                <ThemedText
                  style={[styles.shareWalletId, { color: "#4A90E2" }]}
                >
                  {displayWallet?.peyo_wallet_id || "Sin Wallet ID"}
                </ThemedText>
                {displayWallet?.chain && (
                  <ThemedText
                    style={[styles.shareWalletChain, { color: "#666" }]}
                  >
                    {displayWallet.chain.toUpperCase()}
                  </ThemedText>
                )}
              </View>
            </View>

            {/* Share Button */}
            <TouchableOpacity
              style={[styles.shareButton, { backgroundColor: tintColor }]}
              onPress={handleShareFromModal}
            >
              <Ionicons name="share-outline" size={24} color="white" />
              <ThemedText style={styles.shareButtonText}>Compartir</ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        visible={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        wallets={wallets || []}
        selectedWalletId={selectedWallet?.id}
        onWalletSelect={handleWalletSelect}
        title="Seleccionar Wallet"
        subtitle="Elige el wallet para mostrar en el código QR"
      />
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
  scrollContent: {
    padding: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  walletSelectorButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.02,
    shadowRadius: 2,
    elevation: 1,
  },
  walletSelectorText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  description: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  qrCard: {
    marginTop: 20,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginBottom: 30,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    minHeight: 480,
    justifyContent: "space-between",
  },
  qrContainer: {
    padding: 20,
    backgroundColor: "white",
    borderRadius: 20,
    marginVertical: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  walletInfo: {
    alignItems: "center",
    paddingHorizontal: 16,
  },
  walletName: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 5,
  },
  ownerName: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 5,
  },
  walletId: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "monospace",
  },
  walletChain: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 20,
    marginBottom: 30,
    textAlign: "center",
  },
  errorSubtext: {
    fontSize: 14,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  actionButtons: {
    gap: 15,
    marginBottom: 30,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 15,
    gap: 10,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
  infoCard: {
    flexDirection: "row",
    padding: 15,
    borderRadius: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  timeInfoCard: {
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
  },
  timeInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  timeInfoTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  timeInfoContent: {
    gap: 10,
  },
  timeInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  timeInfoLabel: {
    fontSize: 13,
    flex: 1,
  },
  timeInfoValue: {
    fontSize: 13,
    fontWeight: "600",
  },
  timeInfoNote: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0, 0, 0, 0.1)",
    fontStyle: "italic",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalContent: {
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
  },
  modalClose: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 1,
  },
  shareContent: {
    padding: 30,
    borderRadius: 15,
    alignItems: "center",
    width: 350,
    minHeight: 480,
    alignSelf: "center",
  },
  selectedWalletBadge: {
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(74, 144, 226, 0.2)",
  },
  selectedWalletText: {
    fontSize: 13,
    fontWeight: "600",
  },
  shareHeader: {
    alignItems: "center",
  },
  shareSubtitle: {
    fontSize: 14,
  },
  shareQRContainer: {
    padding: 20,
    backgroundColor: "white",
    borderRadius: 16,
    marginBottom: 24,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  shareWalletInfo: {
    alignItems: "center",
    marginBottom: 16,
  },
  shareWalletName: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 3,
  },
  shareOwnerName: {
    fontSize: 14,
    marginBottom: 3,
  },
  shareWalletId: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "monospace",
    marginTop: 4,
  },
  shareWalletChain: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 4,
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 15,
    gap: 10,
    marginTop: 20,
    width: "100%",
  },
  shareButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
  // Enhanced icon styles
  headerIcon: {
    width: 55,
    height: 55,
    marginBottom: 8,
  },
  shareHeaderIcon: {
    width: 55,
    height: 55,
    marginBottom: 8,
  },
  // New enhanced styles
  cardHeader: {
    width: "100%",
    alignItems: "center",
    marginBottom: 8,
  },
  brandingSection: {
    alignItems: "center",
  },
  brandSubtitle: {
    fontSize: 14,
    fontWeight: "500",
    marginTop: 2,
  },
  cardFooter: {
    width: "100%",
    alignItems: "center",
    marginTop: 8,
  },
  footerDots: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footerText: {
    fontSize: 12,
    fontWeight: "500",
  },
  shareFooter: {
    alignItems: "center",
    marginTop: 16,
  },
  shareFooterDots: {
    flexDirection: "row",
    gap: 6,
  },
});
