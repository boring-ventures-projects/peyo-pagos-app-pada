import { useThemeColor } from '@/app/hooks/useThemeColor';
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { formatAmountDisplay, formatAmountInput } from '@/app/utils/formatters';

interface AmountCalculatorProps {
  price: number;
  minAmount: number;
  maxAmount: number;
  availableAmount?: number;
  onAmountChange: (bobAmount: number, usdtAmount: number) => void;
  style?: any;
}

export function AmountCalculator({
  price,
  minAmount,
  maxAmount,
  availableAmount,
  onAmountChange,
  style
}: AmountCalculatorProps) {
  const [activeInput, setActiveInput] = useState<'bob' | 'usdt'>('bob');
  const [bobAmount, setBobAmount] = useState('');
  const [usdtAmount, setUsdtAmount] = useState('');
  
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');

  const formatCurrency = (value: number, currency: 'BOB' | 'USDT') => {
    if (currency === 'BOB') {
      return `Bs ${formatAmountDisplay(value, 'BOB')}`;
    } else {
      return `${formatAmountDisplay(value, 'USDT')} USDT`;
    }
  };

  const calculateBobFromUsdt = (usdt: number): number => {
    return usdt * price;
  };

  const calculateUsdtFromBob = (bob: number): number => {
    return bob / price;
  };

  const handleBobAmountChange = (text: string) => {
    // Remove non-numeric characters except decimal point
    const cleanText = text.replace(/[^0-9.]/g, '');
    
    // Prevent multiple decimal points
    const parts = cleanText.split('.');
    const formattedText = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleanText;
    
    setBobAmount(formattedText);
    setActiveInput('bob');
    
    const numericValue = parseFloat(formattedText) || 0;
    const correspondingUsdt = calculateUsdtFromBob(numericValue);

    setUsdtAmount(correspondingUsdt > 0 ? formatAmountInput(correspondingUsdt.toString()) : '');
    onAmountChange(numericValue, correspondingUsdt);
  };

  const handleUsdtAmountChange = (text: string) => {
    // Remove non-numeric characters except decimal point
    const cleanText = text.replace(/[^0-9.]/g, '');
    
    // Prevent multiple decimal points
    const parts = cleanText.split('.');
    const formattedText = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleanText;
    
    setUsdtAmount(formattedText);
    setActiveInput('usdt');
    
    const numericValue = parseFloat(formattedText) || 0;
    const correspondingBob = calculateBobFromUsdt(numericValue);

    setBobAmount(correspondingBob > 0 ? formatAmountInput(correspondingBob.toString()) : '');
    onAmountChange(correspondingBob, numericValue);
  };

  const handleMaxAmount = () => {
    const maxBob = availableAmount ? Math.min(maxAmount, calculateBobFromUsdt(availableAmount)) : maxAmount;
    const maxUsdt = calculateUsdtFromBob(maxBob);

    setBobAmount(formatAmountInput(maxBob.toString()));
    setUsdtAmount(formatAmountInput(maxUsdt.toString()));
    onAmountChange(maxBob, maxUsdt);
  };

  const getValidationMessage = (): string | null => {
    const bobValue = parseFloat(bobAmount) || 0;
    
    if (bobValue === 0) return null;
    
    if (bobValue < minAmount) {
      return `Monto mínimo: ${formatCurrency(minAmount, 'BOB')}`;
    }
    
    if (bobValue > maxAmount) {
      return `Monto máximo: ${formatCurrency(maxAmount, 'BOB')}`;
    }
    
    if (availableAmount) {
      const maxAvailableBob = calculateBobFromUsdt(availableAmount);
      if (bobValue > maxAvailableBob) {
        return `Disponible: ${formatCurrency(maxAvailableBob, 'BOB')}`;
      }
    }
    
    return null;
  };

  const isValidAmount = (): boolean => {
    const bobValue = parseFloat(bobAmount) || 0;
    if (bobValue === 0) return false;
    
    if (bobValue < minAmount || bobValue > maxAmount) return false;
    
    if (availableAmount) {
      const maxAvailableBob = calculateBobFromUsdt(availableAmount);
      if (bobValue > maxAvailableBob) return false;
    }
    
    return true;
  };

  const validationMessage = getValidationMessage();
  const hasValidation = validationMessage !== null;
  const isValid = isValidAmount();

  return (
    <ThemedView style={[styles.container, { backgroundColor: cardColor, borderColor }, style]}>
      {/* Header */}
      <View style={styles.header}>
        <ThemedText style={[styles.title, { color: textColor }]}>
          Cantidad a intercambiar
        </ThemedText>
        <TouchableOpacity onPress={handleMaxAmount} style={[styles.maxButton, { borderColor: tintColor }]}>
          <ThemedText style={[styles.maxButtonText, { color: tintColor }]}>
            Máximo
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Input Fields */}
      <View style={styles.inputsContainer}>
        {/* BOB Input */}
        <View style={[
          styles.inputContainer,
          { 
            backgroundColor: backgroundColor,
            borderColor: activeInput === 'bob' ? tintColor : borderColor 
          }
        ]}>
          <View style={styles.inputHeader}>
            <ThemedText style={[styles.inputLabel, { color: subtextColor }]}>
              Bolivianos (BOB)
            </ThemedText>
          </View>
          <View style={styles.inputRow}>
            <ThemedText style={[styles.currencySymbol, { color: textColor }]}>
              Bs.
            </ThemedText>
            <TextInput
              style={[styles.input, { color: textColor }]}
              value={bobAmount}
              onChangeText={handleBobAmountChange}
              placeholder="0.00"
              placeholderTextColor={subtextColor}
              keyboardType="decimal-pad"
              onFocus={() => setActiveInput('bob')}
            />
          </View>
        </View>

        {/* Exchange Icon */}
        <View style={styles.exchangeIconContainer}>
          <View style={[styles.exchangeIcon, { backgroundColor: tintColor }]}>
            <ThemedText style={styles.exchangeIconText}>↕</ThemedText>
          </View>
        </View>

        {/* USDT Input */}
        <View style={[
          styles.inputContainer,
          { 
            backgroundColor: backgroundColor,
            borderColor: activeInput === 'usdt' ? tintColor : borderColor 
          }
        ]}>
          <View style={styles.inputHeader}>
            <ThemedText style={[styles.inputLabel, { color: subtextColor }]}>
              USDT
            </ThemedText>
          </View>
          <View style={styles.inputRow}>
            <ThemedText style={[styles.currencySymbol, { color: textColor }]}>
              $
            </ThemedText>
            <TextInput
              style={[styles.input, { color: textColor }]}
              value={usdtAmount}
              onChangeText={handleUsdtAmountChange}
              placeholder="0.000000"
              placeholderTextColor={subtextColor}
              keyboardType="decimal-pad"
              onFocus={() => setActiveInput('usdt')}
            />
          </View>
        </View>
      </View>

      {/* Price Info */}
      <View style={styles.priceInfo}>
        <ThemedText style={[styles.priceText, { color: subtextColor }]}>
          Precio: {formatCurrency(price, 'BOB')} por USDT
        </ThemedText>
      </View>

      {/* Validation Message */}
      {hasValidation && (
        <View style={styles.validationContainer}>
          <ThemedText style={[
            styles.validationText, 
            { color: isValid ? subtextColor : '#FF6347' }
          ]}>
            {validationMessage}
          </ThemedText>
        </View>
      )}

      {/* Limits Info */}
      <View style={styles.limitsInfo}>
        <View style={styles.limitItem}>
          <ThemedText style={[styles.limitLabel, { color: subtextColor }]}>
            Mínimo:
          </ThemedText>
          <ThemedText style={[styles.limitValue, { color: textColor }]}>
            {formatCurrency(minAmount, 'BOB')}
          </ThemedText>
        </View>
        <View style={styles.limitItem}>
          <ThemedText style={[styles.limitLabel, { color: subtextColor }]}>
            Máximo:
          </ThemedText>
          <ThemedText style={[styles.limitValue, { color: textColor }]}>
            {formatCurrency(maxAmount, 'BOB')}
          </ThemedText>
        </View>
        {availableAmount && (
          <View style={styles.limitItem}>
            <ThemedText style={[styles.limitLabel, { color: subtextColor }]}>
              Disponible:
            </ThemedText>
            <ThemedText style={[styles.limitValue, { color: tintColor }]}>
              {formatCurrency(availableAmount, 'USDT')}
            </ThemedText>
          </View>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  maxButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 16,
  },
  maxButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputsContainer: {
    marginBottom: 12,
  },
  inputContainer: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 16,
    marginVertical: 6,
  },
  inputHeader: {
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: '600',
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 24,
    fontWeight: '700',
    padding: 0,
  },
  exchangeIconContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  exchangeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exchangeIconText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  priceInfo: {
    alignItems: 'center',
    marginBottom: 12,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '500',
  },
  validationContainer: {
    marginBottom: 12,
    alignItems: 'center',
  },
  validationText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  limitsInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  limitItem: {
    alignItems: 'center',
  },
  limitLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  limitValue: {
    fontSize: 12,
    fontWeight: '600',
  },
});