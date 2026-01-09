import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { cryptoTransferService } from '../services/cryptoTransferService';
import { formatAmountDisplay } from '@/app/utils/formatters';
import {
  AddressValidationResult,
  BridgeTransferCurrency,
  BridgeTransferRequest,
  ExternalTransferParams,
  InternalTransferParams,
  Transfer,
  TransferAnalytics,
  TransferEstimation,
  TransferFees,
  TransferFeeQueryParams,
  TransferHistory,
  TransferLimits,
  TransferQueryOptions,
  TransferRecipient
} from '../types/TransferTypes';
import { useAuthStore } from './authStore';

// Transfer Store State
interface TransferState {
  // Transfers
  transfers: Transfer[];
  pendingTransfers: Transfer[];
  completedTransfers: Transfer[];
  selectedTransfer: Transfer | null;
  isLoadingTransfers: boolean;
  transfersError: string | null;
  
  // Transfer History
  transferHistory: TransferHistory | null;
  isLoadingHistory: boolean;
  historyError: string | null;
  
  // Transfer Creation
  isCreatingTransfer: boolean;
  createTransferError: string | null;
  lastCreatedTransfer: Transfer | null;
  
  // Fee Calculation
  calculatedFees: TransferFees | null;
  isCalculatingFees: boolean;
  feeCalculationError: string | null;
  
  // Address Validation
  addressValidation: AddressValidationResult | null;
  isValidatingAddress: boolean;
  validationError: string | null;
  
  // Recipients
  savedRecipients: TransferRecipient[];
  recentRecipients: TransferRecipient[];
  isLoadingRecipients: boolean;
  recipientsError: string | null;
  
  // Transfer Limits
  transferLimits: TransferLimits | null;
  isLoadingLimits: boolean;
  limitsError: string | null;
  
  // Analytics
  analytics: TransferAnalytics | null;
  isLoadingAnalytics: boolean;
  analyticsError: string | null;
  
  // Circuit Breaker
  circuitBreakerOpen: boolean;
  retryCount: number;
  
  // UI State
  showTransferModal: boolean;
  showRecipientModal: boolean;
  showHistoryModal: boolean;
  showFeesModal: boolean;
  
  // Sync State
  lastSyncAt: string | null;
  isSyncing: boolean;
  
  // Validation State
  lastValidationError: string | null;
}

// Transfer Store Actions
interface TransferActions {
  // Transfer Management
  loadTransfers: (customerId: string, options?: TransferQueryOptions) => Promise<void>;
  createTransfer: (request: BridgeTransferRequest) => Promise<boolean>;
  createInternalTransfer: (params: InternalTransferParams) => Promise<boolean>;
  createExternalTransfer: (params: ExternalTransferParams) => Promise<boolean>;
  updateTransfer: (transferId: string, updates: any) => Promise<boolean>;
  cancelTransfer: (transferId: string) => Promise<boolean>;
  
  // Transfer History
  loadTransferHistory: (customerId: string, options?: TransferQueryOptions) => Promise<void>;
  refreshTransferHistory: (customerId: string) => Promise<void>;
  
  // Fee Calculation
  calculateTransferFees: (params: TransferFeeQueryParams) => Promise<void>;
  estimateTransfer: (params: any) => Promise<TransferEstimation | null>;
  clearCalculatedFees: () => void;
  
  // Address Validation
  validateAddress: (address: string, paymentRail: string) => Promise<boolean>;
  clearAddressValidation: () => void;
  
  // Recipients Management
  loadSavedRecipients: () => Promise<void>;
  saveRecipient: (recipient: TransferRecipient) => Promise<boolean>;
  updateRecipient: (recipientId: string, updates: Partial<TransferRecipient>) => Promise<boolean>;
  deleteRecipient: (recipientId: string) => Promise<boolean>;
  addToRecentRecipients: (recipient: TransferRecipient) => void;
  
  // Transfer Limits
  loadTransferLimits: (customerId: string) => Promise<void>;
  checkTransferLimit: (amount: number, currency: BridgeTransferCurrency) => { allowed: boolean; reason?: string };
  
  // Analytics
  loadAnalytics: (customerId: string) => Promise<void>;
  
