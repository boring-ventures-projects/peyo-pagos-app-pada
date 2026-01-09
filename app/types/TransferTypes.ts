// Transfer Types for Bridge.xyz API Integration

import { BridgeServiceResponse } from './BridgeTypes';

// ===========================================
// BRIDGE.XYZ TRANSFER TYPES
// ===========================================

export type BridgeTransferStatus = 
  | 'pending' 
  | 'processing' 
  | 'completed' 
  | 'failed' 
  | 'cancelled';

export type BridgeTransferType = 
  | 'internal_customer' 
  | 'external_wallet' 
  | 'bridge_wallet' 
  | 'virtual_account';

export type BridgeTransferCurrency = 
  | 'usdc' 
  | 'usdt' 
  | 'dai' 
  | 'usdb' 
  | 'pyusd' 
  | 'eurc' 
  | 'btc' 
  | 'eth' 
  | 'sol';

export type BridgePaymentRail = 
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

// Bridge Transfer Source/Destination for API responses
export interface BridgeTransferEndpoint {
  type: 'customer_wallet' | 'external_address' | 'virtual_account';
  customer_id?: string;
  wallet_id?: string;
  address?: string;
  to_address?: string; // For external addresses in responses
  bridge_wallet_id?: string; // For wallet transfers in responses
  virtual_account_id?: string;
  payment_rail?: BridgePaymentRail;
  currency?: BridgeTransferCurrency; // Required for external transfers
  memo?: string; // For memo-based chains like Stellar
}

// Bridge Transfer Request Source/Destination (Updated to match Bridge API spec)
export interface BridgeTransferRequestEndpoint {
  // Legacy fields for backward compatibility
  type?: 'customer_wallet' | 'external_address' | 'virtual_account' | 'external_account' | 'card';
  customer_id?: string;
  wallet_id?: string;
  address?: string;
  
  // New Bridge API fields
  bridge_wallet_id?: string;
  from_address?: string; // For crypto source addresses
  to_address?: string; // For crypto destination addresses
  virtual_account_id?: string;
  
  // Common fields
  payment_rail?: BridgePaymentRail;
  currency?: BridgeTransferCurrency; // Required for external transfers
  memo?: string; // For memo-based chains like Stellar
  
  // Additional fields for withdrawals/external accounts
  account_number?: string;
  routing_number?: string;
  iban?: string;
  swift_code?: string;
  bank_name?: string;
  beneficiary_name?: string;
  beneficiary_address?: Record<string, string>;
}

// Bridge Transfer Request (for POST /transfers) - Updated to match Bridge API spec
export interface BridgeTransferRequest {
  // New Bridge API format
  on_behalf_of?: string; // Customer ID moved to top level (optional for backward compatibility)
  
  // Legacy format support
  source: BridgeTransferRequestEndpoint;
  destination: BridgeTransferRequestEndpoint;
  
  amount: string; // Amount as string to avoid floating point issues
  // Bridge request samples omit top-level currency; keep optional for compatibility
  currency?: BridgeTransferCurrency | 'usd' | 'eur' | 'mxn';
  description?: string;
  metadata?: Record<string, any>;
  developer_fee_percent?: string; // "0" to "100"
}

// Bridge Transfer Response (from Bridge API)
export interface BridgeTransfer {
  id: string;
  source: BridgeTransferEndpoint;
  destination: BridgeTransferEndpoint;
  amount: string;
  currency: BridgeTransferCurrency;
  status: BridgeTransferStatus;
  type: BridgeTransferType;
  fee?: {
    amount: string;
    currency: BridgeTransferCurrency;
  };
  exchange_rate?: {
    rate: string;
    from_currency: BridgeTransferCurrency;
    to_currency: BridgeTransferCurrency;
  };
  description?: string;
  developer_fee?: {
    amount: string;
    currency: BridgeTransferCurrency;
    percent: string;
  };
  estimated_completion_at?: string; // ISO 8601 timestamp
  created_at: string; // ISO 8601 timestamp
  updated_at: string; // ISO 8601 timestamp
  completed_at?: string; // ISO 8601 timestamp
  failed_at?: string; // ISO 8601 timestamp
  error_code?: string;
  error_message?: string;
  blockchain_tx_id?: string; // Transaction hash
  confirmation_count?: number;
  required_confirmations?: number;
  metadata?: Record<string, any>;
}

// Bridge Transfer Update Request (for PUT /transfers/{id})
export interface BridgeTransferUpdateRequest {
  description?: string;
  metadata?: Record<string, any>;
}

