import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedButton } from '@/app/components/ThemedButton';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useTransferNavigation } from '@/app/hooks/useTransferNavigation';
import { useTransferStore } from '@/app/store/transferStore';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { 
  TransferRecipient, 
  BridgeTransferCurrency, 
  BridgePaymentRail,
  InternalTransferParams,
  ExternalTransferParams
} from '@/app/types/TransferTypes';
import { cryptoTransferService } from '@/app/services/cryptoTransferService';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function TransferConfirmationScreen() {
  const params = useLocalSearchParams();
  const [isTransferring, setIsTransferring] = useState(false);

  const { navigateToTransferSuccess, navigateBack } = useTransferNavigation();
  const { user, wallets } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const {
    calculatedFees,
    isCreatingTransfer,
    createTransferError,
    createInternalTransfer,
    createExternalTransfer,
    clearCreateError,
  } = useTransferStore();

  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const warningColor = useThemeColor({}, 'warning');

  // Reconstruct transfer data from params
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

  const amount = params.amount as string;
  const currency = params.currency as BridgeTransferCurrency;
  const paymentRail = params.paymentRail as BridgePaymentRail;
  const description = params.description as string;
  const memo = params.memo as string;

  // Selected wallet information from params
  const selectedWalletId = params.selectedWalletId as string;
  const selectedWalletBridgeId = params.selectedWalletBridgeId as string;
  const selectedWalletName = params.selectedWalletName as string;
  const selectedWalletAddress = params.selectedWalletAddress as string;
  const selectedWalletChain = params.selectedWalletChain as string;

  // Get currency info
  const supportedCurrencies = cryptoTransferService.getSupportedTransferCurrencies();
  const currencyInfo = supportedCurrencies.find(c => c.code === currency);

  // Get payment rail info
  const supportedRails = cryptoTransferService.getSupportedPaymentRails();
  const railInfo = supportedRails.find(r => r.rail === paymentRail);

  // Use the selected wallet from params or fall back to finding one
  const userWallet = wallets.find(w => w.id === selectedWalletId) || 
                     wallets.find(w => w.bridgeWalletId === selectedWalletBridgeId) ||
                     wallets.find(w => w.isActive === true) || 
                     wallets.find(w => w.chain === 'solana') || 
                     wallets[0]; // Fall back to first available wallet

  // Clear create error on mount
  useEffect(() => {
    clearCreateError();
  }, [clearCreateError]);

  // Format amount for display - removed, using centralized formatter

  // Handle transfer execution
  const handleTransfer = useCallback(async () => {
    console.log('🔍 Transfer validation:', {
      hasUser: !!user,
      hasBridgeCustomerId: !!bridgeCustomerId,
      hasUserWallet: !!userWallet,
      walletsCount: wallets.length,
      selectedWalletInfo: {
        id: selectedWalletId,
        bridgeId: selectedWalletBridgeId,
        name: selectedWalletName,
        chain: selectedWalletChain,
        address: selectedWalletAddress
      },
      userWallet: userWallet,
      currency,
      paymentRail
    });

    if (!user) {
      Alert.alert('Error', 'Sesión de usuario no válida. Por favor inicia sesión nuevamente.');
      return;
    }

    if (!bridgeCustomerId) {
      Alert.alert('Error', 'Cuenta Bridge no encontrada. Completa tu verificación KYC primero.');
      return;
    }

    if (!userWallet) {
      Alert.alert('Error', 'No tienes billeteras disponibles. Crea una billetera primero en la sección de Wallets.');
      return;
    }

    if (wallets.length === 0) {
      Alert.alert('Error', 'No tienes billeteras configuradas. Ve a la sección de Wallets para crear una.');
      return;
    }

    setIsTransferring(true);
    clearCreateError();

    try {
      let success = false;
      let transferId: string | undefined;

      if (recipient.type === 'internal_user' && recipient.customerId && recipient.walletId) {
        // Internal transfer between Peyo Pagos users
        const transferParams: InternalTransferParams = {
          fromCustomerId: bridgeCustomerId,
          toCustomerId: recipient.customerId,
          fromWalletId: userWallet.bridgeWalletId,
          toWalletId: recipient.walletId,
          fromWalletChain: userWallet.chain, // ✅ Pass source wallet chain
          amount: parseFloat(amount),
          currency,
          description: description || `Transferencia a ${recipient.name}`,
          memo: memo || undefined,
        };

        console.log('💸 Internal transfer with source chain:', {
          fromWalletChain: userWallet.chain,
          userWallet: userWallet,
        });

        success = await createInternalTransfer(transferParams);
        // Get the created transfer ID from store
        const { lastCreatedTransfer } = useTransferStore.getState();
        transferId = lastCreatedTransfer?.bridgeTransferId;

      } else if (recipient.type === 'external_address' && recipient.address) {
        // External transfer to blockchain address
        const transferParams: ExternalTransferParams = {
          fromCustomerId: bridgeCustomerId,
          fromWalletId: userWallet.bridgeWalletId,
          fromWalletChain: userWallet.chain, // ✅ Pass source wallet chain
          fromWalletAddress: userWallet.address, // ✅ Pass source wallet address for same-chain transfers
          toAddress: recipient.address,
          amount: parseFloat(amount),
          currency,
          paymentRail,
          description: description || `Transferencia a ${recipient.address.slice(0, 12)}...`,
          memo: memo || recipient.memo || undefined,
        };

        console.log('💸 External transfer with source chain:', {
          fromWalletChain: userWallet.chain,
          userWallet: userWallet,
        });

        success = await createExternalTransfer(transferParams);
        // Get the created transfer ID from store
        const { lastCreatedTransfer } = useTransferStore.getState();
        transferId = lastCreatedTransfer?.bridgeTransferId;

      } else {
        throw new Error('Tipo de transferencia no compatible');
      }

      if (success && transferId) {
        console.log('✅ Transfer created successfully:', transferId);
        navigateToTransferSuccess(transferId);
      } else {
        throw new Error(createTransferError || 'Error creando la transferencia');
      }

    } catch (error) {
      console.error('❌ Error executing transfer:', error);
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      Alert.alert('Error', `No se pudo completar la transferencia: ${errorMessage}`);
    } finally {
      setIsTransferring(false);
    }
  }, [
    user,
    bridgeCustomerId,
    userWallet,
    recipient,
    amount,
    currency,
    paymentRail,
    description,
    memo,
    createInternalTransfer,
    createExternalTransfer,
    createTransferError,
    clearCreateError,
    navigateToTransferSuccess,
  ]);


  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Transfer Summary */}
          <View style={[styles.summaryCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.summaryHeader}>
              <ThemedText style={styles.summaryTitle}>Resumen de transferencia</ThemedText>
              <View style={[styles.transferTypebadge, { backgroundColor: tintColor + '20' }]}>
                <ThemedText style={[styles.transferTypeText, { color: tintColor }]}>
                  {recipient.type === 'internal_user' ? 'Interna' : 'Externa'}
                </ThemedText>
              </View>
            </View>

            {/* Amount */}
            <View style={styles.amountContainer}>
              <ThemedText style={[styles.amountValue, { color: tintColor }]}>
                {formatAmountDisplay(parseFloat(amount), currency)} {currency.toUpperCase()}
              </ThemedText>
              <ThemedText style={[styles.amountLabel, { color: subtextColor }]}>
                Cantidad a enviar
              </ThemedText>
            </View>
          </View>

          {/* Recipient Information */}
          <View style={[styles.sectionCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="person-outline" size={20} color={tintColor} />
              <ThemedText style={styles.sectionTitle}>Destinatario</ThemedText>
            </View>

            <View style={styles.recipientCard}>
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
                   `${recipient.address?.slice(0, 12)}...${recipient.address?.slice(-6)}`}
                </ThemedText>
                {recipient.type === 'external_address' && (
                  <ThemedText style={[styles.recipientNetwork, { color: subtextColor }]}>
                    Red: {railInfo?.name || paymentRail}
                  </ThemedText>
                )}
              </View>
              {recipient.isVerified && (
                <Ionicons name="checkmark-circle" size={20} color={successColor} />
              )}
            </View>
          </View>

          {/* Source Wallet Information */}
          <View style={[styles.sectionCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="wallet-outline" size={20} color={tintColor} />
              <ThemedText style={styles.sectionTitle}>Billetera de origen</ThemedText>
            </View>

            <View style={styles.recipientCard}>
              <View style={[styles.recipientIcon, { backgroundColor: tintColor + '15' }]}>
                <Text style={styles.walletChainIcon}>
                  {selectedWalletChain === 'solana' ? '🟣' : selectedWalletChain === 'base' ? '🔵' : '💳'}
                </Text>
              </View>
              <View style={styles.recipientInfo}>
                <ThemedText style={styles.recipientName}>
                  {selectedWalletName || userWallet?.wallet_name || 'Billetera'}
                </ThemedText>
                <ThemedText style={[styles.recipientDetail, { color: subtextColor }]}>
                  {selectedWalletAddress ? 
                   `${selectedWalletAddress.slice(0, 12)}...${selectedWalletAddress.slice(-6)}` : 
                   'Dirección no disponible'}
                </ThemedText>
                <ThemedText style={[styles.recipientNetwork, { color: subtextColor }]}>
                  Red: {selectedWalletChain?.toUpperCase() || 'Desconocida'}
                </ThemedText>
              </View>
              <Ionicons name="checkmark-circle" size={20} color={successColor} />
            </View>
          </View>

          {/* Transaction Details */}
          <View style={[styles.sectionCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="receipt-outline" size={20} color={tintColor} />
              <ThemedText style={styles.sectionTitle}>Detalles</ThemedText>
            </View>

            <View style={styles.detailsList}>
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Moneda
                </ThemedText>
                <ThemedText style={styles.detailValue}>
                  {currencyInfo?.name || currency.toUpperCase()} ({currency.toUpperCase()})
                </ThemedText>
              </View>

              {recipient.type === 'external_address' && (
                <View style={styles.detailRow}>
                  <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                    Red blockchain
                  </ThemedText>
                  <ThemedText style={styles.detailValue}>
                    {railInfo?.name || paymentRail}
                  </ThemedText>
                </View>
              )}

              {railInfo && (
                <View style={styles.detailRow}>
                  <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                    Tiempo estimado
                  </ThemedText>
                  <ThemedText style={styles.detailValue}>
                    {railInfo.avgConfirmationTime}
                  </ThemedText>
                </View>
              )}

              {description && (
                <View style={styles.detailRow}>
                  <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                    Descripción
                  </ThemedText>
                  <ThemedText style={styles.detailValue}>
                    {description}
                  </ThemedText>
                </View>
              )}

              {memo && (
                <View style={styles.detailRow}>
                  <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                    Memo
                  </ThemedText>
                  <ThemedText style={styles.detailValue}>
                    {memo}
                  </ThemedText>
                </View>
              )}
            </View>
          </View>

          {/* Fee Breakdown */}
          {calculatedFees && (
            <View style={[styles.sectionCard, { backgroundColor: cardColor, borderColor }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="calculator-outline" size={20} color={tintColor} />
                <ThemedText style={styles.sectionTitle}>Resumen de envío</ThemedText>
              </View>

              <View style={styles.feesList}>
                <View style={styles.feeRow}>
                  <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                    Monto a enviar
                  </ThemedText>
                  <ThemedText style={styles.feeValue}>
                    {formatAmountDisplay(parseFloat(amount), currency)} {currency.toUpperCase()}
                  </ThemedText>
                </View>

                {calculatedFees.bridgeFee && (
                  <View style={styles.feeRow}>
                    <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                      Comisión {calculatedFees.bridgeFee.percent && typeof calculatedFees.bridgeFee.percent !== 'undefined' ? `(${formatAmountDisplay(parseFloat(calculatedFees.bridgeFee.percent), calculatedFees.bridgeFee.currency)}%)` : ''}
                    </ThemedText>
                    <ThemedText style={[styles.feeValue, styles.feeDeduction]}>
                      -{formatAmountDisplay(parseFloat(calculatedFees.bridgeFee.amount), calculatedFees.bridgeFee.currency)} {calculatedFees.bridgeFee.currency.toUpperCase()}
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
                  <ThemedText style={styles.totalFeeLabel}>
                    Total a recibir
                  </ThemedText>
                  <ThemedText style={[styles.totalFeeValue, { color: tintColor }]}>
                    {(() => {
                      const amountNum = parseFloat(amount);
                      const bridgeFee = calculatedFees.bridgeFee ? parseFloat(calculatedFees.bridgeFee.amount) : 0;
                      const networkFee = calculatedFees.networkFee ? parseFloat(calculatedFees.networkFee.amount) : 0;
                      const totalReceived = amountNum - bridgeFee - networkFee;
                      return formatAmountDisplay(totalReceived, currency);
                    })()} {currency.toUpperCase()}
                  </ThemedText>
                </View>
              </View>
            </View>
          )}

          {/* Security Notice */}
          <View style={[styles.warningCard, { backgroundColor: warningColor + '10', borderColor: warningColor }]}>
            <Ionicons name="shield-checkmark-outline" size={24} color={warningColor} />
            <View style={styles.warningContent}>
              <ThemedText style={[styles.warningTitle, { color: warningColor }]}>
                Transferencia segura
              </ThemedText>
              <ThemedText style={[styles.warningText, { color: subtextColor }]}>
                {recipient.type === 'internal_user' 
                  ? 'Esta transferencia es entre usuarios de Peyo Pagos y es instantánea.'
                  : 'Verifica que la dirección de destino sea correcta. Las transferencias en blockchain no se pueden revertir.'
                }
              </ThemedText>
            </View>
          </View>

          {/* Error Display */}
          {createTransferError && (
            <View style={[styles.errorCard, { backgroundColor: errorColor + '10', borderColor: errorColor }]}>
              <Ionicons name="alert-circle" size={20} color={errorColor} />
              <ThemedText style={[styles.errorText, { color: errorColor }]}>
                {createTransferError}
              </ThemedText>
            </View>
          )}
        </ScrollView>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <View style={styles.buttonRow}>
            <ThemedButton
              title="Volver"
              type="outline"
              onPress={navigateBack}
              style={[styles.button, styles.backButton]}
              disabled={isTransferring || isCreatingTransfer}
            />
            <ThemedButton
              title={isTransferring || isCreatingTransfer ? "Enviando..." : "Confirmar transferencia"}
              onPress={handleTransfer}
              style={[styles.button, styles.confirmButton]}
              disabled={isTransferring || isCreatingTransfer}
              loading={isTransferring || isCreatingTransfer}
            />
          </View>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingBottom: 16,
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  transferTypebadge: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  transferTypeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  amountContainer: {
    alignItems: 'center',
  },
  amountValue: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 4,
  },
  amountLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  recipientCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recipientIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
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
    marginBottom: 2,
  },
  recipientNetwork: {
    fontSize: 12,
  },
  walletChainIcon: {
    fontSize: 24,
  },
  detailsList: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 14,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
    flex: 1,
  },
  feesList: {
    gap: 8,
  },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    paddingTop: 12,
    marginTop: 8,
  },
  totalFeeLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  totalFeeValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  warningContent: {
    flex: 1,
    marginLeft: 12,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 13,
    lineHeight: 18,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
  },
  buttonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
  },
  backButton: {
    flex: 0.4,
  },
  confirmButton: {
    flex: 0.6,
  },
});