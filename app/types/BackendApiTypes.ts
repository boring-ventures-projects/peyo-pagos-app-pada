/**
 * Backend API Type Definitions
 *
 * These types align with the backend API responses from dashboard-peyo-pagos
 * Base URL: /api/v1/
 */

// ============================================================================
// Common Response Wrapper
// ============================================================================

export interface BackendApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
  };
}

// ============================================================================
// Pagination Types
// ============================================================================

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

// ============================================================================
// Transfer Types
// ============================================================================

export interface CreateTransferParams {
  source: {
    type: 'wallet' | 'external_account';
    id: string;
  };
  destination: {
    type: 'wallet' | 'external_account' | 'crypto_address';
    id?: string;
    address?: string;
    network?: string;
    memo?: string;
  };
  amount: string;
  currency: string;
  description?: string;
  client_reference_id?: string;
}

export interface CreateTransferResponse {
  transferId: string;
  bridgeTransferId: string;
  state: string;
  amount: string;
  currency: string;
  fees: {
    gas_fee: string;
    developer_fee: string;
  };
  estimatedCompletionTime?: string;
  createdAt: string;
}

export interface BackendTransfer {
  transferId: string;
  bridgeTransferId: string;
  amount: string;
  currency: string;
  state: string;
  type: string;
  direction: string;
  description?: string;
  toAddress?: string;
  fromAddress?: string;
  fees: {
    gas_fee: string;
    developer_fee: string;
  };
  exchangeRate?: string;
  initialAmount?: string;
  finalAmount?: string;
  depositTxHash?: string;
  destinationTxHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransferFilters {
  page?: number;
  limit?: number;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  currency?: string;
  sortBy?: 'createdAt' | 'amount' | 'state';
  sortOrder?: 'asc' | 'desc';
}

export interface GetTransfersResponse {
  transfers: BackendTransfer[];
  pagination: PaginationMeta;
}

// ============================================================================
// Unified Transaction Types
// ============================================================================

export interface TransactionFilters {
  page?: number;
  limit?: number;
  type?: 'wallet_transfer' | 'card_transaction' | 'virtual_account' | 'deposit' | 'withdrawal' | 'all';
  status?: 'awaiting_funds' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'all';
  dateFrom?: string;
  dateTo?: string;
  currency?: string;
  sortBy?: 'createdAt' | 'amount' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface UnifiedTransaction {
  id: string;
  source: 'wallet_transfer' | 'card_transaction' | 'virtual_account';
  type: string;
  amount: string;
  currency: string;
  status: string;
  direction?: string;
  description?: string;
  toAddress?: string;
  fromAddress?: string;
  fees?: {
    gas_fee: string;
    developer_fee: string;
  };
  cardId?: string;
  virtualAccountId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GetTransactionsResponse {
  transactions: UnifiedTransaction[];
  pagination: PaginationMeta;
}

// ============================================================================
// Error Types
// ============================================================================

export interface BackendApiError {
  message: string;
  code?: string;
  details?: any;
}

// ============================================================================
// Auth Headers
// ============================================================================

export interface AuthHeaders {
  'Authorization': string;
  'Content-Type': string;
}
