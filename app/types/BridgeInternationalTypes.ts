// Bridge.xyz International Transfer Types
// Enhanced support for US ACH, EU SEPA, Mexico SPEI, and Global SWIFT transfers

import { BridgeServiceResponse } from './BridgeTypes';

// ===========================================
// PAYMENT RAILS AND REGIONS
// ===========================================

export type BridgePaymentRail = 
  | 'ach'           // United States (ACH)
  | 'sepa'          // European Union (SEPA)
  | 'spei'          // Mexico (SPEI)
  | 'swift'         // Global (SWIFT wire)
  | 'wire'          // Traditional wire transfer
  | 'pix'           // Brazil (PIX - future support)
  | 'faster_payments' // UK (Faster Payments)
  | 'interac'       // Canada (Interac e-Transfer)
  | 'upi'           // India (UPI - future support)
  | 'domestic_wire' // Domestic wire transfers
  | 'international_wire'; // International wire transfers

export type BridgeRegion = 
  | 'us'       // United States
  | 'eu'       // European Union
  | 'mx'       // Mexico
  | 'ca'       // Canada
  | 'uk'       // United Kingdom
  | 'br'       // Brazil
  | 'in'       // India
  | 'global';  // Global/Other

export type BridgeInternationalCurrency = 
  | 'usd' | 'eur' | 'mxn' | 'cad' | 'gbp' | 'brl' | 'inr'  // Fiat
  | 'usdc' | 'usdt' | 'dai' | 'eurc' | 'pyusd' | 'usdb';   // Stablecoins

// ===========================================
// DESTINATION ACCOUNT TYPES
// ===========================================

export interface BridgeUSBankAccount {
  accountType: 'us_bank';
  accountNumber: string;
  routingNumber: string;
  accountOwnerName: string;
  bankName: string;
  checkingOrSavings: 'checking' | 'savings';
  currency: 'usd';
  address?: BridgeAddress;
}

export interface BridgeEUBankAccount {
  accountType: 'eu_bank';
  iban: string;
  bic?: string; // SWIFT code
  accountOwnerName: string;
  bankName?: string;
  currency: 'eur';
  country: string; // ISO 3166-1 alpha-2 (EU country)
  address?: BridgeAddress;
}

export interface BridgeMexicoBankAccount {
  accountType: 'mx_bank';
  clabe: string; // Mexican CLABE number (18 digits)
  accountOwnerName: string;
  bankName: string;
  currency: 'mxn';
  rfc?: string; // Mexican tax ID
  address?: BridgeAddress;
}

export interface BridgeInternationalBankAccount {
  accountType: 'international_bank';
  accountNumber: string;
  swiftCode: string;
  correspondentBankSwift?: string;
  accountOwnerName: string;
  bankName: string;
  bankAddress: BridgeAddress;
  currency: BridgeInternationalCurrency;
  country: string; // ISO 3166-1 alpha-2
  address?: BridgeAddress;
  routingNumber?: string; // For US correspondent banks
  sortCode?: string; // For UK banks
}

export interface BridgeAddress {
  streetLine1: string;
  streetLine2?: string;
  city: string;
  state?: string;
  postalCode?: string;
  country: string; // ISO 3166-1 alpha-2
}

export type BridgeDestinationAccount = 
  | BridgeUSBankAccount
  | BridgeEUBankAccount 
  | BridgeMexicoBankAccount
  | BridgeInternationalBankAccount;

// ===========================================
// TRANSFER REQUEST AND RESPONSE
// ===========================================

export interface BridgeInternationalTransferRequest {
  customerId: string;
  sourceWalletId: string;
  
  // Transfer details
  amount: string;
  sourceCurrency: BridgeInternationalCurrency;
  destinationCurrency: BridgeInternationalCurrency;
  
  // Destination
  destination: BridgeDestinationAccount;
  paymentRail: BridgePaymentRail;
  
  // Optional details
  description?: string;
  memo?: string;
  reference?: string;
  beneficiaryMessage?: string;
  
