// Liquidation History Service - Liquidation Address Drain History API
// https://apidocs.bridge.xyz/api-reference/liquidation-addresses/get-drain-history-of-a-liquidation-address

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()
import { getBridgeConfig } from '../lib/bridge-config';

interface BridgeLiquidationDrain {
  id: string;
  liquidation_address_id: string;
  customer_id: string;
  amount: string;
  currency: string;
  destination_address: string;
  chain: string;
  transaction_hash?: string;
  state: string;
  created_at: string;
  updated_at: string;
  fee_amount?: string;
  fee_currency?: string;
  destination_payment_rail?: string;
  destination_currency?: string;
  // Add other fields as needed based on Bridge API response
}

interface BridgeLiquidationDrainsResponse {
  data: BridgeLiquidationDrain[];
  has_next_page: boolean;
  next_page_token?: string;
}

interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
}

export class LiquidationHistoryService {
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
      console.log(`🏗️ Making Bridge Liquidation API request to: ${endpoint}`);

      const response = await fetch(url, {
        ...options,
        headers: {
          'Api-Key': bridgeConfig.apiKey,
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const responseText = await response.text();
      console.log(`🏗️ Bridge Liquidation API response status: ${response.status}`);

      if (!response.ok) {
        console.error(`🏗️ Bridge Liquidation API error response:`, responseText);
        return {
          success: false,
          error: `Bridge Liquidation API error: ${response.status} ${response.statusText}`,
          statusCode: response.status
        };
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('🏗️ Error parsing Bridge Liquidation API response:', parseError);
        return {
          success: false,
          error: 'Invalid JSON response from Bridge Liquidation API'
        };
      }

      console.log(`🏗️ Bridge Liquidation API request successful:`, {
        endpoint,
        dataLength: Array.isArray(data?.data) ? data.data.length : 'not-array',
        hasNextPage: data?.has_next_page
      });

      return {
        success: true,
        data,
        statusCode: response.status
      };
    } catch (error) {
      console.error(`🏗️ Bridge Liquidation API request failed:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get drain history for a specific liquidation address
   * @param liquidationAddressId - Bridge liquidation address ID
   * @param limit - Number of drains to retrieve (default 50, max 100)
   * @param startingAfter - Cursor for pagination
   * @returns Promise with drain history data
   */
  async getLiquidationDrains(
    customerId: string,
    liquidationAddressId: string, 
    limit: number = 50, 
    startingAfter?: string
  ): Promise<ServiceResponse<BridgeLiquidationDrainsResponse>> {
    if (!customerId || !liquidationAddressId) {
      return {
        success: false,
        error: 'Customer ID and Liquidation address ID are required'
      };
    }

    const params = new URLSearchParams();
    params.append('limit', Math.min(limit, 100).toString()); // Max 100 per API docs
    
    if (startingAfter) {
      params.append('starting_after', startingAfter);
    }

    const endpoint = `/customers/${customerId}/liquidation_addresses/${liquidationAddressId}/drains?${params.toString()}`;
    return await this.makeRequest<BridgeLiquidationDrainsResponse>(endpoint);
  }

  /**
   * Get all drains for a liquidation address with automatic pagination
   * @param liquidationAddressId - Bridge liquidation address ID
   * @param maxDrains - Maximum number of drains to retrieve (default 200)
   * @returns Promise with all liquidation drains
   */
  async getAllLiquidationDrains(
    customerId: string,
    liquidationAddressId: string, 
    maxDrains: number = 200
  ): Promise<ServiceResponse<BridgeLiquidationDrain[]>> {
    if (!customerId || !liquidationAddressId) {
      return {
        success: false,
        error: 'Customer ID and Liquidation address ID are required'
      };
    }

    console.log(`🏗️ Fetching all drains for liquidation address: ${liquidationAddressId}, max: ${maxDrains}`);
    
    const allDrains: BridgeLiquidationDrain[] = [];
    let nextPageToken: string | undefined;
    let currentPage = 0;
    const maxPages = Math.ceil(maxDrains / 50);

    try {
      do {
        currentPage++;
        console.log(`🏗️ Fetching page ${currentPage}/${maxPages} for liquidation ${liquidationAddressId}`);
        
        const response = await this.getLiquidationDrains(
          customerId,
          liquidationAddressId, 
          Math.min(50, maxDrains - allDrains.length),
          nextPageToken
        );

        if (!response.success || !response.data) {
          return {
            success: false,
            error: response.error || 'Failed to fetch liquidation drains'
          };
        }

        const { data = [], has_next_page = false, next_page_token } = response.data || {};
        if (Array.isArray(data)) {
          allDrains.push(...data);
        }
        
        console.log(`🏗️ Page ${currentPage}: Got ${data.length} drains, total: ${allDrains.length}`);

        nextPageToken = has_next_page ? next_page_token : undefined;
        
        if (allDrains.length >= maxDrains || !has_next_page) {
          break;
        }

      } while (nextPageToken && currentPage < maxPages);

      console.log(`🏗️ Completed fetching liquidation drains: ${allDrains.length} total`);

      return {
        success: true,
        data: allDrains.slice(0, maxDrains)
      };
    } catch (error) {
      console.error('🏗️ Error in getAllLiquidationDrains:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get drains for multiple liquidation addresses
   * @param liquidationAddressIds - Array of Bridge liquidation address IDs
   * @param maxDrainsPerAddress - Maximum drains per address (default 100)
   * @returns Promise with combined drains from all addresses
   */
  async getMultipleLiquidationDrains(
    customerId: string,
    liquidationAddressIds: string[], 
    maxDrainsPerAddress: number = 100
  ): Promise<ServiceResponse<BridgeLiquidationDrain[]>> {
    if (!liquidationAddressIds || liquidationAddressIds.length === 0) {
      return {
        success: false,
        error: 'Liquidation address IDs array is required and cannot be empty'
      };
    }

    console.log(`🏗️ Fetching drains for ${liquidationAddressIds.length} liquidation addresses`);
    
    const allDrains: BridgeLiquidationDrain[] = [];
    const errors: string[] = [];

    try {
      // Fetch drains for all addresses in parallel
      const promises = liquidationAddressIds.map(async (addressId, index) => {
        console.log(`🏗️ Fetching drains for address ${index + 1}/${liquidationAddressIds.length}: ${addressId}`);
        
        const result = await this.getAllLiquidationDrains(customerId, addressId, maxDrainsPerAddress);
        
        if (result.success && result.data) {
          return result.data;
        } else {
          errors.push(`Address ${addressId}: ${result.error || 'Unknown error'}`);
          return [];
        }
      });

      const results = await Promise.all(promises);
      
      // Combine all drains
      results.forEach(drains => {
        allDrains.push(...drains);
      });

      // Sort by created_at (newest first)
      allDrains.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      console.log(`🏗️ Total drains from ${liquidationAddressIds.length} addresses: ${allDrains.length}`);
      
      if (errors.length > 0) {
        console.warn('🏗️ Some addresses had errors:', errors);
      }

      return {
        success: true,
        data: allDrains
      };
    } catch (error) {
      console.error('🏗️ Error in getMultipleLiquidationDrains:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Get recent drains for a liquidation address (last 30 days)
   * @param liquidationAddressId - Bridge liquidation address ID
   * @param limit - Number of recent drains to retrieve (default 20)
   * @returns Promise with recent liquidation drains
   */
  async getRecentLiquidationDrains(
    customerId: string,
    liquidationAddressId: string, 
    limit: number = 20
  ): Promise<ServiceResponse<BridgeLiquidationDrain[]>> {
    console.log(`🏗️ Fetching recent ${limit} drains for liquidation address: ${liquidationAddressId}`);
    
    const response = await this.getLiquidationDrains(customerId, liquidationAddressId, limit);
    
    if (!response.success || !response.data) {
      return {
        success: false,
        error: response.error || 'Failed to fetch recent liquidation drains'
      };
    }

    // Filter for recent drains (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentDrains = response.data.data.filter(drain => {
      const drainDate = new Date(drain.created_at);
      return drainDate >= thirtyDaysAgo;
    });

    console.log(`🏗️ Found ${recentDrains.length} recent drains for address ${liquidationAddressId}`);

    return {
      success: true,
      data: recentDrains
    };
  }

  /**
   * Get recent drains for multiple liquidation addresses (last 30 days)
   * @param liquidationAddressIds - Array of Bridge liquidation address IDs
   * @param limitPerAddress - Drains per address (default 20)
   * @returns Promise with recent drains from all addresses
   */
  async getRecentMultipleLiquidationDrains(
    customerId: string,
    liquidationAddressIds: string[], 
    limitPerAddress: number = 20
  ): Promise<ServiceResponse<BridgeLiquidationDrain[]>> {
    if (!liquidationAddressIds || liquidationAddressIds.length === 0) {
      return {
        success: false,
        error: 'Liquidation address IDs array is required and cannot be empty'
      };
    }

    console.log(`🏗️ Fetching recent drains for ${liquidationAddressIds.length} liquidation addresses`);
    
    const allDrains: BridgeLiquidationDrain[] = [];
    const errors: string[] = [];

    try {
      const promises = liquidationAddressIds.map(async (addressId) => {
        const result = await this.getRecentLiquidationDrains(customerId, addressId, limitPerAddress);
        
        if (result.success && result.data) {
          return result.data;
        } else {
          errors.push(`Address ${addressId}: ${result.error || 'Unknown error'}`);
          return [];
        }
      });

      const results = await Promise.all(promises);
      
      results.forEach(drains => {
        allDrains.push(...drains);
      });

      // Sort by created_at (newest first)
      allDrains.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      console.log(`🏗️ Total recent drains: ${allDrains.length}`);

      return {
        success: true,
        data: allDrains
      };
    } catch (error) {
      console.error('🏗️ Error in getRecentMultipleLiquidationDrains:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }
}

// Export singleton instance
export const liquidationHistoryService = new LiquidationHistoryService();