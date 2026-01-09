import Constants from "expo-constants";
import {
  BridgeApiResponse,
  BridgeServiceResponse
} from "../types/BridgeTypes";
import {
  AddressValidationResult,
  BridgeCreateTransferResponse,
  BridgeDeleteTransferResponse,
  BridgeGetStaticTemplatesResponse,
  BridgeGetTransferFeesResponse,
  BridgeGetTransferResponse,
  BridgeGetTransfersResponse,
  BridgePaymentRail,
  BridgeStaticTransferTemplate,
  BridgeTransfer,
  BridgeTransferCurrency,
  BridgeTransferRequest,
  BridgeTransferUpdateRequest,
  BridgeUpdateTransferResponse,
  ExternalTransferParams,
  InternalTransferParams,
  SupportedPaymentRail,
  SupportedTransferCurrency,
  Transfer,
  TransferFeeQueryParams,
  TransferFees,
  TransferHistory,
  TransferQueryOptions
} from "../types/TransferTypes";

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()
import { getBridgeConfig } from '../lib/bridge-config';
import { formatAmountDisplay } from '@/app/utils/formatters';

/**
 * Generate idempotency key for Bridge API calls
 */
const generateIdempotencyKey = (): string => {
  return `transfer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Map wallet chain to Bridge payment rail
 */
const mapChainToPaymentRail = (chain: string): BridgePaymentRail => {
  const chainMapping: Record<string, BridgePaymentRail> = {
    'solana': 'solana',
    'ethereum': 'ethereum',
    'mainnet': 'ethereum',
    'polygon': 'polygon',
    'arbitrum': 'arbitrum',
    'optimism': 'optimism',
    'base': 'base',
    'avalanche': 'avalanche_c_chain',
    'avalanche_c_chain': 'avalanche_c_chain',
    'stellar': 'stellar',
    'tron': 'tron',
    'bitcoin': 'bitcoin',
  };

  const paymentRail = chainMapping[chain.toLowerCase()];
  
  if (!paymentRail) {
    console.warn(`⚠️ Unknown chain "${chain}", defaulting to ethereum`);
    return 'ethereum';
  }

  return paymentRail;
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
      console.warn('🔴 Circuit breaker OPENED for Bridge Transfer API');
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
        message: "Transfer service is temporarily unavailable due to repeated failures",
      },
    };
  }

  let lastError: any;

  for (let attempt = 1; attempt <= RETRY_CONFIG.maxRetries; attempt++) {
    let timeoutId: number | undefined;

    try {
      const url = `${bridgeConfig.apiUrl}${endpoint}`;
      const method = options.method || "GET";

      const headers: Record<string, string> = {
        "Api-Key": bridgeConfig.apiKey,
        "Content-Type": "application/json",
        ...(options.headers as Record<string, string> || {}),
      };

      // Add Idempotency-Key for non-GET requests
      if (method !== "GET") {
        const idempotencyKey = generateIdempotencyKey();
        headers["Idempotency-Key"] = idempotencyKey;
      }

      console.log(`🔄 Bridge Transfer API ${method}: ${endpoint} (attempt ${attempt}/${RETRY_CONFIG.maxRetries})`);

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

        console.error(`❌ Bridge Transfer API Error (${response.status}):`, responseData);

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
      console.log(`✅ Bridge Transfer API Success: ${endpoint} (attempt ${attempt})`);
      return { data: responseData };

    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      const networkError = {
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Unknown network error",
      };

      console.error(`❌ Bridge Transfer API Request Error (attempt ${attempt}):`, error);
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
  console.error(`❌ Bridge Transfer API - All ${RETRY_CONFIG.maxRetries} attempts failed for: ${endpoint}`);
  
  return {
    error: lastError || {
      code: "MAX_RETRIES_EXCEEDED",
      message: `Failed after ${RETRY_CONFIG.maxRetries} attempts`,
    },
  };
};

/**
 * Convert Bridge Transfer to local Transfer format
 */
const convertBridgeTransferToLocal = (
  bridgeTransfer: BridgeTransfer,
  profileId: string
): Transfer => {
  return {
    id: '', // Will be set by database
    bridgeTransferId: bridgeTransfer.id,
    profileId,
    fromCustomerId: bridgeTransfer.source.customer_id,
    toCustomerId: bridgeTransfer.destination.customer_id,
    fromWalletId: bridgeTransfer.source.wallet_id,
    toWalletId: bridgeTransfer.destination.wallet_id,
    fromAddress: bridgeTransfer.source.address,
    toAddress: bridgeTransfer.destination.address || '',
    amount: bridgeTransfer.amount,
    currency: bridgeTransfer.currency,
    status: bridgeTransfer.status,
    type: bridgeTransfer.type,
    paymentRail: bridgeTransfer.destination.payment_rail || 'ethereum',
    fee: bridgeTransfer.fee?.amount,
    exchangeRate: bridgeTransfer.exchange_rate?.rate,
    description: bridgeTransfer.description,
    memo: (bridgeTransfer.destination as any).blockchain_memo,
    errorCode: bridgeTransfer.error_code,
    errorMessage: bridgeTransfer.error_message,
    blockchainTxId: bridgeTransfer.blockchain_tx_id,
    confirmationCount: bridgeTransfer.confirmation_count || 0,
    requiredConfirmations: bridgeTransfer.required_confirmations || 1,
    bridgeCreatedAt: bridgeTransfer.created_at,
    bridgeUpdatedAt: bridgeTransfer.updated_at,
    completedAt: bridgeTransfer.completed_at,
    failedAt: bridgeTransfer.failed_at,
    bridgeRawData: bridgeTransfer,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

/**
 * Crypto Transfer Service for Bridge.xyz integration
 * NOW ROUTES THROUGH BACKEND API
 */
export const cryptoTransferService = {
  /**
   * Create a new transfer via backend API
   * POST /api/v1/transfers
   */
  createTransfer: async (
    request: BridgeTransferRequest
  ): Promise<BridgeCreateTransferResponse> => {
    try {
      console.log('💸 Creating transfer via backend API with request:', JSON.stringify(request, null, 2));

      // Validate required fields
      if (!request.on_behalf_of) {
        throw new Error('on_behalf_of (customer_id) is required for all transfers');
      }

      if (!request.source.bridge_wallet_id && !request.source.virtual_account_id) {
        throw new Error('Source bridge_wallet_id or virtual_account_id is required for transfers');
      }

      // Import backend API service dynamically to avoid circular dependencies
      const { backendApiService } = await import('./backendApiService');

      // Transform Bridge API request to Backend API format
      // Determine source type based on what's provided
      let sourceConfig;
      if (request.source.bridge_wallet_id) {
        sourceConfig = {
          type: 'wallet' as const,
          id: request.source.bridge_wallet_id,
        };
      } else if (request.source.virtual_account_id) {
        sourceConfig = {
          type: 'external_account' as const,
          id: request.source.virtual_account_id || '',
        };
      } else {
        throw new Error('Source must have either bridge_wallet_id or virtual_account_id');
      }

      const backendRequest = {
        source: sourceConfig,
        destination: request.destination.to_address ? {
          type: 'crypto_address' as const,
          address: request.destination.to_address,
          network: request.destination.payment_rail,
          blockchain_memo: request.destination.memo, // Use memo field from request
        } : {
          type: 'wallet' as const,
          id: request.destination.bridge_wallet_id || '',
        },
        amount: request.amount,
        currency: request.source.currency || 'usdc',
        description: request.description,
        client_reference_id: request.metadata?.client_reference_id,
      };

      console.log('🔄 Backend API request:', JSON.stringify(backendRequest, null, 2));

      // Call backend API
      const backendResponse = await backendApiService.createTransfer(backendRequest);

      if (!backendResponse.success || !backendResponse.data) {
        console.error('❌ Backend API transfer error:', backendResponse.error);
        return {
          success: false,
          error: backendResponse.error?.message || 'Transfer failed',
        };
      }

      console.log('✅ Transfer created successfully via backend:', backendResponse.data);

      // Transform backend response to Bridge format for compatibility
      const bridgeFormatResponse: BridgeTransfer = {
        id: backendResponse.data.bridgeTransferId,
        source: {
          bridge_wallet_id: request.source.bridge_wallet_id,
          from_address: request.source.from_address,
          payment_rail: request.source.payment_rail,
          currency: request.source.currency,
        } as any,
        destination: {
          bridge_wallet_id: request.destination.bridge_wallet_id,
          to_address: request.destination.to_address,
          payment_rail: request.destination.payment_rail,
          currency: request.destination.currency,
        } as any,
        amount: backendResponse.data.amount,
        currency: backendResponse.data.currency as any,
        status: backendResponse.data.state as any,
        type: 'external_wallet' as any,
        description: request.description,
        developer_fee: backendResponse.data.fees.developer_fee as any,
        created_at: backendResponse.data.createdAt,
        updated_at: backendResponse.data.createdAt,
      } as any;

      return {
        success: true,
        data: bridgeFormatResponse,
      };
    } catch (error) {
      console.error('❌ Error creating transfer via backend:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get all transfers with filters via backend API
   * GET /api/v1/transfers
   */
  getTransfers: async (
    options: TransferQueryOptions = {}
  ): Promise<BridgeGetTransfersResponse> => {
    try {
      console.log('💸 Getting transfers via backend API with options:', options);

      // Import backend API service
      const { backendApiService } = await import('./backendApiService');

      // Build backend API filters
      const filters = {
        page: options.offset ? Math.floor(options.offset / (options.limit || 50)) + 1 : 1,
        limit: options.limit || 50,
        status: options.status,
        currency: options.currency,
        dateFrom: options.startDate,
        dateTo: options.endDate,
        sortBy: (options.sortBy as any) || 'createdAt',
        sortOrder: (options.sortOrder as any) || 'desc',
      };

      const response = await backendApiService.getTransfers(filters);

      if (!response.success || !response.data) {
        console.error('❌ Backend API error getting transfers:', response.error);
        return {
          success: false,
          error: response.error?.message || 'Failed to fetch transfers',
        };
      }

      // Transform backend transfers to Bridge format
      const bridgeTransfers: BridgeTransfer[] = response.data.transfers.map((transfer: any) => ({
        id: transfer.bridgeTransferId,
        source: {
          bridge_wallet_id: transfer.fromWalletId,
          from_address: transfer.fromAddress,
          payment_rail: transfer.source_payment_rail,
          currency: transfer.currency,
        } as any,
        destination: {
          bridge_wallet_id: transfer.toWalletId,
          to_address: transfer.toAddress,
          payment_rail: transfer.destination_payment_rail,
          currency: transfer.currency,
        } as any,
        amount: transfer.amount,
        currency: transfer.currency,
        state: transfer.state,
        status: transfer.state as any,
        type: transfer.type as any,
        description: transfer.description,
        developer_fee: transfer.fees?.developer_fee || '0.0',
        created_at: transfer.createdAt,
        updated_at: transfer.updatedAt,
        receipt: {
          initial_amount: transfer.initialAmount || transfer.amount,
          final_amount: transfer.finalAmount || transfer.amount,
          gas_fee: transfer.fees?.gas_fee || '0.0',
          developer_fee: transfer.fees?.developer_fee || '0.0',
          exchange_fee: '0.0',
          subtotal_amount: transfer.amount,
        },
      }));

      console.log(`✅ Retrieved ${bridgeTransfers.length} transfers via backend API`);
      return {
        success: true,
        data: bridgeTransfers,
      };
    } catch (error) {
      console.error('❌ Error getting transfers via backend:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get a specific transfer
   * GET /transfers/{transferId}
   */
  getTransfer: async (
    transferId: string
  ): Promise<BridgeGetTransferResponse> => {
    try {
      console.log(`💸 Getting transfer ${transferId}`);

      const response = await bridgeRequest<BridgeTransfer>(
        `/transfers/${transferId}`
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log('✅ Transfer retrieved successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error getting transfer:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Update a transfer
   * PUT /transfers/{transferId}
   */
  updateTransfer: async (
    transferId: string,
    updates: BridgeTransferUpdateRequest
  ): Promise<BridgeUpdateTransferResponse> => {
    try {
      console.log(`💸 Updating transfer ${transferId}:`, updates);

      const response = await bridgeRequest<BridgeTransfer>(
        `/transfers/${transferId}`,
        {
          method: 'PUT',
          body: JSON.stringify(updates),
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log('✅ Transfer updated successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error updating transfer:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Cancel/Delete a transfer
   * DELETE /transfers/{transferId}
   */
  cancelTransfer: async (
    transferId: string
  ): Promise<BridgeDeleteTransferResponse> => {
    try {
      console.log(`💸 Cancelling transfer ${transferId}`);

      const response = await bridgeRequest<boolean>(
        `/transfers/${transferId}`,
        {
          method: 'DELETE',
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log('✅ Transfer cancelled successfully');
      return {
        success: true,
        data: response.data || true,
      };
    } catch (error) {
      console.error('❌ Error cancelling transfer:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get static transfer templates
   * GET /transfers/static-templates
   */
  getStaticTemplates: async (): Promise<BridgeGetStaticTemplatesResponse> => {
    try {
      console.log('💸 Getting static transfer templates');

      const response = await bridgeRequest<BridgeStaticTransferTemplate[]>(
        '/transfers/static-templates'
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log(`✅ Retrieved ${response.data?.length || 0} static templates`);
      return {
        success: true,
        data: response.data || [],
      };
    } catch (error) {
      console.error('❌ Error getting static templates:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Transfer between internal customers (Peyo Pagos users)
   */
  transferBetweenCustomers: async (
    params: InternalTransferParams
  ): Promise<BridgeCreateTransferResponse> => {
    try {
      // Validate minimum amount (Bridge requires at least $1.00)
      if (params.amount < 1) {
        return {
          success: false,
          error: 'El monto mínimo de transferencia es $1.00 USDC',
        };
      }
      
      // Derive chain rails for source and destination based on provided chains; they must match each wallet's chain
      const derivedSourceRail = params.fromWalletChain ? mapChainToPaymentRail(params.fromWalletChain) : undefined;
      const derivedDestinationRail = params.toWalletChain ? mapChainToPaymentRail(params.toWalletChain) : derivedSourceRail;

      console.log('💸 Internal transfer params:', {
        fromCustomerId: params.fromCustomerId,
        toCustomerId: params.toCustomerId,
        fromWalletId: params.fromWalletId,
        toWalletId: params.toWalletId,
        fromWalletChain: params.fromWalletChain,
        fromWalletAddress: params.fromWalletAddress,
        toWalletAddress: params.toWalletAddress,
        sourcePaymentRail: derivedSourceRail,
        destinationPaymentRail: derivedDestinationRail,
        amount: params.amount,
        currency: params.currency,
      });

      // For transfers between Bridge wallets, always use bridge_wallet_id
      // Bridge.xyz manages the actual blockchain transactions internally
      // IMPORTANT: When using bridge_wallet_id in source, payment_rail must be "bridge_wallet"
      // For destination, use the actual blockchain rail (e.g., "solana", "ethereum")
      const destinationRail = params.toWalletChain ? mapChainToPaymentRail(params.toWalletChain) : 'solana';
      
      const request: BridgeTransferRequest = {
        on_behalf_of: params.fromCustomerId,
        source: {
          currency: params.currency,
          payment_rail: 'bridge_wallet' as any, // MUST be "bridge_wallet" when using bridge_wallet_id
          bridge_wallet_id: params.fromWalletId,
        },
        destination: {
          currency: params.currency,
          payment_rail: destinationRail as any, // The actual blockchain (solana, ethereum, etc.)
          bridge_wallet_id: params.toWalletId,
        },
        amount: params.amount.toString(),
        description: params.description,
        metadata: {
          type: 'internal_customer_transfer',
          memo: params.memo,
          // Store wallet addresses in metadata for our records
          from_wallet_address: params.fromWalletAddress,
          to_wallet_address: params.toWalletAddress,
          from_chain: params.fromWalletChain,
          to_chain: params.toWalletChain,
        },
      };
      
      console.log('💸 Using Bridge wallet transfer mode (source: bridge_wallet, destination: ' + destinationRail + ')');

      console.log('💸 Internal Bridge transfer request:', JSON.stringify(request, null, 2));

      return await cryptoTransferService.createTransfer(request);
    } catch (error) {
      console.error('❌ Error transferring between customers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Transfer failed',
      };
    }
  },

  /**
   * Transfer to external wallet address
   */
  transferToExternalWallet: async (
    params: ExternalTransferParams
  ): Promise<BridgeCreateTransferResponse> => {
    try {
      const sourcePaymentRail = params.fromWalletChain ? mapChainToPaymentRail(params.fromWalletChain) : undefined;
      const isCryptoTransfer = sourcePaymentRail && ['solana', 'ethereum', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche_c_chain', 'stellar', 'tron', 'bitcoin'].includes(sourcePaymentRail);
      const isSameChainTransfer = sourcePaymentRail === params.paymentRail;

      console.log('💸 External transfer params:', {
        fromCustomerId: params.fromCustomerId,
        fromWalletId: params.fromWalletId,
        fromWalletChain: params.fromWalletChain,
        fromWalletAddress: params.fromWalletAddress,
        sourcePaymentRail,
        toAddress: params.toAddress,
        destinationPaymentRail: params.paymentRail,
        amount: params.amount,
        currency: params.currency,
        isCryptoTransfer,
        isSameChainTransfer,
      });

      // Always use bridge_wallet_id for wallet sources
      // The backend will handle it correctly regardless of same-chain or cross-chain
      const request: BridgeTransferRequest = {
        on_behalf_of: params.fromCustomerId,
        source: {
          bridge_wallet_id: params.fromWalletId,
          payment_rail: 'bridge_wallet' as any,
          currency: params.currency,
        },
        destination: {
          to_address: params.toAddress,
          payment_rail: params.paymentRail,
          // Only include blockchain memo for memo-based chains (Stellar, Tron)
          ...((params.paymentRail === 'stellar' || params.paymentRail === 'tron') && params.memo ? { blockchain_memo: params.memo } : {}),
          currency: params.currency,
        },
        amount: params.amount.toString(),
        description: params.description,
        metadata: {
          type: 'external_wallet_transfer',
        },
      };

      console.log('💸 Using bridge_wallet_id for external transfer (backend will handle correctly)');
      console.log('💸 Bridge transfer request:', JSON.stringify(request, null, 2));

      return await cryptoTransferService.createTransfer(request);
    } catch (error) {
      console.error('❌ Error transferring to external wallet:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Transfer failed',
      };
    }
  },

  /**
   * Calculate transfer fees
   */
  getTransferFees: async (
    params: TransferFeeQueryParams
  ): Promise<BridgeGetTransferFeesResponse> => {
    try {
      console.log('💸 Calculating transfer fees:', params);

      // This would typically call a Bridge API endpoint for fees
      // For now, we'll calculate estimated fees
      const baseFeePercent = 0.005; // 0.5%
      const networkFees: Record<BridgePaymentRail, number> = {
        ethereum: 0.01,
        polygon: 0.001,
        arbitrum: 0.005,
        optimism: 0.005,
        base: 0.005,
        avalanche_c_chain: 0.01,
        solana: 0.0001,
        stellar: 0.00001,
        tron: 0.001,
        bitcoin: 0.0005,
      };

      const amount = params.amount;
      const networkFee = networkFees[params.paymentRail] || 0.01;
      const bridgeFee = amount * baseFeePercent;
      const totalFee = networkFee + bridgeFee;

      const fees: TransferFees = {
        networkFee: {
          amount: networkFee.toString(),
          currency: params.sourceCurrency,
        },
        bridgeFee: {
          amount: bridgeFee.toString(),
          currency: params.sourceCurrency,
          percent: (baseFeePercent * 100).toString(),
        },
        totalFee: {
          amount: totalFee.toString(),
          currency: params.sourceCurrency,
        },
        estimatedTotal: {
          amount: (amount + totalFee).toString(),
          currency: params.sourceCurrency,
        },
      };

      return {
        success: true,
        data: fees,
      };
    } catch (error) {
      console.error('❌ Error calculating transfer fees:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Fee calculation failed',
      };
    }
  },

  /**
   * Validate destination address
   */
  validateDestinationAddress: async (
    address: string,
    paymentRail: BridgePaymentRail
  ): Promise<BridgeServiceResponse<AddressValidationResult>> => {
    try {
      console.log(`💸 Validating address ${address} on ${paymentRail}`);

      // Basic address validation patterns
      const addressPatterns: Record<BridgePaymentRail, RegExp> = {
        ethereum: /^0x[a-fA-F0-9]{40}$/,
        polygon: /^0x[a-fA-F0-9]{40}$/,
        arbitrum: /^0x[a-fA-F0-9]{40}$/,
        optimism: /^0x[a-fA-F0-9]{40}$/,
        base: /^0x[a-fA-F0-9]{40}$/,
        avalanche_c_chain: /^0x[a-fA-F0-9]{40}$/,
        solana: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
        stellar: /^G[A-D][A-Z2-7]{54}$/,
        tron: /^T[A-Za-z1-9]{33}$/,
        bitcoin: /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{39,59}$/,
      };

      const pattern = addressPatterns[paymentRail];
      const isValid = pattern ? pattern.test(address) : false;

      const result: AddressValidationResult = {
        valid: isValid,
        address,
        paymentRail,
        errors: isValid ? [] : [`Invalid ${paymentRail} address format`],
        warnings: [],
      };

      if (!isValid) {
        result.errors?.push('Address does not match expected format for this network');
      }

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      console.error('❌ Error validating address:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Address validation failed',
      };
    }
  },

  /**
   * Get transfer history with analytics
   */
  getTransferHistory: async (
    customerId: string,
    options: TransferQueryOptions = {}
  ): Promise<BridgeServiceResponse<TransferHistory>> => {
    try {
      const transfersResult = await cryptoTransferService.getTransfers({
        ...options,
        customerId,
      });

      if (!transfersResult.success || !transfersResult.data) {
        return {
          success: false,
          error: transfersResult.error || 'Failed to get transfer history',
        };
      }

      // This would normally be populated from local database
      const profileId = customerId; // Simplified for now
      const transfers = transfersResult.data.map(transfer => 
        convertBridgeTransferToLocal(transfer, profileId)
      );

      const summary = {
        totalSent: formatAmountDisplay(
          transfers
            .filter(t => t.fromCustomerId === customerId)
            .reduce((sum, t) => sum + parseFloat(t.amount), 0)
            .toString()
        ),
        totalReceived: formatAmountDisplay(
          transfers
            .filter(t => t.toCustomerId === customerId)
            .reduce((sum, t) => sum + parseFloat(t.amount), 0)
            .toString()
        ),
        totalFees: formatAmountDisplay(
          transfers
            .reduce((sum, t) => sum + parseFloat(t.fee || '0'), 0)
            .toString()
        ),
        transactionCount: transfers.length,
        averageAmount: transfers.length > 0
          ? formatAmountDisplay(
              (transfers.reduce((sum, t) => sum + parseFloat(t.amount), 0) / transfers.length).toString()
            )
          : '0',
        mostUsedCurrency: 'usdc' as BridgeTransferCurrency, // Would be calculated
        mostUsedRail: 'ethereum' as BridgePaymentRail, // Would be calculated
      };

      const history: TransferHistory = {
        transfers,
        totalCount: transfers.length,
        hasMore: (options.limit || 50) === transfers.length,
        summary,
      };

      return {
        success: true,
        data: history,
      };
    } catch (error) {
      console.error('❌ Error getting transfer history:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get transfer history',
      };
    }
  },

  /**
   * Convert Bridge transfer to local format
   */
  convertToLocalFormat: convertBridgeTransferToLocal,

  /**
   * Get supported currencies for transfers
   */
  getSupportedTransferCurrencies: (): SupportedTransferCurrency[] => {
    return [
      {
        code: 'usdc',
        name: 'USD Coin',
        symbol: 'USDC',
        decimals: 6,
        description: 'Circle USD Coin',
        minTransferAmount: '0.01',
        maxTransferAmount: '1000000',
        supportedRails: ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche_c_chain', 'solana', 'stellar'],
      },
      {
        code: 'usdt',
        name: 'Tether USD',
        symbol: 'USDT',
        decimals: 6,
        description: 'Tether USD',
        minTransferAmount: '0.01',
        maxTransferAmount: '1000000',
        supportedRails: ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base', 'avalanche_c_chain', 'tron'],
      },
      {
        code: 'dai',
        name: 'Dai Stablecoin',
        symbol: 'DAI',
        decimals: 18,
        description: 'MakerDAO Dai',
        minTransferAmount: '0.01',
        maxTransferAmount: '1000000',
        supportedRails: ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base'],
      },
      {
        code: 'usdb',
        name: 'Bridge USD',
        symbol: 'USDB',
        decimals: 6,
        description: 'Bridge USD Stablecoin',
        minTransferAmount: '0.01',
        maxTransferAmount: '1000000',
        supportedRails: ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base'],
      },
      {
        code: 'eth',
        name: 'Ethereum',
        symbol: 'ETH',
        decimals: 18,
        description: 'Ethereum',
        minTransferAmount: '0.001',
        maxTransferAmount: '1000',
        supportedRails: ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base'],
      },
      {
        code: 'btc',
        name: 'Bitcoin',
        symbol: 'BTC',
        decimals: 8,
        description: 'Bitcoin',
        minTransferAmount: '0.0001',
        maxTransferAmount: '100',
        supportedRails: ['bitcoin'],
      },
      {
        code: 'sol',
        name: 'Solana',
        symbol: 'SOL',
        decimals: 9,
        description: 'Solana',
        minTransferAmount: '0.01',
        maxTransferAmount: '10000',
        supportedRails: ['solana'],
      },
    ];
  },

  /**
   * Get supported payment rails for transfers
   */
  getSupportedPaymentRails: (): SupportedPaymentRail[] => {
    return [
      {
        rail: 'ethereum',
        name: 'Ethereum',
        description: 'Ethereum Mainnet',
        confirmations: 12,
        avgConfirmationTime: '3-5 minutes',
        supportedCurrencies: ['usdc', 'usdt', 'dai', 'usdb', 'eth'],
        addressFormat: {
          pattern: '^0x[a-fA-F0-9]{40}$',
          example: '0x742d35Cc6638C0532925a3b8D0c9db96D5B42b5e',
          description: '42-character hexadecimal address starting with 0x',
        },
        memoSupported: false,
      },
      {
        rail: 'polygon',
        name: 'Polygon',
        description: 'Polygon PoS Network',
        confirmations: 128,
        avgConfirmationTime: '1-3 minutes',
        supportedCurrencies: ['usdc', 'usdt', 'dai', 'usdb', 'eth'],
        addressFormat: {
          pattern: '^0x[a-fA-F0-9]{40}$',
          example: '0x742d35Cc6638C0532925a3b8D0c9db96D5B42b5e',
          description: '42-character hexadecimal address starting with 0x',
        },
        memoSupported: false,
      },
      {
        rail: 'solana',
        name: 'Solana',
        description: 'Solana Network',
        confirmations: 1,
        avgConfirmationTime: '30 seconds',
        supportedCurrencies: ['usdc', 'sol'],
        addressFormat: {
          pattern: '^[1-9A-HJ-NP-Za-km-z]{32,44}$',
          example: 'DfGhJ8kL3mN9pQ2rS4tU6vW7xY8zA1bC2dE3fG4hI5jK',
          description: 'Base58 encoded string, 32-44 characters',
        },
        memoSupported: false,
      },
      {
        rail: 'stellar',
        name: 'Stellar',
        description: 'Stellar Network',
        confirmations: 1,
        avgConfirmationTime: '3-5 seconds',
        supportedCurrencies: ['usdc'],
        addressFormat: {
          pattern: '^G[A-D][A-Z2-7]{54}$',
          example: 'GDRXE2BQUC3AZNPVFSCEZ76NJ3WWL25FYFK6RGZGIEKWE4SOOHSUJUJ6',
          description: 'G-prefixed address, 56 characters, base32 encoded',
        },
        memoSupported: true,
        memoRequired: false,
      },
      {
        rail: 'bitcoin',
        name: 'Bitcoin',
        description: 'Bitcoin Network',
        confirmations: 3,
        avgConfirmationTime: '30-60 minutes',
        supportedCurrencies: ['btc'],
        addressFormat: {
          pattern: '^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{39,59}$',
          example: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
          description: 'Legacy, P2SH, or Bech32 format',
        },
        memoSupported: false,
      },
    ];
  },

  /**
   * Get circuit breaker status for monitoring
   */
  getCircuitBreakerStatus: () => {
    return {
      isOpen: !circuitBreaker.canExecute(),
      failures: circuitBreaker['failures'],
      state: circuitBreaker['state'],
      lastFailureTime: circuitBreaker['lastFailureTime'],
    };
  },

  /**
   * Reset circuit breaker manually (for admin use)
   */
  resetCircuitBreaker: () => {
    circuitBreaker.onSuccess();
    console.log('🟢 Transfer circuit breaker manually reset');
  },
};