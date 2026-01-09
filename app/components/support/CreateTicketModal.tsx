/**
 * Create Ticket Modal Component
 *
 * Bottom sheet modal for creating new support tickets.
 * Includes form validation and error handling.
 */

import React, { useState } from 'react';
import {
  View,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useSupportStore } from '@/app/store/supportStore';
import { useAuthStore } from '@/app/store/authStore';
import type { SupportTicket, SupportTicketPriority } from '@/app/types/SupportTypes';
import { PRIORITY_LABELS, PRIORITY_COLORS } from '@/app/types/SupportTypes';

interface CreateTicketModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (ticket: SupportTicket) => void;
}

export function CreateTicketModal({ visible, onClose, onSuccess }: CreateTicketModalProps) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<SupportTicketPriority>('medium');
  const [errors, setErrors] = useState<{ subject?: string; message?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const { createTicket } = useSupportStore();
  const { user } = useAuthStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Priority options
  const priorityOptions: SupportTicketPriority[] = ['low', 'medium', 'high', 'urgent'];

  // Validate form
  const validate = (): boolean => {
    const newErrors: { subject?: string; message?: string } = {};

    if (!subject.trim()) {
      newErrors.subject = 'El asunto es obligatorio';
    } else if (subject.trim().length < 5) {
      newErrors.subject = 'El asunto debe tener al menos 5 caracteres';
    }

    if (!message.trim()) {
      newErrors.message = 'El mensaje es obligatorio';
    } else if (message.trim().length < 10) {
      newErrors.message = 'El mensaje debe tener al menos 10 caracteres';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle submit
  const handleSubmit = async () => {
    if (!validate() || !user?.email) return;

    setSubmitting(true);

    try {
      const result = await createTicket({
        email: user.email,
        subject: subject.trim(),
        message: message.trim(),
        priority,
      });

      if (!result) {
        throw new Error('No se pudo crear el ticket');
      }

      // Reset form
      setSubject('');
      setMessage('');
      setPriority('medium');
      setErrors({});

      // Call success callback
      onSuccess(result);
    } catch (error) {
      console.error('❌ Error creating ticket:', error);
      Alert.alert(
        'Error al crear ticket',
        'No se pudo crear el ticket de soporte. Por favor intenta de nuevo.',
        [{ text: 'OK' }]
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Handle close
  const handleClose = () => {
    if (subject.trim() || message.trim()) {
      Alert.alert('¿Descartar ticket?', 'Si cierras, perderás los cambios que has hecho.', [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Descartar',
          style: 'destructive',
          onPress: () => {
            setSubject('');
            setMessage('');
            setPriority('medium');
            setErrors({});
            onClose();
          },
        },
      ]);
    } else {
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity onPress={handleClose} disabled={submitting}>
            <Ionicons name="close" size={28} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Crear Ticket</ThemedText>
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting || !subject.trim() || !message.trim()}
            style={styles.submitButton}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={primaryColor} />
            ) : (
              <ThemedText
                style={[
                  styles.submitButtonText,
                  {
                    color: subject.trim() && message.trim() ? primaryColor : subtitleColor,
                  },
                ]}
              >
                Crear
              </ThemedText>
            )}
          </TouchableOpacity>
        </View>

        {/* Form */}
        <ScrollView style={styles.form} contentContainerStyle={styles.formContent}>
          {/* Subject Field */}
          <View style={styles.field}>
            <ThemedText style={styles.label}>Asunto *</ThemedText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: cardBackground,
                  borderColor: errors.subject ? '#EF4444' : borderColor,
                  color: textColor,
                },
              ]}
              placeholder="Describe brevemente tu problema"
              placeholderTextColor={subtitleColor}
              value={subject}
              onChangeText={(text) => {
                setSubject(text);
                if (errors.subject) setErrors({ ...errors, subject: undefined });
              }}
              maxLength={100}
              editable={!submitting}
            />
            {errors.subject && <ThemedText style={styles.errorText}>{errors.subject}</ThemedText>}
          </View>

          {/* Priority Field */}
          <View style={styles.field}>
            <ThemedText style={styles.label}>Prioridad</ThemedText>
            <View style={styles.priorityContainer}>
              {priorityOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.priorityOption,
                    {
                      backgroundColor: priority === option ? `${PRIORITY_COLORS[option]}15` : cardBackground,
                      borderColor: priority === option ? PRIORITY_COLORS[option] : borderColor,
                    },
                  ]}
                  onPress={() => setPriority(option)}
                  disabled={submitting}
                >
                  <View style={[styles.priorityDot, { backgroundColor: PRIORITY_COLORS[option] }]} />
                  <ThemedText
                    style={[
                      styles.priorityText,
                      {
                        color: priority === option ? PRIORITY_COLORS[option] : textColor,
                        fontWeight: priority === option ? '600' : '400',
                      },
                    ]}
                  >
                    {PRIORITY_LABELS[option]}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Message Field */}
          <View style={styles.field}>
            <ThemedText style={styles.label}>Mensaje *</ThemedText>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: cardBackground,
                  borderColor: errors.message ? '#EF4444' : borderColor,
                  color: textColor,
                },
              ]}
              placeholder="Describe tu problema en detalle..."
              placeholderTextColor={subtitleColor}
              value={message}
              onChangeText={(text) => {
                setMessage(text);
                if (errors.message) setErrors({ ...errors, message: undefined });
              }}
              multiline
              numberOfLines={6}
              maxLength={1000}
              textAlignVertical="top"
              editable={!submitting}
            />
            <View style={styles.characterCount}>
              <ThemedText style={[styles.characterCountText, { color: subtitleColor }]}>
                {message.length} / 1000
              </ThemedText>
            </View>
            {errors.message && <ThemedText style={styles.errorText}>{errors.message}</ThemedText>}
          </View>

          {/* Info Message */}
          <View style={[styles.infoBox, { backgroundColor: `${primaryColor}10`, borderColor: primaryColor }]}>
            <Ionicons name="information-circle" size={20} color={primaryColor} />
            <ThemedText style={[styles.infoText, { color: primaryColor }]}>
              Nuestro equipo te responderá lo antes posible. Recibirás notificaciones de nuevas respuestas.
            </ThemedText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  submitButton: {
    minWidth: 60,
    alignItems: 'flex-end',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  form: {
    flex: 1,
  },
  formContent: {
    padding: 16,
    gap: 20,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
  },
  textArea: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 120,
  },
  characterCount: {
    alignItems: 'flex-end',
    marginTop: 4,
  },
  characterCountText: {
    fontSize: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
  },
  priorityContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priorityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityText: {
    fontSize: 14,
  },
  infoBox: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
