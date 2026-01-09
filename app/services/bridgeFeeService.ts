import Constants from 'expo-constants';
import { getBridgeConfig } from '../lib/bridge-config';
import { formatAmountDisplay } from '@/app/utils/formatters';
import {
  BridgeGetInternationalFeesResponse,
  BridgeInternationalCurrency,
  BridgeInternationalFees,
  BridgeInternationalTransferRequest,
  BridgePaymentRail,
  BridgeRegion
} from '../types/BridgeInternationalTypes';
import { BridgeApiResponse } from '../types/BridgeTypes';

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()

// Fee structure configuration by payment rail and region
const FEE_STRUCTURES = {
  // United States - ACH
  'us-ach': {
    bridgeFeePercent: 0.005, // 0.5%
    fixedFee: 2.5,
    minimumFee: 2.5,
    maximumFee: 50,
    exchangeSpread: 0.002, // 0.2% for currency conversion
    processingTime: '1-3 business days',
    networkFee: 0,
    correspondentBankFee: 0,
  },
  // United States - Wire
  'us-wire': {
    bridgeFeePercent: 0.01, // 1.0%
    fixedFee: 15,
    minimumFee: 15,
    maximumFee: 150,
    exchangeSpread: 0.003, // 0.3% for currency conversion
    processingTime: 'Same business day',
    networkFee: 5,
    correspondentBankFee: 25,
  },
  // European Union - SEPA
  'eu-sepa': {
    bridgeFeePercent: 0.0035, // 0.35%
    fixedFee: 2.0,
    minimumFee: 2.0,
    maximumFee: 35,
    exchangeSpread: 0.0015, // 0.15% for currency conversion
    processingTime: '1-2 business days',
    networkFee: 0,
    correspondentBankFee: 0,
  },
  // European Union - SWIFT
  'eu-swift': {
    bridgeFeePercent: 0.008, // 0.8%
    fixedFee: 12,
    minimumFee: 12,
    maximumFee: 100,
    exchangeSpread: 0.0025, // 0.25% for currency conversion
    processingTime: '2-4 business days',
    networkFee: 8,
    correspondentBankFee: 20,
  },
  // Mexico - SPEI
  'mx-spei': {
    bridgeFeePercent: 0.0025, // 0.25%
    fixedFee: 1.5,
    minimumFee: 1.5,
    maximumFee: 25,
    exchangeSpread: 0.002, // 0.2% for currency conversion
    processingTime: '24 hours',
    networkFee: 0.5,
    correspondentBankFee: 0,
  },
  // Mexico - SWIFT
  'mx-swift': {
    bridgeFeePercent: 0.01, // 1.0%
    fixedFee: 18,
    minimumFee: 18,
    maximumFee: 120,
    exchangeSpread: 0.003, // 0.3% for currency conversion
    processingTime: '3-5 business days',
    networkFee: 10,
    correspondentBankFee: 30,
  },
  // Canada - Interac
  'ca-interac': {
    bridgeFeePercent: 0.004, // 0.4%
    fixedFee: 3.0,
    minimumFee: 3.0,
    maximumFee: 40,
    exchangeSpread: 0.002, // 0.2% for currency conversion
    processingTime: '1-2 business days',
    networkFee: 1,
    correspondentBankFee: 0,
  },
  // Canada - Wire
  'ca-wire': {
    bridgeFeePercent: 0.008, // 0.8%
    fixedFee: 15,
    minimumFee: 15,
    maximumFee: 100,
    exchangeSpread: 0.0025, // 0.25% for currency conversion
    processingTime: '1-2 business days',
    networkFee: 5,
    correspondentBankFee: 20,
  },
  // United Kingdom - Faster Payments
  'uk-faster_payments': {
    bridgeFeePercent: 0.004, // 0.4%
    fixedFee: 2.5,
    minimumFee: 2.5,
    maximumFee: 35,
    exchangeSpread: 0.0018, // 0.18% for currency conversion
    processingTime: 'Instant',
    networkFee: 0,
    correspondentBankFee: 0,
  },
  // Brazil - PIX
  'br-pix': {
    bridgeFeePercent: 0.003, // 0.3%
    fixedFee: 2.0,
    minimumFee: 2.0,
    maximumFee: 30,
    exchangeSpread: 0.0025, // 0.25% for currency conversion
    processingTime: 'Instant',
    networkFee: 0,
    correspondentBankFee: 0,
  },
  // India - UPI
  'in-upi': {
    bridgeFeePercent: 0.002, // 0.2%
    fixedFee: 10, // INR
    minimumFee: 10,
    maximumFee: 500,
    exchangeSpread: 0.003, // 0.3% for currency conversion
    processingTime: 'Instant',
    networkFee: 0,
    correspondentBankFee: 0,
  },
  // Global - International SWIFT
  'global-swift': {
    bridgeFeePercent: 0.012, // 1.2%
    fixedFee: 25,
    minimumFee: 25,
    maximumFee: 200,
    exchangeSpread: 0.004, // 0.4% for currency conversion
    processingTime: '3-7 business days',
    networkFee: 15,
    correspondentBankFee: 40,
  },
  // Global - International Wire
  'global-international_wire': {
    bridgeFeePercent: 0.015, // 1.5%
    fixedFee: 35,
    minimumFee: 35,
    maximumFee: 300,
    exchangeSpread: 0.005, // 0.5% for currency conversion
    processingTime: '5-10 business days',
    networkFee: 20,
    correspondentBankFee: 60,
  },
};

