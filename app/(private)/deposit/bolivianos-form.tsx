import { FormField } from "@/app/components/FormField";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import Shimmer from "@/app/components/shared/Shimmer";
import { ActiveQRModal } from "@/app/components/deposit/ActiveQRModal";
import { WalletSelectorModal } from "@/app/components/wallet/WalletSelectorModal";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useAuthStore } from "@/app/store/authStore";
import { useBinanceStore } from "@/app/store/binanceStore";
import { Wallet } from "@/app/types/WalletTypes";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { Formik } from "formik";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Yup from "yup";
import { formatAmountDisplay, formatAmountInput } from '@/app/utils/formatters';

const MAX_DEPOSIT = 4000; // Maximum deposit in Bolivianos

// Dynamic validation schema that updates with real exchange rate limits
const createBolivianosFormSchema = (maxBob: number, currentRate: number | null) => Yup.object().shape({
  amount: Yup.string()
    .required("El monto es requerido")
    .test("is-valid-amount", "Ingresa un monto válido", (value) => {
      if (!value) return false;
      const numericAmount = parseFloat(value.replace(",", "."));
      return !isNaN(numericAmount) && numericAmount > 0;
    })
    .test("min-usd-equivalent", "El monto mínimo equivale a 1.00 USD", (value) => {
      if (!value || !currentRate) return true; // Skip if no rate available
      const numericAmount = parseFloat(value.replace(",", "."));
      if (isNaN(numericAmount)) return false;
      
      const usdEquivalent = numericAmount / currentRate;
      return usdEquivalent >= 1.00; // Minimum 1 USD equivalent
    })
    .test("max-amount", `El monto máximo es ${formatAmountDisplay(maxBob, 'BOB')} Bs`, (value) => {
      if (!value) return true; // Let required validation handle empty values
      const numericAmount = parseFloat(value.replace(",", "."));
      return numericAmount <= maxBob;
    }),
});

interface FormValues {
  amount: string;
  walletId: string;
}

