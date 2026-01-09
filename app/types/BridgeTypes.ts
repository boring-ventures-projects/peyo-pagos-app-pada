// Bridge.xyz Types for API Integration
export type BridgeVerificationStatus = 
  | 'pending' 
  | 'in_review' 
  | 'active' 
  | 'rejected' 
  | 'suspended';

export type BridgeCapabilityStatus = 
  | 'enabled' 
  | 'disabled' 
  | 'pending' 
  | 'restricted';

export type BridgeCustomerType = 'individual' | 'business';

export type BridgeDocumentType = 
  | 'drivers_license' 
  | 'passport' 
  | 'national_id' 
  | 'voter_id';

export type BridgeEndorsementType = 'base' | 'sepa' | 'spei';

export type BridgeEndorsementStatus = 'incomplete' | 'approved' | 'revoked';

// Bridge Endorsement (from customer response)
export interface BridgeEndorsement {
  name: BridgeEndorsementType;
  status: BridgeEndorsementStatus;
  requirements?: {
    issues?: string[];
    missing?: string[];
    pending?: string[];
    complete?: string[];
  };
}

// Bridge Customer Request (for POST /customers)
export interface BridgeCustomerRequest {
  type: BridgeCustomerType;
  first_name: string;
  last_name: string;
  email: string;
  residential_address: {
    street_line_1: string;
    street_line_2?: string;
    city: string;
    subdivision?: string;
    postal_code?: string;
    country: string; // ISO 3166-1 alpha-2 country code
  };
  birth_date: string; // YYYY-MM-DD format
  signed_agreement_id: string;
  identifying_information: {
    type: BridgeDocumentType;
    issuing_country: string; // ISO 3166-1 alpha-2 country code
    number?: string;
    image_front: string; // Base64 encoded image
    image_back?: string; // Base64 encoded image (optional for some docs)
  }[];
}

// Bridge Customer Response (from GET /customers/{id})
export interface BridgeCustomer {
  id: string;
  type: BridgeCustomerType;
  first_name: string;
  last_name: string;
  email: string;
  status: BridgeVerificationStatus; // Campo real de Bridge
  residential_address: {
    street_line_1: string;
    street_line_2?: string;
    city: string;
    subdivision?: string;
    postal_code?: string;
    country: string;
  };
  birth_date: string;
  verification_status: BridgeVerificationStatus; // Mantener para compatibilidad
  requirements_due: string[];
  future_requirements_due?: string[]; // Campo adicional de Bridge
  payin_crypto: BridgeCapabilityStatus;
  payout_crypto: BridgeCapabilityStatus;
  signed_agreement_id: string;
  has_accepted_terms_of_service: boolean; // Campo real de Bridge
  created_at: string; // ISO 8601 timestamp
  updated_at: string; // ISO 8601 timestamp
  endorsements?: BridgeEndorsement[]; // Optional endorsements array
  rejection_reasons?: string[]; // Campo real de Bridge
  capabilities?: {
    payin_crypto: BridgeCapabilityStatus;
    payout_crypto: BridgeCapabilityStatus;
    payin_fiat: BridgeCapabilityStatus;
    payout_fiat: BridgeCapabilityStatus;
  }; // Campo real de Bridge
}

// Bridge Terms of Service Response
export interface BridgeTosResponse {
  id: string;
  url: string;
  expires_at: string; // ISO 8601 timestamp
}

// Bridge Wallet Request (for POST /customers/{id}/wallets)
export interface BridgeWalletRequest {
  currency: string; // e.g., "usdc", "btc", "eth"
  network?: string; // e.g., "ethereum", "polygon", "base"
}