// Exchange rate spreads by currency pair
const EXCHANGE_RATE_SPREADS = {
  'usd-eur': 0.002,  // 0.2%
  'eur-usd': 0.002,  // 0.2%
  'usd-mxn': 0.003,  // 0.3%
  'mxn-usd': 0.003,  // 0.3%
  'usd-cad': 0.0015, // 0.15%
  'cad-usd': 0.0015, // 0.15%
  'usd-gbp': 0.0025, // 0.25%
  'gbp-usd': 0.0025, // 0.25%
  'eur-gbp': 0.002,  // 0.2%
  'gbp-eur': 0.002,  // 0.2%
  'usd-brl': 0.004,  // 0.4%
  'brl-usd': 0.004,  // 0.4%
  'usd-inr': 0.0035, // 0.35%
  'inr-usd': 0.0035, // 0.35%
  // Stablecoin conversions (lower spreads)
  'usdc-usd': 0.001, // 0.1%
  'usd-usdc': 0.001, // 0.1%
  'usdt-usd': 0.001, // 0.1%
  'usd-usdt': 0.001, // 0.1%
  'dai-usd': 0.001,  // 0.1%
  'usd-dai': 0.001,  // 0.1%
  'eurc-eur': 0.001, // 0.1%
  'eur-eurc': 0.001, // 0.1%
  // Stablecoin to stablecoin (minimal spread)
  'usdc-usdt': 0.0005, // 0.05%
  'usdt-usdc': 0.0005, // 0.05%
  'usdc-dai': 0.0005,  // 0.05%
  'dai-usdc': 0.0005,  // 0.05%
};

// Volume-based fee discounts
const VOLUME_DISCOUNTS = [
  { threshold: 100000, discount: 0.1 },   // 10% discount for $100k+ monthly volume
  { threshold: 500000, discount: 0.15 },  // 15% discount for $500k+ monthly volume
  { threshold: 1000000, discount: 0.2 },  // 20% discount for $1M+ monthly volume
  { threshold: 5000000, discount: 0.25 }, // 25% discount for $5M+ monthly volume
];

/**
 * Get mock exchange rate
 */
