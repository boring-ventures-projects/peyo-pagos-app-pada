import { useThemeColor } from '@/app/hooks/useThemeColor';
import { P2PPaymentMethod, P2P_PAYMENT_METHOD_ICONS } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';

interface PaymentMethodSelectorProps {
  availableMethods: P2PPaymentMethod[];
  selectedMethods: string[];
  onSelectionChange: (selectedMethodIds: string[]) => void;
  multiSelect?: boolean;
  placeholder?: string;
  style?: any;
}

export function PaymentMethodSelector({
  availableMethods,
  selectedMethods,
  onSelectionChange,
  multiSelect = false,
  placeholder = "Seleccionar método de pago",
  style
}: PaymentMethodSelectorProps) {
  const [isModalVisible, setIsModalVisible] = useState(false);
  
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');
  const successColor = useThemeColor({}, 'success');

  const getSelectedMethods = () => {
    return availableMethods.filter(method => selectedMethods.includes(method.id));
  };

  const handleMethodToggle = (methodId: string) => {
    if (multiSelect) {
      if (selectedMethods.includes(methodId)) {
        // Remove method
        onSelectionChange(selectedMethods.filter(id => id !== methodId));
      } else {
        // Add method
        onSelectionChange([...selectedMethods, methodId]);
      }
    } else {
      // Single selection
      onSelectionChange([methodId]);
      setIsModalVisible(false);
    }
  };

  const renderSelectedMethods = () => {
    const selected = getSelectedMethods();
    
    if (selected.length === 0) {
      return (
        <ThemedText style={[styles.placeholderText, { color: subtextColor }]}>
          {placeholder}
        </ThemedText>
      );
    }

    if (selected.length === 1) {
      const method = selected[0];
      return (
        <View style={styles.selectedMethodRow}>
          <Text style={styles.methodIcon}>
            {P2P_PAYMENT_METHOD_ICONS[method.type] || '💳'}
          </Text>
          <ThemedText style={[styles.selectedMethodText, { color: textColor }]}>
            {method.displayName}
          </ThemedText>
        </View>
      );
    }

    // Multiple methods selected
    return (
      <View style={styles.multipleMethodsContainer}>
        <View style={styles.selectedMethodsPreview}>
          {selected.slice(0, 2).map((method, index) => (
            <Text key={method.id} style={styles.methodIconSmall}>
              {P2P_PAYMENT_METHOD_ICONS[method.type] || '💳'}
            </Text>
          ))}
          {selected.length > 2 && (
            <View style={[styles.moreMethodsBadge, { backgroundColor: borderColor }]}>
              <ThemedText style={[styles.moreMethodsText, { color: textColor }]}>
                +{selected.length - 2}
              </ThemedText>
            </View>
          )}
        </View>
        <ThemedText style={[styles.multipleMethodsText, { color: textColor }]}>
          {selected.length} métodos seleccionados
        </ThemedText>
      </View>
    );
  };

  const renderMethodItem = ({ item }: { item: P2PPaymentMethod }) => {
    const isSelected = selectedMethods.includes(item.id);
    
    return (
      <TouchableOpacity
        style={[
          styles.methodItem,
          { 
            backgroundColor: isSelected ? tintColor + '15' : cardColor,
            borderColor: isSelected ? tintColor : borderColor 
          }
        ]}
        onPress={() => handleMethodToggle(item.id)}
      >
        <View style={styles.methodItemLeft}>
          <Text style={styles.methodItemIcon}>
            {P2P_PAYMENT_METHOD_ICONS[item.type] || '💳'}
          </Text>
          <View style={styles.methodItemInfo}>
            <ThemedText style={[styles.methodItemName, { color: textColor }]}>
              {item.displayName}
            </ThemedText>
            {item.description && (
              <ThemedText style={[styles.methodItemDescription, { color: subtextColor }]}>
                {item.description}
              </ThemedText>
            )}
            {item.processingTime && (
              <ThemedText style={[styles.methodItemProcessingTime, { color: subtextColor }]}>
                Tiempo de procesamiento: {item.processingTime}
              </ThemedText>
            )}
          </View>
        </View>
        
        <View style={styles.methodItemRight}>
          {multiSelect ? (
            <View style={[
              styles.checkbox,
              { 
                backgroundColor: isSelected ? tintColor : 'transparent',
                borderColor: isSelected ? tintColor : borderColor 
              }
            ]}>
              {isSelected && (
                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
              )}
            </View>
          ) : (
            <View style={[
              styles.radioButton,
              { 
                backgroundColor: isSelected ? tintColor : 'transparent',
                borderColor: isSelected ? tintColor : borderColor 
              }
            ]}>
              {isSelected && (
                <View style={[styles.radioButtonInner, { backgroundColor: '#FFFFFF' }]} />
              )}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={style}>
      <TouchableOpacity
        style={[
          styles.selectorButton,
          { 
            backgroundColor: cardColor,
            borderColor: selectedMethods.length > 0 ? tintColor : borderColor 
          }
        ]}
        onPress={() => setIsModalVisible(true)}
      >
        <View style={styles.selectorContent}>
          {renderSelectedMethods()}
        </View>
        <Ionicons name="chevron-down" size={20} color={subtextColor} />
      </TouchableOpacity>

      <Modal
        visible={isModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <SafeAreaView style={[styles.modalContainer, { backgroundColor }]}>
          {/* Modal Header */}
          <View style={[styles.modalHeader, { borderBottomColor: borderColor }]}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setIsModalVisible(false)}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
            <ThemedText style={[styles.modalTitle, { color: textColor }]}>
              {multiSelect ? 'Seleccionar métodos de pago' : 'Seleccionar método de pago'}
            </ThemedText>
            <View style={styles.modalHeaderSpacer} />
          </View>

          {/* Methods List */}
          <FlatList
            data={availableMethods}
            renderItem={renderMethodItem}
            keyExtractor={(item) => item.id}
            style={styles.methodsList}
            contentContainerStyle={styles.methodsListContent}
            showsVerticalScrollIndicator={false}
          />

          {/* Footer */}
          {multiSelect && (
            <View style={[styles.modalFooter, { borderTopColor: borderColor }]}>
              <TouchableOpacity
                style={[styles.clearButton, { borderColor }]}
                onPress={() => onSelectionChange([])}
              >
                <ThemedText style={[styles.clearButtonText, { color: textColor }]}>
                  Limpiar
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmButton, 
                  { 
                    backgroundColor: selectedMethods.length > 0 ? tintColor : borderColor 
                  }
                ]}
                onPress={() => setIsModalVisible(false)}
                disabled={selectedMethods.length === 0}
              >
                <ThemedText style={styles.confirmButtonText}>
                  Confirmar ({selectedMethods.length})
                </ThemedText>
              </TouchableOpacity>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  selectorContent: {
    flex: 1,
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: '500',
  },
  selectedMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  methodIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  selectedMethodText: {
    fontSize: 16,
    fontWeight: '600',
  },
  multipleMethodsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedMethodsPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  methodIconSmall: {
    fontSize: 16,
    marginRight: 4,
  },
  moreMethodsBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreMethodsText: {
    fontSize: 10,
    fontWeight: '600',
  },
  multipleMethodsText: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalCloseButton: {
    padding: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalHeaderSpacer: {
    width: 40,
  },
  methodsList: {
    flex: 1,
  },
  methodsListContent: {
    padding: 16,
  },
  methodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 12,
  },
  methodItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  methodItemIcon: {
    fontSize: 24,
    marginRight: 16,
  },
  methodItemInfo: {
    flex: 1,
  },
  methodItemName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  methodItemDescription: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  methodItemProcessingTime: {
    fontSize: 12,
    fontWeight: '500',
  },
  methodItemRight: {
    marginLeft: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioButtonInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
  },
  clearButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  clearButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});