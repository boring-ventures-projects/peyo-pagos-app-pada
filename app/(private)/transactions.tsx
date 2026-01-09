import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { TransferDisplay, useTransferHistoryStore } from '@/app/store/transferHistoryStore';
import { useVirtualAccountStore } from '@/app/store/virtualAccountStore';
import { formatAmountDisplay } from '@/app/utils/formatters';

// Import enhanced transfer components
import { EnhancedTransferItem } from '@/app/components/transfers/EnhancedTransferItem';
import { TransactionDetailsModal } from '@/app/components/transfers/TransactionDetailsModal';
import { TransferStatementExport } from '@/app/components/transfers/TransferStatementExport';
import { SyncStatusIndicator, SyncStatusData } from '@/app/components/SyncStatusIndicator';

// Import sync service
import { syncService } from '@/app/services/syncService';

const ITEMS_PER_PAGE = 50;

const TRANSFER_SOURCES = [
  { value: 'all', label: 'Todas las fuentes' },
  { value: 'wallet_transaction', label: 'Transferencias Peyo' },
  { value: 'bridge_transfer', label: 'Transferencias Peyo' }, // Unified branding
  { value: 'liquidation_drain', label: 'Retiros de liquidación' },
  { value: 'card_recharge', label: 'Recargas de tarjeta' },
  { value: 'qr_deposit', label: 'Depósitos QR Bolivia' },
];

const TRANSFER_DIRECTIONS = [
  { value: 'all', label: 'Todas las direcciones' },
  { value: 'incoming', label: 'Recibidas' },
  { value: 'outgoing', label: 'Enviadas' },
  { value: 'internal', label: 'Internas' },
];

const TRANSFER_CURRENCIES = [
  { value: 'all', label: 'Todas las monedas' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
  { value: 'MXN', label: 'MXN' },
  { value: 'USDC', label: 'USDC' },
  { value: 'SOL', label: 'SOL' },
  { value: 'ETH', label: 'ETH' },
];

const TRANSFER_STATUSES = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'processing', label: 'Procesando' },
  { value: 'completed', label: 'Completada' },
  { value: 'failed', label: 'Fallida' },
  { value: 'cancelled', label: 'Cancelada' },
];

interface UnifiedTransferFilters {
  search: string;
  source: 'all' | 'bridge_transfer' | 'wallet_transaction' | 'liquidation_drain' | 'card_recharge' | 'qr_deposit';
  direction: 'all' | 'incoming' | 'outgoing' | 'internal';
  currency: string;
  status: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export default function TransactionsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  
  // Store hooks
  const {
    allTransfers,
    isLoadingUnified,
    unifiedError,
    lastUpdated,
    clearErrors,
    // Backend API method
    loadUnifiedTransactionsFromBackend,
    filteredTransfers,
    setSearchFilter,
    setSourceFilter,
    setDirectionFilter,
    setCurrencyFilter,
    setStatusFilter,
    setDateRangeFilter,
    clearFilters: clearStoreFilters,
    searchFilter,
    sourceFilter,
    directionFilter,
    currencyFilter,
    statusFilter,
    dateFromFilter,
    dateToFilter,
  } = useTransferHistoryStore();
  
  const { bridgeCustomerId } = useBridgeStore();
  const { virtualAccounts } = useVirtualAccountStore();
  
  // Local state
  const [showFilters, setShowFilters] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState<'from' | 'to' | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [displayedTransfers, setDisplayedTransfers] = useState<TransferDisplay[]>([]);
  const [hasLoadedInitially, setHasLoadedInitially] = useState(false);
  
  // Transaction details modal state
  const [selectedTransfer, setSelectedTransfer] = useState<TransferDisplay | null>(null);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  
  // Export modal state
  const [showExportModal, setShowExportModal] = useState(false);

  // Sync status state
  const [syncStatus, setSyncStatus] = useState<SyncStatusData>({
    isVisible: false,
    status: 'hidden',
    overallProgress: 0,
    progressItems: [],
    message: '',
  });

  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');

