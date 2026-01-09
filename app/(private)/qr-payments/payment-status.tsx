/**
 * Payment Status Screen
 * Shows QR code and monitors payment status in real-time
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  ScrollView,
  Alert,
  RefreshControl,
  Share,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import QRCode from 'react-native-qrcode-svg';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { ThemedButton } from '../../components/ThemedButton';
import { useThemeColor } from '../../hooks/useThemeColor';
import {
  useQRPaymentStore,
  useSIPStore,
} from '../../store';
import { formatAmountDisplay } from '@/app/utils/formatters';

const { width } = Dimensions.get('window');
const QR_SIZE = Math.min(width * 0.6, 250);

export default function PaymentStatusScreen() {
  const params = useLocalSearchParams();
  const paymentId = params.paymentId as string;

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');

  // Store hooks
  const {
    currentPayment,
    getPaymentStatus,
    cancelPayment,
    updatePaymentStatus,
  } = useQRPaymentStore();
  
  const { checkTransactionStatus } = useSIPStore();

  // Local state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [payment, setPayment] = useState(currentPayment);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<string>('');

  // Update payment when store changes
  useEffect(() => {
    if (currentPayment && currentPayment.id === paymentId) {
      setPayment(currentPayment);
    }
  }, [currentPayment, paymentId]);

  // Load payment data on mount
  useEffect(() => {
    loadPaymentData();
  }, [paymentId]);

  // Set up polling when payment is pending
  useEffect(() => {
    if (payment?.status === 'PENDING_PAYMENT') {
      startPolling();
    } else {
      stopPolling();
    }

    return () => stopPolling();
  }, [payment?.status]);

  // Update countdown timer
  useEffect(() => {
    if (payment?.expiresAt) {
      const timer = setInterval(updateCountdown, 1000);
      return () => clearInterval(timer);
    }
  }, [payment?.expiresAt]);

  // Focus effect to refresh when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadPaymentData();
    }, [paymentId])
  );

  const loadPaymentData = async () => {
    try {
      if (!paymentId) return;

      const result = await getPaymentStatus(paymentId);
      
      if (result.success && result.payment) {
        setPayment(result.payment);
      } else {
        Alert.alert('Error', result.error || 'Payment not found');
        router.back();
      }
    } catch (error) {
      console.error('Error loading payment data:', error);
      Alert.alert('Error', 'Failed to load payment data');
    }
  };

  const startPolling = () => {
    if (pollingInterval) return;

    const interval = setInterval(async () => {
      if (!payment?.alias) return;

      try {
        const statusResult = await checkTransactionStatus(payment.alias);
        
        if (statusResult.success && statusResult.estado) {
          const newStatus = mapSIPStatusToPaymentStatus(statusResult.estado);
          
          if (newStatus !== payment.status) {
            updatePaymentStatus(payment.id, newStatus);
            
            if (newStatus === 'PAID') {
              stopPolling();
              showPaymentSuccess();
            } else if (newStatus === 'EXPIRED' || newStatus === 'CANCELLED') {
              stopPolling();
            }
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 5000); // Poll every 5 seconds

    setPollingInterval(interval as any);
  };

  const stopPolling = () => {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      setPollingInterval(null);
    }
  };

  const updateCountdown = () => {
    if (!payment?.expiresAt) return;

    const now = new Date().getTime();
    const expiresAt = new Date(payment.expiresAt).getTime();
    const timeDiff = expiresAt - now;

    if (timeDiff <= 0) {
      setTimeRemaining('Expired');
      if (payment.status === 'PENDING_PAYMENT') {
        updatePaymentStatus(payment.id, 'EXPIRED');
      }
    } else {
      const hours = Math.floor(timeDiff / (1000 * 60 * 60));
      const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
      
      setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadPaymentData();
    setIsRefreshing(false);
  };

  const handleCancelPayment = () => {
    Alert.alert(
      'Cancel Payment',
      'Are you sure you want to cancel this payment? This cannot be undone.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await cancelPayment(paymentId);
              
              if (result.success) {
                Alert.alert('Cancelled', 'Payment has been cancelled');
                router.back();
              } else {
                Alert.alert('Error', result.error || 'Failed to cancel payment');
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to cancel payment');
            }
          },
        },
      ]
    );
  };

  const handleShareQR = async () => {
    if (!payment?.qrContent) return;

    try {
      await Share.share({
        message: `Pay ${formatCurrency(payment.usdAmount, 'USD')} (${formatCurrency(payment.bobAmount, 'BOB')}) via QR:\n\n${payment.qrContent}`,
        title: 'Peyo Pagos QR Payment',
      });
    } catch (error) {
      console.error('Error sharing QR:', error);
    }
  };

  const showPaymentSuccess = () => {
    Alert.alert(
      'Payment Successful! 🎉',
      `Your payment of ${formatCurrency(payment?.usdAmount || 0, 'USD')} has been received.`,
      [
        {
          text: 'View Details',
          onPress: () => {
            // Stay on this screen to show success details
          },
        },
        {
          text: 'Done',
          onPress: () => router.push('/qr-payments'),
        },
      ]
    );
  };

  const mapSIPStatusToPaymentStatus = (sipStatus: string) => {
    const statusMap: Record<string, any> = {
      'PENDIENTE': 'PENDING_PAYMENT',
      'PAGADO': 'PAID',
      'VENCIDO': 'EXPIRED',
      'CANCELADO': 'CANCELLED',
      'ERROR': 'ERROR',
    };

    return statusMap[sipStatus] || 'ERROR';
  };

  const formatCurrency = (amount: number, currency: string) => {
    const formatted = formatAmountDisplay(amount, currency);
    const symbol = currency === 'BOB' ? 'Bs' : '$';
    return `${symbol} ${formatted}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PAID':
        return '#34C759';
      case 'PENDING_PAYMENT':
        return '#FF9500';
      case 'EXPIRED':
      case 'CANCELLED':
        return '#FF3B30';
      case 'ERROR':
        return '#FF3B30';
      default:
        return textColor;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'PAID':
        return '✅ Payment Completed';
      case 'PENDING_PAYMENT':
        return '⏳ Waiting for Payment';
      case 'EXPIRED':
        return '⏰ Payment Expired';
      case 'CANCELLED':
        return '❌ Payment Cancelled';
      case 'ERROR':
        return '💥 Payment Error';
      default:
        return status;
    }
  };

  if (!payment) {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <ThemedView style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={styles.loadingText}>Loading payment...</ThemedText>
        </ThemedView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={tintColor}
          />
        }
      >
        {/* Payment Status Header */}
        <ThemedView style={[styles.statusCard, { backgroundColor: cardBackground }]}>
          <ThemedText style={[styles.statusText, { color: getStatusColor(payment.status) }]}>
            {getStatusText(payment.status)}
          </ThemedText>
          
          <ThemedView style={styles.amountInfo}>
            <ThemedText style={styles.usdAmount}>
              {formatCurrency(payment.usdAmount, 'USD')}
            </ThemedText>
            <ThemedText style={styles.conversionText}>→</ThemedText>
            <ThemedText style={styles.bobAmount}>
              {formatCurrency(payment.bobAmount, 'BOB')}
            </ThemedText>
          </ThemedView>

          <ThemedText style={styles.exchangeRate}>
            Rate: 1 USD = {formatAmountDisplay(payment.exchangeRate, 'BOB')} BOB
          </ThemedText>

          {timeRemaining && payment.status === 'PENDING_PAYMENT' && (
            <ThemedText style={styles.timeRemaining}>
              Expires in: {timeRemaining}
            </ThemedText>
          )}
        </ThemedView>

        {/* QR Code Display */}
        {payment.status === 'PENDING_PAYMENT' && payment.qrContent && (
          <ThemedView style={[styles.qrCard, { backgroundColor: cardBackground }]}>
            <ThemedText style={styles.qrTitle}>Scan QR Code to Pay</ThemedText>
            
            <ThemedView style={styles.qrContainer}>
              <QRCode
                value={payment.qrContent}
                size={QR_SIZE}
                backgroundColor="white"
                color="black"
              />
            </ThemedView>

            <ThemedText style={styles.qrInstructions}>
              Show this QR code to complete payment in Bolivian pesos (BOB)
            </ThemedText>

            <ThemedView style={styles.qrActions}>
              <ThemedButton
                title="Share QR"
                onPress={handleShareQR}
                type="secondary"
                style={styles.shareButton}
              />
            </ThemedView>
          </ThemedView>
        )}

        {/* Payment Details */}
        <ThemedView style={[styles.detailsCard, { backgroundColor: cardBackground }]}>
          <ThemedText style={styles.detailsTitle}>Payment Details</ThemedText>
          
          <ThemedView style={styles.detailRow}>
            <ThemedText style={styles.detailLabel}>Payment ID:</ThemedText>
            <ThemedText style={styles.detailValue}>{payment.id}</ThemedText>
          </ThemedView>

          <ThemedView style={styles.detailRow}>
            <ThemedText style={styles.detailLabel}>Alias:</ThemedText>
            <ThemedText style={styles.detailValue}>{payment.alias}</ThemedText>
          </ThemedView>

          <ThemedView style={styles.detailRow}>
            <ThemedText style={styles.detailLabel}>Created:</ThemedText>
            <ThemedText style={styles.detailValue}>
              {new Date(payment.createdAt).toLocaleString('es-ES')}
            </ThemedText>
          </ThemedView>

          <ThemedView style={styles.detailRow}>
            <ThemedText style={styles.detailLabel}>Expires:</ThemedText>
            <ThemedText style={styles.detailValue}>
              {new Date(payment.expiresAt).toLocaleString('es-ES')}
            </ThemedText>
          </ThemedView>

          {payment.paidAt && (
            <ThemedView style={styles.detailRow}>
              <ThemedText style={styles.detailLabel}>Paid:</ThemedText>
              <ThemedText style={[styles.detailValue, { color: '#34C759' }]}>
                {new Date(payment.paidAt).toLocaleString('es-ES')}
              </ThemedText>
            </ThemedView>
          )}

          {payment.transactionId && (
            <ThemedView style={styles.detailRow}>
              <ThemedText style={styles.detailLabel}>Transaction ID:</ThemedText>
              <ThemedText style={styles.detailValue}>{payment.transactionId}</ThemedText>
            </ThemedView>
          )}
        </ThemedView>

        {/* Action Buttons */}
        <ThemedView style={styles.actionsContainer}>
          {payment.status === 'PENDING_PAYMENT' && (
            <ThemedButton
              title="Cancel Payment"
              onPress={handleCancelPayment}
              type="secondary"
              style={[styles.actionButton, { borderColor: '#FF3B30' }]}
            />
          )}

          <ThemedButton
            title="Back to Payments"
            onPress={() => router.push('/qr-payments')}
            style={styles.actionButton}
          />
        </ThemedView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  statusCard: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  amountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  usdAmount: {
    fontSize: 24,
    fontWeight: '700',
  },
  conversionText: {
    fontSize: 20,
    marginHorizontal: 12,
    opacity: 0.6,
  },
  bobAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: '#34C759',
  },
  exchangeRate: {
    fontSize: 14,
    opacity: 0.6,
    marginBottom: 8,
  },
  timeRemaining: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FF9500',
  },
  qrCard: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  qrTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
  },
  qrContainer: {
    padding: 16,
    backgroundColor: 'white',
    borderRadius: 8,
    marginBottom: 16,
  },
  qrInstructions: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.8,
    marginBottom: 16,
    lineHeight: 18,
  },
  qrActions: {
    flexDirection: 'row',
  },
  shareButton: {
    paddingHorizontal: 24,
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  detailLabel: {
    fontSize: 14,
    opacity: 0.6,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    flex: 2,
    textAlign: 'right',
  },
  actionsContainer: {
    marginBottom: 32,
  },
  actionButton: {
    marginBottom: 12,
  },
});