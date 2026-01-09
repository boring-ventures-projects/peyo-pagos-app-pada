/**
 * Backend External Account Service
 *
 * Handles external account operations through the centralized backend API.
 * Replaces direct Bridge.xyz and Supabase calls for improved security.
 *
 * Backend endpoints:
 * - POST /api/v1/external-accounts - Create external account
 * - GET /api/v1/external-accounts - List accounts with optional sync
 *
 * @see /dashboard-peyo-pagos/src/app/api/v1/external-accounts/route.ts
 */

import Constants from 'expo-constants';

// ============================================================================
// CONFIGURATION
// ============================================================================

const API_BASE_URL =
  Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_API_URL ||
  process.env.EXPO_PUBLIC_BACKEND_API_URL ||
  'http://localhost:3000'; // Default from test environment

console.log('[Backend External Account Service] Initialized');
console.log(`  Base URL: ${API_BASE_URL}`);

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Request payload for creating external account
 * Matches backend API schema
 */
export interface CreateExternalAccountRequest {
  email: string;
  currency: 'usd' | 'eur' | 'mxn' | 'brl';
  bank_name: string;
  account_owner_name: string;
  account_type: 'us' | 'iban' | 'clabe' | 'pix' | 'unknown';

  // US ACH fields
  account?: {
    account_number: string;
    routing_number: string;
    checking_or_savings?: 'checking' | 'savings';
  };

  // IBAN/SEPA fields
  iban?: {
    account_number: string;
    bic: string;
    country: string;
  };

  // CLABE/SPEI fields
  clabe?: {
    account_number: string;
  };

  // PIX fields
  pix?: {
    pix_key?: string;
    br_code?: string;
  };

  // Account owner details
  account_owner_type?: 'individual' | 'business';
  first_name?: string;
  last_name?: string;
  business_name?: string;

  // Address (required for most account types)
  address: {
    street_line_1: string;
    street_line_2?: string;
    city: string;
    state?: string;
    postal_code: string;
    country: string;
  };

  // Optional fields
  account_name?: string;
  sepa_reference?: string;
}

/**
 * External account response from backend
 */
export interface ExternalAccount {
  accountId: string;
  bridgeExternalAccountId: string;
  accountOwnerName: string;
  bankName: string;
  accountType: string;
  currency: string;
  lastFour: string | null;
  routingNumber?: string | null;
  iban?: string | null;
  bic?: string | null;
  clabeNumber?: string | null;
  isActive: boolean;
  beneficiaryAddressValid?: boolean;
  createdAt: string;
  bridgeCreatedAt?: string;
}

/**
 * List external accounts query parameters
 */
export interface ListExternalAccountsParams {
  email: string;
  syncWithBridge?: boolean;
  status?: 'active' | 'inactive' | 'all';
  page?: number;
  limit?: number;
}

/**
 * API error response
 */
export interface ApiError {
  message: string;
  code: string;
  details?: any;
}

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

// ============================================================================
// SERVICE METHODS
// ============================================================================

export const backendExternalAccountService = {
  /**
   * Create external account via backend API
   *
   * Backend handles:
   * - Bridge.xyz account creation
   * - Supabase persistence
   * - SPEI endorsement (automatic for MXN accounts)
   * - Validation and error handling
   *
   * @param data Account creation data
   * @returns Success response with account data or error
   */
  create: async (
    data: CreateExternalAccountRequest
  ): Promise<ApiResponse<ExternalAccount>> => {
    try {
      console.log(
        '[Backend External Account Service] Creating external account',
        {
          currency: data.currency,
          accountType: data.account_type,
          bankName: data.bank_name,
        }
      );

      const response = await fetch(`${API_BASE_URL}/api/v1/external-accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Future: 'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        console.error(
          '[Backend External Account Service] Create failed:',
          response.status,
          result
        );

        return {
          success: false,
          error: result.error || {
            message: 'Error al crear la cuenta bancaria',
            code: 'CREATE_FAILED',
          },
        };
      }

      console.log(
        '[Backend External Account Service] Account created successfully:',
        result.data.bridgeExternalAccountId
      );

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      console.error(
        '[Backend External Account Service] Create error:',
        error
      );

      return {
        success: false,
        error: {
          message: 'Error de conexión con el servidor',
          code: 'NETWORK_ERROR',
          details: error instanceof Error ? error.message : String(error),
        },
      };
    }
  },

  /**
   * List external accounts with optional Bridge sync
   *
   * @param params Query parameters
   * @returns Success response with accounts array or error
   */
  list: async (
    params: ListExternalAccountsParams
  ): Promise<ApiResponse<ExternalAccount[]>> => {
    try {
      const queryParams = new URLSearchParams({
        email: params.email,
        syncWithBridge: (params.syncWithBridge ?? false).toString(),
        status: params.status || 'active',
        page: (params.page || 1).toString(),
        limit: (params.limit || 100).toString(),
      });

      console.log(
        '[Backend External Account Service] Listing external accounts',
        {
          email: params.email,
          syncWithBridge: params.syncWithBridge,
          status: params.status,
        }
      );

      const response = await fetch(
        `${API_BASE_URL}/api/v1/external-accounts?${queryParams}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            // Future: 'Authorization': `Bearer ${token}`
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        console.error(
          '[Backend External Account Service] List failed:',
          response.status,
          result
        );

        return {
          success: false,
          error: result.error || {
            message: 'Error al cargar las cuentas bancarias',
            code: 'LIST_FAILED',
          },
        };
      }

      console.log(
        '[Backend External Account Service] Accounts loaded:',
        result.data.external_accounts.length
      );

      return {
        success: true,
        data: result.data.external_accounts,
      };
    } catch (error) {
      console.error('[Backend External Account Service] List error:', error);

      return {
        success: false,
        error: {
          message: 'Error de conexión con el servidor',
          code: 'NETWORK_ERROR',
          details: error instanceof Error ? error.message : String(error),
        },
      };
    }
  },

  /**
   * Sync external accounts from Bridge to Supabase
   *
   * @param params Query parameters
   * @returns Success response with sync summary or error
   */
  sync: async (params: {
    email: string;
  }): Promise<
    ApiResponse<{
      message: string;
      sync_summary: {
        total_in_bridge: number;
        total_in_supabase_before: number;
        created: number;
        updated: number;
        deactivated: number;
      };
    }>
  > => {
    try {
      console.log(
        '[Backend External Account Service] Syncing external accounts',
        {
          email: params.email,
        }
      );

      const response = await fetch(
        `${API_BASE_URL}/api/v1/external-accounts/sync`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: params.email,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        console.error(
          '[Backend External Account Service] Sync failed:',
          response.status,
          result
        );

        return {
          success: false,
          error: result.error || {
            message: 'Error al sincronizar cuentas',
            code: 'SYNC_FAILED',
          },
        };
      }

      console.log(
        '[Backend External Account Service] Sync complete:',
        result.data.sync_summary
      );

      return {
        success: true,
        data: result.data,
      };
    } catch (error) {
      console.error('[Backend External Account Service] Sync error:', error);

      return {
        success: false,
        error: {
          message: 'Error de conexión con el servidor',
          code: 'NETWORK_ERROR',
          details: error instanceof Error ? error.message : String(error),
        },
      };
    }
  },
};
