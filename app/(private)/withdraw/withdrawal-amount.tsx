import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { WalletSelectorModal } from "@/app/components/wallet/WalletSelectorModal";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useWithdrawNavigation } from "@/app/hooks/useWithdrawNavigation";
import { walletBalanceService } from "@/app/services/walletBalanceService";
import { useAuthStore } from "@/app/store/authStore";
import { useBridgeStore } from "@/app/store/bridgeStore";
import { useWalletBalanceStore } from "@/app/store/walletBalanceStore";
import { useFeeStore } from "@/app/store/feeStore";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatAmountDisplay, formatAmountInput } from '@/app/utils/formatters';

export default function WithdrawalAmountScreen() {
  const { method, methodName, destination, destinationName, accountId, accountName, bankName, last4 } = useLocalSearchParams<{ 
    method: string; 
    methodName: string; 
    destination: string; 
    destinationName: string; 
    accountId?: string;
    accountName?: string;
    bankName?: string;
    last4?: string;
  }>();
  const { navigateToHome, navigateToWithdrawalConfirmation } = useWithdrawNavigation();
  const router = useRouter();
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");

  const [amount, setAmount] = useState("");
  const [selectedWallet, setSelectedWallet] = useState<any>(null);
  const [selectedWalletBalance, setSelectedWalletBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [calculatedFee, setCalculatedFee] = useState({ feeAmount: 0, percentage: 0 });
  const [feeDetails, setFeeDetails] = useState<{ percentageFee: number; fixedFee: number; currency: string } | null>(null);

  const { wallets } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const { balanceData } = useWalletBalanceStore();
  const { calculateFee, getFeeForType } = useFeeStore();

  // Load individual wallet balance
  const loadWalletBalance = async (wallet: any) => {
    if (!bridgeCustomerId || !wallet?.bridge_wallet_id) return;

    try {
      setLoadingBalance(true);
      console.log('💳 Loading individual wallet balance for:', wallet.bridge_wallet_id);
      const result = await walletBalanceService.getIndividualWalletBalance(
        bridgeCustomerId,
        wallet.bridge_wallet_id
      );

      if (result.success && result.data) {
        const balance = parseFloat(result.data.balance);
        setSelectedWalletBalance(balance);
        console.log('✅ Wallet balance loaded:', balance, result.data.currency);
      } else {
        console.warn('⚠️ Failed to load wallet balance:', result.error);
        setSelectedWalletBalance(0);
      }
    } catch (error) {
      console.error('Error loading wallet balance:', error);
      setSelectedWalletBalance(0);
    } finally {
      setLoadingBalance(false);
    }
  };

  // Set default wallet on component mount
  useEffect(() => {
    if (wallets && wallets.length > 0 && !selectedWallet) {
      // Select the oldest wallet (first created) as default
      const defaultWallet = wallets.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )[0];
      setSelectedWallet(defaultWallet);
      loadWalletBalance(defaultWallet);
    }
  }, [wallets, selectedWallet, bridgeCustomerId]);

  // Calculate fees whenever amount changes
  useEffect(() => {
    const numeric = parseFloat(amount);
    if (numeric && numeric > 0) {
      // Use destination method for withdrawal fee calculation (us, eu, mx, ach, sepa, spei, etc.)
      const withdrawalMethod = (destination || method || '').toLowerCase();
      console.log('🔍 Withdrawal method:', withdrawalMethod, '(destination:', destination, ', method:', method, ')');
      const fee = calculateFee(numeric, 'WITHDRAWAL_FEE', withdrawalMethod);

      console.log('💸 Calculated fee:', fee);
      // Ensure fee has required properties and they are numbers
      // Convert percentage to number if it's a string
      const feeAmount = typeof fee?.feeAmount === 'number' ? fee.feeAmount : 0;
      const percentage = typeof fee?.percentage === 'number' ? fee.percentage : parseFloat(fee?.percentage as any) || 0;

      setCalculatedFee({
        feeAmount,
        percentage,
      });

      // Get fee configuration for detailed breakdown
      const feeConfig = getFeeForType('WITHDRAWAL_FEE', withdrawalMethod);
      if (feeConfig) {
        // Convert amounts to numbers to avoid string concatenation issues
        const amountRate = typeof feeConfig.amount === 'number' ? feeConfig.amount : parseFloat(feeConfig.amount as any);
        const percentageFee = numeric * (amountRate / 100);
        const fixedFee = feeConfig.fixed_amount
          ? (typeof feeConfig.fixed_amount === 'number' ? feeConfig.fixed_amount : parseFloat(feeConfig.fixed_amount as any))
          : 0;

        console.log('📋 Fee config details:', {
          name: feeConfig.name,
          amount: amountRate,
          fixed_amount: feeConfig.fixed_amount,
          percentageFee,
          fixedFee,
          currency: feeConfig.currency,
        });
        setFeeDetails({
          percentageFee,
          fixedFee,
          currency: feeConfig.currency,
        });
      } else {
        setFeeDetails(null);
      }
    } else {
      setCalculatedFee({ feeAmount: 0, percentage: 0 });
      setFeeDetails(null);
    }
  }, [amount, destination, method, calculateFee, getFeeForType]);

  const handleAmountChange = useCallback((value: string) => {
    // Convert comma to period for iOS keyboard compatibility
    const valueWithPeriod = value.replace(/,/g, '.');

    // Allow only numbers and one decimal point
    const clean = valueWithPeriod.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 6) return; // Max 6 decimal places for USDC
    setAmount(clean);
  }, []);

  const handleContinue = () => {
    const numeric = parseFloat(amount);
    
    // Validate amount
    if (!numeric || numeric <= 0) {
      Alert.alert("Error", "Por favor ingresa un monto válido");
      return;
    }

    // Validate minimum amount based on Bridge requirements
    if (numeric < 1) {
      Alert.alert("Monto mínimo", "El monto mínimo para retirar es 1 USDC");
      return;
    }

    // Validate wallet selection
    if (!selectedWallet) {
      Alert.alert("Error", "Por favor selecciona una billetera de origen");
      return;
    }

    // Check if user has sufficient balance in selected wallet
    if (selectedWalletBalance !== undefined) {
      if (numeric > selectedWalletBalance) {
        Alert.alert("Saldo insuficiente", `Esta billetera solo tiene $${formatAmountDisplay(selectedWalletBalance, 'usdc')} USDC disponible`);
        return;
      }
    }

    navigateToWithdrawalConfirmation(
      method,
      methodName,
      destination,
      destinationName,
      accountId || "demo-account",
      amount,
      selectedWallet.bridgeWalletId // Pass the selected wallet ID
    );
  };

  const handleBackPress = () => {
    router.back();
  };

  const handleWalletSelect = (wallet: any) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
    loadWalletBalance(wallet);
  };

  // Format balance display
  const getWalletBalance = () => {
    if (loadingBalance) {
      return "Cargando...";
    }
    return `$${formatAmountDisplay(selectedWalletBalance, 'usdc')} USDC disponible`;
  };

  // Get destination flag
  const getDestinationFlag = () => {
    const dest = (destination || '').toLowerCase();
    switch (dest) {
      case 'us': return '🇺🇸';
      case 'eu': return '🇪🇺';
      case 'mx': return '🇲🇽';
      default: return '🌍';
    }
  };

  return (
    <>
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
                onPress={handleBackPress}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={24} color={textColor} />
              </TouchableOpacity>
              <View style={styles.headerContent}>
                <ThemedText style={styles.headerTitle}>Monto a retirar</ThemedText>
                <View style={styles.destinationRow}>
                  <Text style={styles.destinationFlag}>{getDestinationFlag()}</Text>
                  <ThemedText style={[styles.headerSubtitle, { color: subtextColor }]}>
                    {methodName} • {destinationName}
                  </ThemedText>
                </View>
              </View>
            </View>

            {/* Bank Account Info Card */}
            {(accountName || bankName) && (
              <View style={[styles.accountInfoCard, { backgroundColor: cardColor, borderColor }]}>
                <View style={styles.accountInfoHeader}>
                  <View style={[styles.accountInfoIcon, { backgroundColor: tintColor + '20' }]}>
                    <Ionicons name="card-outline" size={20} color={tintColor} />
                  </View>
                  <View style={styles.accountInfoDetails}>
                    <ThemedText style={styles.accountInfoTitle}>
                      {bankName || "Cuenta bancaria"}
                    </ThemedText>
                    <ThemedText style={[styles.accountInfoSubtitle, { color: subtextColor }]}>
                      ••••{last4 || ""}
                    </ThemedText>
                  </View>
                </View>
              </View>
            )}

            {/* Wallet Selection */}
            <View style={[styles.walletSelectorCard, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={[styles.walletSelectorLabel, { color: subtextColor }]}>
                Retirar desde
              </ThemedText>
              <TouchableOpacity
                style={styles.walletSelectorButton}
                onPress={() => setShowWalletSelector(true)}
                activeOpacity={0.8}
              >
                <View style={styles.walletSelectorLeft}>
                  <View style={[styles.walletIcon, { backgroundColor: tintColor + '20' }]}>
                    <Ionicons name="wallet-outline" size={20} color={tintColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.walletName}>
                      {selectedWallet?.wallet_name || "Seleccionar billetera"}
                    </ThemedText>
                    {loadingBalance ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ActivityIndicator size="small" color={subtextColor} />
                        <ThemedText style={[styles.walletBalance, { color: subtextColor }]}>
                          {getWalletBalance()}
                        </ThemedText>
                      </View>
                    ) : (
                      <ThemedText style={[styles.walletBalance, { color: subtextColor }]}>
                        {getWalletBalance()}
                      </ThemedText>
                    )}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={subtextColor} />
              </TouchableOpacity>
            </View>

            {/* Amount Input */}
            <View style={styles.amountContainer}>
              <View style={styles.currencyContainer}>
                <ThemedText style={[styles.currencySymbol, { color: textColor }]}>$</ThemedText>
              </View>
              <TextInput
                style={[styles.amountInput, { color: textColor }]}
                value={amount}
                onChangeText={handleAmountChange}
                placeholder="1.00"
                placeholderTextColor={subtextColor}
                keyboardType="numeric"
                autoFocus
              />
              <ThemedText style={[styles.currencyLabel, { color: subtextColor }]}>USDC</ThemedText>
            </View>

            {/* Fee Breakdown */}
            {amount && parseFloat(amount) > 0 && (
              <View style={[styles.feeBreakdownCard, { backgroundColor: cardColor, borderColor }]}>
                <View style={styles.feeRow}>
                  <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                    Monto a retirar
                  </ThemedText>
                  <ThemedText style={styles.feeValue}>
                    ${formatAmountDisplay(parseFloat(amount), 'usdc')} USDC
                  </ThemedText>
                </View>

                {calculatedFee.feeAmount > 0 && feeDetails && (
                  <View style={styles.feeBreakdownContainer}>
                    {/* Percentage Fee */}
                    {feeDetails.percentageFee > 0 && (
                      <View style={styles.feeRow}>
                        <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                          Comisión porcentual ({(typeof calculatedFee?.percentage === 'number' ? formatAmountInput(calculatedFee.percentage.toString()) : '0.0')}%)
                        </ThemedText>
                        <ThemedText style={[styles.feeValue, styles.feeDeduction]}>
                          -${formatAmountDisplay(feeDetails.percentageFee, 'usdc')} USDC
                        </ThemedText>
                      </View>
                    )}

                    {/* Fixed Fee */}
                    {feeDetails.fixedFee > 0 && (
                      <View style={styles.feeRow}>
                        <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                          Comisión fija
                        </ThemedText>
                        <ThemedText style={[styles.feeValue, styles.feeDeduction]}>
                          -${formatAmountDisplay(feeDetails.fixedFee, feeDetails.currency)} {feeDetails.currency}
                        </ThemedText>
                      </View>
                    )}

                    {/* Total Fee */}
                    <View style={[styles.feeRow, styles.totalFeeRow]}>
                      <ThemedText style={[styles.feeLabel, styles.totalFeeLabel]}>
                        Total comisión
                      </ThemedText>
                      <ThemedText style={[styles.feeValue, styles.feeDeduction, styles.totalFeeValue]}>
                        -${formatAmountDisplay(calculatedFee.feeAmount, 'usdc')} USDC
                      </ThemedText>
                    </View>
                  </View>
                )}

                {/* Fallback: Show simple fee if no details available */}
                {calculatedFee.feeAmount > 0 && !feeDetails && (
                  <View style={styles.feeRow}>
                    <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                      Comisión {typeof calculatedFee.percentage === 'number' && calculatedFee.percentage > 0 ? `(${formatAmountDisplay(calculatedFee.percentage)}%)` : ''}
                    </ThemedText>
                    <ThemedText style={[styles.feeValue, styles.feeDeduction]}>
                      -${formatAmountDisplay(calculatedFee.feeAmount, 'usdc')} USDC
                    </ThemedText>
                  </View>
                )}

                <View style={[styles.feeRow, styles.totalRow, { borderTopColor: borderColor }]}>
                  <ThemedText style={styles.totalLabel}>
                    Total a recibir
                  </ThemedText>
                  {(() => {
                    const totalToReceive = parseFloat(amount) - calculatedFee.feeAmount;
                    const isNegativeOrZero = totalToReceive <= 0;
                    return (
                      <ThemedText style={[styles.totalValue, { color: isNegativeOrZero ? '#EF4444' : '#10B981' }]}>
                        ${formatAmountDisplay(totalToReceive, 'usdc')} USDC
                      </ThemedText>
                    );
                  })()}
                </View>
              </View>
            )}

            {/* Minimum Amount Info */}
            <View style={styles.infoContainer}>
              <Ionicons name="information-circle-outline" size={16} color={subtextColor} />
              <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                Monto mínimo: 1 USDC
              </ThemedText>
            </View>

            {/* Quick Amount Buttons */}
            <View style={styles.quickAmountsContainer}>
              <ThemedText style={[styles.quickAmountsTitle, { color: subtextColor }]}>
                Montos rápidos
              </ThemedText>
              <View style={styles.quickAmountsRow}>
                {[1, 5, 10, 25, 50, 100].map((quickAmount) => (
                  <TouchableOpacity
                    key={quickAmount}
                    style={[styles.quickAmountButton, { 
                      backgroundColor: cardColor, 
                      borderColor 
                    }]}
                    onPress={() => setAmount(quickAmount.toString())}
                    activeOpacity={0.8}
                  >
                    <ThemedText style={styles.quickAmountText}>
                      ${quickAmount}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Continue Button */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.continueButton, { 
                  backgroundColor: amount && selectedWallet ? tintColor : subtextColor,
                  opacity: amount && selectedWallet ? 1 : 0.6
                }]}
                onPress={handleContinue}
                activeOpacity={0.8}
                disabled={!amount || !selectedWallet}
              >
                <ThemedText style={styles.continueButtonText}>
                  Continuar retiro
                </ThemedText>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        visible={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        wallets={wallets || []}
        selectedWalletId={selectedWallet?.id}
        onWalletSelect={handleWalletSelect}
        title="Seleccionar billetera de origen"
        subtitle="Elige la billetera desde donde retirar fondos"
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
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
    marginTop: 4,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 8,
  },
  destinationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  destinationFlag: {
    fontSize: 18,
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: "500",
  },
  accountInfoCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  accountInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  accountInfoIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  accountInfoDetails: {
    flex: 1,
  },
  accountInfoTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  accountInfoSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  walletSelectorCard: {
    marginHorizontal: 20,
    marginBottom: 24,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  walletSelectorLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 12,
  },
  walletSelectorButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  walletSelectorLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  walletIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  walletName: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  walletBalance: {
    fontSize: 14,
    fontWeight: "500",
  },
  amountContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  currencyContainer: {
    // Container for the dollar sign
  },
  currencySymbol: {
    fontSize: 42,
    fontWeight: "bold",
  },
  amountInput: {
    fontSize: 42,
    fontWeight: "bold",
    textAlign: "center",
    minWidth: 150,
    maxWidth: 200,
  },
  currencyLabel: {
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 8,
  },
  feeBreakdownCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  feeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  feeLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  feeValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  feeDeduction: {
    color: "#EF4444", // red-500
  },
  feeBreakdownContainer: {
    marginBottom: 8,
  },
  totalFeeRow: {
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.1)",
    paddingTop: 8,
    marginTop: 4,
    marginBottom: 0,
  },
  totalFeeLabel: {
    fontWeight: "600",
    fontSize: 15,
  },
  totalFeeValue: {
    fontWeight: "700",
    fontSize: 15,
  },
  totalRow: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 4,
    marginBottom: 0,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "700",
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "700",
  },
  infoContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    marginBottom: 24,
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
  },
  quickAmountsContainer: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  quickAmountsTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 16,
  },
  quickAmountsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  quickAmountButton: {
    width: "30%",
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: "600",
  },
  buttonContainer: {
    paddingHorizontal: 20,
    marginTop: 16,
  },
  continueButton: {
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  continueButtonText: {
    fontSize: 18,
    fontWeight: "600",
    color: "white",
  },
}); 