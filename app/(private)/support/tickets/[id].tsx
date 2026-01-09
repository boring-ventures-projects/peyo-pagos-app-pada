/**
 * Ticket Chat Screen
 *
 * Real-time chat interface for support tickets.
 * Uses Supabase Realtime for instant message delivery.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useSupportStore } from '@/app/store/supportStore';
import { useAuthStore } from '@/app/store/authStore';
import { MessageBubble } from '@/app/components/support/MessageBubble';
import { supabase } from '@/app/services/supabaseClient';
import type { SupportMessage } from '@/app/types/SupportTypes';
import { STATUS_LABELS, STATUS_COLORS } from '@/app/types/SupportTypes';

export default function TicketChatScreen() {
  const { id: ticketId } = useLocalSearchParams<{ id: string }>();

  const {
    currentTicket,
    messages,
    messagesLoading,
    error,
    fetchTicket,
    fetchMessages,
    sendMessage,
    clearCurrentTicket,
  } = useSupportStore();

  const { user } = useAuthStore();

  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Load ticket and messages on mount
  useFocusEffect(
    useCallback(() => {
      if (ticketId && user?.email) {
        fetchTicket(ticketId, user.email);
        fetchMessages(ticketId, user.email);
      }

      return () => {
        // Cleanup on unmount
        clearCurrentTicket();
      };
    }, [ticketId, user?.email, fetchTicket, fetchMessages, clearCurrentTicket])
  );

  // Set up Supabase Realtime subscription for new messages
  useEffect(() => {
    if (!ticketId) return;

    console.log('📡 Setting up realtime subscription for ticket:', ticketId);

    const channel = supabase
      .channel(`ticket-messages-${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'support_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          console.log('📨 New message received via realtime:', payload.new);
          const rawMessage = payload.new as any;

          // Handle nested message structure (some payloads have message.message)
          const messageData = rawMessage.message || rawMessage;

          // Transform database fields to app format
          const newMessage: SupportMessage = {
            id: messageData.id,
            ticket_id: messageData.ticket_id,
            sender_id: messageData.sender_id,
            sender_type: messageData.sender_type,
            message: messageData.message,
            is_read: messageData.is_read,
            createdAt: messageData.createdAt || messageData.created_at, // Handle both formats
            read_at: messageData.read_at,
          };

          // Add message to store if not already present (avoid duplicates)
          const currentMessages = useSupportStore.getState().messages;
          const messageExists = currentMessages.some((msg) => msg.id === newMessage.id);
          if (!messageExists) {
            console.log('📨 Adding new message to store:', newMessage.id);
            // Use the store's action method instead of direct state update
            useSupportStore.setState((state) => {
              const updatedMessages = [...state.messages, newMessage];
              // Sort messages by creation time to ensure proper order
              updatedMessages.sort((a, b) => {
                const timeA = new Date(a.createdAt).getTime();
                const timeB = new Date(b.createdAt).getTime();
                return timeA - timeB;
              });
              return { messages: updatedMessages };
            });

            // Scroll to bottom
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
          } else {
            console.log('📨 Message already exists, skipping:', newMessage.id);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ Subscribed to realtime messages');
        }
        if (status === 'CHANNEL_ERROR') {
          console.error('❌ Realtime channel error');
        }
        if (status === 'TIMED_OUT') {
          console.error('⏱️ Realtime connection timeout');
        }
      });

    // Cleanup subscription on unmount
    return () => {
      console.log('🔌 Unsubscribing from realtime messages');
      supabase.removeChannel(channel);
    };
  }, [ticketId]); // Removed messages from dependency array

  // Scroll to bottom when messages change
  useEffect(() => {
    console.log('📊 Messages changed, count:', messages.length);
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  // Debug messages array changes
  useEffect(() => {
    console.log('📊 Messages array updated:', messages.map(m => ({ id: m.id, message: m.message.substring(0, 20) + '...' })));
  }, [messages]);

  // Handle send message
  const handleSendMessage = async () => {
    if (!messageText.trim() || !ticketId || !user?.email) return;

    setSending(true);
    const text = messageText.trim();
    setMessageText(''); // Clear input immediately

    try {
      const result = await sendMessage(ticketId, {
        email: user.email,
        message: text,
      });

      if (!result) {
        throw new Error('Failed to send message');
      }

      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('❌ Error sending message:', error);
      Alert.alert(
        'Error al enviar mensaje',
        'No se pudo enviar el mensaje. Por favor intenta de nuevo.',
        [
          {
            text: 'Reintentar',
            onPress: () => {
              setMessageText(text);
            },
          },
          { text: 'Cancelar', style: 'cancel' },
        ]
      );
    } finally {
      setSending(false);
    }
  };

  // Loading state
  if (messagesLoading && messages.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={primaryColor} />
          <ThemedText style={styles.loadingText}>Cargando conversación...</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error && messages.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color="#EF4444" />
          <ThemedText style={styles.errorTitle}>Error al cargar mensajes</ThemedText>
          <ThemedText style={[styles.errorMessage, { color: subtitleColor }]}>{error}</ThemedText>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: primaryColor }]}
            onPress={() => {
              if (ticketId && user?.email) {
                fetchMessages(ticketId, user.email);
              }
            }}
          >
            <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Get status color
  const statusColor = currentTicket ? STATUS_COLORS[currentTicket.status] : '#6B7280';
  const statusLabel = currentTicket ? STATUS_LABELS[currentTicket.status] : '';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <ThemedText style={styles.headerTitle} numberOfLines={1}>
              {currentTicket?.subject || 'Ticket'}
            </ThemedText>
            <View style={styles.statusContainer}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <ThemedText style={[styles.statusText, { color: subtitleColor }]}>{statusLabel}</ThemedText>
            </View>
          </View>
        </View>

        {/* Messages List */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          renderItem={({ item }) => <MessageBubble message={item} currentUserEmail={user?.email} />}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          removeClippedSubviews={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubble-outline" size={64} color={subtitleColor} />
              <ThemedText style={styles.emptyTitle}>No hay mensajes aún</ThemedText>
              <ThemedText style={[styles.emptyMessage, { color: subtitleColor }]}>
                Envía un mensaje para iniciar la conversación
              </ThemedText>
            </View>
          }
        />

        {/* Message Input */}
        <View style={[styles.inputContainer, { backgroundColor: cardBackground, borderTopColor: borderColor }]}>
          <TextInput
            style={[styles.textInput, { color: textColor, backgroundColor, borderColor }]}
            placeholder="Escribe un mensaje..."
            placeholderTextColor={subtitleColor}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={1000}
            editable={!sending}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              {
                backgroundColor: messageText.trim() && !sending ? primaryColor : borderColor,
              },
            ]}
            onPress={handleSendMessage}
            disabled={!messageText.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="send" size={20} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    borderBottomWidth: 1,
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
    fontSize: 18,
    fontWeight: 'bold',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 14,
  },
  messagesContent: {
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
  },
  emptyMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    borderTopWidth: 1,
    alignItems: 'flex-end',
  },
  textInput: {
    flex: 1,
    maxHeight: 100,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    fontSize: 16,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