export default function BolivianosFormScreen() {
  const router = useRouter();
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");

  // Get stores
  const { user, wallets, walletsLoading, loadUserWallets } = useAuthStore();
  const { 
    getCurrentRate,
    isLoading: rateLoading, 
    fetchRate, 
    lastError: rateError
  } = useBinanceStore();

  // Wallet selector state
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  
  // Active QR modal state
  const [showActiveQRModal, setShowActiveQRModal] = useState(false);
  const [activeQRData, setActiveQRData] = useState<any>(null);

  // Get current rate for BOB
  const currentRateData = getCurrentRate('BOB');
  const baseRate = currentRateData?.rate || null;
  // Apply +1.2% markup to the base rate for calculations
  const currentRate = baseRate ? baseRate * 1.012 : null;

  // Local state
  const [calculatedUSD, setCalculatedUSD] = useState<number | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formikRef = useRef<any>(null);

  // Fetch fresh rate when screen comes into focus (for updated rates)
  useFocusEffect(
    useCallback(() => {
      console.log('💱 Refreshing exchange rates for current market prices');
      fetchRate(100, 'BOB', true); // Force refresh when screen gains focus
      
      // Reset form values when returning to the screen
      if (formikRef.current) {
        formikRef.current.resetForm();
        setCalculatedUSD(null);
        setIsCalculating(false);
        // Clear any pending debounce timeout
        if (debounceRef.current) {
          clearTimeout(debounceRef.current);
          debounceRef.current = null;
        }
      }
    }, [fetchRate])
  );

  // Load wallets when component mounts
  useEffect(() => {
    if (user && wallets.length === 0 && !walletsLoading) {
      loadUserWallets();
    }
  }, [user, wallets.length, walletsLoading, loadUserWallets]);

  // Select first wallet by default when wallets are loaded
  useEffect(() => {
    if (wallets.length > 0 && !selectedWallet) {
      setSelectedWallet(wallets[0]);
    }
  }, [wallets, selectedWallet]);

  const handleBackPress = () => {
    router.back();
  };

  const calculateUSDAmount = async (bobAmount: number) => {
    if (!bobAmount || bobAmount <= 0) {
      setCalculatedUSD(null);
      return;
    }

    setIsCalculating(true);
    
    try {
      // Calculate equivalent USD for this BOB amount
      const estimatedUSD = bobAmount / (currentRate || 14.0); // Use current rate or fallback
      
      // Fetch fresh rate for this specific USD amount to get accurate conversion
      const result = await fetchRate(estimatedUSD);
      
      if (result.success && result.rate) {
        // Now calculate the exact USD amount that would give us the BOB amount
        // Use higher precision for calculation and store with 6 decimal places
        const exactUSD = bobAmount / result.rate;
        setCalculatedUSD(parseFloat(formatAmountInput(exactUSD.toString())));
      } else {
        setCalculatedUSD(null);
      }
    } catch (error) {
      console.error('Error calculating USD amount:', error);
      setCalculatedUSD(null);
    } finally {
      setIsCalculating(false);
    }
  };

  const handleSubmit = async (values: FormValues, helpers: { setSubmitting: (isSubmitting: boolean) => void; setFieldError: (field: string, message: string) => void }) => {
    if (!calculatedUSD || !selectedWallet) {
      helpers.setFieldError('amount', 'No se pudo calcular el monto en USD');
      helpers.setSubmitting(false);
      return;
    }

    // This validation is already handled by the schema and button disabled state
    // Keeping for safety but the condition should never be true
    if (calculatedUSD < 1.0) {
      helpers.setFieldError('amount', 'El monto mínimo equivale a 1.00 USD');
      helpers.setSubmitting(false);
      return;
    }

    try {
      // Check for active QR before generating new one
      const { qrAnalyticsService } = await import('@/app/services/qrAnalyticsService');
      const activeQRCheck = await qrAnalyticsService.hasActiveQRPayment(user?.id || '');
      
      if (activeQRCheck.hasActive && activeQRCheck.activeQR) {
        setActiveQRData(activeQRCheck.activeQR);
        setShowActiveQRModal(true);
        helpers.setSubmitting(false);
        return;
      }

      console.log('Values params: ', values);

      // Use high precision for USD amount to avoid rounding errors
      const preciseUSDAmount = parseFloat(formatAmountInput(calculatedUSD.toString()));
      
      // Parse the original BOB amount entered by the user
      const originalBobAmount = parseFloat(values.amount.replace(",", "."));
      
      // Navigate to QR display screen with calculated USD amount and wallet info
      router.push({
        pathname: "/(private)/deposit/qr-display",
        params: {
          amount: values.amount,
          bobAmount: originalBobAmount.toString(), // Pass original BOB amount
          usdAmount: preciseUSDAmount.toString(),
          walletId: selectedWallet.id,
          walletName: selectedWallet.wallet_name || 'Billetera',
          walletAddress: selectedWallet.address,
        },
      });
    } catch (error) {
      console.error('Error generating QR:', error);
      helpers.setFieldError('amount', 'Error al generar el QR. Inténtalo de nuevo.');
    } finally {
      // Ensure submit state resets to re-enable button if user returns
      helpers.setSubmitting(false);
    }
  };

  const handleWalletSelect = (wallet: Wallet) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
  };

  const handleQRCancelled = () => {
    setActiveQRData(null);
    // Reset form values when QR is cancelled
    if (formikRef.current) {
      formikRef.current.resetForm();
      setCalculatedUSD(null);
      setIsCalculating(false);
      // Clear any pending debounce timeout
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    }
    // The modal will close and user can now generate a new QR
  };

  const handleNavigateHome = () => {
    router.push('/(private)/home');
  };

  const formatWalletAddress = (address: string) => {
    if (address.length <= 12) return address;
    return `${address.slice(0, 6)}...${address.slice(-6)}`;
  };

  const getWalletIcon = (chain: string) => {
    switch (chain.toLowerCase()) {
      case 'solana':
        return '🟣';
      case 'base':
        return '🔵';
      default:
        return '💳';
    }
  };

  const formatAmount = (value: string) => {
    // Convert comma to period for consistent decimal handling
    const textWithPeriod = value.replace(/,/g, '.');
    // Remove all non-numeric characters except period
    const cleaned = textWithPeriod.replace(/[^\d.]/g, "");
    // Ensure only one period
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      return parts[0] + "." + parts.slice(1).join("");
    }
    // Keep period as decimal separator (NOT comma)
    return cleaned;
  };

  const handleAmountChange = (amount: string, setFieldValue: (field: string, value: any) => void) => {
    const formatted = formatAmount(amount);
    setFieldValue("amount", formatted);
    
    const numericAmount = parseFloat(formatted.replace(",", "."));
    // Debounce: compute USD 500ms after user stops typing
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (!isNaN(numericAmount) && numericAmount > 0) {
      debounceRef.current = setTimeout(() => {
        calculateUSDAmount(numericAmount);
      }, 500);
    } else {
      setCalculatedUSD(null);
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    const formatted = formatAmountDisplay(amount, currency);
    const symbol = currency === 'BOB' ? 'Bs' : '$';
    return `${symbol} ${formatted}`;
  };

  const formatRate = (rate: number) => {
    return formatAmountDisplay(rate, 'BOB');
  };


  const initialValues: FormValues = {
    amount: "",
    walletId: selectedWallet?.id || "",
  };

  // Set maximum deposit limit to 4000 BOB
  const maxBobAmount = MAX_DEPOSIT;

  return (
    <ThemedView style={{ flex: 1, backgroundColor }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.headerContainer}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={handleBackPress}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={24} color={textColor} />
              </TouchableOpacity>
              <View style={styles.headerContent}>
                <ThemedText style={styles.headerTitle}>
                  Depósito en Bolivianos
                </ThemedText>
              </View>
            </View>

            {/* Form Section */}
            <View style={styles.formContainer}>
              <View style={styles.sectionHeader}>
                <ThemedText style={styles.sectionTitle}>Generar QR</ThemedText>
                <ThemedText
                  style={[styles.sectionDescription, { color: subtextColor }]}
                >
                  Selecciona el monto que quieres recibir en tu cuenta de
                  PeyoPagos
                </ThemedText>
              </View>

              <Formik
                ref={formikRef}
                initialValues={initialValues}
                validationSchema={createBolivianosFormSchema(maxBobAmount, currentRate)}
                onSubmit={handleSubmit}
              >
                {(formikProps) => (
                  <>
                    {/* Form Fields */}
                    <View style={styles.formFields}>
                      {/* Wallet Selector */}
                      <View style={styles.fieldContainer}>
                        <ThemedText style={styles.fieldLabel}>Billetera de Depósito</ThemedText>
                        <TouchableOpacity
                          style={[styles.walletSelector, { backgroundColor: cardColor, borderColor }]}
                          onPress={() => setShowWalletSelector(true)}
                          disabled={walletsLoading}
                        >
                          {walletsLoading ? (
                            <Shimmer>
                              <View style={styles.walletSelectorShimmer} />
                            </Shimmer>
                          ) : selectedWallet ? (
                            <>
                              <View style={styles.walletIcon}>
                                <ThemedText style={styles.walletIconText}>
                                  {getWalletIcon(selectedWallet.chain)}
                                </ThemedText>
                              </View>
                              <View style={styles.walletInfo}>
                                <ThemedText style={styles.walletName} numberOfLines={1}>
                                  {selectedWallet.wallet_name || 'Billetera'}
                                </ThemedText>
                                <ThemedText style={[styles.walletAddress, { color: subtextColor }]} numberOfLines={1}>
                                  {formatWalletAddress(selectedWallet.address)} · {selectedWallet.chain.toUpperCase()}
                                </ThemedText>
                              </View>
                              <Ionicons name="chevron-down" size={20} color={subtextColor} />
                            </>
                          ) : (
                            <>
                              <View style={styles.walletIcon}>
                                <ThemedText style={styles.walletIconText}>💳</ThemedText>
                              </View>
                              <View style={styles.walletInfo}>
                                <ThemedText style={[styles.walletName, { color: subtextColor }]}>
                                  Selecciona una billetera
                                </ThemedText>
                              </View>
                              <Ionicons name="chevron-down" size={20} color={subtextColor} />
                            </>
                          )}
                        </TouchableOpacity>
                      </View>

                      <FormField
                        label="Monto (Bs)"
                        formikKey="amount"
                        formikProps={formikProps}
                        placeholder="0,00"
                        keyboardType="numeric"
                        autoFocus={false}
                        onChangeText={(text) => handleAmountChange(text, formikProps.setFieldValue)}
                      />

                      {/* Decimal format helper */}
                      <View style={styles.decimalHelperContainer}>
                        <View style={[styles.decimalHelper, { backgroundColor: cardColor, borderColor }]}>
                          <Ionicons
                            name="information-circle"
                            size={16}
                            color="#007AFF"
                            style={{ marginRight: 8 }}
                          />
                          <ThemedText style={[styles.decimalHelperText, { color: textColor }]}>
                            <ThemedText style={[styles.decimalHelperBold, { color: "#007AFF" }]}>
                              Usa punto (.) para decimales
                            </ThemedText>
                            {" "}• Ejemplo: 150.50 Bs
                          </ThemedText>
                        </View>
                      </View>

                      {/* Minimum amount helper text */}
                      <View style={styles.helperTextContainer}>
                        <Ionicons
                          name="information-circle"
                          size={14}
                          color={subtextColor}
                          style={{ marginRight: 4 }}
                        />
                        <ThemedText style={[styles.helperText, { color: subtextColor }]}>
                          Monto mínimo: {currentRate ? formatCurrency(currentRate, 'BOB') : 'calculando...'} (equivalente a 1.00 USD)
                        </ThemedText>
                      </View>
                    </View>

                    {/* Real-time Exchange Rate Info */}
                    <View style={[styles.exchangeInfo, { backgroundColor: cardColor, borderColor }]}>
                      {/* Current Rate Display */}
                      <View style={styles.exchangeRow}>
                        <ThemedText style={styles.exchangeLabel}>
                          Tasa actual
                        </ThemedText>
                        <View style={styles.rateContainer}>
                          {rateLoading ? (
                            <Shimmer>
                              <View style={styles.shimmerBox} />
                            </Shimmer>
                          ) : currentRate ? (
                            <ThemedText style={styles.exchangeValue}>
                              1 USD = {formatRate(currentRate)} BOB
                            </ThemedText>
                          ) : (
                            <ThemedText style={[styles.exchangeValue, { color: '#FF3B30' }]}>
                              Error al obtener tasa
                            </ThemedText>
                          )}
                        </View>
                      </View>

                      {/* USD Conversion Display */}
                      <View style={styles.exchangeRow}>
                        <ThemedText style={styles.exchangeLabel}>
                          Equivalente USD
                        </ThemedText>
                        <View style={styles.rateContainer}>
                          {isCalculating ? (
                            <Shimmer>
                              <View style={styles.shimmerBox} />
                            </Shimmer>
                          ) : calculatedUSD ? (
                            <ThemedText style={[styles.exchangeValue, { color: '#34C759' }]}>
                              {formatCurrency(calculatedUSD, 'USD')}
                            </ThemedText>
                          ) : (
                            <ThemedText style={[styles.exchangeValue, { color: subtextColor }]}>
                              Ingresa un monto
                            </ThemedText>
                          )}
                        </View>
                      </View>

                      {/* Max Deposit Info */}
                      <View style={styles.exchangeRow}>
                        <ThemedText style={styles.exchangeLabel}>
                          Máximo a depositar
                        </ThemedText>
                        <ThemedText style={styles.exchangeValue}>
                          {formatAmountDisplay(maxBobAmount, 'BOB')} BOB
                        </ThemedText>
                      </View>


                      {/* Rate Error Display */}
                      {rateError && (
                        <View style={[styles.errorContainer, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}>
                          <ThemedText style={[styles.errorText, { color: '#FF3B30' }]}>
                            {rateError}
                          </ThemedText>
                          <TouchableOpacity
                            onPress={() => fetchRate(100)}
                            style={styles.retryButton}
                          >
                            <ThemedText style={[styles.retryText, { color: textColor }]}>
                              Reintentar
                            </ThemedText>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    {/* Generate Button */}
                    <View style={styles.buttonContainer}>
                      <ThemedButton
                        title={formikProps.isSubmitting ? "Generando QR..." : "Generar QR"}
                        type="primary"
                        size="large"
                        onPress={() => formikProps.handleSubmit()}
                        style={styles.generateButton}
                        loading={formikProps.isSubmitting}
                        disabled={
                          !formikProps.isValid || 
                          formikProps.isSubmitting || 
                          !calculatedUSD ||
                          !selectedWallet ||
                          rateLoading ||
                          isCalculating ||
                          (!!calculatedUSD && calculatedUSD < 1.0)
                        }
                      />
                    </View>
                  </>
                )}
              </Formik>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        visible={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        wallets={wallets}
        selectedWalletId={selectedWallet?.id}
        onWalletSelect={handleWalletSelect}
        title="Seleccionar Billetera"
        subtitle="Elige la billetera donde quieres recibir tus USDC"
      />

      {/* Active QR Modal */}
      <ActiveQRModal
        visible={showActiveQRModal}
        onClose={() => setShowActiveQRModal(false)}
        activeQR={activeQRData}
        userId={user?.id || ''}
        onQRCancelled={handleQRCancelled}
        onNavigateHome={handleNavigateHome}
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
  formContainer: {
    paddingHorizontal: 20,
  },
  sectionHeader: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 16,
    lineHeight: 22,
  },
  formFields: {
    gap: 20,
    marginBottom: 24,
  },
  exchangeInfo: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 32,
  },
  exchangeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  exchangeLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  exchangeValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  buttonContainer: {
    marginTop: 8,
  },
  generateButton: {
    width: "100%",
  },
  rateContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  errorContainer: {
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: {
    fontSize: 14,
    flex: 1,
  },
  retryButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    backgroundColor: "rgba(0, 0, 0, 0.1)",
  },
  retryText: {
    fontSize: 12,
    fontWeight: "600",
  },
  shimmerBox: {
    width: 120,
    height: 16,
    backgroundColor: "rgba(0, 0, 0, 0.1)",
    borderRadius: 4,
  },
  // Wallet selector styles
  fieldContainer: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 8,
  },
  walletSelector: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  walletIcon: {
    marginRight: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  walletIconText: {
    fontSize: 24,
  },
  walletInfo: {
    flex: 1,
  },
  walletName: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  walletAddress: {
    fontSize: 12,
    fontFamily: "monospace",
  },
  walletSelectorShimmer: {
    width: "100%",
    height: 16,
    backgroundColor: "rgba(0, 0, 0, 0.1)",
    borderRadius: 4,
  },
  helperTextContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: -12,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  helperText: {
    fontSize: 12,
    fontWeight: "400",
  },
  decimalHelperContainer: {
    marginTop: -8,
    marginBottom: 8,
  },
  decimalHelper: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  decimalHelperText: {
    fontSize: 13,
    fontWeight: "400",
    flex: 1,
  },
  decimalHelperBold: {
    fontWeight: "600",
  },
}); 