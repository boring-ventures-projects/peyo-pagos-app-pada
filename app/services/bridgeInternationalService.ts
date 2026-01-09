import Constants from 'expo-constants';
import { bridgeService } from './bridgeService';
import { externalAccountService } from './externalAccountService';
import { getBridgeConfig } from '../lib/bridge-config';
import { formatAmountDisplay } from '@/app/utils/formatters';
import {
  BridgeCreateInternationalTransferResponse,
  BridgeCreateInternationalExternalAccountRequest,
  BridgeCreateInternationalExternalAccountResponse,
  BridgeDestinationAccount,
  BridgeGetInternationalExternalAccountsResponse,
  BridgeGetInternationalFeesResponse,
  BridgeGetInternationalLimitsResponse,
  BridgeGetInternationalTransferResponse,
  BridgeGetInternationalTransfersResponse,
  BridgeInternationalCurrency,
  BridgeInternationalError,
  BridgeInternationalExternalAccount,
  BridgeInternationalFees,
  BridgeInternationalLimits,
  BridgeInternationalTransfer,
  BridgeInternationalTransferQueryOptions,
  BridgeInternationalTransferRequest,
  BridgePaymentRail,
  BridgePaymentRailInfo,
  BridgeRegion,
  BridgeRegionInfo,
  BridgeValidateInternationalTransferResponse
} from '../types/BridgeInternationalTypes';
import { BridgeApiResponse } from '../types/BridgeTypes';

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()

/**
 * Generate idempotency key for Bridge API calls
 */
const generateIdempotencyKey = (prefix: string = 'intl'): string => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Bridge API HTTP client specifically for international transfers
 */
const bridgeInternationalRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<BridgeApiResponse<T>> => {
  try {
    // Get Bridge configuration from secure backend
    const bridgeConfig = await getBridgeConfig();

    if (!bridgeConfig.apiKey) {
      return {
        error: {
          code: "BRIDGE_API_KEY_MISSING",
          message: "Bridge API key is not configured",
        },
      };
    }

    const url = `${bridgeConfig.apiUrl}${endpoint}`;
    const method = options.method || "GET";

    const headers: Record<string, string> = {
      "Api-Key": bridgeConfig.apiKey,
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string> || {}),
    };

    // Add Idempotency-Key for non-GET requests
    if (method !== "GET") {
      const idempotencyKey = generateIdempotencyKey('intl-transfer');
      headers["Idempotency-Key"] = idempotencyKey;
    }

    console.log(`🌍 Bridge International API ${method}: ${endpoint}`);

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const responseData = await response.json();

    if (!response.ok) {
      console.error("❌ Bridge International API Error:", responseData);
      return {
        error: {
          code: responseData.code || `HTTP_${response.status}`,
          message: responseData.message || `HTTP ${response.status}: ${response.statusText}`,
          details: responseData,
        },
      };
    }

    console.log("✅ Bridge International API Success:", endpoint);
    return { data: responseData };
  } catch (error) {
    console.error("💥 Bridge International API Network Error:", error);
    return {
      error: {
        code: "NETWORK_ERROR",
        message: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
      },
    };
  }
};

/**
 * Convert Bridge transfer request to appropriate format based on payment rail
 */
