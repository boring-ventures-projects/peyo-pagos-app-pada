import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2PChatMessage } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function OrderChatScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [isLoading, setIsLoading] = useState(true);
  const [messageText, setMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const {
    fetchOrderById,
    loadChatMessages,
    sendChatMessage,
    chatMessages,
    selectedOrder,
  } = useP2PStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  const messages: P2PChatMessage[] = chatMessages[orderId] || [];

  const loadData = async () => {
    setIsLoading(true);
    try {
      if (!selectedOrder || selectedOrder.id !== orderId) {
        await fetchOrderById(orderId);
      }
      await loadChatMessages(orderId);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    const content = messageText.trim();
    if (!content || isSending) return;
    setIsSending(true);
    try {
      await sendChatMessage({ orderId, content, type: 'text' });
      setMessageText('');
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } finally {
      setIsSending(false);
    }
  };

  const formatTime = (ts: string) => new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  const renderMessage = ({ item }: { item: P2PChatMessage }) => {
    const isOwn = selectedOrder ? item.senderId === selectedOrder.buyerId /* mock assumption */ : false;
    return (
      <View style={[styles.messageRow, isOwn ? styles.rowRight : styles.rowLeft]}>
        <View style={[styles.bubble, { backgroundColor: isOwn ? tintColor : cardColor, borderColor: isOwn ? tintColor : borderColor }]}>
          <ThemedText style={[styles.messageText, { color: isOwn ? '#FFFFFF' : textColor }]}>
            {item.content}
          </ThemedText>
          <ThemedText style={[styles.timeText, { color: isOwn ? 'rgba(255,255,255,0.8)' : subtextColor }]}>
            {formatTime(item.createdAt)}
          </ThemedText>
        </View>
      </View>
    );
  };

  useEffect(() => {
    loadData();
  }, [orderId]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}> 
      <ThemedView style={[styles.chatCard, { backgroundColor: backgroundColor }]}> 
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={loadData} tintColor={tintColor} colors={[tintColor]} />
          }
        />

        <View style={[styles.inputRow, { borderTopColor: borderColor }]}> 
          <TextInput
            style={[styles.input, { backgroundColor: backgroundColor, borderColor, color: textColor }]}
            placeholder="Escribe un mensaje..."
            placeholderTextColor={subtextColor}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: messageText.trim() ? tintColor : borderColor, opacity: isSending ? 0.7 : 1 }]}
            onPress={handleSend}
            disabled={!messageText.trim() || isSending}
          >
            {isSending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="send" size={20} color="#FFFFFF" />}
          </TouchableOpacity>
        </View>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  chatCard: { flex: 1 },
  messagesContent: { padding: 12 },
  messageRow: { marginVertical: 4 },
  rowLeft: { alignItems: 'flex-start' },
  rowRight: { alignItems: 'flex-end' },
  bubble: { maxWidth: '80%', borderRadius: 16, borderWidth: 1, padding: 10 },
  messageText: { fontSize: 14, fontWeight: '500' },
  timeText: { fontSize: 10, marginTop: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, borderTopWidth: 1 },
  input: { flex: 1, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, maxHeight: 100, marginRight: 8, fontSize: 14 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});







