// Bridge Transfers Service - Customer Transfers API
// https://apidocs.bridge.xyz/api-reference/customers/get-all-transfers

import { getBridgeConfig } from '../lib/bridge-config';

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()

interface BridgeTransferResponse {
  id: string;
  customer_id: string;
  amount: string;
  currency: string;
  source_payment_rail: string;
  destination_payment_rail: string;
  source_currency: string;
  destination_currency: string;
  state: string;
  created_at: string;
  updated_at: string;
  source_deposit_id?: string;
  destination_deposit_id?: string;
  external_account_id?: string;
  liquidation_address_id?: string;
  on_behalf_of?: string;
  developer_fee?: string;
  // Add other fields as needed based on Bridge API response
}

interface BridgeTransfersListResponse {
  data: BridgeTransferResponse[];
  has_next_page: boolean;
  next_page_token?: string;
}

interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
}

export class BridgeTransfersService {
  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<ServiceResponse<T>> {
    try {
      // Get Bridge configuration from secure backend
      const bridgeConfig = await getBridgeConfig();

      if (!bridgeConfig.apiKey) {
        return {
          success: false,
          error: 'Bridge API key not configured'
        };
      }

      const url = `${bridgeConfig.apiUrl}${endpoint}`;

      console.log(`🌉 Making Bridge API request to: ${endpoint}`);

      const response = await fetch(url, {
        ...options,
        headers: {
          'Api-Key': bridgeConfig.apiKey,
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const responseText = await response.text();
      // console.log(`🌉 Bridge API response status: ${response.status}`);

      if (!response.ok) {
        console.error(`🌉 Bridge API error response:`, responseText);
        return {
          success: false,
          error: `Bridge API error: ${response.status} ${response.statusText}`,
          statusCode: response.status
        };
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('🌉 Error parsing Bridge API response:', parseError);
        return {
          success: false,
          error: 'Invalid JSON response from Bridge API'
        };
      }

      // console.log(`🌉 Bridge API request successful:`, {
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
      console.error(`🌉 Bridge API request failed:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get all transfers for a customer
   * @param customerId - Bridge customer ID
   * @param limit - Number of transfers to retrieve (default 50, max 100)
   * @param startingAfter - Cursor for pagination
   * @returns Promise with transfers data
   */
  async getCustomerTransfers(
    customerId: string, 
    limit: number = 50, 
    startingAfter?: string
  ): Promise<ServiceResponse<BridgeTransfersListResponse>> {
    if (!customerId) {
      return {
        success: false,
        error: 'Customer ID is required'
      };
    }

    const params = new URLSearchParams();
    params.append('limit', Math.min(limit, 100).toString()); // Max 100 per API docs
    
    if (startingAfter) {
      params.append('starting_after', startingAfter);
    }

    const endpoint = `/customers/${customerId}/transfers?${params.toString()}`;
    return await this.makeRequest<BridgeTransfersListResponse>(endpoint);
  }

  /**
   * Get all transfers for a customer with automatic pagination
   * @param customerId - Bridge customer ID
   * @param maxTransfers - Maximum number of transfers to retrieve (default 200)
   * @returns Promise with all transfers data
   */
  async getAllCustomerTransfers(
    customerId: string, 
    maxTransfers: number = 100
  ): Promise<ServiceResponse<BridgeTransferResponse[]>> {
    if (!customerId) {
      return {
        success: false,
        error: 'Customer ID is required'
      };
    }

    console.log(`🌉 Fetching all transfers for customer: ${customerId}, max: ${maxTransfers}`);
    
    const allTransfers: BridgeTransferResponse[] = [];
    let nextPageToken: string | undefined;
    let currentPage = 0;
    const maxPages = Math.ceil(maxTransfers / 50); // 50 per page

    try {
      do {
        currentPage++;
        console.log(`🌉 Fetching page ${currentPage}/${maxPages}`);
        
        const response = await this.getCustomerTransfers(
          customerId, 
          Math.min(50, maxTransfers - allTransfers.length),
          nextPageToken
        );

        if (!response.success || !response.data) {
          return {
            success: false,
            error: response.error || 'Failed to fetch transfers'
          };
        }

        const { data = [], has_next_page = false, next_page_token } = response.data || {};
        if (Array.isArray(data)) {
          allTransfers.push(...data);
        }
        
        console.log(`🌉 Page ${currentPage}: Got ${data.length} transfers, total: ${allTransfers.length}`);

        // Check if we should continue
        nextPageToken = has_next_page ? next_page_token : undefined;
        
        // Stop if we've reached the max or no more pages
        if (allTransfers.length >= maxTransfers || !has_next_page) {
          break;
        }

      } while (nextPageToken && currentPage < maxPages);

      console.log(`🌉 Completed fetching transfers: ${allTransfers.length} total transfers`);

      return {
        success: true,
        data: allTransfers.slice(0, maxTransfers) // Ensure we don't exceed the limit
      };
    } catch (error) {
      console.error('🌉 Error in getAllCustomerTransfers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get a specific transfer by ID
   * @param customerId - Bridge customer ID
   * @param transferId - Bridge transfer ID
   * @returns Promise with transfer data
   */
  async getTransfer(
    customerId: string, 
    transferId: string
  ): Promise<ServiceResponse<BridgeTransferResponse>> {
    if (!customerId || !transferId) {
      return {
        success: false,
        error: 'Customer ID and Transfer ID are required'
      };
    }

    const endpoint = `/customers/${customerId}/transfers/${transferId}`;
    return await this.makeRequest<BridgeTransferResponse>(endpoint);
  }

  /**
   * Get recent transfers (last 30 days) for a customer
   * @param customerId - Bridge customer ID
   * @param limit - Number of recent transfers to retrieve (default 20)
   * @returns Promise with recent transfers data
   */
  async getRecentTransfers(
    customerId: string, 
    limit: number = 20
  ): Promise<ServiceResponse<BridgeTransferResponse[]>> {
    console.log(`🌉 Fetching recent ${limit} transfers for customer: ${customerId}`);
    
    const response = await this.getCustomerTransfers(customerId, limit);
    
    if (!response.success || !response.data) {
      return {
        success: false,
        error: response.error || 'Failed to fetch recent transfers'
      };
    }

    // Filter for recent transfers (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentTransfers = response.data.data.filter(transfer => {
      const transferDate = new Date(transfer.created_at);
      return transferDate >= thirtyDaysAgo;
    });

    console.log(`🌉 Found ${recentTransfers.length} recent transfers`);

    return {
      success: true,
      data: recentTransfers
    };
  }
}

// Export singleton instance
export const bridgeTransfersService = new BridgeTransfersService();