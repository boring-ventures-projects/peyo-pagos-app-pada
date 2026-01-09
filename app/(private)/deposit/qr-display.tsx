import { PaymentSuccessModal } from "@/app/components/payments/PaymentSuccessModal";
import { SimpleQRDisplay } from "@/app/components/qr-payments/SimpleQRDisplay";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useAuthStore } from "@/app/store/authStore";
import { useQRPaymentStore } from "@/app/store/qrPaymentStore";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function QRDisplayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const backgroundColor = useThemeColor({}, "background");
  const borderColor = useThemeColor({}, "border");
  const successColor = useThemeColor({}, "success") || "#4CAF50";

  // Get user and QR payment store
  const { user } = useAuthStore();
  const {
    currentPayment,
    isProcessing,
    initiatePayment,
    cancelPayment,
    lastError,
    clearError,
    clearCurrentPayment,
  } = useQRPaymentStore();

  console.log("Params: ", params);
  console.log("currentPayment: ", currentPayment?.bobAmount);

  // Get payment data from navigation params
  const usdAmount = parseFloat(params.usdAmount as string) || 1.04;
  const bobAmount = params.bobAmount ? parseFloat(params.bobAmount as string) : undefined;
  const walletId = params.walletId as string;
  const walletName = params.walletName as string;
  const walletAddress = params.walletAddress as string;

  // Loading and modal state
  const [isInitializing, setIsInitializing] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [qrState, setQrState] = useState<'active' | 'pending_payment' | 'expired' | 'paid' | 'error'>('active');
  
  // Ref to track current payment for cleanup
  const currentPaymentRef = useRef(currentPayment);
  
  // Update ref when currentPayment changes
  useEffect(() => {
    currentPaymentRef.current = currentPayment;
  }, [currentPayment]);

  // Cancel payment when user navigates away (only on unmount)
  useEffect(() => {
    return () => {
      const payment = currentPaymentRef.current;
      if (payment && payment.status === "PENDING_PAYMENT") {
        // Silently cancel the payment when leaving the screen
        cancelPayment(payment.id).catch(console.warn);
      }
    };
  }, []); // Empty dependency array - only runs on unmount

  const handleInitializePayment = useCallback(async () => {
    if (!user) {
      Alert.alert("Error", "Usuario no encontrado");
      return;
    }

    setIsInitializing(true);
    setQrState('active'); // Reset QR state when initializing new payment
    
    // Clear any stale state - don't auto-cancel, let the user decide
    clearCurrentPayment();
    clearError();

    console.log("🚀 Initializing QR payment with USD amount:", usdAmount);

    // Check for active QR before generating new one - this should be the final check
    try {
      const { qrAnalyticsService } = await import('@/app/services/qrAnalyticsService');
      const activeQRCheck = await qrAnalyticsService.hasActiveQRPayment(user.id);
      
      if (activeQRCheck.hasActive && activeQRCheck.activeQR) {
        console.log('⚠️ Found active QR during final check, should not reach here');
        Alert.alert(
          "QR Activo Detectado", 
          "Ya tienes un QR activo. Regresa y cancélalo primero.",
          [{ text: "OK", onPress: () => router.back() }]
        );
        return;
      }
    } catch (error) {
      console.warn('⚠️ Could not check for active QR:', error);
    }

    try {
      const result = await initiatePayment({
        userId: user.id,
        usdAmount,
        bobAmount, // Pass the original BOB amount if available
        expirationHours: 1, // 1 hour as required by SIP minimum
        walletId,
        walletName,
        walletAddress,
      });

      if (!result.success) {
        Alert.alert(
          "Error al generar QR",
          result.error || "No se pudo generar el código QR"
        );
        // No navegar hacia atrás; mostrar estado de error en esta pantalla para reintentar
      }
    } catch (error) {
      console.error("Error initializing payment:", error);
      Alert.alert("Error", "Error inesperado al generar QR");
      // No navegar hacia atrás; permitir reintentar desde esta pantalla
    } finally {
      setIsInitializing(false);
    }
  }, [user, usdAmount, bobAmount, walletId, walletName, walletAddress, initiatePayment, clearCurrentPayment, clearError]);

  // Initialize payment when component mounts or critical params change
  useEffect(() => {
    if (user && !isProcessing && !isInitializing && usdAmount && walletId) {
      console.log('🚀 Initializing QR display with params:', { usdAmount, walletId });

      // Reset state for new QR
      setQrState('active');
      setShowSuccessModal(false);

      // Initialize payment
      handleInitializePayment();
    }
  }, [user, usdAmount, walletId, handleInitializePayment]); // Reinitialize when params change

  const handleCancelPayment = async () => {
    if (!currentPayment) return;

    Alert.alert(
      "Cancelar Pago",
      "¿Estás seguro de que quieres cancelar este pago?",
      [
        {
          text: "No",
          style: "cancel",
        },
        {
          text: "Sí, cancelar",
          style: "destructive",
          onPress: async () => {
            const result = await cancelPayment(currentPayment.id);
            if (result.success) {
              router.back();
            } else {
              Alert.alert("Error", "No se pudo cancelar el pago");
            }
          },
        },
      ]
    );
  };

  const handleRefreshPayment = async () => {
    // Limpiar el pago actual antes de generar uno nuevo
    if (currentPayment) {
      await cancelPayment(currentPayment.id);
    }
    // Generar un nuevo QR
    handleInitializePayment();
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("es-BO", {
      style: "currency",
      currency: currency === "BOB" ? "BOB" : "USD",
      minimumFractionDigits: 3,
    }).format(amount);
  };

  const formatRate = (rate: number) => {
    return new Intl.NumberFormat("es-BO", {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(rate);
  };

  // Show loading state while initializing or processing
  if (isInitializing || isProcessing) {
    return (
      <ThemedView style={{ flex: 1, backgroundColor }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={textColor} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <ThemedText style={styles.headerTitle}>Generando QR</ThemedText>
            </View>
          </View>

          <View
            style={[styles.loadingContainer, { backgroundColor: cardColor }]}
          >
            <ActivityIndicator size="large" color={successColor} />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Generando código QR...
            </ThemedText>
            <ThemedText
              style={[styles.loadingSubtext, { color: subtextColor }]}
            >
              Obteniendo tasas de cambio y creando código de pago
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // Show error state if no payment data
  if (!currentPayment) {
    return (
      <ThemedView style={{ flex: 1, backgroundColor }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={textColor} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <ThemedText style={styles.headerTitle}>Error</ThemedText>
            </View>
          </View>

          <View style={[styles.errorContainer, { backgroundColor: cardColor }]}>
            <Ionicons name="alert-circle" size={64} color="#FF3B30" />
            <ThemedText style={styles.errorTitle}>
              No se pudo generar el QR
            </ThemedText>
            <ThemedText style={[styles.errorMessage, { color: subtextColor }]}>
              {lastError || "Error desconocido"}
            </ThemedText>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: successColor }]}
              onPress={handleInitializePayment}
            >
              <ThemedText style={styles.retryButtonText}>
                Intentar de nuevo
              </ThemedText>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // Main QR display content
  return (
    <ThemedView style={{ flex: 1, backgroundColor }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={textColor} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <ThemedText style={styles.headerTitle}>
                Pago QR Bolivianos
              </ThemedText>
            </View>
          </View>

          {/* Payment Amount Header - Meru Style - Only show when QR is active */}
          {qrState === 'active' && (
            <ThemedView
              style={[styles.paymentHeaderCard, { backgroundColor: cardColor }]}
            >
            {/* Amount to Pay Section */}
            <View style={styles.amountToPaySection}>
              <View style={styles.paymentAmountRow}>
                <View style={styles.flagContainer}>
                  <ThemedText style={styles.boliviaFlag}>🇧🇴</ThemedText>
                </View>
                <View style={styles.paymentAmountInfo}>
                  <ThemedText
                    style={[styles.paymentLabel, { color: subtextColor }]}
                  >
                    Monto a pagar
                  </ThemedText>
                  <ThemedText style={styles.bobPaymentAmount}>
                    {formatCurrency(currentPayment.bobAmount, "BOB")}
                  </ThemedText>
                </View>
              </View>
            </View>

            {/* Amount to Receive Section */}
            <View style={styles.amountToReceiveSection}>
              <View style={styles.receiveAmountRow}>
                <Image
                  source={require("@/assets/images/icon-light.png")}
                  style={styles.peyoLogo}
                  resizeMode="contain"
                />
                <View style={styles.receiveAmountInfo}>
                  <ThemedText
                    style={[styles.receiveLabel, { color: subtextColor }]}
                  >
                    Recibirás en USDC
                  </ThemedText>
                  <ThemedText
                    style={[styles.usdReceiveAmount, { color: successColor }]}
                  >
                    {formatCurrency(currentPayment.usdAmount, "USD")}
                  </ThemedText>
                </View>
              </View>
            </View>

            {/* Exchange Rate */}
            <View
              style={[
                styles.exchangeRateSection,
                { borderTopColor: borderColor },
              ]}
            >
              <ThemedText
                style={[styles.exchangeRateText, { color: subtextColor }]}
              >
                1 USD = {formatRate(currentPayment.exchangeRate)} BOB
              </ThemedText>
            </View>
          </ThemedView>
          )}

          {/* QR Code Display Component */}
          <SimpleQRDisplay
            qrContent={currentPayment.qrContent || ""}
            qrImageData={currentPayment.qrImageData}
            expiresAt={currentPayment.expiresAt}
            alias={currentPayment.alias}
            onExpired={handleRefreshPayment}
            onRefresh={handleRefreshPayment}
            onStateChange={(state) => {
              console.log('🔄 QR State changed to:', state);
              setQrState(state);
            }}
            onPaymentSuccess={() => {
              console.log('✅ Payment was successful!');
              setShowSuccessModal(true);
              setQrState('paid');
              // Optionally navigate back to home after success
              setTimeout(() => {
                router.push('/(private)/home');
              }, 3000);
            }}
          />
        </ScrollView>
      </SafeAreaView>

      {/* Payment Success Modal */}
      <PaymentSuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        amount={currentPayment?.bobAmount.toString() || "0"}
        usdAmount={currentPayment?.usdAmount.toString() || "0"}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    margin: 20,
    padding: 40,
    borderRadius: 16,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    textAlign: "center",
  },
  loadingSubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
    opacity: 0.8,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    margin: 20,
    padding: 40,
    borderRadius: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
    color: "#FF3B30",
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  // New Meru-style header styles
  paymentHeaderCard: {
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  amountToPaySection: {
    marginBottom: 16,
  },
  paymentAmountRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  flagContainer: {
    marginRight: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  boliviaFlag: {
    fontSize: 32,
  },
  paymentAmountInfo: {
    flex: 1,
  },
  paymentLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 4,
  },
  bobPaymentAmount: {
    fontSize: 28,
    fontWeight: "700",
  },
  amountToReceiveSection: {
    marginBottom: 16,
  },
  receiveAmountRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  peyoLogo: {
    width: 28,
    height: 28,
    marginRight: 12,
  },
  receiveAmountInfo: {
    flex: 1,
  },
  receiveLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 4,
  },
  usdReceiveAmount: {
    fontSize: 24,
    fontWeight: "600",
  },
  exchangeRateSection: {
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  exchangeRateText: {
    fontSize: 13,
    fontWeight: "500",
  },
});