  // Local State Management
  setSelectedTransfer: (transfer: Transfer | null) => void;
  addTransfer: (transfer: Transfer) => void;
  updateTransferInStore: (transferId: string, updates: Partial<Transfer>) => void;
  removeTransfer: (transferId: string) => void;
  
  // Error Management
  clearTransfersError: () => void;
  clearHistoryError: () => void;
  clearCreateError: () => void;
  clearValidationError: () => void;
  clearAllErrors: () => void;
  
  // Circuit Breaker Management
  checkCircuitBreakerStatus: () => void;
  resetCircuitBreaker: () => void;
  
  // UI State Management
  setShowTransferModal: (show: boolean) => void;
  setShowRecipientModal: (show: boolean) => void;
  setShowHistoryModal: (show: boolean) => void;
  setShowFeesModal: (show: boolean) => void;
  
  // Advanced Operations
  syncAllTransfers: (customerId: string) => Promise<void>;
  getTransferSummary: () => { total: number; pending: number; completed: number; totalVolume: string };
  
  // Store Reset
  resetTransferStore: () => void;
}

// Combined Store Type
type TransferStore = TransferState & TransferActions;

// Initial State
const initialState: TransferState = {
  transfers: [],
  pendingTransfers: [],
  completedTransfers: [],
  selectedTransfer: null,
  isLoadingTransfers: false,
  transfersError: null,
  
  transferHistory: null,
  isLoadingHistory: false,
  historyError: null,
  
  isCreatingTransfer: false,
  createTransferError: null,
  lastCreatedTransfer: null,
  
  calculatedFees: null,
  isCalculatingFees: false,
  feeCalculationError: null,
  
  addressValidation: null,
  isValidatingAddress: false,
  validationError: null,
  
  savedRecipients: [],
  recentRecipients: [],
  isLoadingRecipients: false,
  recipientsError: null,
  
  transferLimits: null,
  isLoadingLimits: false,
  limitsError: null,
  
  analytics: null,
  isLoadingAnalytics: false,
  analyticsError: null,
  
  circuitBreakerOpen: false,
  retryCount: 0,
  
  showTransferModal: false,
  showRecipientModal: false,
  showHistoryModal: false,
  showFeesModal: false,
  
  lastSyncAt: null,
  isSyncing: false,
  
  lastValidationError: null,
};

