// Withdrawal Types for Bridge.xyz API Integration using /transfers endpoint

import { BridgeServiceResponse } from './BridgeTypes';
import { BridgeTransfer, BridgeTransferCurrency, BridgeTransferRequest } from './TransferTypes';

// ===========================================
// WITHDRAWAL METHOD TYPES
// ===========================================

export type WithdrawalMethodType = 
  | 'bank_transfer' 
  | 'crypto' 
  | 'debit_card'
  | 'wire_transfer' 
  | 'sepa'
  | 'ach'
  | 'spei'
  | 'pix';

export type WithdrawalStatus = 
  | 'pending' 
  | 'awaiting_funds'
  | 'funds_received' 
  | 'processing'
  | 'payment_submitted'
  | 'payment_processed'
  | 'completed' 
  | 'failed' 
  | 'cancelled'
  | 'expired';

export type WithdrawalCurrency = BridgeTransferCurrency | 'usd' | 'eur' | 'mxn' | 'brl';

export type WithdrawalPaymentRail = 
  | 'ach'
  | 'wire' 
  | 'sepa'
  | 'swift'
  | 'spei'
  | 'pix'
  | 'ethereum'
  | 'polygon'
  | 'arbitrum'
  | 'optimism'
  | 'base'
  | 'avalanche_c_chain'
  | 'solana'
  | 'stellar'
  | 'tron'
  | 'bitcoin';

// ===========================================
// WITHDRAWAL DESTINATION TYPES
// ===========================================

// Bank Account for fiat withdrawals
export interface BankAccount {
  id?: string;
  accountNumber: string;
  routingNumber?: string;
  iban?: string;
  clabeNumber?: string; // For Mexican SPEI transfers
  swiftCode?: string;
  accountType: 'checking' | 'savings';
  bankName: string;
  bankAddress?: {
    street: string;
    city: string;
    state?: string;
    country: string;
    postalCode?: string;
  };
  beneficiaryName: string;
  beneficiaryAddress?: {
    street: string;
    city: string;
    state?: string;
    country: string;
    postalCode?: string;
  };
  // IBAN owner details (required by Bridge when account_type = 'iban')
  accountOwnerType?: 'individual' | 'business';
  firstName?: string;
  lastName?: string;
  businessName?: string;
  bic?: string; // For IBAN
  ibanCountry?: string; // ISO alpha-3 expected by Bridge
  currency: 'usd' | 'eur' | 'mxn' | 'brl';
  isVerified: boolean;
  isDefault?: boolean;
  // Bridge API payload (for creating external account)
  bridgePayload?: any;
}

// Crypto Address for crypto withdrawals
export interface CryptoAddress {
  address: string;
  paymentRail: Exclude<WithdrawalPaymentRail, 'ach' | 'wire' | 'sepa' | 'spei' | 'pix'>;
  currency: BridgeTransferCurrency;
  memo?: string; // For Stellar, etc.
  tag?: string; // For XRP, etc.
  label?: string;
  isVerified: boolean;
}

// Card details for card withdrawals (if supported)
export interface CardDetails {
  id: string;
  last4: string;
  brand: string;
  expiryMonth: number;
  expiryYear: number;
  holderName: string;
  isVerified: boolean;
}

// ===========================================
// BRIDGE WITHDRAWAL REQUEST TYPES
// ===========================================

// Withdrawal Method Configuration
export interface WithdrawalMethod {
  type: WithdrawalMethodType;
  name: string;
  description: string;
  paymentRail: WithdrawalPaymentRail;
  supportedCurrencies: WithdrawalCurrency[];
  processingTime: string; // e.g., "1-3 business days"
  fees: WithdrawalFees;
  limits: WithdrawalLimits;
  requirements: string[];
  isAvailable: boolean;
  icon?: string;
  countries?: string[]; // Supported country codes
}

// Bank Withdrawal Parameters
export interface BankWithdrawalParams {
  customerId: string;
  sourceWalletId: string;
  amount: number;
  sourceCurrency: BridgeTransferCurrency;
  destinationCurrency: 'usd' | 'eur' | 'mxn' | 'brl';
  bankAccount: BankAccount;
  description?: string;
  memo?: string;
}

// Crypto Withdrawal Parameters
export interface CryptoWithdrawalParams {
  customerId: string;
  sourceWalletId: string;
  amount: number;
  currency: BridgeTransferCurrency;
  destination: CryptoAddress;
  description?: string;
  memo?: string;
}

// Card Withdrawal Parameters (if supported)
export interface CardWithdrawalParams {
  customerId: string;
  sourceWalletId: string;
  amount: number;
  currency: BridgeTransferCurrency;
  card: CardDetails;
  description?: string;
}

