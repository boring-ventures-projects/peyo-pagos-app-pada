/**
 * Moon Recharge Modal Component
 * Shows the invoice payment process for funding Moon Reserve
 */

import { useThemeColor } from '@/app/hooks/useThemeColor';
import { MoonInvoice, moonInvoiceService } from '@/app/services/moonInvoiceService';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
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
import QRCode from 'react-native-qrcode-svg';
import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';

interface MoonRechargeModalProps {
  visible: boolean;
  onClose: () => void;
  onPaymentComplete: () => void;
  amount: number;
  currency?: 'USDC' | 'USDT';
  blockchain?: 'POLYGON' | 'ETHEREUM';
}

export function MoonRechargeModal({
  visible,
  onClose,
  onPaymentComplete,
  amount,
  currency = 'USDC',
  blockchain = 'POLYGON',
}: MoonRechargeModalProps) {
  const [invoice, setInvoice] = useState<MoonInvoice | null>(null);
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'checking' | 'paid' | 'failed'>('pending');
  const [checkInterval, setCheckInterval] = useState<number | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(0);

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const errorColor = useThemeColor({}, 'error');
  const successColor = useThemeColor({}, 'success');

  // Create invoice when modal opens
  useEffect(() => {
    if (visible && !invoice) {
      createInvoice();
    }
  }, [visible]);

  // Update countdown timer
  useEffect(() => {
    if (invoice && paymentStatus === 'pending') {
      const timer = setInterval(() => {
        const now = Date.now();
        const expiry = invoice.exchangeRateLockExpiration;
        const remaining = Math.max(0, expiry - now);
        setTimeRemaining(remaining);

        if (remaining === 0) {
          setPaymentStatus('failed');
          clearInterval(timer);
        }
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [invoice, paymentStatus]);

  // Check payment status periodically
  useEffect(() => {
    if (invoice && paymentStatus === 'pending') {
      const interval = setInterval(async () => {
        await checkPaymentStatus();
      }, 5000); // Check every 5 seconds

      setCheckInterval(interval);
      return () => {
        clearInterval(interval);
      };
    }
  }, [invoice, paymentStatus]);

  const createInvoice = async () => {
    setIsCreatingInvoice(true);
    try {
      console.log('💳 Creating Moon invoice for amount:', amount);
      
      const result = await moonInvoiceService.createInvoice({
        creditPurchaseAmount: amount,
        currency,
        blockchain,
      });

      if (result.success && result.invoice) {
        setInvoice(result.invoice);
        console.log('✅ Invoice created:', result.invoice.id);
      } else {
        Alert.alert('Error', 'No se pudo crear la factura de recarga');
        onClose();
      }
    } catch (error) {
      console.error('❌ Error creating invoice:', error);
      Alert.alert('Error', 'Error al crear la factura');
      onClose();
    } finally {
      setIsCreatingInvoice(false);
    }
  };

  const checkPaymentStatus = async () => {
    if (!invoice || isCheckingPayment) return;

    setIsCheckingPayment(true);
    try {
      const result = await moonInvoiceService.checkInvoiceStatus(invoice.id);
      
      if (result.success && result.status === 'PAID') {
        setPaymentStatus('paid');
        if (checkInterval) {
          clearInterval(checkInterval);
          setCheckInterval(null);
        }
        setTimeout(() => {
          onPaymentComplete();
        }, 2000);
      }
    } catch (error) {
      console.error('❌ Error checking payment status:', error);
    } finally {
      setIsCheckingPayment(false);
    }
  };

  const copyAddress = async () => {
    if (!invoice) return;
    
    await Clipboard.setStringAsync(invoice.address);
    Alert.alert('Copiado', 'Dirección copiada al portapapeles');
  };

  const copyAmount = async () => {
    if (!invoice) return;
    
    await Clipboard.setStringAsync(invoice.cryptoAmountOwed);
    Alert.alert('Copiado', 'Monto copiado al portapapeles');
  };

  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const getBlockchainExplorerUrl = () => {
    if (!invoice) return '';
    
    if (blockchain === 'POLYGON') {
      return `https://polygonscan.com/address/${invoice.address}`;
    } else {
      return `https://etherscan.io/address/${invoice.address}`;
    }
  };

  return (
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
                Recargar Tarjeta
              </ThemedText>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={textColor} />
              </TouchableOpacity>
            </View>

            {/* Content based on state */}
            {isCreatingInvoice ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={tintColor} />
                <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
                  Generando factura de pago...
                </ThemedText>
              </View>
            ) : paymentStatus === 'paid' ? (
              <View style={styles.successContainer}>
                <View style={[styles.successIcon, { backgroundColor: `${successColor}20` }]}>
                  <Ionicons name="checkmark-circle" size={64} color={successColor} />
                </View>
                <ThemedText style={[styles.successTitle, { color: successColor }]}>
                  ¡Pago Confirmado!
                </ThemedText>
                <ThemedText style={[styles.successMessage, { color: subtextColor }]}>
                  Tu recarga de ${amount} {currency} ha sido procesada exitosamente
                </ThemedText>
              </View>
            ) : paymentStatus === 'failed' ? (
              <View style={styles.errorContainer}>
                <View style={[styles.errorIcon, { backgroundColor: `${errorColor}20` }]}>
                  <Ionicons name="close-circle" size={64} color={errorColor} />
                </View>
                <ThemedText style={[styles.errorTitle, { color: errorColor }]}>
                  Factura Expirada
                </ThemedText>
                <ThemedText style={[styles.errorMessage, { color: subtextColor }]}>
                  El tiempo para realizar el pago ha expirado
                </ThemedText>
                <ThemedButton
                  title="Generar Nueva Factura"
                  onPress={() => {
                    setInvoice(null);
                    setPaymentStatus('pending');
                    createInvoice();
                  }}
                  style={styles.retryButton}
                />
              </View>
            ) : invoice ? (
              <>
                {/* Amount Display */}
                <View style={[styles.amountContainer, { backgroundColor: `${tintColor}10` }]}>
                  <ThemedText style={[styles.amountLabel, { color: subtextColor }]}>
                    Monto a Pagar
                  </ThemedText>
                  <ThemedText style={[styles.amountValue, { color: tintColor }]}>
                    {invoice.cryptoAmountOwed} {currency}
                  </ThemedText>
                  <ThemedText style={[styles.usdAmount, { color: subtextColor }]}>
                    ≈ ${invoice.usdAmountOwed} USD
                  </ThemedText>
                </View>

                {/* Timer */}
                <View style={styles.timerContainer}>
                  <Ionicons name="time-outline" size={20} color={subtextColor} />
                  <ThemedText style={[styles.timerText, { color: subtextColor }]}>
                    Expira en: {formatTime(timeRemaining)}
                  </ThemedText>
                </View>

                {/* Payment Address QR */}
                <View style={styles.qrContainer}>
                  <View style={styles.qrWrapper}>
                    <QRCode
                      value={invoice.address}
                      size={200}
                      backgroundColor="white"
                      color="black"
                    />
                  </View>
                  <ThemedText style={[styles.qrLabel, { color: subtextColor }]}>
                    Dirección de Pago ({blockchain})
                  </ThemedText>
                </View>

                {/* Address Display */}
                <View style={[styles.addressContainer, { backgroundColor: `${backgroundColor}` }]}>
                  <ThemedText style={[styles.addressLabel, { color: subtextColor }]}>
                    Enviar a:
                  </ThemedText>
                  <ThemedText style={[styles.addressValue, { color: textColor }]} numberOfLines={2}>
                    {invoice.address}
                  </ThemedText>
                  <TouchableOpacity onPress={copyAddress} style={styles.copyButton}>
                    <Ionicons name="copy-outline" size={20} color={tintColor} />
                    <ThemedText style={[styles.copyText, { color: tintColor }]}>
                      Copiar
                    </ThemedText>
                  </TouchableOpacity>
                </View>

                {/* Instructions */}
                <View style={styles.instructionsContainer}>
                  <ThemedText style={[styles.instructionsTitle, { color: textColor }]}>
                    Instrucciones de Pago
                  </ThemedText>
                  <View style={styles.instructionItem}>
                    <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>1.</ThemedText>
                    <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                      Abre tu wallet de {blockchain}
                    </ThemedText>
                  </View>
                  <View style={styles.instructionItem}>
                    <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>2.</ThemedText>
                    <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                      Envía exactamente {invoice.cryptoAmountOwed} {currency} a la dirección mostrada
                    </ThemedText>
                  </View>
                  <View style={styles.instructionItem}>
                    <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>3.</ThemedText>
                    <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                      Espera la confirmación (puede tardar unos minutos)
                    </ThemedText>
                  </View>
                </View>

                {/* Payment Status */}
                {isCheckingPayment && (
                  <View style={[styles.checkingContainer, { backgroundColor: `${tintColor}10` }]}>
                    <ActivityIndicator size="small" color={tintColor} />
                    <ThemedText style={[styles.checkingText, { color: tintColor }]}>
                      Verificando pago...
                    </ThemedText>
                  </View>
                )}
              </>
            ) : null}
          </ScrollView>
        </ThemedView>
      </View>
    </Modal>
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
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 40,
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
  successMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 40,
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
  errorMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    marginTop: 16,
  },
  amountContainer: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  amountLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  amountValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  usdAmount: {
    fontSize: 14,
    marginTop: 4,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 8,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
  },
  qrContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 8,
  },
  qrLabel: {
    fontSize: 12,
  },
  addressContainer: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  addressLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  addressValue: {
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 20,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  copyText: {
    fontSize: 14,
    fontWeight: '500',
  },
  instructionsContainer: {
    marginBottom: 20,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  instructionItem: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  instructionNumber: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 8,
  },
  instructionText: {
    fontSize: 14,
    flex: 1,
  },
  checkingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  checkingText: {
    fontSize: 14,
    fontWeight: '500',
  },
});