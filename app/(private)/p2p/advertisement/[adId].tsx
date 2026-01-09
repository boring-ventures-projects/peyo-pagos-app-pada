import { AmountCalculator } from '@/app/components/p2p/AmountCalculator';
import { PaymentMethodSelector } from '@/app/components/p2p/PaymentMethodSelector';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2PAdvertisement, P2PCreateOrderForm, P2P_PAYMENT_METHOD_ICONS } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AdvertisementDetails() {
  const { adId } = useLocalSearchParams<{ adId: string }>();
  const [advertisement, setAdvertisement] = useState<P2PAdvertisement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [selectedPaymentMethods, setSelectedPaymentMethods] = useState<string[]>([]);
  const [bobAmount, setBobAmount] = useState(0);
  const [usdtAmount, setUsdtAmount] = useState(0);
  const [orderMessage, setOrderMessage] = useState('');

  const {
    loadAdvertisement,
    createOrder,
    error,
    selectedAdvertisement,
    setSelectedAdvertisement,
  } = useP2PStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');

  const loadAdvertisementData = async () => {
    if (!adId) return;
    
    setIsLoading(true);
    try {
      await loadAdvertisement(adId);
      // Local state will sync in the effect that watches selectedAdvertisement
    } catch (error) {
      console.error('Error loading advertisement:', error);
      Alert.alert('Error', 'No se pudo cargar el anuncio');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateOrder = async () => {
    if (!advertisement || !selectedPaymentMethods.length || !bobAmount || !usdtAmount) {
      Alert.alert('Error', 'Por favor completa todos los campos requeridos');
      return;
    }

    const selectedPaymentMethod = advertisement.paymentMethods.find(
      pm => pm.id === selectedPaymentMethods[0]
    );

    if (!selectedPaymentMethod) {
      Alert.alert('Error', 'Método de pago no válido');
      return;
    }

    Alert.alert(
      'Confirmar orden',
      `¿Confirmas ${advertisement.type === 'buy' ? 'la compra' : 'la venta'} de ${usdtAmount.toFixed(6)} USDT por Bs. ${bobAmount.toFixed(2)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            setIsCreatingOrder(true);
            try {
              const orderData: P2PCreateOrderForm = {
                advertisementId: advertisement.id,
                cryptoAmount: usdtAmount,
                fiatAmount: bobAmount,
                paymentMethodId: selectedPaymentMethod.id,
                terms: true, // User accepts terms by creating order
              };

              const order = await createOrder(orderData);
              
              if (order) {
                Alert.alert(
                  'Orden creada',
                  'Tu orden ha sido creada exitosamente',
                  [
                    {
                      text: 'Ver orden',
                      onPress: () => {
                        router.replace(`/(private)/p2p/order/${order.id}`);
                      }
                    }
                  ]
                );
              }
            } catch (error: any) {
              console.error('Error creating order:', error);
              Alert.alert('Error', error.message || 'No se pudo crear la orden');
            } finally {
              setIsCreatingOrder(false);
            }
          }
        }
      ]
    );
  };

  const handleAmountChange = (bob: number, usdt: number) => {
    setBobAmount(bob);
    setUsdtAmount(usdt);
  };

  const canCreateOrder = () => {
    return selectedPaymentMethods.length > 0 && bobAmount > 0 && usdtAmount > 0;
  };

  useEffect(() => {
    loadAdvertisementData();
  }, [adId]);
  
  useEffect(() => {
    // Keep local state in sync if store updates selectedAdvertisement
    if (selectedAdvertisement?.id === adId) {
      setAdvertisement(selectedAdvertisement);
      if (selectedAdvertisement.paymentMethods.length > 0) {
        setSelectedPaymentMethods([selectedAdvertisement.paymentMethods[0].id]);
      }
    }
  }, [selectedAdvertisement, adId]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: 'BOB',
      minimumFractionDigits: 3,
    }).format(price);
  };

  const formatCompletionRate = (rate: number) => {
    return `${Math.round(rate)}%`;
  };

  const getResponseTimeText = (minutes: number) => {
    if (minutes < 60) {
      return `~${minutes}min`;
    } else {
      const hours = Math.floor(minutes / 60);
      return `~${hours}h`;
    }
  };

  const getTradeTypeColor = () => {
    return advertisement?.type === 'buy' ? successColor : '#FF6347';
  };

  const getTradeTypeText = () => {
    return advertisement?.type === 'buy' ? 'COMPRA' : 'VENDE';
  };

  const getUserActionText = () => {
    return advertisement?.type === 'buy' ? 'Vender USDT' : 'Comprar USDT';
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: textColor }]}>
            Cargando anuncio...
          </ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  if (!advertisement) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="warning-outline" size={64} color="#FF6347" />
          <ThemedText style={[styles.errorTitle, { color: textColor }]}>
            Anuncio no encontrado
          </ThemedText>
          <ThemedText style={[styles.errorDescription, { color: subtextColor }]}>
            El anuncio que buscas no existe o ha sido eliminado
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
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadAdvertisementData}
            tintColor={tintColor}
            colors={[tintColor]}
          />
        }
      >
        {/* Header is provided by router */}

        {/* Advertisement Info */}
        <ThemedView style={[styles.adInfoCard, { backgroundColor: cardColor, borderColor }]}>
          {/* User Info */}
          <View style={styles.userSection}>
            <View style={styles.userHeader}>
              <View style={styles.userInfo}>
                <View style={styles.userNameRow}>
                  <ThemedText style={[styles.username, { color: textColor }]}>
                    {advertisement.userProfile.displayName}
                  </ThemedText>
                  {advertisement.userProfile.verificationStatus === 'verified' && (
                    <Ionicons name="checkmark-circle" size={18} color={successColor} style={styles.verifiedIcon} />
                  )}
                  {advertisement.userProfile.isOnline && (
                    <View style={[styles.onlineIndicator, { backgroundColor: successColor }]} />
                  )}
                </View>
                <View style={styles.statsRow}>
                  <ThemedText style={[styles.statText, { color: subtextColor }]}>
                    {advertisement.userProfile.tradingStats.totalTrades} trades • {' '}
                    {formatCompletionRate(advertisement.userProfile.tradingStats.completionRate)} completado • {' '}
                    Responde en {getResponseTimeText(advertisement.userProfile.tradingStats.averageResponseTime)}
                  </ThemedText>
                </View>
              </View>
              <View style={[styles.tradeTypeBadge, { backgroundColor: getTradeTypeColor() }]}>
                <Text style={styles.tradeTypeText}>{getTradeTypeText()}</Text>
              </View>
            </View>
          </View>

          {/* Price and Limits */}
          <View style={styles.priceSection}>
            <View style={styles.priceRow}>
              <ThemedText style={[styles.priceLabel, { color: subtextColor }]}>
                Precio por USDT
              </ThemedText>
              <ThemedText style={[styles.price, { color: textColor }]}>
                {formatPrice(advertisement.price)}
              </ThemedText>
            </View>
            
            <View style={styles.limitsRow}>
              <ThemedText style={[styles.limitLabel, { color: subtextColor }]}>
                Límites: {formatPrice(advertisement.minOrderAmount)} - {formatPrice(advertisement.maxOrderAmount)}
              </ThemedText>
            </View>

            <View style={styles.availabilityRow}>
              <ThemedText style={[styles.availabilityLabel, { color: subtextColor }]}>
                Disponible:
              </ThemedText>
              <ThemedText style={[styles.availabilityAmount, { color: tintColor }]}>
                {advertisement.availableAmount.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 6 })} USDT
              </ThemedText>
            </View>
          </View>

          {/* Payment Methods */}
          <View style={styles.paymentMethodsSection}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Métodos de pago aceptados
            </ThemedText>
            <View style={styles.paymentMethodsList}>
              {advertisement.paymentMethods.map((method) => (
                <View key={method.id} style={[styles.paymentMethodItem, { backgroundColor: borderColor + '20' }]}>
                  <Text style={styles.paymentMethodIcon}>
                    {P2P_PAYMENT_METHOD_ICONS[method.type] || '💳'}
                  </Text>
                  <View style={styles.paymentMethodInfo}>
                    <ThemedText style={[styles.paymentMethodName, { color: textColor }]}>
                      {method.displayName}
                    </ThemedText>
                    {method.description && (
                      <ThemedText style={[styles.paymentMethodDescription, { color: subtextColor }]}>
                        {method.description}
                      </ThemedText>
                    )}
                    {method.processingTime && (
                      <ThemedText style={[styles.paymentMethodTime, { color: subtextColor }]}>
                        Procesamiento: {method.processingTime}
                      </ThemedText>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Advertisement Terms */}
          {advertisement.terms && (
            <View style={styles.termsSection}>
              <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                Términos y condiciones
              </ThemedText>
              <ThemedText style={[styles.termsText, { color: subtextColor }]}>
                {advertisement.terms}
              </ThemedText>
            </View>
          )}
        </ThemedView>

        {/* Order Form */}
        <ThemedView style={[styles.orderFormCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.orderFormTitle, { color: textColor }]}>
            {getUserActionText()}
          </ThemedText>

          {/* Amount Calculator */}
          <AmountCalculator
            price={advertisement.price}
            minAmount={advertisement.minOrderAmount}
            maxAmount={advertisement.maxOrderAmount}
            availableAmount={advertisement.availableAmount}
            onAmountChange={handleAmountChange}
            style={styles.calculator}
          />

          {/* Payment Method Selection */}
          <View style={styles.paymentMethodSelection}>
            <ThemedText style={[styles.selectionLabel, { color: textColor }]}>
              Método de pago
            </ThemedText>
            <PaymentMethodSelector
              availableMethods={advertisement.paymentMethods}
              selectedMethods={selectedPaymentMethods}
              onSelectionChange={setSelectedPaymentMethods}
              multiSelect={false}
              placeholder="Seleccionar método de pago"
              style={styles.paymentSelector}
            />
          </View>

          {/* Order Message */}
          <View style={styles.messageSection}>
            <ThemedText style={[styles.selectionLabel, { color: textColor }]}>
              Mensaje (opcional)
            </ThemedText>
            <TextInput
              style={[styles.messageInput, { backgroundColor, borderColor, color: textColor }]}
              placeholder="Mensaje para el vendedor..."
              placeholderTextColor={subtextColor}
              value={orderMessage}
              onChangeText={setOrderMessage}
              multiline
              maxLength={500}
              numberOfLines={3}
            />
            <ThemedText style={[styles.messageCounter, { color: subtextColor }]}>
              {orderMessage.length}/500
            </ThemedText>
          </View>

          {/* Create Order Button */}
          <TouchableOpacity
            style={[
              styles.createOrderButton,
              {
                backgroundColor: canCreateOrder() ? tintColor : borderColor,
                opacity: isCreatingOrder ? 0.7 : 1,
              }
            ]}
            onPress={handleCreateOrder}
            disabled={!canCreateOrder() || isCreatingOrder}
          >
            {isCreatingOrder ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <ThemedText style={styles.createOrderButtonText}>
                {getUserActionText()}
              </ThemedText>
            )}
          </TouchableOpacity>

          {/* Order Summary */}
          {canCreateOrder() && (
            <View style={[styles.orderSummary, { backgroundColor: borderColor + '10' }]}>
              <ThemedText style={[styles.summaryTitle, { color: textColor }]}>
                Resumen de la orden
              </ThemedText>
              <View style={styles.summaryRow}>
                <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
                  Cantidad USDT:
                </ThemedText>
                <ThemedText style={[styles.summaryValue, { color: textColor }]}>
                  {usdtAmount.toFixed(6)} USDT
                </ThemedText>
              </View>
              <View style={styles.summaryRow}>
                <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
                  Total BOB:
                </ThemedText>
                <ThemedText style={[styles.summaryValueTotal, { color: textColor }]}>
                  {formatPrice(bobAmount)}
                </ThemedText>
              </View>
            </View>
          )}
        </ThemedView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  
  adInfoCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
  },
  userSection: {
    marginBottom: 16,
  },
  userHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  username: {
    fontSize: 18,
    fontWeight: '600',
  },
  verifiedIcon: {
    marginLeft: 6,
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tradeTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tradeTypeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  priceSection: {
    marginBottom: 16,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  priceLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  price: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  limitsRow: {
    marginBottom: 8,
  },
  limitLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  availabilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  availabilityLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  availabilityAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  paymentMethodsSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  paymentMethodsList: {
    gap: 12,
  },
  paymentMethodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  paymentMethodIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  paymentMethodInfo: {
    flex: 1,
  },
  paymentMethodName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  paymentMethodDescription: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  paymentMethodTime: {
    fontSize: 12,
    fontWeight: '500',
  },
  termsSection: {
    marginBottom: 0,
  },
  termsText: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  orderFormCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    padding: 16,
  },
  orderFormTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
  },
  calculator: {
    marginBottom: 20,
  },
  paymentMethodSelection: {
    marginBottom: 20,
  },
  selectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  paymentSelector: {
    marginTop: 0,
  },
  messageSection: {
    marginBottom: 24,
  },
  messageInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  messageCounter: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'right',
    marginTop: 4,
  },
  createOrderButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  createOrderButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  orderSummary: {
    padding: 16,
    borderRadius: 12,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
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
});