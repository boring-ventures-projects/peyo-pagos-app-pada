import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { TransferSource, TransferDirection } from '../generated/prisma';

// Types for different transfer sources
export interface BridgeTransfer {
  id: string;
  source: 'bridge_transfer';
  bridgeTransferId: string;
  customerId: string;
  amount: string;
  currency: string;
  direction: 'incoming' | 'outgoing' | 'internal';
  source_payment_rail: string;
  destination_payment_rail: string;
  source_currency: string;
  destination_currency: string;
  state: string;
  created_at: string;
  updated_at: string;
  raw_data: any;
}

export interface QRTransaction {
  id: string;
  source: 'qr_deposit';
  customerId: string;
  walletId: string;
  amount: string;
  currency: string;
  initial_amount: string; // Amount in BOB
  final_amount: string; // Amount in USD
  exchange_rate: string;
  status: string;
  state: string;
  description: string;
  client_reference_id: string; // QR alias
  bridge_transaction_id?: string;
  bridge_raw_data?: any;
  receipt_data?: any;
  developer_fee?: string;
  gas_fee?: string;
  exchange_fee?: string;
  subtotal_amount?: string;
  created_at: string;
  updated_at: string;
  raw_data: any;
}

export interface WalletTransaction {
  id: string;
  source: 'wallet_transaction';
  bridgeTransactionId: string;
  walletId: string;
  amount: string;
  direction: 'incoming' | 'outgoing' | 'internal';
  developer_fee?: string;
  customerId: string;
  source_payment_rail?: string;
  source_currency?: string;
  destination_payment_rail?: string;
  destination_currency?: string;
  created_at: string;
  updated_at: string;
  raw_data: any;
}

export interface LiquidationDrain {
  id: string;
  source: 'liquidation_drain';
  bridgeLiquidationId: string;
  customerId: string;
  amount: string;
  currency: string;
  destination_address: string;
  chain: string;
  state: string;
  created_at: string;
  updated_at: string;
  raw_data: any;
}

export interface CardRechargeTransaction {
  id: string;
  source: 'card_recharge';
  profile_id: string;
  card_id: string;
  wallet_id: string;
  amount: string;
  currency: string;
  moon_invoice_id: string;
  bridge_wallet_id: string;
  bridge_transaction_id?: string;
  polygon_address: string;
  status: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  raw_data: any;
}

// Unified transfer type
export type UnifiedTransfer = BridgeTransfer | WalletTransaction | LiquidationDrain | QRTransaction | CardRechargeTransaction;

// Display format for UI
export interface TransferDisplay {
  id: string;
  source: 'bridge_transfer' | 'wallet_transaction' | 'wallet_transfer' | 'liquidation_drain' | 'qr_deposit' | 'card_recharge';
  amount: string;
  currency: string;
  description: string;
  counterparty: string;
  direction: 'incoming' | 'outgoing' | 'internal';
  sourceCurrency: string;
  destinationCurrency: string;
  status: string;
  statusText: string;
  formattedAmount: string;
  formattedDate: string;
  formattedTime: string;
  timeAgo: string;
  flagIcon: string;
  iconName: string;
  logoSource: 'peyo' | 'deposit' | 'withdrawal' | 'bridge' | 'qr_bolivia' | 'card_recharge';
  created_at: string;
  isCrossChain: boolean;
  positive: boolean;
  raw_data: any;
  metadata?: {
    chain?: string;
    transactionHash?: string;
    liquidationAddressId?: string;
    sourcePaymentRail?: string;
    destinationPaymentRail?: string;
    destinationCurrency?: string;
  };
}

export interface TransferHistoryFilters {
  source?: 'all' | 'bridge_transfer' | 'wallet_transaction' | 'liquidation_drain' | 'qr_deposit' | 'card_recharge';
  direction?: 'all' | 'incoming' | 'outgoing' | 'internal';
  currency?: 'all' | string;
  dateFrom?: Date;
  dateTo?: Date;
  status?: 'all' | string;
}

interface TransferHistoryState {
  // Raw data from different sources
  bridgeTransfers: BridgeTransfer[];
  walletTransactions: WalletTransaction[];
  liquidationDrains: LiquidationDrain[];
  qrTransactions: QRTransaction[];
  cardRechargeTransactions: CardRechargeTransaction[];

