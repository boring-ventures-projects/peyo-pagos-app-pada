/**
 * QR Payments Main Screen
 * Entry point for QR payment functionality
 */

import React, { useEffect } from 'react';
import {
  StyleSheet,
  ScrollView,
  Alert,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { ThemedButton } from '../../components/ThemedButton';
import { ActionCard } from '../../components/ActionCard';
import { useThemeColor } from '../../hooks/useThemeColor';
import {
  useQRPaymentStore,
  useBinanceStore,
  useSIPStore,
  useAuthStore,
} from '../../store';

export default function QRPaymentsScreen() {
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');

  // Store hooks
  const { user } = useAuthStore();
  const {
    analytics: qrAnalytics,
    paymentHistory,
    isProcessing,
    loadPaymentHistory,
    currentPayment,
  } = useQRPaymentStore();
  
  const {
    getCurrentRate,
    fetchRate,
    getAnalytics: getBinanceAnalytics,
  } = useBinanceStore();
  
  const {
    isAuthenticated,
    authenticate,
    getAnalytics: getSipAnalytics,
    checkAllActiveTransactions,
  } = useSIPStore();

  const [isRefreshing, setIsRefreshing] = React.useState(false);

  useEffect(() => {
    // Load initial data
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    if (!user?.id) return;

    try {
      // Load payment history
      await loadPaymentHistory(user.id);

      // Ensure SIP is authenticated
      if (!isAuthenticated) {
        await authenticate();
      }

      // Fetch current exchange rate
      await fetchRate(100); // Default amount for rate display

      // Check active transactions
      await checkAllActiveTransactions();
    } catch (error) {
      console.error('Error loading QR payment data:', error);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadInitialData();
    setIsRefreshing(false);
  };

  const handleNewPayment = () => {
    if (isProcessing) {
      Alert.alert(
        'Payment in Progress',
        'Please wait for the current payment to complete before starting a new one.',
        [{ text: 'OK' }]
      );
      return;
    }

    router.push('/qr-payments/initiate-payment');
  };

  const handleViewHistory = () => {
    router.push('/qr-payments/payment-history');
  };

  const handleCurrentPayment = () => {
    if (currentPayment) {
      router.push({
        pathname: '/qr-payments/payment-status',
        params: { paymentId: currentPayment.id },
      });
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: currency === 'BOB' ? 'BOB' : 'USD',
      minimumFractionDigits: 3,
    }).format(amount);
  };

  const formatRate = (rate: number) => {
    return new Intl.NumberFormat('es-BO', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(rate);
  };

  const getRateAge = () => {
    const rateData = getCurrentRate('BOB');
    if (!rateData?.timestamp) return 'No data';
    const ageMs = Date.now() - rateData.timestamp;
    const ageMinutes = Math.floor(ageMs / 60000);
    
    if (ageMinutes < 1) return 'Just now';
    if (ageMinutes < 60) return `${ageMinutes} min ago`;
    
    const ageHours = Math.floor(ageMinutes / 60);
    return `${ageHours}h ${ageMinutes % 60}m ago`;
  };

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
        {/* Current Payment Status */}
        {currentPayment && (
          <ThemedView style={[styles.currentPaymentCard, { backgroundColor: cardBackground }]}>
            <ThemedText style={styles.cardTitle}>Current Payment</ThemedText>
            <ThemedView style={styles.currentPaymentInfo}>
              <ThemedText style={styles.currentPaymentAmount}>
                {formatCurrency(currentPayment.usdAmount, 'USD')} → {formatCurrency(currentPayment.bobAmount, 'BOB')}
              </ThemedText>
              <ThemedText style={[styles.currentPaymentStatus, { color: getStatusColor(currentPayment.status) }]}>
                {getStatusText(currentPayment.status)}
              </ThemedText>
            </ThemedView>
            <ThemedButton
              title="View Details"
              onPress={handleCurrentPayment}
              style={styles.viewCurrentButton}
            />
          </ThemedView>
        )}

        {/* Exchange Rate Card */}
        <ThemedView style={[styles.rateCard, { backgroundColor: cardBackground }]}>
          <ThemedText style={styles.cardTitle}>Current Exchange Rate</ThemedText>
          <ThemedView style={styles.rateInfo}>
            {getCurrentRate('BOB')?.rate ? (
              <>
                <ThemedText style={styles.rateValue}>
                  1 USD = {formatRate(getCurrentRate('BOB')!.rate!)} BOB
                </ThemedText>
                <ThemedText style={styles.rateAge}>
                  Updated {getRateAge()}
                </ThemedText>
              </>
            ) : (
              <ThemedText style={styles.noRateText}>
                No rate available
              </ThemedText>
            )}
          </ThemedView>
        </ThemedView>

        {/* Quick Stats */}
        <ThemedView style={[styles.statsCard, { backgroundColor: cardBackground }]}>
          <ThemedText style={styles.cardTitle}>Your QR Payments</ThemedText>
          <ThemedView style={styles.statsGrid}>
            <ThemedView style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {qrAnalytics.totalPayments}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Total</ThemedText>
            </ThemedView>
            <ThemedView style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {qrAnalytics.successfulPayments}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Completed</ThemedText>
            </ThemedView>
            <ThemedView style={styles.statItem}>
              <ThemedText style={styles.statValue}>
                {formatCurrency(qrAnalytics.totalUSDAmount, 'USD')}
              </ThemedText>
              <ThemedText style={styles.statLabel}>Volume</ThemedText>
            </ThemedView>
          </ThemedView>
        </ThemedView>

        {/* Action Cards */}
        <ThemedView style={styles.actionsContainer}>
          <ActionCard
            title="New QR Payment"
            subtitle="Create a QR code for BOB payment"
            icon="qr-code"
            onPress={handleNewPayment}
            style={{ ...styles.actionCard, backgroundColor: cardBackground }}
          />
          
          <ActionCard
            title="Payment History"
            subtitle={`View all ${paymentHistory.length} payments`}
            icon="time"
            onPress={handleViewHistory}
            style={{ ...styles.actionCard, backgroundColor: cardBackground }}
          />
        </ThemedView>

        {/* Recent Payments */}
        {paymentHistory.length > 0 && (
          <ThemedView style={[styles.recentCard, { backgroundColor: cardBackground }]}>
            <ThemedText style={styles.cardTitle}>Recent Payments</ThemedText>
            {paymentHistory.slice(0, 3).map((payment, index) => (
              <ThemedView key={payment.id} style={styles.recentPayment}>
                <ThemedView style={styles.recentPaymentInfo}>
                  <ThemedText style={styles.recentPaymentAmount}>
                    {formatCurrency(payment.usdAmount, 'USD')}
                  </ThemedText>
                  <ThemedText style={styles.recentPaymentDate}>
                    {new Date(payment.createdAt).toLocaleDateString()}
                  </ThemedText>
                </ThemedView>
                <ThemedText style={[
                  styles.recentPaymentStatus,
                  { color: getStatusColor(payment.status) }
                ]}>
                  {getStatusText(payment.status)}
                </ThemedText>
              </ThemedView>
            ))}
            
            {paymentHistory.length > 3 && (
              <ThemedButton
                title={`View All ${paymentHistory.length} Payments`}
                onPress={handleViewHistory}
                style={styles.viewAllButton}
                type="secondary"
              />
            )}
          </ThemedView>
        )}
      </ScrollView>
    </ThemedView>
  );

  function getStatusColor(status: string): string {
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
  }

  function getStatusText(status: string): string {
    switch (status) {
      case 'PAID':
        return 'Paid';
      case 'PENDING_PAYMENT':
        return 'Pending';
      case 'EXPIRED':
        return 'Expired';
      case 'CANCELLED':
        return 'Cancelled';
      case 'ERROR':
        return 'Error';
      case 'QR_GENERATING':
        return 'Generating...';
      case 'RATE_FETCHING':
        return 'Getting Rate...';
      default:
        return status;
    }
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  currentPaymentCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FF9500',
  },
  rateCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  statsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  recentCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  actionsContainer: {
    marginBottom: 16,
  },
  actionCard: {
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  currentPaymentInfo: {
    marginBottom: 12,
  },
  currentPaymentAmount: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  currentPaymentStatus: {
    fontSize: 14,
    fontWeight: '500',
  },
  viewCurrentButton: {
    marginTop: 8,
  },
  rateInfo: {
    alignItems: 'center',
  },
  rateValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  rateAge: {
    fontSize: 12,
    opacity: 0.6,
  },
  noRateText: {
    fontSize: 16,
    opacity: 0.6,
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.6,
  },
  recentPayment: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  recentPaymentInfo: {
    flex: 1,
  },
  recentPaymentAmount: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  recentPaymentDate: {
    fontSize: 12,
    opacity: 0.6,
  },
  recentPaymentStatus: {
    fontSize: 14,
    fontWeight: '500',
  },
  viewAllButton: {
    marginTop: 12,
  },
});