import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '../ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { TransferFees, BridgeTransferCurrency } from '@/app/types/TransferTypes';
import { formatAmountDisplay, formatFee } from '@/app/utils/formatters';

interface FeeCalculationProps {
  fees: TransferFees | null;
  isCalculating: boolean;
  calculationError: string | null;
  amount: string;
  currency: BridgeTransferCurrency;
  showBreakdown?: boolean;
  compact?: boolean;
  onRetryCalculation?: () => void;
}

export const FeeCalculation: React.FC<FeeCalculationProps> = ({
  fees,
  isCalculating,
  calculationError,
  amount,
  currency,
  showBreakdown = true,
  compact = false,
  onRetryCalculation,
}) => {
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const errorColor = useThemeColor({}, 'error');
  const successColor = useThemeColor({}, 'success');

  // Format amount for display using centralized formatter
  const formatAmount = (value: string, currencyCode?: string) => {
    return formatAmountDisplay(value, currencyCode);
  };

  // Loading state
  if (isCalculating) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
            {compact ? 'Calculando...' : 'Calculando comisiones...'}
          </ThemedText>
        </View>
      </View>
    );
  }

  // Error state
  if (calculationError) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={16} color={errorColor} />
          <View style={styles.errorContent}>
            <ThemedText style={[styles.errorText, { color: errorColor }]}>
              Error calculando comisiones
            </ThemedText>
            {!compact && (
              <ThemedText style={[styles.errorDetail, { color: subtextColor }]}>
                {calculationError}
              </ThemedText>
            )}
          </View>
          {onRetryCalculation && (
            <Ionicons
              name="refresh"
              size={16}
              color={tintColor}
              onPress={onRetryCalculation}
              style={styles.retryIcon}
            />
          )}
        </View>
      </View>
    );
  }

  // No fees calculated yet
  if (!fees) {
    return null;
  }

  // Compact view (for inline display)
  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <View style={styles.compactRow}>
          <ThemedText style={[styles.compactLabel, { color: subtextColor }]}>
            Total a recibir:
          </ThemedText>
          <ThemedText style={[styles.compactValue, { color: tintColor }]}>
            {formatAmount(fees.estimatedTotal.amount, fees.estimatedTotal.currency)} {fees.estimatedTotal.currency.toUpperCase()}
          </ThemedText>
        </View>
      </View>
    );
  }

  // Full breakdown view
  return (
    <View style={[styles.container, { backgroundColor: cardColor, borderColor }]}>
      <View style={styles.header}>
        <Ionicons name="calculator-outline" size={20} color={tintColor} />
        <ThemedText style={styles.title}>Resumen de envío</ThemedText>
      </View>

      <View style={styles.feesList}>
        {/* Base amount */}
        <View style={styles.feeRow}>
          <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
            Monto a enviar
          </ThemedText>
          <ThemedText style={styles.feeValue}>
            {formatAmount(amount, currency)} {currency.toUpperCase()}
          </ThemedText>
        </View>

        {/* Bridge fee */}
        {fees.bridgeFee && (
          <View style={styles.feeRow}>
            <View style={styles.feeLabelContainer}>
              <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                Comisión Peyo
              </ThemedText>
              <View style={styles.percentageBadge}>
                <ThemedText style={[styles.percentageText, { color: tintColor }]}>
                  {fees.bridgeFee.percent}%
                </ThemedText>
              </View>
            </View>
            <ThemedText style={[styles.feeValue, { color: errorColor }]}>
              -{formatFee(fees.bridgeFee.amount, fees.bridgeFee.currency)} {fees.bridgeFee.currency.toUpperCase()}
            </ThemedText>
          </View>
        )}

        {/* Network fee */}
        {parseFloat(fees.networkFee.amount) > 0 && (
          <View style={styles.feeRow}>
            <View style={styles.feeLabelContainer}>
              <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                Comisión de red
              </ThemedText>
              <Ionicons
                name="information-circle-outline"
                size={14}
                color={subtextColor}
                style={styles.infoIcon}
              />
            </View>
            <ThemedText style={[styles.feeValue, { color: errorColor }]}>
              -{formatFee(fees.networkFee.amount, fees.networkFee.currency)} {fees.networkFee.currency.toUpperCase()}
            </ThemedText>
          </View>
        )}

        {/* Developer fee (if applicable) */}
        {fees.developerFee && (
          <View style={styles.feeRow}>
            <View style={styles.feeLabelContainer}>
              <ThemedText style={[styles.feeLabel, { color: subtextColor }]}>
                Comisión adicional
              </ThemedText>
              <View style={styles.percentageBadge}>
                <ThemedText style={[styles.percentageText, { color: tintColor }]}>
                  {fees.developerFee.percent}%
                </ThemedText>
              </View>
            </View>
            <ThemedText style={[styles.feeValue, { color: errorColor }]}>
              -{formatFee(fees.developerFee.amount, fees.developerFee.currency)} {fees.developerFee.currency.toUpperCase()}
            </ThemedText>
          </View>
        )}

        {/* Final total */}
        <View style={[styles.feeRow, styles.finalTotalRow, { borderTopColor: borderColor }]}>
          <ThemedText style={styles.finalTotalLabel}>
            Total a recibir
          </ThemedText>
          <ThemedText style={[styles.finalTotalValue, { color: tintColor }]}>
            {(() => {
              const amountNum = parseFloat(amount);
              const bridgeFee = fees.bridgeFee ? parseFloat(fees.bridgeFee.amount) : 0;
              const networkFee = parseFloat(fees.networkFee.amount);
              const developerFee = fees.developerFee ? parseFloat(fees.developerFee.amount) : 0;
              const totalReceived = amountNum - bridgeFee - networkFee - developerFee;
              return formatAmount(totalReceived.toString(), currency);
            })()} {currency.toUpperCase()}
          </ThemedText>
        </View>
      </View>

      {/* Fee estimation note */}
      <View style={styles.noteContainer}>
        <Ionicons name="information-circle" size={14} color={subtextColor} />
        <ThemedText style={[styles.noteText, { color: subtextColor }]}>
          Las comisiones son estimadas y pueden variar según las condiciones de la red
        </ThemedText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
  },
  compactContainer: {
    marginVertical: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorContent: {
    flex: 1,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  errorDetail: {
    fontSize: 13,
    lineHeight: 18,
  },
  retryIcon: {
    padding: 4,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  compactValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  feesList: {
    gap: 12,
  },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  feeLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  feeLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  feeValue: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
  infoIcon: {
    marginLeft: 4,
  },
  percentageBadge: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 8,
  },
  percentageText: {
    fontSize: 10,
    fontWeight: '600',
  },
  finalTotalRow: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 8,
  },
  finalTotalLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  finalTotalValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  noteText: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
});

export default FeeCalculation;