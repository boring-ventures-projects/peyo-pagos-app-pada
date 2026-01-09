/**
 * Message Bubble Component
 *
 * WhatsApp-style chat message bubble.
 * Different styles for user, agent, and system messages.
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import type { SupportMessage } from '@/app/types/SupportTypes';

interface MessageBubbleProps {
  message: SupportMessage;
  currentUserEmail?: string;
}

export function MessageBubble({ message, currentUserEmail }: MessageBubbleProps) {
  console.log('message', message);
  const primaryColor = useThemeColor({}, 'tint');
  const subtitleColor = useThemeColor({}, 'textSecondary');

  // Determine if message is from current user
  const isUserMessage = message.sender_type === 'user';
  const isSystemMessage = message.sender_type === 'system';
  const isAgentMessage = message.sender_type === 'admin';

  // Get the date string from either createdAt or created_at field
  const getDateString = (message: SupportMessage) => {
    // Handle both camelCase (createdAt) and snake_case (created_at) field names
    return (message as any).createdAt || (message as any).created_at;
  };

  // Format timestamp with validation and fallback
  const formatTime = (dateString: string | undefined) => {
    console.log('dateString', dateString);
    if (!dateString) {
      return '--:--';
    }
    
    const date = new Date(dateString);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date string:', dateString);
      return '--:--';
    }
    
    try {
      return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    } catch (error) {
      console.warn('Error formatting date:', error);
      return '--:--';
    }
  };

  // System messages (centered, subtle styling)
  if (isSystemMessage) {
    return (
      <View style={styles.systemContainer}>
        <View style={styles.systemBubble}>
          <Ionicons name="information-circle" size={14} color={subtitleColor} />
          <ThemedText style={[styles.systemText, { color: subtitleColor }]}>{message.message}</ThemedText>
        </View>
        <ThemedText style={[styles.systemTime, { color: subtitleColor }]}>{formatTime(getDateString(message))}</ThemedText>
      </View>
    );
  }

  // User messages (right-aligned, primary color)
  if (isUserMessage) {
    return (
      <View style={styles.userContainer}>
        <View style={[styles.userBubble, { backgroundColor: primaryColor }]}>
          <ThemedText style={styles.userText}>{message.message}</ThemedText>
          <View style={styles.timeContainer}>
            <ThemedText style={styles.userTime}>{formatTime(getDateString(message))}</ThemedText>
            {message.is_read && <Ionicons name="checkmark-done" size={14} color="#FFFFFF" />}
          </View>
        </View>
      </View>
    );
  }

  // Agent messages (left-aligned, gray background)
  if (isAgentMessage) {
    return (
      <View style={styles.agentContainer}>
        <View style={styles.agentAvatar}>
          <Ionicons name="headset" size={16} color="#FFFFFF" />
        </View>
        <View style={styles.agentBubbleContainer}>
          <View style={styles.agentBubble}>
            <ThemedText style={styles.agentSenderLabel}>Soporte</ThemedText>
            <ThemedText style={styles.agentText}>{message.message}</ThemedText>
            <ThemedText style={[styles.agentTime, { color: subtitleColor }]}>{formatTime(getDateString(message))}</ThemedText>
          </View>
        </View>
      </View>
    );
  }

  // Fallback
  return null;
}

const styles = StyleSheet.create({
  // System message styles
  systemContainer: {
    alignItems: 'center',
    marginVertical: 8,
    gap: 4,
  },
  systemBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  systemText: {
    fontSize: 12,
  },
  systemTime: {
    fontSize: 10,
  },

  // User message styles
  userContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginVertical: 4,
  },
  userBubble: {
    maxWidth: '75%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomRightRadius: 4,
    gap: 4,
  },
  userText: {
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  userTime: {
    fontSize: 11,
    color: '#FFFFFF',
    opacity: 0.8,
  },

  // Agent message styles
  agentContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginVertical: 4,
    gap: 8,
  },
  agentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#6B7280',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  agentBubbleContainer: {
    maxWidth: '75%',
  },
  agentBubble: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    gap: 4,
  },
  agentSenderLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 2,
  },
  agentText: {
    fontSize: 15,
    lineHeight: 20,
    color: '#1F2937',
  },
  agentTime: {
    fontSize: 11,
    marginTop: 2,
  },
});
