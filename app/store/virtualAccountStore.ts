import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  CurrencyConfig,
  SUPPORTED_CURRENCIES,
  getCurrencyConfig,
  getDefaultDestinationForCurrency
} from '../config/currencyConfig';
import { virtualAccountService } from '../services/virtualAccountService';
import { handleSPEIEndorsementFlow } from '../services/bridgeEndorsementService';
import {
  BridgeVirtualAccountDestinationCurrency,
  BridgeVirtualAccountRequest,
  BridgeVirtualAccountSourceCurrency,
  VirtualAccount,
  VirtualAccountActivity,
  VirtualAccountActivityQueryOptions,
  VirtualAccountQueryOptions
} from '../types/BridgeTypes';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { useAuthStore } from './authStore';

// Virtual Account Store State
interface VirtualAccountState {
  // Virtual Accounts
  virtualAccounts: VirtualAccount[];
  virtualAccountsByCurrency: Record<BridgeVirtualAccountSourceCurrency, VirtualAccount[]>;
  selectedVirtualAccount: VirtualAccount | null;
  selectedCurrency: BridgeVirtualAccountSourceCurrency | null;
  isLoadingVirtualAccounts: boolean;
  virtualAccountsError: string | null;
  
  // Virtual Account Activities
  activities: VirtualAccountActivity[];
  isLoadingActivities: boolean;
  activitiesError: string | null;
  
  // Creation/Update State
  isCreatingVirtualAccount: boolean;
  createVirtualAccountError: string | null;
  isUpdatingVirtualAccount: boolean;
  updateVirtualAccountError: string | null;
  
  // Sync State
  lastSyncAt: string | null;
  isSyncing: boolean;
  
  // UI State
  showCreateModal: boolean;
  showDetailsModal: boolean;
  showActivitiesModal: boolean;
  
  // Circuit Breaker State
  circuitBreakerOpen: boolean;
  retryCount: number;
  
  // Validation State
  lastValidationError: string | null;
}

// Virtual Account Store Actions
interface VirtualAccountActions {
  // Virtual Accounts Management
  loadVirtualAccounts: (customerId: string, options?: VirtualAccountQueryOptions) => Promise<void>;
  loadVirtualAccountsByCurrency: (customerId: string) => Promise<void>;
  createVirtualAccount: (customerId: string, request: BridgeVirtualAccountRequest) => Promise<boolean>;
  createVirtualAccountForCurrency: (customerId: string, currency: BridgeVirtualAccountSourceCurrency, userWalletAddress: string) => Promise<boolean>;
  updateVirtualAccount: (customerId: string, virtualAccountId: string, updates: Partial<BridgeVirtualAccountRequest>) => Promise<boolean>;
  
  // Activities Management
  loadVirtualAccountActivities: (customerId: string, virtualAccountId: string, options?: VirtualAccountActivityQueryOptions) => Promise<void>;
  
  // Local State Management
  setSelectedVirtualAccount: (account: VirtualAccount | null) => void;
  setSelectedCurrency: (currency: BridgeVirtualAccountSourceCurrency | null) => void;
  addVirtualAccount: (account: VirtualAccount) => void;
  updateVirtualAccountInStore: (accountId: string, updates: Partial<VirtualAccount>) => void;
  removeVirtualAccount: (accountId: string) => void;
  addActivity: (activity: VirtualAccountActivity) => void;
  updateActivity: (activityId: string, updates: Partial<VirtualAccountActivity>) => void;
  
  // Multi-Currency Helpers
  getVirtualAccountsByCurrency: (currency: BridgeVirtualAccountSourceCurrency) => VirtualAccount[];
  getEnabledCurrencies: () => CurrencyConfig[];
  getSupportedCurrencies: () => CurrencyConfig[];
  canCreateAccountForCurrency: (currency: BridgeVirtualAccountSourceCurrency) => boolean;
  getAccountCountForCurrency: (currency: BridgeVirtualAccountSourceCurrency) => number;
  validateDestinationAddress: (address: string, paymentRail: string) => { isValid: boolean; address: string; error?: string };
  
  // Error Management
  clearVirtualAccountsError: () => void;
  clearActivitiesError: () => void;
  clearCreateError: () => void;
  clearUpdateError: () => void;
  
  // UI State Management
  setShowCreateModal: (show: boolean) => void;
  setShowDetailsModal: (show: boolean) => void;
  setShowActivitiesModal: (show: boolean) => void;
  
  // Validation
  validateAndCreateVirtualAccount: (customerId: string, request: BridgeVirtualAccountRequest) => Promise<boolean>;
  estimateConversion: (fromCurrency: BridgeVirtualAccountSourceCurrency, toCurrency: BridgeVirtualAccountDestinationCurrency, amount: number) => Promise<any>;
  
  // Advanced Operations
  refreshVirtualAccount: (customerId: string, virtualAccountId: string) => Promise<boolean>;
  syncAllVirtualAccounts: (customerId: string) => Promise<void>;
  getVirtualAccountSummary: () => { total: number; active: number; inactive: number; totalBalance: string };
  
