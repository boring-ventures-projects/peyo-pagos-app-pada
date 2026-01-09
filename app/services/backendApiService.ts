/**
 * Backend API Service
 *
 * Centralized service for communicating with the Peyo Pagos backend API.
 * Handles authentication, retry logic, error handling, and request formatting.
 *
 * @see Backend Implementation: dashboard-peyo-pagos/src/app/api/v1/
 */

import { supabase } from './supabaseClient';
import type {
  BackendApiResponse,
  CreateTransferParams,
  CreateTransferResponse,
  TransferFilters,
  GetTransfersResponse,
  TransactionFilters,
  GetTransactionsResponse,
  AuthHeaders,
} from '../types/BackendApiTypes';

const BACKEND_API_URL = process.env.EXPO_PUBLIC_BACKEND_API_URL || 'http://localhost:3000';

/**
 * Backend API Service Class
 *
 * Provides methods for interacting with the backend API with:
 * - Automatic Supabase JWT authentication
 * - Retry logic with exponential backoff
 * - Comprehensive error handling
 * - Request/response logging
 */
export class BackendApiService {
  /**
   * Get authentication headers with Supabase JWT token
   * @returns Authorization headers (or just Content-Type in dev mode without auth)
   *
   * ⚠️ DEVELOPMENT MODE: Returns headers without authentication if no session
   * TODO: Make authentication required for production
   */
  private async getAuthHeaders(): Promise<AuthHeaders> {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();

      // ⚠️ DEVELOPMENT MODE: Allow requests without authentication
      if (error || !session) {
        console.warn('⚠️ [Dev Mode] No authentication session - proceeding without JWT');
        return {
          'Authorization': `Bearer dev-mode-no-auth`,
          'Content-Type': 'application/json',
        };
      }

      return {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      };
    } catch (error) {
      console.error('❌ Error getting auth headers:', error);
      // In dev mode, continue without auth instead of throwing
      console.warn('⚠️ [Dev Mode] Continuing without authentication');
      return {
        'Authorization': `Bearer dev-mode-no-auth`,
        'Content-Type': 'application/json',
      };
    }
  }

  /**
   * Make authenticated request to backend API with retry logic
   * @param endpoint - API endpoint (e.g., '/api/v1/transfers')
   * @param options - Fetch options
   * @returns Backend API response
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<BackendApiResponse<T>> {
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const headers = await this.getAuthHeaders();
        const url = `${BACKEND_API_URL}${endpoint}`;

        console.log(`🔄 Backend API ${options.method || 'GET'}: ${endpoint} (attempt ${attempt})`);

        const response = await fetch(url, {
          ...options,
          headers: {
            ...headers,
            ...options.headers,
          },
        });

        const data = await response.json();

        // Handle error responses
        if (!response.ok) {
          // 401 = token expired
          if (response.status === 401) {
            console.warn('⚠️ Backend API: 401 Unauthorized (ignoring in dev mode)');
            // In dev mode, log but don't throw - backend should accept dev-mode-no-auth
            // throw new Error('Session expired - please log in again');
          }

          // 400 = validation error (don't retry)
          if (response.status === 400) {
            console.error('❌ Backend API: Validation error', data.error);
            throw new Error(data.error?.message || 'Invalid request');
          }

          // 500 = server error (retry)
          if (response.status >= 500 && attempt < maxRetries) {
            console.warn(`⚠️ Backend API: Server error (${response.status}), retrying...`);
            lastError = new Error(data.error?.message || 'Server error');
            await this.sleep(1000 * Math.pow(2, attempt));
            continue;
          }

          throw new Error(data.error?.message || 'Request failed');
        }

        console.log(`✅ Backend API Success: ${endpoint}`);
        return data;

      } catch (error) {
        console.error(`❌ Backend API Error (attempt ${attempt}):`, error);
        lastError = error as Error;

        // Network errors - retry
        if (error instanceof TypeError && attempt < maxRetries) {
          console.warn(`⚠️ Network error, retrying... (attempt ${attempt}/${maxRetries})`);
          await this.sleep(1000 * Math.pow(2, attempt));
          continue;
        }

        // Other errors - don't retry
        break;
      }
    }

    // All retries failed
    return {
      success: false,
      error: {
        message: lastError?.message || 'Request failed after retries',
        code: 'NETWORK_ERROR',
      },
    };
  }

  /**
   * Sleep for specified milliseconds (used for retry backoff)
   * @param ms - Milliseconds to sleep
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ============================================================================
  // Transfer Operations
  // ============================================================================

  /**
   * Create a new transfer
   * @param params - Transfer parameters
   * @returns Transfer creation response
   */
  async createTransfer(
    params: CreateTransferParams
  ): Promise<BackendApiResponse<CreateTransferResponse>> {
    console.log('🔄 Creating transfer via backend API:', {
      source: params.source.type,
      destination: params.destination.type,
      amount: params.amount,
      currency: params.currency,
    });

    return this.request<CreateTransferResponse>('/api/v1/transfers', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * Get user's transfer history with pagination and filtering
   * @param filters - Optional filters and pagination
   * @returns Paginated transfers response
   */
  async getTransfers(
    filters?: TransferFilters
  ): Promise<BackendApiResponse<GetTransfersResponse>> {
    console.log('🔄 Fetching transfers from backend API:', filters);

    // Build query parameters
    const params = new URLSearchParams();
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.status) params.append('status', filters.status);
    if (filters?.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params.append('dateTo', filters.dateTo);
    if (filters?.currency) params.append('currency', filters.currency);
    if (filters?.sortBy) params.append('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.append('sortOrder', filters.sortOrder);

    const queryString = params.toString();
    const endpoint = `/api/v1/transfers${queryString ? `?${queryString}` : ''}`;

    return this.request<GetTransfersResponse>(endpoint, {
      method: 'GET',
    });
  }

  /**
   * Get a specific transfer by ID
   * @param transferId - Transfer ID
   * @returns Transfer details
   */
  async getTransferById(
    transferId: string
  ): Promise<BackendApiResponse<any>> {
    console.log('🔄 Fetching transfer by ID:', transferId);

    return this.request<any>(`/api/v1/transfers/${transferId}`, {
      method: 'GET',
    });
  }

  /**
   * Get unified transaction history across all sources
   * @param filters - Optional filters and pagination
   * @returns Paginated unified transactions response
   */
  async getUnifiedTransactions(
    filters?: TransactionFilters
  ): Promise<BackendApiResponse<GetTransactionsResponse>> {
    console.log('🔄 Fetching unified transactions from backend API:', filters);

    // Build query parameters
    const params = new URLSearchParams();
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.type) params.append('type', filters.type);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params.append('dateTo', filters.dateTo);
    if (filters?.currency) params.append('currency', filters.currency);
    if (filters?.sortBy) params.append('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.append('sortOrder', filters.sortOrder);

    const queryString = params.toString();
    const endpoint = `/api/v1/transactions${queryString ? `?${queryString}` : ''}`;

    return this.request<GetTransactionsResponse>(endpoint, {
      method: 'GET',
    });
  }

  // ============================================================================
  // Wallet Operations
  // ============================================================================

  /**
   * Create a new wallet via backend API
   * @param params - Wallet creation parameters
   * @returns Wallet creation response
   */
  async createWallet(
    params: {
      customer_id: string;
      chain: 'solana' | 'base';
      currency?: string;
      walletTag?: string;
      bridgeTags?: string[];
      firstWallet?: boolean;
      wallet_name?: string;
      wallet_color?: string;
    }
  ): Promise<BackendApiResponse<any>> {
    console.log('🔄 Creating wallet via backend API:', {
      chain: params.chain,
      currency: params.currency,
      wallet_name: params.wallet_name,
      wallet_color: params.wallet_color,
    });

    return this.request<any>('/api/v1/wallets', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Check if user is authenticated
   * @returns True if authenticated, false otherwise
   */
  async isAuthenticated(): Promise<boolean> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return !!session;
    } catch {
      return false;
    }
  }

  /**
   * Refresh authentication session
   * @returns True if refresh successful, false otherwise
   */
  async refreshSession(): Promise<boolean> {
    try {
      const { data: { session }, error } = await supabase.auth.refreshSession();
      if (error || !session) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const backendApiService = new BackendApiService();
