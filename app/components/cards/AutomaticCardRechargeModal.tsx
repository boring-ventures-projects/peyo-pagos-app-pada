/**
 * Automatic Card Recharge Modal Component
 * Handles automated card recharge process with wallet selection and Bridge transfer
 */

import { useThemeColor } from '@/app/hooks/useThemeColor';
import { automaticCardRechargeService } from '@/app/services/automaticCardRechargeService';
import { supabase } from '@/app/services/supabaseClient';
import { walletBalanceService } from '@/app/services/walletBalanceService';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { useWalletBalanceStore } from '@/app/store/walletBalanceStore';
import { Wallet } from '@/app/types/WalletTypes';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { WalletSelectorModal } from '../wallet/WalletSelectorModal';
import { WalletSelectionSkeleton } from './WalletSelectionSkeleton';

interface AutomaticCardRechargeModalProps {
  visible: boolean;
  onClose: () => void;
  onRechargeComplete: () => void;
  cardId: string;
  amount: number;
  currency?: 'USDC' | 'USDT';
}

type RechargeStep = 'wallet_selection' | 'confirmation' | 'processing' | 'completed' | 'failed';

interface WalletWithBalance extends Wallet {
  balance?: number;
  formattedBalance?: string;
  currency?: string;
}

export function AutomaticCardRechargeModal({
  visible,
  onClose,
  onRechargeComplete,
  cardId,
  amount,
  currency = 'USDC',
}: AutomaticCardRechargeModalProps) {
  const [currentStep, setCurrentStep] = useState<RechargeStep>('wallet_selection');
  const [selectedWallet, setSelectedWallet] = useState<WalletWithBalance | null>(null);
  const [availableWallets, setAvailableWallets] = useState<WalletWithBalance[]>([]);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [rechargeTransaction, setRechargeTransaction] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const { user, profile, wallets } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const { balanceData } = useWalletBalanceStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const errorColor = useThemeColor({}, 'error');
  const successColor = useThemeColor({}, 'success');
  const borderColor = useThemeColor({}, 'border');

  // Load available wallets when modal opens or wallets change
  useEffect(() => {
    if (visible && bridgeCustomerId && wallets && wallets.length > 0) {
      loadAvailableWallets();
    } else if (visible && wallets && wallets.length === 0) {
      setError('No se encontraron billeteras en tu cuenta');
    }
  }, [visible, bridgeCustomerId, wallets, amount]);

  // Reset state when modal closes
  useEffect(() => {
    if (!visible) {
      setTimeout(() => {
        setCurrentStep('wallet_selection');
        setSelectedWallet(null);
        setRechargeTransaction(null);
        setError(null);
        setIsProcessing(false);
      }, 300);
    }
  }, [visible]);

  const loadAvailableWallets = async () => {
    try {
      if (!bridgeCustomerId) {
        setError('ID de cliente Bridge no disponible');
        return;
      }

      // Get user's wallets from the auth store (already loaded)
      if (!wallets || wallets.length === 0) {
        setError('No hay billeteras disponibles');
        return;
      }

      console.log('💰 Loading balances for', wallets.length, 'existing wallets (no additional API calls)');

      // Filter wallets with sufficient balance and add balance info from cached data
      const walletsWithBalance: WalletWithBalance[] = [];
      
      for (const wallet of wallets) {
        // Use cached balance data (no additional Bridge API calls)
        const balanceResult = await walletBalanceService.getIndividualWalletBalance(
          bridgeCustomerId, 
          wallet.bridgeWalletId
        );
        
        if (balanceResult.success && balanceResult.data) {
          const balance = parseFloat(balanceResult.data.balance);
          
          // Only include wallets with sufficient balance (+ small buffer for fees)
          if (balance >= amount + 0.1) {
            walletsWithBalance.push({
              ...wallet,
              balance,
              formattedBalance: balanceResult.data.formattedBalance,
              currency: balanceResult.data.currency,
            });
          }
        }
      }

      // Sort by balance (highest first)
      walletsWithBalance.sort((a, b) => (b.balance || 0) - (a.balance || 0));
      
      setAvailableWallets(walletsWithBalance);

      // Auto-select the first wallet with sufficient balance
      if (walletsWithBalance.length > 0) {
        setSelectedWallet(walletsWithBalance[0]);
      }

      console.log('✅ Found', walletsWithBalance.length, 'wallets with sufficient balance for recharge');

    } catch (error) {
      console.error('Error loading available wallets:', error);
      setError('Error cargando billeteras disponibles');
    }
  };

  const handleWalletSelect = (wallet: Wallet) => {
    const walletWithBalance = availableWallets.find(w => w.id === wallet.id);
    if (walletWithBalance) {
      setSelectedWallet(walletWithBalance);
      setShowWalletSelector(false);
    }
  };

  const handleConfirmRecharge = async () => {
    if (!selectedWallet || !user) {
      Alert.alert('Error', 'Información requerida no disponible');
      return;
    }

    setCurrentStep('processing');
    setIsProcessing(true);
    setError(null);

    try {
      // Get profile ID from database (since ProfileState doesn't have id)
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('userId', user.id)
        .single();

      if (profileError || !profileData) {
        throw new Error('Error obteniendo perfil de usuario');
      }

      // Step 1: Initiate recharge transaction
      console.log('💳 Initiating automatic card recharge...');
      const initiateResult = await automaticCardRechargeService.initiateRecharge({
        userId: user.id,
        profileId: profileData.id,
        cardId,
        walletId: selectedWallet.id,
        bridgeWalletId: selectedWallet.bridgeWalletId,
        amount,
        currency,
        description: `Recarga automática de tarjeta - $${amount} ${currency}`
      });

      if (!initiateResult.success || !initiateResult.transaction) {
        throw new Error(initiateResult.error || 'Error iniciando la recarga');
      }

      setRechargeTransaction(initiateResult.transaction);
      console.log('✅ Recharge transaction created:', initiateResult.transaction.id);

      // Step 2: Execute Bridge transfer to Moon address
      console.log('🌉 Executing Bridge transfer...');
      const transferResult = await automaticCardRechargeService.executeTransferToMoon({
        rechargeTransactionId: initiateResult.transaction.id,
        bridgeCustomerId: bridgeCustomerId!,
        fromWalletId: selectedWallet.bridgeWalletId,
        toAddress: initiateResult.polygonAddress!,
        amount,
        currency
      });

      if (!transferResult.success) {
        throw new Error(transferResult.error || 'Error ejecutando la transferencia');
      }

      console.log('✅ Bridge transfer executed:', transferResult.bridgeTransferId);

      // Success - the edge function will handle the rest automatically
      setCurrentStep('completed');
      
      Alert.alert(
        '¡Recarga Iniciada!',
        `Tu recarga de $${amount} ${currency} ha sido procesada. El saldo se agregará a tu tarjeta automáticamente una vez que se confirme el pago en la blockchain.`,
        [
          {
            text: 'Entendido',
            onPress: () => {
              onRechargeComplete();
              onClose();
            }
          }
        ]
      );

    } catch (error) {
      console.error('❌ Error in automatic recharge process:', error);
      setError(error instanceof Error ? error.message : 'Error procesando la recarga');
      setCurrentStep('failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const renderWalletSelectionStep = () => {
    // Show loading skeleton while wallets are being loaded
    const isLoadingWallets = (!wallets || wallets.length === 0) && !error;
    const isCheckingBalances = wallets && wallets.length > 0 && availableWallets.length === 0 && !error;
    
    return (
      <>
        <ThemedText style={[styles.stepTitle, { color: textColor }]}>
          Selecciona la billetera
        </ThemedText>
        
        <ThemedText style={[styles.stepDescription, { color: subtextColor }]}>
          Elige la billetera desde la cual se debitarán los $${amount} {currency}
        </ThemedText>

        {/* Loading skeleton while checking wallets */}
        {isLoadingWallets ? (
          <>
            <WalletSelectionSkeleton />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Cargando billeteras...
            </ThemedText>
          </>
        ) : isCheckingBalances ? (
          <>
            <WalletSelectionSkeleton />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Verificando billeteras con saldo suficiente...
            </ThemedText>
          </>
        ) : availableWallets.length === 0 ? (
          <View style={styles.noWalletsContainer}>
            <Ionicons name="wallet-outline" size={48} color={subtextColor} />
            <ThemedText style={[styles.noWalletsTitle, { color: textColor }]}>
              Sin billeteras disponibles
            </ThemedText>
            <ThemedText style={[styles.noWalletsDescription, { color: subtextColor }]}>
              No tienes billeteras con suficiente saldo para esta recarga.
              Necesitas al menos ${amount + 0.1} {currency} para cubrir el monto y las comisiones.
            </ThemedText>
          </View>
        ) : (
        <>
          <TouchableOpacity
            style={[styles.selectedWalletContainer, { backgroundColor: cardBackground, borderColor }]}
            onPress={() => setShowWalletSelector(true)}
          >
            {selectedWallet ? (
              <View style={styles.walletInfo}>
                <View style={styles.walletHeader}>
                  <Ionicons name="wallet" size={20} color={tintColor} />
                  <ThemedText style={[styles.walletName, { color: textColor }]}>
                    {selectedWallet.wallet_name}
                  </ThemedText>
                </View>
                <ThemedText style={[styles.walletBalance, { color: successColor }]}>
                  Saldo: ${selectedWallet.balance?.toFixed(3)} {selectedWallet.currency}
                </ThemedText>
                <ThemedText style={[styles.walletChain, { color: subtextColor }]}>
                  {selectedWallet.chain.toUpperCase()}
                </ThemedText>
              </View>
            ) : (
              <ThemedText style={[styles.selectWalletText, { color: subtextColor }]}>
                Toca para seleccionar billetera
              </ThemedText>
            )}
            <Ionicons name="chevron-forward" size={20} color={subtextColor} />
          </TouchableOpacity>

          <View style={styles.actionButtons}>
            <ThemedButton
              title="Continuar"
              type="primary"
              onPress={() => setCurrentStep('confirmation')}
              disabled={!selectedWallet}
              style={styles.actionButton}
            />
          </View>
          </>
        )}
      </>
    );
  };

  const renderConfirmationStep = () => (
    <>
      <ThemedText style={[styles.stepTitle, { color: textColor }]}>
        Confirmar Recarga
      </ThemedText>

      <View style={[styles.summaryContainer, { backgroundColor: `${tintColor}10`, borderColor }]}>
        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Monto a recargar:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: textColor }]}>
            ${amount} {currency}
          </ThemedText>
        </View>

        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Desde billetera:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: textColor }]}>
            {selectedWallet?.wallet_name}
          </ThemedText>
        </View>

        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Red de transferencia:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: textColor }]}>
            Polygon
          </ThemedText>
        </View>

        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Saldo disponible:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: successColor }]}>
            ${selectedWallet?.balance?.toFixed(3)} {selectedWallet?.currency}
          </ThemedText>
        </View>
      </View>

      <View style={[styles.infoContainer, { backgroundColor: `${tintColor}05` }]}>
        <Ionicons name="information-circle-outline" size={20} color={tintColor} />
        <ThemedText style={[styles.infoText, { color: subtextColor }]}>
          La recarga se procesará automáticamente. Una vez confirmada la transacción en Polygon, 
          el saldo se agregará a tu tarjeta en unos minutos.
        </ThemedText>
      </View>

      <View style={styles.actionButtons}>
        <ThemedButton
          title="Volver"
          type="outline"
          onPress={() => setCurrentStep('wallet_selection')}
          style={[styles.actionButton, { marginRight: 8 }]}
        />
        <ThemedButton
          title="Confirmar Recarga"
          type="primary"
          onPress={handleConfirmRecharge}
          style={[styles.actionButton, { flex: 1 }]}
        />
      </View>
    </>
  );

  const renderProcessingStep = () => (
    <View style={styles.centerContainer}>
      <ActivityIndicator size="large" color={tintColor} style={styles.loader} />
      <ThemedText style={[styles.processingTitle, { color: textColor }]}>
        Procesando Recarga
      </ThemedText>
      <ThemedText style={[styles.processingDescription, { color: subtextColor }]}>
        Creando la transferencia a Moon Reserve...
        {'\n'}Por favor espera.
      </ThemedText>
    </View>
  );

  const renderCompletedStep = () => (
    <View style={styles.centerContainer}>
      <View style={[styles.successIcon, { backgroundColor: `${successColor}20` }]}>
        <Ionicons name="checkmark-circle" size={64} color={successColor} />
      </View>
      <ThemedText style={[styles.successTitle, { color: successColor }]}>
        ¡Recarga Iniciada!
      </ThemedText>
      <ThemedText style={[styles.successDescription, { color: subtextColor }]}>
        Tu recarga de ${amount} {currency} está siendo procesada.
        {'\n\n'}
        El saldo se agregará automáticamente a tu tarjeta una vez que se confirme el pago.
      </ThemedText>
    </View>
  );

  const renderFailedStep = () => (
    <View style={styles.centerContainer}>
      <View style={[styles.errorIcon, { backgroundColor: `${errorColor}20` }]}>
        <Ionicons name="close-circle" size={64} color={errorColor} />
      </View>
      <ThemedText style={[styles.errorTitle, { color: errorColor }]}>
        Error en la Recarga
      </ThemedText>
      <ThemedText style={[styles.errorDescription, { color: subtextColor }]}>
        {error || 'Ocurrió un error procesando la recarga'}
      </ThemedText>
      <ThemedButton
        title="Reintentar"
        onPress={() => {
          setCurrentStep('wallet_selection');
          setError(null);
        }}
        style={styles.retryButton}
      />
    </View>
  );

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 'wallet_selection':
        return renderWalletSelectionStep();
      case 'confirmation':
        return renderConfirmationStep();
      case 'processing':
        return renderProcessingStep();
      case 'completed':
        return renderCompletedStep();
      case 'failed':
        return renderFailedStep();
      default:
        return renderWalletSelectionStep();
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClose}
      >
        <View style={styles.modalOverlay}>
          <ThemedView style={[styles.modalContent, { backgroundColor: cardBackground }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View style={styles.header}>
                <ThemedText style={[styles.title, { color: textColor }]}>
                  
                </ThemedText>
                {currentStep !== 'processing' && (
                  <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                    <Ionicons name="close" size={24} color={textColor} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Step Content */}
              <View style={styles.content}>
                {renderCurrentStep()}
              </View>
            </ScrollView>
          </ThemedView>
        </View>
      </Modal>

      {/* Wallet Selector Modal */}
      <WalletSelectorModal
        visible={showWalletSelector}
        onClose={() => setShowWalletSelector(false)}
        wallets={availableWallets}
        selectedWalletId={selectedWallet?.id}
        onWalletSelect={handleWalletSelect}
        title="Seleccionar billetera"
        subtitle={`Billeteras con saldo suficiente para recargar $${amount} ${currency}`}
      />
    </>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '85%',
    borderRadius: 16,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    gap: 20,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  stepDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  selectedWalletContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  walletInfo: {
    flex: 1,
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  walletName: {
    fontSize: 16,
    fontWeight: '600',
  },
  walletBalance: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  walletChain: {
    fontSize: 12,
  },
  selectWalletText: {
    fontSize: 16,
    flex: 1,
  },
  summaryContainer: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  infoContainer: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
  },
  centerContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  loader: {
    marginBottom: 16,
  },
  processingTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  processingDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  successDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  errorDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  retryButton: {
    marginTop: 16,
  },
  noWalletsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noWalletsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginVertical: 16,
    textAlign: 'center',
  },
  noWalletsDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
});