const getMockExchangeRate = (
  fromCurrency: BridgeInternationalCurrency,
  toCurrency: BridgeInternationalCurrency
): { rate: number; spread: number } => {
  if (fromCurrency === toCurrency) {
    return { rate: 1.0, spread: 0 };
  }

  // Mock exchange rates (in production, these would come from real FX data providers)
  const mockRates: Record<string, number> = {
    'usd-eur': 0.85,
    'eur-usd': 1.18,
    'usd-mxn': 18.5,
    'mxn-usd': 0.054,
    'usd-cad': 1.25,
    'cad-usd': 0.80,
    'usd-gbp': 0.73,
    'gbp-usd': 1.37,
    'eur-gbp': 0.86,
    'gbp-eur': 1.16,
    'usd-brl': 5.2,
    'brl-usd': 0.19,
    'usd-inr': 83.0,
    'inr-usd': 0.012,
    // Stablecoin rates (close to 1:1)
    'usdc-usd': 1.0,
    'usd-usdc': 1.0,
    'usdt-usd': 1.0,
    'usd-usdt': 1.0,
    'dai-usd': 1.0,
    'usd-dai': 1.0,
    'eurc-eur': 1.0,
    'eur-eurc': 1.0,
    'usdc-usdt': 1.0,
    'usdt-usdc': 1.0,
    'usdc-dai': 1.0,
    'dai-usdc': 1.0,
  };

  const pairKey = `${fromCurrency}-${toCurrency}`;
  const rate = mockRates[pairKey] || 1.0;
  const spread = (EXCHANGE_RATE_SPREADS as Record<string, number>)[pairKey] || 0.003; // Default 0.3% spread

  return { rate, spread };
};

/**
 * Get region from payment rail
 */
const getRegionFromPaymentRail = (paymentRail: BridgePaymentRail): BridgeRegion => {
  const railToRegionMap: Record<BridgePaymentRail, BridgeRegion> = {
    'ach': 'us',
    'wire': 'us',
    'domestic_wire': 'us',
    'sepa': 'eu',
    'spei': 'mx',
    'interac': 'ca',
    'faster_payments': 'uk',
    'pix': 'br',
    'upi': 'in',
    'swift': 'global',
    'international_wire': 'global',
  };
  
  return railToRegionMap[paymentRail] || 'global';
};

/**
 * Bridge Fee Service for dynamic fee calculation across different payment rails and regions
 */
