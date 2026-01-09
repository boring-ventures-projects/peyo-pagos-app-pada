import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '../ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { Transfer, BridgeTransferStatus } from '@/app/types/TransferTypes';

interface TransferStatusProps {
  transfer: Transfer;
  showDetails?: boolean;
  compact?: boolean;
  onPress?: () => void;
}

export const TransferStatus: React.FC<TransferStatusProps> = ({
  transfer,
  showDetails = false,
  compact = false,
  onPress,
}) => {
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const warningColor = useThemeColor({}, 'warning');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  // Get status configuration
  const getStatusConfig = (status: BridgeTransferStatus) => {
    switch (status) {
      case 'completed':
        return {
          icon: 'checkmark-circle',
          color: successColor,
          text: 'Completada',
          description: 'Transferencia completada exitosamente',
        };
      case 'processing':
        return {
          icon: 'time',
          color: warningColor,
          text: 'Procesando',
          description: 'La transferencia está siendo procesada',
        };
      case 'pending':
        return {
          icon: 'hourglass',
          color: warningColor,
          text: 'Pendiente',
          description: 'Esperando confirmación en blockchain',
        };
      case 'failed':
        return {
          icon: 'close-circle',
          color: errorColor,
          text: 'Fallida',
          description: transfer.errorMessage || 'La transferencia no se pudo completar',
        };
      case 'cancelled':
        return {
          icon: 'stop-circle',
          color: subtextColor,
          text: 'Cancelada',
          description: 'Transferencia cancelada por el usuario',
        };
      default:
        return {
          icon: 'information-circle',
          color: tintColor,
          text: status,
          description: 'Estado de la transferencia',
        };
    }
  };

  const statusConfig = getStatusConfig(transfer.status);

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Format amount
  const formatAmount = (amount: string) => {
    const num = parseFloat(amount);
    return num.toLocaleString('es-ES', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 6,
    });
  };

  // Calculate progress for pending/processing transactions
  const getConfirmationProgress = () => {
    if (transfer.status !== 'pending' && transfer.status !== 'processing') {
      return null;
    }

    const current = transfer.confirmationCount || 0;
    const required = transfer.requiredConfirmations || 1;
    const percentage = Math.min((current / required) * 100, 100);

    return { current, required, percentage };
  };

  const progress = getConfirmationProgress();

  // Compact view
  if (compact) {
    return (
      <TouchableOpacity 
        style={[styles.compactContainer, onPress && styles.pressable]}
        onPress={onPress}
        disabled={!onPress}
        activeOpacity={onPress ? 0.7 : 1}
      >
        <View style={[styles.statusBadge, { backgroundColor: statusConfig.color + '20' }]}>
          <Ionicons name={statusConfig.icon as any} size={12} color={statusConfig.color} />
          <ThemedText style={[styles.statusBadgeText, { color: statusConfig.color }]}>
            {statusConfig.text}
          </ThemedText>
        </View>
        {progress && (
          <ThemedText style={[styles.progressText, { color: subtextColor }]}>
            {progress.current}/{progress.required}
          </ThemedText>
        )}
      </TouchableOpacity>
    );
  }

  // Full view
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      style={[styles.container, { borderColor }, onPress && styles.pressable]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.statusHeader}>
        <View style={styles.statusIconContainer}>
          <Ionicons name={statusConfig.icon as any} size={24} color={statusConfig.color} />
        </View>
        <View style={styles.statusInfo}>
          <ThemedText style={[styles.statusTitle, { color: statusConfig.color }]}>
            {statusConfig.text}
          </ThemedText>
          <ThemedText style={[styles.statusDescription, { color: subtextColor }]}>
            {statusConfig.description}
          </ThemedText>
        </View>
      </View>

      {/* Transfer Details */}
      {showDetails && (
        <View style={styles.detailsContainer}>
          <View style={styles.detailRow}>
            <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
              Cantidad
            </ThemedText>
            <ThemedText style={styles.detailValue}>
              {formatAmount(transfer.amount)} {transfer.currency.toUpperCase()}
            </ThemedText>
          </View>

          <View style={styles.detailRow}>
            <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
              Fecha
            </ThemedText>
            <ThemedText style={styles.detailValue}>
              {formatDate(transfer.bridgeCreatedAt)}
            </ThemedText>
          </View>

          <View style={styles.detailRow}>
            <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
              Red
            </ThemedText>
            <ThemedText style={styles.detailValue}>
              {transfer.paymentRail}
            </ThemedText>
          </View>

          {transfer.toAddress && (
            <View style={styles.detailRow}>
              <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                Destinatario
              </ThemedText>
              <ThemedText style={[styles.detailValue, styles.addressValue]}>
                {transfer.type === 'external_wallet'
                  ? `${transfer.toAddress.slice(0, 8)}...${transfer.toAddress.slice(-6)}`
                  : transfer.toAddress
                }
              </ThemedText>
            </View>
          )}
        </View>
      )}

      {/* Confirmation Progress */}
      {progress && (
        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <ThemedText style={[styles.progressLabel, { color: subtextColor }]}>
              Confirmaciones
            </ThemedText>
            <ThemedText style={[styles.progressValue, { color: textColor }]}>
              {progress.current} de {progress.required}
            </ThemedText>
          </View>
          <View style={[styles.progressBar, { backgroundColor: borderColor }]}>
            <View 
              style={[
                styles.progressBarFill,
                { 
                  backgroundColor: statusConfig.color,
                  width: `${progress.percentage}%`,
                }
              ]}
            />
          </View>
        </View>
      )}

      {/* Transaction ID */}
      {(transfer.blockchainTxId || transfer.bridgeTransferId) && showDetails && (
        <View style={styles.transactionIdContainer}>
          <ThemedText style={[styles.transactionIdLabel, { color: subtextColor }]}>
            {transfer.blockchainTxId ? 'ID de blockchain' : 'ID de transferencia'}
          </ThemedText>
          <ThemedText style={[styles.transactionId, { color: tintColor }]}>
            {transfer.blockchainTxId || transfer.bridgeTransferId}
          </ThemedText>
        </View>
      )}

      {/* Error Details */}
      {transfer.status === 'failed' && transfer.errorMessage && showDetails && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={16} color={errorColor} />
          <ThemedText style={[styles.errorText, { color: errorColor }]}>
            {transfer.errorMessage}
          </ThemedText>
        </View>
      )}
    </Container>
  );
};

const styles = StyleSheet.create({
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  progressText: {
    fontSize: 11,
    fontWeight: '500',
  },
  container: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginVertical: 4,
  },
  pressable: {
    // Add pressable styling if needed
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  statusIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  statusDescription: {
    fontSize: 14,
    lineHeight: 18,
  },
  detailsContainer: {
    gap: 8,
    marginBottom: 16,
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
  addressValue: {
    fontFamily: 'monospace',
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  progressValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  transactionIdContainer: {
    marginBottom: 16,
  },
  transactionIdLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  transactionId: {
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 16,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
});

export default TransferStatus;