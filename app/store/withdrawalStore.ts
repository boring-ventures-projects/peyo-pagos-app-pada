import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
// Removed unused SPEI endorsement flow; backend handles this automatically
import { withdrawalService } from '../services/withdrawalService';
import {
  BankAccount,
  BankWithdrawalParams,
  CryptoAddress,
  CryptoWithdrawalParams,
  Withdrawal,
  WithdrawalAnalytics,
  WithdrawalEstimation,
  WithdrawalFees,
  WithdrawalHistory,
  WithdrawalLimits,
  WithdrawalMethod,
  WithdrawalMethodType,
  WithdrawalQueryOptions,
  WithdrawalRequest,
  WithdrawalValidationResult
} from '../types/WithdrawalTypes';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { handleBridgeError } from '../utils/bridgeErrorTranslator';
import { useAuthStore } from './authStore';

// Withdrawal Store State
interface WithdrawalState {
  // Withdrawals
  withdrawals: Withdrawal[];
  pendingWithdrawals: Withdrawal[];
  completedWithdrawals: Withdrawal[];
  selectedWithdrawal: Withdrawal | null;
  isLoadingWithdrawals: boolean;
  withdrawalsError: string | null;
  
  // Withdrawal History
  withdrawalHistory: WithdrawalHistory | null;
  isLoadingHistory: boolean;
  historyError: string | null;
  
  // Withdrawal Creation
  isCreatingWithdrawal: boolean;
  createWithdrawalError: string | null;
  lastCreatedWithdrawal: Withdrawal | null;
  
  // Available Methods
  availableMethods: WithdrawalMethod[];
  isLoadingMethods: boolean;
  methodsError: string | null;
  
  // Fee Calculation
  calculatedFees: WithdrawalFees | null;
  isCalculatingFees: boolean;
  feeCalculationError: string | null;
  
  // Withdrawal Estimation
  estimation: WithdrawalEstimation | null;
  isEstimating: boolean;
  estimationError: string | null;
  
  // Withdrawal Limits
  withdrawalLimits: Partial<Record<WithdrawalMethodType, WithdrawalLimits>>;
  isLoadingLimits: boolean;
  limitsError: string | null;
  
  // Validation
  validationResult: WithdrawalValidationResult | null;
  isValidating: boolean;
  validationError: string | null;
  
  // Bank Accounts
  savedBankAccounts: BankAccount[];
  isLoadingBankAccounts: boolean;
  bankAccountsError: string | null;
  
  // Crypto Addresses
  savedCryptoAddresses: CryptoAddress[];
  isLoadingCryptoAddresses: boolean;
  cryptoAddressesError: string | null;
  
  // Analytics
  analytics: WithdrawalAnalytics | null;
  isLoadingAnalytics: boolean;
  analyticsError: string | null;
  
  // Circuit Breaker
  circuitBreakerOpen: boolean;
  retryCount: number;
  
  // UI State
  showWithdrawalModal: boolean;
  showMethodSelectionModal: boolean;
  showBankAccountModal: boolean;
  showCryptoAddressModal: boolean;
  showEstimationModal: boolean;
  selectedMethodType: WithdrawalMethodType | null;
  
  // Sync State
  lastSyncAt: string | null;
  isSyncing: boolean;
  
  // Validation State
  lastValidationError: string | null;
}

// Withdrawal Store Actions
interface WithdrawalActions {
  // Withdrawal Management
  loadWithdrawals: (customerId: string, options?: WithdrawalQueryOptions) => Promise<void>;
  createWithdrawal: (customerId: string, walletId: string, request: WithdrawalRequest) => Promise<boolean>;
  createBankWithdrawal: (params: BankWithdrawalParams) => Promise<boolean>;
  createCryptoWithdrawal: (params: CryptoWithdrawalParams) => Promise<boolean>;
  cancelWithdrawal: (withdrawalId: string) => Promise<boolean>;
  
  // Withdrawal History
  loadWithdrawalHistory: (customerId: string, options?: WithdrawalQueryOptions) => Promise<void>;
  refreshWithdrawalHistory: (customerId: string) => Promise<void>;
  
  // Available Methods
  loadAvailableMethods: (customerId: string) => Promise<void>;
  refreshMethods: (customerId: string) => Promise<void>;
  
  // Fee Calculation & Estimation
  calculateWithdrawalFees: (method: WithdrawalMethodType, amount: number, sourceCurrency: string, destinationCurrency?: string) => Promise<void>;
  estimateWithdrawal: (method: WithdrawalMethodType, amount: number, sourceCurrency: string, destinationCurrency?: string) => Promise<void>;
  clearCalculatedFees: () => void;
  clearEstimation: () => void;
  
