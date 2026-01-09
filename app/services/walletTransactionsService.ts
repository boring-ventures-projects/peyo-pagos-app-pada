// Wallet Transactions Service - Bridge Wallet Transaction History API
// https://apidocs.bridge.xyz/api-reference/bridge-wallets/get-transaction-history-for-a-bridge-wallet

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()
import { getBridgeConfig } from '../lib/bridge-config';

interface BridgeWalletTransaction {
  id: string;
  customer_id: string;
  wallet_id: string;
  amount: string;
  developer_fee?: string;
  source_payment_rail?: string;
  source_currency?: string;
  destination_payment_rail?: string;
  destination_currency?: string;
  created_at: string;
  updated_at: string;
  state?: string;
  external_account_id?: string;
  liquidation_address_id?: string;
  transfer_id?: string;
  // Add other fields as needed based on Bridge API response
}

interface BridgeWalletTransactionsResponse {
  data: BridgeWalletTransaction[];
  has_next_page: boolean;
  next_page_token?: string;
}

interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
}

export class WalletTransactionsService {
  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<ServiceResponse<T>> {
    let bridgeConfig;
    try {
      bridgeConfig = await getBridgeConfig();
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get Bridge configuration'
      };
    }

    const url = `${bridgeConfig.apiUrl}${endpoint}`;

