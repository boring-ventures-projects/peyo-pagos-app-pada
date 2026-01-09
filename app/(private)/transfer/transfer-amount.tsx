import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
} from 'react-native';
import Shimmer from '@/app/components/shared/Shimmer';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedButton } from '@/app/components/ThemedButton';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useTransferNavigation } from '@/app/hooks/useTransferNavigation';
import { useTransferStore } from '@/app/store/transferStore';
import { useWalletBalanceStore } from '@/app/store/walletBalanceStore';
import { useAuthStore } from '@/app/store/authStore';
import { useVirtualAccountStore } from '@/app/store/virtualAccountStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { WalletSelectorModal } from '@/app/components/wallet/WalletSelectorModal';
import { 
  TransferRecipient, 
  BridgeTransferCurrency, 
  BridgePaymentRail 
} from '@/app/types/TransferTypes';
import { Wallet } from '@/app/types/WalletTypes';
import { cryptoTransferService } from '@/app/services/cryptoTransferService';
import { individualWalletService, IndividualWalletBalance } from '@/app/services/individualWalletService';
import { walletBalanceService } from '@/app/services/walletBalanceService';
import { formatAmountDisplay, formatAmountInput } from '@/app/utils/formatters';

export default function TransferAmountScreen() {
  const params = useLocalSearchParams();
  const [amount, setAmount] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<BridgeTransferCurrency>('usdc');
  const [selectedPaymentRail, setSelectedPaymentRail] = useState<BridgePaymentRail>('ethereum');
  const [description, setDescription] = useState('');
  const [memo, setMemo] = useState('');
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [amountValidation, setAmountValidation] = useState<{
    valid: boolean;
    message?: string;
  } | null>(null);
  const [walletBalance, setWalletBalance] = useState<IndividualWalletBalance | null>(null);
  const [isLoadingWalletBalance, setIsLoadingWalletBalance] = useState(false);

  const { navigateToTransferConfirmation, navigateBack } = useTransferNavigation();
  const { user, profile, wallets } = useAuthStore();
  const { balanceData } = useWalletBalanceStore();
  const { virtualAccounts } = useVirtualAccountStore();
  const { bridgeCustomerId } = useBridgeStore();
  const {
    calculatedFees,
    isCalculatingFees,
    feeCalculationError,
    transferLimits,
    calculateTransferFees,
    clearCalculatedFees,
    checkTransferLimit,
  } = useTransferStore();

  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const backgroundColor = useThemeColor({}, 'background');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');

  // Reconstruct recipient from params
  const recipient: TransferRecipient = {
    id: params.recipientId as string,
    name: params.recipientName as string,
    type: params.recipientType as 'internal_user' | 'external_address' | 'saved_address',
    address: params.recipientAddress as string,
    customerId: params.recipientCustomerId as string,
    walletId: params.recipientWalletId as string,
    paymentRail: params.recipientPaymentRail as BridgePaymentRail,
    memo: params.recipientMemo as string,
    isVerified: true,
  };

  // Get supported currencies filtered by active virtual accounts only
  const allSupportedCurrencies = cryptoTransferService.getSupportedTransferCurrencies();
  const supportedRails = cryptoTransferService.getSupportedPaymentRails();
  
  // Filter currencies to only include those with active virtual accounts
  const supportedCurrencies = allSupportedCurrencies.filter(currency => {
    const hasActiveAccount = virtualAccounts.some(account => 
      account.currency === currency.code && account.isActive && account.status === 'active'
    );
    return hasActiveAccount;
  });

  // Filter payment rails based on selected currency
  const availableRails = supportedRails.filter(rail =>
    rail.supportedCurrencies.includes(selectedCurrency)
  );

  // Set initial currency to first available currency with active virtual account
  useEffect(() => {
    if (supportedCurrencies.length > 0 && !supportedCurrencies.find(c => c.code === selectedCurrency)) {
      setSelectedCurrency(supportedCurrencies[0].code);
    }
  }, [supportedCurrencies, selectedCurrency]);

  // Set initial payment rail when currency changes
  useEffect(() => {
    if (recipient.type === 'external_address' && recipient.paymentRail) {
      setSelectedPaymentRail(recipient.paymentRail);
    } else if (availableRails.length > 0 && !availableRails.find(r => r.rail === selectedPaymentRail)) {
      setSelectedPaymentRail(availableRails[0].rail);
    }
  }, [selectedCurrency, availableRails, recipient.paymentRail, recipient.type, selectedPaymentRail]);

  // Set initial memo from recipient
  useEffect(() => {
    if (recipient.memo) {
      setMemo(recipient.memo);
    }
  }, [recipient.memo]);

  // Load individual wallet balance when wallet changes (OPTIMIZED - uses cached data)
  const loadWalletBalance = useCallback(async (wallet: Wallet) => {
    if (!wallet || !bridgeCustomerId) return;
    
    setIsLoadingWalletBalance(true);
    try {
      console.log('💸 [OPTIMIZED] Loading wallet balance for transfer from cache/bulk API...');
      const result = await walletBalanceService.getIndividualWalletBalance(bridgeCustomerId, wallet.bridgeWalletId);
      if (result.success && result.data) {
        // Convert to IndividualWalletBalance format for compatibility
        const individualBalanceData: IndividualWalletBalance = {
          walletId: result.data.walletId,
          balance: result.data.balance,
          formattedBalance: result.data.formattedBalance,
          currency: result.data.currency,
          lastUpdated: result.data.lastUpdated,
        };
        setWalletBalance(individualBalanceData);
        console.log('✅ [OPTIMIZED] Transfer wallet balance loaded from cache/bulk API (no individual API call)');
      } else {
        console.error('Failed to load wallet balance:', result.error);
        setWalletBalance(null);
      }
    } catch (error) {
      console.error('Error loading wallet balance:', error);
      setWalletBalance(null);
    } finally {
      setIsLoadingWalletBalance(false);
    }
  }, [bridgeCustomerId]);

  // Set initial wallet selection - first available wallet
  useEffect(() => {
    if (wallets.length > 0 && !selectedWallet) {
      const firstWallet = wallets[0];
      setSelectedWallet(firstWallet);
      loadWalletBalance(firstWallet);
    }
  }, [wallets, selectedWallet, loadWalletBalance]);

  // Load balance when selected wallet changes
  useEffect(() => {
    if (selectedWallet) {
      loadWalletBalance(selectedWallet);
    }
  }, [selectedWallet, loadWalletBalance]);

  // Get current balance for selected wallet and currency
  const getCurrentBalance = useCallback(() => {
    if (!selectedWallet || !walletBalance) return 0;
    
    // Use individual wallet balance instead of total balance
    if (selectedCurrency === 'usdc' && walletBalance.currency.toLowerCase() === 'usdc') {
      return parseFloat(walletBalance.balance) || 0;
    }
    return 0;
  }, [selectedWallet, walletBalance, selectedCurrency]);

  // Debounced fee calculation
  const feeCalculationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  const debouncedCalculateFees = useCallback(() => {
    if (feeCalculationTimeoutRef.current) {
      clearTimeout(feeCalculationTimeoutRef.current);
    }
    
    feeCalculationTimeoutRef.current = setTimeout(() => {
      const numAmount = parseFloat(amount);
      if (numAmount > 0 && selectedCurrency && selectedPaymentRail) {
        const feeParams = {
          sourceCurrency: selectedCurrency,
          destinationCurrency: selectedCurrency,
          amount: numAmount,
          paymentRail: selectedPaymentRail,
          transferType: recipient.type === 'internal_user' ? 'internal_customer' : 'external_wallet' as any,
        };
        calculateTransferFees(feeParams);
      } else {
        clearCalculatedFees();
      }
    }, 800); // 800ms debounce for fee calculation
  }, [amount, selectedCurrency, selectedPaymentRail, recipient.type, calculateTransferFees, clearCalculatedFees]);

  // Calculate fees when amount or currency changes (debounced)
  useEffect(() => {
    debouncedCalculateFees();
    
    // Cleanup timeout on unmount
    return () => {
      if (feeCalculationTimeoutRef.current) {
        clearTimeout(feeCalculationTimeoutRef.current);
      }
    };
  }, [debouncedCalculateFees]);

  // Real-time amount validation
  const validateAmountRealTime = useCallback((value: string) => {
    if (!value || value === '0' || value === '0.') {
      setAmountValidation(null);
      return;
    }

    const numAmount = parseFloat(value);
    const selectedCurrencyInfo = supportedCurrencies.find(c => c.code === selectedCurrency);
    const minAmount = parseFloat(selectedCurrencyInfo?.minTransferAmount || '0.01');

    // Check minimum amount
    if (numAmount < minAmount) {
      setAmountValidation({
        valid: false,
        message: `Mínimo ${minAmount} ${selectedCurrency.toUpperCase()}`
      });
      return;
    }

    // Check wallet-specific balance
    const walletBalance = getCurrentBalance();
    if (selectedCurrency === 'usdc' && walletBalance < numAmount) {
      setAmountValidation({
        valid: false,
        message: 'Saldo insuficiente'
      });
      return;
    }

    // Valid amount
    setAmountValidation({
      valid: true,
      message: 'Cantidad válida'
    });
  }, [selectedCurrency, supportedCurrencies, getCurrentBalance]);

  // Handle amount input
  const handleAmountChange = useCallback((value: string) => {
    // Convert comma to period for iOS keyboard compatibility
    const valueWithPeriod = value.replace(/,/g, '.');

    // Only allow numbers and decimal point
    const cleanValue = valueWithPeriod.replace(/[^0-9.]/g, '');

    // Prevent multiple decimal points
    const parts = cleanValue.split('.');
    if (parts.length > 2) return;

    // Limit decimal places based on currency
    const selectedCurrencyInfo = supportedCurrencies.find(c => c.code === selectedCurrency);
    const decimals = selectedCurrencyInfo?.decimals || 6;

    if (parts[1] && parts[1].length > decimals) return;

    setAmount(cleanValue);
    validateAmountRealTime(cleanValue);
  }, [selectedCurrency, supportedCurrencies, validateAmountRealTime]);

  // Handle preset amount buttons (only if wallet has enough balance)
  const handlePresetAmount = useCallback((value: number) => {
    const walletBalance = getCurrentBalance();
    if (walletBalance >= value) {
      const valueStr = value.toString();
      setAmount(valueStr);
      validateAmountRealTime(valueStr);
    }
  }, [getCurrentBalance, validateAmountRealTime]);

  // Handle wallet selection
  const handleWalletSelect = useCallback((wallet: Wallet) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
    // Reset amount when changing wallets
    setAmount('');
    setAmountValidation(null);
    // Load balance for new wallet
    loadWalletBalance(wallet);
  }, [loadWalletBalance]);

  // Check if preset amount is available for current wallet
  const isPresetAvailable = useCallback((preset: number) => {
    const walletBalance = getCurrentBalance();
    return walletBalance >= preset;
  }, [getCurrentBalance]);

  // Handle max amount for selected wallet
  const handleMaxAmount = useCallback(() => {
    const walletBalance = getCurrentBalance();
    if (walletBalance > 0 && selectedCurrency === 'usdc') {
      // Leave some buffer for fees and floor to 2 decimals
      const adjustedMax = Math.max(0, Math.floor((walletBalance - 0.01) * 100) / 100);
      const adjustedMaxStr = formatAmountInput(adjustedMax.toString(), selectedCurrency);
      setAmount(adjustedMaxStr);
      validateAmountRealTime(adjustedMaxStr);
    }
  }, [getCurrentBalance, selectedCurrency, validateAmountRealTime]);

  // Validate transfer
  const validateTransfer = useCallback(() => {
    const numAmount = parseFloat(amount);
    
    if (!numAmount || numAmount <= 0) {
      return { valid: false, error: 'Por favor ingrese una cantidad válida' };
    }

    // Check minimum amount
    const selectedCurrencyInfo = supportedCurrencies.find(c => c.code === selectedCurrency);
    const minAmount = parseFloat(selectedCurrencyInfo?.minTransferAmount || '0.01');
    
    if (numAmount < minAmount) {
      return { 
        valid: false, 
        error: `La cantidad mínima es ${minAmount} ${selectedCurrency.toUpperCase()}` 
      };
    }

    // Check wallet-specific balance
    const walletBalance = getCurrentBalance();
    if (selectedCurrency === 'usdc') {
      if (walletBalance < numAmount) {
        return {
          valid: false,
          error: `Saldo insuficiente. Disponible: ${formatAmountDisplay(getFormattedBalance(), selectedCurrency)} ${selectedCurrency.toUpperCase()}`
        };
      }
    }

    // Check transfer limits
    if (transferLimits) {
      const limitCheck = checkTransferLimit(numAmount, selectedCurrency);
      if (!limitCheck.allowed) {
        return { valid: false, error: limitCheck.reason };
      }
    }

    return { valid: true };
  }, [amount, selectedCurrency, supportedCurrencies, getCurrentBalance, transferLimits, checkTransferLimit]);

  // Handle continue
  const handleContinue = useCallback(() => {
    const validation = validateTransfer();
    
    if (!validation.valid) {
      Alert.alert('Error', validation.error);
      return;
    }

    if (!selectedWallet) {
      Alert.alert('Error', 'Selecciona una billetera para continuar');
      return;
    }

    navigateToTransferConfirmation(
      recipient,
      amount,
      selectedCurrency,
      selectedPaymentRail,
      selectedWallet,
      description.trim() || undefined,
      memo.trim() || undefined
    );
  }, [validateTransfer, navigateToTransferConfirmation, recipient, amount, selectedCurrency, selectedPaymentRail, selectedWallet, description, memo]);


  // Format balance with 2 decimals floored down
  const getFormattedBalance = () => {
    const balance = getCurrentBalance();
    return Math.floor(balance * 100) / 100; // Floor to 2 decimals
  };

  // Check if payment rail supports memo
  const selectedRailInfo = availableRails.find(rail => rail.rail === selectedPaymentRail);
  const memoSupported = selectedRailInfo?.memoSupported || false;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Wallet Selector */}
          <View style={[styles.walletSection, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.sectionTitle}>Billetera de origen</ThemedText>
            <TouchableOpacity
              style={[styles.walletSelector, { backgroundColor: cardColor, borderColor }]}
              onPress={() => setShowWalletSelector(true)}
              disabled={wallets.length === 0}
            >
              {selectedWallet ? (
                <>
                  <View style={styles.walletIcon}>
                    <ThemedText style={styles.walletIconText}>
                      {selectedWallet.chain === 'solana' ? '🟣' : selectedWallet.chain === 'base' ? '🔵' : '💳'}
                    </ThemedText>
                  </View>
                  <View style={styles.walletInfo}>
                    <ThemedText style={styles.walletName} numberOfLines={1}>
                      {selectedWallet.wallet_name || 'Billetera'}
                    </ThemedText>
                    <ThemedText style={[styles.walletAddress, { color: subtextColor }]} numberOfLines={1}>
                      {`${selectedWallet.address.slice(0, 6)}...${selectedWallet.address.slice(-6)}`} · {selectedWallet.chain.toUpperCase()}
                    </ThemedText>
                    <ThemedText style={[styles.walletBalance, { color: tintColor }]}>
                      {isLoadingWalletBalance ? (
                        'Cargando saldo...'
                      ) : (
                        `Saldo: ${formatAmountDisplay(getFormattedBalance(), 'USDC')} USDC`
                      )}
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

          {/* Recipient Info */}
          <View style={[styles.recipientCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={[styles.recipientIcon, { backgroundColor: tintColor + '15' }]}>
              <Ionicons
                name={recipient.type === 'internal_user' ? 'person' : 'wallet'}
                size={24}
                color={tintColor}
              />
            </View>
            <View style={styles.recipientInfo}>
              <ThemedText style={styles.recipientName}>{recipient.name}</ThemedText>
              <ThemedText style={[styles.recipientDetail, { color: subtextColor }]}>
                {recipient.type === 'internal_user' ? 'Usuario Peyo Pagos' : 
                 `${recipient.address?.slice(0, 8)}...${recipient.address?.slice(-6)}`}
              </ThemedText>
            </View>
          </View>

          {/* Amount Input */}
          <View style={[styles.amountSection, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.sectionTitle}>Cantidad</ThemedText>
            
            <View style={[
              styles.amountInputContainer, 
              amountValidation?.valid === false ? { borderColor: errorColor } : 
              amountValidation?.valid === true ? { borderColor: successColor } : {}
            ]}>
              <ThemedText style={[styles.currencySymbol, { color: textColor }]}>
                {supportedCurrencies.find(c => c.code === selectedCurrency)?.symbol || selectedCurrency.toUpperCase()}
              </ThemedText>
              <TextInput
                style={[
                  styles.amountInput, 
                  { color: textColor },
                  amountValidation ? { paddingRight: 32 } : {}
                ]}
                value={amount}
                onChangeText={handleAmountChange}
                placeholder="0.00"
                placeholderTextColor={subtextColor}
                keyboardType="numeric"
                autoFocus
              />
              {amountValidation && (
                <View style={styles.amountValidationIndicator}>
                  <Ionicons
                    name={amountValidation.valid ? "checkmark-circle" : "alert-circle"}
                    size={16}
                    color={amountValidation.valid ? successColor : errorColor}
                  />
                </View>
              )}
            </View>

            {/* Validation Message */}
            {amountValidation?.message && (
              <View style={styles.amountValidationMessage}>
                <ThemedText style={[
                  styles.validationText,
                  { color: amountValidation.valid ? successColor : errorColor }
                ]}>
                  {amountValidation.message}
                </ThemedText>
              </View>
            )}

            {/* Balance Display */}
            <View style={styles.balanceRow}>
              <ThemedText style={[styles.balanceText, { color: subtextColor }]}>
                {isLoadingWalletBalance ? (
                  'Cargando saldo disponible...'
                ) : (
                  `Disponible: ${formatAmountDisplay(getFormattedBalance(), selectedCurrency)} ${selectedCurrency.toUpperCase()}`
                )}
              </ThemedText>
              <TouchableOpacity 
                onPress={handleMaxAmount} 
                disabled={!selectedWallet || isLoadingWalletBalance}
              >
                <ThemedText style={[styles.maxButton, { 
                  color: (selectedWallet && !isLoadingWalletBalance) ? tintColor : subtextColor 
                }]}>MAX</ThemedText>
              </TouchableOpacity>
            </View>

            {/* Preset Amounts */}
            <View style={styles.presetAmounts}>
              {[10, 25, 50, 100].map((preset) => {
                const isAvailable = isPresetAvailable(preset);
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[
                      styles.presetButton, 
                      { 
                        borderColor: isAvailable ? borderColor : subtextColor,
                        opacity: isAvailable ? 1 : 0.5
                      }
                    ]}
                    onPress={() => handlePresetAmount(preset)}
                    disabled={!isAvailable || isLoadingWalletBalance}
                  >
                    <ThemedText style={[
                      styles.presetButtonText,
                      { color: isAvailable ? textColor : subtextColor }
                    ]}>
                      {preset}
                    </ThemedText>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Currency Info (Descriptive Only) */}
          <View style={[styles.infoSection, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.sectionTitle}>Moneda</ThemedText>
            <View style={styles.infoRow}>
              <ThemedText style={styles.infoLabel}>
                {supportedCurrencies.find(c => c.code === selectedCurrency)?.name || 'USDC'}
              </ThemedText>
              <ThemedText style={[styles.infoValue, { color: tintColor }]}>
                {selectedCurrency.toUpperCase()}
              </ThemedText>
            </View>
          </View>

          {/* Payment Rail Info (Descriptive Only - for external transfers) */}
          {recipient.type === 'external_address' && (
            <View style={[styles.infoSection, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Red blockchain</ThemedText>
              <View style={styles.infoRow}>
                <ThemedText style={styles.infoLabel}>
                  {selectedRailInfo?.name || selectedPaymentRail}
                </ThemedText>
                <ThemedText style={[styles.infoValue, { color: subtextColor }]}>
                  {selectedRailInfo?.avgConfirmationTime || 'Desconocido'}
                </ThemedText>
              </View>
            </View>
          )}

          {/* Fee Display */}
          {calculatedFees && (
            <View style={[styles.feeSection, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Resumen de envío</ThemedText>

              <View style={styles.feeRow}>
                <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                  Monto a enviar
                </ThemedText>
                <ThemedText style={styles.feeValue}>
                  {formatAmountDisplay(amount, selectedCurrency)} {selectedCurrency.toUpperCase()}
                </ThemedText>
              </View>

              {calculatedFees.bridgeFee && (
                <View style={styles.feeRow}>
                  <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                    Comisión {calculatedFees.bridgeFee.percent && typeof calculatedFees.bridgeFee.percent !== 'undefined' ? `(${formatAmountDisplay(calculatedFees.bridgeFee.percent)}%)` : ''}
                  </ThemedText>
                  <ThemedText style={[styles.feeValue, styles.feeDeduction]}>
                    -{formatAmountDisplay(calculatedFees.bridgeFee.amount, calculatedFees.bridgeFee.currency)} {calculatedFees.bridgeFee.currency.toUpperCase()}
                  </ThemedText>
                </View>
              )}

              {calculatedFees.networkFee && parseFloat(calculatedFees.networkFee.amount) > 0 && (
                <View style={styles.feeRow}>
                  <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                    Comisión de red
                  </ThemedText>
                  <ThemedText style={[styles.feeValue, styles.feeDeduction]}>
                    -{calculatedFees.networkFee.amount} {calculatedFees.networkFee.currency.toUpperCase()}
                  </ThemedText>
                </View>
              )}

              <View style={[styles.feeRow, styles.totalFeeRow, { borderTopColor: borderColor }]}>
                <ThemedText style={styles.totalFeeLabel}>Total a recibir</ThemedText>
                <ThemedText style={[styles.totalFeeValue, { color: tintColor }]}>
                  {(() => {
                    const amountNum = parseFloat(amount);
                    const bridgeFee = calculatedFees.bridgeFee ? parseFloat(calculatedFees.bridgeFee.amount) : 0;
                    const networkFee = calculatedFees.networkFee ? parseFloat(calculatedFees.networkFee.amount) : 0;
                    const totalReceived = amountNum - bridgeFee - networkFee;
                    return formatAmountDisplay(totalReceived, selectedCurrency);
                  })()} {selectedCurrency.toUpperCase()}
                </ThemedText>
              </View>
            </View>
          )}

          {/* Fee Calculation Loading/Error */}
          {isCalculatingFees && (
            <View style={[styles.feeSection, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Comisiones</ThemedText>
              <Shimmer>
                <View style={styles.feeLoadingContainer}>
                  <View style={[styles.feeShimmerLine, { backgroundColor: borderColor }]} />
                  <View style={[styles.feeShimmerLine, styles.feeShimmerLineSmall, { backgroundColor: borderColor }]} />
                  <View style={[styles.feeShimmerLine, styles.feeShimmerLineTotal, { backgroundColor: borderColor }]} />
                </View>
              </Shimmer>
            </View>
          )}

          {feeCalculationError && (
            <View style={[styles.feeSection, { backgroundColor: cardColor, borderColor }]}>
              <View style={styles.feeErrorContainer}>
                <Ionicons name="alert-circle" size={20} color={errorColor} />
                <ThemedText style={[styles.feeErrorText, { color: errorColor }]}>
                  Error calculando comisiones
                </ThemedText>
              </View>
            </View>
          )}

          {/* Keep description since it exists in schema.transactions */}

          {/* Memo (if supported) */}
          {memoSupported && (
            <View style={[styles.descriptionSection, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>
                Memo {selectedRailInfo?.memoRequired ? '(Requerido)' : '(Opcional)'}
              </ThemedText>
              <TextInput
                style={[styles.descriptionInput, { color: textColor, borderColor }]}
                value={memo}
                onChangeText={setMemo}
                placeholder="Ingrese memo para la transacción"
                placeholderTextColor={subtextColor}
                maxLength={50}
              />
            </View>
          )}
        </ScrollView>

        {/* Continue Button */}
        <View style={styles.buttonContainer}>
          <ThemedButton
            title="Continuar"
            onPress={handleContinue}
            disabled={!amount || parseFloat(amount) <= 0 || isCalculatingFees || !selectedWallet || isLoadingWalletBalance}
          />
        </View>
      </SafeAreaView>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        visible={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        wallets={wallets}
        selectedWalletId={selectedWallet?.id}
        onWalletSelect={handleWalletSelect}
        title="Seleccionar Billetera de Origen"
        subtitle="Elige la billetera desde la que enviarás los fondos"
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingBottom: 16,
  },
  recipientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  recipientIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  recipientInfo: {
    flex: 1,
  },
  recipientName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  recipientDetail: {
    fontSize: 14,
  },
  amountSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 2,
    borderRadius: 12,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 8,
    position: 'relative',
  },
  amountValidationIndicator: {
    position: 'absolute',
    right: 12,
    top: '50%',
    transform: [{ translateY: -8 }],
  },
  amountValidationMessage: {
    marginTop: 4,
    marginBottom: 8,
  },
  validationText: {
    fontSize: 14,
    fontWeight: '500',
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '600',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'left',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  balanceText: {
    fontSize: 14,
  },
  maxButton: {
    fontSize: 14,
    fontWeight: '600',
  },
  presetAmounts: {
    flexDirection: 'row',
    gap: 8,
  },
  presetButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  presetButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  selectorSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  selectorContent: {
    flex: 1,
  },
  selectorLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  selectorValue: {
    fontSize: 14,
  },
  optionsList: {
    marginTop: 8,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  optionValue: {
    fontSize: 14,
  },
  feeSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  feeLabel: {
    fontSize: 14,
  },
  feeValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  feeDeduction: {
    color: '#EF4444', // red-500
  },
  totalFeeRow: {
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 8,
    marginBottom: 0,
  },
  totalFeeLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  totalFeeValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  feeLoadingContainer: {
    gap: 8,
    paddingVertical: 4,
  },
  feeShimmerLine: {
    height: 16,
    borderRadius: 4,
    marginBottom: 8,
  },
  feeShimmerLineSmall: {
    width: '60%',
  },
  feeShimmerLineTotal: {
    height: 20,
    width: '80%',
  },
  feeLoadingText: {
    fontSize: 14,
  },
  feeErrorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  feeErrorText: {
    fontSize: 14,
    fontWeight: '500',
  },
  descriptionSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  descriptionInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 44,
  },
  buttonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  // Wallet selector styles
  walletSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  walletSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  walletIcon: {
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletIconText: {
    fontSize: 24,
  },
  walletInfo: {
    flex: 1,
  },
  walletName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  walletAddress: {
    fontSize: 12,
    fontFamily: 'monospace',
    marginBottom: 2,
  },
  walletBalance: {
    fontSize: 12,
    fontWeight: '500',
  },
  // Info section styles (for descriptive-only currency/network)
  infoSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
});