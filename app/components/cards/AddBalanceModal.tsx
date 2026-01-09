import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmountDisplay } from '@/app/utils/formatters';

import { useBalanceQuery } from '../../hooks/queries';
import { useThemeColor } from '../../hooks/useThemeColor';
import { useCardStore } from '../../store/cardStore';
import { useWalletBalanceStore } from '../../store/walletBalanceStore';
import { Card } from '../../types/Card';

import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';

interface AddBalanceModalProps {
  visible: boolean;
  onClose: () => void;
  card: Card;
  onSuccess?: (newBalance: number) => void;
}

export const AddBalanceModal: React.FC<AddBalanceModalProps> = ({
  visible,
  onClose,
  card,
  onSuccess,
}) => {
  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    addBalanceToCard,
    isAddingBalance,
    addBalanceError,
    clearAddBalanceError,
    moonReserveBalance,
    getMoonReserveBalance,
  } = useCardStore();

  const { balanceData } = useWalletBalanceStore();
  
  // TanStack Query for automatic balance updates
  const balanceQuery = useBalanceQuery();

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const errorColor = useThemeColor({}, 'error');

  useEffect(() => {
    if (visible) {
      // Load Moon Reserve balance when modal opens
      getMoonReserveBalance();
      clearAddBalanceError();
    }
  }, [visible, getMoonReserveBalance, clearAddBalanceError]);

  useEffect(() => {
    if (addBalanceError) {
      Alert.alert('Error', addBalanceError);
      clearAddBalanceError();
    }
  }, [addBalanceError, clearAddBalanceError]);

  const handleSubmit = async () => {
    const numericAmount = parseFloat(amount);
    
    if (!amount || isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert('Monto inválido', 'Por favor ingresa un monto válido mayor a 0');
      return;
    }

         // Check user wallet balance
     const userWalletBalance = balanceQuery.data?.totalUSDCBalance || balanceData?.totalUSDCBalance || 0;
     if (numericAmount > userWalletBalance) {
       Alert.alert(
         'Balance insuficiente',
         `No tienes suficiente balance en tu billetera. Balance disponible: $${formatAmountDisplay(userWalletBalance)}`
       );
       return;
     }

    setIsSubmitting(true);

    try {
      const result = await addBalanceToCard(card.moon_card_id, numericAmount);
      
      if (result.success && result.card) {
        Alert.alert(
          'Balance agregado',
          `Se agregó $${formatAmountDisplay(numericAmount)} a tu tarjeta exitosamente. Nuevo balance: $${formatAmountDisplay(Number(result.card.balance))}`,
          [
            {
              text: 'OK',
              onPress: () => {
                onSuccess?.(Number(result.card!.balance));
                onClose();
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', result.error || 'Error agregando balance a la tarjeta');
      }
    } catch (error) {
      Alert.alert('Error', 'Error inesperado agregando balance a la tarjeta');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAmountChange = (value: string) => {
    // Convert comma to period first
    const textWithPeriod = value.replace(/,/g, '.');
    // Remove any non-numeric characters except decimal point
    const cleanValue = textWithPeriod.replace(/[^0-9.]/g, '');

    // Ensure only one decimal point
    const parts = cleanValue.split('.');
    if (parts.length > 2) return;

    // Limit decimal places to 2
    if (parts[1] && parts[1].length > 2) return;

    setAmount(cleanValue);
  };

  const getAvailableBalance = () => {
    const walletBalance = balanceQuery.data?.totalUSDCBalance || balanceData?.totalUSDCBalance || 0;
    return walletBalance;
  };

  const getBalanceSource = () => {
    const walletBalance = balanceQuery.data?.totalUSDCBalance || balanceData?.totalUSDCBalance || 0;
    
    if (walletBalance > 0) {
      return 'Billetera principal';
    }
    return 'Sin fondos disponibles';
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <SafeAreaView style={styles.safeArea}>
          {/* Header */}
          <View style={styles.header}>
            <ThemedButton
              title="Cancelar"
              type="text"
              onPress={onClose}
              style={styles.cancelButton}
            />
            <ThemedText style={[styles.title, { color: textColor }]}>
              Agregar Balance
            </ThemedText>
            <View style={styles.placeholder} />
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Card Info */}
            <View style={[styles.cardInfo, { backgroundColor: cardBackground }]}>
              <View style={styles.cardHeader}>
                <Ionicons name="card-outline" size={24} color={tintColor} />
                <ThemedText style={[styles.cardTitle, { color: textColor }]}>
                  {card.pan.slice(-4)}
                </ThemedText>
              </View>
              
              <View style={styles.balanceInfo}>
                <ThemedText style={[styles.balanceLabel, { color: subtextColor }]}>
                  Balance actual
                </ThemedText>
                <ThemedText style={[styles.balanceAmount, { color: textColor }]}>
                  ${formatAmountDisplay(card.balance)}
                </ThemedText>
              </View>
            </View>

            {/* Available Balance Info */}
            <View style={[styles.reserveInfo, { backgroundColor: cardBackground }]}>
              <View style={styles.reserveHeader}>
                <Ionicons name="wallet-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.reserveTitle, { color: textColor }]}>
                  Fondos disponibles
                </ThemedText>
              </View>
                             <ThemedText style={[styles.reserveAmount, { color: textColor }]}>
                 ${formatAmountDisplay(getAvailableBalance())} en {getBalanceSource()}
               </ThemedText>
            </View>

            {/* Amount Input */}
            <View style={styles.inputSection}>
              <ThemedText style={[styles.inputLabel, { color: textColor }]}>
                Monto a agregar
              </ThemedText>
              <View style={[styles.amountInputContainer, { backgroundColor: cardBackground }]}>
                <ThemedText style={[styles.currencyPrefix, { color: subtextColor }]}>
                  $
                </ThemedText>
                <TextInput
                  placeholder="0.00"
                  value={amount}
                  onChangeText={handleAmountChange}
                  keyboardType="decimal-pad"
                  autoFocus
                  style={[styles.amountInput, { color: textColor }]}
                  placeholderTextColor={subtextColor}
                />
              </View>
            </View>

            {/* Info Text */}
            <View style={styles.infoSection}>
              <View style={styles.infoRow}>
                <Ionicons name="information-circle-outline" size={16} color={subtextColor} />
                <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                  El balance se transferirá desde tu {getBalanceSource().toLowerCase()} a esta tarjeta
                </ThemedText>
              </View>
            </View>
          </ScrollView>

          {/* Submit Button */}
          <View style={styles.bottomSection}>
            <ThemedButton
              title="Agregar Balance"
              type="primary"
              onPress={handleSubmit}
              loading={isAddingBalance || isSubmitting}
              disabled={!amount || parseFloat(amount) <= 0}
              style={styles.submitButton}
            />
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  cancelButton: {
    minWidth: 80,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 80,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  cardInfo: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  balanceInfo: {
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  balanceAmount: {
    fontSize: 24,
    fontWeight: '700',
  },
  reserveInfo: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  reserveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  reserveTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  reserveAmount: {
    fontSize: 16,
    fontWeight: '600',
  },
  balanceBreakdown: {
    marginTop: 8,
    gap: 4,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  inputSection: {
    marginTop: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    paddingHorizontal: 16,
  },
  currencyPrefix: {
    fontSize: 24,
    fontWeight: '600',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
  infoSection: {
    marginTop: 24,
    paddingHorizontal: 4,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  bottomSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  submitButton: {
    width: '100%',
  },
}); 