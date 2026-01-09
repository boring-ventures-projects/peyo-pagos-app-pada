import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { useTransferStore } from '@/app/store/transferStore';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function TransferHistoryScreen() {
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const backgroundColor = useThemeColor({}, 'background');

  const { user } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const {
    transfers,
    isLoadingTransfers,
    transfersError,
    loadTransfers,
    getTransferSummary,
  } = useTransferStore();

  const [refreshing, setRefreshing] = React.useState(false);

  useEffect(() => {
    if (bridgeCustomerId) {
      loadTransfers(bridgeCustomerId);
    }
  }, [bridgeCustomerId, loadTransfers]);

  const onRefresh = useCallback(async () => {
    if (!bridgeCustomerId) return;
    setRefreshing(true);
    try {
      await loadTransfers(bridgeCustomerId);
    } finally {
      setRefreshing(false);
    }
  }, [bridgeCustomerId, loadTransfers]);

  const summary = getTransferSummary();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing || isLoadingTransfers} onRefresh={onRefresh} tintColor={tintColor} />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Summary */}
          <View style={[styles.summaryCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.summaryTitle}>Resumen</ThemedText>
            <View style={styles.summaryRow}>
              <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>Total</ThemedText>
              <ThemedText style={styles.summaryValue}>{summary.total}</ThemedText>
            </View>
            <View style={styles.summaryRow}>
              <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>Pendientes</ThemedText>
              <ThemedText style={styles.summaryValue}>{summary.pending}</ThemedText>
            </View>
            <View style={styles.summaryRow}>
              <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>Completadas</ThemedText>
              <ThemedText style={styles.summaryValue}>{summary.completed}</ThemedText>
            </View>
            <View style={[styles.summaryRow, styles.summaryRowLast]}>
              <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>Volumen total</ThemedText>
              <ThemedText style={[styles.summaryValue, { color: tintColor }]}>{summary.totalVolume}</ThemedText>
            </View>
          </View>

          {/* List */}
          <View style={styles.listContainer}>
            {transfers.map((t) => (
              <View key={t.bridgeTransferId || t.id} style={[styles.item, { backgroundColor: cardColor, borderColor }]}>
                <View style={styles.itemLeft}>
                  <View style={styles.iconCircle}>
                    <Ionicons name={t.type === 'external_wallet' ? 'arrow-redo' : 'person'} size={18} color={tintColor} />
                  </View>
                </View>
                <View style={styles.itemCenter}>
                  <ThemedText style={styles.itemTitle}>
                    {t.type === 'external_wallet' ? 'Wallet externa' : 'Usuario interno'}
                  </ThemedText>
                  <ThemedText style={[styles.itemSubtitle, { color: subtextColor }]}>${t.amount} {t.currency.toUpperCase()}</ThemedText>
                </View>
                <View style={styles.itemRight}>
                  <ThemedText style={[styles.statusBadge, { color: subtextColor }]}>{t.status}</ThemedText>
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
  summaryCard: { borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 16 },
  summaryTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  summaryRowLast: { paddingTop: 8, borderTopWidth: 1, borderTopColor: '#e0e0e0' },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 14, fontWeight: '600' },
  listContainer: { gap: 8 },
  item: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12 },
  itemLeft: { marginRight: 12 },
  iconCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f0f0' },
  itemCenter: { flex: 1 },
  itemRight: { marginLeft: 12 },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  itemSubtitle: { fontSize: 12 },
  statusBadge: { fontSize: 12, textTransform: 'capitalize' },
});


