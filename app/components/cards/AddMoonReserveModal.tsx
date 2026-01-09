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
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemeColor } from '../../hooks/useThemeColor';
import { useCardStore } from '../../store/cardStore';

import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';

interface AddMoonReserveModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (invoiceId: string, address: string, amount: number) => void;
}

const BLOCKCHAINS = [
  { id: 'POLY', name: 'Polygon', currency: 'USDC' },
  { id: 'ETH', name: 'Ethereum', currency: 'USDC' },
  { id: 'BSC', name: 'BNB Smart Chain', currency: 'USDT' },
];

export const AddMoonReserveModal: React.FC<AddMoonReserveModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const [amount, setAmount] = useState('');
  const [selectedBlockchain, setSelectedBlockchain] = useState(BLOCKCHAINS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    generateInvoice,
    isGeneratingInvoice,
    generateInvoiceError,
    clearGenerateInvoiceError,
    moonReserveBalance,
    getMoonReserveBalance,
  } = useCardStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  useEffect(() => {
    if (visible) {
      // Load Moon Reserve balance when modal opens
      getMoonReserveBalance();
      clearGenerateInvoiceError();
    }
  }, [visible, getMoonReserveBalance, clearGenerateInvoiceError]);

  useEffect(() => {
    if (generateInvoiceError) {
      Alert.alert('Error', generateInvoiceError);
      clearGenerateInvoiceError();
    }
  }, [generateInvoiceError, clearGenerateInvoiceError]);

  const handleSubmit = async () => {
    const numericAmount = parseFloat(amount);
    
    if (!amount || isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert('Monto inválido', 'Por favor ingresa un monto válido mayor a 0');
      return;
    }

    if (numericAmount < 10) {
      Alert.alert('Monto mínimo', 'El monto mínimo para agregar a Moon Reserve es $10');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await generateInvoice(
        numericAmount,
        selectedBlockchain.id,
        selectedBlockchain.currency
      );
      
      if (result.success && result.invoice) {
        Alert.alert(
          'Invoice generado',
          `Se generó un invoice por $${numericAmount.toFixed(3)}. Revisa los detalles para realizar el pago.`,
          [
            {
              text: 'Ver detalles',
              onPress: () => {
                onSuccess?.(
                  result.invoice!.id,
                  result.invoice!.address,
                  numericAmount
                );
                onClose();
              },
            },
            {
              text: 'Cerrar',
              style: 'cancel',
            },
          ]
        );
      } else {
        Alert.alert('Error', result.error || 'Error generando invoice');
      }
    } catch (error) {
      Alert.alert('Error', 'Error inesperado generando invoice');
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

  const handleBlockchainSelect = (blockchain: typeof BLOCKCHAINS[0]) => {
    setSelectedBlockchain(blockchain);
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
              Agregar a Moon Reserve
            </ThemedText>
            <View style={styles.placeholder} />
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Current Balance */}
            {moonReserveBalance !== null && (
              <View style={[styles.balanceInfo, { backgroundColor: cardBackground }]}>
                <View style={styles.balanceHeader}>
                  <Ionicons name="wallet-outline" size={24} color={tintColor} />
                  <ThemedText style={[styles.balanceTitle, { color: textColor }]}>
                    Balance actual
                  </ThemedText>
                </View>
                <ThemedText style={[styles.balanceAmount, { color: textColor }]}>
                  ${moonReserveBalance.toFixed(3)}
                </ThemedText>
              </View>
            )}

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

            {/* Blockchain Selection */}
            <View style={styles.blockchainSection}>
              <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                Red y moneda
              </ThemedText>
              <View style={styles.blockchainOptions}>
                {BLOCKCHAINS.map((blockchain) => (
                  <TouchableOpacity
                    key={blockchain.id}
                    style={[
                      styles.blockchainOption,
                      {
                        backgroundColor: cardBackground,
                        borderColor: selectedBlockchain.id === blockchain.id ? tintColor : borderColor,
                      },
                    ]}
                    onPress={() => handleBlockchainSelect(blockchain)}
                  >
                    <View style={styles.blockchainInfo}>
                      <ThemedText style={[styles.blockchainName, { color: textColor }]}>
                        {blockchain.name}
                      </ThemedText>
                      <ThemedText style={[styles.blockchainCurrency, { color: subtextColor }]}>
                        {blockchain.currency}
                      </ThemedText>
                    </View>
                    {selectedBlockchain.id === blockchain.id && (
                      <Ionicons name="checkmark-circle" size={20} color={tintColor} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Info Section */}
            <View style={styles.infoSection}>
              <View style={styles.infoCard}>
                <View style={styles.infoHeader}>
                  <Ionicons name="information-circle-outline" size={20} color={tintColor} />
                  <ThemedText style={[styles.infoTitle, { color: textColor }]}>
                    Cómo funciona
                  </ThemedText>
                </View>
                <View style={styles.infoContent}>
                  <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                    1. Se generará un invoice con una dirección de pago
                  </ThemedText>
                  <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                    2. Envía {selectedBlockchain.currency} a la dirección proporcionada
                  </ThemedText>
                  <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                    3. Una vez confirmado el pago, el balance se agregará a tu Moon Reserve
                  </ThemedText>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Submit Button */}
          <View style={styles.bottomSection}>
            <ThemedButton
              title="Generar Invoice"
              type="primary"
              onPress={handleSubmit}
              loading={isGeneratingInvoice || isSubmitting}
              disabled={!amount || parseFloat(amount) < 10}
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
  balanceInfo: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    alignItems: 'center',
  },
  balanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  balanceTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  balanceAmount: {
    fontSize: 28,
    fontWeight: '700',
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
  blockchainSection: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  blockchainOptions: {
    gap: 12,
  },
  blockchainOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  blockchainInfo: {
    flex: 1,
  },
  blockchainName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  blockchainCurrency: {
    fontSize: 14,
  },
  infoSection: {
    marginTop: 24,
  },
  infoCard: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  infoContent: {
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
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