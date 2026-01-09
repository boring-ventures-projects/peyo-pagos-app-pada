import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '../ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { AddressValidationResult, BridgePaymentRail } from '@/app/types/TransferTypes';

interface AddressValidationProps {
  address: string;
  paymentRail: BridgePaymentRail;
  validationResult: AddressValidationResult | null;
  isValidating: boolean;
  validationError: string | null;
  onValidate?: (address: string, paymentRail: BridgePaymentRail) => void;
  showIcon?: boolean;
  compact?: boolean;
}

export const AddressValidation: React.FC<AddressValidationProps> = ({
  address,
  paymentRail,
  validationResult,
  isValidating,
  validationError,
  onValidate,
  showIcon = true,
  compact = false,
}) => {
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const warningColor = useThemeColor({}, 'warning');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');

  // Auto-validate when address or payment rail changes
  useEffect(() => {
    if (onValidate && address.trim() && paymentRail && !isValidating) {
      const timeoutId = setTimeout(() => {
        onValidate(address.trim(), paymentRail);
      }, 500); // Debounce validation

      return () => clearTimeout(timeoutId);
    }
  }, [address, paymentRail, onValidate, isValidating]);

  // Don't render anything if there's no address or validation hasn't started
  if (!address.trim() && !validationResult && !validationError) {
    return null;
  }

  // Loading state
  if (isValidating) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
            Validando dirección...
          </ThemedText>
        </View>
      </View>
    );
  }

  // Error state
  if (validationError) {
    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        <View style={styles.errorContainer}>
          {showIcon && <Ionicons name="alert-circle" size={16} color={errorColor} />}
          <ThemedText style={[styles.errorText, { color: errorColor }]}>
            {validationError}
          </ThemedText>
        </View>
      </View>
    );
  }

  // Validation result
  if (validationResult) {
    const isValid = validationResult.valid;
    const hasWarnings = validationResult.warnings && validationResult.warnings.length > 0;

    return (
      <View style={[styles.container, compact && styles.compactContainer]}>
        {/* Main validation result */}
        <View style={[styles.resultContainer, isValid ? styles.successContainer : styles.errorContainer]}>
          {showIcon && (
            <Ionicons
              name={isValid ? 'checkmark-circle' : 'close-circle'}
              size={16}
              color={isValid ? successColor : errorColor}
            />
          )}
          <ThemedText
            style={[
              styles.resultText,
              { color: isValid ? successColor : errorColor }
            ]}
          >
            {isValid ? 'Dirección válida' : 'Dirección inválida'}
          </ThemedText>
        </View>

        {/* Errors */}
        {validationResult.errors && validationResult.errors.length > 0 && (
          <View style={styles.messageContainer}>
            {validationResult.errors.map((error, index) => (
              <View key={index} style={styles.messageRow}>
                <Ionicons name="alert-circle-outline" size={14} color={errorColor} />
                <ThemedText style={[styles.messageText, { color: errorColor }]}>
                  {error}
                </ThemedText>
              </View>
            ))}
          </View>
        )}

        {/* Warnings */}
        {hasWarnings && (
          <View style={styles.messageContainer}>
            {validationResult.warnings!.map((warning, index) => (
              <View key={index} style={styles.messageRow}>
                <Ionicons name="warning-outline" size={14} color={warningColor} />
                <ThemedText style={[styles.messageText, { color: warningColor }]}>
                  {warning}
                </ThemedText>
              </View>
            ))}
          </View>
        )}

        {/* Additional info */}
        {isValid && validationResult.addressType && !compact && (
          <View style={styles.infoContainer}>
            <ThemedText style={[styles.infoText, { color: subtextColor }]}>
              Tipo: {validationResult.addressType === 'wallet' ? 'Wallet' : 
                     validationResult.addressType === 'contract' ? 'Contrato' : 'Exchange'}
            </ThemedText>
            {validationResult.isActive !== undefined && (
              <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                Estado: {validationResult.isActive ? 'Activo' : 'Inactivo'}
              </ThemedText>
            )}
          </View>
        )}
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  compactContainer: {
    marginVertical: 4,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  resultContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  successContainer: {
    // Additional styling for success state if needed
  },
  errorContainer: {
    // Additional styling for error state if needed
  },
  resultText: {
    fontSize: 14,
    fontWeight: '600',
  },
  messageContainer: {
    marginTop: 4,
    marginLeft: 22, // Align with icon
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 2,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  infoContainer: {
    marginTop: 8,
    marginLeft: 22, // Align with icon
  },
  infoText: {
    fontSize: 12,
    marginBottom: 2,
  },
});

export default AddressValidation;