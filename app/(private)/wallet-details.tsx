import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Shimmer from '@/app/components/shared/Shimmer';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { WalletSelectorModal } from '@/app/components/wallet/WalletSelectorModal';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { IndividualWalletBalance, individualWalletService } from '@/app/services/individualWalletService';
import { walletBalanceService } from '@/app/services/walletBalanceService';
import { walletHistoryService, WalletHistoryTransaction } from '@/app/services/walletHistoryService';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';

export default function WalletDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { walletId, bridgeWalletId } = params;

  const { wallets } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();

  // States
  const [selectedWallet, setSelectedWallet] = useState<any>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [walletBalance, setWalletBalance] = useState<IndividualWalletBalance | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletHistoryTransaction[]>([]);
  const [isLoadingBalance, setIsLoadingBalance] = useState(true);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [transactionsError, setTransactionsError] = useState<string | null>(null);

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

  // Load wallet data
  const loadWalletData = async (wallet: any, showLoading: boolean = true) => {
    if (!wallet || !bridgeCustomerId) return;

    if (showLoading) {
      setIsLoadingBalance(true);
      setIsLoadingTransactions(true);
    }
    setBalanceError(null);
    setTransactionsError(null);

    try {
      console.log('🔍 [OPTIMIZED] Loading wallet details from cache/bulk API...');
      // Load balance and transactions in parallel (OPTIMIZED - uses cached data)
      const [balanceResult, transactionsResult] = await Promise.all([
        walletBalanceService.getIndividualWalletBalance(bridgeCustomerId, wallet.bridgeWalletId),
        walletHistoryService.getWalletHistory(wallet.bridgeWalletId, 3)
      ]);

      if (balanceResult.success && balanceResult.data) {
        // Convert to IndividualWalletBalance format for compatibility
        const individualBalanceData: IndividualWalletBalance = {
          walletId: balanceResult.data.walletId,
          balance: balanceResult.data.balance,
          formattedBalance: balanceResult.data.formattedBalance,
          currency: balanceResult.data.currency,
          lastUpdated: balanceResult.data.lastUpdated,
        };
        setWalletBalance(individualBalanceData);
        console.log('✅ [OPTIMIZED] Wallet details balance loaded from cache/bulk API (no individual API call)');
      } else {
        setBalanceError(balanceResult.error || 'Error cargando balance');
      }

      if (transactionsResult.success && transactionsResult.data) {
        setWalletTransactions(transactionsResult.data);
      } else {
        setTransactionsError(transactionsResult.error || 'Error cargando transacciones');
      }
    } catch (error) {
      console.error('Error loading wallet data:', error);
      setBalanceError('Error de conexión');
      setTransactionsError('Error de conexión');
    } finally {
      setIsLoadingBalance(false);
      setIsLoadingTransactions(false);
    }
  };

  // Load data when wallet changes
  useEffect(() => {
    if (selectedWallet && bridgeCustomerId) {
      loadWalletData(selectedWallet);
    }
  }, [selectedWallet, bridgeCustomerId]);

  // Refresh handler
  const onRefresh = useCallback(async () => {
    if (!selectedWallet) return;
    
    setRefreshing(true);
    await loadWalletData(selectedWallet, false);
    setRefreshing(false);
  }, [selectedWallet]);

  // Handle wallet selection
  const handleWalletSelect = (wallet: any) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
    
    // Update URL params to maintain state on refresh
    router.setParams({ 
      walletId: wallet.id,
      bridgeWalletId: wallet.bridgeWalletId 
    });
  };

  // Copy wallet ID
  const handleCopyWalletId = async () => {
    const walletIdToCopy = selectedWallet?.peyo_wallet_id;
    if (walletIdToCopy) {
      await Clipboard.setStringAsync(walletIdToCopy);
      Alert.alert("Copiado", "Wallet ID copiado al portapapeles");
    }
  };

  // Copy wallet address
  const handleCopyAddress = async () => {
    const addressToCopy = selectedWallet?.address;
    if (addressToCopy) {
      await Clipboard.setStringAsync(addressToCopy);
      Alert.alert("Copiado", "Dirección copiada al portapapeles");
    }
  };

  // Format address for display
  const formatAddress = (address: string) => {
    if (address.length <= 16) return address;
    return `${address.slice(0, 8)}...${address.slice(-8)}`;
  };

  // Format date
  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (!selectedWallet) {
    return (
      <ThemedView style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Cargando detalles de billetera...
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
              Detalles de Billetera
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
            <TouchableOpacity
              onPress={() => router.push('/(private)/my-qr' as any)}
              style={[styles.headerIconButton, { borderColor }]}
            >
              <Ionicons name="qr-code-outline" size={20} color={tintColor} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tintColor}
            />
          }
        >
          {/* Wallet Info Card */}
          <View style={[styles.walletCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.walletHeader}>
              <View style={styles.walletIconContainer}>
                <Text style={styles.walletIcon}>
                  {selectedWallet.chain === 'solana' ? '🟣' : '🔵'}
                </Text>
              </View>
              <View style={styles.walletInfo}>
                <ThemedText style={styles.walletName}>
                  {selectedWallet.wallet_name || 'Billetera'}
                </ThemedText>
                <ThemedText style={[styles.walletChain, { color: tintColor }]}>
                  {selectedWallet.chain.toUpperCase()}
                </ThemedText>
              </View>
            </View>

            <View style={styles.walletDetails}>
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Wallet ID:
                </ThemedText>
                <View style={styles.detailValueContainer}>
                  <ThemedText style={styles.detailValue} numberOfLines={1}>
                    {selectedWallet.peyo_wallet_id || 'Cargando...'}
                  </ThemedText>
                  <TouchableOpacity
                    onPress={handleCopyWalletId}
                    style={styles.copyButton}
                  >
                    <Ionicons name="copy-outline" size={16} color={tintColor} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Dirección:
                </ThemedText>
                <View style={styles.detailValueContainer}>
                  <ThemedText style={[styles.detailValue, { fontFamily: 'monospace' }]} numberOfLines={1}>
                    {formatAddress(selectedWallet.address)}
                  </ThemedText>
                  <TouchableOpacity
                    onPress={handleCopyAddress}
                    style={styles.copyButton}
                  >
                    <Ionicons name="copy-outline" size={16} color={tintColor} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Creada:
                </ThemedText>
                <ThemedText style={styles.detailValue}>
                  {formatDate(selectedWallet.createdAt)}
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Balance Card */}
          <View style={[styles.balanceCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.balanceLabel}>
              Balance Actual
            </ThemedText>
            {isLoadingBalance ? (
              <Shimmer>
                <View style={styles.balanceLoadingContainer}>
                  <ActivityIndicator size="large" color={tintColor} />
                  <ThemedText style={[styles.balanceLoadingText, { color: subtextColor }]}>
                    Cargando balance...
                  </ThemedText>
                </View>
              </Shimmer>
            ) : balanceError ? (
              <TouchableOpacity 
                onPress={() => loadWalletData(selectedWallet)}
                style={styles.balanceErrorContainer}
              >
                <ThemedText style={[styles.balanceErrorText, { color: errorColor }]}>
                  {balanceError}
                </ThemedText>
                <ThemedText style={[styles.balanceRetryText, { color: subtextColor }]}>
                  Toca para reintentar
                </ThemedText>
              </TouchableOpacity>
            ) : (
              <>
                <ThemedText style={styles.balanceAmount}>
                  {walletBalance?.formattedBalance || '0.00 USDC'}
                </ThemedText>
                {walletBalance?.lastUpdated && (
                  <ThemedText style={[styles.balanceUpdated, { color: subtextColor }]}>
                    Actualizado: {new Date(walletBalance.lastUpdated).toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })}
                  </ThemedText>
                )}
              </>
            )}
          </View>

          {/* Transactions */}
          <View style={[styles.transactionsCard, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.transactionsHeader}>
              <ThemedText style={styles.transactionsTitle}>
                Transacciones Recientes
              </ThemedText>
              <View style={styles.transactionsHeaderRight}>
                {isLoadingTransactions && (
                  <ActivityIndicator size="small" color={tintColor} />
                )}
                <TouchableOpacity 
                  onPress={() => router.push({
                    pathname: '/(private)/wallet-history',
                    params: { 
                      walletId: selectedWallet.id,
                      bridgeWalletId: selectedWallet.bridgeWalletId
                    }
                  } as any)}
                >
                  <ThemedText style={[styles.seeAllText, { color: tintColor }]}>
                    Ver todas
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>

            {transactionsError ? (
              <TouchableOpacity 
                onPress={() => loadWalletData(selectedWallet)}
                style={styles.transactionErrorContainer}
              >
                <ThemedText style={[styles.transactionErrorText, { color: errorColor }]}>
                  {transactionsError}
                </ThemedText>
                <ThemedText style={[styles.transactionRetryText, { color: subtextColor }]}>
                  Toca para reintentar
                </ThemedText>
              </TouchableOpacity>
            ) : isLoadingTransactions ? (
              <Shimmer>
                <View style={styles.transactionLoadingContainer}>
                  {[1, 2, 3].map((item) => (
                    <View key={item} style={styles.transactionLoadingItem}>
                      <View style={styles.transactionLoadingLeft}>
                        <View style={styles.transactionLoadingIcon} />
                        <View style={styles.transactionLoadingInfo}>
                          <View style={styles.transactionLoadingLine} />
                          <View style={[styles.transactionLoadingLine, { width: '60%' }]} />
                        </View>
                      </View>
                      <View style={[styles.transactionLoadingLine, { width: '30%' }]} />
                    </View>
                  ))}
                </View>
              </Shimmer>
            ) : walletTransactions.length === 0 ? (
              <View style={styles.emptyTransactions}>
                <Text style={styles.emptyIcon}>📋</Text>
                <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                  No hay transacciones
                </ThemedText>
                <ThemedText style={[styles.emptySubtitle, { color: subtextColor }]}>
                  Las transacciones aparecerán aquí cuando se realicen
                </ThemedText>
              </View>
            ) : (
              <View style={styles.transactionsList}>
                {walletTransactions.map((tx, index) => (
                  <View key={`${tx.id}-${index}`} style={[styles.transactionItem, 
                    index < walletTransactions.length - 1 && { borderBottomColor: borderColor, borderBottomWidth: 1 }
                  ]}>
                    <View style={styles.transactionLeft}>
                      <Text style={styles.transactionFlag}>{tx.flagIcon}</Text>
                      <View style={styles.transactionInfo}>
                        <ThemedText style={styles.transactionCounterparty} numberOfLines={1}>
                          {tx.description}
                        </ThemedText>
                        <View style={styles.transactionMeta}>
                          <ThemedText style={[styles.transactionTime, { color: subtextColor }]}>
                            {tx.timeAgo}
                          </ThemedText>
                          <View style={styles.currencyPair}>
                            <ThemedText style={[styles.currencyPairText, { color: subtextColor }]}>
                              {tx.sourceCurrency} → {tx.destinationCurrency}
                            </ThemedText>
                          </View>
                        </View>
                      </View>
                    </View>
                    <View style={styles.transactionRight}>
                      <ThemedText
                        style={[
                          styles.transactionAmount,
                          { color: tx.direction === 'incoming' ? successColor : tx.direction === 'outgoing' ? errorColor : textColor },
                        ]}
                      >
                        {tx.formattedAmount}
                      </ThemedText>
                      <ThemedText style={[styles.transactionDate, { color: subtextColor }]}>
                        {tx.formattedDate} • {tx.formattedTime}
                      </ThemedText>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>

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
    marginBottom: 4,
  },
  walletSelectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  walletSelectorText: {
    fontSize: 14,
    fontWeight: '500',
  },
  headerRight: {
    marginLeft: 12,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 100,
  },
  walletCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  walletIconContainer: {
    marginRight: 12,
  },
  walletIcon: {
    fontSize: 32,
  },
  walletInfo: {
    flex: 1,
  },
  walletName: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 4,
  },
  walletChain: {
    fontSize: 14,
    fontWeight: '500',
  },
  walletDetails: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  detailValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 2,
    justifyContent: 'flex-end',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    marginRight: 8,
    flex: 1,
    textAlign: 'right',
  },
  copyButton: {
    padding: 4,
  },
  balanceCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 12,
  },
  balanceLoadingContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  balanceLoadingText: {
    marginTop: 8,
    fontSize: 14,
  },
  balanceErrorContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  balanceErrorText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  balanceRetryText: {
    fontSize: 12,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  balanceUpdated: {
    fontSize: 12,
  },
  transactionsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  transactionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  transactionsTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  transactionsHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  transactionErrorContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  transactionErrorText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  transactionRetryText: {
    fontSize: 12,
  },
  transactionLoadingContainer: {
    gap: 16,
  },
  transactionLoadingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  emptyTransactions: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  transactionsList: {
    gap: 0,
  },
  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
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
  transactionCounterparty: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  transactionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  transactionTime: {
    fontSize: 12,
    fontWeight: '500',
  },
  currencyPair: {
    backgroundColor: 'transparent',
  },
  currencyPairText: {
    fontSize: 11,
    fontWeight: '500',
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
});