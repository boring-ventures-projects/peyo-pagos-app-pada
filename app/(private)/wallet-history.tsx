import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { WalletSelectorModal } from '@/app/components/wallet/WalletSelectorModal';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useAuthStore } from '@/app/store/authStore';
import { walletHistoryService, WalletHistoryTransaction } from '@/app/services/walletHistoryService';
import Shimmer from '@/app/components/shared/Shimmer';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function WalletHistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { walletId, bridgeWalletId } = params;

  const { wallets } = useAuthStore();

  // States
  const [selectedWallet, setSelectedWallet] = useState<any>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [transactions, setTransactions] = useState<WalletHistoryTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const ITEMS_PER_PAGE = 20;

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");

  // Find initial wallet
  useEffect(() => {
    if (wallets && walletId) {
      const foundWallet = wallets.find(w => w.id === walletId);
      if (foundWallet) {
        setSelectedWallet(foundWallet);
      }
    }
  }, [wallets, walletId]);

  // Load transaction history
  const loadTransactionHistory = async (walletBridgeId: string, offsetValue: number = 0, append: boolean = false) => {
    try {
      if (!append) {
        setIsLoading(true);
        setError(null);
      } else {
        setIsLoadingMore(true);
      }

      const result = await walletHistoryService.getWalletHistory(walletBridgeId, ITEMS_PER_PAGE, offsetValue);

      if (result.success && result.data) {
        if (append) {
          setTransactions(prev => [...prev, ...result.data!]);
        } else {
          setTransactions(result.data);
        }
        setHasMore(result.hasMore || false);
        setOffset(offsetValue + result.data.length);
      } else {
        setError(result.error || 'Error cargando historial');
      }
    } catch (error) {
      console.error('Error loading transaction history:', error);
      setError('Error de conexión');
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  // Load data when wallet changes
  useEffect(() => {
    if (selectedWallet?.bridgeWalletId) {
      setOffset(0);
      setTransactions([]);
      setHasMore(true);
      loadTransactionHistory(selectedWallet.bridgeWalletId, 0, false);
    }
  }, [selectedWallet]);

  // Refresh handler
  const onRefresh = useCallback(async () => {
    if (!selectedWallet?.bridgeWalletId) return;
    
    setRefreshing(true);
    setOffset(0);
    setTransactions([]);
    setHasMore(true);
    await loadTransactionHistory(selectedWallet.bridgeWalletId, 0, false);
    setRefreshing(false);
  }, [selectedWallet]);

  // Load more handler
  const loadMore = useCallback(async () => {
    if (!selectedWallet?.bridgeWalletId || !hasMore || isLoadingMore) return;
    
    await loadTransactionHistory(selectedWallet.bridgeWalletId, offset, true);
  }, [selectedWallet, hasMore, isLoadingMore, offset]);

  // Handle wallet selection
  const handleWalletSelect = (wallet: any) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
    
    // Update URL params
    router.setParams({ 
      walletId: wallet.id,
      bridgeWalletId: wallet.bridgeWalletId 
    });
  };

  // Retry loading
  const handleRetry = () => {
    if (selectedWallet?.bridgeWalletId) {
      setOffset(0);
      setTransactions([]);
      setHasMore(true);
      loadTransactionHistory(selectedWallet.bridgeWalletId, 0, false);
    }
  };

  // Render transaction item
  const renderTransactionItem = ({ item }: { item: WalletHistoryTransaction }) => (
    <View style={[styles.transactionItem, { backgroundColor: cardColor, borderColor }]}>
      <View style={styles.transactionLeft}>
        <Text style={styles.transactionFlag}>{item.flagIcon}</Text>
        <View style={styles.transactionInfo}>
          <ThemedText style={styles.transactionDescription} numberOfLines={2}>
            {item.description}
          </ThemedText>
          <View style={styles.transactionMeta}>
            <ThemedText style={[styles.transactionTime, { color: subtextColor }]}>
              {item.timeAgo}
            </ThemedText>
          </View>
          <View style={styles.currencyInfo}>
            <ThemedText style={[styles.currencyText, { color: subtextColor }]}>
              {item.sourceCurrency} → {item.destinationCurrency}
            </ThemedText>
            {parseFloat(item.developerFee) > 0 && (
              <ThemedText style={[styles.feeText, { color: subtextColor }]}>
                Fee: {formatAmountDisplay(parseFloat(item.developerFee), item.destinationCurrency)} {item.destinationCurrency}
              </ThemedText>
            )}
          </View>
        </View>
      </View>
      <View style={styles.transactionRight}>
        <ThemedText
          style={[
            styles.transactionAmount,
            { color: item.direction === 'incoming' ? successColor : item.direction === 'outgoing' ? errorColor : textColor },
          ]}
        >
          {item.formattedAmount}
        </ThemedText>
        <ThemedText style={[styles.transactionDate, { color: subtextColor }]}>
          {item.formattedDate} • {item.formattedTime}
        </ThemedText>
      </View>
    </View>
  );

  // Render loading footer
  const renderFooter = () => {
    if (!isLoadingMore) return null;
    
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={tintColor} />
        <ThemedText style={[styles.footerLoaderText, { color: subtextColor }]}>
          Cargando más transacciones...
        </ThemedText>
      </View>
    );
  };

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>📋</Text>
      <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
        No hay transacciones
      </ThemedText>
      <ThemedText style={[styles.emptySubtitle, { color: subtextColor }]}>
        Las transacciones aparecerán aquí cuando se realicen
      </ThemedText>
    </View>
  );

  if (!selectedWallet) {
    return (
      <ThemedView style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Cargando billetera...
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <ThemedText style={styles.headerTitle}>
              Historial de Transacciones
            </ThemedText>
            <ThemedText style={[styles.headerSubtitle, { color: subtextColor }]}>
              {selectedWallet.wallet_name || 'Billetera'}
            </ThemedText>
            {wallets && wallets.length > 1 && (
              <TouchableOpacity 
                style={styles.walletSelectorButton}
                onPress={() => setShowWalletSelector(true)}
              >
                <ThemedText style={[styles.walletSelectorText, { color: tintColor }]}>
                  Cambiar billetera
                </ThemedText>
                <Ionicons name="chevron-down" size={16} color={tintColor} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.headerRight}>
            {/* Placeholder for future actions */}
          </View>
        </View>

        {/* Content */}
        {error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorIcon}>⚠️</Text>
            <ThemedText style={[styles.errorTitle, { color: errorColor }]}>
              Error cargando historial
            </ThemedText>
            <ThemedText style={[styles.errorSubtitle, { color: subtextColor }]}>
              {error}
            </ThemedText>
            <TouchableOpacity 
              style={[styles.retryButton, { borderColor: tintColor }]}
              onPress={handleRetry}
            >
              <ThemedText style={[styles.retryButtonText, { color: tintColor }]}>
                Reintentar
              </ThemedText>
            </TouchableOpacity>
          </View>
        ) : isLoading ? (
          <Shimmer>
            <View style={styles.loadingContent}>
              {[1, 2, 3, 4, 5].map((item) => (
                <View key={item} style={styles.transactionItemLoading}>
                  <View style={styles.transactionLoadingLeft}>
                    <View style={styles.transactionLoadingIcon} />
                    <View style={styles.transactionLoadingInfo}>
                      <View style={styles.transactionLoadingLine} />
                      <View style={[styles.transactionLoadingLine, { width: '60%' }]} />
                      <View style={[styles.transactionLoadingLine, { width: '40%' }]} />
                    </View>
                  </View>
                  <View style={[styles.transactionLoadingLine, { width: '25%' }]} />
                </View>
              ))}
            </View>
          </Shimmer>
        ) : (
          <FlatList
            data={transactions}
            renderItem={renderTransactionItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={tintColor}
              />
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.1}
            ListFooterComponent={renderFooter}
            ListEmptyComponent={renderEmptyState}
            showsVerticalScrollIndicator={false}
          />
        )}

        <WalletSelectorModal
          visible={showWalletSelector}
          onClose={() => setShowWalletSelector(false)}
          wallets={wallets || []}
          selectedWalletId={selectedWallet?.id}
          onWalletSelect={handleWalletSelect}
          title="Cambiar Billetera"
          subtitle="Selecciona la billetera que deseas ver"
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 4,
    marginRight: 12,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  walletSelectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  walletSelectorText: {
    fontSize: 12,
    fontWeight: '500',
  },
  headerRight: {
    width: 40,
    marginLeft: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContent: {
    padding: 20,
  },
  transactionItemLoading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
  },
  transactionLoadingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  transactionLoadingIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E0E0E0',
    marginRight: 12,
  },
  transactionLoadingInfo: {
    flex: 1,
    gap: 4,
  },
  transactionLoadingLine: {
    height: 12,
    backgroundColor: '#E0E0E0',
    borderRadius: 6,
  },
  listContent: {
    flexGrow: 1,
    padding: 20,
  },
  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  transactionFlag: {
    fontSize: 20,
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  transactionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  transactionTime: {
    fontSize: 12,
    fontWeight: '500',
  },
  currencyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currencyText: {
    fontSize: 11,
    fontWeight: '500',
  },
  feeText: {
    fontSize: 10,
    fontWeight: '400',
  },
  transactionRight: {
    alignItems: 'flex-end',
    marginLeft: 12,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  transactionDate: {
    fontSize: 11,
    fontWeight: '500',
  },
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  footerLoaderText: {
    fontSize: 14,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
});