  // Compliance
  purposeCode?: string;
  sourceOfFunds?: string;
  
  // Processing preferences
  priority?: 'standard' | 'express' | 'same_day';
  
  // Metadata
  metadata?: Record<string, any>;
}

export interface BridgeInternationalTransfer {
  id: string;
  customerId: string;
  sourceWalletId: string;
  
  // Transfer details
  amount: string;
  sourceCurrency: BridgeInternationalCurrency;
  destinationCurrency: BridgeInternationalCurrency;
  exchangeRate?: {
    rate: string;
    fromCurrency: BridgeInternationalCurrency;
    toCurrency: BridgeInternationalCurrency;
    rateLockedUntil?: string;
  };
  
  // Destination
  destination: BridgeDestinationAccount;
  paymentRail: BridgePaymentRail;
  
  // Status and processing
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  statusReason?: string;
  
  // Timing
  estimatedCompletionAt?: string;
  processedAt?: string;
  completedAt?: string;
  failedAt?: string;
  
  // Fees
  fees: {
    bridgeFee: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
    paymentRailFee?: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
    correspondentBankFee?: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
    totalFee: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
  };
  
  // Compliance
  complianceStatus: 'pending' | 'approved' | 'rejected';
  complianceChecks?: {
    kycCheck: boolean;
    sanctionsCheck: boolean;
    amlCheck: boolean;
    ofacCheck?: boolean; // US specific
    europeanSanctionsCheck?: boolean; // EU specific
  };
  
  // Reference numbers
  reference: string;
  externalReference?: string; // Bank reference
  wireTrackingNumber?: string;
  sepaReference?: string;
  achTraceNumber?: string;
  speiReference?: string;
  
  // Details
  description?: string;
  memo?: string;
  beneficiaryMessage?: string;
  purposeCode?: string;
  
  // Error handling
  errorCode?: string;
  errorMessage?: string;
  
