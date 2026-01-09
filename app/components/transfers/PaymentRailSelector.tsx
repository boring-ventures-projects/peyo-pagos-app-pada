import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { BridgePaymentRail, SupportedPaymentRail } from '@/app/types/TransferTypes';
import { cryptoTransferService } from '@/app/services/cryptoTransferService';

interface PaymentRailSelectorProps {
  selectedRail: BridgePaymentRail;
  onSelect: (rail: BridgePaymentRail) => void;
  availableRails?: SupportedPaymentRail[];
  compact?: boolean;
  disabled?: boolean;
  showModal?: boolean;
  onModalToggle?: () => void;
}

export const PaymentRailSelector: React.FC<PaymentRailSelectorProps> = ({
  selectedRail,
  onSelect,
  availableRails,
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
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');

  // Get all supported payment rails or use provided list
  const rails = availableRails || cryptoTransferService.getSupportedPaymentRails();
  
  // Find selected rail info
  const selectedRailInfo = rails.find(r => r.rail === selectedRail);

  // Handle rail selection
  const handleSelect = (rail: BridgePaymentRail) => {
    onSelect(rail);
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

  // Get rail icon/emoji
  const getRailIcon = (railName: string) => {
    const icons: Record<string, string> = {
      'ethereum': '⟠',
      'polygon': '🟣',
      'arbitrum': '🔵',
      'optimism': '🔴',
      'base': '🔷',
      'avalanche_c_chain': '🏔️',
      'solana': '◎',
      'stellar': '⭐',
      'tron': '🔺',
      'bitcoin': '₿',
    };
    return icons[railName.toLowerCase()] || '⛓️';
  };

  // Get rail speed indicator
  const getSpeedIndicator = (confirmationTime: string) => {
    if (confirmationTime.includes('second') || confirmationTime.includes('30')) {
      return { color: successColor, text: 'Rápida' };
    } else if (confirmationTime.includes('1-3 minutes') || confirmationTime.includes('3-5 minutes')) {
      return { color: warningColor, text: 'Moderada' };
    } else {
      return { color: subtextColor, text: 'Lenta' };
    }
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
            {getRailIcon(selectedRail)}
          </ThemedText>
          <ThemedText style={styles.compactText}>
            {selectedRailInfo?.name || selectedRail}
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
          <View style={styles.railIcon}>
            <ThemedText style={styles.railEmoji}>
              {getRailIcon(selectedRail)}
            </ThemedText>
          </View>
          <View style={styles.railInfo}>
            <ThemedText style={styles.railName}>
              {selectedRailInfo?.name || selectedRail}
            </ThemedText>
            <View style={styles.railDetails}>
              <ThemedText style={[styles.railTime, { color: subtextColor }]}>
                {selectedRailInfo?.avgConfirmationTime || 'Tiempo desconocido'}
              </ThemedText>
              {selectedRailInfo && (
                <View style={[
                  styles.speedBadge,
                  { backgroundColor: getSpeedIndicator(selectedRailInfo.avgConfirmationTime).color + '20' }
                ]}>
                  <ThemedText style={[
                    styles.speedText,
                    { color: getSpeedIndicator(selectedRailInfo.avgConfirmationTime).color }
                  ]}>
                    {getSpeedIndicator(selectedRailInfo.avgConfirmationTime).text}
                  </ThemedText>
                </View>
              )}
            </View>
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

      {/* Rail Selection Modal */}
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
              <ThemedText style={styles.modalTitle}>Seleccionar red blockchain</ThemedText>
              <TouchableOpacity onPress={handleToggle} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={textColor} />
              </TouchableOpacity>
            </View>

            {/* Rail List */}
            <ScrollView
              style={styles.railList}
              showsVerticalScrollIndicator={false}
            >
              {rails.map((rail) => {
                const speedInfo = getSpeedIndicator(rail.avgConfirmationTime);
                return (
                  <TouchableOpacity
                    key={rail.rail}
                    style={[
                      styles.railItem,
                      { borderBottomColor: borderColor },
                      rail.rail === selectedRail && { backgroundColor: tintColor + '10' },
                    ]}
                    onPress={() => handleSelect(rail.rail)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.railItemContent}>
                      <View style={styles.railItemIcon}>
                        <ThemedText style={styles.railItemEmoji}>
                          {getRailIcon(rail.rail)}
                        </ThemedText>
                      </View>
                      <View style={styles.railItemInfo}>
                        <View style={styles.railItemHeader}>
                          <ThemedText style={styles.railItemName}>
                            {rail.name}
                          </ThemedText>
                          <View style={[styles.speedBadge, { backgroundColor: speedInfo.color + '20' }]}>
                            <ThemedText style={[styles.speedText, { color: speedInfo.color }]}>
                              {speedInfo.text}
                            </ThemedText>
                          </View>
                        </View>
                        <ThemedText style={[styles.railItemDescription, { color: subtextColor }]}>
                          {rail.description}
                        </ThemedText>
                        <View style={styles.railItemDetails}>
                          <View style={styles.railItemDetail}>
                            <Ionicons name="time-outline" size={12} color={subtextColor} />
                            <ThemedText style={[styles.railItemDetailText, { color: subtextColor }]}>
                              {rail.avgConfirmationTime}
                            </ThemedText>
                          </View>
                          <View style={styles.railItemDetail}>
                            <Ionicons name="checkmark-circle-outline" size={12} color={subtextColor} />
                            <ThemedText style={[styles.railItemDetailText, { color: subtextColor }]}>
                              {rail.confirmations} confirmaciones
                            </ThemedText>
                          </View>
                        </View>
                        <View style={styles.railItemCurrencies}>
                          <ThemedText style={[styles.railItemCurrenciesLabel, { color: subtextColor }]}>
                            Soporta: {rail.supportedCurrencies.map(c => c.toUpperCase()).join(', ')}
                          </ThemedText>
                        </View>
                      </View>
                    </View>
                    {rail.rail === selectedRail && (
                      <Ionicons name="checkmark-circle" size={20} color={tintColor} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Modal Footer */}
            <View style={[styles.modalFooter, { borderTopColor: borderColor }]}>
              <ThemedText style={[styles.modalFooterText, { color: subtextColor }]}>
                Selecciona la red blockchain para tu transferencia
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
    minWidth: 120,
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
  railIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  railEmoji: {
    fontSize: 20,
  },
  railInfo: {
    flex: 1,
  },
  railName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  railDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  railTime: {
    fontSize: 14,
    fontWeight: '500',
  },
  speedBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  speedText: {
    fontSize: 10,
    fontWeight: '700',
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
    minHeight: 400,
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
  railList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  railItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  railItemContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  railItemIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 4,
  },
  railItemEmoji: {
    fontSize: 24,
  },
  railItemInfo: {
    flex: 1,
  },
  railItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  railItemName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  railItemDescription: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 18,
  },
  railItemDetails: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 6,
  },
  railItemDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  railItemDetailText: {
    fontSize: 12,
    fontWeight: '500',
  },
  railItemCurrencies: {
    marginTop: 4,
  },
  railItemCurrenciesLabel: {
    fontSize: 12,
    lineHeight: 16,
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

export default PaymentRailSelector;