  // Withdrawal Limits
  loadWithdrawalLimits: (customerId: string, method: WithdrawalMethodType) => Promise<void>;
  checkWithdrawalLimit: (method: WithdrawalMethodType, amount: number) => { allowed: boolean; reason?: string };
  
  // Validation
  validateWithdrawal: (customerId: string, walletId: string, request: WithdrawalRequest) => Promise<boolean>;
  clearValidation: () => void;
  
  // Bank Accounts Management
  loadSavedBankAccounts: () => Promise<void>;
  saveBankAccount: (account: BankAccount) => Promise<{ success: boolean; bridgeExternalAccountId?: string; error?: string }>;
  updateBankAccount: (accountId: string, updates: Partial<BankAccount>) => Promise<boolean>;
  deleteBankAccount: (accountId: string) => Promise<boolean>;
  setDefaultBankAccount: (accountId: string) => Promise<boolean>;
  
  // Crypto Addresses Management
  loadSavedCryptoAddresses: () => Promise<void>;
  saveCryptoAddress: (address: CryptoAddress) => Promise<boolean>;
  updateCryptoAddress: (addressId: string, updates: Partial<CryptoAddress>) => Promise<boolean>;
  deleteCryptoAddress: (addressId: string) => Promise<boolean>;
  
  // Analytics
  loadAnalytics: (customerId: string) => Promise<void>;
  
  // Local State Management
  setSelectedWithdrawal: (withdrawal: Withdrawal | null) => void;
  addWithdrawal: (withdrawal: Withdrawal) => void;
  updateWithdrawalInStore: (withdrawalId: string, updates: Partial<Withdrawal>) => void;
  removeWithdrawal: (withdrawalId: string) => void;
  
  // Error Management
  clearWithdrawalsError: () => void;
  clearHistoryError: () => void;
  clearCreateError: () => void;
  clearMethodsError: () => void;
  clearValidationError: () => void;
  clearAllErrors: () => void;
  
  // Circuit Breaker Management
  checkCircuitBreakerStatus: () => void;
  resetCircuitBreaker: () => void;
  
  // UI State Management
  setShowWithdrawalModal: (show: boolean) => void;
  setShowMethodSelectionModal: (show: boolean) => void;
  setShowBankAccountModal: (show: boolean) => void;
  setShowCryptoAddressModal: (show: boolean) => void;
  setShowEstimationModal: (show: boolean) => void;
  setSelectedMethodType: (method: WithdrawalMethodType | null) => void;
  
  // Advanced Operations
  syncAllWithdrawals: (customerId: string) => Promise<void>;
  getWithdrawalSummary: () => { total: number; pending: number; completed: number; totalAmount: string };
  
  // Store Reset
  resetWithdrawalStore: () => void;
}

// Combined Store Type
type WithdrawalStore = WithdrawalState & WithdrawalActions;

// Initial State
const initialState: WithdrawalState = {
  withdrawals: [],
  pendingWithdrawals: [],
  completedWithdrawals: [],
  selectedWithdrawal: null,
  isLoadingWithdrawals: false,
  withdrawalsError: null,
  
  withdrawalHistory: null,
  isLoadingHistory: false,
  historyError: null,
  
  isCreatingWithdrawal: false,
  createWithdrawalError: null,
  lastCreatedWithdrawal: null,
  
  availableMethods: [],
  isLoadingMethods: false,
  methodsError: null,
  
  calculatedFees: null,
  isCalculatingFees: false,
  feeCalculationError: null,
  
  estimation: null,
  isEstimating: false,
  estimationError: null,
  
  withdrawalLimits: {},
  isLoadingLimits: false,
  limitsError: null,
  
  validationResult: null,
  isValidating: false,
  validationError: null,
  
  savedBankAccounts: [],
  isLoadingBankAccounts: false,
  bankAccountsError: null,
  
  savedCryptoAddresses: [],
  isLoadingCryptoAddresses: false,
  cryptoAddressesError: null,
  
  analytics: null,
  isLoadingAnalytics: false,
  analyticsError: null,
  
  circuitBreakerOpen: false,
  retryCount: 0,
  
  showWithdrawalModal: false,
  showMethodSelectionModal: false,
  showBankAccountModal: false,
  showCryptoAddressModal: false,
  showEstimationModal: false,
  selectedMethodType: null,
  
  lastSyncAt: null,
  isSyncing: false,
  
  lastValidationError: null,
};

