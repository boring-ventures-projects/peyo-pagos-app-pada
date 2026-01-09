import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { BridgeVirtualAccountSourceCurrency } from '@/app/types/BridgeTypes';
import { getCurrencyConfig, formatCurrencyAmount } from '@/app/config/currencyConfig';
import { useVirtualAccountStore } from '@/app/store/virtualAccountStore';

interface MultiCurrencyAccountCardProps {
  currency: BridgeVirtualAccountSourceCurrency;
  onPress: (currency: BridgeVirtualAccountSourceCurrency) => void;
  onCreatePress?: (currency: BridgeVirtualAccountSourceCurrency) => void;
  style?: any;
}

export function MultiCurrencyAccountCard({
  currency,
  onPress,
  onCreatePress,
  style
}: MultiCurrencyAccountCardProps) {
  const { 
    getVirtualAccountsByCurrency, 
    canCreateAccountForCurrency,
    getAccountCountForCurrency 
  } = useVirtualAccountStore();
  
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  
  const config = getCurrencyConfig(currency);
  const accounts = getVirtualAccountsByCurrency(currency);
  const hasAccounts = accounts.length > 0;
  const canCreate = canCreateAccountForCurrency(currency);
  const accountCount = getAccountCountForCurrency(currency);

  // Calculate total balance for this currency
  const totalBalance = accounts.reduce((sum, account) => {
    return sum + parseFloat(account.availableBalance || '0');
  }, 0);

  const handlePress = () => {
    if (hasAccounts) {
      onPress(currency);
    } else if (canCreate && onCreatePress) {
      onCreatePress(currency);
    }
  };

  const getCardStyle = () => {
    if (hasAccounts) {
      // Active account - use currency-specific colors
      return {
        backgroundColor: getCurrencyCardColor(currency),
        borderColor: 'transparent',
      };
    } else if (canCreate) {
      // Can create - outline style
      return {
        backgroundColor: cardColor,
        borderColor: tintColor,
        borderWidth: 2,
      };
    } else {
      // Disabled - gray style
      return {
        backgroundColor: '#E1E8EA',
        borderColor: 'transparent',
      };
    }
  };

  const getTextColor = () => {
    return hasAccounts ? '#FFFFFF' : textColor;
  };

  const getSubtextColor = () => {
    return hasAccounts ? 'rgba(255,255,255,0.8)' : subtextColor;
  };

  const getCurrencyCardColor = (currency: BridgeVirtualAccountSourceCurrency) => {
    switch (currency) {
      case 'usd':
        return '#4A90E2'; // Blue
      case 'eur':
        return '#6B73FF'; // Purple
      case 'mxn':
        return '#FF6B6B'; // Red
      default:
        return '#4A90E2';
    }
  };

  return (
    <TouchableOpacity
      style={[styles.accountCard, getCardStyle(), style]}
      onPress={handlePress}
      activeOpacity={0.8}
      disabled={!hasAccounts && !canCreate}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.accountFlag}>{config.flag}</Text>
        {hasAccounts && accountCount > 1 && (
          <View style={[styles.countBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
            <Text style={[styles.countText, { color: '#FFFFFF' }]}>
              {accountCount}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.cardContent}>
        <ThemedText style={[styles.accountName, { color: getTextColor() }]}>
          {config.name}
        </ThemedText>
        
        {hasAccounts ? (
          <>
            <ThemedText style={[styles.accountBalance, { color: getTextColor() }]}>
              {formatCurrencyAmount(totalBalance, currency)}
            </ThemedText>
            <ThemedText style={[styles.accountSubtext, { color: getSubtextColor() }]}>
              {accountCount} cuenta{accountCount > 1 ? 's' : ''}
            </ThemedText>
          </>
        ) : canCreate ? (
          <>
            <View style={styles.createIconContainer}>
              <Ionicons name="add-circle-outline" size={24} color={tintColor} />
            </View>
            <ThemedText style={[styles.createText, { color: tintColor }]}>
              Crear cuenta
            </ThemedText>
          </>
        ) : (
          <>
            <ThemedText style={[styles.disabledText, { color: subtextColor }]}>
              No disponible
            </ThemedText>
            <ThemedText style={[styles.accountSubtext, { color: subtextColor }]}>
              Límite alcanzado
            </ThemedText>
          </>
        )}
      </View>

      {hasAccounts && (
        <View style={styles.activeIndicator}>
          <View style={[styles.activeDot, { backgroundColor: successColor }]} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  accountCard: {
    borderRadius: 18,
    padding: 20,
    minHeight: 140,
    justifyContent: 'space-between',
    position: 'relative',
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  accountFlag: {
    fontSize: 32,
  },
  countBadge: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 24,
    alignItems: 'center',
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accountName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
  },
  accountBalance: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
    textAlign: 'center',
  },
  accountSubtext: {
    fontSize: 12,
    textAlign: 'center',
  },
  createIconContainer: {
    marginBottom: 4,
  },
  createText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  disabledText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  activeIndicator: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});