// ===========================================
// WITHDRAWAL FEES & LIMITS
// ===========================================

export interface WithdrawalFees {
  networkFee?: {
    amount: string;
    currency: WithdrawalCurrency;
  };
  bridgeFee: {
    amount: string;
    currency: WithdrawalCurrency;
    percent?: string;
  };
  processingFee?: {
    amount: string;
    currency: WithdrawalCurrency;
  };
  totalFee: {
    amount: string;
    currency: WithdrawalCurrency;
  };
  estimatedTotal: {
    amount: string;
    currency: WithdrawalCurrency;
  };
  exchangeRate?: {
    rate: string;
    fromCurrency: WithdrawalCurrency;
    toCurrency: WithdrawalCurrency;
  };
}

export interface WithdrawalLimits {
  minimum: {
    amount: string;
    currency: WithdrawalCurrency;
  };
  maximum: {
    amount: string;
    currency: WithdrawalCurrency;
  };
  daily: {
    limit: string;
    used: string;
    remaining: string;
    currency: WithdrawalCurrency;
  };
  monthly: {
    limit: string;
    used: string;
    remaining: string;
    currency: WithdrawalCurrency;
  };
  requiresKyc: boolean;
  kycLevel: 'basic' | 'intermediate' | 'advanced';
}

// ===========================================
// WITHDRAWAL TYPES
// ===========================================

