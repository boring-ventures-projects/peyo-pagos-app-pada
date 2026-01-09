import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { BridgePaymentRail, BridgeTransferCurrency, TransferRecipient } from '../types/TransferTypes';
import { Wallet } from '../types/WalletTypes';

/**
 * Transfer Navigation Hook
 * Manages navigation flow for crypto transfers
 */
export const useTransferNavigation = () => {
  const router = useRouter();

  /**
   * Navigate to recipient selection screen
   */
  const navigateToRecipientSelection = useCallback((
    selectedPaymentRail?: BridgePaymentRail,
    methodTitle?: string,
    extraParams?: Record<string, any>
  ) => {
    try {
      if (selectedPaymentRail) {
        router.push({
          pathname: '/(private)/transfer/recipient-selection' as any,
          params: {
            selectedPaymentRail,
            methodTitle: methodTitle || undefined,
            ...extraParams,
          },
        });
      } else {
        router.push('/(private)/transfer/recipient-selection' as any);
      }
    } catch (error) {
      console.error('Error navigating to recipient selection:', error);
      Alert.alert('Error', 'No se pudo abrir la selección de destinatario');
    }
  }, [router]);

  /**
   * Navigate to transfer amount screen with recipient
   */
  const navigateToTransferAmount = useCallback((recipient: TransferRecipient) => {
    try {
      router.push({
        pathname: '/(private)/transfer/transfer-amount' as any,
        params: {
          recipientId: recipient.id,
          recipientName: recipient.name,
          recipientType: recipient.type,
          recipientAddress: recipient.address,
          recipientCustomerId: recipient.customerId,
          recipientWalletId: recipient.walletId,
          recipientPaymentRail: recipient.paymentRail,
          recipientMemo: recipient.memo,
        },
      });
    } catch (error) {
      console.error('Error navigating to transfer amount:', error);
      Alert.alert('Error', 'No se pudo abrir la pantalla de cantidad');
    }
  }, [router]);

  /**
   * Navigate to transfer confirmation screen
   */
  const navigateToTransferConfirmation = useCallback((
    recipient: TransferRecipient,
    amount: string,
    currency: BridgeTransferCurrency,
    paymentRail: BridgePaymentRail,
    selectedWallet: Wallet,
    description?: string,
    memo?: string
  ) => {
    try {
      router.push({
        pathname: '/(private)/transfer/transfer-confirmation' as any,
        params: {
          recipientId: recipient.id,
          recipientName: recipient.name,
          recipientType: recipient.type,
          recipientAddress: recipient.address,
          recipientCustomerId: recipient.customerId,
          recipientWalletId: recipient.walletId,
          recipientPaymentRail: recipient.paymentRail || paymentRail,
          recipientMemo: recipient.memo || memo,
          amount,
          currency,
          paymentRail,
          description: description || '',
          memo: memo || '',
          // Selected wallet information
          selectedWalletId: selectedWallet.id,
          selectedWalletBridgeId: selectedWallet.bridgeWalletId,
          selectedWalletName: selectedWallet.wallet_name || 'Billetera',
          selectedWalletAddress: selectedWallet.address,
          selectedWalletChain: selectedWallet.chain,
        },
      });
    } catch (error) {
      console.error('Error navigating to transfer confirmation:', error);
      Alert.alert('Error', 'No se pudo abrir la confirmación de transferencia');
    }
  }, [router]);

  /**
   * Navigate to transfer success screen
   */
  const navigateToTransferSuccess = useCallback((transferId: string) => {
    try {
      // Replace the current screen to prevent going back to confirmation
      router.replace({
        pathname: '/(private)/transfer/transfer-success' as any,
        params: {
          transferId,
        },
      });
    } catch (error) {
      console.error('Error navigating to transfer success:', error);
      Alert.alert('Error', 'No se pudo mostrar la confirmación de éxito');
    }
  }, [router]);

  /**
   * Navigate back to home screen
   */
  const navigateToHome = useCallback(() => {
    try {
      router.push('/(private)/home' as any);
    } catch (error) {
      console.error('Error navigating to home:', error);
      router.back();
    }
  }, [router]);

  /**
   * Navigate back in the transfer flow
   */
  const navigateBack = useCallback(() => {
    try {
      if (router.canGoBack()) {
        router.back();
      } else {
        navigateToHome();
      }
    } catch (error) {
      console.error('Error navigating back:', error);
      navigateToHome();
    }
  }, [router, navigateToHome]);

  /**
   * Navigate to transfer history
   */
  const navigateToTransferHistory = useCallback(() => {
    try {
      router.push('/(private)/transfer/history' as any);
    } catch (error) {
      console.error('Error navigating to transfer history:', error);
      Alert.alert('Error', 'No se pudo abrir el historial de transferencias');
    }
  }, [router]);

  /**
   * Navigate to recipient management
   */
  const navigateToRecipientManagement = useCallback(() => {
    try {
      router.push('/(private)/transfer/recipients' as any);
    } catch (error) {
      console.error('Error navigating to recipient management:', error);
      Alert.alert('Error', 'No se pudo abrir la gestión de destinatarios');
    }
  }, [router]);

  return {
    // Core transfer flow navigation
    navigateToRecipientSelection,
    navigateToTransferAmount,
    navigateToTransferConfirmation,
    navigateToTransferSuccess,
    
    // General navigation
    navigateToHome,
    navigateBack,
    
    // Additional screens
    navigateToTransferHistory,
    navigateToRecipientManagement,
  };
};