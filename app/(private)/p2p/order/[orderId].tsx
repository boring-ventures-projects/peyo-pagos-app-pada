import { OrderStatusCard } from '@/app/components/p2p/OrderStatusCard';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2POrder, P2P_PAYMENT_METHOD_ICONS } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function OrderManagement() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [order, setOrder] = useState<P2POrder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  
  const currentUserId = 'current-user-id'; // This would come from auth context

  const {
    fetchOrderById,
    updateOrderStatus,
    connectWebSocket,
    selectedOrder,
    releaseCrypto,
    error
  } = useP2PStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');

  const loadOrder = async () => {
    if (!orderId) return;
    
    setIsLoading(true);
    try {
      const orderData = await fetchOrderById(orderId);
      setOrder(orderData);
      // Also sync to store-selected order when fetched elsewhere
      
      // Connect to WebSocket for real-time updates
      await connectWebSocket(currentUserId);
    } catch (error) {
      console.error('Error loading order:', error);
      Alert.alert('Error', 'No se pudo cargar la orden');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOrderAction = async (action: 'accept' | 'reject' | 'mark_paid' | 'confirm_payment' | 'cancel' | 'dispute') => {
    if (!order || isUpdatingOrder) return;

    const actionMessages = {
      accept: '¿Confirmas que quieres aceptar esta orden?',
      reject: '¿Confirmas que quieres rechazar esta orden?',
      mark_paid: '¿Confirmas que has realizado el pago?',
      confirm_payment: '¿Confirmas que has recibido el pago?',
      cancel: '¿Confirmas que quieres cancelar esta orden?',
      dispute: '¿Quieres reportar un problema con esta orden?'
    };

    const newStatuses = {
      accept: 'accepted' as const,
      reject: 'cancelled' as const,
      mark_paid: 'payment_pending' as const,
      confirm_payment: 'payment_confirmed' as const,
      cancel: 'cancelled' as const,
      dispute: 'disputed' as const
    };

    Alert.alert(
      'Confirmar acción',
      actionMessages[action],
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          style: action === 'reject' || action === 'cancel' ? 'destructive' : 'default',
          onPress: async () => {
            setIsUpdatingOrder(true);
            try {
              const newStatus = newStatuses[action];
              await updateOrderStatus(order.id, newStatus);
              
              // Reload order data
              await loadOrder();
              
              Alert.alert('Éxito', 'El estado de la orden se ha actualizado');
            } catch (error: any) {
              console.error('Error updating order:', error);
              Alert.alert('Error', error.message || 'No se pudo actualizar la orden');
            } finally {
              setIsUpdatingOrder(false);
            }
          }
        }
      ]
    );
  };

  const getUserRole = (): 'buyer' | 'seller' => {
    return order && currentUserId === order.buyerId ? 'buyer' : 'seller';
  };

  const getAvailableActions = () => {
    if (!order) return [];
    
    const userRole = getUserRole();
    const actions = [];

    // Demo: always expose actions to move through states quickly
    actions.push({ key: 'accept', label: 'Aceptar orden', color: successColor, icon: 'checkmark' });
    actions.push({ key: 'reject', label: 'Rechazar', color: '#FF6347', icon: 'close' });
    actions.push({ key: 'mark_paid', label: 'Marcar como pagado', color: successColor, icon: 'card' });
    actions.push({ key: 'confirm_payment', label: 'Confirmar pago', color: successColor, icon: 'checkmark-circle' });
    actions.push({ key: 'cancel', label: 'Cancelar', color: '#FF6347', icon: 'close-circle' });
    actions.push({ key: 'dispute', label: 'Reportar problema', color: '#FFA500', icon: 'warning' });

    return actions;
  };

  const onMarkPaymentSent = async () => {
    if (!order || isMarkingPaid) return;
    setIsMarkingPaid(true);
    try {
      await updateOrderStatus(order.id, 'payment_pending');
      await loadOrder();
    } catch (e) {
      Alert.alert('Error', 'No se pudo marcar el pago');
    } finally {
      setIsMarkingPaid(false);
    }
  };

  const finalizeWithSuccess = async () => {
    if (!order) return;
    setIsUpdatingOrder(true);
    try {
      await releaseCrypto(order.id);
      await loadOrder();
      router.push(`/(private)/p2p/order/${order.id}/success`);
    } catch (e) {
      Alert.alert('Error', 'No se pudo finalizar la orden');
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  const finalizeWithError = async () => {
    if (!order) return;
    setIsUpdatingOrder(true);
    try {
      await updateOrderStatus(order.id, 'disputed');
      await loadOrder();
      Alert.alert(
        'Problema reportado',
        'Hubo un error al finalizar. ¿Deseas reportar el problema?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Reportar', onPress: () => router.push(`/(private)/p2p/order/${order.id}/report`) }
        ]
      );
    } catch (e) {
      Alert.alert('Error', 'No se pudo actualizar el estado');
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  useEffect(() => {
    loadOrder();
    
    return () => {
      // Cleanup WebSocket connection when leaving
    };
  }, [orderId]);

  // Keep local order in sync with store updates
  useEffect(() => {
    if (selectedOrder && selectedOrder.id === orderId) {
      setOrder(selectedOrder);
    }
  }, [selectedOrder, orderId]);

  const renderPaymentInfo = () => {
    if (!order) return null;

    return (
      <ThemedView style={[styles.paymentInfoCard, { backgroundColor: cardColor, borderColor }]}>
        <ThemedText style={[styles.cardTitle, { color: textColor }]}>
          Información de pago
        </ThemedText>
        
        <View style={styles.paymentMethodRow}>
          <View style={styles.paymentMethodLeft}>
            <Text style={styles.paymentMethodIcon}>
              {P2P_PAYMENT_METHOD_ICONS[order.paymentMethod.type] || '💳'}
            </Text>
            <View>
              <ThemedText style={[styles.paymentMethodName, { color: textColor }]}>
                {order.paymentMethod.displayName}
              </ThemedText>
              {order.paymentMethod.description && (
                <ThemedText style={[styles.paymentMethodDescription, { color: subtextColor }]}>
                  {order.paymentMethod.description}
                </ThemedText>
              )}
            </View>
          </View>
          
          {order.paymentMethod.processingTime && (
            <ThemedText style={[styles.paymentProcessingTime, { color: subtextColor }]}>
              {order.paymentMethod.processingTime}
            </ThemedText>
          )}
        </View>

        {(order.paymentMethod.bankName || order.paymentMethod.accountNumber) && (
          <View style={styles.accountDetailsSection}>
            <ThemedText style={[styles.accountDetailsTitle, { color: textColor }]}>
              Detalles de la cuenta
            </ThemedText>
            {order.paymentMethod.bankName && (
              <View style={styles.accountDetailRow}>
                <ThemedText style={[styles.accountDetailLabel, { color: subtextColor }]}>
                  Banco:
                </ThemedText>
                <ThemedText style={[styles.accountDetailValue, { color: textColor }]}>
                  {order.paymentMethod.bankName}
                </ThemedText>
              </View>
            )}
            {order.paymentMethod.accountNumber && (
              <View style={styles.accountDetailRow}>
                <ThemedText style={[styles.accountDetailLabel, { color: subtextColor }]}>
                  Cuenta:
                </ThemedText>
                <ThemedText style={[styles.accountDetailValue, { color: textColor }]}>
                  {order.paymentMethod.accountNumber}
                </ThemedText>
              </View>
            )}
            {order.paymentMethod.accountHolder && (
              <View style={styles.accountDetailRow}>
                <ThemedText style={[styles.accountDetailLabel, { color: subtextColor }]}>
                  Titular:
                </ThemedText>
                <ThemedText style={[styles.accountDetailValue, { color: textColor }]}>
                  {order.paymentMethod.accountHolder}
                </ThemedText>
              </View>
            )}
          </View>
        )}
      </ThemedView>
    );
  };

  const renderOrderActions = () => {
    const actions = getAvailableActions();
    
    if (actions.length === 0) return null;

    return (
      <View style={styles.actionsContainer}>
        {actions.map((action) => (
          <TouchableOpacity
            key={action.key}
            style={[
              styles.actionButton,
              { backgroundColor: action.color, opacity: isUpdatingOrder ? 0.7 : 1 }
            ]}
            onPress={() => handleOrderAction(action.key as any)}
            disabled={isUpdatingOrder}
          >
            {isUpdatingOrder ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name={action.icon as any} size={20} color="#FFFFFF" />
                <ThemedText style={styles.actionButtonText}>
                  {action.label}
                </ThemedText>
              </>
            )}
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: textColor }]}>
            Cargando orden...
          </ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="warning-outline" size={64} color="#FF6347" />
          <ThemedText style={[styles.errorTitle, { color: textColor }]}>
            Orden no encontrada
          </ThemedText>
          <ThemedText style={[styles.errorDescription, { color: subtextColor }]}>
            La orden que buscas no existe o ha sido eliminada
          </ThemedText>
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: tintColor }]}
            onPress={() => router.back()}
          >
            <ThemedText style={styles.backButtonText}>
              Volver
            </ThemedText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header is provided by router */}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Order Status */}
          <OrderStatusCard
            order={order}
            currentUserId={currentUserId}
            style={styles.statusCard}
          />

          {/* Payment Information */}
          {renderPaymentInfo()}

          {/* Order Actions */}
          {renderOrderActions()}

          {/* Go to Chat */}
          <TouchableOpacity
            style={[styles.chatNavButton, { backgroundColor: tintColor }]}
            onPress={() => router.push(`/(private)/p2p/order/${order.id}/chat`)}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#FFFFFF" />
            <ThemedText style={styles.chatNavText}>Abrir chat</ThemedText>
          </TouchableOpacity>

          {/* Step 1: Buyer marks payment sent */}
          {order.status !== 'payment_pending' && !['completed','cancelled','disputed','expired'].includes(order.status) && (
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: successColor, opacity: isMarkingPaid ? 0.7 : 1 }]}
              onPress={onMarkPaymentSent}
              disabled={isMarkingPaid}
            >
              <ThemedText style={styles.confirmBtnText}>He realizado el pago</ThemedText>
            </TouchableOpacity>
          )}

          {/* Step 2 (debug): Finalize order - always visible for demo unless terminal */}
          {!['completed','cancelled','disputed','expired'].includes(order.status) && (
            <>
              <TouchableOpacity style={[styles.finalizeBtn, { backgroundColor: successColor }]} onPress={finalizeWithSuccess}>
                <ThemedText style={styles.debugBtnText}>Finalizar (éxito)</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.finalizeBtn, { backgroundColor: '#FF6347' }]} onPress={finalizeWithError}>
                <ThemedText style={styles.debugBtnText}>Finalizar (error)</ThemedText>
              </TouchableOpacity>
            </>
          )}

          {/* Chat moved to dedicated screen */}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 24 },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorDescription: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  
  statusCard: {
    marginHorizontal: 16,
    marginVertical: 0,
  },
  paymentInfoCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  paymentMethodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  paymentMethodIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  paymentMethodName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  paymentMethodDescription: {
    fontSize: 14,
    fontWeight: '500',
  },
  paymentProcessingTime: {
    fontSize: 12,
    fontWeight: '500',
  },
  accountDetailsSection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  accountDetailsTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  accountDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  accountDetailLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  accountDetailValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginVertical: 8,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  chatCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
  },
  chatNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 8,
  },
  chatNavText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  confirmBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  finalizeBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  debugBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  messagesList: {
    flex: 1,
    marginBottom: 12,
  },
  messagesContent: {
    paddingVertical: 8,
  },
  messageContainer: {
    marginVertical: 4,
  },
  ownMessageContainer: {
    alignItems: 'flex-end',
  },
  otherMessageContainer: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  messageSender: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 18,
    marginBottom: 4,
  },
  messageTime: {
    fontSize: 10,
    fontWeight: '500',
  },
  messageInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  messageInput: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxHeight: 100,
    marginRight: 12,
    fontSize: 14,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});