  // Circuit Breaker Management
  checkCircuitBreakerStatus: () => void;
  resetCircuitBreaker: () => void;
  
  // Store Reset
  resetVirtualAccountStore: () => void;
}

// Combined Store Type
type VirtualAccountStore = VirtualAccountState & VirtualAccountActions;

// Initial State  
const initialState = {
  virtualAccounts: [] as VirtualAccount[],
  virtualAccountsByCurrency: {} as Record<BridgeVirtualAccountSourceCurrency, VirtualAccount[]>,
  selectedVirtualAccount: null as VirtualAccount | null,
  selectedCurrency: null as BridgeVirtualAccountSourceCurrency | null,
  isLoadingVirtualAccounts: false as boolean,
  virtualAccountsError: null as string | null,
  
  activities: [] as VirtualAccountActivity[],
  isLoadingActivities: false as boolean,
  activitiesError: null as string | null,
  
  isCreatingVirtualAccount: false as boolean,
  createVirtualAccountError: null as string | null,
  isUpdatingVirtualAccount: false as boolean,
  updateVirtualAccountError: null as string | null,
  
  lastSyncAt: null as string | null,
  isSyncing: false as boolean,
  
  showCreateModal: false as boolean,
  showDetailsModal: false as boolean,
  showActivitiesModal: false as boolean,
  
  circuitBreakerOpen: false as boolean,
  retryCount: 0 as number,
  
  lastValidationError: null as string | null,
} satisfies VirtualAccountState;

