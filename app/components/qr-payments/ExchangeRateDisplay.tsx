/**
 * Exchange Rate Display Component
 * Shows current USD/BOB exchange rate with refresh functionality
 */

import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { ThemedView } from '../ThemedView';
import { ThemedText } from '../ThemedText';
import { ThemedButton } from '../ThemedButton';
import { useThemeColor } from '../../hooks/useThemeColor';
import { ExchangeRateDisplayProps } from '../../types/QRPaymentTypes';
import { formatAmountDisplay } from '@/app/utils/formatters';

export function ExchangeRateDisplay({
  usdAmount,
  bobAmount,
  exchangeRate,
  timestamp,
  isLoading,
  onConfirm,
  onCancel,
  onRefresh,
}: ExchangeRateDisplayProps) {
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');

  const formatCurrency = (amount: number, currency: string) => {
    const formatted = formatAmountDisplay(amount, currency);
    const symbol = currency === 'BOB' ? 'Bs' : '$';
    return `${symbol} ${formatted}`;
  };

  const formatRate = (rate: number) => {
    return formatAmountDisplay(rate, 'BOB');
  };

  const getRateAge = () => {
    if (!timestamp) return 'No data';
    const ageMs = Date.now() - timestamp;
    const ageMinutes = Math.floor(ageMs / 60000);
    
    if (ageMinutes < 1) return 'Just now';
    if (ageMinutes < 60) return `${ageMinutes} min ago`;
    
    const ageHours = Math.floor(ageMinutes / 60);
    return `${ageHours}h ${ageMinutes % 60}m ago`;
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor: cardBackground }]}>
      <ThemedView style={styles.header}>
        <ThemedText style={styles.title}>Exchange Rate Confirmation</ThemedText>
        <TouchableOpacity
          onPress={onRefresh}
          disabled={isLoading}
          style={[styles.refreshButton, { opacity: isLoading ? 0.5 : 1 }]}
        >
          <ThemedText style={[styles.refreshText, { color: tintColor }]}>
            {isLoading ? 'Updating...' : 'Refresh'}
          </ThemedText>
        </TouchableOpacity>
      </ThemedView>

      {/* Exchange Rate */}
      <ThemedView style={styles.rateSection}>
        <ThemedText style={styles.rateLabel}>Current Rate</ThemedText>
        <ThemedText style={styles.rateValue}>
          1 USD = {formatRate(exchangeRate)} BOB
        </ThemedText>
        <ThemedText style={styles.rateAge}>
          Updated {getRateAge()}
        </ThemedText>
      </ThemedView>

      {/* Conversion Display */}
      <ThemedView style={styles.conversionSection}>
        <ThemedView style={styles.conversionRow}>
          <ThemedText style={styles.conversionLabel}>You Send:</ThemedText>
          <ThemedText style={styles.usdAmount}>
            {formatCurrency(usdAmount, 'USD')}
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.arrow}>
          <ThemedText style={styles.arrowText}>↓</ThemedText>
        </ThemedView>

        <ThemedView style={styles.conversionRow}>
          <ThemedText style={styles.conversionLabel}>Recipient Gets:</ThemedText>
          <ThemedText style={[styles.bobAmount, { color: '#34C759' }]}>
            {formatCurrency(bobAmount, 'BOB')}
          </ThemedText>
        </ThemedView>
      </ThemedView>

      {/* Rate Details */}
      <ThemedView style={styles.detailsSection}>
        <ThemedText style={styles.detailsTitle}>Rate Details</ThemedText>
        <ThemedView style={styles.detailRow}>
          <ThemedText style={styles.detailLabel}>Source:</ThemedText>
          <ThemedText style={styles.detailValue}>Binance P2P</ThemedText>
        </ThemedView>
        <ThemedView style={styles.detailRow}>
          <ThemedText style={styles.detailLabel}>Rate Type:</ThemedText>
          <ThemedText style={styles.detailValue}>Real-time Market</ThemedText>
        </ThemedView>
        <ThemedView style={styles.detailRow}>
          <ThemedText style={styles.detailLabel}>Valid Until:</ThemedText>
          <ThemedText style={styles.detailValue}>
            {new Date(timestamp + 5 * 60000).toLocaleTimeString()}
          </ThemedText>
        </ThemedView>
      </ThemedView>

      {/* Action Buttons */}
      <ThemedView style={styles.actions}>
        <ThemedButton
          title="Cancel"
          onPress={onCancel}
          type="secondary"
          style={styles.cancelButton}
        />
        <ThemedButton
          title="Confirm & Generate QR"
          onPress={onConfirm}
          disabled={isLoading}
          style={styles.confirmButton}
        />
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 20,
    margin: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  refreshButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshText: {
    fontSize: 14,
    fontWeight: '500',
  },
  rateSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  rateLabel: {
    fontSize: 14,
    opacity: 0.6,
    marginBottom: 4,
  },
  rateValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  rateAge: {
    fontSize: 12,
    opacity: 0.5,
  },
  conversionSection: {
    marginBottom: 24,
  },
  conversionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  conversionLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  usdAmount: {
    fontSize: 18,
    fontWeight: '600',
  },
  arrow: {
    alignItems: 'center',
    marginVertical: 8,
  },
  arrowText: {
    fontSize: 24,
    opacity: 0.6,
  },
  bobAmount: {
    fontSize: 20,
    fontWeight: '700',
  },
  detailsSection: {
    marginBottom: 24,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  detailLabel: {
    fontSize: 14,
    opacity: 0.6,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
  },
  confirmButton: {
    flex: 2,
  },
});