  // Load user transfers from BACKEND API
  const loadUserTransfers = useCallback(async (forceRefresh: boolean = false) => {
    console.log('🔄 Loading user transfers from backend...', user?.id, bridgeCustomerId, 'forceRefresh:', forceRefresh);
    if (!user?.id || !bridgeCustomerId) return;

    try {
      // STEP 1: Cargar transacciones del cache INMEDIATAMENTE para mostrar al usuario
      // Forzar carga para asegurar que obtenga 100 (no solo las 5 del home)
      console.log('📦 Loading transactions from cache...');
      const currentTransfers = useTransferHistoryStore.getState().allTransfers;

      // Si hay menos de 50 transacciones en cache, forzar recarga para obtener 100
      const needsFullLoad = currentTransfers.length < 50;
      await loadUnifiedTransactionsFromBackend(bridgeCustomerId, 100, needsFullLoad);

      const cachedTransfers = useTransferHistoryStore.getState().allTransfers;
      console.log(`✅ Loaded ${cachedTransfers.length} cached transfers`);

      // Marcar como cargado para mostrar la UI
      setHasLoadedInitially(true);

      // STEP 2: Verificar si es necesario sincronizar (solo si han pasado >1 hora o force refresh)
      const needsSync = await syncService.shouldSync(forceRefresh);

      if (!needsSync && !forceRefresh) {
        console.log('✨ Cache válido, no se requiere sincronización');
        return;
      }

      console.log('🔄 Starting background sync...');

      // STEP 3: Sincronizar en background si es necesario
      // Register progress callback to update UI in real-time
      const unsubscribe = syncService.onProgress((progress) => {
        setSyncStatus({
          isVisible: true,
          status: progress.stage === 'completed' ? 'completed' : progress.stage === 'error' ? 'error' : 'syncing',
          overallProgress: progress.percentage || 0,
          progressItems: [{
            type: 'transactions',
            completed: progress.current || Math.round((progress.percentage || 0)),
            total: progress.total || 100,
            status: progress.stage === 'completed' ? 'completed' : progress.stage === 'error' ? 'error' : 'syncing',
            message: progress.message
          }],
          message: progress.message,
        });
      });

      // Sync from backend API (with real-time progress) in background
      const syncResult = await syncService.syncAllTransactions(user.id, forceRefresh);

      // Unregister progress callback
      unsubscribe();

      if (syncResult.success) {
        console.log('✅ Background sync completado:', syncResult.stats);

        // STEP 4: Recargar transacciones actualizadas desde el backend
        await loadUnifiedTransactionsFromBackend(bridgeCustomerId, 100, true);

        const updatedTransfers = useTransferHistoryStore.getState().allTransfers;
        console.log(`✅ Successfully loaded ${updatedTransfers.length} updated transfers from backend`);
      } else {
        console.warn('⚠️ Background sync failed:', syncResult.error);
      }
    } catch (error: any) {
      console.error('❌ Error loading transfers from backend:', error);
      clearErrors();
      setHasLoadedInitially(true);
    }
  }, [user, bridgeCustomerId, loadUnifiedTransactionsFromBackend, clearErrors]);

  // Initial load - only run once when bridgeCustomerId becomes available
  useEffect(() => {
    if (bridgeCustomerId && !hasLoadedInitially) {
      loadUserTransfers();
    }
  }, [bridgeCustomerId]); // Only depend on bridgeCustomerId to prevent infinite loops

  // Paginate filtered transfers
  useEffect(() => {
    const transfers = filteredTransfers || [];
    const endIndex = (currentPage + 1) * ITEMS_PER_PAGE;
    setDisplayedTransfers(transfers.slice(0, endIndex));
  }, [filteredTransfers, currentPage]);

  // Refresh handler
  const onRefresh = useCallback(async () => {
    setHasLoadedInitially(false); // Allow reload on refresh
    await loadUserTransfers(true);
    setCurrentPage(0);
  }, [loadUserTransfers]);

  // Load more handler
  const loadMore = useCallback(() => {
    const transfers = filteredTransfers || [];
    const currentlyDisplayed = displayedTransfers.length;
    const hasMore = currentlyDisplayed < transfers.length;
    
    if (hasMore) {
      setCurrentPage(prev => prev + 1);
    }
  }, [filteredTransfers, displayedTransfers]);

  // Filter handlers
  const handleSearchChange = useCallback((text: string) => {
    setSearchFilter(text);
    setCurrentPage(0);
  }, [setSearchFilter]);

