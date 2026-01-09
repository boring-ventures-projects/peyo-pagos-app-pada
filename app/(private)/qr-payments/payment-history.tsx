/**
 * Payment History Screen
 * Shows list of all QR payments made by the user
 */

import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { useThemeColor } from '../../hooks/useThemeColor';
import {
  useQRPaymentStore,
  useAuthStore,
} from '../../store';
import { QRPaymentFlowData } from '../../types/QRPaymentTypes';

export default function PaymentHistoryScreen() {
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  // Store hooks
  const { user } = useAuthStore();
  const {
    paymentHistory,
    historyLoading,
    loadPaymentHistory,
    analytics,
  } = useQRPaymentStore();

  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadPaymentHistory(user.id);
    }
  }, [user?.id]);

  const handleRefresh = async () => {
    if (!user?.id) return;
    
    setIsRefreshing(true);
    try {
      await loadPaymentHistory(user.id);
    } catch (error) {
      console.error('Error refreshing payment history:', error);
      Alert.alert('Error', 'Failed to refresh payment history');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handlePaymentPress = (payment: QRPaymentFlowData) => {
    router.push({
      pathname: '/qr-payments/payment-status',
      params: { paymentId: payment.id },
    });
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: currency === 'BOB' ? 'BOB' : 'USD',
      minimumFractionDigits: 3,
    }).format(amount);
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
        return 'Paid';
      case 'PENDING_PAYMENT':
        return 'Pending';
      case 'EXPIRED':
        return 'Expired';
      case 'CANCELLED':
        return 'Cancelled';
      case 'ERROR':
        return 'Error';
      default:
        return status;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PAID':
        return '✅';
      case 'PENDING_PAYMENT':
        return '⏳';
      case 'EXPIRED':
        return '⏰';
      case 'CANCELLED':
        return '❌';
      case 'ERROR':
        return '💥';
      default:
        return '❓';
    }
  };

  const renderPaymentItem = ({ item }: { item: QRPaymentFlowData }) => (
    <TouchableOpacity
      style={[styles.paymentItem, { backgroundColor: cardBackground, borderColor }]}
      onPress={() => handlePaymentPress(item)}
      activeOpacity={0.7}
    >
      <ThemedView style={styles.paymentHeader}>
        <ThemedText style={styles.paymentAmount}>
          {formatCurrency(item.usdAmount, 'USD')}
        </ThemedText>
        <ThemedView style={styles.statusContainer}>
          <ThemedText style={styles.statusIcon}>
            {getStatusIcon(item.status)}
          </ThemedText>
          <ThemedText style={[styles.statusText, { color: getStatusColor(item.status) }]}>
            {getStatusText(item.status)}
          </ThemedText>
        </ThemedView>
      </ThemedView>

      <ThemedView style={styles.paymentDetails}>
        <ThemedText style={styles.bobAmount}>
          → {formatCurrency(item.bobAmount, 'BOB')}
        </ThemedText>
        <ThemedText style={styles.exchangeRate}>
          Rate: {item.exchangeRate.toFixed(3)} BOB/USD
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.paymentMeta}>
        <ThemedText style={styles.paymentDate}>
          {new Date(item.createdAt).toLocaleDateString('es-BO', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </ThemedText>
        <ThemedText style={styles.paymentAlias}>
          {item.alias}
        </ThemedText>
      </ThemedView>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <ThemedView style={[styles.headerCard, { backgroundColor: cardBackground }]}>
      <ThemedText style={styles.headerTitle}>Payment Summary</ThemedText>
      <ThemedView style={styles.summaryGrid}>
        <ThemedView style={styles.summaryItem}>
          <ThemedText style={styles.summaryValue}>
            {analytics.totalPayments}
          </ThemedText>
          <ThemedText style={styles.summaryLabel}>Total</ThemedText>
        </ThemedView>
        <ThemedView style={styles.summaryItem}>
          <ThemedText style={[styles.summaryValue, { color: '#34C759' }]}>
            {analytics.successfulPayments}
          </ThemedText>
          <ThemedText style={styles.summaryLabel}>Completed</ThemedText>
        </ThemedView>
        <ThemedView style={styles.summaryItem}>
          <ThemedText style={styles.summaryValue}>
            {analytics.conversionRate.toFixed(1)}%
          </ThemedText>
          <ThemedText style={styles.summaryLabel}>Success Rate</ThemedText>
        </ThemedView>
      </ThemedView>
      
      <ThemedView style={styles.volumeInfo}>
        <ThemedText style={styles.volumeText}>
          Total Volume: {formatCurrency(analytics.totalUSDAmount, 'USD')}
        </ThemedText>
        <ThemedText style={styles.avgRate}>
          Avg Rate: {analytics.averageExchangeRate.toFixed(3)} BOB/USD
        </ThemedText>
      </ThemedView>
    </ThemedView>
  );

  const renderEmpty = () => (
    <ThemedView style={styles.emptyContainer}>
      <ThemedText style={styles.emptyIcon}>💳</ThemedText>
      <ThemedText style={styles.emptyTitle}>No Payments Yet</ThemedText>
      <ThemedText style={styles.emptyText}>
        Create your first QR payment to get started
      </ThemedText>
    </ThemedView>
  );

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <FlatList
        data={paymentHistory}
        keyExtractor={(item) => item.id}
        renderItem={renderPaymentItem}
        ListHeaderComponent={paymentHistory.length > 0 ? renderHeader : null}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={tintColor}
          />
        }
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContainer: {
    flexGrow: 1,
    padding: 16,
  },
  headerCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    opacity: 0.6,
  },
  volumeInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  volumeText: {
    fontSize: 14,
    fontWeight: '500',
  },
  avgRate: {
    fontSize: 14,
    opacity: 0.6,
  },
  paymentItem: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  paymentAmount: {
    fontSize: 18,
    fontWeight: '700',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  paymentDetails: {
    marginBottom: 8,
  },
  bobAmount: {
    fontSize: 16,
    color: '#34C759',
    fontWeight: '600',
    marginBottom: 2,
  },
  exchangeRate: {
    fontSize: 12,
    opacity: 0.6,
  },
  paymentMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentDate: {
    fontSize: 12,
    opacity: 0.6,
  },
  paymentAlias: {
    fontSize: 11,
    fontFamily: 'monospace',
    opacity: 0.5,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
    lineHeight: 18,
  },
});