  // Unified and processed data
  unifiedTransfers: TransferDisplay[];
  filteredTransfers: TransferDisplay[];
  recentTransfers: TransferDisplay[]; // Last 5 for home screen
  allTransfers: TransferDisplay[]; // Alias for unifiedTransfers

  // Loading states
  isLoadingBridgeTransfers: boolean;
  isLoadingWalletTransactions: boolean;
  isLoadingLiquidationDrains: boolean;
  isLoadingQRTransactions: boolean;
  isLoadingCardRechargeTransactions: boolean;
  isLoadingUnified: boolean;

  // Error states
  bridgeTransfersError: string | null;
  walletTransactionsError: string | null;
  liquidationDrainsError: string | null;
  qrTransactionsError: string | null;
  cardRechargeTransactionsError: string | null;
  unifiedError: string | null;

  // Cache timestamps
  lastFetchedBridge: Date | null;
  lastFetchedWallets: Date | null;
  lastFetchedLiquidation: Date | null;
  lastFetchedQRTransactions: Date | null;
  lastFetchedCardRecharge: Date | null;
  lastUnifiedAt: Date | null;
  lastUpdated: Date | null;

  // Filters
  activeFilters: TransferHistoryFilters;
  searchFilter: string;
  sourceFilter: string;
  directionFilter: string;
  currencyFilter: string;
  statusFilter: string;
  dateFromFilter: Date | null;
  dateToFilter: Date | null;

  // Cache settings (5 minutes default)
  cacheValidityMs: number;

  // Actions - Backend API approach (uses /api/v1/transactions endpoint)
  loadUnifiedTransactionsFromBackend: (customerId: string, limit?: number, forceRefresh?: boolean) => Promise<void>;

  // Data processing
  applyFilters: (filters: TransferHistoryFilters) => void;
  clearFilters: () => void;

  // Filter setters
  setSearchFilter: (filter: string) => void;
  setSourceFilter: (filter: string) => void;
  setDirectionFilter: (filter: string) => void;
  setCurrencyFilter: (filter: string) => void;
  setStatusFilter: (filter: string) => void;
  setDateRangeFilter: (from: Date | null, to: Date | null) => void;

  // Utility methods
  isDataFresh: () => boolean;
  getTransfersBySource: (source: 'bridge_transfer' | 'wallet_transaction' | 'liquidation_drain' | 'qr_deposit' | 'card_recharge') => TransferDisplay[];
  clearAllData: () => void;
  clearErrors: () => void;

  // Helper methods
  deduplicateTransfers: (transfers: TransferDisplay[]) => TransferDisplay[];
  getCounterpartyFromPaymentRails: (sourceRail: string | undefined, destRail: string | undefined, direction: string) => string;
  formatStatus: (status: string) => string;
  getTimeAgo: (dateStr: string) => string;
  getFlagIcon: (sourceCurrency: string, destCurrency: string) => string;
  getChainIcon: (chain: string) => string;
  getTransferLogo: (source: 'bridge_transfer' | 'wallet_transaction' | 'liquidation_drain' | 'qr_deposit' | 'card_recharge', direction: 'incoming' | 'outgoing' | 'internal', metadata?: any) => 'peyo' | 'deposit' | 'withdrawal' | 'bridge' | 'qr_bolivia' | 'card_recharge';
  formatAmountES: (amount: string | number) => string;
}