// Virtual Account Store
const storeImpl: (
  set: (partial: Partial<VirtualAccountStore> | ((state: VirtualAccountStore) => Partial<VirtualAccountStore>)) => void,
  get: () => VirtualAccountStore
) => VirtualAccountStore = (set, get) => ({
  ...(initialState as VirtualAccountState),

      // Virtual Accounts Management
      loadVirtualAccounts: async (customerId: string, options: VirtualAccountQueryOptions = {}) => {
        const state = get();
        
        // Enhanced authentication check with detailed logging
        const { isAuthenticated, user, isLoading } = useAuthStore.getState();
        
        console.log('🏦 Virtual Account Load Request:', {
          customerId,
          isAuthenticated,
          userId: user?.id,
          isAuthLoading: isLoading,
          caller: new Error().stack?.split('\n')[2]?.trim() // Log caller for debugging
        });
        
        if (!isAuthenticated || !user) {
          console.log('🏦 BLOCKED: User not authenticated, skipping virtual accounts load', {
            isAuthenticated,
            hasUser: !!user,
            isAuthLoading: isLoading
          });
          set({ 
            virtualAccountsError: 'User not authenticated',
            isLoadingVirtualAccounts: false 
          });
          return;
        }
        
        // Additional check: if auth is in loading state during logout, skip
        if (isLoading && !isAuthenticated) {
          console.log('🏦 BLOCKED: Auth in loading state during logout, skipping virtual accounts load');
          set({ 
            virtualAccountsError: null, // Don't set error during logout loading
            isLoadingVirtualAccounts: false 
          });
          return;
        }
        
        // Prevent duplicate calls if already loading
        if (state.isLoadingVirtualAccounts) {
          console.log('🏦 Virtual accounts already loading, skipping duplicate call');
          return;
        }
        
        // Check if we have recent data (within last 30 seconds) to prevent excessive API calls
        const now = Date.now();
        if (state.lastSyncAt) {
          const lastSync = new Date(state.lastSyncAt).getTime();
          const timeDiff = now - lastSync;
          if (timeDiff < 30000 && state.virtualAccounts.length > 0) {
            console.log('🏦 Using cached virtual accounts data (recent sync)');
            return;
          }
        }
        
        set({ isLoadingVirtualAccounts: true, virtualAccountsError: null });
        
        try {
          console.log('🏦 Loading virtual accounts for customer:', customerId);
          
          const result = await virtualAccountService.getVirtualAccounts(customerId, options);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Ensure result.data is an array before mapping
            const bridgeAccounts = Array.isArray(result.data) ? result.data : [];
            
            // Convert Bridge accounts to local format and filter only active accounts
            console.log('🏦 STORE loadVirtualAccounts: Raw Bridge accounts:', bridgeAccounts.length);
            bridgeAccounts.forEach((bridgeAccount, index) => {
              console.log(`🏦 STORE Bridge Account ${index + 1}:`, {
                id: bridgeAccount.id,
                status: bridgeAccount.status,
                currency: bridgeAccount.source_deposit_instructions?.currency
              });
            });
            
            const convertedAccounts = bridgeAccounts.map(bridgeAccount => virtualAccountService.convertToLocalFormat(bridgeAccount, profileId));
            console.log('🏦 STORE loadVirtualAccounts: Converted accounts:', convertedAccounts.length);
            convertedAccounts.forEach((account, index) => {
              console.log(`🏦 STORE Converted Account ${index + 1}:`, {
                id: account.id,
                bridgeVirtualAccountId: account.bridgeVirtualAccountId,
                currency: account.currency,
                status: account.status,
                isActive: account.isActive
              });
            });
            
            const localAccounts: VirtualAccount[] = convertedAccounts
              .filter(account => account.isActive && account.status === 'active')
              // Remove duplicates by bridgeVirtualAccountId
              .filter((account, index, array) => 
                array.findIndex(a => a.bridgeVirtualAccountId === account.bridgeVirtualAccountId) === index
              );
            console.log('🏦 STORE loadVirtualAccounts: Final filtered accounts:', localAccounts.length);
            localAccounts.forEach((account, index) => {
              console.log(`🏦 STORE Final Account ${index + 1}:`, {
                id: account.id,
                bridgeVirtualAccountId: account.bridgeVirtualAccountId,
                currency: account.currency,
                status: account.status,
                isActive: account.isActive
              });
            });
            
            // Group accounts by currency
            const accountsByCurrency = localAccounts.reduce((acc, account) => {
              const currency = account.currency as BridgeVirtualAccountSourceCurrency;
              if (!acc[currency]) {
                acc[currency] = [];
              }
              acc[currency].push(account);
              return acc;
            }, {} as Record<BridgeVirtualAccountSourceCurrency, VirtualAccount[]>);

            set({
              virtualAccounts: localAccounts,
              virtualAccountsByCurrency: accountsByCurrency,
              isLoadingVirtualAccounts: false,
              lastSyncAt: new Date().toISOString(),
            });
            
            console.log(`✅ Loaded ${localAccounts.length} virtual accounts`);
          } else {
            set({
              virtualAccountsError: result.error || 'Failed to load virtual accounts',
              isLoadingVirtualAccounts: false,
            });
            
            console.error('❌ Failed to load virtual accounts:', result.error);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            virtualAccountsError: errorMessage,
            isLoadingVirtualAccounts: false,
          });
          
          console.error('❌ Error loading virtual accounts:', error);
        }
      },

      createVirtualAccount: async (customerId: string, request: BridgeVirtualAccountRequest): Promise<boolean> => {
        // Enhanced authentication check with detailed logging
        const { isAuthenticated, user, isLoading } = useAuthStore.getState();
        
        console.log('🏦 Virtual Account Creation Request:', {
          customerId,
          isAuthenticated,
          userId: user?.id,
          isAuthLoading: isLoading
        });
        
        if (!isAuthenticated || !user || (isLoading && !isAuthenticated)) {
          console.log('🏦 BLOCKED: User not authenticated or in logout state, skipping virtual account creation');
          set({ 
            createVirtualAccountError: isLoading ? null : 'User not authenticated',
            isCreatingVirtualAccount: false 
          });
          return false;
        }
        
        set({ isCreatingVirtualAccount: true, createVirtualAccountError: null });
        
        try {
          console.log('🏦 Creating virtual account:', request);
          
          const result = await virtualAccountService.createVirtualAccount(customerId, request);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Convert to local format and add to store
            const localAccount = virtualAccountService.convertToLocalFormat(result.data, profileId);
            
            set((state: VirtualAccountStore) => {
              // Update accounts list
              const newVirtualAccounts = [...state.virtualAccounts, localAccount];
              
              // Update accounts by currency
              const currency = localAccount.currency as BridgeVirtualAccountSourceCurrency;
              const newAccountsByCurrency = {
                ...state.virtualAccountsByCurrency,
                [currency]: [...(state.virtualAccountsByCurrency[currency] || []), localAccount]
              };

              return {
                virtualAccounts: newVirtualAccounts,
                virtualAccountsByCurrency: newAccountsByCurrency,
                isCreatingVirtualAccount: false,
                showCreateModal: false,
              };
            });
            
            console.log('✅ Virtual account created successfully');
            
            return true;
          } else {
            // Enhanced error handling with specific messages
            let enhancedError = result.error || 'Failed to create virtual account';
            
            // Check for specific Bridge API error codes and messages
            if (result.errorCode === 'not_allowed' || result.error?.includes('not authorized')) {

              // Check if this is a SPEI endorsement error for Mexican accounts
              const isSpeiEndorsementError =
                result.error?.toLowerCase().includes('not authorized') &&
                result.error?.toLowerCase().includes('mxn') &&
                request.source.currency === 'mxn';

              console.log('🔍 SPEI Endorsement Error Detection:', {
                isSpeiEndorsementError,
                currency: request.source.currency,
                errorCode: result.errorCode,
                errorIncludes: {
                  notAuthorized: result.error?.toLowerCase().includes('not authorized'),
                  mxn: result.error?.toLowerCase().includes('mxn')
                }
              });

              if (isSpeiEndorsementError) {
                console.log('🔧 Detected SPEI endorsement error for virtual account, attempting automatic enablement...');

                try {
                  // Get user profile ID for endorsement flow
                  const { user } = useAuthStore.getState();
                  if (!user?.id) {
                    throw new Error('User profile not found for endorsement flow');
                  }

                  // Attempt to enable SPEI endorsement automatically
                  const endorsementResult = await handleSPEIEndorsementFlow(customerId, user.id);

                  if (endorsementResult.success) {
                    console.log('✅ SPEI endorsement enabled successfully, retrying virtual account creation...');

                    // Show user that we're retrying after enabling SPEI
                    set({
                      createVirtualAccountError: 'Habilitando SPEI para cuentas mexicanas... Reintentando automáticamente.',
                      isCreatingVirtualAccount: true,
                    });

                    // Add a small delay to allow endorsement to propagate
                    await new Promise(resolve => setTimeout(resolve, 2000));

                    // Retry the virtual account creation
                    const retryResult = await virtualAccountService.createVirtualAccount(customerId, request);

                    if (retryResult.success && retryResult.data) {
                      const { user } = useAuthStore.getState();
                      const profileId = user?.id;

                      if (!profileId) {
                        throw new Error('User profile not found');
                      }

                      // Convert to local format and add to store
                      const localAccount = virtualAccountService.convertToLocalFormat(retryResult.data, profileId);

                      set((state: VirtualAccountStore) => {
                        // Update accounts list
                        const newVirtualAccounts = [...state.virtualAccounts, localAccount];

                        // Update accounts by currency
                        const currency = localAccount.currency as BridgeVirtualAccountSourceCurrency;
                        const newAccountsByCurrency = {
                          ...state.virtualAccountsByCurrency,
                          [currency]: [...(state.virtualAccountsByCurrency[currency] || []), localAccount]
                        };

                        return {
                          virtualAccounts: newVirtualAccounts,
                          virtualAccountsByCurrency: newAccountsByCurrency,
                          isCreatingVirtualAccount: false,
                          createVirtualAccountError: null,
                          showCreateModal: false,
                        };
                      });

                      console.log('✅ Virtual account created successfully after SPEI endorsement enablement');
                      return true;
                    } else {
                      const retryErrorMessage = retryResult.error || 'Retry failed after SPEI endorsement';
                      console.error('❌ Retry failed after SPEI endorsement:', retryErrorMessage);

                      set({
                        createVirtualAccountError: `SPEI habilitado, pero aún no se puede crear la cuenta: ${retryErrorMessage}`,
                        isCreatingVirtualAccount: false,
                      });
                      return false;
                    }
                  } else {
                    console.error('❌ Failed to enable SPEI endorsement:', endorsementResult.message);
                    set({
                      createVirtualAccountError: `Error habilitando SPEI: ${endorsementResult.message}`,
                      isCreatingVirtualAccount: false,
                    });
                    return false;
                  }
                } catch (endorsementError) {
                  console.error('❌ Error during SPEI endorsement flow:', endorsementError);
                  // Fall through to normal error handling
                }
              }

              // Normal error handling for authorization errors
              const currency = request.source.currency.toUpperCase();
              if (result.error?.toLowerCase().includes('mxn')) {
                enhancedError = `No estás autorizado para crear cuentas virtuales en ${currency} (Pesos Mexicanos). Tu cuenta necesita verificación adicional para acceder a servicios mexicanos.`;
              } else if (result.error?.toLowerCase().includes('eur')) {
                enhancedError = `No estás autorizado para crear cuentas virtuales en ${currency} (Euros). Tu cuenta necesita verificación adicional para acceder a servicios europeos.`;
              } else if (result.error?.toLowerCase().includes('usd')) {
                enhancedError = `No estás autorizado para crear cuentas virtuales en ${currency} (Dólares). Tu cuenta necesita verificación adicional o completar KYC.`;
              } else {
                enhancedError = `No estás autorizado para crear cuentas virtuales en ${currency}. Por favor completa tu verificación KYC o contacta soporte.`;
              }
            } else if (result.error?.includes('Not a valid address')) {
              enhancedError = 'La dirección de destino no es válida para la red seleccionada. Por favor verifica que sea compatible.';
            } else if (result.errorCode === 'invalid_parameters' || result.error?.includes('invalid_parameters')) {
              enhancedError = 'Los parámetros proporcionados son inválidos. Por favor verifica la información e inténtalo de nuevo.';
            } else if (result.error?.includes('Circuit breaker')) {
              enhancedError = 'El servicio está temporalmente no disponible. Por favor intenta de nuevo en unos minutos.';
            } else if (result.errorCode === 'rate_limited' || result.error?.includes('rate limit')) {
              enhancedError = 'Has alcanzado el límite de solicitudes. Por favor espera un momento antes de intentar de nuevo.';
            } else if (result.errorCode === 'insufficient_funds' || result.error?.includes('insufficient')) {
              enhancedError = 'Fondos insuficientes para completar la operación.';
            } else if (result.errorCode === 'kyc_required' || result.error?.includes('kyc')) {
              enhancedError = 'Se requiere completar la verificación KYC antes de crear cuentas virtuales.';
            } else if (result.errorCode === 'region_not_supported' || result.error?.includes('region')) {
              enhancedError = 'Tu región no está soportada para este tipo de cuenta virtual.';
            }
            
            set({
              createVirtualAccountError: enhancedError,
              isCreatingVirtualAccount: false,
            });
            
            console.error('❌ Failed to create virtual account:', result.error);
            return false;
          }
        } catch (error) {
          console.error('❌ Unexpected error creating virtual account:', error);

          const errorMessage = error instanceof Error ? error.message : 'Error inesperado al crear cuenta virtual';

          set({
            createVirtualAccountError: errorMessage,
            isCreatingVirtualAccount: false,
          });

          return false;
        }
      },

      loadVirtualAccountsByCurrency: async (customerId: string) => {
        await (get() as VirtualAccountStore).loadVirtualAccounts(customerId);
      },

      createVirtualAccountForCurrency: async (
        customerId: string, 
        currency: BridgeVirtualAccountSourceCurrency, 
        userWalletAddress: string
      ): Promise<boolean> => {
        try {
          const config = getCurrencyConfig(currency);
          const defaultDestination = getDefaultDestinationForCurrency(currency);
          
          // Check if user can create account for this currency
          const canCreate = (get() as VirtualAccountStore).canCreateAccountForCurrency(currency);
          if (!canCreate) {
            const accountCount = (get() as VirtualAccountStore).getAccountCountForCurrency(currency);
            set({
              createVirtualAccountError: `Ya tienes el máximo de cuentas ${config.name} permitidas (${accountCount}/${config.limits.maxAccounts})`,
            });
            return false;
          }

          // Validate and potentially fix destination address for the target chain
          const validatedAddress = (get() as VirtualAccountStore).validateDestinationAddress(
            userWalletAddress, 
            defaultDestination.chain
          );
          
          if (!validatedAddress.isValid) {
            set({
              createVirtualAccountError: `Dirección inválida para ${defaultDestination.chain}: ${validatedAddress.error}`,
            });
            return false;
          }

          const request: BridgeVirtualAccountRequest = {
            source: { currency },
            destination: {
              currency: defaultDestination.currency,
              payment_rail: defaultDestination.chain,
              address: validatedAddress.address
            },
            developer_fee_percent: '1.0',
            metadata: {
              created_via: 'peyo_pagos_app',
              currency_type: currency,
              region: config.region,
              account_type: config.accountType
            }
          };

          console.log(`🏦 Creating ${currency.toUpperCase()} virtual account with config:`, {
            currency,
            destination: defaultDestination,
            accountType: config.accountType,
            region: config.region
          });
          console.log('🏦 Creating virtual account:', request);

          return await (get() as VirtualAccountStore).createVirtualAccount(customerId, request);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Error creating virtual account for currency';
          set({
            createVirtualAccountError: errorMessage,
          });
          console.error(`❌ Error creating ${currency} virtual account:`, error);
          return false;
        }
      },

      updateVirtualAccount: async (customerId: string, virtualAccountId: string, updates: Partial<BridgeVirtualAccountRequest>): Promise<boolean> => {
        set({ isUpdatingVirtualAccount: true, updateVirtualAccountError: null });
        
        try {
          console.log('🏦 Updating virtual account:', { virtualAccountId, updates });
          
          const result = await virtualAccountService.updateVirtualAccount(customerId, virtualAccountId, updates);
          
          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;
            
            if (!profileId) {
              throw new Error('User profile not found');
            }
            
            // Convert to local format and update in store
            const updatedAccount = virtualAccountService.convertToLocalFormat(result.data, profileId);
            
            set((state: VirtualAccountStore) => ({
              virtualAccounts: state.virtualAccounts.map((account: VirtualAccount) =>
                account.bridgeVirtualAccountId === virtualAccountId ? updatedAccount : account
              ),
              selectedVirtualAccount: state.selectedVirtualAccount?.bridgeVirtualAccountId === virtualAccountId 
                ? updatedAccount 
                : state.selectedVirtualAccount,
              isUpdatingVirtualAccount: false,
            }));
            
            console.log('✅ Virtual account updated successfully');
            
            return true;
          } else {
            set({
              updateVirtualAccountError: result.error || 'Failed to update virtual account',
              isUpdatingVirtualAccount: false,
            });
            
            console.error('❌ Failed to update virtual account:', result.error);
            return false;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            updateVirtualAccountError: errorMessage,
            isUpdatingVirtualAccount: false,
          });
          
          console.error('❌ Error updating virtual account:', error);
          return false;
        }
      },


      // Activities Management
      loadVirtualAccountActivities: async (customerId: string, virtualAccountId: string, options: VirtualAccountActivityQueryOptions = {}) => {
        // Enhanced authentication check with detailed logging
        const { isAuthenticated, user, isLoading } = useAuthStore.getState();
        
        console.log('🏦 Virtual Account Activities Load Request:', {
          customerId,
          virtualAccountId,
          isAuthenticated,
          userId: user?.id,
          isAuthLoading: isLoading
        });
        
        if (!isAuthenticated || !user || (isLoading && !isAuthenticated)) {
          console.log('🏦 BLOCKED: User not authenticated or in logout state, skipping virtual account activities load');
          set({ 
            activitiesError: isLoading ? null : 'User not authenticated',
            isLoadingActivities: false 
          });
          return;
        }
        
        set({ isLoadingActivities: true, activitiesError: null });
        
        try {
          console.log('🏦 Loading activities for virtual account:', virtualAccountId);
          
          const result = await virtualAccountService.getVirtualAccountActivities(customerId, virtualAccountId, options);
          
          if (result.success && result.data) {
            // Ensure result.data is an array before mapping
            const bridgeActivities = Array.isArray(result.data) ? result.data : [];
            
            // Convert Bridge activities to local format
            const localActivities: VirtualAccountActivity[] = bridgeActivities.map(bridgeActivity =>
              virtualAccountService.convertActivityToLocalFormat(bridgeActivity, virtualAccountId)
            );
            
            set({
              activities: localActivities,
              isLoadingActivities: false,
            });
            
            console.log(`✅ Loaded ${localActivities.length} activities`);
          } else {
            set({
              activitiesError: result.error || 'Failed to load activities',
              isLoadingActivities: false,
            });
            
            console.error('❌ Failed to load activities:', result.error);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
          set({
            activitiesError: errorMessage,
            isLoadingActivities: false,
          });
          
          console.error('❌ Error loading activities:', error);
        }
      },

      // Local State Management
      setSelectedVirtualAccount: (account: VirtualAccount | null) => {
        set({ selectedVirtualAccount: account });
      },

      setSelectedCurrency: (currency: BridgeVirtualAccountSourceCurrency | null) => {
        set({ selectedCurrency: currency });
      },

      addVirtualAccount: (account: VirtualAccount) => {
        set((state: VirtualAccountStore) => {
          const currency = account.currency as BridgeVirtualAccountSourceCurrency;
          const newAccountsByCurrency = {
            ...state.virtualAccountsByCurrency,
            [currency]: [...(state.virtualAccountsByCurrency[currency] || []), account]
          };

          return {
            virtualAccounts: [...state.virtualAccounts, account],
            virtualAccountsByCurrency: newAccountsByCurrency,
          };
        });
      },

      updateVirtualAccountInStore: (accountId: string, updates: Partial<VirtualAccount>) => {
        set((state: VirtualAccountStore) => ({
          virtualAccounts: state.virtualAccounts.map((account: VirtualAccount) =>
            account.id === accountId ? { ...account, ...updates } : account
          ),
          selectedVirtualAccount: state.selectedVirtualAccount?.id === accountId
            ? { ...state.selectedVirtualAccount, ...updates }
            : state.selectedVirtualAccount,
        }));
      },

      removeVirtualAccount: (accountId: string) => {
        set((state: VirtualAccountStore) => ({
          virtualAccounts: state.virtualAccounts.filter((account: VirtualAccount) => account.id !== accountId),
          selectedVirtualAccount: state.selectedVirtualAccount?.id === accountId
            ? null
            : state.selectedVirtualAccount,
        }));
      },

      addActivity: (activity: VirtualAccountActivity) => {
        set((state: VirtualAccountStore) => ({
          activities: [activity, ...state.activities],
        }));
      },

      updateActivity: (activityId: string, updates: Partial<VirtualAccountActivity>) => {
        set((state: VirtualAccountStore) => ({
          activities: state.activities.map((activity: VirtualAccountActivity) =>
            activity.id === activityId ? { ...activity, ...updates } : activity
          ),
        }));
      },

      // Multi-Currency Helpers
      getVirtualAccountsByCurrency: (currency: BridgeVirtualAccountSourceCurrency) => {
        const { virtualAccounts } = get();
        // Only return active accounts
        // console.log(`🏦 STORE getVirtualAccountsByCurrency(${currency}): Total accounts in store:`, virtualAccounts.length);
        const filtered = virtualAccounts.filter(account => 
          account.currency === currency && account.isActive && account.status === 'active'
        );
        // console.log(`🏦 STORE getVirtualAccountsByCurrency(${currency}): Filtered results:`, filtered.length, filtered.map(a => ({
        //   bridgeId: a.bridgeVirtualAccountId,
        //   status: a.status,
        //   isActive: a.isActive
        // })));
        return filtered;
      },

      getEnabledCurrencies: () => {
        return Object.values(SUPPORTED_CURRENCIES).filter(currency => currency.enabled);
      },

      getSupportedCurrencies: () => {
        return Object.values(SUPPORTED_CURRENCIES);
      },

      canCreateAccountForCurrency: (currency: BridgeVirtualAccountSourceCurrency) => {
        const config = getCurrencyConfig(currency);
        const currentCount = (get() as VirtualAccountStore).getAccountCountForCurrency(currency);
        return config.enabled && currentCount < config.limits.maxAccounts;
      },

      getAccountCountForCurrency: (currency: BridgeVirtualAccountSourceCurrency) => {
        const { virtualAccounts } = get();
        // Only count active accounts for currency limits
        return virtualAccounts.filter(account => 
          account.currency === currency && account.isActive && account.status === 'active'
        ).length;
      },


      validateDestinationAddress: (address: string, destinationChain: string) => {
        const trimmedAddress = address.trim();
        
        // Basic address validation by destination chain (not source payment rail)
        switch (destinationChain.toLowerCase()) {
          case 'ethereum':
          case 'polygon':
          case 'arbitrum':
          case 'optimism':
          case 'base':
          case 'avalanche_c_chain':
            // Ethereum-style addresses start with 0x and are 42 characters long
            if (!/^0x[a-fA-F0-9]{40}$/.test(trimmedAddress)) {
              // If it looks like a Solana address, we need to use a different address
              if (trimmedAddress.length > 40 && !/^0x/.test(trimmedAddress)) {
                return {
                  isValid: false,
                  address: trimmedAddress,
                  error: 'Se necesita una dirección Ethereum válida (comienza con 0x). La dirección proporcionada parece ser de Solana.'
                };
              }
              return {
                isValid: false,
                address: trimmedAddress,
                error: 'Dirección Ethereum inválida. Debe comenzar con 0x y tener 42 caracteres.'
              };
            }
            return { isValid: true, address: trimmedAddress };
            
          case 'solana':
            // Solana addresses are base58 and typically 32-44 characters
            if (trimmedAddress.length < 32 || trimmedAddress.length > 44 || /^0x/.test(trimmedAddress)) {
              return {
                isValid: false,
                address: trimmedAddress,
                error: 'Dirección Solana inválida. No debe comenzar con 0x y debe tener entre 32-44 caracteres.'
              };
            }
            // Additional validation: ensure it only contains base58 characters
            if (!/^[1-9A-HJ-NP-Za-km-z]+$/.test(trimmedAddress)) {
              return {
                isValid: false,
                address: trimmedAddress,
                error: 'Dirección Solana inválida. Contiene caracteres no válidos.'
              };
            }
            return { isValid: true, address: trimmedAddress };
            
          case 'stellar':
            // Stellar addresses start with G and are 56 characters
            if (!/^G[A-Z2-7]{55}$/.test(trimmedAddress)) {
              return {
                isValid: false,
                address: trimmedAddress,
                error: 'Dirección Stellar inválida. Debe comenzar con G y tener 56 caracteres.'
              };
            }
            return { isValid: true, address: trimmedAddress };
            
          case 'tron':
            // Tron addresses start with T and are 34 characters
            if (!/^T[A-Za-z0-9]{33}$/.test(trimmedAddress)) {
              return {
                isValid: false,
                address: trimmedAddress,
                error: 'Dirección Tron inválida. Debe comenzar con T y tener 34 caracteres.'
              };
            }
            return { isValid: true, address: trimmedAddress };
            
          default:
            // For unknown destination chains, perform basic validation
            if (!trimmedAddress || trimmedAddress.length < 20) {
              return {
                isValid: false,
                address: trimmedAddress,
                error: 'Dirección muy corta o vacía.'
              };
            }
            return { isValid: true, address: trimmedAddress };
        }
      },

      // Error Management
      clearVirtualAccountsError: () => set({ virtualAccountsError: null }),
      clearActivitiesError: () => set({ activitiesError: null }),
      clearCreateError: () => set({ createVirtualAccountError: null }),
      clearUpdateError: () => set({ updateVirtualAccountError: null }),

      // UI State Management
      setShowCreateModal: (show: boolean) => set({ showCreateModal: show }),
      setShowDetailsModal: (show: boolean) => set({ showDetailsModal: show }),
      setShowActivitiesModal: (show: boolean) => set({ showActivitiesModal: show }),

      // Validation
      validateAndCreateVirtualAccount: async (customerId: string, request: BridgeVirtualAccountRequest): Promise<boolean> => {
        try {
          // Validate request first
          const validation = virtualAccountService.validateVirtualAccountRequest(request);
          
          if (!validation.valid) {
            set({ 
              lastValidationError: validation.errors.join(', '),
              createVirtualAccountError: validation.errors.join(', ')
            });
            return false;
          }

          set({ lastValidationError: null });

          // Proceed with creation if validation passes
          return await (get() as VirtualAccountStore).createVirtualAccount(customerId, request);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Validation failed';
          set({
            lastValidationError: errorMessage,
            createVirtualAccountError: errorMessage,
          });
          return false;
        }
      },

      estimateConversion: async (
        fromCurrency: BridgeVirtualAccountSourceCurrency,
        toCurrency: BridgeVirtualAccountDestinationCurrency,
        amount: number
      ) => {
        try {
          const result = await virtualAccountService.estimateConversion(fromCurrency, toCurrency, amount);
          return result;
        } catch (error) {
          console.error('❌ Error estimating conversion:', error);
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Conversion estimation failed',
          };
        }
      },

      // Advanced Operations
      refreshVirtualAccount: async (customerId: string, virtualAccountId: string): Promise<boolean> => {
        try {
          console.log('🔄 Refreshing virtual account:', virtualAccountId);

          const result = await virtualAccountService.getVirtualAccount(customerId, virtualAccountId);

          if (result.success && result.data) {
            const { user } = useAuthStore.getState();
            const profileId = user?.id;

            if (!profileId) {
              throw new Error('User profile not found');
            }

            const updatedAccount = virtualAccountService.convertToLocalFormat(result.data, profileId);

            set((state: VirtualAccountStore) => ({
              virtualAccounts: state.virtualAccounts.map((account: VirtualAccount) =>
                account.bridgeVirtualAccountId === virtualAccountId ? updatedAccount : account
              ),
              selectedVirtualAccount: state.selectedVirtualAccount?.bridgeVirtualAccountId === virtualAccountId
                ? updatedAccount
                : state.selectedVirtualAccount,
            }));

            console.log('✅ Virtual account refreshed successfully');
            return true;
          }

          return false;
        } catch (error) {
          console.error('❌ Error refreshing virtual account:', error);
          return false;
        }
      },

      syncAllVirtualAccounts: async (customerId: string): Promise<void> => {
        // Check if user is authenticated before making API calls
        const { isAuthenticated, user } = useAuthStore.getState();
        if (!isAuthenticated || !user?.id) {
          console.log('🏦 User not authenticated, skipping virtual accounts sync');
          set({ isSyncing: false });
          return;
        }
        
        set({ isSyncing: true });
        
        try {
          console.log('🔄 Syncing all virtual accounts');
          
          // Perform full bidirectional sync with Bridge
          const syncResult = await virtualAccountService.syncVirtualAccountsWithBridge(customerId, user.id);
          
          if (syncResult.success) {
            // Apply changes to store
            if (syncResult.changes) {
              // Handle deletions
              if (syncResult.changes.deleted.length > 0) {
                console.log(`🔄 Applying ${syncResult.changes.deleted.length} deletions to store`);
                const state = get();
                syncResult.changes.deleted.forEach(bridgeAccountId => {
                  const accountToDelete = state.virtualAccounts.find(
                    (acc: VirtualAccount) => acc.bridgeVirtualAccountId === bridgeAccountId
                  );
                  if (accountToDelete) {
                    (get() as VirtualAccountStore).removeVirtualAccount(accountToDelete.id);
                  }
                });
              }
              
              // Reload fresh data to get the current state
              await (get() as VirtualAccountStore).loadVirtualAccounts(customerId);
            }
          }
          
          // Update sync timestamp
          set({
            lastSyncAt: new Date().toISOString(),
            isSyncing: false,
          });
          
          console.log('✅ All virtual accounts synced successfully');
        } catch (error) {
          console.error('❌ Error syncing virtual accounts:', error);
          set({ isSyncing: false });
        }
      },

      getVirtualAccountSummary: () => {
        const { virtualAccounts } = get();
        
        // Only include truly active accounts (isActive && status === 'active')
        const activeAccounts = virtualAccounts.filter((account: VirtualAccount) => 
          account.isActive && account.status === 'active'
        );
        const inactiveAccounts = virtualAccounts.filter((account: VirtualAccount) => 
          !account.isActive || account.status !== 'active'
        );
        
        const total = virtualAccounts.length;
        const active = activeAccounts.length;
        const inactive = inactiveAccounts.length;
        
        // Only count balance from active accounts
        const totalBalance = activeAccounts
          .reduce((sum: number, account: VirtualAccount) => {
            return sum + parseFloat(account.availableBalance || '0');
          }, 0)
          .toFixed(3);

        return { total, active, inactive, totalBalance };
      },

      // Circuit Breaker Management
      checkCircuitBreakerStatus: () => {
        const status = virtualAccountService.getCircuitBreakerStatus();
        set({ 
          circuitBreakerOpen: status.isOpen,
          retryCount: status.failures 
        });
      },

      resetCircuitBreaker: () => {
        virtualAccountService.resetCircuitBreaker();
        set({ 
          circuitBreakerOpen: false,
          retryCount: 0 
        });
      },

      // Store Reset
      resetVirtualAccountStore: () => set(initialState),
});

