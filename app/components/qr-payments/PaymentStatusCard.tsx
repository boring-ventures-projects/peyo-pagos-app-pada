/**
 * Payment Status Card Component
 * Shows payment status with appropriate styling and icons
 */

import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { ThemedView } from '../ThemedView';
import { ThemedText } from '../ThemedText';
import { useThemeColor } from '../../hooks/useThemeColor';

interface PaymentStatusCardProps {
  status: string;
  amount: number;
  currency: 'USD' | 'BOB';
  timestamp?: string;
  onPress?: () => void;
  style?: any;
}

export function PaymentStatusCard({
  status,
  amount,
  currency,
  timestamp,
  onPress,
  style,
}: PaymentStatusCardProps) {
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'PAID':
        return {
          color: '#34C759',
          backgroundColor: 'rgba(52, 199, 89, 0.1)',
          icon: '✅',
          text: 'Payment Completed',
          description: 'Payment has been received successfully',
        };
      case 'PENDING_PAYMENT':
        return {
          color: '#FF9500',
          backgroundColor: 'rgba(255, 149, 0, 0.1)',
          icon: '⏳',
          text: 'Waiting for Payment',
          description: 'QR code is active and ready for payment',
        };
      case 'EXPIRED':
        return {
          color: '#FF3B30',
          backgroundColor: 'rgba(255, 59, 48, 0.1)',
          icon: '⏰',
          text: 'Payment Expired',
          description: 'QR code has expired and is no longer valid',
        };
      case 'CANCELLED':
        return {
          color: '#8E8E93',
          backgroundColor: 'rgba(142, 142, 147, 0.1)',
          icon: '❌',
          text: 'Payment Cancelled',
          description: 'Payment was cancelled by user',
        };
      case 'ERROR':
        return {
          color: '#FF3B30',
          backgroundColor: 'rgba(255, 59, 48, 0.1)',
          icon: '💥',
          text: 'Payment Error',
          description: 'An error occurred during payment processing',
        };
      case 'QR_GENERATING':
        return {
          color: '#007AFF',
          backgroundColor: 'rgba(0, 122, 255, 0.1)',
          icon: '🔄',
          text: 'Generating QR Code',
          description: 'Creating your payment QR code...',
        };
      case 'RATE_FETCHING':
        return {
          color: '#007AFF',
          backgroundColor: 'rgba(0, 122, 255, 0.1)',
          icon: '📈',
          text: 'Getting Exchange Rate',
          description: 'Fetching current market rates...',
        };
      default:
        return {
          color: textColor,
          backgroundColor: 'rgba(142, 142, 147, 0.1)',
          icon: '❓',
          text: 'Unknown Status',
          description: status,
        };
    }
  };

  const statusConfig = getStatusConfig(status);

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: currency === 'BOB' ? 'BOB' : 'USD',
      minimumFractionDigits: 3,
    }).format(amount);
  };

  const formatTimestamp = (timestamp?: string) => {
    if (!timestamp) return null;
    return new Date(timestamp).toLocaleString('es-BO', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

  const CardContent = (
    <ThemedView style={[
      styles.container,
      { 
        backgroundColor: cardBackground,
        borderColor: statusConfig.color,
      },
      style,
    ]}>
      <ThemedView style={[
        styles.statusBadge,
        { backgroundColor: statusConfig.backgroundColor }
      ]}>
        <ThemedText style={styles.statusIcon}>
          {statusConfig.icon}
        </ThemedText>
        <ThemedText style={[styles.statusText, { color: statusConfig.color }]}>
          {statusConfig.text}
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.content}>
        <ThemedView style={styles.amountSection}>
          <ThemedText style={styles.amount}>
            {formatCurrency(amount, currency)}
          </ThemedText>
          {timestamp && (
            <ThemedText style={styles.timestamp}>
              {formatTimestamp(timestamp)}
            </ThemedText>
          )}
        </ThemedView>

        <ThemedText style={styles.description}>
          {statusConfig.description}
        </ThemedText>
      </ThemedView>

      {onPress && (
        <ThemedView style={styles.arrow}>
          <ThemedText style={[styles.arrowText, { color: statusConfig.color }]}>
            →
          </ThemedText>
        </ThemedView>
      )}
    </ThemedView>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {CardContent}
      </TouchableOpacity>
    );
  }

  return CardContent;
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'column',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  statusIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  amountSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  amount: {
    fontSize: 20,
    fontWeight: '700',
  },
  timestamp: {
    fontSize: 12,
    opacity: 0.6,
  },
  description: {
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 18,
  },
  arrow: {
    position: 'absolute',
    right: 16,
    top: '50%',
    marginTop: -10,
  },
  arrowText: {
    fontSize: 20,
    fontWeight: '600',
  },
});