const convertToBridgeTransferRequest = (
  request: BridgeInternationalTransferRequest
): any => {
  const { destination, paymentRail } = request;
  
  let bridgeDestination: any = {
    type: 'external_account',
    payment_rail: paymentRail,
    currency: request.destinationCurrency,
  };

  // Configure destination based on account type and payment rail
  switch (destination.accountType) {
    case 'us_bank':
      bridgeDestination = {
        ...bridgeDestination,
        account_number: destination.accountNumber,
        routing_number: destination.routingNumber,
        account_holder_name: destination.accountOwnerName,
        bank_name: destination.bankName,
        account_type: destination.checkingOrSavings,
        beneficiary_address: destination.address ? {
          street_line_1: destination.address.streetLine1,
          street_line_2: destination.address.streetLine2,
          city: destination.address.city,
          state: destination.address.state,
          postal_code: destination.address.postalCode,
          country: destination.address.country,
        } : undefined,
      };
      break;

    case 'eu_bank':
      bridgeDestination = {
        ...bridgeDestination,
        iban: destination.iban,
        bic: destination.bic,
        account_holder_name: destination.accountOwnerName,
        bank_name: destination.bankName,
        country: destination.country,
        beneficiary_address: destination.address ? {
          street_line_1: destination.address.streetLine1,
          street_line_2: destination.address.streetLine2,
          city: destination.address.city,
          postal_code: destination.address.postalCode,
          country: destination.address.country,
        } : undefined,
      };
      break;

    case 'mx_bank':
      bridgeDestination = {
        ...bridgeDestination,
        clabe: destination.clabe,
        account_holder_name: destination.accountOwnerName,
        bank_name: destination.bankName,
        rfc: destination.rfc,
        beneficiary_address: destination.address ? {
          street_line_1: destination.address.streetLine1,
          street_line_2: destination.address.streetLine2,
          city: destination.address.city,
          state: destination.address.state,
          postal_code: destination.address.postalCode,
          country: destination.address.country,
        } : undefined,
      };
      break;

    case 'international_bank':
      bridgeDestination = {
        ...bridgeDestination,
        account_number: destination.accountNumber,
        swift_code: destination.swiftCode,
        correspondent_bank_swift: destination.correspondentBankSwift,
        account_holder_name: destination.accountOwnerName,
        bank_name: destination.bankName,
        bank_address: destination.bankAddress ? {
          street_line_1: destination.bankAddress.streetLine1,
          street_line_2: destination.bankAddress.streetLine2,
          city: destination.bankAddress.city,
          state: destination.bankAddress.state,
          postal_code: destination.bankAddress.postalCode,
          country: destination.bankAddress.country,
        } : undefined,
        beneficiary_address: destination.address ? {
          street_line_1: destination.address.streetLine1,
          street_line_2: destination.address.streetLine2,
          city: destination.address.city,
          state: destination.address.state,
          postal_code: destination.address.postalCode,
          country: destination.address.country,
        } : undefined,
        routing_number: destination.routingNumber,
        sort_code: destination.sortCode,
      };
      break;
  }

  return {
    source: {
      type: 'customer_wallet',
      customer_id: request.customerId,
      wallet_id: request.sourceWalletId,
    },
    destination: bridgeDestination,
    amount: request.amount,
    currency: request.sourceCurrency,
    description: request.description || 'International transfer',
    on_behalf_of: request.customerId,
    metadata: {
      type: 'international_transfer',
      payment_rail: paymentRail,
      region: getRegionFromPaymentRail(paymentRail),
      memo: request.memo,
      reference: request.reference,
      beneficiary_message: request.beneficiaryMessage,
      purpose_code: request.purposeCode,
      source_of_funds: request.sourceOfFunds,
      priority: request.priority || 'standard',
      ...request.metadata,
    },
  };
};

/**
 * Get region from payment rail
 */
const getRegionFromPaymentRail = (paymentRail: BridgePaymentRail): BridgeRegion => {
  const railToRegionMap: Record<BridgePaymentRail, BridgeRegion> = {
    'ach': 'us',
    'sepa': 'eu',
    'spei': 'mx',
    'swift': 'global',
    'wire': 'global',
    'pix': 'br',
    'faster_payments': 'uk',
    'interac': 'ca',
    'upi': 'in',
    'domestic_wire': 'us',
    'international_wire': 'global',
  };
  
  return railToRegionMap[paymentRail] || 'global';
};

/**
 * Bridge International Service for enhanced international transfers and withdrawals
 */
