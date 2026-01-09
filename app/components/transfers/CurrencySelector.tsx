import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { BridgeTransferCurrency, SupportedTransferCurrency } from '@/app/types/TransferTypes';
import { cryptoTransferService } from '@/app/services/cryptoTransferService';

interface CurrencySelectorProps {
  selectedCurrency: BridgeTransferCurrency;
  onSelect: (currency: BridgeTransferCurrency) => void;
  availableCurrencies?: SupportedTransferCurrency[];
  compact?: boolean;
  disabled?: boolean;
  showModal?: boolean;
  onModalToggle?: () => void;
}

export const CurrencySelector: React.FC<CurrencySelectorProps> = ({
  selectedCurrency,
  onSelect,
  availableCurrencies,
  compact = false,
  disabled = false,
  showModal = false,
  onModalToggle,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);

  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const backgroundColor = useThemeColor({}, 'background');

  // Get all supported currencies or use provided list
  const currencies = availableCurrencies || cryptoTransferService.getSupportedTransferCurrencies();
  
  // Find selected currency info
  const selectedCurrencyInfo = currencies.find(c => c.code === selectedCurrency);

  // Handle currency selection
  const handleSelect = (currency: BridgeTransferCurrency) => {
    onSelect(currency);
    if (onModalToggle) {
      onModalToggle();
    } else {
      setIsModalVisible(false);
    }
  };

  // Handle toggle
  const handleToggle = () => {
    if (disabled) return;
    
    if (onModalToggle) {
      onModalToggle();
    } else {
      setIsModalVisible(!isModalVisible);
    }
  };

  // Get currency icon/emoji
  const getCurrencyIcon = (currencyCode: string) => {
    const icons: Record<string, string> = {
      'usdc': '🪙',
      'usdt': '💰',
      'dai': '🏛️',
      'usdb': '🌉',
      'pyusd': '💙',
      'eurc': '🇪🇺',
      'btc': '₿',
      'eth': '⟠',
      'sol': '◎',
    };
    return icons[currencyCode.toLowerCase()] || '💱';
  };

  // Compact inline selector
  if (compact) {
    return (
      <TouchableOpacity
        style={[
          styles.compactSelector,
          { backgroundColor: cardColor, borderColor },
          disabled && styles.disabled,
        ]}
        onPress={handleToggle}
        disabled={disabled}
        activeOpacity={0.7}
      >
        <View style={styles.compactContent}>
          <ThemedText style={styles.compactIcon}>
            {getCurrencyIcon(selectedCurrency)}
          </ThemedText>
          <ThemedText style={styles.compactText}>
            {selectedCurrencyInfo?.symbol || selectedCurrency.toUpperCase()}
          </ThemedText>
        </View>
        {!disabled && (
          <Ionicons name="chevron-down" size={16} color={subtextColor} />
        )}
      </TouchableOpacity>
    );
  }

  const modalVisible = onModalToggle ? showModal : isModalVisible;

  return (
    <>
      {/* Selector Button */}
      <TouchableOpacity
        style={[
          styles.selectorButton,
          { backgroundColor: cardColor, borderColor },
          disabled && styles.disabled,
        ]}
        onPress={handleToggle}
        disabled={disabled}
        activeOpacity={0.7}
      >
        <View style={styles.selectorContent}>
          <View style={styles.currencyIcon}>
            <ThemedText style={styles.currencyEmoji}>
              {getCurrencyIcon(selectedCurrency)}
            </ThemedText>
          </View>
          <View style={styles.currencyInfo}>
            <ThemedText style={styles.currencyName}>
              {selectedCurrencyInfo?.name || selectedCurrency.toUpperCase()}
            </ThemedText>
            <ThemedText style={[styles.currencySymbol, { color: subtextColor }]}>
              {selectedCurrencyInfo?.symbol || selectedCurrency.toUpperCase()}
            </ThemedText>
          </View>
        </View>
        {!disabled && (
          <Ionicons 
            name={modalVisible ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color={subtextColor} 
          />
        )}
      </TouchableOpacity>

      {/* Currency Selection Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={handleToggle}
      >
        <View style={styles.modalOverlay}>
          <ThemedView style={[styles.modalContainer, { backgroundColor: cardColor }]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Seleccionar moneda</ThemedText>
              <TouchableOpacity onPress={handleToggle} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={textColor} />
              </TouchableOpacity>
            </View>

            {/* Currency List */}
            <ScrollView
              style={styles.currencyList}
              showsVerticalScrollIndicator={false}
            >
              {currencies.map((currency) => (
                <TouchableOpacity
                  key={currency.code}
                  style={[
                    styles.currencyItem,
                    { borderBottomColor: borderColor },
                    currency.code === selectedCurrency && { backgroundColor: tintColor + '10' },
                  ]}
                  onPress={() => handleSelect(currency.code)}
                  activeOpacity={0.7}
                >
                  <View style={styles.currencyItemContent}>
                    <View style={styles.currencyItemIcon}>
                      <ThemedText style={styles.currencyItemEmoji}>
                        {getCurrencyIcon(currency.code)}
                      </ThemedText>
                    </View>
                    <View style={styles.currencyItemInfo}>
                      <ThemedText style={styles.currencyItemName}>
                        {currency.name}
                      </ThemedText>
                      <ThemedText style={[styles.currencyItemSymbol, { color: subtextColor }]}>
                        {currency.symbol} • {currency.description}
                      </ThemedText>
                      <View style={styles.currencyItemDetails}>
                        <ThemedText style={[styles.currencyItemDetail, { color: subtextColor }]}>
                          Min: {currency.minTransferAmount}
                        </ThemedText>
                        {currency.maxTransferAmount && (
                          <ThemedText style={[styles.currencyItemDetail, { color: subtextColor }]}>
                            Max: {currency.maxTransferAmount}
                          </ThemedText>
                        )}
                      </View>
                    </View>
                  </View>
                  {currency.code === selectedCurrency && (
                    <Ionicons name="checkmark-circle" size={20} color={tintColor} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Modal Footer */}
            <View style={[styles.modalFooter, { borderTopColor: borderColor }]}>
              <ThemedText style={[styles.modalFooterText, { color: subtextColor }]}>
                Selecciona la moneda que deseas transferir
              </ThemedText>
            </View>
          </ThemedView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  compactSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 100,
  },
  compactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactIcon: {
    fontSize: 16,
  },
  compactText: {
    fontSize: 14,
    fontWeight: '600',
  },
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  disabled: {
    opacity: 0.5,
  },
  selectorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  currencyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  currencyEmoji: {
    fontSize: 20,
  },
  currencyInfo: {
    flex: 1,
  },
  currencyName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  currencySymbol: {
    fontSize: 14,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    minHeight: 300,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  closeButton: {
    padding: 4,
  },
  currencyList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  currencyItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  currencyItemIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  currencyItemEmoji: {
    fontSize: 24,
  },
  currencyItemInfo: {
    flex: 1,
  },
  currencyItemName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  currencyItemSymbol: {
    fontSize: 14,
    marginBottom: 4,
  },
  currencyItemDetails: {
    flexDirection: 'row',
    gap: 12,
  },
  currencyItemDetail: {
    fontSize: 12,
    fontWeight: '500',
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  modalFooterText: {
    fontSize: 14,
    textAlign: 'center',
  },
});

export default CurrencySelector;