/**
 * Amount Input Component
 * Specialized input for USD amounts with validation and BOB conversion preview
 */

import React, { useState, useEffect } from 'react';
import { StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { ThemedView } from '../ThemedView';
import { ThemedText } from '../ThemedText';
import { useThemeColor } from '../../hooks/useThemeColor';
import { formatAmountDisplay } from '@/app/utils/formatters';

interface AmountInputProps {
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  exchangeRate?: number;
  isLoadingRate?: boolean;
  placeholder?: string;
  label?: string;
  currency?: 'USD' | 'BOB';
  maxAmount?: number;
  minAmount?: number;
  style?: any;
}

export function AmountInput({
  value,
  onChangeText,
  onBlur,
  error,
  exchangeRate,
  isLoadingRate = false,
  placeholder = "0.00",
  label = "Amount",
  currency = 'USD',
  maxAmount = 10000,
  minAmount = 1,
  style,
}: AmountInputProps) {
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');

  const [isFocused, setIsFocused] = useState(false);
  const [convertedAmount, setConvertedAmount] = useState<number | null>(null);

  // Quick amount presets
  const quickAmounts = currency === 'USD' ? [10, 25, 50, 100, 200] : [70, 175, 350, 700, 1400];

  useEffect(() => {
    if (exchangeRate && value) {
      const numValue = parseFloat(value);
      if (!isNaN(numValue) && numValue > 0) {
        const converted = currency === 'USD' ? numValue * exchangeRate : numValue / exchangeRate;
        setConvertedAmount(Math.round(converted * 100) / 100);
      } else {
        setConvertedAmount(null);
      }
    } else {
      setConvertedAmount(null);
    }
  }, [value, exchangeRate, currency]);

  const handleQuickAmount = (amount: number) => {
    onChangeText(amount.toString());
  };

  const formatCurrency = (amount: number, curr: string) => {
    const formatted = formatAmountDisplay(amount, curr);
    const symbol = curr === 'BOB' ? 'Bs' : '$';
    return `${symbol} ${formatted}`;
  };

  const getValidationColor = () => {
    if (error) return '#FF3B30';
    if (isFocused) return tintColor;
    return borderColor;
  };

  const getValidationMessage = () => {
    if (error) return error;
    
    const numValue = parseFloat(value);
    if (value && !isNaN(numValue)) {
      if (numValue < minAmount) {
        return `Minimum amount is ${formatCurrency(minAmount, currency)}`;
      }
      if (numValue > maxAmount) {
        return `Maximum amount is ${formatCurrency(maxAmount, currency)}`;
      }
    }
    
    return null;
  };

  const validationMessage = getValidationMessage();
  const hasError = !!validationMessage;

  return (
    <ThemedView style={[styles.container, style]}>
      {/* Label */}
      <ThemedText style={styles.label}>{label}</ThemedText>

      {/* Input Container */}
      <ThemedView style={[
        styles.inputContainer,
        {
          backgroundColor: cardBackground,
          borderColor: getValidationColor(),
        },
        isFocused && styles.focusedContainer,
      ]}>
        <ThemedView style={styles.currencyPrefix}>
          <ThemedText style={styles.currencySymbol}>
            {currency === 'USD' ? '$' : 'Bs'}
          </ThemedText>
        </ThemedView>

        <TextInput
          style={[
            styles.input,
            { color: textColor },
          ]}
          value={value}
          onChangeText={(text) => {
            // Convert comma to period for iOS keyboard compatibility
            const convertedText = text.replace(/,/g, '.');
            onChangeText(convertedText);
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            onBlur?.();
          }}
          placeholder={placeholder}
          placeholderTextColor={textColor + '80'}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
        />

        <ThemedText style={styles.currencyLabel}>
          {currency}
        </ThemedText>
      </ThemedView>

      {/* Validation Message */}
      {validationMessage && (
        <ThemedText style={[
          styles.validationText,
          { color: hasError ? '#FF3B30' : '#FF9500' }
        ]}>
          {validationMessage}
        </ThemedText>
      )}

      {/* Conversion Preview */}
      {convertedAmount && exchangeRate && !hasError && (
        <ThemedView style={[styles.conversionPreview, { backgroundColor: cardBackground }]}>
          <ThemedText style={styles.conversionText}>
            ≈ {formatCurrency(convertedAmount, currency === 'USD' ? 'BOB' : 'USD')}
          </ThemedText>
          {isLoadingRate && (
            <ThemedText style={styles.loadingRate}>
              Updating rate...
            </ThemedText>
          )}
        </ThemedView>
      )}

      {/* Quick Amount Buttons */}
      <ThemedView style={styles.quickAmounts}>
        <ThemedText style={styles.quickAmountsLabel}>Quick amounts:</ThemedText>
        <ThemedView style={styles.quickAmountButtons}>
          {quickAmounts.map((amount) => (
            <TouchableOpacity
              key={amount}
              style={[
                styles.quickAmountButton,
                { borderColor: borderColor },
                value === amount.toString() && { 
                  backgroundColor: tintColor + '20',
                  borderColor: tintColor 
                }
              ]}
              onPress={() => handleQuickAmount(amount)}
            >
              <ThemedText style={[
                styles.quickAmountText,
                value === amount.toString() && { color: tintColor, fontWeight: '600' }
              ]}>
                {amount}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  focusedContainer: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  currencyPrefix: {
    marginRight: 8,
  },
  currencySymbol: {
    fontSize: 18,
    fontWeight: '600',
    opacity: 0.8,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    padding: 0,
  },
  currencyLabel: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.6,
    marginLeft: 8,
  },
  validationText: {
    fontSize: 12,
    marginTop: 6,
    marginLeft: 4,
  },
  conversionPreview: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  conversionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#34C759',
  },
  loadingRate: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 2,
  },
  quickAmounts: {
    marginTop: 12,
  },
  quickAmountsLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    opacity: 0.8,
  },
  quickAmountButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickAmountButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: '500',
  },
});