// Withdrawal Store
export const useWithdrawalStore = create<WithdrawalStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Withdrawal Management
      loadWithdrawals: async (customerId: string, options: WithdrawalQueryOptions = {}) => {
        set({ isLoadingWithdrawals: true, withdrawalsError: null });
        
        try {
          console.log('💸 Loading withdrawals for customer:', customerId);
          
          const result = await withdrawalService.getWithdrawalHistory(customerId, options);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Convert Bridge transfers to local withdrawals
            const localWithdrawals: Withdrawal[] = result.data.map(bridgeTransfer =>
              withdrawalService.convertToLocalFormat(bridgeTransfer, profileId)
            );
            
            // Separate by status
            const pending = localWithdrawals.filter(w => 
              ['pending', 'awaiting_funds', 'processing', 'payment_submitted'].includes(w.status)
            );
            const completed = localWithdrawals.filter(w => 
              ['completed', 'payment_processed'].includes(w.status)
            );
            
            set({
              withdrawals: localWithdrawals,
              pendingWithdrawals: pending,
              completedWithdrawals: completed,
              isLoadingWithdrawals: false,
              lastSyncAt: new Date().toISOString(),
            });
            
            console.log(`✅ Loaded ${localWithdrawals.length} withdrawals`);
          } else {
            set({
              withdrawalsError: result.error || 'Failed to load withdrawals',
              isLoadingWithdrawals: false,
            });
            
            console.error('❌ Failed to load withdrawals:', result.error);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            withdrawalsError: errorMessage,
            isLoadingWithdrawals: false,
          });
          
          console.error('❌ Error loading withdrawals:', error);
        }
      },

      createWithdrawal: async (customerId: string, walletId: string, request: WithdrawalRequest): Promise<boolean> => {
        set({ isCreatingWithdrawal: true, createWithdrawalError: null });
        
        try {
          console.log('💸 Creating withdrawal:', request);
          
          // Validate first
          const isValid = await get().validateWithdrawal(customerId, walletId, request);
          if (!isValid) {
            set({ isCreatingWithdrawal: false });
            return false;
          }
          
          let result;
          
          if (request.methodType === 'bank_transfer') {
            const bankParams: BankWithdrawalParams = {
              customerId,
              sourceWalletId: walletId,
              amount: request.amount,
              sourceCurrency: request.sourceCurrency,
              destinationCurrency: request.destinationCurrency as 'usd' | 'eur' | 'mxn' | 'brl',
              bankAccount: request.destination as BankAccount,
              description: request.description,
              memo: request.memo,
            };
            result = await withdrawalService.withdrawToBank(bankParams);
          } else if (request.methodType === 'crypto') {
            const cryptoParams: CryptoWithdrawalParams = {
              customerId,
              sourceWalletId: walletId,
              amount: request.amount,
              currency: request.sourceCurrency,
              destination: request.destination as CryptoAddress,
              description: request.description,
              memo: request.memo,
            };
            result = await withdrawalService.withdrawToCrypto(cryptoParams);
          } else {
            throw new Error(`Unsupported withdrawal method: ${request.methodType}`);
          }
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Convert to local format and add to store
            const localWithdrawal = withdrawalService.convertToLocalFormat(result.data, profileId);
            
            set(state => ({
              withdrawals: [localWithdrawal, ...state.withdrawals],
              pendingWithdrawals: [localWithdrawal, ...state.pendingWithdrawals],
              lastCreatedWithdrawal: localWithdrawal,
              isCreatingWithdrawal: false,
              showWithdrawalModal: false,
            }));
            
            console.log('✅ Withdrawal created successfully');
            return true;
          } else {
            set({
              createWithdrawalError: result.error || 'Failed to create withdrawal',
              isCreatingWithdrawal: false,
            });
            
            console.error('❌ Failed to create withdrawal:', result.error);
            return false;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            createWithdrawalError: errorMessage,
            isCreatingWithdrawal: false,
          });
          
          console.error('❌ Error creating withdrawal:', error);
          return false;
        }
      },

      createBankWithdrawal: async (params: BankWithdrawalParams): Promise<boolean> => {
        try {
          const request: WithdrawalRequest = {
            methodType: 'bank_transfer',
            amount: params.amount,
            sourceCurrency: params.sourceCurrency,
            destinationCurrency: params.destinationCurrency,
            destination: params.bankAccount,
            description: params.description,
            memo: params.memo,
          };
          
          return await get().createWithdrawal(params.customerId, params.sourceWalletId, request);
        } catch (error) {
          console.error('❌ Error creating bank withdrawal:', error);
          return false;
        }
      },

      createCryptoWithdrawal: async (params: CryptoWithdrawalParams): Promise<boolean> => {
        try {
          const request: WithdrawalRequest = {
            methodType: 'crypto',
            amount: params.amount,
            sourceCurrency: params.currency,
            destination: params.destination,
            description: params.description,
            memo: params.memo,
          };
          
          return await get().createWithdrawal(params.customerId, params.sourceWalletId, request);
        } catch (error) {
          console.error('❌ Error creating crypto withdrawal:', error);
          return false;
        }
      },

      cancelWithdrawal: async (withdrawalId: string): Promise<boolean> => {
        try {
          console.log('💸 Cancelling withdrawal:', withdrawalId);
          
          const result = await withdrawalService.cancelWithdrawal(withdrawalId);
          
          if (result.success) {
            set(state => ({
              withdrawals: state.withdrawals.map(withdrawal =>
                withdrawal.bridgeTransferId === withdrawalId 
                  ? { ...withdrawal, status: 'cancelled' }
                  : withdrawal
              ),
              pendingWithdrawals: state.pendingWithdrawals.filter(
                withdrawal => withdrawal.bridgeTransferId !== withdrawalId
              ),
            }));
            
            console.log('✅ Withdrawal cancelled successfully');
            return true;
          }
          
          return false;
        } catch (error) {
          console.error('❌ Error cancelling withdrawal:', error);
          return false;
        }
      },

      // Withdrawal History
      loadWithdrawalHistory: async (customerId: string, options: WithdrawalQueryOptions = {}) => {
        set({ isLoadingHistory: true, historyError: null });
        
        try {
          console.log('💸 Loading withdrawal history for customer:', customerId);
          
          const result = await withdrawalService.getWithdrawalHistory(customerId, options);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            const withdrawals = result.data.map(transfer => 
              withdrawalService.convertToLocalFormat(transfer, profileId)
            );

            const summary = {
              totalWithdrawn: withdrawals
                .filter(w => w.status === 'completed')
                .reduce((sum, w) => sum + parseFloat(w.amount), 0)
                .toFixed(6),
              totalFees: withdrawals
                .reduce((sum, w) => sum + parseFloat(w.fees.totalFee.amount), 0)
                .toFixed(6),
              withdrawalCount: withdrawals.length,
              averageAmount: withdrawals.length > 0 
                ? (withdrawals.reduce((sum, w) => sum + parseFloat(w.amount), 0) / withdrawals.length).toFixed(6)
                : '0',
              mostUsedMethod: 'bank_transfer' as WithdrawalMethodType, // Would be calculated
              mostUsedCurrency: 'usd' as any, // Would be calculated
            };

            const history: WithdrawalHistory = {
              withdrawals,
              totalCount: withdrawals.length,
              hasMore: (options.limit || 50) === withdrawals.length,
              summary,
            };
            
            set({
              withdrawalHistory: history,
              isLoadingHistory: false,
            });
            
            console.log(`✅ Loaded withdrawal history with ${withdrawals.length} withdrawals`);
          } else {
            set({
              historyError: result.error || 'Failed to load withdrawal history',
              isLoadingHistory: false,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            historyError: errorMessage,
            isLoadingHistory: false,
          });
          
          console.error('❌ Error loading withdrawal history:', error);
        }
      },

      refreshWithdrawalHistory: async (customerId: string): Promise<void> => {
        await get().loadWithdrawalHistory(customerId);
      },

      // Available Methods
      loadAvailableMethods: async (customerId: string) => {
        set({ isLoadingMethods: true, methodsError: null });
        
        try {
          console.log('💸 Loading available withdrawal methods for customer:', customerId);
          
          const result = await withdrawalService.getAvailableWithdrawalMethods(customerId);
          
          if (result.success && result.data) {
            set({
              availableMethods: result.data,
              isLoadingMethods: false,
            });
            
            console.log(`✅ Loaded ${result.data.length} available withdrawal methods`);
          } else {
            set({
              methodsError: result.error || 'Failed to load withdrawal methods',
              isLoadingMethods: false,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            methodsError: errorMessage,
            isLoadingMethods: false,
          });
          
          console.error('❌ Error loading withdrawal methods:', error);
        }
      },

      refreshMethods: async (customerId: string): Promise<void> => {
        await get().loadAvailableMethods(customerId);
      },

      // Fee Calculation & Estimation
      calculateWithdrawalFees: async (
        method: WithdrawalMethodType, 
        amount: number, 
        sourceCurrency: string, 
        destinationCurrency?: string
      ) => {
        set({ isCalculatingFees: true, feeCalculationError: null });
        
        try {
          console.log('💸 Calculating withdrawal fees:', { method, amount, sourceCurrency, destinationCurrency });
          
          const result = await withdrawalService.getWithdrawalFees(method, amount, sourceCurrency, destinationCurrency);
          
          if (result.success && result.data) {
            set({
              calculatedFees: result.data,
              isCalculatingFees: false,
            });
            
            console.log('✅ Withdrawal fees calculated successfully');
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

      estimateWithdrawal: async (
        method: WithdrawalMethodType, 
        amount: number, 
        sourceCurrency: string, 
        destinationCurrency?: string
      ) => {
        set({ isEstimating: true, estimationError: null });
        
        try {
          console.log('💸 Estimating withdrawal:', { method, amount, sourceCurrency, destinationCurrency });
          
          const result = await withdrawalService.estimateWithdrawal(method, amount, sourceCurrency, destinationCurrency);
          
          if (result.success && result.data) {
            set({
              estimation: result.data,
              isEstimating: false,
            });
            
            console.log('✅ Withdrawal estimated successfully');
          } else {
            set({
              estimationError: result.error || 'Failed to estimate withdrawal',
              isEstimating: false,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            estimationError: errorMessage,
            isEstimating: false,
          });
          
          console.error('❌ Error estimating withdrawal:', error);
        }
      },

      clearCalculatedFees: () => {
        set({ calculatedFees: null, feeCalculationError: null });
      },

      clearEstimation: () => {
        set({ estimation: null, estimationError: null });
      },

      // Withdrawal Limits
      loadWithdrawalLimits: async (customerId: string, method: WithdrawalMethodType) => {
        set({ isLoadingLimits: true, limitsError: null });
        
        try {
          console.log('💸 Loading withdrawal limits for customer:', customerId, 'method:', method);
          
          const result = await withdrawalService.getWithdrawalLimits(customerId, method);
          
          if (result.success && result.data) {
            set(state => ({
              withdrawalLimits: {
                ...state.withdrawalLimits,
                [method]: result.data!,
              },
              isLoadingLimits: false,
            }));
            
            console.log('✅ Withdrawal limits loaded successfully');
          } else {
            set({
              limitsError: result.error || 'Failed to load withdrawal limits',
              isLoadingLimits: false,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            limitsError: errorMessage,
            isLoadingLimits: false,
          });
          
          console.error('❌ Error loading withdrawal limits:', error);
        }
      },

      checkWithdrawalLimit: (method: WithdrawalMethodType, amount: number) => {
        const { withdrawalLimits } = get();
        const limits = withdrawalLimits?.[method];
        
        if (!limits) {
          return { allowed: false, reason: 'Withdrawal limits not loaded' };
        }
        
        const minAmount = parseFloat(limits.minimum.amount);
        const maxAmount = parseFloat(limits.maximum.amount);
        const dailyRemaining = parseFloat(limits.daily.remaining);
        const monthlyRemaining = parseFloat(limits.monthly.remaining);
        
        if (amount < minAmount) {
          return { 
            allowed: false, 
            reason: `Minimum withdrawal amount is ${minAmount} ${limits.minimum.currency.toUpperCase()}` 
          };
        }
        
        if (amount > maxAmount) {
          return { 
            allowed: false, 
            reason: `Maximum withdrawal amount is ${maxAmount} ${limits.maximum.currency.toUpperCase()}` 
          };
        }
        
        if (amount > dailyRemaining) {
          return { 
            allowed: false, 
            reason: `Daily limit exceeded. Remaining: ${dailyRemaining} ${limits.daily.currency.toUpperCase()}` 
          };
        }
        
        if (amount > monthlyRemaining) {
          return { 
            allowed: false, 
            reason: `Monthly limit exceeded. Remaining: ${monthlyRemaining} ${limits.monthly.currency.toUpperCase()}` 
          };
        }
        
        return { allowed: true };
      },

      // Validation
      validateWithdrawal: async (customerId: string, walletId: string, request: WithdrawalRequest): Promise<boolean> => {
        set({ isValidating: true, validationError: null });
        
        try {
          console.log('💸 Validating withdrawal:', request);
          
          const result = await withdrawalService.validateWithdrawal(customerId, walletId, request);
          
          if (result.success && result.data) {
            set({
              validationResult: {
                ...result.data,
                canProceed: result.data.valid,
              },
              isValidating: false,
              lastValidationError: result.data.valid ? null : result.data.errors.join(', '),
            });
            
            return result.data.valid;
          } else {
            set({
              validationError: result.error || 'Validation failed',
              lastValidationError: result.error || 'Validation failed',
              isValidating: false,
            });
            
            return false;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            validationError: errorMessage,
            lastValidationError: errorMessage,
            isValidating: false,
          });
          
          console.error('❌ Error validating withdrawal:', error);
          return false;
        }
      },

      clearValidation: () => {
        set({ validationResult: null, validationError: null, lastValidationError: null });
      },

      // Bank Accounts Management
      loadSavedBankAccounts: async () => {
        set({ isLoadingBankAccounts: true, bankAccountsError: null });
        try {
          const { supabase } = await import('@/app/services/supabaseClient');
          const { user } = useAuthStore.getState();
          if (!user?.id) throw new Error('User not authenticated');

          // Get user profile with email
          const { data: profileRow, error: profileError } = await supabase
            .from('profiles')
            .select('id, email')
            .eq('userId', user.id)
            .single();

          if (profileError || !profileRow) throw new Error('Profile not found');
          if (!profileRow.email) throw new Error('Profile email not found');

          // Use backend API to list accounts with Bridge sync
          const { backendExternalAccountService } = await import('@/app/services/backendExternalAccountService');
          const result = await backendExternalAccountService.list({
            email: profileRow.email,
            syncWithBridge: true,
            status: 'active',
          });

          if (!result.success) {
            throw new Error(result.error?.message || 'Error al cargar cuentas bancarias');
          }

          // Map backend response to BankAccount format
          const mapped: BankAccount[] = (result.data || []).map((account) => ({
            id: account.bridgeExternalAccountId,
            accountNumber: account.lastFour ? `****${account.lastFour}` : '',
            routingNumber: account.routingNumber || undefined,
            accountType: 'checking', // Default for now
            bankName: account.bankName || '',
            beneficiaryName: account.accountOwnerName || '',
            currency: (account.currency?.toLowerCase() || 'usd') as 'usd' | 'eur' | 'mxn',
            isVerified: account.isActive,
          }));

          set({ savedBankAccounts: mapped, isLoadingBankAccounts: false });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          console.error('[Withdrawal Store] Load bank accounts error:', error);
          set({ bankAccountsError: errorMessage, isLoadingBankAccounts: false });
        }
      },

      saveBankAccount: async (account: BankAccount): Promise<{ success: boolean; bridgeExternalAccountId?: string; error?: string }> => {
        try {
          const { user } = useAuthStore.getState();
          const { supabase } = await import('@/app/services/supabaseClient');

          if (!user?.id) {
            throw new Error('User not authenticated');
          }

          // Get user profile with email
          const { data: profileRow, error: profileError } = await supabase
            .from('profiles')
            .select('id, email')
            .eq('userId', user.id)
            .single();

          if (profileError || !profileRow) {
            throw new Error('Profile not found');
          }

          if (!profileRow.email) {
            throw new Error('Profile email not found');
          }

          const currency = (account.currency || 'usd').toLowerCase() as 'usd' | 'eur' | 'mxn';

          console.log('💳 [Withdrawal Store] Saving bank account:', { currency, hasPayload: !!(account as any).bridgePayload });

          // Check if we have a pre-built Bridge payload from the form
          if (!(account as any).bridgePayload) {
            throw new Error('Bridge payload is required. Please use the account creation form.');
          }

          const bridgePayload = (account as any).bridgePayload;

          // Use backend API to create external account
          const { backendExternalAccountService } = await import('@/app/services/backendExternalAccountService');
          const result = await backendExternalAccountService.create({
            email: profileRow.email,
            currency: bridgePayload.currency || currency,
            bank_name: bridgePayload.bank_name,
            account_owner_name: bridgePayload.account_owner_name,
            account_type: bridgePayload.account_type,
            account: bridgePayload.account,
            iban: bridgePayload.iban,
            clabe: bridgePayload.clabe,
            account_owner_type: bridgePayload.account_owner_type,
            first_name: bridgePayload.first_name,
            last_name: bridgePayload.last_name,
            business_name: bridgePayload.business_name,
            address: bridgePayload.address,
            account_name: bridgePayload.account_name,
            sepa_reference: bridgePayload.sepa_reference,
          });

          if (!result.success) {
            // Backend handles SPEI endorsement automatically
            // Translate the error to user-friendly Spanish
            const { handleBridgeError } = await import('@/app/utils/bridgeErrorTranslator');
            const translatedError = handleBridgeError(result.error, result.error?.details);
            throw new Error(translatedError);
          }

          console.log('✅ [Withdrawal Store] External account created successfully:', result.data?.bridgeExternalAccountId);

          // Reload accounts to get the new one
          await get().loadSavedBankAccounts();

          return {
            success: true,
            bridgeExternalAccountId: result.data!.bridgeExternalAccountId,
          };
        } catch (error) {
          console.error('❌ [Withdrawal Store] Error saving bank account:', error);

          // If it's already an Error with a message, use it directly (already translated)
          // Otherwise translate it
          let translatedError: string;
          if (error instanceof Error && error.message) {
            // Already translated from the throw above
            translatedError = error.message;
          } else {
            // Unexpected error format, translate it
            const { handleBridgeError } = await import('@/app/utils/bridgeErrorTranslator');
            translatedError = handleBridgeError(error, null);
          }

          set({ bankAccountsError: translatedError });

          return {
            success: false,
            error: translatedError,
          };
        }
      },

      updateBankAccount: async (accountId: string, updates: Partial<BankAccount>): Promise<boolean> => {
        try {
          set(state => ({
            savedBankAccounts: state.savedBankAccounts.map(account =>
              account.id === accountId ? { ...account, ...updates } : account
            ),
          }));

          return true;
        } catch (error) {
          console.error('❌ Error updating bank account:', error);
          return false;
        }
      },

      deleteBankAccount: async (accountId: string): Promise<boolean> => {
        try {
          set(state => ({
            savedBankAccounts: state.savedBankAccounts.filter(account => account.id !== accountId),
          }));

          return true;
        } catch (error) {
          console.error('❌ Error deleting bank account:', error);
          return false;
        }
      },

      setDefaultBankAccount: async (accountId: string): Promise<boolean> => {
        try {
          set(state => ({
            savedBankAccounts: state.savedBankAccounts.map(account => ({
              ...account,
              isDefault: account.id === accountId,
            })),
          }));

          return true;
        } catch (error) {
          console.error('❌ Error setting default bank account:', error);
          return false;
        }
      },

      initializeBankAccounts: async (): Promise<void> => {
        // This is now a no-op since loadSavedBankAccounts handles everything
        await get().loadSavedBankAccounts();
      },

      // Crypto Addresses Management
      loadSavedCryptoAddresses: async () => {
        set({ isLoadingCryptoAddresses: true, cryptoAddressesError: null });
        
        try {
          // This would load from local database or API
          // For now, we'll just clear loading state
          set({ isLoadingCryptoAddresses: false });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            cryptoAddressesError: errorMessage,
            isLoadingCryptoAddresses: false,
          });
        }
      },

      saveCryptoAddress: async (address: CryptoAddress): Promise<boolean> => {
        try {
          set(state => ({
            savedCryptoAddresses: [...state.savedCryptoAddresses, address],
          }));
          
          return true;
        } catch (error) {
          console.error('❌ Error saving crypto address:', error);
          return false;
        }
      },

      updateCryptoAddress: async (addressId: string, updates: Partial<CryptoAddress>): Promise<boolean> => {
        try {
          set(state => ({
            savedCryptoAddresses: state.savedCryptoAddresses.map(address =>
              address.address === addressId ? { ...address, ...updates } : address
            ),
          }));
          
          return true;
        } catch (error) {
          console.error('❌ Error updating crypto address:', error);
          return false;
        }
      },

      deleteCryptoAddress: async (addressId: string): Promise<boolean> => {
        try {
          set(state => ({
            savedCryptoAddresses: state.savedCryptoAddresses.filter(address => address.address !== addressId),
          }));
          
          return true;
        } catch (error) {
          console.error('❌ Error deleting crypto address:', error);
          return false;
        }
      },

      // Analytics (mock implementation)
      loadAnalytics: async (customerId: string) => {
        set({ isLoadingAnalytics: true, analyticsError: null });
        
        try {
          // Mock analytics - would come from API
          const analytics: WithdrawalAnalytics = {
            dailyVolume: [],
            monthlyVolume: [],
            methodBreakdown: [],
            currencyBreakdown: [],
            feeAnalysis: {
              totalFees: '0',
              averageFeePercent: 0,
              feesByMethod: {
                bank_transfer: '0',
                crypto: '0',
                debit_card: '0',
                wire_transfer: '0',
                sepa: '0',
                ach: '0',
                spei: '0',
                pix: '0',
              },
            },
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
      setSelectedWithdrawal: (withdrawal: Withdrawal | null) => {
        set({ selectedWithdrawal: withdrawal });
      },

      addWithdrawal: (withdrawal: Withdrawal) => {
        set(state => ({
          withdrawals: [withdrawal, ...state.withdrawals],
        }));
      },

      updateWithdrawalInStore: (withdrawalId: string, updates: Partial<Withdrawal>) => {
        set(state => ({
          withdrawals: state.withdrawals.map(withdrawal =>
            withdrawal.id === withdrawalId ? { ...withdrawal, ...updates } : withdrawal
          ),
          selectedWithdrawal: state.selectedWithdrawal?.id === withdrawalId
            ? { ...state.selectedWithdrawal, ...updates }
            : state.selectedWithdrawal,
        }));
      },

      removeWithdrawal: (withdrawalId: string) => {
        set(state => ({
          withdrawals: state.withdrawals.filter(withdrawal => withdrawal.id !== withdrawalId),
          selectedWithdrawal: state.selectedWithdrawal?.id === withdrawalId
            ? null
            : state.selectedWithdrawal,
        }));
      },

      // Error Management
      clearWithdrawalsError: () => set({ withdrawalsError: null }),
      clearHistoryError: () => set({ historyError: null }),
      clearCreateError: () => set({ createWithdrawalError: null }),
      clearMethodsError: () => set({ methodsError: null }),
      clearValidationError: () => set({ validationError: null, lastValidationError: null }),
      clearAllErrors: () => set({ 
        withdrawalsError: null,
        historyError: null,
        createWithdrawalError: null,
        methodsError: null,
        feeCalculationError: null,
        estimationError: null,
        limitsError: null,
        validationError: null,
        bankAccountsError: null,
        cryptoAddressesError: null,
        analyticsError: null,
        lastValidationError: null,
      }),

      // Circuit Breaker Management
      checkCircuitBreakerStatus: () => {
        const status = withdrawalService.getCircuitBreakerStatus();
        set({ 
          circuitBreakerOpen: status.isOpen,
          retryCount: status.failures 
        });
      },

      resetCircuitBreaker: () => {
        withdrawalService.resetCircuitBreaker();
        set({ 
          circuitBreakerOpen: false,
          retryCount: 0 
        });
      },

      // UI State Management
      setShowWithdrawalModal: (show: boolean) => set({ showWithdrawalModal: show }),
      setShowMethodSelectionModal: (show: boolean) => set({ showMethodSelectionModal: show }),
      setShowBankAccountModal: (show: boolean) => set({ showBankAccountModal: show }),
      setShowCryptoAddressModal: (show: boolean) => set({ showCryptoAddressModal: show }),
      setShowEstimationModal: (show: boolean) => set({ showEstimationModal: show }),
      setSelectedMethodType: (method: WithdrawalMethodType | null) => set({ selectedMethodType: method }),

      // Advanced Operations
      syncAllWithdrawals: async (customerId: string): Promise<void> => {
        set({ isSyncing: true });
        
        try {
          console.log('🔄 Syncing all withdrawals');
          
          // Load fresh data
          await get().loadWithdrawals(customerId);
          await get().loadWithdrawalHistory(customerId);
          await get().loadAvailableMethods(customerId);
          
          // Update sync timestamp
          set({
            lastSyncAt: new Date().toISOString(),
            isSyncing: false,
          });
          
          console.log('✅ All withdrawals synced successfully');
        } catch (error) {
          console.error('❌ Error syncing withdrawals:', error);
          set({ isSyncing: false });
        }
      },

      getWithdrawalSummary: () => {
        const { withdrawals } = get();
        
        const total = withdrawals.length;
        const pending = withdrawals.filter(w => 
          ['pending', 'awaiting_funds', 'processing', 'payment_submitted'].includes(w.status)
        ).length;
        const completed = withdrawals.filter(w => w.status === 'completed').length;
        
        const totalAmount = withdrawals
          .filter(w => w.status === 'completed')
          .reduce((sum, withdrawal) => {
            return sum + parseFloat(withdrawal.amount);
          }, 0)
          .toFixed(6);

        return { total, pending, completed, totalAmount };
      },

      // Store Reset
      resetWithdrawalStore: () => set(initialState),
    }),
    {
      name: 'withdrawal-store',
      storage: createJSONStorage(() => queuedAsyncStorage),
      partialize: (state) => ({
        withdrawals: state.withdrawals.slice(0, 30), // Keep only latest 30 withdrawals (reduced from 50)
        savedBankAccounts: state.savedBankAccounts.slice(0, 5), // Limit saved bank accounts
        savedCryptoAddresses: state.savedCryptoAddresses.slice(0, 10), // Limit saved crypto addresses
        availableMethods: state.availableMethods,
        withdrawalLimits: state.withdrawalLimits,
        lastSyncAt: state.lastSyncAt,
      }),
      // Add merge function to prevent loading state persistence
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as Partial<WithdrawalStore>),
        // Reset all loading states on restore
        isLoadingWithdrawals: false,
        isLoadingHistory: false,
        isCreatingWithdrawal: false,
        isLoadingMethods: false,
        isCalculatingFees: false,
        isEstimating: false,
        isLoadingLimits: false,
        isValidating: false,
        isLoadingBankAccounts: false,
        isLoadingCryptoAddresses: false,
        isLoadingAnalytics: false,
        isSyncing: false,
        // Clear UI states
        showWithdrawalModal: false,
        showMethodSelectionModal: false,
        showBankAccountModal: false,
        showCryptoAddressModal: false,
        showEstimationModal: false,
      }),
    }
  )
);