// Transfer Store
export const useTransferStore = create<TransferStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Transfer Management
      loadTransfers: async (customerId: string, options: TransferQueryOptions = {}) => {
        set({ isLoadingTransfers: true, transfersError: null });
        
        try {
          console.log('💸 Loading transfers for customer:', customerId);
          
          const result = await cryptoTransferService.getTransfers({
            ...options,
            customerId,
          });
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Convert Bridge transfers to local format
            const localTransfers: Transfer[] = result.data.map(bridgeTransfer =>
              cryptoTransferService.convertToLocalFormat(bridgeTransfer, profileId)
            );
            
            // Separate by status
            const pending = localTransfers.filter(t => ['pending', 'processing'].includes(t.status));
            const completed = localTransfers.filter(t => ['completed'].includes(t.status));
            
            set({
              transfers: localTransfers,
              pendingTransfers: pending,
              completedTransfers: completed,
              isLoadingTransfers: false,
              lastSyncAt: new Date().toISOString(),
            });
            
            console.log(`✅ Loaded ${localTransfers.length} transfers`);
          } else {
            set({
              transfersError: result.error || 'Failed to load transfers',
              isLoadingTransfers: false,
            });
            
            console.error('❌ Failed to load transfers:', result.error);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            transfersError: errorMessage,
            isLoadingTransfers: false,
          });
          
          console.error('❌ Error loading transfers:', error);
        }
      },

      createTransfer: async (request: BridgeTransferRequest): Promise<boolean> => {
        set({ isCreatingTransfer: true, createTransferError: null });
        
        try {
          console.log('💸 Creating transfer:', request);
          
          const result = await cryptoTransferService.createTransfer(request);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Convert to local format and add to store
            const localTransfer = cryptoTransferService.convertToLocalFormat(result.data, profileId);
            
            set(state => ({
              transfers: [localTransfer, ...state.transfers],
              pendingTransfers: [localTransfer, ...state.pendingTransfers],
              lastCreatedTransfer: localTransfer,
              isCreatingTransfer: false,
              showTransferModal: false,
            }));
            
            console.log('✅ Transfer created successfully');
            return true;
          } else {
            set({
              createTransferError: result.error || 'Failed to create transfer',
              isCreatingTransfer: false,
            });
            
            console.error('❌ Failed to create transfer:', result.error);
            return false;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            createTransferError: errorMessage,
            isCreatingTransfer: false,
          });
          
          console.error('❌ Error creating transfer:', error);
          return false;
        }
      },

      createInternalTransfer: async (params: InternalTransferParams): Promise<boolean> => {
        try {
          console.log('💸 Creating internal transfer:', params);
          
          const result = await cryptoTransferService.transferBetweenCustomers(params);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            const localTransfer = cryptoTransferService.convertToLocalFormat(result.data, profileId);
            
            set(state => ({
              transfers: [localTransfer, ...state.transfers],
              pendingTransfers: [localTransfer, ...state.pendingTransfers],
              lastCreatedTransfer: localTransfer,
            }));
            
            // Add recipient to recent recipients if not already there
            const recipient: TransferRecipient = {
              id: params.toCustomerId,
              name: `Customer ${params.toCustomerId}`, // Would be fetched from user profile
              type: 'internal_user',
              customerId: params.toCustomerId,
              walletId: params.toWalletId,
              isVerified: true,
              lastUsed: new Date().toISOString(),
            };
            
            get().addToRecentRecipients(recipient);
            
            return true;
          }
          
          return false;
        } catch (error) {
          console.error('❌ Error creating internal transfer:', error);
          return false;
        }
      },

      createExternalTransfer: async (params: ExternalTransferParams): Promise<boolean> => {
        try {
          console.log('💸 Creating external transfer:', params);
          
          const result = await cryptoTransferService.transferToExternalWallet(params);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            const localTransfer = cryptoTransferService.convertToLocalFormat(result.data, profileId);
            
            set(state => ({
              transfers: [localTransfer, ...state.transfers],
              pendingTransfers: [localTransfer, ...state.pendingTransfers],
              lastCreatedTransfer: localTransfer,
            }));
            
            // Add recipient to recent recipients
            const recipient: TransferRecipient = {
              id: params.toAddress,
              name: `External Wallet (${params.toAddress.slice(0, 8)}...)`,
              type: 'external_address',
              address: params.toAddress,
              paymentRail: params.paymentRail,
              memo: params.memo,
              isVerified: false,
              lastUsed: new Date().toISOString(),
            };
            
            get().addToRecentRecipients(recipient);
            
            return true;
          }
          
          return false;
        } catch (error) {
          console.error('❌ Error creating external transfer:', error);
          return false;
        }
      },

      updateTransfer: async (transferId: string, updates: any): Promise<boolean> => {
        try {
          console.log('💸 Updating transfer:', { transferId, updates });
          
          const result = await cryptoTransferService.updateTransfer(transferId, updates);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            const updatedTransfer = cryptoTransferService.convertToLocalFormat(result.data, profileId);
            
            set(state => ({
              transfers: state.transfers.map(transfer =>
                transfer.bridgeTransferId === transferId ? updatedTransfer : transfer
              ),
              selectedTransfer: state.selectedTransfer?.bridgeTransferId === transferId 
                ? updatedTransfer 
                : state.selectedTransfer,
            }));
            
            console.log('✅ Transfer updated successfully');
            return true;
          }
          
          return false;
        } catch (error) {
          console.error('❌ Error updating transfer:', error);
          return false;
        }
      },

      cancelTransfer: async (transferId: string): Promise<boolean> => {
        try {
          console.log('💸 Cancelling transfer:', transferId);
          
          const result = await cryptoTransferService.cancelTransfer(transferId);
          
          if (result.success) {
            set(state => ({
              transfers: state.transfers.map(transfer =>
                transfer.bridgeTransferId === transferId 
                  ? { ...transfer, status: 'cancelled' }
                  : transfer
              ),
              pendingTransfers: state.pendingTransfers.filter(
                transfer => transfer.bridgeTransferId !== transferId
              ),
            }));
            
            console.log('✅ Transfer cancelled successfully');
            return true;
          }
          
          return false;
        } catch (error) {
          console.error('❌ Error cancelling transfer:', error);
          return false;
        }
      },

      // Transfer History
      loadTransferHistory: async (customerId: string, options: TransferQueryOptions = {}) => {
        set({ isLoadingHistory: true, historyError: null });
        
        try {
          console.log('💸 Loading transfer history for customer:', customerId);
          
          const result = await cryptoTransferService.getTransferHistory(customerId, options);
          
          if (result.success && result.data) {
            set({
              transferHistory: result.data,
              isLoadingHistory: false,
            });
            
            console.log(`✅ Loaded transfer history with ${result.data.totalCount} transfers`);
          } else {
            set({
              historyError: result.error || 'Failed to load transfer history',
              isLoadingHistory: false,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            historyError: errorMessage,
            isLoadingHistory: false,
          });
          
          console.error('❌ Error loading transfer history:', error);
        }
      },

      refreshTransferHistory: async (customerId: string): Promise<void> => {
        await get().loadTransferHistory(customerId);
      },

      // Fee Calculation
      calculateTransferFees: async (params: TransferFeeQueryParams) => {
        set({ isCalculatingFees: true, feeCalculationError: null });
        
        try {
          console.log('💸 Calculating transfer fees:', params);
          
          const result = await cryptoTransferService.getTransferFees(params);
          
          if (result.success && result.data) {
            set({
              calculatedFees: result.data,
              isCalculatingFees: false,
            });
            
            console.log('✅ Transfer fees calculated successfully');
          } else {
            set({
              feeCalculationError: result.error || 'Failed to calculate fees',
              isCalculatingFees: false,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            feeCalculationError: errorMessage,
            isCalculatingFees: false,
          });
          
          console.error('❌ Error calculating fees:', error);
        }
      },

      estimateTransfer: async (params: any): Promise<TransferEstimation | null> => {
        try {
          // This would calculate a full transfer estimation
          const feesResult = await cryptoTransferService.getTransferFees(params);
          
          if (feesResult.success && feesResult.data) {
            const estimation: TransferEstimation = {
              fromAmount: params.amount,
              toAmount: params.amount - parseFloat(feesResult.data.totalFee.amount),
              fees: feesResult.data,
              estimatedTime: '1-5 minutes', // Would be based on payment rail
              requiredConfirmations: 1, // Would be based on payment rail
            };
            
            return estimation;
          }
          
          return null;
        } catch (error) {
          console.error('❌ Error estimating transfer:', error);
          return null;
        }
      },

      clearCalculatedFees: () => {
        set({ calculatedFees: null, feeCalculationError: null });
      },

      // Address Validation
      validateAddress: async (address: string, paymentRail: string): Promise<boolean> => {
        set({ isValidatingAddress: true, validationError: null });
        
        try {
          console.log('💸 Validating address:', address, 'on', paymentRail);
          
          const result = await cryptoTransferService.validateDestinationAddress(address, paymentRail as any);
          
          if (result.success && result.data) {
            set({
              addressValidation: result.data,
              isValidatingAddress: false,
            });
            
            return result.data.valid;
          } else {
            set({
              validationError: result.error || 'Address validation failed',
              isValidatingAddress: false,
            });
            
            return false;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            validationError: errorMessage,
            isValidatingAddress: false,
          });
          
          console.error('❌ Error validating address:', error);
          return false;
        }
      },

      clearAddressValidation: () => {
        set({ addressValidation: null, validationError: null });
      },

      // Recipients Management
      loadSavedRecipients: async () => {
        set({ isLoadingRecipients: true, recipientsError: null });
        
        try {
          // This would load from local database or API
          // For now, we'll just clear loading state
          set({
            isLoadingRecipients: false,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            recipientsError: errorMessage,
            isLoadingRecipients: false,
          });
        }
      },

      saveRecipient: async (recipient: TransferRecipient): Promise<boolean> => {
        try {
          set(state => ({
            savedRecipients: [...state.savedRecipients, recipient],
          }));
          
          return true;
        } catch (error) {
          console.error('❌ Error saving recipient:', error);
          return false;
        }
      },

      updateRecipient: async (recipientId: string, updates: Partial<TransferRecipient>): Promise<boolean> => {
        try {
          set(state => ({
            savedRecipients: state.savedRecipients.map(recipient =>
              recipient.id === recipientId ? { ...recipient, ...updates } : recipient
            ),
          }));
          
          return true;
        } catch (error) {
          console.error('❌ Error updating recipient:', error);
          return false;
        }
      },

      deleteRecipient: async (recipientId: string): Promise<boolean> => {
        try {
          set(state => ({
            savedRecipients: state.savedRecipients.filter(recipient => recipient.id !== recipientId),
          }));
          
          return true;
        } catch (error) {
          console.error('❌ Error deleting recipient:', error);
          return false;
        }
      },

      addToRecentRecipients: (recipient: TransferRecipient) => {
        set(state => {
          // Remove if already exists and add to front
          const filtered = state.recentRecipients.filter(r => r.id !== recipient.id);
          return {
            recentRecipients: [recipient, ...filtered].slice(0, 10), // Keep only 10 recent
          };
        });
      },

      // Transfer Limits (mock implementation)
      loadTransferLimits: async (customerId: string) => {
        set({ isLoadingLimits: true, limitsError: null });
        
        try {
          // Mock transfer limits - would come from API
          const limits: TransferLimits = {
            daily: {
              amount: '10000',
              currency: 'usdc',
              remaining: '7500',
            },
            monthly: {
              amount: '100000',
              currency: 'usdc',
              remaining: '85000',
            },
            perTransaction: {
              min: '0.01',
              max: '5000',
              currency: 'usdc',
            },
            kycLevel: 'intermediate',
          };
          
          set({
            transferLimits: limits,
            isLoadingLimits: false,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            limitsError: errorMessage,
            isLoadingLimits: false,
          });
        }
      },

      checkTransferLimit: (amount: number, currency: BridgeTransferCurrency) => {
        const { transferLimits } = get();
        
        if (!transferLimits) {
          return { allowed: false, reason: 'Transfer limits not loaded' };
        }
        
        // Check per transaction limits
        const minAmount = parseFloat(transferLimits.perTransaction.min);
        const maxAmount = parseFloat(transferLimits.perTransaction.max);
        
        if (amount < minAmount) {
          return { 
            allowed: false, 
            reason: `Minimum transfer amount is ${minAmount} ${currency.toUpperCase()}` 
          };
        }
        
        if (amount > maxAmount) {
          return { 
            allowed: false, 
            reason: `Maximum transfer amount is ${maxAmount} ${currency.toUpperCase()}` 
          };
        }
        
        // Check daily limits
        const dailyRemaining = parseFloat(transferLimits.daily.remaining);
        if (amount > dailyRemaining) {
          return { 
            allowed: false, 
            reason: `Daily limit exceeded. Remaining: ${dailyRemaining} ${currency.toUpperCase()}` 
          };
        }
        
        return { allowed: true };
      },

      // Analytics (mock implementation)
      loadAnalytics: async (customerId: string) => {
        set({ isLoadingAnalytics: true, analyticsError: null });
        
        try {
          // Mock analytics - would come from API
          const analytics: TransferAnalytics = {
            dailyVolume: [],
            monthlyVolume: [],
            topRecipients: [],
            currencyBreakdown: [],
            railBreakdown: [],
          };
          
          set({
            analytics,
            isLoadingAnalytics: false,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            analyticsError: errorMessage,
            isLoadingAnalytics: false,
          });
        }
      },

      // Local State Management
      setSelectedTransfer: (transfer: Transfer | null) => {
        set({ selectedTransfer: transfer });
      },

      addTransfer: (transfer: Transfer) => {
        set(state => ({
          transfers: [transfer, ...state.transfers],
        }));
      },

      updateTransferInStore: (transferId: string, updates: Partial<Transfer>) => {
        set(state => ({
          transfers: state.transfers.map(transfer =>
            transfer.id === transferId ? { ...transfer, ...updates } : transfer
          ),
          selectedTransfer: state.selectedTransfer?.id === transferId
            ? { ...state.selectedTransfer, ...updates }
            : state.selectedTransfer,
        }));
      },

      removeTransfer: (transferId: string) => {
        set(state => ({
          transfers: state.transfers.filter(transfer => transfer.id !== transferId),
          selectedTransfer: state.selectedTransfer?.id === transferId
            ? null
            : state.selectedTransfer,
        }));
      },

      // Error Management
      clearTransfersError: () => set({ transfersError: null }),
      clearHistoryError: () => set({ historyError: null }),
      clearCreateError: () => set({ createTransferError: null }),
      clearValidationError: () => set({ validationError: null, lastValidationError: null }),
      clearAllErrors: () => set({ 
        transfersError: null,
        historyError: null,
        createTransferError: null,
        feeCalculationError: null,
        validationError: null,
        recipientsError: null,
        limitsError: null,
        analyticsError: null,
        lastValidationError: null,
      }),

      // Circuit Breaker Management
      checkCircuitBreakerStatus: () => {
        const status = cryptoTransferService.getCircuitBreakerStatus();
        set({ 
          circuitBreakerOpen: status.isOpen,
          retryCount: status.failures 
        });
      },

      resetCircuitBreaker: () => {
        cryptoTransferService.resetCircuitBreaker();
        set({ 
          circuitBreakerOpen: false,
          retryCount: 0 
        });
      },

      // UI State Management
      setShowTransferModal: (show: boolean) => set({ showTransferModal: show }),
      setShowRecipientModal: (show: boolean) => set({ showRecipientModal: show }),
      setShowHistoryModal: (show: boolean) => set({ showHistoryModal: show }),
      setShowFeesModal: (show: boolean) => set({ showFeesModal: show }),

      // Advanced Operations
      syncAllTransfers: async (customerId: string): Promise<void> => {
        set({ isSyncing: true });
        
        try {
          console.log('🔄 Syncing all transfers');
          
          // Load fresh data
          await get().loadTransfers(customerId);
          await get().loadTransferHistory(customerId);
          
          // Update sync timestamp
          set({
            lastSyncAt: new Date().toISOString(),
            isSyncing: false,
          });
          
          console.log('✅ All transfers synced successfully');
        } catch (error) {
          console.error('❌ Error syncing transfers:', error);
          set({ isSyncing: false });
        }
      },

      getTransferSummary: () => {
        const { transfers } = get();
        
        const total = transfers.length;
        const pending = transfers.filter(t => ['pending', 'processing'].includes(t.status)).length;
        const completed = transfers.filter(t => t.status === 'completed').length;
        
        const totalVolume = formatAmountDisplay(
          transfers
            .reduce((sum, transfer) => {
              return sum + parseFloat(transfer.amount);
            }, 0)
            .toString()
        );

        return { total, pending, completed, totalVolume };
      },

      // Store Reset
      resetTransferStore: () => set(initialState),
    }),
    {
      name: 'transfer-store',
      storage: createJSONStorage(() => queuedAsyncStorage),
      partialize: (state) => ({
        transfers: state.transfers.slice(0, 30), // Keep only latest 30 transfers (reduced from 50)
        savedRecipients: state.savedRecipients.slice(0, 10), // Limit saved recipients
        recentRecipients: state.recentRecipients.slice(0, 5), // Keep only 5 recent recipients
        transferLimits: state.transferLimits,
        lastSyncAt: state.lastSyncAt,
      }),
      // Add merge function to prevent loading state persistence
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as Partial<TransferStore>),
        // Reset all loading states on restore
        isLoadingTransfers: false,
        isLoadingHistory: false,
        isCreatingTransfer: false,
        isCalculatingFees: false,
        isValidatingAddress: false,
        isLoadingRecipients: false,
        isLoadingLimits: false,
        isLoadingAnalytics: false,
        isSyncing: false,
        // Clear UI states
        showTransferModal: false,
        showRecipientModal: false,
        showHistoryModal: false,
        showFeesModal: false,
      }),
    }
  )
);