import { useThemeColor } from '@/app/hooks/useThemeColor';
import { P2POrder, P2POrderStatus, P2P_ORDER_STATUS_COLORS } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';

interface OrderStatusCardProps {
  order: P2POrder;
  currentUserId: string;
  style?: any;
}

export function OrderStatusCard({ order, currentUserId, style }: OrderStatusCardProps) {
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');
  const warningColor = '#FFA500';

  const getStatusInfo = (status: P2POrderStatus) => {
    const statusConfig = {
      pending: {
        label: 'Esperando respuesta',
        description: 'El vendedor debe aceptar tu orden',
        icon: 'time-outline' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: false,
        progressValue: 10
      },
      accepted: {
        label: 'Orden aceptada',
        description: 'Realiza el pago según las instrucciones',
        icon: 'checkmark-circle-outline' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: true,
        progressValue: 25
      },
      payment_pending: {
        label: 'Pago enviado',
        description: 'Esperando confirmación del vendedor',
        icon: 'card-outline' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: true,
        progressValue: 60
      },
      payment_confirmed: {
        label: 'Pago confirmado',
        description: 'Liberando criptomonedas...',
        icon: 'rocket-outline' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: true,
        progressValue: 85
      },
      completed: {
        label: 'Completada',
        description: 'Transacción exitosa',
        icon: 'checkmark-circle' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: true,
        progressValue: 100
      },
      cancelled: {
        label: 'Cancelada',
        description: 'La orden fue cancelada',
        icon: 'close-circle-outline' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: false,
        progressValue: 0
      },
      disputed: {
        label: 'En disputa',
        description: 'Resolviendo disputa con soporte',
        icon: 'warning-outline' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: false,
        progressValue: 50
      },
      expired: {
        label: 'Expirada',
        description: 'El tiempo límite ha vencido',
        icon: 'time' as const,
        color: P2P_ORDER_STATUS_COLORS[status],
        showProgress: false,
        progressValue: 0
      }
    };

    return statusConfig[status] || statusConfig.pending;
  };

  const formatTimeRemaining = (expiresAt: string): string => {
    const now = new Date().getTime();
    const expires = new Date(expiresAt).getTime();
    const diff = expires - now;

    if (diff <= 0) {
      return 'Expirado';
    }

    const minutes = Math.floor(diff / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    if (minutes > 60) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours}h ${mins}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const getUserRole = (): 'buyer' | 'seller' => {
    return currentUserId === order.buyerId ? 'buyer' : 'seller';
  };

  const getActionableStatus = (): string | null => {
    const userRole = getUserRole();
    
    switch (order.status) {
      case 'pending':
        return userRole === 'seller' ? 'Acepta o rechaza la orden' : null;
      case 'accepted':
        return userRole === 'buyer' ? 'Realiza el pago' : 'Esperando pago del comprador';
      case 'payment_pending':
        return userRole === 'seller' ? 'Confirma el pago recibido' : 'Esperando confirmación';
      case 'payment_confirmed':
        return userRole === 'seller' ? 'Liberando USDT...' : 'Esperando liberación de USDT';
      default:
        return null;
    }
  };

  useEffect(() => {
    if (order.status === 'accepted' || order.status === 'payment_pending') {
      const interval = setInterval(() => {
        setTimeRemaining(formatTimeRemaining(order.expiresAt));
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [order.expiresAt, order.status]);

  const statusInfo = getStatusInfo(order.status);
  const actionableStatus = getActionableStatus();
  const userRole = getUserRole();
  const isExpired = new Date() > new Date(order.expiresAt);
  const shouldShowTimer = (order.status === 'accepted' || order.status === 'payment_pending') && !isExpired;

  return (
    <ThemedView style={[styles.container, { backgroundColor: cardColor, borderColor }, style]}>
      {/* Status Header */}
      <View style={styles.statusHeader}>
        <View style={styles.statusInfo}>
          <View style={[styles.statusIcon, { backgroundColor: statusInfo.color + '20' }]}>
            <Ionicons 
              name={statusInfo.icon} 
              size={24} 
              color={statusInfo.color} 
            />
          </View>
          <View style={styles.statusTextContainer}>
            <ThemedText style={[styles.statusLabel, { color: statusInfo.color }]}>
              {statusInfo.label}
            </ThemedText>
            <ThemedText style={[styles.statusDescription, { color: subtextColor }]}>
              {statusInfo.description}
            </ThemedText>
          </View>
        </View>

        {/* Order ID */}
        <View style={styles.orderIdContainer}>
          <ThemedText style={[styles.orderIdLabel, { color: subtextColor }]}>
            ID:
          </ThemedText>
          <ThemedText style={[styles.orderIdValue, { color: textColor }]}>
            #{order.id.slice(-8)}
          </ThemedText>
        </View>
      </View>

      {/* Progress Bar */}
      {statusInfo.showProgress && (
        <View style={styles.progressContainer}>
          <View style={[styles.progressBackground, { backgroundColor: borderColor + '40' }]}>
            <View 
              style={[
                styles.progressFill, 
                { 
                  backgroundColor: statusInfo.color,
                  width: `${statusInfo.progressValue}%`
                }
              ]} 
            />
          </View>
          <ThemedText style={[styles.progressText, { color: subtextColor }]}>
            {statusInfo.progressValue}% completado
          </ThemedText>
        </View>
      )}

      {/* Timer */}
      {shouldShowTimer && (
        <View style={[
          styles.timerContainer, 
          { 
            backgroundColor: isExpired ? '#FF6347' + '20' : warningColor + '20',
            borderColor: isExpired ? '#FF6347' : warningColor 
          }
        ]}>
          <Ionicons 
            name="timer-outline" 
            size={16} 
            color={isExpired ? '#FF6347' : warningColor} 
          />
          <ThemedText style={[
            styles.timerText, 
            { color: isExpired ? '#FF6347' : warningColor }
          ]}>
            {isExpired ? 'Tiempo agotado' : `Tiempo restante: ${timeRemaining}`}
          </ThemedText>
        </View>
      )}

      {/* Actionable Status */}
      {actionableStatus && (
        <View style={[styles.actionContainer, { backgroundColor: successColor + '10' }]}>
          <Ionicons name="information-circle-outline" size={16} color={successColor} />
          <ThemedText style={[styles.actionText, { color: successColor }]}>
            {actionableStatus}
          </ThemedText>
        </View>
      )}

      {/* Order Summary */}
      <View style={styles.orderSummary}>
        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Tipo:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: textColor }]}>
            {order.type === 'buy' ? 'Compra' : 'Venta'} USDT
          </ThemedText>
        </View>
        
        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Cantidad:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: textColor }]}>
            {order.cryptoAmount.toFixed(6)} USDT
          </ThemedText>
        </View>
        
        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Total:
          </ThemedText>
          <ThemedText style={[styles.summaryValueTotal, { color: textColor }]}>
            Bs. {order.fiatAmount.toLocaleString('es-BO', { minimumFractionDigits: 3 })}
          </ThemedText>
        </View>
        
        <View style={styles.summaryRow}>
          <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
            Contraparte:
          </ThemedText>
          <ThemedText style={[styles.summaryValue, { color: textColor }]}>
            {userRole === 'buyer' ? order.sellerProfile.displayName : order.buyerProfile.displayName}
          </ThemedText>
        </View>
      </View>

      {/* Payment Method */}
      <View style={styles.paymentMethodContainer}>
        <ThemedText style={[styles.paymentMethodLabel, { color: subtextColor }]}>
          Método de pago:
        </ThemedText>
        <View style={styles.paymentMethodInfo}>
          <ThemedText style={[styles.paymentMethodName, { color: textColor }]}>
            {order.paymentMethod.displayName}
          </ThemedText>
          {order.paymentMethod.processingTime && (
            <ThemedText style={[styles.paymentMethodTime, { color: subtextColor }]}>
              Procesamiento: {order.paymentMethod.processingTime}
            </ThemedText>
          )}
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    marginVertical: 8,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  statusInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  statusTextContainer: {
    flex: 1,
  },
  statusLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  statusDescription: {
    fontSize: 14,
    fontWeight: '500',
  },
  orderIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderIdLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginRight: 4,
  },
  orderIdValue: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressBackground: {
    height: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
  },
  timerText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  actionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  orderSummary: {
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  summaryValueTotal: {
    fontSize: 16,
    fontWeight: '700',
  },
  paymentMethodContainer: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  paymentMethodLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  paymentMethodInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentMethodName: {
    fontSize: 14,
    fontWeight: '600',
  },
  paymentMethodTime: {
    fontSize: 12,
    fontWeight: '500',
  },
});