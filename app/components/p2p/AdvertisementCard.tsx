import { useThemeColor } from '@/app/hooks/useThemeColor';
import { P2PAdvertisement, P2P_PAYMENT_METHOD_ICONS } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { formatAmountDisplay } from '@/app/utils/formatters';

interface AdvertisementCardProps {
  advertisement: P2PAdvertisement;
  onPress: () => void;
  userType?: 'buyer' | 'seller';
  style?: any;
}

export function AdvertisementCard({ 
  advertisement, 
  onPress, 
  userType,
  style 
}: AdvertisementCardProps) {
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const borderColor = useThemeColor({}, 'border');
  
  const formatPrice = (price: number) => {
    return `Bs ${formatAmountDisplay(price, 'BOB')}`;
  };

  const formatAmount = (amount: number) => {
    return formatAmountDisplay(amount, 'usdt');
  };

  const formatCompletionRate = (rate: number) => {
    return `${Math.round(rate)}%`;
  };

  const getTradeTypeColor = () => {
    return advertisement.type === 'buy' ? successColor : '#FF6347';
  };

  const getTradeTypeText = () => {
    return advertisement.type === 'buy' ? 'COMPRA' : 'VENDE';
  };

  const getResponseTimeText = (minutes: number) => {
    if (minutes < 60) {
      return `~${minutes}min`;
    } else {
      const hours = Math.floor(minutes / 60);
      return `~${hours}h`;
    }
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor: cardColor, borderColor }, style]}>
      <TouchableOpacity
        style={styles.touchable}
        onPress={onPress}
        activeOpacity={0.7}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.userSection}>
            <View style={styles.userInfo}>
              <View style={styles.userNameRow}>
                <ThemedText style={[styles.username, { color: textColor }]}>
                  {advertisement.userProfile.displayName}
                </ThemedText>
                {advertisement.userProfile.verificationStatus === 'verified' && (
                  <Ionicons name="checkmark-circle" size={16} color={successColor} style={styles.verifiedIcon} />
                )}
                {advertisement.userProfile.isOnline && (
                  <View style={[styles.onlineIndicator, { backgroundColor: successColor }]} />
                )}
              </View>
              <View style={styles.statsRow}>
                <ThemedText style={[styles.statText, { color: subtextColor }]}>
                  {advertisement.userProfile.tradingStats.totalTrades} trades • {' '}
                  {formatCompletionRate(advertisement.userProfile.tradingStats.completionRate)} completado
                </ThemedText>
              </View>
            </View>
          </View>
          
          <View style={[styles.tradeTypeBadge, { backgroundColor: getTradeTypeColor() }]}>
            <Text style={styles.tradeTypeText}>{getTradeTypeText()}</Text>
          </View>
        </View>

        {/* Price Section */}
        <View style={styles.priceSection}>
          <View style={styles.priceRow}>
            <ThemedText style={[styles.priceLabel, { color: subtextColor }]}>
              Precio por USDT
            </ThemedText>
            <ThemedText style={[styles.price, { color: textColor }]}>
              {formatPrice(advertisement.price)}
            </ThemedText>
          </View>
          
          {/* Limits */}
          <View style={styles.limitsRow}>
            <ThemedText style={[styles.limitLabel, { color: subtextColor }]}>
              Límites: 
            </ThemedText>
            <ThemedText style={[styles.limitAmount, { color: textColor }]}>
              {formatPrice(advertisement.minOrderAmount)} - {formatPrice(advertisement.maxOrderAmount)}
            </ThemedText>
          </View>
        </View>

        {/* Available Amount */}
        <View style={styles.availabilitySection}>
          <ThemedText style={[styles.availabilityLabel, { color: subtextColor }]}>
            Disponible
          </ThemedText>
          <ThemedText style={[styles.availabilityAmount, { color: tintColor }]}>
            {formatAmount(advertisement.availableAmount)} USDT
          </ThemedText>
        </View>

        {/* Payment Methods */}
        <View style={styles.paymentMethodsSection}>
          <ThemedText style={[styles.paymentMethodsLabel, { color: subtextColor }]}>
            Métodos de pago:
          </ThemedText>
          <View style={styles.paymentMethodsList}>
            {advertisement.paymentMethods.slice(0, 3).map((method, index) => (
              <View key={method.id} style={[styles.paymentMethodBadge, { backgroundColor: borderColor + '30' }]}>
                <Text style={styles.paymentMethodIcon}>
                  {P2P_PAYMENT_METHOD_ICONS[method.type] || '💳'}
                </Text>
                <ThemedText style={[styles.paymentMethodText, { color: textColor }]}>
                  {method.displayName}
                </ThemedText>
              </View>
            ))}
            {advertisement.paymentMethods.length > 3 && (
              <ThemedText style={[styles.moreMethodsText, { color: subtextColor }]}>
                +{advertisement.paymentMethods.length - 3} más
              </ThemedText>
            )}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.responseTimeSection}>
            <Ionicons name="time-outline" size={14} color={subtextColor} />
            <ThemedText style={[styles.responseTimeText, { color: subtextColor }]}>
              Responde en {getResponseTimeText(advertisement.userProfile.tradingStats.averageResponseTime)}
            </ThemedText>
          </View>
          
          <View style={styles.actionSection}>
            <ThemedText style={[styles.actionText, { color: tintColor }]}>
              {userType === 'buyer' ? 'Comprar' : 'Vender'} →
            </ThemedText>
          </View>
        </View>
      </TouchableOpacity>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginVertical: 6,
    marginHorizontal: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  touchable: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  userSection: {
    flex: 1,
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
    fontSize: 16,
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
    fontSize: 12,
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
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  priceLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  price: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  limitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  limitLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  limitAmount: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  availabilitySection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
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
    marginBottom: 12,
  },
  paymentMethodsLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  paymentMethodsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  paymentMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  paymentMethodIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  paymentMethodText: {
    fontSize: 12,
    fontWeight: '600',
  },
  moreMethodsText: {
    fontSize: 12,
    fontWeight: '500',
    alignSelf: 'center',
    marginLeft: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  responseTimeSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  responseTimeText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  actionSection: {
    alignItems: 'flex-end',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
});