/**
 * ExternalAccountHelpDialog Component
 *
 * Full-screen bottom sheet modal displaying country-specific form examples.
 * Examples are taken from the validated test script to ensure accuracy.
 *
 * @see /dashboard-peyo-pagos/scripts/test-external-accounts-creation.js
 *
 * @example
 * <ExternalAccountHelpDialog
 *   visible={showHelpDialog}
 *   country="US"
 *   onClose={() => setShowHelpDialog(false)}
 * />
 */

import React from 'react';
import {
  Modal,
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface ExternalAccountHelpDialogProps {
  visible: boolean;
  country: 'US' | 'EU' | 'MX';
  onClose: () => void;
}

// ============================================================================
// EXAMPLES DATA
// ============================================================================

/**
 * Form field examples from validated test script
 * @see /dashboard-peyo-pagos/scripts/test-external-accounts-creation.js
 * Lines 206-217 (USA), 344-354 (EUR), 481-491 (MXN)
 */
const EXAMPLES: Record<'US' | 'EU' | 'MX', Record<string, string>> = {
  US: {
    'Nombre del titular *': 'Ejemplo: Juan Pérez',
    'Nombre del banco *': 'Ejemplo Bank',
    'Número de cuenta *': '000111222333', // Mock
    'Routing Number *': '123456789', // Mock (9 dígitos)
    'Dirección línea 1 *': 'Calle Ficticia 123',
    'Dirección línea 2 (opcional)': '(vacío)',
    'Ciudad *': 'Ciudad Ejemplo',
    'Estado *': 'EX',
    'Código postal *': '0000',
    'País *': 'Bolivia',
  },
  EU: {
    'Tipo de titular *': 'Corporativo (business)',
    'Nombre de empresa *': 'Empresa Demo S.A.',
    'Nombre del banco *': 'Banco Europeo Demo',
    'Nombre de la cuenta *': 'Cuenta Empresarial',
    'País del banco *': 'Irlanda (IRL)',
    'Número IBAN *': 'IE00 DEMO 0000 0000 0000 00', // Mock
    'Código Swift/BIC *': 'DEMOIE22XXX', // Mock
    'Referencia SEPA (opcional)': '(vacío)',
  },
  MX: {
    'Nombre del titular *': 'Ejemplo: Juan Pérez',
    'Nombre del banco *': 'STP (Ejemplo)',
    'Nombre de la cuenta *': 'Cuenta Personal',
    'CLABE *': '000000000000000000', // Mock (18 dígitos)
    'Dirección línea 1 *': 'Calle Ficticia 123',
    'Dirección línea 2 (opcional)': '(vacío)',
    'Ciudad *': 'Ciudad Ejemplo',
    'Estado *': 'EX',
    'Código postal *': '0000',
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export function ExternalAccountHelpDialog({
  visible,
  country,
  onClose,
}: ExternalAccountHelpDialogProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const tintColor = useThemeColor({}, 'tint');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'textSecondary');

  const examples = EXAMPLES[country];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
        <View style={[styles.content, { backgroundColor: cardBackground }]}>
          {/* Header */}
          <View style={styles.header}>
            <ThemedText style={styles.title}>Ejemplo de datos</ThemedText>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={28} color={textColor} />
            </TouchableOpacity>
          </View>

          {/* Instructions */}
          <View
            style={[styles.instructionBox, { backgroundColor }]}
          >
            <Ionicons
              name="bulb-outline"
              size={20}
              color={tintColor}
              style={{ marginRight: 8 }}
            />
            <ThemedText style={styles.instructionText}>
              Usa este ejemplo como guía. Los números mostrados son de prueba
              (mock) y no corresponden a datos reales.
            </ThemedText>
          </View>

          {/* Examples */}
          <ScrollView style={styles.examplesContainer}>
            {Object.entries(examples).map(([label, value]) => (
              <View key={label} style={styles.exampleRow}>
                <ThemedText
                  style={[styles.exampleLabel, { color: mutedColor }]}
                >
                  {label}
                </ThemedText>
                <ThemedText style={styles.exampleValue}>{value}</ThemedText>
              </View>
            ))}
          </ScrollView>

          {/* Warning */}
          <View style={[styles.warningBox, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons
              name="warning-outline"
              size={20}
              color="#92400E"
              style={{ marginRight: 8 }}
            />
            <ThemedText style={[styles.warningText, { color: '#92400E' }]}>
              Los datos ingresados no podrán ser modificados después de crear
              la cuenta.
            </ThemedText>
          </View>

          {/* Close button */}
          <TouchableOpacity
            style={[styles.closeButtonBottom, { backgroundColor: tintColor }]}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.closeButtonText}>Entendido</ThemedText>
          </TouchableOpacity>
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
  instructionBox: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    alignItems: 'center',
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
  },
  examplesContainer: {
    flex: 1,
    marginBottom: 16,
  },
  exampleRow: {
    marginBottom: 16,
  },
  exampleLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  exampleValue: {
    fontSize: 16,
    fontWeight: '500',
  },
  warningBox: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  closeButtonBottom: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