  // Metadata
  metadata?: Record<string, any>;
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// ===========================================
// FEES AND LIMITS
// ===========================================

export interface BridgeInternationalFees {
  bridgeFee: {
    amount: string;
    currency: BridgeInternationalCurrency;
    percentage?: string;
  };
  paymentRailFee?: {
    amount: string;
    currency: BridgeInternationalCurrency;
    type: 'fixed' | 'percentage';
  };
  exchangeFee?: {
    amount: string;
    currency: BridgeInternationalCurrency;
    spread?: string; // Exchange rate spread
  };
  correspondentBankFee?: {
    amount: string;
    currency: BridgeInternationalCurrency;
    type: 'estimated' | 'fixed';
  };
  totalEstimatedFee: {
    amount: string;
    currency: BridgeInternationalCurrency;
  };
  feeBreakdown: Array<{
    type: string;
    amount: string;
    currency: BridgeInternationalCurrency;
    description: string;
  }>;
}

export interface BridgeInternationalLimits {
  minimum: {
    amount: string;
    currency: BridgeInternationalCurrency;
  };
  maximum: {
    amount: string;
    currency: BridgeInternationalCurrency;
  };
  daily: {
    limit: string;
    used: string;
    remaining: string;
    currency: BridgeInternationalCurrency;
    resetTime: string;
  };
  monthly: {
    limit: string;
    used: string;
    remaining: string;
    currency: BridgeInternationalCurrency;
    resetTime: string;
  };
  yearly?: {
    limit: string;
    used: string;
    remaining: string;
    currency: BridgeInternationalCurrency;
  };
  kycLimits: {
    basicKyc: {
      daily: string;
      monthly: string;
      currency: BridgeInternationalCurrency;
    };
    fullKyc: {
      daily: string;
      monthly: string;
      yearly?: string;
      currency: BridgeInternationalCurrency;
    };
  };
}

// ===========================================
// COMPLIANCE AND REGULATORY
// ===========================================

export interface BridgeComplianceCheck {
  checkType: 'kyc' | 'sanctions' | 'aml' | 'ofac' | 'european_sanctions' | 'pep' | 'adverse_media';
  status: 'pending' | 'passed' | 'failed' | 'requires_review';
  checkedAt: string;
  details?: {
    provider?: string;
    reference?: string;
    riskScore?: number;
    findings?: string[];
  };
}

export interface BridgeComplianceResult {
  transferId: string;
  overallStatus: 'compliant' | 'non_compliant' | 'requires_review';
  checks: BridgeComplianceCheck[];
  reviewRequired: boolean;
  reviewReason?: string;
  blockedReasons?: string[];
  approvedAt?: string;
  reviewedBy?: string;
  nextReviewDate?: string;
}

export interface BridgeRegionalCompliance {
  region: BridgeRegion;
  requirements: {
    kycLevel: 'basic' | 'intermediate' | 'full';
    documentsRequired: string[];
    sanctionsScreening: boolean;
    amlMonitoring: boolean;
    transactionReporting: boolean;
    reportingThreshold?: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
  };
  restrictions: {
    blockedCountries: string[];
    restrictedAmounts?: {
      minimum?: string;
      maximum?: string;
      currency: BridgeInternationalCurrency;
    };
    businessHoursOnly?: boolean;
    additionalDocuments?: string[];
  };
}

// ===========================================
// SERVICE RESPONSES
// ===========================================

export interface BridgeCreateInternationalTransferResponse extends BridgeServiceResponse<BridgeInternationalTransfer> {}

export interface BridgeGetInternationalTransferResponse extends BridgeServiceResponse<BridgeInternationalTransfer> {}

export interface BridgeGetInternationalTransfersResponse extends BridgeServiceResponse<{
  data: BridgeInternationalTransfer[];
  count: number;
  hasMore: boolean;
}> {}

export interface BridgeGetInternationalFeesResponse extends BridgeServiceResponse<BridgeInternationalFees> {}

export interface BridgeGetInternationalLimitsResponse extends BridgeServiceResponse<BridgeInternationalLimits> {}

export interface BridgeValidateInternationalTransferResponse extends BridgeServiceResponse<{
  valid: boolean;
  errors: string[];
  warnings: string[];
  complianceStatus: 'approved' | 'requires_review' | 'blocked';
  estimatedCompletion?: string;
  fees?: BridgeInternationalFees;
}> {}

export interface BridgeGetComplianceStatusResponse extends BridgeServiceResponse<BridgeComplianceResult> {}

export interface BridgeGetRegionalComplianceResponse extends BridgeServiceResponse<BridgeRegionalCompliance> {}

// ===========================================
// ENHANCED EXTERNAL ACCOUNTS
// ===========================================

export interface BridgeInternationalExternalAccount {
  id: string;
  customerId: string;
  accountType: 'us_bank' | 'eu_bank' | 'mx_bank' | 'international_bank';
  
  // Common fields
  currency: BridgeInternationalCurrency;
  accountOwnerName: string;
  bankName?: string;
  isVerified: boolean;
  isActive: boolean;
  
  // US specific
  accountNumber?: string;
  routingNumber?: string;
  checkingOrSavings?: 'checking' | 'savings';
  
  // EU specific
  iban?: string;
  bic?: string;
  country?: string;
  
  // Mexico specific
  clabe?: string;
  rfc?: string;
  
  // International
  swiftCode?: string;
  correspondentBankSwift?: string;
  sortCode?: string;
  
  // Address
  beneficiaryAddress?: BridgeAddress;
  bankAddress?: BridgeAddress;
  
  // Capabilities
  supportedPaymentRails: BridgePaymentRail[];
  supportedCurrencies: BridgeInternationalCurrency[];
  
  // Limits
  limits?: {
    daily?: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
    monthly?: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
  };
  
  // Metadata
  metadata?: Record<string, any>;
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
}

export interface BridgeCreateInternationalExternalAccountRequest {
  customerId: string;
  accountType: 'us_bank' | 'eu_bank' | 'mx_bank' | 'international_bank';
  currency: BridgeInternationalCurrency;
  accountOwnerName: string;
  
