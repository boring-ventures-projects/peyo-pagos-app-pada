/**
 * Bridge.xyz Transfer API Type Definitions
 * 
 * This file contains TypeScript types for Bridge API responses.
 * Based on official Bridge API documentation:
 * - GET /customers/{customerID}/transfers
 * - GET /wallets/{bridgeWalletID}/history
 * - GET /liquidation_addresses/{addressID}/drains
 * 
 * @see .agent/System/bridge.xyz-docs/customers/get-all-transfers.md
 * @see .agent/System/bridge.xyz-docs/bridge_wallets/get-transaction-history-for-a-bridge-wallet.md
 */

// ==================== ENUMS ====================

export type TransferState =
  | 'awaiting_funds'
  | 'in_review'
  | 'funds_received'
  | 'payment_submitted'
  | 'payment_processed'
  | 'canceled'
  | 'undeliverable'
  | 'returned'
  | 'refunded'
  | 'kyc_required'
  | 'kyc_in_review'
  | 'developer_kyb_required'
  | 'error';

export type PaymentRail =
  | 'ach'
  | 'wire'
  | 'ach_push'
  | 'ach_same_day'
  | 'arbitrum'
  | 'avalanche_c_chain'
  | 'base'
  | 'bridge_wallet'
  | 'ethereum'
  | 'fiat_deposit_return'
  | 'optimism'
  | 'pix'
  | 'polygon'
  | 'sepa'
  | 'solana'
  | 'spei'
  | 'stellar'
  | 'swift'
  | 'tron';

export type Currency =
  | 'usdb'
  | 'usdc'
  | 'usdt'
  | 'dai'
  | 'usd'
  | 'eur'
  | 'eurc'
  | 'mxn'
  | 'pyusd';

export type PaymentScheme =
  | 'reversed_payment'
  | 'sepa_credit'
  | 'sepa_instant';

// ==================== TRANSFER SOURCE & DESTINATION ====================

export interface BridgeTransferSource {
  payment_rail: PaymentRail;
  currency: Currency;
  payment_scheme?: PaymentScheme;
  external_account_id?: string;
  bridge_wallet_id?: string;
  from_address?: string;
  
  // Read-only fields (returned by API)
  omad?: string;
  imad?: string;
  bank_beneficiary_name?: string;
  bank_beneficiary_address?: string;
  bank_routing_number?: string;
  bank_name?: string;
  originator_name?: string;
  originator_address?: string;
  wire_message?: string;
  sender_name?: string;
  sender_bank_routing_number?: string;
  description?: string;
  tracking_number?: string;
}

export interface BridgeTransferDestination {
  payment_rail: PaymentRail;
  currency: Currency;
  external_account_id?: string;
  bridge_wallet_id?: string;
  to_address?: string;
  
  // Optional write fields
  wire_message?: string;
  sepa_reference?: string;
  swift_reference?: string;
  spei_reference?: string;
  swift_charges?: 'our' | 'sha';
  ach_reference?: string;
  blockchain_memo?: string;
  
  // Read-only fields
  omad?: string;
  imad?: string;
  trace_number?: string;
  uetr?: string;
  deposit_id?: string;
  tracking_number?: string;
  sending_institution_name?: string;
}

// ==================== TRANSFER RECEIPT ====================

export interface BridgeTransferReceipt {
  initial_amount: string;
  developer_fee: string;
  exchange_fee: string;
  subtotal_amount: string;
  remaining_prefunded_balance?: string;
  gas_fee?: string;
  final_amount?: string;
  source_tx_hash?: string;
  destination_tx_hash?: string;
  exchange_rate?: string;
  url?: string;
}

// ==================== DEPOSIT INSTRUCTIONS ====================

export interface BridgeDepositInstructions {
  payment_rail: PaymentRail;
  amount: string;
  currency: Currency;
  from_address?: string;
  to_address?: string;
  deposit_message?: string;
  blockchain_memo?: string;
  bank_name?: string;
  bank_address?: string;
  bank_routing_number?: string;
  bank_account_number?: string;
  bank_beneficiary_name?: string;
  bank_beneficiary_address?: string;
  iban?: string;
  bic?: string;
  clabe?: string;
  account_holder_name?: string;
}

// ==================== RETURN DETAILS ====================

export interface BridgeTransferReturnDetails {
  reason?: string;
  refund_reference_id?: string;
}

// ==================== MAIN TRANSFER RESPONSE ====================

export interface BridgeTransferResponse {
  // Required fields
  id: string;
  amount: string;
  developer_fee: string;
  currency: Currency;
  on_behalf_of: string;
  source: BridgeTransferSource;
  destination: BridgeTransferDestination;
  state: TransferState;
  receipt: BridgeTransferReceipt;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
  
  // Optional fields
  client_reference_id?: string;
  developer_fee_percent?: string;
  source_deposit_instructions?: BridgeDepositInstructions;
  return_details?: BridgeTransferReturnDetails;
}

// ==================== WALLET HISTORY ====================

export interface BridgeWalletHistoryTransaction {
  amount: string;
  developer_fee: string;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
  customer_id: string;
  source: {
    payment_rail: PaymentRail;
    currency: Currency;
  };
  destination: {
    payment_rail: PaymentRail;
    currency: Currency;
  };
}

export interface BridgeWalletHistoryResponse {
  count: number;
  data: BridgeWalletHistoryTransaction[];
}

// ==================== LIQUIDATION DRAIN ====================

export interface BridgeLiquidationDrain {
  id: string;
  amount: string;
  currency: Currency;
  state: string;
  from_address?: string;
  destination?: {
    to_address?: string;
    payment_rail?: PaymentRail;
    currency?: Currency;
  };
  receipt?: {
    developer_fee?: string;
    initial_amount?: string;
    outgoing_amount?: string;
    exchange_rate?: string;
  };
  deposit_tx_hash?: string;
  destination_tx_hash?: string;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

export interface BridgeLiquidationDrainsResponse {
  count: number;
  data: BridgeLiquidationDrain[];
}

// ==================== PAGINATED TRANSFER RESPONSE ====================

export interface BridgeTransfersResponse {
  count: number;
  data: BridgeTransferResponse[];
}

// ==================== API REQUEST PARAMETERS ====================

export interface BridgeTransferQueryParams {
  limit?: number; // Default 10, max 100
  starting_after?: string; // Transfer ID to start after
  ending_before?: string; // Transfer ID to end before
  tx_hash?: string;
  updated_after_ms?: number; // Unix timestamp in milliseconds
  updated_before_ms?: number; // Unix timestamp in milliseconds
  template_id?: string;
  state?: TransferState;
}

export interface BridgeWalletHistoryQueryParams {
  limit?: number; // Default 10, max 100
  updated_after_ms?: number;
  updated_before_ms?: number;
}

export interface BridgeLiquidationDrainsQueryParams {
  limit?: number; // Default 10, max 100
}

// ==================== ERROR RESPONSE ====================

export interface BridgeErrorSource {
  location: 'path' | 'query' | 'body' | 'header';
  key: string;
}

export interface BridgeError {
  code: string;
  message: string;
  source?: BridgeErrorSource;
}

export interface BridgeErrorResponse {
  errors?: BridgeError[];
  code?: string;
  message?: string;
}

