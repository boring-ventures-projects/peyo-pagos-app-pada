import Constants from "expo-constants";
import {
  BridgeApiResponse,
  BridgeServiceResponse
} from "../types/BridgeTypes";
import { BridgeTransfer, BridgeTransferRequest } from "../types/TransferTypes";
import {
  BankAccount,
  BankWithdrawalParams,
  BridgeCreateWithdrawalResponse,
  BridgeCancelWithdrawalResponse,
  BridgeGetWithdrawalFeesResponse,
  BridgeGetWithdrawalLimitsResponse,
  BridgeGetWithdrawalMethodsResponse,
  BridgeGetWithdrawalResponse,
  BridgeGetWithdrawalsResponse,
  BridgeValidateWithdrawalResponse,
  BridgeWithdrawalRequest,
  CryptoAddress,
  CryptoWithdrawalParams,
  SupportedWithdrawalMethod,
  Withdrawal,
  WithdrawalAnalytics,
  WithdrawalEstimation,
  WithdrawalFees,
  WithdrawalHistory,
  WithdrawalLimits,
  WithdrawalMethod,
  WithdrawalMethodType,
  WithdrawalPaymentRail,
  WithdrawalQueryOptions,
  WithdrawalRequest,
  WithdrawalValidationResult
} from "../types/WithdrawalTypes";

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()
import { getBridgeConfig } from '../lib/bridge-config';

/**
 * Generate idempotency key for Bridge API calls
 */
