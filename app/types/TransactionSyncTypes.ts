/**
 * TypeScript definitions for Transaction Synchronization
 * Supporting types for transactionSyncService.ts
 */

// ===========================================
// TRANSACTION SYNC TYPES
// ===========================================

export interface TransactionSyncResult {
  success: boolean;
  syncedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: string[];
  lastSyncAt: string;
  newTransactionsFound: number;
}

export interface TransactionSyncStatus {
  id: string;
  walletId: string;
  lastSyncAt: string;
  lastSyncTransactionCount: number;
  newTransactionsFound: number;
  syncStatus: 'idle' | 'syncing' | 'completed' | 'error';
  errorMessage?: string;
  lastProcessedBridgeCreatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// Database transaction record (matches Supabase schema)
export interface DatabaseTransaction {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  bridge_transaction_id: string;
  wallet_id?: string;
  amount: string;
  developer_fee?: string;
  customer_id: string;
  source_payment_rail?: string;
  source_currency?: string;
  destination_payment_rail?: string;
  destination_currency?: string;
  bridge_created_at: Date;
  bridge_updated_at: Date;
  bridge_raw_data: any;
  recipient_wallet_id?: string;
  sender_wallet_id?: string;
  status?: string;
  type?: string;
  description?: string;
  blockchain_tx_id?: string;
  confirmation_count?: number;
  required_confirmations?: number;
  completed_at?: Date;
  failed_at?: Date;
  error_code?: string;
  error_message?: string;
}

// Data for creating new transactions in database
export interface TransactionCreateData {
  bridgeTransactionId: string;
  walletId?: string;
  amount: string;
  developerFee?: string;
  customerId: string;
  sourcePaymentRail?: string;
  sourceCurrency?: string;
  destinationPaymentRail?: string;
  destinationCurrency?: string;
  bridgeCreatedAt: Date;
  bridgeUpdatedAt: Date;
  bridgeRawData: any;
  recipientWalletId?: string;
  senderWalletId?: string;
  status?: string;
  type?: string;
  description?: string;
  blockchainTxId?: string;
  confirmationCount?: number;
  requiredConfirmations?: number;
  completedAt?: Date;
  failedAt?: Date;
  errorCode?: string;
  errorMessage?: string;
}

// Data for updating existing transactions
export interface TransactionUpdateData {
  amount?: string;
  developerFee?: string;
  sourcePaymentRail?: string;
  sourceCurrency?: string;
  destinationPaymentRail?: string;
  destinationCurrency?: string;
  bridgeUpdatedAt?: Date;
  bridgeRawData?: any;
  status?: string;
  description?: string;
  blockchainTxId?: string;
  confirmationCount?: number;
  requiredConfirmations?: number;
  completedAt?: Date;
  failedAt?: Date;
  errorCode?: string;
  errorMessage?: string;
}

// ===========================================
// TRANSACTION DISPLAY TYPES
// ===========================================

// Transaction formatted for UI display
export interface DisplayTransaction {
  id: string;
  bridgeTransactionId: string;
  amount: string;
  currency: string;
  status: string;
  type: string;
  description?: string;
  counterparty: string;
  flagIcon: string;
  timeAgo: string;
  formattedDate: string;
  formattedTime: string;
  positive: boolean;
  isCrossChain: boolean;
  blockchainTxId?: string;
  confirmationCount?: number;
  requiredConfirmations?: number;
  createdAt: string;
}

// Transaction filters for the UI
export interface TransactionFilters {
  search: string;
  status: string;
  type: 'all' | 'incoming' | 'outgoing';
  dateFrom?: Date;
  dateTo?: Date;
}

// Transaction query options for the service
export interface TransactionQueryOptions {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string;
  type?: 'all' | 'incoming' | 'outgoing';
  dateFrom?: string; // ISO date string
  dateTo?: string;   // ISO date string
}

// Service response types
export interface TransactionServiceResponse<T = any> {
  success: boolean;
  data?: T;
  totalCount?: number;
  error?: string;
}

// ===========================================
// TRANSACTION ANALYTICS TYPES
// ===========================================

export interface TransactionAnalytics {
  totalTransactions: number;
  totalVolume: string;
  totalSent: string;
  totalReceived: string;
  averageAmount: string;
  mostUsedCurrency: string;
  mostUsedRail: string;
  completionRate: number; // Percentage of completed transactions
  failureRate: number;    // Percentage of failed transactions
  
  // Time-based analytics
  dailyStats: {
    date: string;
    count: number;
    volume: string;
  }[];
  
  monthlyStats: {
    month: string;
    count: number;
    volume: string;
  }[];
  
  // Status breakdown
  statusBreakdown: {
    status: string;
    count: number;
    percentage: number;
  }[];
  
  // Type breakdown
  typeBreakdown: {
    type: string;
    count: number;
    percentage: number;
  }[];
}

// ===========================================
// TRANSACTION NOTIFICATIONS
// ===========================================

export interface TransactionNotification {
  id: string;
  transactionId: string;
  type: 'status_update' | 'confirmation' | 'completion' | 'failure';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  data?: {
    bridgeTransactionId?: string;
    status?: string;
    amount?: string;
    currency?: string;
    blockchainTxId?: string;
  };
}

// ===========================================
// EXPORT ALL TYPES
// ===========================================

export * from './TransferTypes'; // Re-export existing transfer types for convenience