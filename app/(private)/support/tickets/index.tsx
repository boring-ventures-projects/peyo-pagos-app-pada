/**
 * Ticket List Screen
 *
 * Displays user's support tickets with status filtering.
 * Uses TicketCard component for each ticket item.
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useSupportStore } from '@/app/store/supportStore';
import { useAuthStore } from '@/app/store/authStore';
import { TicketCard } from '@/app/components/support/TicketCard';
import { CreateTicketModal } from '@/app/components/support/CreateTicketModal';
import type { TicketFilter, SupportTicket } from '@/app/types/SupportTypes';

export default function TicketListScreen() {
  const {
    tickets,
    ticketsLoading,
    error,
    fetchTickets,
  } = useSupportStore();

  const { user } = useAuthStore();

  const [selectedFilter, setSelectedFilter] = useState<TicketFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Load tickets on mount
  useFocusEffect(
    useCallback(() => {
      if (user?.email) {
        fetchTickets(user.email);
      }
    }, [user?.email, fetchTickets])
  );

  // Filter tickets based on selected filter
  const filteredTickets = tickets.filter((ticket) => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'open') {
      return ticket.status === 'open' || ticket.status === 'in_progress';
    }
    if (selectedFilter === 'closed') {
      return ticket.status === 'closed' || ticket.status === 'resolved';
    }
    return true;
  });

  // Handle pull-to-refresh
  const handleRefresh = useCallback(async () => {
    if (!user?.email) return;
    setRefreshing(true);
    await fetchTickets(user.email);
    setRefreshing(false);
  }, [user?.email, fetchTickets]);

  // Handle ticket press
  const handleTicketPress = (ticket: SupportTicket) => {
    router.push(`/(private)/support/tickets/${ticket.id}` as any);
  };

  // Filter options
  const filters: { id: TicketFilter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'open', label: 'Abiertos' },
    { id: 'closed', label: 'Cerrados' },
  ];

  // Loading state
  if (ticketsLoading && tickets.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={primaryColor} />
          <ThemedText style={styles.loadingText}>Cargando tickets...</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error && tickets.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color="#EF4444" />
          <ThemedText style={styles.errorTitle}>Error al cargar tickets</ThemedText>
          <ThemedText style={[styles.errorMessage, { color: subtitleColor }]}>{error}</ThemedText>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: primaryColor }]}
            onPress={() => user?.email && fetchTickets(user.email)}
          >
            <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <ThemedText style={styles.headerTitle}>Mis Tickets</ThemedText>
            <ThemedText style={[styles.headerSubtitle, { color: subtitleColor }]}>
              {filteredTickets.length} {filteredTickets.length === 1 ? 'ticket' : 'tickets'}
            </ThemedText>
          </View>
          <TouchableOpacity
            style={[styles.createButton, { backgroundColor: primaryColor }]}
            onPress={() => setShowCreateModal(true)}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Status Filters */}
        <View style={styles.filtersContainer}>
          {filters.map((filter) => (
            <TouchableOpacity
              key={filter.id}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selectedFilter === filter.id ? primaryColor : cardBackground,
                  borderColor: selectedFilter === filter.id ? primaryColor : borderColor,
                },
              ]}
              onPress={() => setSelectedFilter(filter.id)}
            >
              <ThemedText
                style={[
                  styles.filterChipText,
                  { color: selectedFilter === filter.id ? '#FFFFFF' : textColor },
                ]}
              >
                {filter.label}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>

        {/* Ticket List */}
        <FlatList
          data={filteredTickets}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <TicketCard ticket={item} onPress={() => handleTicketPress(item)} />}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primaryColor} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={64} color={subtitleColor} />
              <ThemedText style={styles.emptyTitle}>
                {selectedFilter === 'all' ? 'No tienes tickets aún' : `No hay tickets ${selectedFilter === 'open' ? 'abiertos' : 'cerrados'}`}
              </ThemedText>
              <ThemedText style={[styles.emptyMessage, { color: subtitleColor }]}>
                {selectedFilter === 'all'
                  ? 'Crea un ticket para contactar con nuestro equipo de soporte'
                  : 'Cambia el filtro para ver otros tickets'}
              </ThemedText>
              {selectedFilter === 'all' && (
                <TouchableOpacity
                  style={[styles.createTicketButton, { backgroundColor: primaryColor }]}
                  onPress={() => setShowCreateModal(true)}
                >
                  <Ionicons name="add-circle" size={20} color="#FFFFFF" />
                  <ThemedText style={styles.createTicketButtonText}>Crear Ticket</ThemedText>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      </View>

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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  createButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtersContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  errorMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  createTicketButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    marginTop: 16,
  },
  createTicketButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