// Static Transfer Template (for predefined transfers)
export interface BridgeStaticTransferTemplate {
  id: string;
  name: string;
  description: string;
  source_template: Partial<BridgeTransferEndpoint>;
  destination_template: Partial<BridgeTransferEndpoint>;
  default_currency?: BridgeTransferCurrency;
  default_amount?: string;
  metadata?: Record<string, any>;
}

// ===========================================
// LOCAL TRANSFER TYPES
// ===========================================

// Local Transfer (for our database/store)
export interface Transfer {
  id: string;
  bridgeTransferId: string;
  profileId: string;
  fromCustomerId?: string;
  toCustomerId?: string;
  fromWalletId?: string;
  toWalletId?: string;
  fromAddress?: string;
  toAddress: string;
  amount: string;
  currency: BridgeTransferCurrency;
  status: BridgeTransferStatus;
  type: BridgeTransferType;
  paymentRail: BridgePaymentRail;
  fee?: string;
  exchangeRate?: string;
  description?: string;
  memo?: string;
  errorCode?: string;
  errorMessage?: string;
  blockchainTxId?: string;
  confirmationCount: number;
  requiredConfirmations: number;
  bridgeCreatedAt: string;
  bridgeUpdatedAt: string;
  completedAt?: string;
  failedAt?: string;
  bridgeRawData?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

// Transfer Fee Calculation
export interface TransferFees {
  networkFee: {
    amount: string;
    currency: BridgeTransferCurrency;
  };
  bridgeFee?: {
    amount: string;
    currency: BridgeTransferCurrency;
    percent: string;
  };
  developerFee?: {
    amount: string;
    currency: BridgeTransferCurrency;
    percent: string;
  };
  totalFee: {
    amount: string;
    currency: BridgeTransferCurrency;
  };
  estimatedTotal: {
    amount: string;
    currency: BridgeTransferCurrency;
  };
}

// Transfer Validation Result
export interface TransferValidationResult {
  valid: boolean;
  errors: string[];
  warnings?: string[];
  estimatedFees?: TransferFees;
}

// ===========================================
// TRANSFER QUERY OPTIONS
// ===========================================

export interface TransferQueryOptions {
  limit?: number;
  offset?: number;
  status?: BridgeTransferStatus;
  type?: BridgeTransferType;
  currency?: BridgeTransferCurrency;
  startDate?: string; // ISO 8601 date
  endDate?: string; // ISO 8601 date
  customerId?: string;
  sortBy?: 'created_at' | 'updated_at' | 'amount';
  sortOrder?: 'asc' | 'desc';
}

export interface TransferFeeQueryParams {
  sourceCurrency: BridgeTransferCurrency;
  destinationCurrency?: BridgeTransferCurrency;
  amount: number;
  paymentRail: BridgePaymentRail;
  transferType: BridgeTransferType;
}

// ===========================================
// TRANSFER SERVICE RESPONSE TYPES
// ===========================================

export interface BridgeCreateTransferResponse extends BridgeServiceResponse<BridgeTransfer> {}
export interface BridgeGetTransfersResponse extends BridgeServiceResponse<BridgeTransfer[]> {}
export interface BridgeGetTransferResponse extends BridgeServiceResponse<BridgeTransfer> {}
export interface BridgeUpdateTransferResponse extends BridgeServiceResponse<BridgeTransfer> {}
export interface BridgeDeleteTransferResponse extends BridgeServiceResponse<boolean> {}
export interface BridgeGetStaticTemplatesResponse extends BridgeServiceResponse<BridgeStaticTransferTemplate[]> {}

// Transfer fee calculation response
export interface BridgeGetTransferFeesResponse extends BridgeServiceResponse<TransferFees> {}

// Transfer validation response
export interface BridgeValidateTransferResponse extends BridgeServiceResponse<TransferValidationResult> {}

// ===========================================
// CRYPTO TRANSFER SPECIFIC TYPES
// ===========================================

// Internal Transfer Parameters (between Peyo Pagos users)
export interface InternalTransferParams {
  fromCustomerId: string;
  toCustomerId: string;
  fromWalletId: string;
  toWalletId: string;
  fromWalletChain?: string; // Source wallet blockchain (e.g., "solana", "ethereum")
  toWalletChain?: string; // Destination wallet blockchain (e.g., "solana", "ethereum")
  fromWalletAddress?: string; // Source wallet address (required for crypto-to-crypto transfers)
  toWalletAddress?: string; // Destination wallet address (required for crypto-to-crypto transfers)
  amount: number;
  currency: BridgeTransferCurrency;
  description?: string;
  memo?: string;
}

// External Transfer Parameters (to external wallet)
export interface ExternalTransferParams {
  fromCustomerId: string;
  fromWalletId: string;
  fromWalletChain?: string; // Source wallet blockchain (e.g., "solana", "ethereum")
  fromWalletAddress?: string; // Source wallet address (required for crypto-to-crypto transfers)
  toAddress: string;
  amount: number;
  currency: BridgeTransferCurrency;
  paymentRail: BridgePaymentRail; // Destination blockchain network
  description?: string;
  memo?: string; // For Stellar, etc.
}

// Transfer recipient information
export interface TransferRecipient {
  id: string;
  name: string;
  type: 'internal_user' | 'external_address' | 'saved_address';
  address?: string;
  customerId?: string;
  walletId?: string;
  paymentRail?: BridgePaymentRail;
  memo?: string;
  avatar?: string;
  isVerified: boolean;
  lastUsed?: string;
}

// Address validation result
export interface AddressValidationResult {
  valid: boolean;
  address: string;
  paymentRail: BridgePaymentRail;
  addressType?: 'wallet' | 'contract' | 'exchange';
  isActive?: boolean;
  warnings?: string[];
  errors?: string[];
}

// Transfer estimation
export interface TransferEstimation {
  fromAmount: number;
  toAmount: number;
  fees: TransferFees;
  exchangeRate?: {
    rate: number;
    fromCurrency: BridgeTransferCurrency;
    toCurrency: BridgeTransferCurrency;
  };
  estimatedTime: string; // e.g., "2-5 minutes"
  requiredConfirmations: number;
}

// ===========================================
// TRANSFER HISTORY & ANALYTICS
// ===========================================

export interface TransferHistory {
  transfers: Transfer[];
  totalCount: number;
  hasMore: boolean;
  summary: {
    totalSent: string;
    totalReceived: string;
    totalFees: string;
    transactionCount: number;
    averageAmount: string;
    mostUsedCurrency: BridgeTransferCurrency;
    mostUsedRail: BridgePaymentRail;
  };
}

// Transfer analytics for user dashboard
export interface TransferAnalytics {
  dailyVolume: {
    date: string;
    amount: string;
    currency: BridgeTransferCurrency;
    count: number;
  }[];
  monthlyVolume: {
    month: string;
    amount: string;
    currency: BridgeTransferCurrency;
    count: number;
  }[];
  topRecipients: {
    recipient: TransferRecipient;
    totalAmount: string;
    currency: BridgeTransferCurrency;
    count: number;
  }[];
  currencyBreakdown: {
    currency: BridgeTransferCurrency;
    amount: string;
    percentage: number;
    count: number;
  }[];
  railBreakdown: {
    rail: BridgePaymentRail;
    amount: string;
    percentage: number;
    count: number;
  }[];
}

// ===========================================
// ERROR TYPES
// ===========================================

export interface TransferError {
  code: string;
  message: string;
  field?: string;
  details?: Record<string, any>;
}

export interface TransferErrorResponse {
  success: false;
  error: TransferError;
  transferId?: string;
}

// ===========================================
// UTILITY TYPES
// ===========================================

// Supported currency information
export interface SupportedTransferCurrency {
  code: BridgeTransferCurrency;
  name: string;
  symbol: string;
  decimals: number;
  icon?: string;
  description: string;
  minTransferAmount: string;
  maxTransferAmount?: string;
  supportedRails: BridgePaymentRail[];
}

// Supported payment rail information
export interface SupportedPaymentRail {
  rail: BridgePaymentRail;
  name: string;
  description: string;
  icon?: string;
  confirmations: number;
  avgConfirmationTime: string;
  supportedCurrencies: BridgeTransferCurrency[];
  addressFormat?: {
    pattern: string;
    example: string;
    description: string;
  };
  memoSupported: boolean;
  memoRequired?: boolean;
}

// Transfer limits
export interface TransferLimits {
  daily: {
    amount: string;
    currency: BridgeTransferCurrency;
    remaining: string;
  };
  monthly: {
    amount: string;
    currency: BridgeTransferCurrency;
    remaining: string;
  };
  perTransaction: {
    min: string;
    max: string;
    currency: BridgeTransferCurrency;
  };
  kycLevel: 'basic' | 'intermediate' | 'advanced';
}