    try {
      // console.log(`🏦 Making Bridge Wallet API request to: ${endpoint}`);
      // console.log(`🔍 DEBUG - Full wallet URL: ${url}`);

      const response = await fetch(url, {
        ...options,
        headers: {
          'Api-Key': bridgeConfig.apiKey,
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const responseText = await response.text();
      // console.log(`🏦 Bridge Wallet API response status: ${response.status}`);

      if (!response.ok) {
        console.error(`🏦 Bridge Wallet API error response:`, responseText);
        return {
          success: false,
          error: `Bridge Wallet API error: ${response.status} ${response.statusText}`,
          statusCode: response.status
        };
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('🏦 Error parsing Bridge Wallet API response:', parseError);
        return {
          success: false,
          error: 'Invalid JSON response from Bridge Wallet API'
        };
      }

      // console.log(`🏦 Bridge Wallet API request successful:`, {
      //   endpoint,
      //   dataLength: Array.isArray(data?.data) ? data.data.length : 'not-array',
      //   hasNextPage: data?.has_next_page
      // });

      return {
        success: true,
        data,
        statusCode: response.status
      };
    } catch (error) {
      console.error(`🏦 Bridge Wallet API request failed:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get transaction history for a specific wallet
   * @param walletId - Bridge wallet ID
   * @param limit - Number of transactions to retrieve (default 50, max 100)
   * @param startingAfter - Cursor for pagination
   * @returns Promise with transaction history data
   */
  async getWalletTransactions(
    walletId: string, 
    limit: number = 50, 
    startingAfter?: string
  ): Promise<ServiceResponse<BridgeWalletTransactionsResponse>> {
    if (!walletId) {
      return {
        success: false,
        error: 'Wallet ID is required'
      };
    }

    const params = new URLSearchParams();
    params.append('limit', Math.min(limit, 100).toString()); // Max 100 per API docs
    
    if (startingAfter) {
      params.append('starting_after', startingAfter);
    }

    const endpoint = `/wallets/${walletId}/history?${params.toString()}`;
    return await this.makeRequest<BridgeWalletTransactionsResponse>(endpoint);
  }

  /**
   * Get all transactions for a wallet with automatic pagination
   * @param walletId - Bridge wallet ID
   * @param maxTransactions - Maximum number of transactions to retrieve (default 200)
   * @returns Promise with all wallet transactions
   */
  async getAllWalletTransactions(
    walletId: string, 
    maxTransactions: number = 200
  ): Promise<ServiceResponse<BridgeWalletTransaction[]>> {
    if (!walletId) {
      return {
        success: false,
        error: 'Wallet ID is required'
      };
    }

    // console.log(`🏦 Fetching all transactions for wallet: ${walletId}, max: ${maxTransactions}`);
    
    const allTransactions: BridgeWalletTransaction[] = [];
    let nextPageToken: string | undefined;
    let currentPage = 0;
    const maxPages = Math.ceil(maxTransactions / 50);

    try {
      do {
        currentPage++;
        // console.log(`🏦 Fetching page ${currentPage}/${maxPages} for wallet ${walletId}`);
        
        const response = await this.getWalletTransactions(
          walletId, 
          Math.min(50, maxTransactions - allTransactions.length),
          nextPageToken
        );

        if (!response.success || !response.data) {
          return {
            success: false,
            error: response.error || 'Failed to fetch wallet transactions'
          };
        }

        const { data = [], has_next_page = false, next_page_token } = response.data || {};
        if (Array.isArray(data)) {
          allTransactions.push(...data);
        }
        
        // console.log(`🏦 Page ${currentPage}: Got ${data.length} transactions, total: ${allTransactions.length}`);

        nextPageToken = has_next_page ? next_page_token : undefined;
        
        if (allTransactions.length >= maxTransactions || !has_next_page) {
          break;
        }

      } while (nextPageToken && currentPage < maxPages);

      // console.log(`🏦 Completed fetching wallet transactions: ${allTransactions.length} total`);

      return {
        success: true,
        data: allTransactions.slice(0, maxTransactions)
      };
    } catch (error) {
      console.error('🏦 Error in getAllWalletTransactions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get transactions for multiple wallets
   * @param walletIds - Array of Bridge wallet IDs
   * @param maxTransactionsPerWallet - Maximum transactions per wallet (default 100)
   * @returns Promise with combined transactions from all wallets
   */
  async getMultipleWalletsTransactions(
    walletIds: string[], 
    maxTransactionsPerWallet: number = 100
  ): Promise<ServiceResponse<BridgeWalletTransaction[]>> {
    if (!walletIds || walletIds.length === 0) {
      return {
        success: false,
        error: 'Wallet IDs array is required and cannot be empty'
      };
    }

    // console.log(`🏦 Fetching transactions for ${walletIds.length} wallets`);
    
    const allTransactions: BridgeWalletTransaction[] = [];
    const errors: string[] = [];

    try {
      // Fetch transactions for all wallets in parallel
      const promises = walletIds.map(async (walletId, index) => {
        // console.log(`🏦 Fetching transactions for wallet ${index + 1}/${walletIds.length}: ${walletId}`);
        
        const result = await this.getAllWalletTransactions(walletId, maxTransactionsPerWallet);
        
        if (result.success && result.data) {
          return result.data;
        } else {
          errors.push(`Wallet ${walletId}: ${result.error || 'Unknown error'}`);
          return [];
        }
      });

      const results = await Promise.all(promises);
      
      // Combine all transactions
      results.forEach(transactions => {
        allTransactions.push(...transactions);
      });

      // Sort by created_at (newest first)
      allTransactions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      // console.log(`🏦 Total transactions from ${walletIds.length} wallets: ${allTransactions.length}`);
      
      if (errors.length > 0) {
        console.warn('🏦 Some wallets had errors:', errors);
      }

      return {
        success: true,
        data: allTransactions
      };
    } catch (error) {
      console.error('🏦 Error in getMultipleWalletsTransactions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get recent transactions for a wallet (last 30 days)
   * @param walletId - Bridge wallet ID
   * @param limit - Number of recent transactions to retrieve (default 20)
   * @returns Promise with recent wallet transactions
   */
  async getRecentWalletTransactions(
    walletId: string, 
    limit: number = 20
  ): Promise<ServiceResponse<BridgeWalletTransaction[]>> {
    // console.log(`🏦 Fetching recent ${limit} transactions for wallet: ${walletId}`);
    
    const response = await this.getWalletTransactions(walletId, limit);
    
    if (!response.success || !response.data) {
      return {
        success: false,
        error: response.error || 'Failed to fetch recent wallet transactions'
      };
    }

    // Filter for recent transactions (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentTransactions = response.data.data.filter(transaction => {
      const transactionDate = new Date(transaction.created_at);
      return transactionDate >= thirtyDaysAgo;
    });

    // console.log(`🏦 Found ${recentTransactions.length} recent transactions for wallet ${walletId}`);

    return {
      success: true,
      data: recentTransactions
    };
  }

  /**
   * Get recent transactions for multiple wallets (last 30 days)
   * @param walletIds - Array of Bridge wallet IDs
   * @param limitPerWallet - Transactions per wallet (default 20)
   * @returns Promise with recent transactions from all wallets
   */
  async getRecentMultipleWalletsTransactions(
    walletIds: string[], 
    limitPerWallet: number = 20
  ): Promise<ServiceResponse<BridgeWalletTransaction[]>> {
    if (!walletIds || walletIds.length === 0) {
      return {
        success: false,
        error: 'Wallet IDs array is required and cannot be empty'
      };
    }

    //  console.log(`🏦 Fetching recent transactions for ${walletIds.length} wallets`);
    
    const allTransactions: BridgeWalletTransaction[] = [];
    const errors: string[] = [];

    try {
      const promises = walletIds.map(async (walletId) => {
        const result = await this.getRecentWalletTransactions(walletId, limitPerWallet);
        
        if (result.success && result.data) {
          return result.data;
        } else {
          errors.push(`Wallet ${walletId}: ${result.error || 'Unknown error'}`);
          return [];
        }
      });

      const results = await Promise.all(promises);
      
      results.forEach(transactions => {
        allTransactions.push(...transactions);
      });

      // Sort by created_at (newest first)
      allTransactions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      // console.log(`🏦 Total recent transactions: ${allTransactions.length}`);

      return {
        success: true,
        data: allTransactions
      };
    } catch (error) {
      console.error('🏦 Error in getRecentMultipleWalletsTransactions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }
}

// Export singleton instance
export const walletTransactionsService = new WalletTransactionsService();