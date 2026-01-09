/**
 * ReviewExternalAccountModal Component
 *
 * Full-screen bottom sheet modal for reviewing external account data
 * before final submission. Shows all form fields with Spanish labels.
 *
 * @example
 * <ReviewExternalAccountModal
 *   visible={showReviewModal}
 *   country="US"
 *   accountData={formik.values}
 *   onConfirm={handleConfirmSubmission}
 *   onCancel={() => setShowReviewModal(false)}
 *   isSubmitting={isSubmitting}
 * />
 */

import React from 'react';
import {
  Modal,
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface ReviewExternalAccountModalProps {
  visible: boolean;
  country: 'US' | 'EU' | 'MX';
  accountData: Record<string, any>;
  onConfirm: () => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

// ============================================================================
// FIELD LABELS MAPPING
// ============================================================================

/**
 * Maps form field keys to Spanish labels for display
 */
const FIELD_LABELS: Record<string, string> = {
  // US fields
  accountHolderNameUS: 'Nombre del titular',
  bankNameUS: 'Nombre del banco',
  accountNumberUS: 'Número de cuenta',
  routingNumberUS: 'Routing Number',
  streetLine1US: 'Dirección línea 1',
  streetLine2US: 'Dirección línea 2',
  cityUS: 'Ciudad',
  stateUS: 'Estado',
  postalCodeUS: 'Código postal',
  countryUS: 'País',

  // EU fields
  accountOwnerTypeEU: 'Tipo de titular',
  firstNameEU: 'Nombres',
  lastNameEU: 'Apellidos',
  businessNameEU: 'Nombre de empresa',
  bankNameEU: 'Nombre del banco',
  accountNameEU: 'Nombre de la cuenta',
  bankCountryEU: 'País del banco',
  iban: 'Número IBAN',
  bic: 'Código Swift/BIC',
  sepaReferenceEU: 'Referencia SEPA',

  // MX fields
  accountOwnerNameMX: 'Nombre del titular',
  bankNameMX: 'Nombre del banco',
  accountNameMX: 'Nombre de la cuenta',
  clabe: 'CLABE',
  streetLine1MX: 'Dirección línea 1',
  streetLine2MX: 'Dirección línea 2',
  cityMX: 'Ciudad',
  stateMX: 'Estado',
  postalCodeMX: 'Código postal',
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get relevant fields based on country and account data
 */
function getRelevantFields(
  country: 'US' | 'EU' | 'MX',
  accountData: Record<string, any>
): string[] {
  if (country === 'US') {
    return [
      'accountHolderNameUS',
      'bankNameUS',
      'accountNumberUS',
      'routingNumberUS',
      'streetLine1US',
      'streetLine2US',
      'cityUS',
      'stateUS',
      'postalCodeUS',
      'countryUS',
    ];
  }

  if (country === 'EU') {
    const baseFields = [
      'accountOwnerTypeEU',
      ...(accountData.accountOwnerTypeEU === 'individual'
        ? ['firstNameEU', 'lastNameEU']
        : ['businessNameEU']),
      'bankNameEU',
      'accountNameEU',
      'bankCountryEU',
      'iban',
      'bic',
      'sepaReferenceEU',
    ];
    return baseFields;
  }

  // MX
  return [
    'accountOwnerNameMX',
    'bankNameMX',
    'accountNameMX',
    'clabe',
    'streetLine1MX',
    'streetLine2MX',
    'cityMX',
    'stateMX',
    'postalCodeMX',
  ];
}

/**
 * Format field value for display
 */
function formatValue(value: any): string {
  if (value === null || value === undefined || value === '') {
    return '(vacío)';
  }
  return String(value);
}

// ============================================================================
// COMPONENT
// ============================================================================

export function ReviewExternalAccountModal({
  visible,
  country,
  accountData,
  onConfirm,
  onCancel,
  isSubmitting = false,
}: ReviewExternalAccountModalProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const tintColor = useThemeColor({}, 'tint');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'textSecondary');

  const relevantFields = getRelevantFields(country, accountData);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={!isSubmitting ? onCancel : undefined}
    >
      <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
        <View style={[styles.content, { backgroundColor: cardBackground }]}>
          {/* Header */}
          <View style={styles.header}>
            <ThemedText style={styles.title}>Confirma tus datos</ThemedText>
            <TouchableOpacity
              onPress={onCancel}
              style={styles.closeButton}
              disabled={isSubmitting}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={28} color={textColor} />
            </TouchableOpacity>
          </View>

          {/* Warning */}
          <View style={[styles.warningBox, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color="#92400E"
              style={{ marginRight: 8 }}
            />
            <ThemedText style={[styles.warningText, { color: '#92400E' }]}>
              Revisa cuidadosamente. Esta información no podrá ser modificada
              después de crear la cuenta.
            </ThemedText>
          </View>

          {/* Data Review */}
          <ScrollView style={styles.dataContainer}>
            {relevantFields.map((key) => {
              const value = accountData[key];

              // Skip empty optional fields
              if (
                (!value || value === '') &&
                (key.includes('Line2') || key.includes('sepaReference'))
              ) {
                return null;
              }

              return (
                <View key={key} style={styles.dataRow}>
                  <ThemedText
                    style={[styles.dataLabel, { color: mutedColor }]}
                  >
                    {FIELD_LABELS[key] || key}
                  </ThemedText>
                  <ThemedText style={styles.dataValue}>
                    {formatValue(value)}
                  </ThemedText>
                </View>
              );
            })}
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[
                styles.button,
                styles.cancelButton,
                { borderColor: tintColor },
              ]}
              onPress={onCancel}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              <ThemedText style={[styles.cancelButtonText, { color: tintColor }]}>
                Volver a editar
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                styles.confirmButton,
                { backgroundColor: isSubmitting ? mutedColor : tintColor },
              ]}
              onPress={onConfirm}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="white" />
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color="white"
                    style={{ marginRight: 8 }}
                  />
                  <ThemedText style={styles.confirmButtonText}>
                    Confirmar
                  </ThemedText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  content: {
    height: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  closeButton: {
    padding: 4,
  },
  warningBox: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  dataContainer: {
    flex: 1,
    marginBottom: 16,
  },
  dataRow: {
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  dataLabel: {
    fontSize: 12,
    marginBottom: 6,
    fontWeight: '500',
  },
  dataValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: 56,
  },
  cancelButton: {
    borderWidth: 2,
  },
  confirmButton: {
    // backgroundColor set via tintColor
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
