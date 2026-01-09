/**
 * InstructionalText Component
 *
 * Displays country-specific guidance text at the top of the external account form
 * with a help button that opens the examples dialog.
 *
 * @example
 * <InstructionalText
 *   country="US"
 *   onPressHelp={() => setShowHelpDialog(true)}
 * />
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface InstructionalTextProps {
  country: 'US' | 'EU' | 'MX';
  onPressHelp: () => void;
}

// ============================================================================
// INSTRUCTIONAL TEXTS BY COUNTRY
// ============================================================================

const INSTRUCTIONS: Record<'US' | 'EU' | 'MX', string> = {
  US: 'Completa los datos de tu cuenta bancaria en Estados Unidos. Asegúrate de ingresar el routing number y número de cuenta correctamente.',
  EU: 'Ingresa los datos de tu cuenta bancaria europea. Necesitarás tu número IBAN y código BIC/SWIFT.',
  MX: 'Proporciona los datos de tu cuenta CLABE mexicana. El número CLABE debe tener exactamente 18 dígitos.',
};

// ============================================================================
// COMPONENT
// ============================================================================

export function InstructionalText({
  country,
  onPressHelp,
}: InstructionalTextProps) {
  // Theme colors
  const tintColor = useThemeColor({}, 'tint');
  const backgroundColor = useThemeColor({}, 'card');

  const instructionText = INSTRUCTIONS[country];

  return (
    <View style={[styles.container, { backgroundColor }]}>
      {/* Icon */}
      <View style={styles.iconContainer}>
        <Ionicons
          name="information-circle-outline"
          size={24}
          color={tintColor}
        />
      </View>

      {/* Instruction Text */}
      <View style={styles.textContainer}>
        <ThemedText style={styles.text}>{instructionText}</ThemedText>
      </View>

      {/* Help Button */}
      <TouchableOpacity
        onPress={onPressHelp}
        style={styles.helpButton}
        activeOpacity={0.7}
      >
        <Ionicons name="help-circle" size={28} color={tintColor} />
      </TouchableOpacity>
    </View>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  iconContainer: {
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
  },
  helpButton: {
    marginLeft: 8,
    padding: 4,
  },
});