  // US specific
  accountNumber?: string;
  routingNumber?: string;
  checkingOrSavings?: 'checking' | 'savings';
  
  // EU specific
  iban?: string;
  bic?: string;
  country?: string;
  
  // Mexico specific
  clabe?: string;
  rfc?: string;
  
  // International
  swiftCode?: string;
  correspondentBankSwift?: string;
  bankName?: string;
  bankAddress?: BridgeAddress;
  sortCode?: string;
  
  // Address
  beneficiaryAddress?: BridgeAddress;
  
  // Metadata
  description?: string;
  metadata?: Record<string, any>;
}

export interface BridgeCreateInternationalExternalAccountResponse extends BridgeServiceResponse<BridgeInternationalExternalAccount> {}

export interface BridgeGetInternationalExternalAccountsResponse extends BridgeServiceResponse<BridgeInternationalExternalAccount[]> {}

// ===========================================
// QUERY OPTIONS
// ===========================================

export interface BridgeInternationalTransferQueryOptions {
  limit?: number;
  offset?: number;
  startDate?: string;
  endDate?: string;
  status?: BridgeInternationalTransfer['status'];
  paymentRail?: BridgePaymentRail;
  currency?: BridgeInternationalCurrency;
  region?: BridgeRegion;
  minAmount?: string;
  maxAmount?: string;
  complianceStatus?: 'pending' | 'approved' | 'rejected';
}

// ===========================================
// UTILITIES AND HELPERS
// ===========================================

export interface BridgePaymentRailInfo {
  rail: BridgePaymentRail;
  name: string;
  description: string;
  region: BridgeRegion;
  supportedCurrencies: BridgeInternationalCurrency[];
  processingTime: string;
  businessHours?: {
    timezone: string;
    weekdays: string;
    hours: string;
  };
  cutoffTimes?: {
    sameDay?: string;
    nextDay?: string;
    timezone: string;
  };
  features: {
    instantTransfers: boolean;
    scheduledTransfers: boolean;
    recurringTransfers: boolean;
    bulkTransfers: boolean;
  };
}

export interface BridgeRegionInfo {
  region: BridgeRegion;
  name: string;
  countries: string[];
  currencies: BridgeInternationalCurrency[];
  paymentRails: BridgePaymentRail[];
  compliance: {
    kycRequired: boolean;
    sanctionsScreening: boolean;
    transactionReporting: boolean;
    reportingThreshold?: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
  };
  businessHours: {
    timezone: string;
    weekdays: string;
    hours: string;
  };
}

// ===========================================
// ERROR TYPES
// ===========================================

export interface BridgeInternationalError {
  code: string;
  message: string;
  category: 'validation' | 'compliance' | 'processing' | 'network' | 'configuration';
  region?: BridgeRegion;
  paymentRail?: BridgePaymentRail;
  retryable: boolean;
  details?: Record<string, any>;
  supportContactRequired?: boolean;
}

// ===========================================
// ANALYTICS AND REPORTING
// ===========================================

export interface BridgeInternationalAnalytics {
  transferId: string;
  metrics: {
    processingTime: number; // milliseconds
    apiResponseTime: number;
    complianceCheckTime?: number;
    totalFees: string;
    exchangeRateSpread?: string;
    successRate: number;
  };
  events: Array<{
    event: string;
    timestamp: string;
    data?: Record<string, any>;
  }>;
  performanceScore: number; // 0-100
}

export interface BridgeInternationalTransferHistory {
  transfers: BridgeInternationalTransfer[];
  analytics: {
    totalVolume: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
    totalFees: {
      amount: string;
      currency: BridgeInternationalCurrency;
    };
    successRate: number;
    averageProcessingTime: number;
    regionBreakdown: Record<BridgeRegion, number>;
    railBreakdown: Record<BridgePaymentRail, number>;
  };
}