const generateIdempotencyKey = (): string => {
  return `withdrawal-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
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
      console.warn('🔴 Circuit breaker OPENED for Bridge Withdrawal API');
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
        message: "Withdrawal service is temporarily unavailable due to repeated failures",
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

      console.log(`💸 Bridge Withdrawal API ${method}: ${endpoint} (attempt ${attempt}/${RETRY_CONFIG.maxRetries})`);

      // Create timeout using AbortController for React Native compatibility
      const controller = new AbortController();
      timeoutId = setTimeout(() => {
        controller.abort();
      }, 30000); // 30 second timeout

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

        console.error(`❌ Bridge Withdrawal API Error (${response.status}):`, responseData);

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
      console.log(`✅ Bridge Withdrawal API Success: ${endpoint} (attempt ${attempt})`);
      return { data: responseData };

    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      const networkError = {
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Unknown network error",
      };

      console.error(`❌ Bridge Withdrawal API Request Error (attempt ${attempt}):`, error);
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
  console.error(`❌ Bridge Withdrawal API - All ${RETRY_CONFIG.maxRetries} attempts failed for: ${endpoint}`);
  
  return {
    error: lastError || {
      code: "MAX_RETRIES_EXCEEDED",
      message: `Failed after ${RETRY_CONFIG.maxRetries} attempts`,
    },
  };
};

/**
 * Convert Withdrawal parameters to Bridge Transfer Request
 */
const convertWithdrawalToBridgeTransfer = (
  customerId: string,
  walletId: string,
  withdrawal: WithdrawalRequest
): BridgeWithdrawalRequest => {
  const baseRequest: BridgeWithdrawalRequest = {
    source: {
      type: 'customer_wallet',
      customer_id: customerId,
      wallet_id: walletId,
    },
    destination: {
      type: 'external_account',
      payment_rail: 'ach', // Default, will be overridden
      currency: withdrawal.destinationCurrency || withdrawal.sourceCurrency,
    },
    amount: withdrawal.amount.toString(),
    currency: withdrawal.sourceCurrency,
    description: withdrawal.description || 'Withdrawal',
    on_behalf_of: customerId,
    metadata: {
      type: 'withdrawal',
      method: withdrawal.methodType,
      memo: withdrawal.memo,
    },
  };

  // Configure destination based on withdrawal method and destination
  if (withdrawal.methodType === 'bank_transfer') {
    const bankAccount = withdrawal.destination as BankAccount;
    
    // Determine correct payment rail based on currency
    let paymentRail: WithdrawalPaymentRail;
    if (bankAccount.currency === 'usd') {
      paymentRail = 'ach';
    } else if (bankAccount.currency === 'eur') {
      paymentRail = 'sepa';
    } else if (bankAccount.currency === 'mxn') {
      paymentRail = 'spei';
    } else {
      paymentRail = 'swift'; // Default to SWIFT for other currencies
    }
    
    baseRequest.destination = {
      type: 'external_account',
      payment_rail: paymentRail,
      currency: bankAccount.currency,
      account_number: bankAccount.accountNumber,
      routing_number: bankAccount.routingNumber,
      iban: bankAccount.iban,
      clabe: bankAccount.clabeNumber, // Add CLABE support for Mexican accounts
      swift_code: bankAccount.swiftCode,
      bank_name: bankAccount.bankName,
      beneficiary_name: bankAccount.beneficiaryName,
      account_holder_name: bankAccount.beneficiaryName, // Bridge sometimes expects this field
      beneficiary_address: bankAccount.beneficiaryAddress ? {
        street: bankAccount.beneficiaryAddress.street,
        city: bankAccount.beneficiaryAddress.city,
        state: bankAccount.beneficiaryAddress.state || '',
        country: bankAccount.beneficiaryAddress.country,
        postal_code: bankAccount.beneficiaryAddress.postalCode || '',
      } : undefined,
    };
  } else if (withdrawal.methodType === 'crypto') {
    const cryptoAddress = withdrawal.destination as CryptoAddress;
    baseRequest.destination = {
      type: 'external_address',
      payment_rail: cryptoAddress.paymentRail,
      currency: cryptoAddress.currency,
      address: cryptoAddress.address,
      memo: cryptoAddress.memo,
      tag: cryptoAddress.tag,
    };
  }

  return baseRequest;
};

/**
 * Convert Bridge Transfer to local Withdrawal format
 */
const convertBridgeTransferToWithdrawal = (
  bridgeTransfer: BridgeTransfer,
  profileId: string
): Withdrawal => {
  const metadata = bridgeTransfer.metadata || {};
  
  // Reconstruct destination based on transfer data
  let destination: BankAccount | CryptoAddress;
  
  if (bridgeTransfer.destination.type === 'external_address' && bridgeTransfer.destination.address) {
    // This is a crypto withdrawal
    destination = {
      address: bridgeTransfer.destination.address,
      paymentRail: bridgeTransfer.destination.payment_rail as any,
      currency: bridgeTransfer.currency as any,
      memo: (bridgeTransfer.destination as any).blockchain_memo,
      isVerified: true,
    } as CryptoAddress;
  } else {
    // This is a bank withdrawal - extract from metadata since Bridge transfer doesn't include all bank details
    const metadata = bridgeTransfer.metadata || {};
    destination = {
      accountNumber: metadata.account_number || 'N/A',
      routingNumber: metadata.routing_number,
      iban: metadata.iban,
      swiftCode: metadata.swift_code,
      accountType: 'checking',
      bankName: metadata.bank_name || 'Unknown Bank',
      beneficiaryName: metadata.beneficiary_name || '',
      currency: bridgeTransfer.currency as any,
      isVerified: true,
    } as BankAccount;
  }

  return {
    id: '', // Will be set by database
    bridgeTransferId: bridgeTransfer.id,
    profileId,
    customerId: bridgeTransfer.source.customer_id || '',
    sourceWalletId: bridgeTransfer.source.wallet_id || '',
    methodType: (metadata.method as WithdrawalMethodType) || 'bank_transfer',
    paymentRail: bridgeTransfer.destination.payment_rail as any,
    amount: bridgeTransfer.amount,
    sourceCurrency: bridgeTransfer.currency as any,
    destinationCurrency: bridgeTransfer.currency as any,
    status: bridgeTransfer.status as any,
    destination,
    fees: {
      bridgeFee: {
        amount: bridgeTransfer.fee?.amount || '0',
        currency: bridgeTransfer.fee?.currency as any || bridgeTransfer.currency as any,
      },
      totalFee: {
        amount: bridgeTransfer.fee?.amount || '0',
        currency: bridgeTransfer.fee?.currency as any || bridgeTransfer.currency as any,
      },
      estimatedTotal: {
        amount: (parseFloat(bridgeTransfer.amount) + parseFloat(bridgeTransfer.fee?.amount || '0')).toString(),
        currency: bridgeTransfer.currency as any,
      },
    },
    exchangeRate: bridgeTransfer.exchange_rate?.rate,
    description: bridgeTransfer.description,
    memo: metadata.memo as string,
    reference: bridgeTransfer.id,
    errorCode: bridgeTransfer.error_code,
    errorMessage: bridgeTransfer.error_message,
    blockchainTxId: bridgeTransfer.blockchain_tx_id,
    estimatedCompletionAt: bridgeTransfer.estimated_completion_at,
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
 * Withdrawal Service for Bridge.xyz integration using /transfers endpoint
 */
export const withdrawalService = {
  /**
   * Get available withdrawal methods for a customer
   */
  getAvailableWithdrawalMethods: async (customerId: string): Promise<BridgeGetWithdrawalMethodsResponse> => {
    try {
      console.log('💸 Getting available withdrawal methods for customer:', customerId);

      // This would typically call a specific Bridge endpoint
      // For now, we'll return supported methods based on KYC level
      const methods: WithdrawalMethod[] = [
        {
          type: 'bank_transfer',
          name: 'Bank Transfer (ACH)',
          description: 'Transfer to US bank account via ACH',
          paymentRail: 'ach',
          supportedCurrencies: ['usdc', 'usdt', 'dai', 'usd'],
          processingTime: '1-3 business days',
          fees: {
            bridgeFee: {
              amount: '2.50',
              currency: 'usd',
              percent: '0.5',
            },
            totalFee: {
              amount: '2.50',
              currency: 'usd',
            },
            estimatedTotal: {
              amount: '0',
              currency: 'usd',
            },
          },
          limits: {
            minimum: {
              amount: '10',
              currency: 'usd',
            },
            maximum: {
              amount: '50000',
              currency: 'usd',
            },
            daily: {
              limit: '10000',
              used: '0',
              remaining: '10000',
              currency: 'usd',
            },
            monthly: {
              limit: '100000',
              used: '0',
              remaining: '100000',
              currency: 'usd',
            },
            requiresKyc: true,
            kycLevel: 'intermediate',
          },
          requirements: ['Verified bank account', 'Intermediate KYC'],
          isAvailable: true,
          countries: ['US'],
        },
        {
          type: 'bank_transfer',
          name: 'SEPA Transfer',
          description: 'Transfer to EU bank account via SEPA',
          paymentRail: 'sepa',
          supportedCurrencies: ['usdc', 'usdt', 'dai', 'eur'],
          processingTime: '1-2 business days',
          fees: {
            bridgeFee: {
              amount: '2.00',
              currency: 'eur',
              percent: '0.5',
            },
            totalFee: {
              amount: '2.00',
              currency: 'eur',
            },
            estimatedTotal: {
              amount: '0',
              currency: 'eur',
            },
          },
          limits: {
            minimum: {
              amount: '10',
              currency: 'eur',
            },
            maximum: {
              amount: '50000',
              currency: 'eur',
            },
            daily: {
              limit: '10000',
              used: '0',
              remaining: '10000',
              currency: 'eur',
            },
            monthly: {
              limit: '100000',
              used: '0',
              remaining: '100000',
              currency: 'eur',
            },
            requiresKyc: true,
            kycLevel: 'intermediate',
          },
          requirements: ['Verified IBAN', 'Intermediate KYC'],
          isAvailable: true,
          countries: ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'PT', 'IE', 'FI', 'GR'],
        },
        {
          type: 'crypto',
          name: 'Crypto Withdrawal',
          description: 'Send crypto to external wallet',
          paymentRail: 'ethereum',
          supportedCurrencies: ['usdc', 'usdt', 'dai', 'eth'],
          processingTime: '5-30 minutes',
          fees: {
            networkFee: {
              amount: '0.01',
              currency: 'eth',
            },
            bridgeFee: {
              amount: '0',
              currency: 'usdc',
            },
            totalFee: {
              amount: '0.01',
              currency: 'eth',
            },
            estimatedTotal: {
              amount: '0',
              currency: 'usdc',
            },
          },
          limits: {
            minimum: {
              amount: '0.01',
              currency: 'usdc',
            },
            maximum: {
              amount: '100000',
              currency: 'usdc',
            },
            daily: {
              limit: '50000',
              used: '0',
              remaining: '50000',
              currency: 'usdc',
            },
            monthly: {
              limit: '500000',
              used: '0',
              remaining: '500000',
              currency: 'usdc',
            },
            requiresKyc: false,
            kycLevel: 'basic',
          },
          requirements: ['Valid wallet address'],
          isAvailable: true,
          countries: ['*'], // Available globally
        },
      ];

      return {
        success: true,
        data: methods,
      };
    } catch (error) {
      console.error('❌ Error getting withdrawal methods:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get withdrawal methods',
      };
    }
  },

  /**
   * Initiate bank withdrawal using /transfers endpoint
   */
  withdrawToBank: async (params: BankWithdrawalParams): Promise<BridgeCreateWithdrawalResponse> => {
    try {
      console.log('💸 Creating bank withdrawal:', params);

      const withdrawalRequest: WithdrawalRequest = {
        methodType: 'bank_transfer',
        amount: params.amount,
        sourceCurrency: params.sourceCurrency,
        destinationCurrency: params.destinationCurrency,
        destination: params.bankAccount,
        description: params.description,
        memo: params.memo,
      };

      const bridgeTransferRequest = convertWithdrawalToBridgeTransfer(
        params.customerId,
        params.sourceWalletId,
        withdrawalRequest
      );

      const response = await bridgeRequest<BridgeTransfer>(
        '/transfers',
        {
          method: 'POST',
          body: JSON.stringify(bridgeTransferRequest),
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log('✅ Bank withdrawal created successfully:', response.data);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error creating bank withdrawal:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Initiate crypto withdrawal using /transfers endpoint
   */
  withdrawToCrypto: async (params: CryptoWithdrawalParams): Promise<BridgeCreateWithdrawalResponse> => {
    try {
      console.log('💸 Creating crypto withdrawal:', params);

      const withdrawalRequest: WithdrawalRequest = {
        methodType: 'crypto',
        amount: params.amount,
        sourceCurrency: params.currency,
        destination: params.destination,
        description: params.description,
        memo: params.memo,
      };

      const bridgeTransferRequest = convertWithdrawalToBridgeTransfer(
        params.customerId,
        params.sourceWalletId,
        withdrawalRequest
      );

      const response = await bridgeRequest<BridgeTransfer>(
        '/transfers',
        {
          method: 'POST',
          body: JSON.stringify(bridgeTransferRequest),
        }
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log('✅ Crypto withdrawal created successfully:', response.data);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error creating crypto withdrawal:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get withdrawal fees
   */
  getWithdrawalFees: async (
    method: WithdrawalMethodType,
    amount: number,
    sourceCurrency: string,
    destinationCurrency?: string
  ): Promise<BridgeGetWithdrawalFeesResponse> => {
    try {
      console.log('💸 Calculating withdrawal fees:', { method, amount, sourceCurrency, destinationCurrency });

      // Mock fee calculation - would typically call Bridge API
      let fees: WithdrawalFees;

      switch (method) {
        case 'bank_transfer':
          const feePercent = 0.005; // 0.5%
          const fixedFee = 2.5;
          const calculatedFee = Math.max(amount * feePercent, fixedFee);
          
          fees = {
            bridgeFee: {
              amount: calculatedFee.toString(),
              currency: destinationCurrency as any || sourceCurrency as any,
              percent: (feePercent * 100).toString(),
            },
            processingFee: {
              amount: fixedFee.toString(),
              currency: destinationCurrency as any || sourceCurrency as any,
            },
            totalFee: {
              amount: calculatedFee.toString(),
              currency: destinationCurrency as any || sourceCurrency as any,
            },
            estimatedTotal: {
              amount: (amount - calculatedFee).toString(),
              currency: destinationCurrency as any || sourceCurrency as any,
            },
          };
          
          // Add exchange rate if currencies differ
          if (destinationCurrency && destinationCurrency !== sourceCurrency) {
            fees.exchangeRate = {
              rate: '0.998', // Mock rate
              fromCurrency: sourceCurrency as any,
              toCurrency: destinationCurrency as any,
            };
          }
          break;

        case 'crypto':
          const networkFee = 0.01; // Mock network fee in ETH
          
          fees = {
            networkFee: {
              amount: networkFee.toString(),
              currency: 'eth',
            },
            bridgeFee: {
              amount: '0',
              currency: sourceCurrency as any,
            },
            totalFee: {
              amount: networkFee.toString(),
              currency: 'eth',
            },
            estimatedTotal: {
              amount: amount.toString(),
              currency: sourceCurrency as any,
            },
          };
          break;

        default:
          throw new Error(`Unsupported withdrawal method: ${method}`);
      }

      return {
        success: true,
        data: fees,
      };
    } catch (error) {
      console.error('❌ Error calculating withdrawal fees:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Fee calculation failed',
      };
    }
  },

  /**
   * Get withdrawal limits for a customer
   */
  getWithdrawalLimits: async (
    customerId: string,
    method: WithdrawalMethodType
  ): Promise<BridgeGetWithdrawalLimitsResponse> => {
    try {
      console.log('💸 Getting withdrawal limits for customer:', customerId, 'method:', method);

      // Mock limits - would typically call Bridge API
      const limits: WithdrawalLimits = {
        minimum: {
          amount: method === 'crypto' ? '0.01' : '10',
          currency: 'usd',
        },
        maximum: {
          amount: method === 'crypto' ? '100000' : '50000',
          currency: 'usd',
        },
        daily: {
          limit: method === 'crypto' ? '50000' : '10000',
          used: '0',
          remaining: method === 'crypto' ? '50000' : '10000',
          currency: 'usd',
        },
        monthly: {
          limit: method === 'crypto' ? '500000' : '100000',
          used: '0',
          remaining: method === 'crypto' ? '500000' : '100000',
          currency: 'usd',
        },
        requiresKyc: method === 'bank_transfer',
        kycLevel: method === 'crypto' ? 'basic' : 'intermediate',
      };

      return {
        success: true,
        data: limits,
      };
    } catch (error) {
      console.error('❌ Error getting withdrawal limits:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get withdrawal limits',
      };
    }
  },

  /**
   * Get withdrawal history using /transfers endpoint
   */
  getWithdrawalHistory: async (
    customerId: string,
    options: WithdrawalQueryOptions = {}
  ): Promise<BridgeGetWithdrawalsResponse> => {
    try {
      console.log('💸 Getting withdrawal history for customer:', customerId);

      // Build query parameters
      const params = new URLSearchParams();
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.offset) params.append('offset', options.offset.toString());
      if (options.status) params.append('status', options.status);
      if (options.startDate) params.append('start_date', options.startDate);
      if (options.endDate) params.append('end_date', options.endDate);
      params.append('customer_id', customerId);

      const queryString = params.toString();
      const endpoint = `/transfers${queryString ? `?${queryString}` : ''}`;

      const response = await bridgeRequest<BridgeTransfer[]>(endpoint);

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      // Filter for withdrawals only (transfers with external destinations)
      const withdrawalTransfers = (response.data || []).filter(transfer => 
        transfer.destination.type === 'external_address' ||
        (transfer.metadata && transfer.metadata.type === 'withdrawal')
      );

      console.log(`✅ Retrieved ${withdrawalTransfers.length} withdrawal transfers`);
      return {
        success: true,
        data: withdrawalTransfers,
      };
    } catch (error) {
      console.error('❌ Error getting withdrawal history:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get specific withdrawal by ID
   */
  getWithdrawal: async (withdrawalId: string): Promise<BridgeGetWithdrawalResponse> => {
    try {
      console.log(`💸 Getting withdrawal ${withdrawalId}`);

      const response = await bridgeRequest<BridgeTransfer>(
        `/transfers/${withdrawalId}`
      );

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      console.log('✅ Withdrawal retrieved successfully');
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ Error getting withdrawal:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Cancel withdrawal
   */
  cancelWithdrawal: async (withdrawalId: string): Promise<BridgeCancelWithdrawalResponse> => {
    try {
      console.log(`💸 Cancelling withdrawal ${withdrawalId}`);

      const response = await bridgeRequest<boolean>(
        `/transfers/${withdrawalId}`,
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

      console.log('✅ Withdrawal cancelled successfully');
      return {
        success: true,
        data: response.data || true,
      };
    } catch (error) {
      console.error('❌ Error cancelling withdrawal:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Validate withdrawal request
   */
  validateWithdrawal: async (
    customerId: string,
    walletId: string,
    withdrawal: WithdrawalRequest
  ): Promise<BridgeValidateWithdrawalResponse> => {
    try {
      console.log('💸 Validating withdrawal:', withdrawal);

      const errors: string[] = [];
      const warnings: string[] = [];

      // Validate amount
      if (withdrawal.amount <= 0) {
        errors.push('Amount must be greater than 0');
      }

      // Validate destination based on method type
      if (withdrawal.methodType === 'bank_transfer') {
        const bankAccount = withdrawal.destination as BankAccount;
        if (!bankAccount.accountNumber) {
          errors.push('Bank account number is required');
        }
        if (bankAccount.currency === 'eur' && !bankAccount.iban) {
          errors.push('IBAN is required for EUR transfers');
        }
        if (bankAccount.currency === 'usd' && !bankAccount.routingNumber) {
          errors.push('Routing number is required for USD transfers');
        }
      } else if (withdrawal.methodType === 'crypto') {
        const cryptoAddress = withdrawal.destination as CryptoAddress;
        if (!cryptoAddress.address) {
          errors.push('Crypto address is required');
        }
        // Basic address validation would go here
      }

      // Get limits and validate against them
      const limitsResult = await withdrawalService.getWithdrawalLimits(customerId, withdrawal.methodType);
      if (limitsResult.success && limitsResult.data) {
        const limits = limitsResult.data;
        
        if (withdrawal.amount < parseFloat(limits.minimum.amount)) {
          errors.push(`Minimum withdrawal amount is ${limits.minimum.amount} ${limits.minimum.currency.toUpperCase()}`);
        }
        
        if (withdrawal.amount > parseFloat(limits.maximum.amount)) {
          errors.push(`Maximum withdrawal amount is ${limits.maximum.amount} ${limits.maximum.currency.toUpperCase()}`);
        }
        
        if (withdrawal.amount > parseFloat(limits.daily.remaining)) {
          errors.push(`Daily limit exceeded. Remaining: ${limits.daily.remaining} ${limits.daily.currency.toUpperCase()}`);
        }
      }

      const result = {
        valid: errors.length === 0,
        errors,
        warnings,
        canProceed: errors.length === 0,
        estimatedCompletion: withdrawal.methodType === 'crypto' ? '5-30 minutes' : '1-3 business days',
      };

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      console.error('❌ Error validating withdrawal:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Validation failed',
      };
    }
  },

  /**
   * Estimate withdrawal
   */
  estimateWithdrawal: async (
    method: WithdrawalMethodType,
    amount: number,
    sourceCurrency: string,
    destinationCurrency?: string
  ): Promise<BridgeServiceResponse<WithdrawalEstimation>> => {
    try {
      const feesResult = await withdrawalService.getWithdrawalFees(
        method,
        amount,
        sourceCurrency,
        destinationCurrency
      );

      if (feesResult.success && feesResult.data) {
        const fees = feesResult.data;
        const totalFees = parseFloat(fees.totalFee.amount);
        
        const estimation: WithdrawalEstimation = {
          grossAmount: amount,
          fees,
          netAmount: amount - totalFees,
          exchangeRate: fees.exchangeRate ? {
            rate: parseFloat(fees.exchangeRate.rate),
            fromCurrency: fees.exchangeRate.fromCurrency,
            toCurrency: fees.exchangeRate.toCurrency,
          } : undefined,
          estimatedArrival: method === 'crypto' ? '5-30 minutes' : '1-3 business days',
          processingTime: method === 'crypto' ? '5-30 minutes' : '1-3 business days',
          requiredConfirmations: method === 'crypto' ? 12 : undefined,
        };

        return {
          success: true,
          data: estimation,
        };
      }

      return {
        success: false,
        error: feesResult.error || 'Failed to estimate withdrawal',
      };
    } catch (error) {
      console.error('❌ Error estimating withdrawal:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Estimation failed',
      };
    }
  },

  /**
   * Convert Bridge transfer to local withdrawal format
   */
  convertToLocalFormat: convertBridgeTransferToWithdrawal,

  /**
   * Get supported withdrawal methods (static)
   */
  getSupportedWithdrawalMethods: (): SupportedWithdrawalMethod[] => {
    return [
      {
        type: 'bank_transfer',
        name: 'Bank Transfer',
        description: 'Transfer funds to your bank account',
        paymentRail: 'ach',
        processingTime: '1-3 business days',
        supportedCurrencies: ['usdc', 'usdt', 'dai', 'usd'],
        supportedCountries: ['US', 'CA'],
        fees: {
          percentage: 0.5,
          fixedAmount: 2.5,
          minimumFee: 2.5,
          maximumFee: 50,
        },
        limits: {
          min: '10',
          max: '50000',
          dailyLimit: '10000',
          monthlyLimit: '100000',
        },
        requirements: {
          kycLevel: 'intermediate',
          documentsRequired: ['Bank account verification'],
          verificationRequired: true,
        },
      },
      {
        type: 'crypto',
        name: 'Crypto Withdrawal',
        description: 'Send crypto to external wallet',
        paymentRail: 'ethereum',
        processingTime: '5-30 minutes',
        supportedCurrencies: ['usdc', 'usdt', 'dai', 'eth', 'btc'],
        supportedCountries: ['*'],
        fees: {
          percentage: 0,
          fixedAmount: 0.01, // Network fee in ETH
        },
        limits: {
          min: '0.01',
          max: '100000',
          dailyLimit: '50000',
          monthlyLimit: '500000',
        },
        requirements: {
          kycLevel: 'basic',
          documentsRequired: [],
          verificationRequired: false,
        },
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
    console.log('🟢 Withdrawal circuit breaker manually reset');
  },
};