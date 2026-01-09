import Constants from "expo-constants";
import * as Crypto from 'expo-crypto';
import {
  canReactivateVirtualAccount,
  getEnhancedErrorMessage
} from '../config/paymentRailsConfig';
import {
  BridgeApiResponse,
  BridgeCreateVirtualAccountResponse,
  BridgeGetVirtualAccountActivitiesResponse,
  BridgeGetVirtualAccountResponse,
  BridgeGetVirtualAccountsResponse,
  BridgeUpdateVirtualAccountResponse,
  BridgeVirtualAccount,
  BridgeVirtualAccountActivity,
  BridgeVirtualAccountDestinationCurrency,
  BridgeVirtualAccountDestinationRail,
  BridgeVirtualAccountRequest,
  BridgeVirtualAccountSourceCurrency,
  VirtualAccount,
  VirtualAccountActivity,
  VirtualAccountActivityQueryOptions,
  VirtualAccountQueryOptions
} from "../types/BridgeTypes";
import { supabase } from "./supabaseClient";

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()
import { getBridgeConfig } from '../lib/bridge-config';

/**
 * Generate idempotency key for Bridge API calls
 */
const generateIdempotencyKey = (): string => {
  return `virtual-account-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
};

/**
 * Retry configuration for API calls
 */
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  exponentialBase: 2,
};

/**
 * Sleep function for retry delays
 */
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Calculate exponential backoff delay
 */
const calculateRetryDelay = (attempt: number): number => {
  const delay = RETRY_CONFIG.baseDelay * Math.pow(RETRY_CONFIG.exponentialBase, attempt - 1);
  const jitter = Math.random() * 0.1 * delay; // Add 10% jitter
  return Math.min(delay + jitter, RETRY_CONFIG.maxDelay);
};

/**
 * Check if error should trigger a retry
 */
const shouldRetry = (error: any, attempt: number): boolean => {
  if (attempt >= RETRY_CONFIG.maxRetries) return false;
  
  // Network errors should be retried
  if (error.code === 'NETWORK_ERROR') return true;
  
  // Rate limiting should be retried
  if (error.code === 'HTTP_429') return true;
  
  // Server errors (5xx) should be retried
  if (error.code && error.code.startsWith('HTTP_5')) return true;
  
  // Timeout errors should be retried
  if (error.message && error.message.toLowerCase().includes('timeout')) return true;
  
  return false;
};

/**
 * Circuit breaker implementation
 */
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  
  private readonly failureThreshold = 5;
  private readonly resetTimeout = 30000; // 30 seconds
  
  canExecute(): boolean {
    const now = Date.now();
    
    if (this.state === 'open') {
      if (now - this.lastFailureTime >= this.resetTimeout) {
        this.state = 'half-open';
        return true;
      }
      return false;
    }
    
    return true;
  }
  
  onSuccess(): void {
    this.failures = 0;
    this.state = 'closed';
  }
  
  onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.failureThreshold) {
      this.state = 'open';
      console.warn('🔴 Circuit breaker OPENED for Bridge Virtual Accounts API');
    }
  }
}

const circuitBreaker = new CircuitBreaker();

/**
 * Bridge API HTTP client with common headers, retry logic, and circuit breaker
 */
const bridgeRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<BridgeApiResponse<T>> => {
  // Get Bridge config from backend
  let bridgeConfig;
  try {
    bridgeConfig = await getBridgeConfig();
  } catch (error) {
    return {
      error: {
        code: "BRIDGE_CONFIG_ERROR",
        message: error instanceof Error ? error.message : "Failed to get Bridge configuration",
      },
    };
  }

  // Check circuit breaker
  if (!circuitBreaker.canExecute()) {
    console.error('🔴 Circuit breaker is OPEN - rejecting request');
    return {
      error: {
        code: "CIRCUIT_BREAKER_OPEN",
        message: "Service is temporarily unavailable due to repeated failures",
      },
    };
  }

  let lastError: any;

  for (let attempt = 1; attempt <= RETRY_CONFIG.maxRetries; attempt++) {
    let timeoutId: number | undefined;

    try {
      const url = `${bridgeConfig.apiUrl}${endpoint}`;
      const method = options.method || "GET";

      // Only include Idempotency-Key for non-GET requests
      // Bridge API doesn't support Idempotency-Key for GET requests
      const headers: Record<string, string> = {
        "Api-Key": bridgeConfig.apiKey,
        "Content-Type": "application/json",
        ...(options.headers as Record<string, string> || {}),
      };

      // Add Idempotency-Key only for POST, PUT, PATCH, DELETE requests
      if (method !== "GET") {
        const idempotencyKey = generateIdempotencyKey();
        headers["Idempotency-Key"] = idempotencyKey;
      }

      // console.log(`🌉 Bridge API ${method}: ${endpoint} (attempt ${attempt}/${RETRY_CONFIG.maxRetries})`);

      // Create timeout using AbortController for React Native compatibility
      const controller = new AbortController();
      timeoutId = setTimeout(() => {
        controller.abort();
      }, 30000) as any; // 30 second timeout

      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const responseData = await response.json();

      if (!response.ok) {
        const error = {
          code: responseData.code || `HTTP_${response.status}`,
          message: responseData.message || response.statusText,
          details: responseData,
        };

        console.error(`❌ Bridge API Error (${response.status}):`, responseData);

        // Check if we should retry this error
        if (shouldRetry(error, attempt)) {
          lastError = error;
          
          if (attempt < RETRY_CONFIG.maxRetries) {
            const delay = calculateRetryDelay(attempt);
            console.warn(`⏳ Retrying in ${delay}ms... (attempt ${attempt + 1}/${RETRY_CONFIG.maxRetries})`);
            await sleep(delay);
            continue;
          }
        }

        // Non-retryable error or max retries reached
        circuitBreaker.onFailure();
        return { error };
      }

      // Success - reset circuit breaker
      circuitBreaker.onSuccess();
      console.log(`✅ Bridge API Success: ${endpoint} (attempt ${attempt})`);
      return { data: responseData };

    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      const networkError = {
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Unknown network error",
      };

      console.error(`❌ Bridge API Request Error (attempt ${attempt}):`, error);
      lastError = networkError;

      // Check if we should retry network errors
      if (shouldRetry(networkError, attempt)) {
        if (attempt < RETRY_CONFIG.maxRetries) {
          const delay = calculateRetryDelay(attempt);
          console.warn(`⏳ Retrying after network error in ${delay}ms... (attempt ${attempt + 1}/${RETRY_CONFIG.maxRetries})`);
          await sleep(delay);
          continue;
        }
      }

      // Non-retryable error or max retries reached
      break;
    }
  }

  // All retries exhausted
  circuitBreaker.onFailure();
  console.error(`❌ Bridge API - All ${RETRY_CONFIG.maxRetries} attempts failed for: ${endpoint}`);
  
  return {
    error: lastError || {
      code: "MAX_RETRIES_EXCEEDED",
      message: `Failed after ${RETRY_CONFIG.maxRetries} attempts`,
    },
  };
};

/**
 * Convert Bridge Virtual Account to local Virtual Account format
 */
const convertBridgeVirtualAccountToLocal = (
  bridgeAccount: BridgeVirtualAccount,
  profileId: string
): VirtualAccount => {
  // Extract account details from Bridge response
  // Check source_deposit_instructions first (preferred) then fallback to metadata
  const sourceInstructions = bridgeAccount.source_deposit_instructions;
  const accountNumber = sourceInstructions?.bank_account_number || bridgeAccount.metadata?.account_number || bridgeAccount.id;
  const routingNumber = sourceInstructions?.bank_routing_number || bridgeAccount.metadata?.routing_number || null;
  const bankName = sourceInstructions?.bank_name || bridgeAccount.metadata?.bank_name || 'Bridge.xyz';
  const bankCode = bridgeAccount.metadata?.bank_code || null;
  
  // Extract country from bank address or metadata
  let country = 'US';
  if (sourceInstructions?.bank_beneficiary_address) {
    // Extract country code from address (e.g., "Calle Murguia #560, Cochabamba , C 0000, BO")
    const addressParts = sourceInstructions.bank_beneficiary_address.split(',');
    const lastPart = addressParts[addressParts.length - 1]?.trim();
    if (lastPart && lastPart.length === 2) {
      country = lastPart;
    }
  } else if (bridgeAccount.metadata?.country) {
    country = bridgeAccount.metadata.country;
  }
  
  return {
    id: '', // Will be set by database
    bridgeVirtualAccountId: bridgeAccount.id,
    profileId,
    customerId: bridgeAccount.customer_id,
    accountType: routingNumber ? 'routing_number' : 'account_number',
    accountNumber,
    routingNumber,
    bankName,
    bankCode,
    country,
    currency: (sourceInstructions?.currency || bridgeAccount.source?.currency || 'usd').toLowerCase(),
    status: bridgeAccount.status === 'activated' ? 'active' : bridgeAccount.status === 'deactivated' ? 'inactive' : bridgeAccount.status,
    isActive: bridgeAccount.status === 'activated',
    currentBalance: '0', // Will be updated from activities
    availableBalance: '0',
    pendingBalance: '0',
    description: bridgeAccount.metadata?.description,
    tags: bridgeAccount.metadata?.tags || [],
    metadata: {
      ...bridgeAccount.metadata,
      source_deposit_instructions: sourceInstructions,
      destination: bridgeAccount.destination,
    },
    bridgeCreatedAt: bridgeAccount.created_at,
    bridgeUpdatedAt: bridgeAccount.updated_at || bridgeAccount.created_at, // Use updated_at if available, fallback to created_at
    lastActivityAt: undefined,
    bridgeRawData: bridgeAccount,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

/**
 * Convert Bridge Virtual Account Activity to local format
 */
const convertBridgeActivityToLocal = (
  bridgeActivity: BridgeVirtualAccountActivity,
  virtualAccountId: string
): VirtualAccountActivity => {
  return {
    id: '', // Will be set by database
    bridgeActivityId: bridgeActivity.id,
    virtualAccountId,
    customerId: bridgeActivity.customer_id,
    type: bridgeActivity.type,
    status: bridgeActivity.status,
    amount: bridgeActivity.amount,
    currency: bridgeActivity.currency,
    fee: bridgeActivity.fee,
    description: bridgeActivity.description,
    reference: bridgeActivity.reference,
    memo: bridgeActivity.memo,
    sourceAccount: bridgeActivity.source_account,
    destinationAccount: bridgeActivity.destination_account,
    sourceName: bridgeActivity.source_name,
    destinationName: bridgeActivity.destination_name,
    balanceBefore: '0', // Will be calculated
    balanceAfter: '0',
    availableBalanceBefore: '0',
    availableBalanceAfter: '0',
    bridgeCreatedAt: bridgeActivity.created_at,
    bridgeUpdatedAt: bridgeActivity.updated_at,
    processedAt: bridgeActivity.processed_at,
    errorCode: bridgeActivity.error_code,
    errorMessage: bridgeActivity.error_message,
    bridgeRawData: bridgeActivity,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

/**
 * Virtual Account Service for Bridge.xyz integration
 */
export const virtualAccountService = {
  /**
   * Save virtual account to Supabase
   */
  saveVirtualAccountToSupabase: async (
    virtualAccount: VirtualAccount
  ): Promise<{ success: boolean; data?: any; error?: string }> => {
    try {
      // Get the current user from auth store
      const { useAuthStore } = await import('../store/authStore');
      const { user, isAuthenticated } = useAuthStore.getState();
      
      if (!isAuthenticated || !user) {
        throw new Error('User not authenticated');
      }

      // Generate a UUID for the id field using expo-crypto
      const generateUUID = () => {
        return Crypto.randomUUID();
      };

      // Prepare data for Supabase (usando nombres correctos de columnas)
      const supabaseData = {
        id: generateUUID(), // Generate UUID for primary key
        bridge_virtual_account_id: virtualAccount.bridgeVirtualAccountId,
        profile_id: user.id,
        customer_id: virtualAccount.customerId,
        account_type: virtualAccount.accountType,
        account_number: virtualAccount.accountNumber,
        routing_number: virtualAccount.routingNumber,
        bank_name: virtualAccount.bankName,
        bank_code: virtualAccount.bankCode,
        country: virtualAccount.country,
        currency: virtualAccount.currency,
        status: virtualAccount.status,
        is_active: virtualAccount.isActive,
        current_balance: virtualAccount.currentBalance,
        available_balance: virtualAccount.availableBalance,
        pending_balance: virtualAccount.pendingBalance,
        description: virtualAccount.description,
        tags: virtualAccount.tags,
        metadata: virtualAccount.metadata,
        bridge_created_at: virtualAccount.bridgeCreatedAt,
        bridge_updated_at: virtualAccount.bridgeUpdatedAt || new Date().toISOString(),
        last_activity_at: virtualAccount.lastActivityAt,
        bridge_raw_data: virtualAccount.bridgeRawData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Insert into Supabase
      const { data, error } = await supabase
        .from('virtual_accounts')
        .insert(supabaseData)
        .select()
        .single();

      if (error) {
        console.error('❌ Error saving to Supabase:', error);
        return {
          success: false,
          error: error.message,
        };
      }

      console.log('✅ Virtual account saved to Supabase:', data);
      return {
        success: true,
        data,
      };
    } catch (error) {
      console.error('❌ Error saving virtual account to Supabase:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to save to database',
      };
    }
  },

  /**
   * Create a new virtual account
   * POST /customers/{customerId}/virtual_accounts
   */
  createVirtualAccount: async (
    customerId: string,
    request: BridgeVirtualAccountRequest
  ): Promise<BridgeCreateVirtualAccountResponse> => {
    try {
      console.log(`🏦 Creating virtual account for customer ${customerId}:`, request);

      // Add metadata with user information for better tracking
      const enrichedRequest = {
        ...request,
        metadata: {
          ...request.metadata,
          created_via: 'peyo_pagos_app',
          timestamp: new Date().toISOString(),
        },
      };

      const response = await bridgeRequest<BridgeVirtualAccount>(
        `/customers/${customerId}/virtual_accounts`,
        {
          method: 'POST',
          body: JSON.stringify(enrichedRequest),
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      // Save to Supabase after successful Bridge creation
      if (response.data) {
        const { useAuthStore } = await import('../store/authStore');
        const { user } = useAuthStore.getState();
        if (user) {
          const localAccount = convertBridgeVirtualAccountToLocal(response.data, user.id);
          await virtualAccountService.saveVirtualAccountToSupabase(localAccount);
        }
      }

      console.log('✅ Virtual account created successfully:', response.data);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error creating virtual account:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get virtual accounts from Supabase
   */
  getVirtualAccountsFromSupabase: async (
    profileId: string
  ): Promise<{ success: boolean; data?: any[]; error?: string }> => {
    try {
      const { data, error } = await supabase
        .from('virtual_accounts')
        .select('*')
        .eq('profile_id', profileId)
        .eq('is_active', true)  // Only get active accounts
        .eq('status', 'active') // Only get accounts with active status
        .order('createdAt', { ascending: false });

      if (error) {
        console.error('❌ Error fetching from Supabase:', error);
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        data: data || [],
      };
    } catch (error) {
      console.error('❌ Error fetching virtual accounts from Supabase:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch from database',
      };
    }
  },

  /**
   * Get all virtual accounts for a customer
   * Priority: Supabase first (fast), Bridge in background (sync)
   */
  getVirtualAccounts: async (
    customerId: string,
    options: VirtualAccountQueryOptions = {}
  ): Promise<BridgeGetVirtualAccountsResponse> => {
    try {
      console.log(`🏦 Getting virtual accounts for customer ${customerId}`);

      // Get current user from auth store
      const { useAuthStore } = await import('../store/authStore');
      const { user, isAuthenticated } = useAuthStore.getState();
      if (!isAuthenticated || !user) {
        console.error('❌ No authenticated user or auth error: User not authenticated');
        return {
          success: false,
          error: 'User not authenticated',
        };
      }

      // 1. FIRST: Get from Supabase cache for instant response
      const supabaseResult = await virtualAccountService.getVirtualAccountsFromSupabase(user.id);
      
      if (supabaseResult.success && supabaseResult.data && supabaseResult.data.length > 0) {
        console.log(`✅ Found ${supabaseResult.data.length} virtual accounts in Supabase cache`);
        
        // Start background sync and handle results
        virtualAccountService.syncVirtualAccountsWithBridge(customerId, user.id)
          .then((syncResult) => {
            if (syncResult.success && syncResult.changes) {
              // Import store here to avoid circular dependency
              const { useVirtualAccountStore } = require('../store/virtualAccountStore');
              const store = useVirtualAccountStore.getState();
              
              // Apply deletions to store
              if (syncResult.changes.deleted.length > 0) {
                console.log(`🔄 Applying ${syncResult.changes.deleted.length} deletions to store`);
                syncResult.changes.deleted.forEach(bridgeAccountId => {
                  const accountToDelete = store.virtualAccounts.find(
                    (acc: any) => acc.bridgeVirtualAccountId === bridgeAccountId
                  );
                  if (accountToDelete) {
                    store.removeVirtualAccount(accountToDelete.id);
                  }
                });
              }
              
              // Let the store handle its own updates through loadVirtualAccounts
              console.log('🔄 Background sync completed, store will be refreshed by caller');
            }
          })
          .catch(error => {
            console.warn('⚠️ Failed to apply sync results to store:', error);
          });
        
        // Return cached Bridge data format
        const bridgeAccounts = supabaseResult.data
          .map(supabaseAccount => {
            // Return the stored bridge_raw_data or construct from Supabase data
            if (supabaseAccount.bridge_raw_data) {
              return supabaseAccount.bridge_raw_data as BridgeVirtualAccount;
            } else {
              // Construct BridgeVirtualAccount format from Supabase data
              return {
                id: supabaseAccount.bridge_virtual_account_id,
                customer_id: supabaseAccount.customer_id,
                source: {
                  currency: supabaseAccount.currency.toLowerCase() as BridgeVirtualAccountSourceCurrency,
                },
                destination: {
                  currency: 'usdc' as BridgeVirtualAccountDestinationCurrency,
                  payment_rail: 'ethereum' as BridgeVirtualAccountDestinationRail,
                },
                status: supabaseAccount.status,
                created_at: supabaseAccount.bridge_created_at,
                updated_at: supabaseAccount.bridge_updated_at,
                metadata: supabaseAccount.metadata || {},
              } as BridgeVirtualAccount;
            }
          })
          .filter(Boolean);
          
        return {
          success: true,
          data: bridgeAccounts,
        };
      }

      // 2. FALLBACK: No cache, fetch directly from Bridge
      console.log('📡 No cache found, fetching from Bridge...');
      
      // Build query parameters - DON'T filter by status to get both active and deactivated accounts
      const params = new URLSearchParams();
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.offset) params.append('offset', options.offset.toString());
      // Remove status filter to get all accounts: if (options.status) params.append('status', options.status);
      if (options.currency) params.append('currency', options.currency);
      if (options.country) params.append('country', options.country);
      
      // Explicitly request both active and deactivated accounts
      console.log('🔍 Fetching ALL virtual accounts (active + deactivated) from Bridge...');

      const queryString = params.toString();
      const endpoint = `/customers/${customerId}/virtual_accounts${queryString ? `?${queryString}` : ''}`;

      const response = await bridgeRequest<{count: number; data: BridgeVirtualAccount[]; pagination_token?: string | null}>(endpoint);

      if (response.error) {
        console.error('❌ Bridge API error:', response.error);
        return {
          success: false,
          error: response.error.message,
        };
      }

      // 3. SYNC: Save Bridge data to Supabase for future cache
      const bridgeAccounts = response.data?.data || [];
      
      if (bridgeAccounts.length > 0) {
        console.log(`💾 Saving ${bridgeAccounts.length} accounts to Supabase cache`);
        
        for (const account of bridgeAccounts) {
          try {
            const localAccount = convertBridgeVirtualAccountToLocal(account, user.id);
            await virtualAccountService.updateOrCreateInSupabase(localAccount);
          } catch (syncError) {
            console.warn('⚠️ Failed to sync account to Supabase:', syncError);
            // Continue with other accounts
          }
        }
      }

      console.log(`✅ Retrieved ${bridgeAccounts.length} virtual accounts from Bridge`);
      
      return {
        success: true,
        data: bridgeAccounts,
      };
    } catch (error) {
      console.error('❌ Error getting virtual accounts:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get a specific virtual account
   * GET /customers/{customerId}/virtual_accounts/{virtualAccountId}
   */
  getVirtualAccount: async (
    customerId: string,
    virtualAccountId: string
  ): Promise<BridgeGetVirtualAccountResponse> => {
    try {
      console.log(`🏦 Getting virtual account ${virtualAccountId} for customer ${customerId}`);

      const response = await bridgeRequest<BridgeVirtualAccount>(
        `/customers/${customerId}/virtual_accounts/${virtualAccountId}`
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      console.log('✅ Virtual account retrieved successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error getting virtual account:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Update a virtual account
   * PUT /customers/{customerId}/virtual_accounts/{virtualAccountId}
   */
  updateVirtualAccount: async (
    customerId: string,
    virtualAccountId: string,
    updates: Partial<BridgeVirtualAccountRequest>
  ): Promise<BridgeUpdateVirtualAccountResponse> => {
    try {
      console.log(`🏦 Updating virtual account ${virtualAccountId} for customer ${customerId}:`, updates);

      const response = await bridgeRequest<BridgeVirtualAccount>(
        `/customers/${customerId}/virtual_accounts/${virtualAccountId}`,
        {
          method: 'PUT',
          body: JSON.stringify(updates),
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      console.log('✅ Virtual account updated successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error updating virtual account:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Deactivate a virtual account
   * POST /customers/{customerId}/virtual_accounts/{virtualAccountId}/deactivate
   */
  deactivateVirtualAccount: async (
    customerId: string,
    virtualAccountId: string
  ): Promise<BridgeUpdateVirtualAccountResponse> => {
    try {
      console.log(`🏦 Deactivating virtual account ${virtualAccountId} for customer ${customerId}`);

      const response = await bridgeRequest<BridgeVirtualAccount>(
        `/customers/${customerId}/virtual_accounts/${virtualAccountId}/deactivate`,
        {
          method: 'POST',
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      console.log('✅ Virtual account deactivated successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error deactivating virtual account:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Reactivate a virtual account
   * POST /customers/{customerId}/virtual_accounts/{virtualAccountId}/reactivate
   * Now includes payment rails validation
   */
  reactivateVirtualAccount: async (
    customerId: string,
    virtualAccountId: string
  ): Promise<BridgeUpdateVirtualAccountResponse> => {
    try {
      console.log(`🏦 Reactivating virtual account ${virtualAccountId} for customer ${customerId}`);

      // First, get the account to check if it can be reactivated
      const accountResponse = await virtualAccountService.getVirtualAccount(customerId, virtualAccountId);
      
      if (!accountResponse.success || !accountResponse.data) {
        return {
          success: false,
          error: 'No se pudo obtener la información de la cuenta',
        };
      }

      // Check if account can be reactivated based on payment rails
      const reactivationCheck = canReactivateVirtualAccount({
        status: accountResponse.data.status,
        metadata: accountResponse.data.metadata,
        bridgeRawData: accountResponse.data
      });

      if (!reactivationCheck.canReactivate) {
        console.warn('🚫 Account cannot be reactivated:', reactivationCheck.reason);
        return {
          success: false,
          error: reactivationCheck.reason || 'Esta cuenta no puede ser reactivada',
        };
      }

      const response = await bridgeRequest<BridgeVirtualAccount>(
        `/customers/${customerId}/virtual_accounts/${virtualAccountId}/reactivate`,
        {
          method: 'POST',
        }
      );

      if (response.error) {
        const enhancedError = getEnhancedErrorMessage(response.error.code || 'REACTIVATION_FAILED', response.error.message);
        return {
          success: false,
          error: enhancedError,
        };
      }

      console.log('✅ Virtual account reactivated successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error reactivating virtual account:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      const enhancedError = getEnhancedErrorMessage('NETWORK_ERROR', errorMessage);
      return {
        success: false,
        error: enhancedError,
      };
    }
  },

  /**
   * Get virtual account activity history
   * GET /customers/{customerId}/virtual_accounts/{virtualAccountId}/history
   */
  getVirtualAccountActivities: async (
    customerId: string,
    virtualAccountId: string,
    options: VirtualAccountActivityQueryOptions = {}
  ): Promise<BridgeGetVirtualAccountActivitiesResponse> => {
    try {
      console.log(`🏦 Getting activity history for virtual account ${virtualAccountId}`);

      // Build query parameters
      const params = new URLSearchParams();
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.offset) params.append('offset', options.offset.toString());
      if (options.startDate) params.append('start_date', options.startDate);
      if (options.endDate) params.append('end_date', options.endDate);
      if (options.type) params.append('type', options.type);
      if (options.status) params.append('status', options.status);
      if (options.currency) params.append('currency', options.currency);

      const queryString = params.toString();
      const endpoint = `/customers/${customerId}/virtual_accounts/${virtualAccountId}/history${queryString ? `?${queryString}` : ''}`;

      const response = await bridgeRequest<BridgeVirtualAccountActivity[]>(endpoint);

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      console.log(`✅ Retrieved ${response.data?.length || 0} activities`);
      console.log('🔍 Activities response data type:', typeof response.data, 'Is array:', Array.isArray(response.data));
      
      return {
        success: true,
        data: response.data || [],
      };
    } catch (error) {
      console.error('❌ Error getting virtual account activities:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Convert Bridge virtual account to local format
   */
  convertToLocalFormat: convertBridgeVirtualAccountToLocal,

  /**
   * Convert Bridge activity to local format
   */
  convertActivityToLocalFormat: convertBridgeActivityToLocal,

  /**
   * Get supported source currencies for virtual accounts
   */
  getSupportedSourceCurrencies: (): {
    code: BridgeVirtualAccountSourceCurrency;
    name: string;
    symbol: string;
    description: string;
  }[] => {
    return [
      {
        code: 'usd',
        name: 'US Dollar',
        symbol: '$',
        description: 'United States Dollar',
      },
      {
        code: 'eur',
        name: 'Euro',
        symbol: '€',
        description: 'European Euro',
      },
      {
        code: 'mxn',
        name: 'Mexican Peso',
        symbol: '$',
        description: 'Mexican Peso',
      },
    ];
  },

  /**
   * Get supported destination currencies (stablecoins) for virtual accounts
   */
  getSupportedDestinationCurrencies: (): {
    code: BridgeVirtualAccountDestinationCurrency;
    name: string;
    symbol: string;
    description: string;
  }[] => {
    return [
      {
        code: 'usdb',
        name: 'Bridge USD',
        symbol: 'USDB',
        description: 'Bridge USD Stablecoin',
      },
      {
        code: 'usdc',
        name: 'USD Coin',
        symbol: 'USDC',
        description: 'Circle USD Coin',
      },
      {
        code: 'usdt',
        name: 'Tether USD',
        symbol: 'USDT',
        description: 'Tether USD',
      },
      {
        code: 'dai',
        name: 'Dai Stablecoin',
        symbol: 'DAI',
        description: 'MakerDAO Dai',
      },
      {
        code: 'pyusd',
        name: 'PayPal USD',
        symbol: 'PYUSD',
        description: 'PayPal USD Stablecoin',
      },
      {
        code: 'eurc',
        name: 'Euro Coin',
        symbol: 'EURC',
        description: 'Circle Euro Coin',
      },
    ];
  },

  /**
   * Get supported payment rails (blockchains) for virtual accounts
   */
  getSupportedPaymentRails: (): {
    rail: BridgeVirtualAccountDestinationRail;
    name: string;
    description: string;
    icon?: string;
  }[] => {
    return [
      {
        rail: 'ethereum',
        name: 'Ethereum',
        description: 'Ethereum Mainnet',
        icon: '🔷',
      },
      {
        rail: 'polygon',
        name: 'Polygon',
        description: 'Polygon PoS Network',
        icon: '🟣',
      },
      {
        rail: 'solana',
        name: 'Solana',
        description: 'Solana Network',
        icon: '🟢',
      },
      {
        rail: 'arbitrum',
        name: 'Arbitrum',
        description: 'Arbitrum One',
        icon: '🔵',
      },
      {
        rail: 'optimism',
        name: 'Optimism',
        description: 'Optimism Network',
        icon: '🔴',
      },
      {
        rail: 'base',
        name: 'Base',
        description: 'Base Network',
        icon: '🔵',
      },
      {
        rail: 'avalanche_c_chain',
        name: 'Avalanche C-Chain',
        description: 'Avalanche C-Chain',
        icon: '🔴',
      },
      {
        rail: 'stellar',
        name: 'Stellar',
        description: 'Stellar Network',
        icon: '⭐',
      },
      {
        rail: 'tron',
        name: 'Tron',
        description: 'Tron Network',
        icon: '🟡',
      },
    ];
  },

  /**
   * Check if a source currency is supported
   */
  isSourceCurrencySupported: (
    currency: BridgeVirtualAccountSourceCurrency
  ): boolean => {
    const supportedCurrencies = virtualAccountService.getSupportedSourceCurrencies();
    return supportedCurrencies.some(c => c.code === currency);
  },

  /**
   * Check if a destination currency is supported
   */
  isDestinationCurrencySupported: (
    currency: BridgeVirtualAccountDestinationCurrency
  ): boolean => {
    const supportedCurrencies = virtualAccountService.getSupportedDestinationCurrencies();
    return supportedCurrencies.some(c => c.code === currency);
  },

  /**
   * Check if a payment rail is supported
   */
  isPaymentRailSupported: (
    rail: BridgeVirtualAccountDestinationRail
  ): boolean => {
    const supportedRails = virtualAccountService.getSupportedPaymentRails();
    return supportedRails.some(r => r.rail === rail);
  },

  /**
   * Get all virtual accounts across all customers (admin endpoint)
   * GET /virtual-accounts
   */
  getAllVirtualAccounts: async (): Promise<BridgeGetVirtualAccountsResponse> => {
    try {
      console.log('🏦 Getting all virtual accounts (admin endpoint)');

      const response = await bridgeRequest<BridgeVirtualAccount[]>('/virtual-accounts');

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      console.log(`✅ Retrieved ${response.data?.length || 0} virtual accounts (all customers)`);
      
      return {
        success: true,
        data: response.data || [],
      };
    } catch (error) {
      console.error('❌ Error getting all virtual accounts:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get virtual account activity history across all customers (admin endpoint)
   * GET /virtual-accounts/history
   */
  getAllVirtualAccountActivities: async (
    options: VirtualAccountActivityQueryOptions = {}
  ): Promise<BridgeGetVirtualAccountActivitiesResponse> => {
    try {
      console.log('🏦 Getting all virtual account activities (admin endpoint)');

      // Build query parameters
      const params = new URLSearchParams();
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.offset) params.append('offset', options.offset.toString());
      if (options.startDate) params.append('start_date', options.startDate);
      if (options.endDate) params.append('end_date', options.endDate);
      if (options.type) params.append('type', options.type);
      if (options.status) params.append('status', options.status);
      if (options.currency) params.append('currency', options.currency);

      const queryString = params.toString();
      const endpoint = `/virtual-accounts/history${queryString ? `?${queryString}` : ''}`;

      const response = await bridgeRequest<BridgeVirtualAccountActivity[]>(endpoint);

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
          errorCode: response.error.code,
        };
      }

      console.log(`✅ Retrieved ${response.data?.length || 0} activities (all customers)`);
      
      return {
        success: true,
        data: response.data || [],
      };
    } catch (error) {
      console.error('❌ Error getting all virtual account activities:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Validate virtual account request before creating
   */
  validateVirtualAccountRequest: (
    request: BridgeVirtualAccountRequest
  ): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];

    // Validate source currency
    if (!virtualAccountService.isSourceCurrencySupported(request.source.currency)) {
      errors.push(`Source currency '${request.source.currency}' is not supported`);
    }

    // Validate destination currency
    if (!virtualAccountService.isDestinationCurrencySupported(request.destination.currency)) {
      errors.push(`Destination currency '${request.destination.currency}' is not supported`);
    }

    // Validate payment rail
    if (!virtualAccountService.isPaymentRailSupported(request.destination.payment_rail)) {
      errors.push(`Payment rail '${request.destination.payment_rail}' is not supported`);
    }

    // Validate developer fee (if provided)
    if (request.developer_fee_percent !== undefined) {
      const fee = parseFloat(request.developer_fee_percent);
      if (isNaN(fee) || fee < 0 || fee > 100) {
        errors.push('Developer fee percent must be a number between 0 and 100');
      }
    }

    // Validate address for crypto destinations
    if (request.destination.address && !request.destination.address.trim()) {
      errors.push('Destination address cannot be empty');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * Calculate estimated conversion based on current rates
   * Note: This is a placeholder - actual rates would come from Bridge
   */
  estimateConversion: async (
    fromCurrency: BridgeVirtualAccountSourceCurrency,
    toCurrency: BridgeVirtualAccountDestinationCurrency,
    amount: number
  ): Promise<{
    success: boolean;
    data?: {
      fromAmount: number;
      toAmount: number;
      rate: number;
      fee: number;
      totalCost: number;
    };
    error?: string;
  }> => {
    try {
      // This would typically call a Bridge API endpoint for real rates
      // For now, we'll use mock rates
      const mockRates: Record<string, Record<string, number>> = {
        usd: { usdc: 0.999, usdt: 0.998, dai: 0.997, usdb: 1.0, pyusd: 0.999, eurc: 0.85 },
        eur: { usdc: 1.08, usdt: 1.07, dai: 1.06, usdb: 1.09, pyusd: 1.08, eurc: 1.0 },
        mxn: { usdc: 0.056, usdt: 0.055, dai: 0.054, usdb: 0.057, pyusd: 0.056, eurc: 0.048 },
      };

      const rate = mockRates[fromCurrency]?.[toCurrency];
      if (!rate) {
        return {
          success: false,
          error: `Conversion rate not available for ${fromCurrency} to ${toCurrency}`,
        };
      }

      const fee = amount * 0.005; // 0.5% fee
      const toAmount = (amount - fee) * rate;
      const totalCost = amount;

      return {
        success: true,
        data: {
          fromAmount: amount,
          toAmount,
          rate,
          fee,
          totalCost,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to calculate conversion',
      };
    }
  },

  /**
   * Get circuit breaker status for monitoring
   */
  getCircuitBreakerStatus: () => {
    return {
      isOpen: !circuitBreaker.canExecute(),
      failures: circuitBreaker['failures'], // Access private property for monitoring
      state: circuitBreaker['state'],
      lastFailureTime: circuitBreaker['lastFailureTime'],
    };
  },

  /**
   * Reset circuit breaker manually (for admin use)
   */
  resetCircuitBreaker: () => {
    circuitBreaker.onSuccess();
    console.log('🟢 Circuit breaker manually reset');
  },

  /**
   * Update or create virtual account in Supabase
   */
  updateOrCreateInSupabase: async (
    virtualAccount: VirtualAccount
  ): Promise<{ success: boolean; data?: any; error?: string }> => {
    try {
      const { data: existing, error: fetchError } = await supabase
        .from('virtual_accounts')
        .select('id')
        .eq('bridge_virtual_account_id', virtualAccount.bridgeVirtualAccountId)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        // Error other than "not found"
        throw fetchError;
      }

      const supabaseData = {
        bridge_virtual_account_id: virtualAccount.bridgeVirtualAccountId,
        profile_id: virtualAccount.profileId,
        customer_id: virtualAccount.customerId,
        account_type: virtualAccount.accountType,
        account_number: virtualAccount.accountNumber,
        routing_number: virtualAccount.routingNumber,
        bank_name: virtualAccount.bankName,
        bank_code: virtualAccount.bankCode,
        country: virtualAccount.country,
        currency: virtualAccount.currency,
        status: virtualAccount.status,
        is_active: virtualAccount.isActive,
        current_balance: virtualAccount.currentBalance,
        available_balance: virtualAccount.availableBalance,
        pending_balance: virtualAccount.pendingBalance,
        description: virtualAccount.description,
        tags: virtualAccount.tags,
        metadata: virtualAccount.metadata,
        bridge_created_at: virtualAccount.bridgeCreatedAt,
        bridge_updated_at: virtualAccount.bridgeUpdatedAt || new Date().toISOString(),
        last_activity_at: virtualAccount.lastActivityAt,
        bridge_raw_data: virtualAccount.bridgeRawData,
        updatedAt: new Date().toISOString(),
      };

      // Generate a UUID for the id field using expo-crypto
      const generateUUID = () => {
        return Crypto.randomUUID();
      };

      let result;
      if (existing) {
        // Update existing record
        result = await supabase
          .from('virtual_accounts')
          .update(supabaseData)
          .eq('id', existing.id)
          .select()
          .single();
      } else {
        // Create new record
        result = await supabase
          .from('virtual_accounts')
          .insert({
            id: generateUUID(), // Generate UUID for primary key
            ...supabaseData,
            createdAt: new Date().toISOString(),
          })
          .select()
          .single();
      }

      if (result.error) {
        throw result.error;
      }

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      console.error('❌ Error updating/creating in Supabase:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Database operation failed',
      };
    }
  },

  /**
   * Check if customer can create account for specific currency
   * This would typically call Bridge API to check customer authorization
   */
  canCustomerCreateCurrencyAccount: async (
    customerId: string,
    currency: BridgeVirtualAccountSourceCurrency
  ): Promise<{ authorized: boolean; reason?: string }> => {
    try {
      // For now, implement basic validation based on supported currencies
      // In a real implementation, this would call Bridge API to check customer-specific restrictions
      
      if (!virtualAccountService.isSourceCurrencySupported(currency)) {
        return {
          authorized: false,
          reason: `La moneda ${currency.toUpperCase()} no está soportada`,
        };
      }

      // TODO: Add actual Bridge API call to check customer authorization
      // const customerResponse = await bridgeRequest<BridgeCustomer>(`/customers/${customerId}`);
      // Check customer capabilities, endorsements, etc.
      
      return {
        authorized: true,
      };
    } catch (error) {
      console.error('❌ Error checking customer authorization:', error);
      return {
        authorized: false,
        reason: 'No se pudo verificar la autorización del cliente',
      };
    }
  },

  /**
   * Bidirectional sync between Bridge and Supabase
   * - Bridge → Supabase: Create/update accounts that exist in Bridge
   * - Supabase → Bridge: Keep Supabase data updated with Bridge status
   * Returns sync results for store updates
   */
  syncVirtualAccountsWithBridge: async (
    customerId: string,
    profileId: string
  ): Promise<{
    success: boolean;
    changes?: {
      created: BridgeVirtualAccount[];
      updated: BridgeVirtualAccount[];
      deleted: string[]; // Bridge virtual account IDs
    };
    activeAccounts?: BridgeVirtualAccount[];
    error?: string;
  }> => {
    try {
      console.log('🔄 Starting bidirectional sync...');
      
      // Track changes for store updates
      const changes = {
        created: [] as BridgeVirtualAccount[],
        updated: [] as BridgeVirtualAccount[],
        deleted: [] as string[],
      };
      
      try {
          // 1. Get accounts from Bridge
          const bridgeResponse = await bridgeRequest<{count: number; data: BridgeVirtualAccount[]; pagination_token?: string | null}>(
            `/customers/${customerId}/virtual_accounts`
          );

          // 2. Get accounts from Supabase
          const supabaseResult = await virtualAccountService.getVirtualAccountsFromSupabase(profileId);

          const bridgeAccountsData = bridgeResponse.data?.data || [];
          
          if (!bridgeAccountsData || bridgeAccountsData.length === 0) {
            console.log('📭 No Bridge accounts found');
            return {
              success: true,
              changes: { created: [], updated: [], deleted: [] },
              activeAccounts: [],
            };
          }

          if (!supabaseResult.success || !supabaseResult.data) {
            console.log('📭 No Supabase accounts found');
            
            // Only Bridge accounts exist - sync all to Supabase
            for (const bridgeAccount of bridgeAccountsData) {
              const localAccount = convertBridgeVirtualAccountToLocal(bridgeAccount, profileId);
              await virtualAccountService.updateOrCreateInSupabase(localAccount);
            }
            console.log(`✅ Synced ${bridgeAccountsData.length} Bridge accounts to Supabase`);
            return {
              success: true,
              changes: { created: bridgeAccountsData, updated: [], deleted: [] },
              activeAccounts: bridgeAccountsData,
            };
          }

          // 3. Create lookup maps
          const bridgeAccountsMap = new Map(
            bridgeAccountsData.map(acc => [acc.id, acc])
          );
          
          const supabaseAccountsMap = new Map(
            supabaseResult.data.map(acc => [acc.bridge_virtual_account_id, acc])
          );

          let syncedCount = 0;
          let updatedCount = 0;
          let deletedCount = 0;

          // 4. Sync Bridge → Supabase (create/update or delete if inactive)
          for (const bridgeAccount of bridgeAccountsData) {
            try {
              const supabaseAccount = supabaseAccountsMap.get(bridgeAccount.id);
              
              // Check if Bridge account is inactive/deactivated
              const isInactive = bridgeAccount.status === 'deactivated' || bridgeAccount.status === 'inactive';
              
              if (isInactive) {
                // Delete inactive accounts from Supabase
                if (supabaseAccount) {
                  await supabase
                    .from('virtual_accounts')
                    .delete()
                    .eq('bridge_virtual_account_id', bridgeAccount.id);
                  
                  console.log(`🗑️ Deleted inactive account from Supabase: ${bridgeAccount.id} (status: ${bridgeAccount.status})`);
                  deletedCount++;
                  changes.deleted.push(bridgeAccount.id);
                }
                continue; // Skip further processing for inactive accounts
              }
              
              const localAccount = convertBridgeVirtualAccountToLocal(bridgeAccount, profileId);
              
              if (!supabaseAccount) {
                // New active account from Bridge - create in Supabase
                await virtualAccountService.updateOrCreateInSupabase(localAccount);
                syncedCount++;
                changes.created.push(bridgeAccount);
                console.log(`➕ Created new account in Supabase: ${bridgeAccount.id}`);
              } else {
                // Existing account - check if update needed
                const needsUpdate = (
                  supabaseAccount.status !== bridgeAccount.status ||
                  supabaseAccount.bridge_updated_at !== bridgeAccount.updated_at ||
                  JSON.stringify(supabaseAccount.metadata) !== JSON.stringify(bridgeAccount.metadata)
                );

                if (needsUpdate) {
                  await virtualAccountService.updateOrCreateInSupabase(localAccount);
                  updatedCount++;
                  changes.updated.push(bridgeAccount);
                  console.log(`🔄 Updated account in Supabase: ${bridgeAccount.id}`);
                }
              }
            } catch (accountSyncError) {
              console.warn(`⚠️ Failed to sync account ${bridgeAccount.id}:`, accountSyncError);
            }
          }

          // 5. Handle orphaned Supabase accounts (exist in Supabase but not in Bridge)
          for (const [bridgeId, supabaseAccount] of Array.from(supabaseAccountsMap)) {
            if (!bridgeAccountsMap.has(bridgeId)) {
              // Account exists in Supabase but not in Bridge
              // This could mean the account was deleted or deactivated in Bridge
              console.log(`🚨 Orphaned account found in Supabase: ${bridgeId}`);
              
              try {
                // Delete the account from Supabase since it no longer exists in Bridge
                await supabase
                  .from('virtual_accounts')
                  .delete()
                  .eq('bridge_virtual_account_id', bridgeId);
                
                console.log(`🗑️ Deleted orphaned account from Supabase: ${bridgeId}`);
                deletedCount++;
                changes.deleted.push(bridgeId);
              } catch (deleteError) {
                console.warn(`⚠️ Failed to delete orphaned account ${bridgeId}:`, deleteError);
              }
            }
          }

          console.log(`✅ Sync completed: ${syncedCount} created, ${updatedCount} updated, ${deletedCount} deleted`);
          
          // Return active accounts for store update
          const activeAccounts = bridgeAccountsData.filter(account => 
            account.status === 'activated' || account.status === 'active'
          );
          
          return {
            success: true,
            changes,
            activeAccounts,
          };
          
        } catch (syncError) {
          console.error('❌ Sync error:', syncError);
          return {
            success: false,
            error: syncError instanceof Error ? syncError.message : 'Sync failed',
          };
        }
      
    } catch (error) {
      console.error('❌ Failed to start sync:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to start sync',
      };
    }
  },
}; 