// Local Withdrawal (for our database/store)
export interface Withdrawal {
  id: string;
  bridgeTransferId: string;
  profileId: string;
  customerId: string;
  sourceWalletId: string;
  methodType: WithdrawalMethodType;
  paymentRail: WithdrawalPaymentRail;
  amount: string;
  sourceCurrency: WithdrawalCurrency;
  destinationCurrency: WithdrawalCurrency;
  status: WithdrawalStatus;
  destination: BankAccount | CryptoAddress | CardDetails;
  fees: WithdrawalFees;
  exchangeRate?: string;
  description?: string;
  memo?: string;
  reference?: string;
  errorCode?: string;
  errorMessage?: string;
  blockchainTxId?: string;
  bankReference?: string;
  estimatedCompletionAt?: string;
  bridgeCreatedAt: string;
  bridgeUpdatedAt: string;
  completedAt?: string;
  failedAt?: string;
  cancelledAt?: string;
  bridgeRawData?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

// Withdrawal Request (internal)
export interface WithdrawalRequest {
  methodType: WithdrawalMethodType;
  amount: number;
  sourceCurrency: BridgeTransferCurrency;
  destinationCurrency?: WithdrawalCurrency;
  destination: BankAccount | CryptoAddress | CardDetails;
  description?: string;
  memo?: string;
}

// ===========================================
// BRIDGE TRANSFER CONVERSION
// ===========================================

// Convert withdrawal request to Bridge transfer request
export interface BridgeWithdrawalRequest extends Omit<BridgeTransferRequest, 'destination'> {
  destination: {
    type: 'external_account' | 'external_address' | 'card';
    payment_rail: WithdrawalPaymentRail;
    currency: WithdrawalCurrency;
    // Bank account details
    account_number?: string;
    routing_number?: string;
    iban?: string;
    clabe?: string; // CLABE for Mexican accounts
    swift_code?: string;
    bank_name?: string;
    beneficiary_name?: string;
    account_holder_name?: string; // Alternative field sometimes expected by Bridge
    beneficiary_address?: Record<string, string>;
    // Crypto address details
    address?: string;
    memo?: string;
    tag?: string;
    // Card details
    card_id?: string;
  };
  on_behalf_of: string; // Customer ID
}

// ===========================================
// WITHDRAWAL QUERY & HISTORY
// ===========================================

export interface WithdrawalQueryOptions {
  limit?: number;
  offset?: number;
  status?: WithdrawalStatus;
  methodType?: WithdrawalMethodType;
  currency?: WithdrawalCurrency;
  startDate?: string; // ISO 8601 date
  endDate?: string; // ISO 8601 date
  minAmount?: string;
  maxAmount?: string;
  sortBy?: 'created_at' | 'updated_at' | 'amount' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface WithdrawalHistory {
  withdrawals: Withdrawal[];
  totalCount: number;
  hasMore: boolean;
  summary: {
    totalWithdrawn: string;
    totalFees: string;
    withdrawalCount: number;
    averageAmount: string;
    mostUsedMethod: WithdrawalMethodType;
    mostUsedCurrency: WithdrawalCurrency;
  };
}

// Withdrawal analytics
export interface WithdrawalAnalytics {
  dailyVolume: Array<{
    date: string;
    amount: string;
    currency: WithdrawalCurrency;
    count: number;
  }>;
  monthlyVolume: Array<{
    month: string;
    amount: string;
    currency: WithdrawalCurrency;
    count: number;
  }>;
  methodBreakdown: Array<{
    method: WithdrawalMethodType;
    amount: string;
    percentage: number;
    count: number;
  }>;
  currencyBreakdown: Array<{
    currency: WithdrawalCurrency;
    amount: string;
    percentage: number;
    count: number;
  }>;
  feeAnalysis: {
    totalFees: string;
    averageFeePercent: number;
    feesByMethod: Record<WithdrawalMethodType, string>;
  };
}

// ===========================================
// SERVICE RESPONSE TYPES
// ===========================================

export interface BridgeCreateWithdrawalResponse extends BridgeServiceResponse<BridgeTransfer> {}
export interface BridgeGetWithdrawalsResponse extends BridgeServiceResponse<BridgeTransfer[]> {}
export interface BridgeGetWithdrawalResponse extends BridgeServiceResponse<BridgeTransfer> {}
export interface BridgeCancelWithdrawalResponse extends BridgeServiceResponse<boolean> {}

// Withdrawal method availability response
export interface BridgeGetWithdrawalMethodsResponse extends BridgeServiceResponse<WithdrawalMethod[]> {}

// Withdrawal fee calculation response
export interface BridgeGetWithdrawalFeesResponse extends BridgeServiceResponse<WithdrawalFees> {}

// Withdrawal limits response
export interface BridgeGetWithdrawalLimitsResponse extends BridgeServiceResponse<WithdrawalLimits> {}

// Withdrawal validation response
export interface BridgeValidateWithdrawalResponse extends BridgeServiceResponse<{
  valid: boolean;
  errors: string[];
  warnings?: string[];
  estimatedFees?: WithdrawalFees;
  processingTime?: string;
}> {}

// ===========================================
// UTILITY TYPES
// ===========================================

// Supported withdrawal method information
export interface SupportedWithdrawalMethod {
  type: WithdrawalMethodType;
  name: string;
  description: string;
  paymentRail: WithdrawalPaymentRail;
  icon?: string;
  processingTime: string;
  supportedCurrencies: WithdrawalCurrency[];
  supportedCountries: string[];
  fees: {
    percentage: number;
    fixedAmount?: number;
    minimumFee?: number;
    maximumFee?: number;
  };
  limits: {
    min: string;
    max: string;
    dailyLimit: string;
    monthlyLimit: string;
  };
  requirements: {
    kycLevel: 'basic' | 'intermediate' | 'advanced';
    documentsRequired: string[];
    verificationRequired: boolean;
  };
}

// Withdrawal estimation
export interface WithdrawalEstimation {
  grossAmount: number;
  fees: WithdrawalFees;
  netAmount: number;
  exchangeRate?: {
    rate: number;
    fromCurrency: WithdrawalCurrency;
    toCurrency: WithdrawalCurrency;
  };
  estimatedArrival: string;
  processingTime: string;
  requiredConfirmations?: number;
}

// Withdrawal validation result
export interface WithdrawalValidationResult {
  valid: boolean;
  errors: string[];
  warnings?: string[];
  canProceed: boolean;
  requiresManualReview?: boolean;
  estimatedCompletion?: string;
}

// Withdrawal status tracking
export interface WithdrawalStatusUpdate {
  withdrawalId: string;
  status: WithdrawalStatus;
  message?: string;
  transactionHash?: string;
  bankReference?: string;
  estimatedCompletion?: string;
  updatedAt: string;
}

// ===========================================
// ERROR TYPES
// ===========================================

export interface WithdrawalError {
  code: string;
  message: string;
  field?: string;
  details?: Record<string, any>;
}

export interface WithdrawalErrorResponse {
  success: false;
  error: WithdrawalError;
  withdrawalId?: string;
}

// Common withdrawal error codes
export enum WithdrawalErrorCode {
  INSUFFICIENT_FUNDS = 'insufficient_funds',
  INVALID_DESTINATION = 'invalid_destination',
  LIMIT_EXCEEDED = 'limit_exceeded',
  UNSUPPORTED_CURRENCY = 'unsupported_currency',
  UNSUPPORTED_METHOD = 'unsupported_method',
  INVALID_AMOUNT = 'invalid_amount',
  ACCOUNT_NOT_VERIFIED = 'account_not_verified',
  KYC_REQUIRED = 'kyc_required',
  COMPLIANCE_HOLD = 'compliance_hold',
  SERVICE_UNAVAILABLE = 'service_unavailable',
  RATE_LIMITED = 'rate_limited',
  INVALID_BANK_DETAILS = 'invalid_bank_details',
  INVALID_ADDRESS = 'invalid_address',
  NETWORK_ERROR = 'network_error',
  PROCESSING_ERROR = 'processing_error',
}