// Bridge Wallet Response
export interface BridgeWallet {
  id: string;
  customer_id: string;
  currency: string;
  network: string;
  address: string;
  balance: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

// Bridge API Error Response
export interface BridgeApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

// Bridge API Response wrapper
export interface BridgeApiResponse<T> {
  data?: T;
  error?: BridgeApiError;
}

// Local Bridge Integration Status (for our stores)
export interface BridgeIntegrationStatus {
  bridgeCustomerId: string | null;
  bridgeVerificationStatus: BridgeVerificationStatus | null;
  signedAgreementId: string | null;
  hasAcceptedTermsOfService: boolean;
  requirementsDue: string[];
  payinCrypto: BridgeCapabilityStatus | null;
  payoutCrypto: BridgeCapabilityStatus | null;
  wallets: BridgeWallet[];
  lastSyncAt: string | null;
  integrationError: string | null;
  isLoading: boolean;
}

// Extended KYC Profile for Bridge integration (maps to Supabase profiles)
export interface KycProfileForBridge {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  birthDate: string; // YYYY-MM-DD
  phone: string;
  address: {
    streetLine1: string;
    streetLine2?: string;
    city: string;
    subdivision?: string;
    postalCode?: string;
    country: string; // ISO 3166-1 alpha-2
  };
  identifyingInfo: {
    type: BridgeDocumentType;
    issuingCountry: string; // ISO 3166-1 alpha-2
    number?: string;
    imageFront: string; // Base64 or URL
    imageBack?: string; // Base64 or URL
  };
  kycStatus: 'pending' | 'in_progress' | 'completed' | 'rejected';
}

// Service layer types
export interface BridgeServiceResponse<T> {
  data?: T;
  error?: string;
  errorCode?: string;
  success: boolean;
}

export interface BridgeCreateCustomerResponse extends BridgeServiceResponse<BridgeCustomer> {}
export interface BridgeGetCustomerResponse extends BridgeServiceResponse<BridgeCustomer> {}
export interface BridgeCreateWalletResponse extends BridgeServiceResponse<BridgeWallet> {}
export interface BridgeGetWalletsResponse extends BridgeServiceResponse<BridgeWallet[]> {}
export interface BridgeTosLinkResponse extends BridgeServiceResponse<BridgeTosResponse> {} 

// Bridge Transaction Types
export interface BridgeTransaction {
  id: string;
  type: 'deposit' | 'withdrawal' | 'transfer' | 'exchange';
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  amount: string;
  currency: string;
  description?: string;
  from?: {
    type: 'wallet' | 'external';
    address?: string;
    name?: string;
  };
  to?: {
    type: 'wallet' | 'external';
    address?: string;
    name?: string;
  };
  fee?: {
    amount: string;
    currency: string;
  };
  created_at: string; // ISO 8601 timestamp
  updated_at: string; // ISO 8601 timestamp
  confirmed_at?: string; // ISO 8601 timestamp
  blockchain_tx_id?: string; // Blockchain transaction hash
  metadata?: Record<string, any>;
}

// Bridge Wallet with Balance (extended)
export interface BridgeWalletWithBalance extends BridgeWallet {
  balance: string;
  available_balance?: string;
  pending_balance?: string;
  balances?: {
    currency: string;
    balance: string;
    available_balance?: string;
    pending_balance?: string;
  }[];
}

// Bridge API Response Types for new endpoints
export interface BridgeGetWalletDetailsResponse extends BridgeServiceResponse<BridgeWalletWithBalance> {}

export interface BridgeGetWalletTransactionsResponse extends BridgeServiceResponse<{
  data: BridgeTransaction[];
  count: number;
  has_more?: boolean;
}> {}

export interface BridgeGetCustomerTransactionsResponse extends BridgeServiceResponse<BridgeTransaction[]> {}

export interface BridgeGetWalletBalanceResponse extends BridgeServiceResponse<{
  balance: string;
  currency: string;
  available_balance?: string;
  pending_balance?: string;
}> {}

// Transaction Query Options
export interface BridgeTransactionQueryOptions {
  limit?: number;
  offset?: number;
  startDate?: string; // ISO 8601 date
  endDate?: string; // ISO 8601 date
  status?: BridgeTransaction['status'];
  type?: BridgeTransaction['type'];
  currency?: string;
}

// Liquidation Address Types
export interface BridgeLiquidationAddress {
  id: string;
  chain: 'arbitrum' | 'avalanche_c_chain' | 'base' | 'ethereum' | 'optimism' | 'polygon' | 'solana' | 'stellar' | 'tron';
  currency: 'usdb' | 'usdc' | 'usdt' | 'dai' | 'pyusd' | 'eurc';
  address: string; // The address users send crypto to
  destination_payment_rail: 'arbitrum' | 'avalanche_c_chain' | 'base' | 'ethereum' | 'optimism' | 'polygon' | 'solana' | 'stellar' | 'tron' | 'wire' | 'ach' | 'sepa';
  destination_currency: 'usdb' | 'usdc' | 'usdt' | 'dai' | 'pyusd' | 'eurc' | 'usd' | 'eur';
  destination_address?: string; // For crypto destinations (Bridge wallet address)
  external_account_id?: string; // For fiat destinations
  destination_wire_message?: string;
  destination_sepa_reference?: string;
  blockchain_memo?: string; // For memo-based chains like Stellar
  custom_developer_fee_percent?: string;
  created_at: string;
  updated_at: string;
  state?: 'active' | 'inactive';
}

// Liquidation Address Creation Parameters
export interface CreateLiquidationAddressParams {
  chain: 'arbitrum' | 'avalanche_c_chain' | 'base' | 'ethereum' | 'optimism' | 'polygon' | 'solana' | 'stellar' | 'tron';
  currency: 'usdb' | 'usdc' | 'usdt' | 'dai' | 'pyusd' | 'eurc';
  destination_payment_rail: 'arbitrum' | 'avalanche_c_chain' | 'base' | 'ethereum' | 'optimism' | 'polygon' | 'solana' | 'stellar' | 'tron';
  destination_currency: 'usdb' | 'usdc' | 'usdt' | 'dai' | 'pyusd' | 'eurc';
  destination_address: string; // Bridge wallet address
  custom_developer_fee_percent?: string;
}

// ===========================================
// VIRTUAL ACCOUNTS TYPES
// ===========================================

export type BridgeVirtualAccountStatus = 'active' | 'inactive' | 'suspended' | 'closed';
export type BridgeVirtualAccountType = 'iban' | 'account_number' | 'routing_number';
export type BridgeVirtualAccountPaymentRail = 'ach' | 'sepa' | 'wire' | 'spei';

// Source currencies supported by Bridge.xyz
export type BridgeVirtualAccountSourceCurrency = 'usd' | 'eur' | 'mxn';

// Destination stablecoins supported by Bridge.xyz
export type BridgeVirtualAccountDestinationCurrency = 'usdb' | 'usdc' | 'usdt' | 'dai' | 'pyusd' | 'eurc';

// Payment rails (blockchains) supported by Bridge.xyz
export type BridgeVirtualAccountDestinationRail = 
  | 'arbitrum' 
  | 'avalanche_c_chain' 
  | 'base' 
  | 'ethereum' 
  | 'optimism' 
  | 'polygon' 
  | 'solana' 
  | 'stellar' 
  | 'tron';

// Bridge Virtual Account Source Object
export interface BridgeVirtualAccountSource {
  currency: BridgeVirtualAccountSourceCurrency;
}

// Bridge Virtual Account Destination Object
export interface BridgeVirtualAccountDestination {
  currency: BridgeVirtualAccountDestinationCurrency;
  payment_rail: BridgeVirtualAccountDestinationRail;
  address?: string;
  blockchain_memo?: string;
  bridge_wallet_id?: string;
  prefunded_account_id?: string;
}

// Bridge Virtual Account (from Bridge API)
export interface BridgeVirtualAccount {
  id: string;
  customer_id: string;
  source: BridgeVirtualAccountSource;
  destination: BridgeVirtualAccountDestination;
  developer_fee_percent?: string;
  status: 'activated' | 'deactivated' | BridgeVirtualAccountStatus;
  created_at: string; // ISO 8601 timestamp
  updated_at: string; // ISO 8601 timestamp
  metadata?: Record<string, any>;
  source_deposit_instructions?: {
    currency: string;
    bank_name: string;
    bank_address: string;
    bank_routing_number: string;
    bank_account_number: string;
    bank_beneficiary_name: string;
    bank_beneficiary_address: string;
    payment_rail: string;
    payment_rails?: string[];
  };
}

// Bridge Virtual Account Request (for POST /customers/{id}/virtual_accounts)
export interface BridgeVirtualAccountRequest {
  source: BridgeVirtualAccountSource;
  destination: BridgeVirtualAccountDestination;
  developer_fee_percent?: string; // "0" to "100"
  description?: string;
  metadata?: Record<string, any>;
}

// Bridge Virtual Account Activity (transaction)
export interface BridgeVirtualAccountActivity {
  id: string;
  virtual_account_id: string;
  customer_id: string;
  type: 'credit' | 'debit' | 'fee' | 'adjustment' | 'reversal';
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  amount: string;
  currency: string;
  fee?: string;
  description?: string;
  reference?: string;
  memo?: string;
  source_account?: string;
  destination_account?: string;
  source_name?: string;
  destination_name?: string;
  created_at: string; // ISO 8601 timestamp
  updated_at: string; // ISO 8601 timestamp
  processed_at?: string; // ISO 8601 timestamp
  error_code?: string;
  error_message?: string;
  metadata?: Record<string, any>;
}

// Local Virtual Account (for our database/store)
export interface VirtualAccount {
  id: string;
  bridgeVirtualAccountId: string;
  profileId: string;
  customerId: string;
  accountType: BridgeVirtualAccountType;
  accountNumber: string;
  routingNumber?: string;
  bankName: string;
  bankCode?: string;
  country: string;
  currency: string;
  status: BridgeVirtualAccountStatus;
  isActive: boolean;
  currentBalance: string;
  availableBalance: string;
  pendingBalance: string;
  description?: string;
  tags: string[];
  metadata?: Record<string, any>;
  bridgeCreatedAt: string;
  bridgeUpdatedAt: string;
  lastActivityAt?: string;
  bridgeRawData?: Record<string, any>;
  liquidation_address_id?: string;
  createdAt: string;
  updatedAt: string;
}

// Local Virtual Account Activity (for our database/store)
export interface VirtualAccountActivity {
  id: string;
  bridgeActivityId: string;
  virtualAccountId: string;
  customerId: string;
  type: 'credit' | 'debit' | 'fee' | 'adjustment' | 'reversal';
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  amount: string;
  currency: string;
  fee?: string;
  description?: string;
  reference?: string;
  memo?: string;
  sourceAccount?: string;
  destinationAccount?: string;
  sourceName?: string;
  destinationName?: string;
  balanceBefore: string;
  balanceAfter: string;
  availableBalanceBefore: string;
  availableBalanceAfter: string;
  bridgeCreatedAt: string;
  bridgeUpdatedAt: string;
  processedAt?: string;
  errorCode?: string;
  errorMessage?: string;
  bridgeRawData?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

// Virtual Account Query Options
export interface VirtualAccountQueryOptions {
  limit?: number;
  offset?: number;
  status?: BridgeVirtualAccountStatus;
  currency?: string;
  country?: string;
  isActive?: boolean;
}

// Virtual Account Activity Query Options
export interface VirtualAccountActivityQueryOptions {
  limit?: number;
  offset?: number;
  startDate?: string; // ISO 8601 date
  endDate?: string; // ISO 8601 date
  type?: 'credit' | 'debit' | 'fee' | 'adjustment' | 'reversal';
  status?: 'pending' | 'completed' | 'failed' | 'cancelled';
  currency?: string;
}

// Service Response Types for Virtual Accounts
export interface BridgeCreateVirtualAccountResponse extends BridgeServiceResponse<BridgeVirtualAccount> {}
export interface BridgeGetVirtualAccountsResponse extends BridgeServiceResponse<BridgeVirtualAccount[]> {}
export interface BridgeGetVirtualAccountResponse extends BridgeServiceResponse<BridgeVirtualAccount> {}
export interface BridgeUpdateVirtualAccountResponse extends BridgeServiceResponse<BridgeVirtualAccount> {}
export interface BridgeGetVirtualAccountActivitiesResponse extends BridgeServiceResponse<BridgeVirtualAccountActivity[]> {}

// Local Service Response Types
export interface VirtualAccountServiceResponse<T> extends BridgeServiceResponse<T> {}
export interface VirtualAccountActivityServiceResponse<T> extends BridgeServiceResponse<T> {} 