  const handleSourceChange = useCallback((source: 'all' | 'bridge_transfer' | 'wallet_transaction' | 'liquidation_drain' | 'card_recharge' | 'qr_deposit') => {
    setSourceFilter(source);
    setCurrentPage(0);
  }, [setSourceFilter]);

  const handleDirectionChange = useCallback((direction: 'all' | 'incoming' | 'outgoing' | 'internal') => {
    setDirectionFilter(direction);
    setCurrentPage(0);
  }, [setDirectionFilter]);

  const handleCurrencyChange = useCallback((currency: string) => {
    setCurrencyFilter(currency);
    setCurrentPage(0);
  }, [setCurrencyFilter]);

  const handleStatusChange = useCallback((status: string) => {
    setStatusFilter(status);
    setCurrentPage(0);
  }, [setStatusFilter]);

  const handleDateChange = useCallback((event: any, selectedDate?: Date) => {
    setShowDatePicker(null);
    
    if (selectedDate && showDatePicker) {
      if (showDatePicker === 'from') {
        setDateRangeFilter(selectedDate, dateToFilter);
      } else {
        setDateRangeFilter(dateFromFilter, selectedDate);
      }
      setCurrentPage(0);
    }
  }, [showDatePicker, dateFromFilter, dateToFilter, setDateRangeFilter]);

  const clearFilters = useCallback(() => {
    clearStoreFilters();
    setCurrentPage(0);
  }, [clearStoreFilters]);

  // Handle transfer item press
  const handleTransferPress = useCallback((transfer: TransferDisplay) => {
    setSelectedTransfer(transfer);
    setShowTransactionModal(true);
  }, []);

  // Render transfer item
  const renderTransferItem = useCallback(({ item }: { item: TransferDisplay }) => (
    <EnhancedTransferItem
      transfer={item}
      onPress={handleTransferPress}
      showBorder={false}
      style={{ marginHorizontal: 0, marginBottom: 1 }}
    />
  ), [handleTransferPress]);

  // Render empty state
  const renderEmptyState = () => {
    const hasFilters = searchFilter || sourceFilter !== 'all' || directionFilter !== 'all' || 
                      currencyFilter !== 'all' || statusFilter !== 'all' || dateFromFilter || dateToFilter;
    
    return (
      <View style={styles.emptyState}>
        <Ionicons name="receipt-outline" size={64} color={subtextColor} />
        <ThemedText style={[styles.emptyStateTitle, { color: textColor }]}>
          No hay transferencias
        </ThemedText>
        <ThemedText style={[styles.emptyStateDescription, { color: subtextColor }]}>
          {hasFilters
            ? 'No se encontraron transferencias con los filtros aplicados'
            : 'Aún no tienes transferencias registradas'}
        </ThemedText>
        {hasFilters && (
          <ThemedButton
            title="Limpiar filtros"
            type="outline"
            size="small"
            onPress={clearFilters}
            style={{ marginTop: 16 }}
          />
        )}
      </View>
    );
  };

