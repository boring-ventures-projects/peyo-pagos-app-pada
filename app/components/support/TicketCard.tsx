/**
 * Ticket Card Component
 *
 * Displays ticket information in the ticket list.
 * Shows status badge, priority indicator, and last message preview.
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import type { SupportTicket } from '@/app/types/SupportTypes';
import { STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS } from '@/app/types/SupportTypes';

interface TicketCardProps {
  ticket: SupportTicket;
  onPress: () => void;
}

export function TicketCard({ ticket, onPress }: TicketCardProps) {
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');

  // Get colors for status and priority
  const statusColor = STATUS_COLORS[ticket.status];
  const statusLabel = STATUS_LABELS[ticket.status];
  const priorityColor = PRIORITY_COLORS[ticket.priority];
  const priorityLabel = PRIORITY_LABELS[ticket.priority];

  // Format date with validation and fallback
  const formatDate = (dateString: string | undefined) => {
    if (!dateString) {
      return 'Fecha no disponible';
    }
    
    const date = new Date(dateString);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date string in TicketCard:', dateString);
      return 'Fecha no disponible';
    }
    
    try {
      const now = new Date();
      const diffInMs = now.getTime() - date.getTime();
      const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
      const diffInDays = Math.floor(diffInHours / 24);

      if (diffInHours < 1) {
        return 'Hace unos minutos';
      } else if (diffInHours < 24) {
        return `Hace ${diffInHours} ${diffInHours === 1 ? 'hora' : 'horas'}`;
      } else if (diffInDays < 7) {
        return `Hace ${diffInDays} ${diffInDays === 1 ? 'día' : 'días'}`;
      } else {
        return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
      }
    } catch (error) {
      console.warn('Error formatting date in TicketCard:', error);
      return 'Fecha no disponible';
    }
  };

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: cardBackground, borderColor }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Header with status and priority */}
      <View style={styles.header}>
        <View style={[styles.statusBadge, { backgroundColor: `${statusColor}15`, borderColor: statusColor }]}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <ThemedText style={[styles.statusText, { color: statusColor }]}>{statusLabel}</ThemedText>
        </View>
        <View style={[styles.priorityIndicator, { backgroundColor: priorityColor }]} />
      </View>

      {/* Subject */}
      <ThemedText style={styles.subject} numberOfLines={2}>
        {ticket.subject}
      </ThemedText>

      {/* Metadata */}
      <View style={styles.metadata}>
        <View style={styles.metadataItem}>
          <Ionicons name="pricetag-outline" size={14} color={priorityColor} />
          <ThemedText style={[styles.metadataText, { color: priorityColor }]}>{priorityLabel}</ThemedText>
        </View>
        {ticket.message_count !== undefined && ticket.message_count > 0 && (
          <View style={styles.metadataItem}>
            <Ionicons name="chatbubble-outline" size={14} color={subtitleColor} />
            <ThemedText style={[styles.metadataText, { color: subtitleColor }]}>
              {ticket.message_count} {ticket.message_count === 1 ? 'mensaje' : 'mensajes'}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.dateContainer}>
          <Ionicons name="time-outline" size={14} color={subtitleColor} />
          <ThemedText style={[styles.dateText, { color: subtitleColor }]}>
            {formatDate(ticket.last_message_at || ticket.createdAt)}
          </ThemedText>
        </View>
        <Ionicons name="chevron-forward" size={20} color={subtitleColor} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  priorityIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  subject: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  metadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metadataText: {
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 12,
  },
});
