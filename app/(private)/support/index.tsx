/**
 * Support Home Screen
 *
 * Main entry point for the support system.
 * Provides navigation to FAQs, ticket list, and ticket creation.
 */

import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { CreateTicketModal } from '@/app/components/support/CreateTicketModal';

export default function SupportHomeScreen() {
  const [showCreateModal, setShowCreateModal] = useState(false);

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');

  // Action cards configuration
  const actionCards = [
    {
      id: 'faqs',
      title: 'Preguntas Frecuentes',
      subtitle: 'Encuentra respuestas rápidas a tus dudas',
      icon: 'help-circle' as const,
      iconColor: '#3B82F6', // Blue
      onPress: () => router.push('/(private)/support/faqs' as any),
    },
    {
      id: 'tickets',
      title: 'Mis Tickets',
      subtitle: 'Revisa tus solicitudes de soporte',
      icon: 'chatbubbles' as const,
      iconColor: '#10B981', // Green
      onPress: () => router.push('/(private)/support/tickets' as any),
    },
    {
      id: 'create',
      title: 'Crear Nuevo Ticket',
      subtitle: 'Contacta con nuestro equipo de soporte',
      icon: 'add-circle' as const,
      iconColor: '#F59E0B', // Amber
      onPress: () => setShowCreateModal(true),
    },
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <ThemedText style={styles.headerTitle}>Centro de Soporte</ThemedText>
            <ThemedText style={[styles.headerSubtitle, { color: subtitleColor }]}>
              ¿En qué podemos ayudarte?
            </ThemedText>
          </View>
        </View>

        {/* Action Cards */}
        <View style={styles.cardsContainer}>
          {actionCards.map((card) => (
            <TouchableOpacity
              key={card.id}
              style={[
                styles.actionCard,
                {
                  backgroundColor: cardBackground,
                  borderColor: borderColor,
                },
              ]}
              onPress={card.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.iconContainer, { backgroundColor: `${card.iconColor}15` }]}>
                <Ionicons name={card.icon} size={32} color={card.iconColor} />
              </View>
              <View style={styles.cardContent}>
                <ThemedText style={styles.cardTitle}>{card.title}</ThemedText>
                <ThemedText style={[styles.cardSubtitle, { color: subtitleColor }]}>
                  {card.subtitle}
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={24} color={subtitleColor} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Info Section */}
        <View style={[styles.infoSection, { backgroundColor: cardBackground, borderColor }]}>
          <Ionicons name="information-circle" size={24} color="#3B82F6" />
          <ThemedText style={[styles.infoText, { color: subtitleColor }]}>
            Nuestro equipo de soporte está disponible para ayudarte.{'\n'}
            Tiempo promedio de respuesta: 2-4 horas.
          </ThemedText>
        </View>
      </ScrollView>

      {/* Create Ticket Modal */}
      <CreateTicketModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={(ticket) => {
          setShowCreateModal(false);
          router.push(`/(private)/support/tickets/${ticket.id}` as any);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  backButton: {
    marginBottom: 16,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
  },
  cardsContainer: {
    gap: 12,
    marginBottom: 24,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 16,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
  },
  infoSection: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
});
