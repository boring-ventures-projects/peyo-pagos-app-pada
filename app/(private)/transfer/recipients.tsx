import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useTransferNavigation } from '@/app/hooks/useTransferNavigation';
import { useTransferStore } from '@/app/store/transferStore';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function RecipientsScreen() {
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');

  const {
    savedRecipients,
    recentRecipients,
    isLoadingRecipients,
    loadSavedRecipients,
    deleteRecipient,
  } = useTransferStore();
  const { navigateToRecipientSelection } = useTransferNavigation();

  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadSavedRecipients();
  }, [loadSavedRecipients]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await loadSavedRecipients(); } finally { setRefreshing(false); }
  }, [loadSavedRecipients]);

  const handleDelete = async (id: string) => {
    const ok = await deleteRecipient(id);
    if (!ok) Alert.alert('Error', 'No se pudo eliminar el destinatario');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing || isLoadingRecipients} onRefresh={onRefresh} tintColor={tintColor} />}
          showsVerticalScrollIndicator={false}
        >
          {/* Recent */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Recientes</ThemedText>
            {recentRecipients.length === 0 && (
              <ThemedText style={[styles.emptyText, { color: subtextColor }]}>Sin destinatarios recientes</ThemedText>
            )}
            {recentRecipients.map((r) => (
              <View key={`recent-${r.id}`} style={[styles.item, { backgroundColor: cardColor, borderColor }]}> 
                <View style={styles.itemLeft}>
                  <View style={styles.iconCircle}>
                    <Ionicons name={r.type === 'internal_user' ? 'person' : 'wallet'} size={18} color={tintColor} />
                  </View>
                </View>
                <View style={styles.itemCenter}>
                  <ThemedText style={styles.itemTitle}>{r.name}</ThemedText>
                  <ThemedText style={[styles.itemSubtitle, { color: subtextColor }]}>{r.type}</ThemedText>
                </View>
                <View style={styles.itemRight}>
                  <TouchableOpacity onPress={() => navigateToRecipientSelection()}>
                    <Ionicons name="arrow-forward" size={18} color={tintColor} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          {/* Saved */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Guardados</ThemedText>
            {savedRecipients.length === 0 && (
              <ThemedText style={[styles.emptyText, { color: subtextColor }]}>Aún no tienes destinatarios guardados</ThemedText>
            )}
            {savedRecipients.map((r) => (
              <View key={`saved-${r.id}`} style={[styles.item, { backgroundColor: cardColor, borderColor }]}> 
                <View style={styles.itemLeft}>
                  <View style={styles.iconCircle}>
                    <Ionicons name={r.type === 'internal_user' ? 'person' : 'wallet'} size={18} color={tintColor} />
                  </View>
                </View>
                <View style={styles.itemCenter}>
                  <ThemedText style={styles.itemTitle}>{r.name}</ThemedText>
                  <ThemedText style={[styles.itemSubtitle, { color: subtextColor }]}>{r.type}</ThemedText>
                </View>
                <View style={styles.itemActions}>
                  <TouchableOpacity onPress={() => handleDelete(r.id)} style={styles.actionBtn}>
                    <Ionicons name="trash-outline" size={18} color={subtextColor} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 24 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  emptyText: { fontSize: 13 },
  item: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
  itemLeft: { marginRight: 12 },
  iconCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f0f0' },
  itemCenter: { flex: 1 },
  itemRight: { marginLeft: 12 },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  itemSubtitle: { fontSize: 12 },
  itemActions: { flexDirection: 'row', gap: 10 },
  actionBtn: { padding: 6 },
});