export const bridgeInternationalService = {
  /**
   * Create international transfer using Bridge.xyz infrastructure
   */
  createInternationalTransfer: async (
    request: BridgeInternationalTransferRequest
  ): Promise<BridgeCreateInternationalTransferResponse> => {
    try {
      console.log('🌍 Creating international transfer:', {
        amount: request.amount,
        from: request.sourceCurrency,
        to: request.destinationCurrency,
        rail: request.paymentRail,
        customerId: request.customerId
      });

      // Convert to Bridge API format
      const bridgeTransferRequest = convertToBridgeTransferRequest(request);

      console.log('🔄 Bridge transfer request:', {
        source: bridgeTransferRequest.source,
        destination: {
          type: bridgeTransferRequest.destination.type,
          payment_rail: bridgeTransferRequest.destination.payment_rail,
          currency: bridgeTransferRequest.destination.currency,
        },
        amount: bridgeTransferRequest.amount,
        currency: bridgeTransferRequest.currency,
      });

      // Make API call using Bridge's /transfers endpoint
      const response = await bridgeInternationalRequest<any>(
        '/transfers',
        {
          method: 'POST',
          body: JSON.stringify(bridgeTransferRequest),
        }
      );

      if (response.error) {
        console.error('❌ International transfer creation failed:', response.error);
        return {
          success: false,
          error: response.error.message,
        };
      }

      // Convert Bridge response to our international transfer format
      const bridgeTransfer = response.data;
      const internationalTransfer: BridgeInternationalTransfer = {
        id: bridgeTransfer.id,
        customerId: request.customerId,
        sourceWalletId: request.sourceWalletId,
        amount: bridgeTransfer.amount,
        sourceCurrency: bridgeTransfer.currency as BridgeInternationalCurrency,
        destinationCurrency: request.destinationCurrency,
        exchangeRate: bridgeTransfer.exchange_rate ? {
          rate: bridgeTransfer.exchange_rate.rate,
          fromCurrency: bridgeTransfer.exchange_rate.from_currency as BridgeInternationalCurrency,
          toCurrency: bridgeTransfer.exchange_rate.to_currency as BridgeInternationalCurrency,
          rateLockedUntil: bridgeTransfer.exchange_rate.rate_locked_until,
        } : undefined,
        destination: request.destination,
        paymentRail: request.paymentRail,
        status: bridgeTransfer.status,
        statusReason: bridgeTransfer.status_reason,
        estimatedCompletionAt: bridgeTransfer.estimated_completion_at,
        processedAt: bridgeTransfer.processed_at,
        completedAt: bridgeTransfer.completed_at,
        failedAt: bridgeTransfer.failed_at,
        fees: {
          bridgeFee: {
            amount: bridgeTransfer.fee?.amount || '0',
            currency: bridgeTransfer.fee?.currency as BridgeInternationalCurrency || request.sourceCurrency,
          },
          totalFee: {
            amount: bridgeTransfer.fee?.amount || '0',
            currency: bridgeTransfer.fee?.currency as BridgeInternationalCurrency || request.sourceCurrency,
          },
        },
        complianceStatus: 'pending', // Will be updated by compliance service
        reference: bridgeTransfer.id,
        externalReference: bridgeTransfer.external_reference,
        description: request.description,
        memo: request.memo,
        beneficiaryMessage: request.beneficiaryMessage,
        purposeCode: request.purposeCode,
        errorCode: bridgeTransfer.error_code,
        errorMessage: bridgeTransfer.error_message,
        metadata: bridgeTransfer.metadata,
        createdAt: bridgeTransfer.created_at,
        updatedAt: bridgeTransfer.updated_at,
      };

      console.log('✅ International transfer created successfully:', internationalTransfer.id);
      return {
        success: true,
        data: internationalTransfer,
      };
    } catch (error) {
      console.error('❌ Error creating international transfer:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get international transfer by ID
   */
  getInternationalTransfer: async (transferId: string): Promise<BridgeGetInternationalTransferResponse> => {
    try {
      console.log(`🌍 Getting international transfer: ${transferId}`);

      const response = await bridgeInternationalRequest<any>(`/transfers/${transferId}`);

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      // Convert Bridge response to our format (similar to create method)
      const bridgeTransfer = response.data;
      // ... conversion logic similar to createInternationalTransfer

      console.log('✅ International transfer retrieved successfully');
      return {
        success: true,
        data: response.data, // Simplified for now
      };
    } catch (error) {
      console.error('❌ Error getting international transfer:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get international transfer history
   */
  getInternationalTransfers: async (
    customerId: string,
    options: BridgeInternationalTransferQueryOptions = {}
  ): Promise<BridgeGetInternationalTransfersResponse> => {
    try {
      console.log(`🌍 Getting international transfers for customer: ${customerId}`);

      // Build query parameters
      const params = new URLSearchParams();
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.offset) params.append('offset', options.offset.toString());
      if (options.startDate) params.append('start_date', options.startDate);
      if (options.endDate) params.append('end_date', options.endDate);
      if (options.status) params.append('status', options.status);
      if (options.paymentRail) params.append('payment_rail', options.paymentRail);
      if (options.currency) params.append('currency', options.currency);
      params.append('customer_id', customerId);

      const queryString = params.toString();
      const endpoint = `/transfers${queryString ? `?${queryString}` : ''}`;

      const response = await bridgeInternationalRequest<any>(endpoint);

      if (response.error) {
        return {
          success: false,
          error: response.error.message,
        };
      }

      // Filter for international transfers only
      const allTransfers = response.data || [];
      const internationalTransfers = allTransfers.filter((transfer: any) => 
        transfer.metadata?.type === 'international_transfer' ||
        transfer.destination?.payment_rail === 'ach' ||
        transfer.destination?.payment_rail === 'sepa' ||
        transfer.destination?.payment_rail === 'spei' ||
        transfer.destination?.payment_rail === 'swift'
      );

      console.log(`✅ Retrieved ${internationalTransfers.length} international transfers`);
      return {
        success: true,
        data: {
          data: internationalTransfers,
          count: internationalTransfers.length,
          hasMore: internationalTransfers.length === (options.limit || 50),
        },
      };
    } catch (error) {
      console.error('❌ Error getting international transfers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get international transfer fees
   */
  getInternationalFees: async (
    paymentRail: BridgePaymentRail,
    amount: string,
    sourceCurrency: BridgeInternationalCurrency,
    destinationCurrency: BridgeInternationalCurrency,
    customerId?: string
  ): Promise<BridgeGetInternationalFeesResponse> => {
    try {
      console.log('🌍 Calculating international transfer fees:', {
        paymentRail,
        amount,
        sourceCurrency,
        destinationCurrency
      });

      // Build fee calculation based on payment rail and region
      let bridgeFeePercent = 0.005; // 0.5% default
      let fixedFee = 0;
      let correspondentBankFee = 0;
      let exchangeFeeSpread = 0.002; // 0.2% spread

      switch (paymentRail) {
        case 'ach':
          fixedFee = 2.5;
          bridgeFeePercent = 0.005; // 0.5%
          break;
        case 'sepa':
          fixedFee = 2.0;
          bridgeFeePercent = 0.0035; // 0.35%
          break;
        case 'spei':
          fixedFee = 1.5;
          bridgeFeePercent = 0.0025; // 0.25%
          break;
        case 'swift':
        case 'international_wire':
          fixedFee = 15.0;
          bridgeFeePercent = 0.01; // 1.0%
          correspondentBankFee = 25.0; // Estimated
          break;
      }

      const numericAmount = parseFloat(amount);
      const calculatedBridgeFee = Math.max(numericAmount * bridgeFeePercent, fixedFee);
      let exchangeFee = 0;

      // Calculate exchange fee if currencies differ
      if (sourceCurrency !== destinationCurrency) {
        exchangeFee = numericAmount * exchangeFeeSpread;
      }

      const totalFee = calculatedBridgeFee + exchangeFee + correspondentBankFee;

      const fees: BridgeInternationalFees = {
        bridgeFee: {
          amount: formatAmountDisplay(calculatedBridgeFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          percentage: formatAmountDisplay((bridgeFeePercent * 100).toString(), destinationCurrency),
        },
        paymentRailFee: fixedFee > 0 ? {
          amount: formatAmountDisplay(fixedFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          type: 'fixed',
        } : undefined,
        exchangeFee: exchangeFee > 0 ? {
          amount: formatAmountDisplay(exchangeFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          spread: formatAmountDisplay((exchangeFeeSpread * 100).toString(), destinationCurrency),
        } : undefined,
        correspondentBankFee: correspondentBankFee > 0 ? {
          amount: formatAmountDisplay(correspondentBankFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          type: 'estimated',
        } : undefined,
        totalEstimatedFee: {
          amount: formatAmountDisplay(totalFee.toString(), destinationCurrency),
          currency: destinationCurrency,
        },
        feeBreakdown: [
          {
            type: 'Bridge Processing Fee',
            amount: formatAmountDisplay(calculatedBridgeFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: `${formatAmountDisplay((bridgeFeePercent * 100).toString(), destinationCurrency)}% with minimum $${fixedFee}`,
          },
          ...(exchangeFee > 0 ? [{
            type: 'Exchange Rate Spread',
            amount: formatAmountDisplay(exchangeFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: `${formatAmountDisplay((exchangeFeeSpread * 100).toString(), destinationCurrency)}% for currency conversion`,
          }] : []),
          ...(correspondentBankFee > 0 ? [{
            type: 'Correspondent Bank Fee',
            amount: formatAmountDisplay(correspondentBankFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: 'Estimated fee charged by correspondent bank',
          }] : []),
        ],
      };

      console.log('✅ International fees calculated:', fees.totalEstimatedFee);
      return {
        success: true,
        data: fees,
      };
    } catch (error) {
      console.error('❌ Error calculating international fees:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Fee calculation failed',
      };
    }
  },

  /**
   * Get international transfer limits
   */
  getInternationalLimits: async (
    customerId: string,
    paymentRail: BridgePaymentRail,
    currency: BridgeInternationalCurrency
  ): Promise<BridgeGetInternationalLimitsResponse> => {
    try {
      console.log(`🌍 Getting international limits for customer: ${customerId}`);

      // Define limits based on payment rail and region
      let dailyLimit = '10000';
      let monthlyLimit = '100000';
      let minimumAmount = '10';
      let maximumAmount = '50000';

      switch (paymentRail) {
        case 'ach':
          dailyLimit = '25000';
          monthlyLimit = '250000';
          minimumAmount = '10';
          maximumAmount = '100000';
          break;
        case 'sepa':
          dailyLimit = '20000';
          monthlyLimit = '200000';
          minimumAmount = '10';
          maximumAmount = '100000';
          break;
        case 'spei':
          dailyLimit = '500000'; // MXN
          monthlyLimit = '5000000'; // MXN
          minimumAmount = '100'; // MXN
          maximumAmount = '2000000'; // MXN
          break;
        case 'swift':
        case 'international_wire':
          dailyLimit = '50000';
          monthlyLimit = '500000';
          minimumAmount = '100';
          maximumAmount = '250000';
          break;
      }

      // Mock current usage (in a real implementation, this would come from database/Bridge API)
      const currentDailyUsed = '0';
      const currentMonthlyUsed = '0';

      const limits: BridgeInternationalLimits = {
        minimum: {
          amount: minimumAmount,
          currency: currency,
        },
        maximum: {
          amount: maximumAmount,
          currency: currency,
        },
        daily: {
          limit: dailyLimit,
          used: currentDailyUsed,
          remaining: (parseFloat(dailyLimit) - parseFloat(currentDailyUsed)).toString(),
          currency: currency,
          resetTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Next day
        },
        monthly: {
          limit: monthlyLimit,
          used: currentMonthlyUsed,
          remaining: (parseFloat(monthlyLimit) - parseFloat(currentMonthlyUsed)).toString(),
          currency: currency,
          resetTime: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(), // Next month
        },
        kycLimits: {
          basicKyc: {
            daily: '1000',
            monthly: '5000',
            currency: currency,
          },
          fullKyc: {
            daily: dailyLimit,
            monthly: monthlyLimit,
            yearly: (parseFloat(monthlyLimit) * 12).toString(),
            currency: currency,
          },
        },
      };

      console.log('✅ International limits retrieved successfully');
      return {
        success: true,
        data: limits,
      };
    } catch (error) {
      console.error('❌ Error getting international limits:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get international limits',
      };
    }
  },

  /**
   * Validate international transfer request
   */
  validateInternationalTransfer: async (
    request: BridgeInternationalTransferRequest
  ): Promise<BridgeValidateInternationalTransferResponse> => {
    try {
      console.log('🌍 Validating international transfer request');

      const errors: string[] = [];
      const warnings: string[] = [];

      // Basic validation
      if (parseFloat(request.amount) <= 0) {
        errors.push('Transfer amount must be greater than 0');
      }

      // Validate destination account format
      const { destination, paymentRail } = request;
      
      switch (destination.accountType) {
        case 'us_bank':
          if (!destination.accountNumber) errors.push('US bank account number is required');
          if (!destination.routingNumber) errors.push('US routing number is required');
          if (destination.routingNumber && destination.routingNumber.length !== 9) {
            errors.push('US routing number must be 9 digits');
          }
          break;
        case 'eu_bank':
          if (!destination.iban) errors.push('IBAN is required for EU transfers');
          if (destination.iban && !/^[A-Z]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]?){0,16}$/.test(destination.iban)) {
            errors.push('Invalid IBAN format');
          }
          break;
        case 'mx_bank':
          if (!destination.clabe) errors.push('CLABE number is required for Mexico transfers');
          if (destination.clabe && destination.clabe.length !== 18) {
            errors.push('CLABE number must be 18 digits');
          }
          break;
        case 'international_bank':
          if (!destination.accountNumber) errors.push('Account number is required');
          if (!destination.swiftCode) errors.push('SWIFT code is required');
          if (destination.swiftCode && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(destination.swiftCode)) {
            errors.push('Invalid SWIFT code format');
          }
          break;
      }

      // Get and validate against limits
      try {
        const limitsResult = await bridgeInternationalService.getInternationalLimits(
          request.customerId,
          paymentRail,
          request.sourceCurrency
        );

        if (limitsResult.success && limitsResult.data) {
          const limits = limitsResult.data;
          const amount = parseFloat(request.amount);

          if (amount < parseFloat(limits.minimum.amount)) {
            errors.push(`Minimum transfer amount is ${limits.minimum.amount} ${limits.minimum.currency.toUpperCase()}`);
          }

          if (amount > parseFloat(limits.maximum.amount)) {
            errors.push(`Maximum transfer amount is ${limits.maximum.amount} ${limits.maximum.currency.toUpperCase()}`);
          }

          if (amount > parseFloat(limits.daily.remaining)) {
            errors.push(`Daily limit exceeded. Remaining: ${limits.daily.remaining} ${limits.daily.currency.toUpperCase()}`);
          }

          if (amount > parseFloat(limits.monthly.remaining)) {
            errors.push(`Monthly limit exceeded. Remaining: ${limits.monthly.remaining} ${limits.monthly.currency.toUpperCase()}`);
          }
        }
      } catch (limitsError) {
        warnings.push('Unable to validate against transfer limits');
      }

      // Get fees for the transfer
      let fees: BridgeInternationalFees | undefined;
      try {
        const feesResult = await bridgeInternationalService.getInternationalFees(
          paymentRail,
          request.amount,
          request.sourceCurrency,
          request.destinationCurrency,
          request.customerId
        );

        if (feesResult.success && feesResult.data) {
          fees = feesResult.data;
        }
      } catch (feesError) {
        warnings.push('Unable to calculate transfer fees');
      }

      // Determine compliance status (simplified)
      let complianceStatus: 'approved' | 'requires_review' | 'blocked' = 'approved';
      const amount = parseFloat(request.amount);
      
      // Require review for large amounts
      if (amount > 10000) {
        complianceStatus = 'requires_review';
        warnings.push('Large transfer amounts may require additional review');
      }

      // Estimated completion time based on payment rail
      let estimatedCompletion: string;
      switch (paymentRail) {
        case 'ach':
          estimatedCompletion = '1-3 business days';
          break;
        case 'sepa':
          estimatedCompletion = '1-2 business days';
          break;
        case 'spei':
          estimatedCompletion = '24 hours';
          break;
        case 'swift':
        case 'international_wire':
          estimatedCompletion = '3-5 business days';
          break;
        default:
          estimatedCompletion = '1-3 business days';
      }

      const result = {
        valid: errors.length === 0,
        errors,
        warnings,
        complianceStatus,
        estimatedCompletion,
        fees,
      };

      console.log('✅ International transfer validation completed:', {
        valid: result.valid,
        errorsCount: errors.length,
        warningsCount: warnings.length,
        complianceStatus,
      });

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      console.error('❌ Error validating international transfer:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Validation failed',
      };
    }
  },

  /**
   * Create international external account
   */
  createInternationalExternalAccount: async (
    request: BridgeCreateInternationalExternalAccountRequest
  ): Promise<BridgeCreateInternationalExternalAccountResponse> => {
    try {
      console.log('🌍 Creating international external account:', request.accountType);

      // Convert to Bridge API external account format
      let bridgeAccountRequest: any;

      switch (request.accountType) {
        case 'us_bank':
          bridgeAccountRequest = {
            currency: request.currency,
            bank_name: request.bankName,
            account_owner_name: request.accountOwnerName,
            account_type: 'us',
            account: {
              account_number: request.accountNumber,
              routing_number: request.routingNumber,
              checking_or_savings: request.checkingOrSavings,
            },
            address: request.beneficiaryAddress ? {
              street_line_1: request.beneficiaryAddress.streetLine1,
              street_line_2: request.beneficiaryAddress.streetLine2,
              city: request.beneficiaryAddress.city,
              state: request.beneficiaryAddress.state,
              postal_code: request.beneficiaryAddress.postalCode,
              country: request.beneficiaryAddress.country,
            } : undefined,
          };
          break;

        case 'eu_bank':
          bridgeAccountRequest = {
            currency: request.currency,
            bank_name: request.bankName,
            account_owner_name: request.accountOwnerName,
            account_type: 'iban',
            iban: {
              account_number: request.iban,
              bic: request.bic,
              country: request.country,
            },
            address: request.beneficiaryAddress ? {
              street_line_1: request.beneficiaryAddress.streetLine1,
              street_line_2: request.beneficiaryAddress.streetLine2,
              city: request.beneficiaryAddress.city,
              postal_code: request.beneficiaryAddress.postalCode,
              country: request.beneficiaryAddress.country,
            } : undefined,
          };
          break;

        // Add other account types as needed
        default:
          throw new Error(`Unsupported account type: ${request.accountType}`);
      }

      // Use existing external account service with Bridge API
      let createResponse;
      if (request.accountType === 'us_bank') {
        createResponse = await externalAccountService.createUSExternalAccount({
          customerId: request.customerId,
          currency: 'usd',
          bankName: request.bankName || 'Unknown Bank',
          accountOwnerName: request.accountOwnerName,
          accountNumber: request.accountNumber!,
          routingNumber: request.routingNumber!,
          checkingOrSavings: request.checkingOrSavings!,
          address: request.beneficiaryAddress ? {
            street_line_1: request.beneficiaryAddress.streetLine1,
            street_line_2: request.beneficiaryAddress.streetLine2,
            city: request.beneficiaryAddress.city,
            state: request.beneficiaryAddress.state,
            postal_code: request.beneficiaryAddress.postalCode,
            country: request.beneficiaryAddress.country,
          } : undefined,
        });
      } else if (request.accountType === 'eu_bank') {
        createResponse = await externalAccountService.createEUExternalAccount({
          customerId: request.customerId,
          currency: 'eur',
          bankName: request.bankName,
          accountOwnerName: request.accountOwnerName,
          iban: request.iban!,
          bic: request.bic,
          country: request.country!,
          accountOwnerType: 'individual', // Default
          address: request.beneficiaryAddress ? {
            street_line_1: request.beneficiaryAddress.streetLine1,
            street_line_2: request.beneficiaryAddress.streetLine2,
            city: request.beneficiaryAddress.city,
            postal_code: request.beneficiaryAddress.postalCode,
            country: request.beneficiaryAddress.country,
          } : undefined,
        });
      } else {
        throw new Error(`Account type ${request.accountType} not yet implemented`);
      }

      if (!createResponse.success) {
        return {
          success: false,
          error: createResponse.error,
        };
      }

      console.log('✅ International external account created successfully');
      return {
        success: true,
        data: createResponse.data as any, // Type conversion needed
      };
    } catch (error) {
      console.error('❌ Error creating international external account:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get international external accounts
   */
  getInternationalExternalAccounts: async (
    customerId: string
  ): Promise<BridgeGetInternationalExternalAccountsResponse> => {
    try {
      console.log(`🌍 Getting international external accounts for customer: ${customerId}`);

      const response = await externalAccountService.listExternalAccounts(customerId);

      if (!response.success) {
        return {
          success: false,
          error: response.error,
        };
      }

      // Convert Bridge external accounts to international format
      const internationalAccounts: BridgeInternationalExternalAccount[] = (response.data || []).map(account => ({
        id: account.id,
        customerId: account.customer_id,
        accountType: account.account_type as any,
        currency: account.currency as BridgeInternationalCurrency,
        accountOwnerName: account.account_owner_name || '',
        bankName: account.bank_name,
        isVerified: account.beneficiary_address_valid !== false,
        isActive: account.active !== false,
        
        // Type-specific fields
        accountNumber: (account as any).account_number,
        routingNumber: (account as any).routing_number,
        checkingOrSavings: (account as any).checking_or_savings,
        iban: (account as any).iban,
        bic: (account as any).bic,
        country: (account as any).country,
        
        supportedPaymentRails: account.account_type === 'us' ? ['ach'] : ['sepa'],
        supportedCurrencies: [account.currency as BridgeInternationalCurrency],
        
        createdAt: account.created_at || new Date().toISOString(),
        updatedAt: account.updated_at || new Date().toISOString(),
      }));

      console.log(`✅ Retrieved ${internationalAccounts.length} international external accounts`);
      return {
        success: true,
        data: internationalAccounts,
      };
    } catch (error) {
      console.error('❌ Error getting international external accounts:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get supported payment rails information
   */
  getSupportedPaymentRails: (): BridgePaymentRailInfo[] => {
    return [
      {
        rail: 'ach',
        name: 'ACH Transfer',
        description: 'US Automated Clearing House network for bank transfers',
        region: 'us',
        supportedCurrencies: ['usd'],
        processingTime: '1-3 business days',
        businessHours: {
          timezone: 'America/New_York',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 5:00 PM ET',
        },
        cutoffTimes: {
          sameDay: '2:00 PM ET',
          nextDay: '5:00 PM ET',
          timezone: 'America/New_York',
        },
        features: {
          instantTransfers: false,
          scheduledTransfers: true,
          recurringTransfers: true,
          bulkTransfers: true,
        },
      },
      {
        rail: 'sepa',
        name: 'SEPA Transfer',
        description: 'Single Euro Payments Area for EUR transfers within EU',
        region: 'eu',
        supportedCurrencies: ['eur'],
        processingTime: '1-2 business days',
        businessHours: {
          timezone: 'Europe/Brussels',
          weekdays: 'Monday-Friday',
          hours: '8:00 AM - 6:00 PM CET',
        },
        cutoffTimes: {
          sameDay: '2:00 PM CET',
          nextDay: '6:00 PM CET',
          timezone: 'Europe/Brussels',
        },
        features: {
          instantTransfers: true, // SEPA Instant
          scheduledTransfers: true,
          recurringTransfers: true,
          bulkTransfers: true,
        },
      },
      {
        rail: 'spei',
        name: 'SPEI Transfer',
        description: 'Sistema de Pagos Electrónicos Interbancarios for Mexico',
        region: 'mx',
        supportedCurrencies: ['mxn'],
        processingTime: '24 hours',
        businessHours: {
          timezone: 'America/Mexico_City',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 6:00 PM CST',
        },
        features: {
          instantTransfers: true,
          scheduledTransfers: true,
          recurringTransfers: false,
          bulkTransfers: true,
        },
      },
      {
        rail: 'swift',
        name: 'SWIFT Wire',
        description: 'International wire transfers via SWIFT network',
        region: 'global',
        supportedCurrencies: ['usd', 'eur', 'gbp', 'cad', 'mxn'],
        processingTime: '3-5 business days',
        businessHours: {
          timezone: 'UTC',
          weekdays: 'Monday-Friday',
          hours: '24 hours (varies by correspondent bank)',
        },
        features: {
          instantTransfers: false,
          scheduledTransfers: true,
          recurringTransfers: false,
          bulkTransfers: false,
        },
      },
    ];
  },

  /**
   * Get region information
   */
  getRegionInfo: (region: BridgeRegion): BridgeRegionInfo | null => {
    const regionInfoMap: Record<BridgeRegion, BridgeRegionInfo> = {
      us: {
        region: 'us',
        name: 'United States',
        countries: ['US'],
        currencies: ['usd'],
        paymentRails: ['ach', 'wire', 'domestic_wire'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '10000',
            currency: 'usd',
          },
        },
        businessHours: {
          timezone: 'America/New_York',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 5:00 PM ET',
        },
      },
      eu: {
        region: 'eu',
        name: 'European Union',
        countries: ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'PT', 'IE', 'FI', 'GR'],
        currencies: ['eur'],
        paymentRails: ['sepa', 'swift'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '10000',
            currency: 'eur',
          },
        },
        businessHours: {
          timezone: 'Europe/Brussels',
          weekdays: 'Monday-Friday',
          hours: '8:00 AM - 6:00 PM CET',
        },
      },
      mx: {
        region: 'mx',
        name: 'Mexico',
        countries: ['MX'],
        currencies: ['mxn'],
        paymentRails: ['spei', 'swift'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '200000',
            currency: 'mxn',
          },
        },
        businessHours: {
          timezone: 'America/Mexico_City',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 6:00 PM CST',
        },
      },
      global: {
        region: 'global',
        name: 'Global',
        countries: ['*'],
        currencies: ['usd', 'eur', 'gbp', 'cad', 'mxn'],
        paymentRails: ['swift', 'international_wire'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
        },
        businessHours: {
          timezone: 'UTC',
          weekdays: 'Monday-Friday',
          hours: 'Varies by correspondent bank',
        },
      },
      ca: {
        region: 'ca',
        name: 'Canada',
        countries: ['CA'],
        currencies: ['cad'],
        paymentRails: ['interac', 'wire'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '10000',
            currency: 'cad',
          },
        },
        businessHours: {
          timezone: 'America/Toronto',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 6:00 PM ET',
        },
      },
      uk: {
        region: 'uk',
        name: 'United Kingdom',
        countries: ['GB'],
        currencies: ['gbp'],
        paymentRails: ['faster_payments', 'swift'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '10000',
            currency: 'gbp',
          },
        },
        businessHours: {
          timezone: 'Europe/London',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 6:00 PM GMT',
        },
      },
      br: {
        region: 'br',
        name: 'Brazil',
        countries: ['BR'],
        currencies: ['brl'],
        paymentRails: ['pix', 'swift'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '50000',
            currency: 'brl',
          },
        },
        businessHours: {
          timezone: 'America/Sao_Paulo',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 6:00 PM BRT',
        },
      },
      in: {
        region: 'in',
        name: 'India',
        countries: ['IN'],
        currencies: ['inr'],
        paymentRails: ['upi', 'swift'],
        compliance: {
          kycRequired: true,
          sanctionsScreening: true,
          transactionReporting: true,
          reportingThreshold: {
            amount: '700000',
            currency: 'inr',
          },
        },
        businessHours: {
          timezone: 'Asia/Kolkata',
          weekdays: 'Monday-Friday',
          hours: '6:00 AM - 6:00 PM IST',
        },
      },
    };

    return regionInfoMap[region] || null;
  },

  /**
   * Check if service is properly configured
   */
  isConfigured: async (): Promise<boolean> => {
    try {
      const bridgeConfig = await getBridgeConfig();
      return !!bridgeConfig.apiKey && !!bridgeConfig.apiUrl;
    } catch {
      return false;
    }
  },

  /**
   * Test connectivity to Bridge International API
   */
  testConnection: async (): Promise<{ success: boolean; error?: string }> => {
    const isConfigured = await bridgeInternationalService.isConfigured();
    if (!isConfigured) {
      return {
        success: false,
        error: "Bridge International API not configured",
      };
    }

    try {
      // Test with a simple endpoint that doesn't modify data
      const response = await bridgeInternationalRequest<any>('/transfers?limit=1');
      return {
        success: !response.error,
        error: response.error?.message,
      };
    } catch (error) {
      return {
        success: false,
        error: `Connection test failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  },
};