  // Render load more footer
  const renderFooter = () => {
    const transfers = filteredTransfers || [];
    const hasMore = displayedTransfers.length < transfers.length;
    
    if (!hasMore) return null;
    
    return (
      <View style={styles.loadMoreFooter}>
        <ThemedButton
          title="Cargar más transferencias"
          type="outline"
          size="small"
          onPress={loadMore}
        />
      </View>
    );
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Transacciones</ThemedText>
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={styles.exportButton}
              onPress={() => setShowExportModal(true)}
            >
              <Ionicons 
                name="download-outline" 
                size={24} 
                color={tintColor} 
              />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.filterButton}
              onPress={() => setShowFilters(!showFilters)}
            >
              <Ionicons 
                name={showFilters ? "filter" : "filter-outline"} 
                size={24} 
                color={tintColor} 
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Filters */}
        {showFilters && (
          <View style={[styles.filtersContainer, { backgroundColor: cardColor, borderBottomColor: borderColor }]}>
            {/* Search */}
            <View style={styles.filterRow}>
              <View style={[styles.searchContainer, { borderColor, backgroundColor: backgroundColor }]}>
                <Ionicons name="search" size={20} color={subtextColor} />
                <TextInput
                  style={[styles.searchInput, { color: textColor }]}
                  placeholder="Buscar por descripción, monto o ID..."
                  placeholderTextColor={subtextColor}
                  value={searchFilter}
                  onChangeText={handleSearchChange}
                />
                {searchFilter ? (
                  <TouchableOpacity onPress={() => handleSearchChange('')}>
                    <Ionicons name="close-circle" size={20} color={subtextColor} />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            {/* Source filter */}
            <View style={styles.filterRow}>
              <View style={styles.filterGroup}>
                <ThemedText style={[styles.filterLabel, { color: subtextColor }]}>
                  Fuente:
                </ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.filterOptions}>
                    {TRANSFER_SOURCES.map(source => (
                      <TouchableOpacity
                        key={source.value}
                        style={[
                          styles.filterOption,
                          {
                            backgroundColor: sourceFilter === source.value ? tintColor : backgroundColor,
                            borderColor: sourceFilter === source.value ? tintColor : borderColor,
                          }
                        ]}
                        onPress={() => handleSourceChange(source.value as any)}
                      >
                        <ThemedText
                          style={[
                            styles.filterOptionText,
                            { color: sourceFilter === source.value ? '#fff' : textColor }
                          ]}
                        >
                          {source.label}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            </View>

            {/* Direction filter */}
            <View style={styles.filterRow}>
              <View style={styles.filterGroup}>
                <ThemedText style={[styles.filterLabel, { color: subtextColor }]}>
                  Dirección:
                </ThemedText>
                <View style={styles.filterOptions}>
                  {TRANSFER_DIRECTIONS.map(direction => (
                    <TouchableOpacity
                      key={direction.value}
                      style={[
                        styles.filterOption,
                        {
                          backgroundColor: directionFilter === direction.value ? tintColor : backgroundColor,
                          borderColor: directionFilter === direction.value ? tintColor : borderColor,
                        }
                      ]}
                      onPress={() => handleDirectionChange(direction.value as any)}
                    >
                      <ThemedText
                        style={[
                          styles.filterOptionText,
                          { color: directionFilter === direction.value ? '#fff' : textColor }
                        ]}
                      >
                        {direction.label}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Currency filter */}
            <View style={styles.filterRow}>
              <View style={styles.filterGroup}>
                <ThemedText style={[styles.filterLabel, { color: subtextColor }]}>
                  Moneda:
                </ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.filterOptions}>
                    {TRANSFER_CURRENCIES.map(currency => (
                      <TouchableOpacity
                        key={currency.value}
                        style={[
                          styles.filterOption,
                          {
                            backgroundColor: currencyFilter === currency.value ? tintColor : backgroundColor,
                            borderColor: currencyFilter === currency.value ? tintColor : borderColor,
                          }
                        ]}
                        onPress={() => handleCurrencyChange(currency.value)}
                      >
                        <ThemedText
                          style={[
                            styles.filterOptionText,
                            { color: currencyFilter === currency.value ? '#fff' : textColor }
                          ]}
                        >
                          {currency.label}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            </View>

            {/* Status filter */}
            <View style={styles.filterRow}>
              <View style={styles.filterGroup}>
                <ThemedText style={[styles.filterLabel, { color: subtextColor }]}>
                  Estado:
                </ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.filterOptions}>
                    {TRANSFER_STATUSES.map(status => (
                      <TouchableOpacity
                        key={status.value}
                        style={[
                          styles.filterOption,
                          {
                            backgroundColor: statusFilter === status.value ? tintColor : backgroundColor,
                            borderColor: statusFilter === status.value ? tintColor : borderColor,
                          }
                        ]}
                        onPress={() => handleStatusChange(status.value)}
                      >
                        <ThemedText
                          style={[
                            styles.filterOptionText,
                            { color: statusFilter === status.value ? '#fff' : textColor }
                          ]}
                        >
                          {status.label}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            </View>

            {/* Date filters */}
            <View style={styles.filterRow}>
              <View style={styles.dateFilters}>
                <TouchableOpacity
                  style={[styles.dateButton, { borderColor, backgroundColor }]}
                  onPress={() => setShowDatePicker('from')}
                >
                  <ThemedText style={[styles.dateButtonText, { color: textColor }]}>
                    {dateFromFilter 
                      ? `Desde: ${dateFromFilter.toLocaleDateString('es-ES')}`
                      : 'Fecha desde'
                    }
                  </ThemedText>
                  <Ionicons name="calendar-outline" size={16} color={subtextColor} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.dateButton, { borderColor, backgroundColor }]}
                  onPress={() => setShowDatePicker('to')}
                >
                  <ThemedText style={[styles.dateButtonText, { color: textColor }]}>
                    {dateToFilter 
                      ? `Hasta: ${dateToFilter.toLocaleDateString('es-ES')}`
                      : 'Fecha hasta'
                    }
                  </ThemedText>
                  <Ionicons name="calendar-outline" size={16} color={subtextColor} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Clear filters */}
            <View style={styles.filterRow}>
              <ThemedButton
                title="Limpiar filtros"
                type="outline"
                size="small"
                onPress={clearFilters}
                style={styles.clearFiltersButton}
              />
            </View>
          </View>
        )}

        {/* Transfer count */}
        {!isLoadingUnified && (
          <View style={[styles.countContainer, { backgroundColor: cardColor }]}>
            <ThemedText style={[styles.countText, { color: subtextColor }]}>
              {displayedTransfers.length > 0
                ? `${displayedTransfers.length} de ${filteredTransfers?.length || 0} transferencias`
                : 'No hay transferencias'
              }
            </ThemedText>
            {lastUpdated && (
              <ThemedText style={[styles.lastUpdatedText, { color: subtextColor }]}>
                Última actualización: {new Date(lastUpdated).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
              </ThemedText>
            )}
          </View>
        )}

        {/* Content */}
        {isLoadingUnified ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Cargando transferencias...
            </ThemedText>
          </View>
        ) : unifiedError ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={errorColor} />
            <ThemedText style={[styles.errorTitle, { color: errorColor }]}>
              Error al cargar
            </ThemedText>
            <ThemedText style={[styles.errorDescription, { color: subtextColor }]}>
              {unifiedError}
            </ThemedText>
            <ThemedButton
              title="Reintentar"
              onPress={() => {
                clearErrors();
                loadUserTransfers(true);
              }}
              style={styles.retryButton}
            />
          </View>
        ) : (
          <FlatList
            data={displayedTransfers}
            renderItem={renderTransferItem}
            keyExtractor={(item, index) => `${item.source}-${item.id}-${item.created_at}-${index}`}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            refreshControl={
              <RefreshControl
                refreshing={isLoadingUnified}
                onRefresh={onRefresh}
                tintColor={tintColor}
              />
            }
            ListEmptyComponent={renderEmptyState}
            ListFooterComponent={renderFooter}
            showsVerticalScrollIndicator={false}
            style={styles.transactionsList}
            contentContainerStyle={styles.transactionsListContent}
          />
        )}

        {/* Date Picker */}
        {showDatePicker && (
          <DateTimePicker
            value={
              showDatePicker === 'from' 
                ? dateFromFilter || new Date()
                : dateToFilter || new Date()
            }
            mode="date"
            display="default"
            onChange={handleDateChange}
            maximumDate={new Date()}
          />
        )}

        {/* Transaction Details Modal */}
        <TransactionDetailsModal
          visible={showTransactionModal}
          onClose={() => setShowTransactionModal(false)}
          transfer={selectedTransfer}
        />

        {/* Transfer Statement Export Modal */}
        <TransferStatementExport
          visible={showExportModal}
          onClose={() => setShowExportModal(false)}
          transfers={allTransfers}
        />

        {/* Sync Status Indicator */}
        <SyncStatusIndicator syncData={syncStatus} />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exportButton: {
    padding: 4,
  },
  filterButton: {
    padding: 4,
  },
  filtersContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  filterRow: {
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
  },
  filterGroup: {
    marginBottom: 8,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  filterOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  filterOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  filterOptionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  dateFilters: {
    flexDirection: 'row',
    gap: 12,
  },
  dateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  dateButtonText: {
    fontSize: 14,
  },
  clearFiltersButton: {
    alignSelf: 'flex-start',
  },
  countContainer: {
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  countText: {
    fontSize: 14,
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  errorDescription: {
    fontSize: 16,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
  },
  transactionsList: {
    flex: 1,
  },
  transactionsListContent: {
    padding: 20,
    paddingTop: 10,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 40,
    minHeight: 400,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  emptyStateDescription: {
    fontSize: 16,
    textAlign: 'center',
  },
  loadMoreFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  lastUpdatedText: {
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
});