export const bridgeFeeService = {
  /**
   * Calculate comprehensive fees for international transfer
   */
  calculateInternationalFees: async (
    paymentRail: BridgePaymentRail,
    amount: string,
    sourceCurrency: BridgeInternationalCurrency,
    destinationCurrency: BridgeInternationalCurrency,
    customerId?: string,
    transferRequest?: BridgeInternationalTransferRequest
  ): Promise<BridgeGetInternationalFeesResponse> => {
    try {
      console.log('💰 Calculating international transfer fees:', {
        paymentRail,
        amount,
        sourceCurrency,
        destinationCurrency,
        customerId
      });

      const numericAmount = parseFloat(amount);
      if (isNaN(numericAmount) || numericAmount <= 0) {
        return {
          success: false,
          error: 'Invalid transfer amount',
        };
      }

      const region = getRegionFromPaymentRail(paymentRail);
      const feeKey = `${region}-${paymentRail}`;
      const feeStructure = FEE_STRUCTURES[feeKey as keyof typeof FEE_STRUCTURES];

      if (!feeStructure) {
        console.warn(`Fee structure not found for: ${feeKey}, using global-swift as fallback`);
        const fallbackStructure = FEE_STRUCTURES['global-swift'];
        return bridgeFeeService.calculateFeesWithStructure(
          numericAmount,
          sourceCurrency,
          destinationCurrency,
          fallbackStructure,
          paymentRail,
          customerId
        );
      }

      return bridgeFeeService.calculateFeesWithStructure(
        numericAmount,
        sourceCurrency,
        destinationCurrency,
        feeStructure,
        paymentRail,
        customerId
      );
    } catch (error) {
      console.error('❌ Error calculating international fees:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Fee calculation failed',
      };
    }
  },

  /**
   * Calculate fees using specific fee structure
   */
  calculateFeesWithStructure: async (
    amount: number,
    sourceCurrency: BridgeInternationalCurrency,
    destinationCurrency: BridgeInternationalCurrency,
    feeStructure: any,
    paymentRail: BridgePaymentRail,
    customerId?: string
  ): Promise<BridgeGetInternationalFeesResponse> => {
    try {
      // 1. Calculate base Bridge fee
      const percentageFee = amount * feeStructure.bridgeFeePercent;
      const bridgeFeeAmount = Math.max(
        percentageFee + feeStructure.fixedFee,
        feeStructure.minimumFee
      );
      const cappedBridgeFee = Math.min(bridgeFeeAmount, feeStructure.maximumFee);

      // 2. Calculate exchange fee if currencies differ
      let exchangeFee = 0;
      let exchangeRate: { rate: number; spread: number } | undefined;

      if (sourceCurrency !== destinationCurrency) {
        exchangeRate = getMockExchangeRate(sourceCurrency, destinationCurrency);
        exchangeFee = amount * (feeStructure.exchangeSpread || exchangeRate.spread);
      }

      // 3. Calculate network and correspondent bank fees
      const networkFee = feeStructure.networkFee || 0;
      const correspondentBankFee = feeStructure.correspondentBankFee || 0;

      // 4. Apply volume-based discounts (if customerId provided)
      let volumeDiscount = 0;
      if (customerId) {
        const monthlyVolume = await bridgeFeeService.getCustomerMonthlyVolume(customerId);
        volumeDiscount = bridgeFeeService.calculateVolumeDiscount(monthlyVolume, cappedBridgeFee);
      }

      const finalBridgeFee = cappedBridgeFee - volumeDiscount;
      const totalFee = finalBridgeFee + exchangeFee + networkFee + correspondentBankFee;

      // 5. Build comprehensive fee breakdown
      const fees: BridgeInternationalFees = {
        bridgeFee: {
          amount: formatAmountDisplay(finalBridgeFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          percentage: formatAmountDisplay((feeStructure.bridgeFeePercent * 100).toString(), destinationCurrency),
        },
        paymentRailFee: networkFee > 0 ? {
          amount: formatAmountDisplay(networkFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          type: 'fixed',
        } : undefined,
        exchangeFee: exchangeFee > 0 ? {
          amount: formatAmountDisplay(exchangeFee.toString(), destinationCurrency),
          currency: destinationCurrency,
          spread: exchangeRate ? formatAmountDisplay((exchangeRate.spread * 100).toString(), destinationCurrency) : undefined,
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
            amount: formatAmountDisplay(finalBridgeFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: `${formatAmountDisplay((feeStructure.bridgeFeePercent * 100).toString(), destinationCurrency)}% + $${formatAmountDisplay(feeStructure.fixedFee.toString(), destinationCurrency)} (min: $${formatAmountDisplay(feeStructure.minimumFee.toString(), destinationCurrency)}, max: $${formatAmountDisplay(feeStructure.maximumFee.toString(), destinationCurrency)})`,
          },
          ...(exchangeFee > 0 ? [{
            type: 'Currency Exchange Fee',
            amount: formatAmountDisplay(exchangeFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: `${exchangeRate ? formatAmountDisplay((exchangeRate.spread * 100).toString(), destinationCurrency) : formatAmountDisplay('0.3', destinationCurrency)}% spread for ${sourceCurrency.toUpperCase()} to ${destinationCurrency.toUpperCase()} conversion`,
          }] : []),
          ...(networkFee > 0 ? [{
            type: `${paymentRail.toUpperCase()} Network Fee`,
            amount: formatAmountDisplay(networkFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: `Network processing fee for ${paymentRail.toUpperCase()} transfers`,
          }] : []),
          ...(correspondentBankFee > 0 ? [{
            type: 'Correspondent Bank Fee',
            amount: formatAmountDisplay(correspondentBankFee.toString(), destinationCurrency),
            currency: destinationCurrency,
            description: 'Estimated fee charged by correspondent/intermediary banks',
          }] : []),
          ...(volumeDiscount > 0 ? [{
            type: 'Volume Discount',
            amount: `-${formatAmountDisplay(volumeDiscount.toString(), destinationCurrency)}`,
            currency: destinationCurrency,
            description: 'Discount applied based on monthly transfer volume',
          }] : []),
        ],
      };

      console.log('✅ International fees calculated:', {
        totalFee: fees.totalEstimatedFee.amount,
        bridgeFee: fees.bridgeFee.amount,
        exchangeFee: fees.exchangeFee?.amount || '0',
        networkFee: fees.paymentRailFee?.amount || '0',
        correspondentFee: fees.correspondentBankFee?.amount || '0',
        volumeDiscount: formatAmountDisplay(volumeDiscount.toString(), destinationCurrency),
      });

      return {
        success: true,
        data: fees,
      };
    } catch (error) {
      console.error('❌ Error in fee calculation with structure:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Fee structure calculation failed',
      };
    }
  },

  /**
   * Get customer monthly volume (mock implementation)
   */
  getCustomerMonthlyVolume: async (customerId: string): Promise<number> => {
    try {
      // In production, this would query the database for actual monthly volume
      // For now, return mock data based on customer ID hash
      const hash = customerId.split('').reduce((a, b) => {
        a = ((a << 5) - a) + b.charCodeAt(0);
        return a & a;
      }, 0);

      const mockVolume = Math.abs(hash) % 2000000; // 0 to $2M monthly volume
      console.log(`📊 Mock monthly volume for customer ${customerId}: $${mockVolume.toLocaleString()}`);
      return mockVolume;
    } catch (error) {
      console.warn('⚠️ Error getting customer monthly volume:', error);
      return 0; // No discount if we can't get volume
    }
  },

  /**
   * Calculate volume-based discount
   */
  calculateVolumeDiscount: (monthlyVolume: number, baseFee: number): number => {
    let discount = 0;
    
    // Find the highest applicable discount tier
    for (const tier of VOLUME_DISCOUNTS.reverse()) {
      if (monthlyVolume >= tier.threshold) {
        discount = baseFee * tier.discount;
        console.log(`🎯 Volume discount applied: ${(tier.discount * 100)}% for $${monthlyVolume.toLocaleString()} monthly volume`);
        break;
      }
    }

    return discount;
  },

  /**
   * Get fee estimate with multiple payment rail options
   */
  comparePaymentRailFees: async (
    amount: string,
    sourceCurrency: BridgeInternationalCurrency,
    destinationCurrency: BridgeInternationalCurrency,
    region: BridgeRegion,
    customerId?: string
  ): Promise<{
    success: boolean;
    data?: Array<{
      paymentRail: BridgePaymentRail;
      fees: BridgeInternationalFees;
      processingTime: string;
      recommended: boolean;
    }>;
    error?: string;
  }> => {
    try {
      console.log('🔄 Comparing payment rail fees for region:', region);

      const availableRails = bridgeFeeService.getAvailablePaymentRailsForRegion(region);
      const comparisons: Array<{
        paymentRail: BridgePaymentRail;
        fees: BridgeInternationalFees;
        processingTime: string;
        recommended: boolean;
      }> = [];

      for (const rail of availableRails) {
        const feeResult = await bridgeFeeService.calculateInternationalFees(
          rail,
          amount,
          sourceCurrency,
          destinationCurrency,
          customerId
        );

        if (feeResult.success && feeResult.data) {
          const feeKey = `${region}-${rail}`;
          const feeStructure = FEE_STRUCTURES[feeKey as keyof typeof FEE_STRUCTURES];
          
          comparisons.push({
            paymentRail: rail,
            fees: feeResult.data,
            processingTime: feeStructure?.processingTime || '1-3 business days',
            recommended: false, // Will be set below
          });
        }
      }

      // Sort by total fee (ascending) and mark the cheapest as recommended
      comparisons.sort((a, b) => 
        parseFloat(a.fees.totalEstimatedFee.amount) - parseFloat(b.fees.totalEstimatedFee.amount)
      );

      if (comparisons.length > 0) {
        comparisons[0].recommended = true;
      }

      console.log(`✅ Payment rail comparison completed: ${comparisons.length} options`);
      return {
        success: true,
        data: comparisons,
      };
    } catch (error) {
      console.error('❌ Error comparing payment rail fees:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Fee comparison failed',
      };
    }
  },

  /**
   * Get available payment rails for a region
   */
  getAvailablePaymentRailsForRegion: (region: BridgeRegion): BridgePaymentRail[] => {
    const regionRailsMap: Record<BridgeRegion, BridgePaymentRail[]> = {
      us: ['ach', 'wire', 'domestic_wire'],
      eu: ['sepa', 'swift'],
      mx: ['spei', 'swift'],
      ca: ['interac', 'wire'],
      uk: ['faster_payments', 'swift'],
      br: ['pix', 'swift'],
      in: ['upi', 'swift'],
      global: ['swift', 'international_wire'],
    };

    return regionRailsMap[region] || ['swift'];
  },

  /**
   * Calculate real-time exchange rate with spread
   */
  getExchangeRateWithSpread: async (
    fromCurrency: BridgeInternationalCurrency,
    toCurrency: BridgeInternationalCurrency,
    amount?: number
  ): Promise<{
    success: boolean;
    data?: {
      rate: number;
      spread: number;
      spreadAmount?: number;
      effectiveRate: number;
      rateTimestamp: string;
      validUntil: string;
    };
    error?: string;
  }> => {
    try {
      if (fromCurrency === toCurrency) {
        return {
          success: true,
          data: {
            rate: 1.0,
            spread: 0,
            spreadAmount: 0,
            effectiveRate: 1.0,
            rateTimestamp: new Date().toISOString(),
            validUntil: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 minutes
          },
        };
      }

      const exchangeData = getMockExchangeRate(fromCurrency, toCurrency);
      const spreadAmount = amount ? amount * exchangeData.spread : 0;
      const effectiveRate = exchangeData.rate * (1 - exchangeData.spread);

      console.log(`💱 Exchange rate calculated: ${fromCurrency.toUpperCase()} → ${toCurrency.toUpperCase()}`, {
        baseRate: exchangeData.rate,
        spread: `${formatAmountDisplay((exchangeData.spread * 100).toString(), fromCurrency)}%`,
        effectiveRate: formatAmountDisplay(effectiveRate.toString(), fromCurrency),
      });

      return {
        success: true,
        data: {
          rate: exchangeData.rate,
          spread: exchangeData.spread,
          spreadAmount,
          effectiveRate,
          rateTimestamp: new Date().toISOString(),
          validUntil: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 minutes
        },
      };
    } catch (error) {
      console.error('❌ Error calculating exchange rate:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Exchange rate calculation failed',
      };
    }
  },

  /**
   * Get fee tiers and volume discounts information
   */
  getVolumeTierInfo: (): {
    tiers: Array<{
      threshold: number;
      discount: number;
      discountPercent: string;
      description: string;
    }>;
    benefits: string[];
  } => {
    return {
      tiers: VOLUME_DISCOUNTS.map(tier => ({
        threshold: tier.threshold,
        discount: tier.discount,
        discountPercent: `${(tier.discount * 100)}%`,
        description: `${(tier.discount * 100)}% discount on all fees for $${tier.threshold.toLocaleString()}+ monthly volume`,
      })),
      benefits: [
        'Lower processing fees on all international transfers',
        'Priority customer support',
        'Dedicated account manager for high-volume customers',
        'Custom fee structures for enterprise clients',
        'Extended settlement windows',
        'Batch processing capabilities',
      ],
    };
  },

  /**
   * Validate fee calculation parameters
   */
  validateFeeParameters: (
    paymentRail: BridgePaymentRail,
    amount: string,
    sourceCurrency: BridgeInternationalCurrency,
    destinationCurrency: BridgeInternationalCurrency
  ): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];

    // Validate amount
    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      errors.push('Transfer amount must be a positive number');
    }

    // Validate payment rail support for currencies
    const region = getRegionFromPaymentRail(paymentRail);
    const supportedCurrencies = bridgeFeeService.getSupportedCurrenciesForRegion(region);

    if (!supportedCurrencies.includes(sourceCurrency)) {
      errors.push(`Source currency ${sourceCurrency} not supported for ${paymentRail} in ${region}`);
    }

    if (!supportedCurrencies.includes(destinationCurrency)) {
      errors.push(`Destination currency ${destinationCurrency} not supported for ${paymentRail} in ${region}`);
    }

    // Validate amount limits per payment rail
    const limits = bridgeFeeService.getPaymentRailLimits(paymentRail);
    if (numericAmount < limits.minimum) {
      errors.push(`Amount below minimum limit of ${limits.minimum} for ${paymentRail}`);
    }
    if (numericAmount > limits.maximum) {
      errors.push(`Amount above maximum limit of ${limits.maximum} for ${paymentRail}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * Get supported currencies for a region
   */
  getSupportedCurrenciesForRegion: (region: BridgeRegion): BridgeInternationalCurrency[] => {
    const regionCurrencyMap: Record<BridgeRegion, BridgeInternationalCurrency[]> = {
      us: ['usd', 'usdc', 'usdt', 'dai'],
      eu: ['eur', 'eurc', 'usdc', 'usdt'],
      mx: ['mxn', 'usd', 'usdc', 'usdt'],
      ca: ['cad', 'usd', 'usdc'],
      uk: ['gbp', 'eur', 'usd', 'usdc'],
      br: ['brl', 'usd', 'usdc'],
      in: ['inr', 'usd', 'usdc'],
      global: ['usd', 'eur', 'gbp', 'cad', 'usdc', 'usdt', 'dai'],
    };

    return regionCurrencyMap[region] || ['usd', 'usdc'];
  },

  /**
   * Get payment rail limits
   */
  getPaymentRailLimits: (paymentRail: BridgePaymentRail): { minimum: number; maximum: number } => {
    const limitsMap: Record<BridgePaymentRail, { minimum: number; maximum: number }> = {
      'ach': { minimum: 10, maximum: 100000 },
      'wire': { minimum: 100, maximum: 1000000 },
      'domestic_wire': { minimum: 100, maximum: 500000 },
      'sepa': { minimum: 10, maximum: 100000 },
      'spei': { minimum: 100, maximum: 2000000 }, // MXN
      'interac': { minimum: 10, maximum: 50000 }, // CAD
      'faster_payments': { minimum: 1, maximum: 250000 }, // GBP
      'pix': { minimum: 1, maximum: 100000 }, // BRL
      'upi': { minimum: 1, maximum: 200000 }, // INR
      'swift': { minimum: 100, maximum: 250000 },
      'international_wire': { minimum: 500, maximum: 1000000 },
    };

    return limitsMap[paymentRail] || { minimum: 100, maximum: 250000 };
  },

  /**
   * Get all fee structures (for admin/debugging)
   */
  getAllFeeStructures: (): typeof FEE_STRUCTURES => {
    return FEE_STRUCTURES;
  },

  /**
   * Check if service is configured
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
   * Test fee calculation functionality
   */
  testFeeCalculation: async (): Promise<{ success: boolean; error?: string; results?: any[] }> => {
    try {
      console.log('🧪 Testing fee calculation functionality');

      const testCases = [
        { rail: 'ach' as BridgePaymentRail, amount: '1000', from: 'usdc' as BridgeInternationalCurrency, to: 'usd' as BridgeInternationalCurrency },
        { rail: 'sepa' as BridgePaymentRail, amount: '1000', from: 'usdc' as BridgeInternationalCurrency, to: 'eur' as BridgeInternationalCurrency },
        { rail: 'spei' as BridgePaymentRail, amount: '20000', from: 'usdc' as BridgeInternationalCurrency, to: 'mxn' as BridgeInternationalCurrency },
        { rail: 'swift' as BridgePaymentRail, amount: '5000', from: 'usd' as BridgeInternationalCurrency, to: 'gbp' as BridgeInternationalCurrency },
      ];

      const results = [];
      for (const testCase of testCases) {
        const result = await bridgeFeeService.calculateInternationalFees(
          testCase.rail,
          testCase.amount,
          testCase.from,
          testCase.to
        );

        results.push({
          testCase,
          success: result.success,
          totalFee: result.data?.totalEstimatedFee.amount,
          bridgeFee: result.data?.bridgeFee.amount,
          error: result.error,
        });
      }

      const allSuccessful = results.every(r => r.success);
      console.log(`✅ Fee calculation test completed: ${results.length} test cases, ${allSuccessful ? 'ALL PASSED' : 'SOME FAILED'}`);

      return {
        success: allSuccessful,
        results,
      };
    } catch (error) {
      console.error('❌ Fee calculation test failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Test failed',
      };
    }
  },
};