export const useVirtualAccountStore = create<VirtualAccountStore>()(
  persist(
    storeImpl as any,
    {
      name: 'virtual-account-store',
      storage: createJSONStorage(() => queuedAsyncStorage),
      // Optimize persistence to reduce AsyncStorage operations
      partialize: (state) => ({
        virtualAccounts: state.virtualAccounts.slice(0, 20), // Limit persisted accounts
        virtualAccountsByCurrency: Object.keys(state.virtualAccountsByCurrency).reduce((acc, currency) => {
          acc[currency as BridgeVirtualAccountSourceCurrency] = state.virtualAccountsByCurrency[currency as BridgeVirtualAccountSourceCurrency]?.slice(0, 10) || [];
          return acc;
        }, {} as Record<BridgeVirtualAccountSourceCurrency, VirtualAccount[]>),
        selectedVirtualAccount: state.selectedVirtualAccount,
        selectedCurrency: state.selectedCurrency,
        lastSyncAt: state.lastSyncAt,
      }),
      // Add merge function to handle state restoration properly
      merge: (persistedState: any, currentState: VirtualAccountState) => ({
        ...currentState,
        ...(persistedState as Partial<VirtualAccountState>),
        // Reset loading states on restore
        isLoadingVirtualAccounts: false,
        isLoadingActivities: false,
        isCreatingVirtualAccount: false,
        isUpdatingVirtualAccount: false,
        isSyncing: false,
        // Clear UI states
        showCreateModal: false,
        showDetailsModal: false,
        showActivitiesModal: false,
      }),
    }
  ) as any
); 