export const useTransferHistoryStore = create<TransferHistoryState>()(
  persist(
    (set, get) => ({
      // Initial state
      bridgeTransfers: [],
      walletTransactions: [],
      liquidationDrains: [],
      qrTransactions: [],
      cardRechargeTransactions: [],
      unifiedTransfers: [],
      filteredTransfers: [],
      recentTransfers: [],
      allTransfers: [],

      // Loading states
      isLoadingBridgeTransfers: false,
      isLoadingWalletTransactions: false,
      isLoadingLiquidationDrains: false,
      isLoadingQRTransactions: false,
      isLoadingCardRechargeTransactions: false,
      isLoadingUnified: false,

      // Error states
      bridgeTransfersError: null,
      walletTransactionsError: null,
      liquidationDrainsError: null,
      qrTransactionsError: null,
      cardRechargeTransactionsError: null,
      unifiedError: null,

      // Cache timestamps
      lastFetchedBridge: null,
      lastFetchedWallets: null,
      lastFetchedLiquidation: null,
      lastFetchedQRTransactions: null,
      lastFetchedCardRecharge: null,
      lastUnifiedAt: null,
      lastUpdated: null,

      // Filters
      activeFilters: {
        source: 'all',
        direction: 'all',
        currency: 'all',
        status: 'all',
      },
      searchFilter: '',
      sourceFilter: 'all',
      directionFilter: 'all',
      currencyFilter: 'all',
      statusFilter: 'all',
      dateFromFilter: null,
      dateToFilter: null,

      // Cache validity: 5 minutes
      cacheValidityMs: 5 * 60 * 1000,

      // BACKEND API METHOD - Uses GET /api/v1/transactions
      loadUnifiedTransactionsFromBackend: async (customerId: string, limit: number = 100, forceRefresh: boolean = false) => {
        const state = get();
        const now = new Date();

        // Check if data is fresh (unless forcing refresh)
        if (!forceRefresh && state.lastUpdated && state.isDataFresh()) {
          console.log('🔄 Transaction data is fresh, skipping fetch');
          return;
        }

        set({ isLoadingUnified: true, unifiedError: null });

        try {
          console.log('🔄 Loading unified transactions from backend API...');

          // Get API base URL from environment
          const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_API_URL || 'http://192.168.1.12:3000';

          // Call backend endpoint GET /api/v1/transactions
          const url = new URL(`${API_BASE_URL}/api/v1/transactions`);
          url.searchParams.append('customerId', customerId);
          url.searchParams.append('limit', limit.toString());
          url.searchParams.append('type', 'all');
          url.searchParams.append('status', 'all');
          url.searchParams.append('sortBy', 'createdAt');
          url.searchParams.append('sortOrder', 'desc');

          const response = await fetch(url.toString(), {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          });

          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }

          const result = await response.json();

          if (result.success && result.data) {
            const backendTransactions = result.data.transactions;
            console.log(`✅ Loaded ${backendTransactions.length} transactions from backend API`);

            // Convert backend transactions to TransferDisplay format
            const transferDisplays: TransferDisplay[] = backendTransactions.map((tx: any) => {
              const amount = parseFloat(tx.amount || '0');
              let direction = tx.direction || 'outgoing';

              // 🚨 INTERNAL TRANSFER DIRECTION FIX
              // For internal transfers, calculate direction from viewing user's perspective
              // by comparing wallet_id (viewing user's wallet) with sender/recipient wallet IDs
              if (direction === 'internal' && tx.wallet_id) {
                if (tx.wallet_id === tx.recipient_wallet_id) {
                  // Viewing user is the recipient → show as incoming
                  direction = 'incoming';
                  console.log(`📥 Internal transfer ${tx.id}: User is RECIPIENT (${tx.wallet_id})`);
                } else if (tx.wallet_id === tx.sender_wallet_id) {
                  // Viewing user is the sender → show as outgoing
                  direction = 'outgoing';
                  console.log(`📤 Internal transfer ${tx.id}: User is SENDER (${tx.wallet_id})`);
                }
              }

              return {
                id: tx.id,
                source: tx.source,
                amount: tx.amount,
                currency: tx.currency,
                description: tx.description || `${tx.source} transaction`,
                counterparty: get().getCounterpartyFromPaymentRails(tx.metadata?.sourcePaymentRail, tx.metadata?.destinationPaymentRail, direction),
                direction,
                sourceCurrency: tx.metadata?.sourceCurrency || tx.currency,
                destinationCurrency: tx.metadata?.destinationCurrency || tx.currency,
                status: tx.status || 'completed',
                statusText: get().formatStatus(tx.status || 'completed'),
                // Amount with +/- sign based on direction (internal transfers already converted to incoming/outgoing above)
                formattedAmount: `${direction === 'incoming' ? '+' : '-'}${get().formatAmountES(Math.abs(amount))} ${tx.currency?.toUpperCase()}`,
                formattedDate: new Date(tx.createdAt).toLocaleDateString('es-ES'),
                formattedTime: new Date(tx.createdAt).toLocaleTimeString('es-ES'),
                timeAgo: get().getTimeAgo(tx.createdAt),
                flagIcon: get().getFlagIcon(tx.metadata?.sourceCurrency, tx.metadata?.destinationCurrency),
                iconName: direction === 'incoming' ? 'arrow-down-circle' : 'arrow-up-circle',
                logoSource: get().getTransferLogo(tx.source, direction, tx.metadata),
                created_at: tx.createdAt,
                isCrossChain: tx.metadata?.sourceCurrency !== tx.metadata?.destinationCurrency,
                positive: direction === 'incoming',
                raw_data: tx,
                metadata: tx.metadata,
              };
            });

            set({
              unifiedTransfers: transferDisplays,
              allTransfers: transferDisplays,
              filteredTransfers: transferDisplays,
              recentTransfers: transferDisplays.slice(0, 5),
              lastUnifiedAt: now,
              lastUpdated: now
            });

            // Apply current filters
            get().applyFilters(get().activeFilters);

            console.log(`✅ Successfully processed ${transferDisplays.length} unified transfers`);
          } else {
            console.log('📝 No transactions from backend');
            set({ unifiedError: result.error || 'No transactions found' });
          }
        } catch (error) {
          console.error('❌ Error loading from backend API:', error);
          set({ unifiedError: error instanceof Error ? error.message : 'Unknown error' });
        } finally {
          set({ isLoadingUnified: false });
        }
      },

      // Apply filters to unified transfers
      applyFilters: (filters: TransferHistoryFilters) => {
        const state = get();
        let filtered = [...state.unifiedTransfers];

        console.log(`🔍 Applying filters to ${filtered.length} transfers:`, filters);

        // Apply search filter
        if (state.searchFilter) {
          const searchTerm = state.searchFilter.toLowerCase();
          filtered = filtered.filter(t =>
            t.description.toLowerCase().includes(searchTerm) ||
            t.counterparty.toLowerCase().includes(searchTerm) ||
            t.amount.toLowerCase().includes(searchTerm) ||
            t.currency.toLowerCase().includes(searchTerm) ||
            t.id.toLowerCase().includes(searchTerm)
          );
          console.log(`🔍 After search filter: ${filtered.length} transfers`);
        }

        // Apply source filter
        if (filters.source && filters.source !== 'all') {
          filtered = filtered.filter(t => t.source === filters.source);
          console.log(`🔍 After source filter (${filters.source}): ${filtered.length} transfers`);
        }

        // Apply direction filter
        if (filters.direction && filters.direction !== 'all') {
          filtered = filtered.filter(t => t.direction === filters.direction);
          console.log(`🔍 After direction filter (${filters.direction}): ${filtered.length} transfers`);
        }

        // Apply currency filter
        if (filters.currency && filters.currency !== 'all') {
          filtered = filtered.filter(t =>
            t.currency === filters.currency ||
            t.sourceCurrency === filters.currency ||
            t.destinationCurrency === filters.currency
          );
          console.log(`🔍 After currency filter (${filters.currency}): ${filtered.length} transfers`);
        }

        // Apply date filters
        if (filters.dateFrom) {
          filtered = filtered.filter(t => new Date(t.created_at) >= filters.dateFrom!);
          console.log(`🔍 After date from filter: ${filtered.length} transfers`);
        }

        if (filters.dateTo) {
          const endDate = new Date(filters.dateTo);
          endDate.setHours(23, 59, 59, 999); // End of day
          filtered = filtered.filter(t => new Date(t.created_at) <= endDate);
          console.log(`🔍 After date to filter: ${filtered.length} transfers`);
        }

        // Apply status filter
        if (filters.status && filters.status !== 'all') {
          filtered = filtered.filter(t => t.status === filters.status);
          console.log(`🔍 After status filter (${filters.status}): ${filtered.length} transfers`);
        }

        console.log(`🔍 Final filtered results: ${filtered.length} transfers`);

        set({
          activeFilters: filters,
          filteredTransfers: filtered
        });
      },

      clearFilters: () => {
        const state = get();
        set({
          activeFilters: {
            source: 'all',
            direction: 'all',
            currency: 'all',
            status: 'all',
          },
          searchFilter: '',
          sourceFilter: 'all',
          directionFilter: 'all',
          currencyFilter: 'all',
          statusFilter: 'all',
          dateFromFilter: null,
          dateToFilter: null,
          filteredTransfers: state.unifiedTransfers
        });
      },

      // Filter setters
      setSearchFilter: (filter: string) => {
        const state = get();
        set({ searchFilter: filter });

        // Apply search filter to current transfers
        let filtered = [...state.unifiedTransfers];
        if (filter) {
          const searchTerm = filter.toLowerCase();
          filtered = filtered.filter(t =>
            t.description.toLowerCase().includes(searchTerm) ||
            t.counterparty.toLowerCase().includes(searchTerm) ||
            t.amount.toLowerCase().includes(searchTerm) ||
            t.currency.toLowerCase().includes(searchTerm) ||
            t.id.toLowerCase().includes(searchTerm)
          );
        }

        // Apply other active filters
        state.applyFilters({
          ...state.activeFilters,
          source: state.sourceFilter as any,
          direction: state.directionFilter as any,
          currency: state.currencyFilter,
          status: state.statusFilter,
          dateFrom: state.dateFromFilter || undefined,
          dateTo: state.dateToFilter || undefined
        });
      },

      setSourceFilter: (filter: string) => {
        const state = get();
        set({ sourceFilter: filter });
        state.applyFilters({
          ...state.activeFilters,
          source: filter as any,
          direction: state.directionFilter as any,
          currency: state.currencyFilter,
          status: state.statusFilter,
          dateFrom: state.dateFromFilter || undefined,
          dateTo: state.dateToFilter || undefined
        });
      },

      setDirectionFilter: (filter: string) => {
        const state = get();
        set({ directionFilter: filter });
        state.applyFilters({
          ...state.activeFilters,
          source: state.sourceFilter as any,
          direction: filter as any,
          currency: state.currencyFilter,
          status: state.statusFilter,
          dateFrom: state.dateFromFilter || undefined,
          dateTo: state.dateToFilter || undefined
        });
      },

      setCurrencyFilter: (filter: string) => {
        const state = get();
        set({ currencyFilter: filter });
        state.applyFilters({
          ...state.activeFilters,
          source: state.sourceFilter as any,
          direction: state.directionFilter as any,
          currency: filter,
          status: state.statusFilter,
          dateFrom: state.dateFromFilter || undefined,
          dateTo: state.dateToFilter || undefined
        });
      },

      setStatusFilter: (filter: string) => {
        const state = get();
        set({ statusFilter: filter });
        state.applyFilters({
          ...state.activeFilters,
          source: state.sourceFilter as any,
          direction: state.directionFilter as any,
          currency: state.currencyFilter,
          status: filter,
          dateFrom: state.dateFromFilter || undefined,
          dateTo: state.dateToFilter || undefined
        });
      },

      setDateRangeFilter: (from: Date | null, to: Date | null) => {
        const state = get();
        set({ dateFromFilter: from, dateToFilter: to });
        state.applyFilters({
          ...state.activeFilters,
          source: state.sourceFilter as any,
          direction: state.directionFilter as any,
          currency: state.currencyFilter,
          status: state.statusFilter,
          dateFrom: from || undefined,
          dateTo: to || undefined
        });
      },

      isDataFresh: () => {
        const state = get();
        const now = new Date().getTime();

        // Check if lastUpdated exists and is recent
        if (!state.lastUpdated || !(state.lastUpdated instanceof Date)) {
          return false;
        }

        const isFresh = (now - state.lastUpdated.getTime()) < state.cacheValidityMs;

        console.log('🔍 Data freshness check:', {
          isFresh,
          lastUpdated: state.lastUpdated,
          cacheValidityMs: state.cacheValidityMs,
        });

        return isFresh;
      },

      getTransfersBySource: (source) => {
        const state = get();
        return state.unifiedTransfers.filter(t => t.source === source);
      },

      clearAllData: () => {
        set({
          bridgeTransfers: [],
          walletTransactions: [],
          liquidationDrains: [],
          qrTransactions: [],
          cardRechargeTransactions: [],
          unifiedTransfers: [],
          filteredTransfers: [],
          recentTransfers: [],
          lastFetchedBridge: null,
          lastFetchedWallets: null,
          lastFetchedLiquidation: null,
          lastFetchedQRTransactions: null,
          lastFetchedCardRecharge: null,
          lastUnifiedAt: null,
          lastUpdated: null,
        });
      },

      clearErrors: () => {
        set({
          bridgeTransfersError: null,
          walletTransactionsError: null,
          liquidationDrainsError: null,
          qrTransactionsError: null,
          cardRechargeTransactionsError: null,
          unifiedError: null,
        });
      },

      // Helper methods for formatting
      deduplicateTransfers: (transfers: TransferDisplay[]): TransferDisplay[] => {
        console.log(`🔄 Deduplicating ${transfers.length} transfers...`);

        // Group card recharge transactions by their bridge_transaction_id
        const cardRechargesByBridgeId = new Map<string, TransferDisplay>();
        const cardRechargeIds = new Set<string>();

        transfers.forEach(tx => {
          if (tx.source === 'card_recharge') {
            cardRechargeIds.add(tx.id);
            // Look for bridge_transaction_id in raw_data
            const bridgeTransactionId = tx.raw_data?.bridge_transaction_id;
            if (bridgeTransactionId) {
              cardRechargesByBridgeId.set(bridgeTransactionId, tx);
            }
          }
        });

        // Filter out Bridge/wallet transactions that are related to card recharges
        const deduplicated = transfers.filter(tx => {
          // Always keep card recharge transactions
          if (tx.source === 'card_recharge') {
            return true;
          }

          // For Bridge/wallet transactions, check if they're related to a card recharge
          if (tx.source === 'bridge_transfer' || tx.source === 'wallet_transaction') {
            // If this transaction's ID matches a bridge_transaction_id from a card recharge, hide it
            if (cardRechargesByBridgeId.has(tx.id)) {
              console.log(`🔄 Hiding Bridge/wallet transaction ${tx.id} - related to card recharge`);
              return false;
            }

            // Also check by bridge_transaction_id from raw_data
            const bridgeTransactionId = tx.raw_data?.bridge_transaction_id;
            if (bridgeTransactionId && cardRechargesByBridgeId.has(bridgeTransactionId)) {
              console.log(`🔄 Hiding Bridge/wallet transaction ${tx.id} - same bridge_transaction_id as card recharge`);
              return false;
            }
          }

          // Keep all other transactions
          return true;
        });

        console.log(`✅ Deduplication complete: ${transfers.length} → ${deduplicated.length} transfers`);
        return deduplicated;
      },

      getCounterpartyFromPaymentRails: (sourceRail: string | undefined, destRail: string | undefined, direction: string): string => {
        // Helper para capitalizar nombres de blockchain y payment rails
        const capitalizePaymentRail = (name: string): string => {
          const railNames: { [key: string]: string } = {
            // Blockchains
            'solana': 'Solana',
            'ethereum': 'Ethereum',
            'polygon': 'Polygon',
            'base': 'Base',
            'arbitrum': 'Arbitrum',
            'optimism': 'Optimism',
            'avalanche': 'Avalanche',
            'avalanche_c_chain': 'Avalanche',
            'stellar': 'Stellar',
            'bitcoin': 'Bitcoin',
            // Traditional payment rails
            'ach': 'USA',
            'sepa': 'Europa',
            'wire': 'Internacional',
            'mxn_spei': 'México',
            'spei': 'México',
          };
          return railNames[name.toLowerCase()] || name.charAt(0).toUpperCase() + name.slice(1);
        };

        // 🚨 Handle internal P2P transfers (Peyo-to-Peyo)
        if (direction === 'internal') {
          return 'Transferencia Peyo → Peyo (Interno)';
        }

        if (direction === 'incoming') {
          // Depósitos externos de blockchain
          if (sourceRail && !sourceRail.includes('bridge') && !sourceRail.includes('wallet')) {
            const railName = capitalizePaymentRail(sourceRail);
            // Para blockchains y países
            if (['Solana', 'Ethereum', 'Polygon', 'Base', 'Arbitrum', 'Optimism', 'Avalanche', 'Stellar', 'Bitcoin'].includes(railName)) {
              return `Depósito desde ${railName}`;
            }
            // Para países (USA, Europa, México)
            return `Depósito desde ${railName}`;
          }
          if (sourceRail?.includes('ach')) return 'Depósito desde USA';
          if (sourceRail?.includes('card')) return 'Depósito con tarjeta';
          if (sourceRail?.includes('wire')) return 'Transferencia Internacional';
          if (sourceRail?.includes('sepa')) return 'Depósito desde Europa';
          if (sourceRail?.includes('spei') || sourceRail?.includes('mxn')) return 'Depósito desde México';
          if (sourceRail?.includes('wallet')) return 'Depósito';
          if (sourceRail?.includes('crypto')) return 'Depósito cripto';
          return 'Depósito';
        } else {
          // Retiros a blockchain específica o país
          if (destRail && !destRail.includes('bridge') && !destRail.includes('wallet')) {
            const railName = capitalizePaymentRail(destRail);
            // Para blockchains y países
            if (['Solana', 'Ethereum', 'Polygon', 'Base', 'Arbitrum', 'Optimism', 'Avalanche', 'Stellar', 'Bitcoin'].includes(railName)) {
              return `Retiro a ${railName}`;
            }
            // Para países (USA, Europa, México)
            return `Retiro a ${railName}`;
          }
          if (destRail?.includes('ach')) return 'Retiro a USA';
          if (destRail?.includes('card')) return 'Pago con tarjeta';
          if (destRail?.includes('wire')) return 'Retiro Internacional';
          if (destRail?.includes('sepa')) return 'Retiro a Europa';
          if (destRail?.includes('spei') || destRail?.includes('mxn')) return 'Retiro a México';
          if (destRail?.includes('wallet')) return 'Retiro';
          if (destRail?.includes('crypto')) return 'Retiro cripto';
          return 'Retiro';
        }
      },

      formatStatus: (status: string): string => {
        const statusMap: { [key: string]: string } = {
          'completed': 'Completada',
          'pending': 'Pendiente',
          'processing': 'Procesando',
          'failed': 'Fallida',
          'cancelled': 'Cancelada',
          'payment_processed': 'Pago procesado',
          'active': 'Activo',
          'inactive': 'Inactivo'
        };
        return statusMap[status] || status;
      },

      getTimeAgo: (dateStr: string): string => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

        if (diffInMinutes < 1) return 'Ahora';
        if (diffInMinutes < 60) return `${diffInMinutes}min`;

        const diffInHours = Math.floor(diffInMinutes / 60);
        if (diffInHours < 24) return `${diffInHours}h`;

        const diffInDays = Math.floor(diffInHours / 24);
        if (diffInDays < 7) return `${diffInDays}d`;

        const diffInWeeks = Math.floor(diffInDays / 7);
        if (diffInWeeks < 4) return `${diffInWeeks}sem`;

        return new Date(dateStr).toLocaleDateString('es-ES');
      },

      getFlagIcon: (sourceCurrency: string, destCurrency: string): string => {
        const currencyFlags: { [key: string]: string } = {
          'USD': '🇺🇸',
          'EUR': '🇪🇺',
          'MXN': '🇲🇽',
          'USDC': '💎',
          'USDT': '💰',
          'BTC': '₿',
          'ETH': '⟠',
          'SOL': '☀️'
        };

        const sourceFlag = currencyFlags[sourceCurrency?.toUpperCase() || 'USD'];
        const destFlag = currencyFlags[destCurrency?.toUpperCase() || 'USD'];

        if (sourceFlag && destFlag && sourceFlag !== destFlag) {
          return `${sourceFlag}${destFlag}`;
        }

        return sourceFlag || destFlag || '💱';
      },

      getChainIcon: (chain: string): string => {
        const chainIcons: { [key: string]: string } = {
          'solana': '☀️',
          'ethereum': '⟠',
          'base': '🔵',
          'polygon': '🟣',
          'bitcoin': '₿'
        };
        return chainIcons[chain?.toLowerCase() || 'ethereum'] || '⛓️';
      },

      getTransferLogo: (source: 'bridge_transfer' | 'wallet_transaction' | 'wallet_transfer' | 'liquidation_drain' | 'qr_deposit' | 'card_recharge', direction: 'incoming' | 'outgoing' | 'internal', metadata?: any): 'peyo' | 'deposit' | 'withdrawal' | 'bridge' | 'qr_bolivia' | 'card_recharge' => {
        // Check for card recharge metadata in bridge transfers
        if (source === 'bridge_transfer' && metadata?.type === 'automatic_card_recharge') {
          return 'card_recharge';
        }

        // For wallet_transaction, wallet_transfer (legacy), and bridge_transfer, check payment rails to determine if external blockchain
        if (source === 'wallet_transaction' || source === 'wallet_transfer' || source === 'bridge_transfer') {
          const rail = direction === 'outgoing'
            ? metadata?.destinationPaymentRail
            : metadata?.sourcePaymentRail;

          // If payment rail is a blockchain (not bridge_wallet or internal), use blockchain logo
          if (rail && !rail.includes('bridge') && !rail.includes('wallet') && !rail.includes('ach') && !rail.includes('wire') && !rail.includes('sepa') && !rail.includes('spei')) {
            // It's a blockchain transfer - use blockchain-specific logo
            // EnhancedTransferItem will handle showing the actual blockchain logo
            return direction === 'incoming' ? 'deposit' : 'withdrawal';
          }
        }

        switch (source) {
          case 'wallet_transaction':
          case 'wallet_transfer': // Legacy support for old data
            return 'peyo';
          case 'liquidation_drain':
            return 'withdrawal';
          case 'bridge_transfer':
            return direction === 'incoming' ? 'deposit' : 'peyo';
          case 'qr_deposit':
            return 'qr_bolivia';
          case 'card_recharge':
            return 'card_recharge';
          default:
            return 'peyo';
        }
      },

      /**
       * Formatea montos con formato estándar de Peyo:
       * - Punto (.) como separador decimal
       * - Coma (,) como separador de miles
       * - 1 decimal si el número original no tiene decimales (ej: 4 → 4.0)
       * - 2 decimales si el número original tiene 1 decimal (ej: 4.5 → 4.50)
       * - Máximo 3 decimales si el número original tiene 2+ decimales (ej: 4.567 → 4.567)
       */
      formatAmountES: (amount: string | number): string => {
        const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;

        if (isNaN(numAmount)) return '0,0';

        // Detectar cuántos decimales tiene el número original
        const amountStr = typeof amount === 'string' ? amount : amount.toString();
        let originalDecimals = 0;

        if (amountStr.includes('.')) {
          const decimalPart = amountStr.split('.')[1];
          // Contar solo los decimales significativos (sin ceros finales)
          const significantDecimals = decimalPart.replace(/0+$/, '');
          originalDecimals = significantDecimals.length;
        }

        // Determinar cantidad de decimales a mostrar
        let decimalsToShow = 1; // Default: 1 decimal
        if (originalDecimals === 1) {
          decimalsToShow = 2; // 1 decimal original → mostrar 2
        } else if (originalDecimals >= 2) {
          decimalsToShow = 3; // 2+ decimales originales → mostrar máximo 3
        }

        // Formatear el número
        const absAmount = Math.abs(numAmount);
        const parts = absAmount.toFixed(decimalsToShow).split('.');

        // Agregar separador de miles (coma)
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');

        // Unir con punto como separador decimal
        return parts.join('.');
      },
    }),
    {
      name: 'transfer-history-storage',
      storage: createJSONStorage(() => queuedAsyncStorage),
      partialize: (state) => ({
        // Persist only the processed data, not loading states or errors
        unifiedTransfers: state.unifiedTransfers,
        filteredTransfers: state.filteredTransfers,
        recentTransfers: state.recentTransfers,
        // Convert dates to ISO strings for serialization
        lastUpdated: state.lastUpdated ? state.lastUpdated.toISOString() : null,
        lastUnifiedAt: state.lastUnifiedAt ? state.lastUnifiedAt.toISOString() : null,
        activeFilters: state.activeFilters,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Convert ISO strings back to Date objects
          if (typeof state.lastUpdated === 'string') {
            state.lastUpdated = new Date(state.lastUpdated);
          }
          if (typeof state.lastUnifiedAt === 'string') {
            state.lastUnifiedAt = new Date(state.lastUnifiedAt);
          }
        }
      },
    }
  )
);
