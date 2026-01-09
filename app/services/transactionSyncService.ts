/**
 * Transaction Synchronization Service
 * Smart sync between Bridge.xyz API and Supabase database for transactions
 * Based on patterns from walletService.ts with intelligent diff comparison
 */

import { createId } from '@paralleldrive/cuid2';
import { BridgeTransfer } from '../types/TransferTypes';
import {
  TransactionSyncResult,
  TransactionSyncStatus,
  DatabaseTransaction,
  TransactionCreateData,
  TransactionUpdateData,
  TransactionQueryOptions,
  TransactionServiceResponse,
} from '../types/TransactionSyncTypes';
import {
  BridgeTransfersResponse,
  BridgeErrorResponse,
} from '../types/BridgeTransferTypes';
import { cryptoTransferService } from './cryptoTransferService';
import { supabaseAdmin } from './supabaseAdmin';

// ==================== RETRY UTILITY ====================

/**
 * Retry a function with exponential backoff
 * @param fn - Function to retry
 * @param maxRetries - Maximum number of retry attempts (default: 3)
 * @param initialDelay - Initial delay in ms (default: 1000)
 * @returns Promise with function result
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> {
  let lastError: Error | unknown;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt < maxRetries) {
        const delay = initialDelay * Math.pow(2, attempt); // Exponential backoff
        console.warn(
          `⚠️ [RETRY] Attempt ${attempt + 1}/${maxRetries + 1} failed. Retrying in ${delay}ms...`,
          error instanceof Error ? error.message : error
        );
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  console.error(`❌ [RETRY] All ${maxRetries + 1} attempts failed`);
  throw lastError;
}

// ==================== RE-EXPORT TYPES ====================

// Export types for convenience
export type {
  TransactionSyncResult,
  TransactionSyncStatus,
  DatabaseTransaction,
  TransactionCreateData,
  TransactionUpdateData,
  TransactionQueryOptions,
  TransactionServiceResponse,
} from '../types/TransactionSyncTypes';

// ==================== UTILITY FUNCTIONS ====================

/**
 * Format Bridge transfer data for database storage
 */
const formatBridgeTransferForDatabase = async (
  bridgeTransfer: BridgeTransfer,
  customerId: string
): Promise<TransactionCreateData> => {
  // ENHANCED FIX: Validate and convert any wallet IDs to internal Supabase wallet IDs
  const sourceBridgeWalletId = bridgeTransfer.source?.bridge_wallet_id;
  const destBridgeWalletId = bridgeTransfer.destination?.bridge_wallet_id;
  
  // Use enhanced validation function that handles both Bridge and internal IDs
  const sourceWalletId = sourceBridgeWalletId ? await validateAndConvertWalletId(sourceBridgeWalletId) : null;
  const destWalletId = destBridgeWalletId ? await validateAndConvertWalletId(destBridgeWalletId) : null;
  const primaryWalletId = sourceWalletId || destWalletId;
  
  console.log(`🔄 Enhanced wallet ID validation: Source(${sourceBridgeWalletId}) → ${sourceWalletId}, Dest(${destBridgeWalletId}) → ${destWalletId}, Primary: ${primaryWalletId}`);
  
  // Additional validation: ensure we don't insert invalid wallet IDs
  const validatedWalletId = primaryWalletId ? await validateAndConvertWalletId(primaryWalletId) : null;
  const validatedRecipientId = destWalletId ? await validateAndConvertWalletId(destWalletId) : null;
  const validatedSenderId = sourceWalletId ? await validateAndConvertWalletId(sourceWalletId) : null;
  
  return {
    bridgeTransactionId: bridgeTransfer.id,
    walletId: validatedWalletId || undefined, // ENHANCED: Double-validated internal ID
    amount: bridgeTransfer.amount,
    developerFee: bridgeTransfer.developer_fee?.amount,
    customerId,
    sourcePaymentRail: bridgeTransfer.source?.payment_rail,
    sourceCurrency: bridgeTransfer.source?.currency || bridgeTransfer.currency,
    destinationPaymentRail: bridgeTransfer.destination?.payment_rail,
    destinationCurrency: bridgeTransfer.destination?.currency || bridgeTransfer.currency,
    bridgeCreatedAt: new Date(bridgeTransfer.created_at),
    bridgeUpdatedAt: new Date(bridgeTransfer.updated_at),
    bridgeRawData: bridgeTransfer,
    recipientWalletId: validatedRecipientId || undefined, // ENHANCED: Double-validated
    senderWalletId: validatedSenderId || undefined, // ENHANCED: Double-validated
    status: bridgeTransfer.status,
    type: bridgeTransfer.type,
    description: bridgeTransfer.description,
    blockchainTxId: bridgeTransfer.blockchain_tx_id,
    confirmationCount: bridgeTransfer.confirmation_count || 0,
    requiredConfirmations: bridgeTransfer.required_confirmations || 1,
    completedAt: bridgeTransfer.completed_at ? new Date(bridgeTransfer.completed_at) : undefined,
    failedAt: bridgeTransfer.failed_at ? new Date(bridgeTransfer.failed_at) : undefined,
    errorCode: bridgeTransfer.error_code,
    errorMessage: bridgeTransfer.error_message,
  };
};

/**
 * Map update data for database with proper column names
 */
const mapUpdateDataForDatabase = (updates: TransactionUpdateData) => {
  const mappedData: any = {
    updatedAt: new Date(),
  };

  // Map camelCase properties to snake_case database columns
  if (updates.amount !== undefined) mappedData.amount = updates.amount;
  if (updates.developerFee !== undefined) mappedData.developer_fee = updates.developerFee;
  if (updates.sourcePaymentRail !== undefined) mappedData.source_payment_rail = updates.sourcePaymentRail;
  if (updates.sourceCurrency !== undefined) mappedData.source_currency = updates.sourceCurrency;
  if (updates.destinationPaymentRail !== undefined) mappedData.destination_payment_rail = updates.destinationPaymentRail;
  if (updates.destinationCurrency !== undefined) mappedData.destination_currency = updates.destinationCurrency;
  if (updates.bridgeUpdatedAt !== undefined) mappedData.bridge_updated_at = updates.bridgeUpdatedAt;
  if (updates.bridgeRawData !== undefined) mappedData.bridge_raw_data = updates.bridgeRawData;
  if (updates.status !== undefined) mappedData.status = updates.status;
  if (updates.description !== undefined) mappedData.description = updates.description;
  if (updates.blockchainTxId !== undefined) mappedData.blockchain_tx_id = updates.blockchainTxId;
  if (updates.confirmationCount !== undefined) mappedData.confirmation_count = updates.confirmationCount;
  if (updates.requiredConfirmations !== undefined) mappedData.required_confirmations = updates.requiredConfirmations;
  if (updates.completedAt !== undefined) mappedData.completed_at = updates.completedAt;
  if (updates.failedAt !== undefined) mappedData.failed_at = updates.failedAt;
  if (updates.errorCode !== undefined) mappedData.error_code = updates.errorCode;
  if (updates.errorMessage !== undefined) mappedData.error_message = updates.errorMessage;

  return mappedData;
};

// ==================== DATABASE OPERATIONS ====================

/**
 * Save transaction to Supabase database with enhanced wallet ID validation
 */
const saveTransactionToDatabase = async (
  transactionData: TransactionCreateData
): Promise<TransactionServiceResponse<DatabaseTransaction>> => {
  try {
    console.log('💾 Saving transaction to database:', {
      bridgeTransactionId: transactionData.bridgeTransactionId,
      amount: transactionData.amount,
      customerId: transactionData.customerId,
      walletId: transactionData.walletId,
    });

    // ENHANCED: Final wallet ID validation before database insertion
    const finalValidatedWalletId = transactionData.walletId ? 
      await validateAndConvertWalletId(transactionData.walletId) : null;
    const finalValidatedRecipientId = transactionData.recipientWalletId ? 
      await validateAndConvertWalletId(transactionData.recipientWalletId) : null;
    const finalValidatedSenderId = transactionData.senderWalletId ? 
      await validateAndConvertWalletId(transactionData.senderWalletId) : null;

    // Log validation results for debugging
    if (transactionData.walletId && !finalValidatedWalletId) {
      console.warn(`⚠️ Wallet ID ${transactionData.walletId} could not be validated, setting to null`);
    }

    const transactionId = createId();
    const now = new Date();

    const dbTransaction = {
      id: transactionId,
      createdAt: now,
      updatedAt: now,
      bridge_transaction_id: transactionData.bridgeTransactionId,
      wallet_id: finalValidatedWalletId, // ENHANCED: Triple-validated wallet ID
      amount: transactionData.amount,
      developer_fee: transactionData.developerFee,
      customer_id: transactionData.customerId,
      source_payment_rail: transactionData.sourcePaymentRail,
      source_currency: transactionData.sourceCurrency,
      destination_payment_rail: transactionData.destinationPaymentRail,
      destination_currency: transactionData.destinationCurrency,
      bridge_created_at: transactionData.bridgeCreatedAt,
      bridge_updated_at: transactionData.bridgeUpdatedAt,
      bridge_raw_data: transactionData.bridgeRawData,
      recipient_wallet_id: finalValidatedRecipientId, // ENHANCED: Triple-validated
      sender_wallet_id: finalValidatedSenderId, // ENHANCED: Triple-validated
      status: transactionData.status,
      type: transactionData.type,
      description: transactionData.description,
      blockchain_tx_id: transactionData.blockchainTxId,
      confirmation_count: transactionData.confirmationCount,
      required_confirmations: transactionData.requiredConfirmations,
      completed_at: transactionData.completedAt,
      failed_at: transactionData.failedAt,
      error_code: transactionData.errorCode,
      error_message: transactionData.errorMessage,
    };

    const { data, error } = await supabaseAdmin
      .from('transactions')
      .insert(dbTransaction)
      .select()
      .single();

    if (error) {
      console.error('❌ Database transaction save error:', error);
      return {
        success: false,
        error: `Database error: ${error.message}`,
      };
    }

    console.log('✅ Transaction saved to database successfully:', data.id);
    return {
      success: true,
      data: data as DatabaseTransaction,
    };
  } catch (error) {
    console.error('💥 Error saving transaction to database:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
};

/**
 * Update transaction in database
 */
const updateTransactionInDatabase = async (
  transactionId: string,
  updates: TransactionUpdateData
): Promise<TransactionServiceResponse<DatabaseTransaction>> => {
  try {
    console.log('💾 Updating transaction in database:', { transactionId, updates });

    const updateData = mapUpdateDataForDatabase(updates);

    const { data, error } = await supabaseAdmin
      .from('transactions')
      .update(updateData)
      .eq('id', transactionId)
      .select()
      .single();

    if (error) {
      console.error('❌ Database transaction update error:', error);
      return {
        success: false,
        error: `Database error: ${error.message}`,
      };
    }

    console.log('✅ Transaction updated in database successfully');
    return {
      success: true,
      data: data as DatabaseTransaction,
    };
  } catch (error) {
    console.error('💥 Error updating transaction in database:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
};

/**
 * Get existing transactions from database for a customer
 */
const getTransactionsFromDatabase = async (
  customerId: string,
  limit?: number
): Promise<TransactionServiceResponse<DatabaseTransaction[]>> => {
  try {
    console.log('💾 Getting transactions from database for customer:', customerId);

    let query = supabaseAdmin
      .from('transactions')
      .select('*')
      .eq('customer_id', customerId)
      .order('bridge_created_at', { ascending: false });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ Database transaction fetch error:', error);
      return {
        success: false,
        error: `Database error: ${error.message}`,
      };
    }

    console.log(`✅ Retrieved ${data?.length || 0} transactions from database`);
    return {
      success: true,
      data: (data || []) as DatabaseTransaction[],
    };
  } catch (error) {
    console.error('💥 Error getting transactions from database:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
};

/**
 * Get or create transaction sync status
 */
const getOrCreateSyncStatus = async (
  walletId: string
): Promise<TransactionServiceResponse<TransactionSyncStatus>> => {
  try {
    // Try to get existing sync status
    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('transaction_syncs')
      .select('*')
      .eq('wallet_id', walletId)
      .single();

    if (existing && !fetchError) {
      return {
        success: true,
        data: existing as TransactionSyncStatus,
      };
    }

    // Create new sync status if it doesn't exist
    const syncId = createId();
    const now = new Date();

    const newSyncStatus = {
      id: syncId,
      wallet_id: walletId,
      last_sync_at: now.toISOString(),
      last_sync_transaction_count: 0,
      new_transactions_found: 0,
      sync_status: 'idle',
      createdAt: now,
      updatedAt: now,
    };

    const { data, error } = await supabaseAdmin
      .from('transaction_syncs')
      .insert(newSyncStatus)
      .select()
      .single();

    if (error) {
      console.error('❌ Error creating sync status:', error);
      return {
        success: false,
        error: `Database error: ${error.message}`,
      };
    }

    return {
      success: true,
      data: data as TransactionSyncStatus,
    };
  } catch (error) {
    console.error('💥 Error getting/creating sync status:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
};

/**
 * Update transaction sync status
 */
const updateSyncStatus = async (
  walletId: string,
  updates: Partial<TransactionSyncStatus>
): Promise<TransactionServiceResponse<void>> => {
  try {
    const { error } = await supabaseAdmin
      .from('transaction_syncs')
      .update({
        ...updates,
        updatedAt: new Date(),
      })
      .eq('wallet_id', walletId);

    if (error) {
      console.error('❌ Error updating sync status:', error);
      return {
        success: false,
        error: `Database error: ${error.message}`,
      };
    }

    return { success: true };
  } catch (error) {
    console.error('💥 Error updating sync status:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
};

/**
 * ENHANCED: Validate and convert wallet ID to internal Supabase wallet ID
 * Handles both Bridge wallet IDs and already-internal IDs
 * Prevents foreign key constraint violations
 */
const validateAndConvertWalletId = async (walletId: string | null | undefined): Promise<string | null> => {
  if (!walletId) {
    return null;
  }

  try {
    console.log(`🔍 Validating wallet ID: ${walletId}`);
    
    // First, check if it's already a valid internal ID
    const { data: existingWallet, error: internalError } = await supabaseAdmin
      .from('wallets')
      .select('id')
      .eq('id', walletId)
      .single();
    
    if (existingWallet && !internalError) {
      console.log(`✅ Wallet ID ${walletId} is already a valid internal ID`);
      return walletId;
    }
    
    // If not found as internal ID, try as Bridge wallet ID
    console.log(`🔄 Not an internal ID, attempting Bridge wallet ID conversion: ${walletId}`);
    const { data: bridgeWallet, error: bridgeError } = await supabaseAdmin
      .from('wallets')
      .select('id')
      .eq('bridge_wallet_id', walletId)
      .single();
    
    if (bridgeWallet && !bridgeError) {
      console.log(`✅ Converted Bridge wallet ${walletId} → Internal wallet ${bridgeWallet.id}`);
      return bridgeWallet.id;
    }
    
    console.warn(`⚠️ Wallet ID ${walletId} not found as internal ID or Bridge ID - setting to null for external account transaction`);
    return null;
    
  } catch (error) {
    console.error(`❌ Error validating wallet ID ${walletId}:`, error);
    return null;
  }
};

/**
 * LEGACY: Convert Bridge wallet ID to internal Supabase wallet ID
 * @deprecated Use validateAndConvertWalletId instead
 */
const getBridgeWalletInternalId = async (bridgeWalletId: string): Promise<string | null> => {
  return validateAndConvertWalletId(bridgeWalletId);
};

// ==================== BACKEND API SYNC SERVICE ====================

/**
 * Sync transactions via backend API endpoint WITH RETRY LOGIC
 * This calls the centralized backend endpoint which fetches from:
 * - Bridge customer transfers
 * - Wallet history
 * - Liquidation drains
 * 
 * Features:
 * - Automatic retry with exponential backoff (up to 3 attempts)
 * - Network error handling
 * - Authentication token management
 */
const syncTransactionsViaBackend = async (
  bridgeCustomerId: string
): Promise<TransactionSyncResult> => {
  const startTime = new Date().toISOString();

  try {
    console.log('>>> syncViaBackend called with customer:', bridgeCustomerId);

    // Get the backend API URL from environment
    const backendApiUrl = process.env.EXPO_PUBLIC_BACKEND_API_URL;
    console.log('>>> Backend API URL:', backendApiUrl);

    if (!backendApiUrl) {
      console.error('>>> Backend API URL not configured');
      return {
        success: false,
        syncedCount: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errors: ['Backend API URL not configured in environment'],
        lastSyncAt: startTime,
        newTransactionsFound: 0,
      };
    }

    // Get authentication token from Supabase session
    const { supabase } = await import('./supabaseClient');
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;

    if (!accessToken) {
      console.error('❌ No authentication token available');
      return {
        success: false,
        syncedCount: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errors: ['User not authenticated'],
        lastSyncAt: startTime,
        newTransactionsFound: 0,
      };
    }

    const endpoint = `${backendApiUrl}/api/v1/transactions/sync`;
    
    // RETRY LOGIC: Wrap the fetch call with automatic retry
    const result = await retryWithBackoff(async () => {
      console.log(`📡 Calling backend endpoint: ${endpoint}`);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          bridge_customer_id: bridgeCustomerId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ 
          error: { message: 'Unknown error' } 
        })) as BridgeErrorResponse | { error?: { message?: string } };
        
        const errorMessage = (errorData as any).error?.message || `HTTP ${response.status}`;
        
        // Throw error to trigger retry
        throw new Error(`Backend sync failed: ${errorMessage}`);
      }

      return await response.json();
    }, 3, 2000); // 3 retries, starting with 2 second delay

    console.log('✅ Backend sync completed:', result);

    // Map backend response to TransactionSyncResult format
    const stats = result.data?.stats || {};
    const totalSynced = stats.totalSynced || 0;
    const errors = stats.errors || [];

    return {
      success: errors.length === 0,
      syncedCount: totalSynced,
      createdCount: stats.transfersProcessed || 0,
      updatedCount: stats.walletHistoryProcessed || 0,
      skippedCount: stats.liquidationDrainsProcessed || 0,
      errors: errors,
      lastSyncAt: startTime,
      newTransactionsFound: totalSynced,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('💥 Error in backend sync after all retries:', error);

    return {
      success: false,
      syncedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      errors: [errorMessage],
      lastSyncAt: startTime,
      newTransactionsFound: 0,
    };
  }
};

// ==================== MAIN TRANSACTION SYNC SERVICE ====================

export const transactionSyncService = {
  /**
   * Sync transactions via centralized backend API (RECOMMENDED)
   * This is the new method that calls the backend endpoint
   */
  syncViaBackend: syncTransactionsViaBackend,

  /**
   * Sync transactions from Bridge to database with smart diff logic (LEGACY)
   * @deprecated Use syncViaBackend() instead for centralized backend sync
   */
  syncTransactions: async (
    customerId: string,
    walletId?: string
  ): Promise<TransactionSyncResult> => {
    const startTime = new Date().toISOString();
    let syncedCount = 0;
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];

    try {
      console.log('🔄 Syncing transactions from Bridge to database:', { customerId, walletId });

      // Update sync status to indicate syncing in progress
      if (walletId) {
        await updateSyncStatus(walletId, {
          syncStatus: 'syncing',
          errorMessage: undefined,
        });
      }

      // Get transfers from Bridge API
      const bridgeResult = await cryptoTransferService.getTransfers({
        customerId,
        limit: 100, // Reasonable limit for initial sync
        sortBy: 'created_at',
        sortOrder: 'desc',
      });

      if (!bridgeResult.success || !bridgeResult.data) {
        const error = bridgeResult.error || 'Failed to get transfers from Bridge';
        errors.push(error);
        
        if (walletId) {
          await updateSyncStatus(walletId, {
            syncStatus: 'error',
            errorMessage: error,
          });
        }

        return {
          success: false,
          syncedCount: 0,
          createdCount: 0,
          updatedCount: 0,
          skippedCount: 0,
          errors,
          lastSyncAt: startTime,
          newTransactionsFound: 0,
        };
      }

      const bridgeTransfers = bridgeResult.data || [];
      console.log(`📊 Retrieved ${bridgeTransfers.length} transfers from Bridge`);

      // Get existing transactions from database
      const dbResult = await getTransactionsFromDatabase(customerId);
      const existingTransactions = dbResult.success ? dbResult.data || [] : [];
      
      // Create a map for quick lookup by bridge_transaction_id
      const existingTransactionMap = new Map<string, DatabaseTransaction>();
      for (const tx of existingTransactions) {
        existingTransactionMap.set(tx.bridge_transaction_id, tx);
      }

      console.log(`📊 Found ${existingTransactions.length} existing transactions in database`);

      // Process each Bridge transfer (ensure it's an array)
      if (Array.isArray(bridgeTransfers)) {
        for (const bridgeTransfer of bridgeTransfers) {
        try {
          const existingTransaction = existingTransactionMap.get(bridgeTransfer.id);
          
          if (existingTransaction) {
            // Check if transaction needs update using smart diff logic
            const needsUpdate = 
              existingTransaction.amount !== bridgeTransfer.amount ||
              existingTransaction.status !== bridgeTransfer.status ||
              existingTransaction.bridge_updated_at?.toISOString() !== bridgeTransfer.updated_at ||
              existingTransaction.blockchain_tx_id !== bridgeTransfer.blockchain_tx_id ||
              existingTransaction.confirmation_count !== (bridgeTransfer.confirmation_count || 0) ||
              existingTransaction.error_code !== bridgeTransfer.error_code ||
              existingTransaction.error_message !== bridgeTransfer.error_message ||
              (bridgeTransfer.completed_at && !existingTransaction.completed_at) ||
              (bridgeTransfer.failed_at && !existingTransaction.failed_at);

            if (needsUpdate) {
              console.log(`🔄 Updating transaction ${bridgeTransfer.id}`);
              
              const updateResult = await updateTransactionInDatabase(existingTransaction.id, {
                amount: bridgeTransfer.amount,
                status: bridgeTransfer.status,
                bridgeUpdatedAt: new Date(bridgeTransfer.updated_at),
                bridgeRawData: bridgeTransfer,
                blockchainTxId: bridgeTransfer.blockchain_tx_id,
                confirmationCount: bridgeTransfer.confirmation_count || 0,
                requiredConfirmations: bridgeTransfer.required_confirmations || 1,
                completedAt: bridgeTransfer.completed_at ? new Date(bridgeTransfer.completed_at) : undefined,
                failedAt: bridgeTransfer.failed_at ? new Date(bridgeTransfer.failed_at) : undefined,
                errorCode: bridgeTransfer.error_code,
                errorMessage: bridgeTransfer.error_message,
                description: bridgeTransfer.description,
              });
              
              if (updateResult.success) {
                updatedCount++;
                syncedCount++;
              } else {
                errors.push(`Failed to update transaction ${bridgeTransfer.id}: ${updateResult.error}`);
              }
            } else {
              // Transaction is up to date, skip
              skippedCount++;
              syncedCount++;
            }
          } else {
            // Create new transaction in database
            console.log(`➕ Creating new transaction ${bridgeTransfer.id}`);
            
            const transactionData = await formatBridgeTransferForDatabase(bridgeTransfer, customerId);
            const createResult = await saveTransactionToDatabase(transactionData);
            
            if (createResult.success) {
              createdCount++;
              syncedCount++;
            } else {
              errors.push(`Failed to create transaction ${bridgeTransfer.id}: ${createResult.error}`);
            }
          }
        } catch (error) {
          errors.push(`Error processing transaction ${bridgeTransfer.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
      } else {
        console.log('⚠️ Bridge transfers data is not an array, skipping processing');
      }

      // Update sync status with results
      if (walletId) {
        await updateSyncStatus(walletId, {
          lastSyncAt: startTime,
          lastSyncTransactionCount: bridgeTransfers.length,
          newTransactionsFound: createdCount,
          syncStatus: errors.length === 0 ? 'completed' : 'error',
          errorMessage: errors.length > 0 ? errors.join('; ') : undefined,
        });
      }

      console.log(`✅ Transaction sync completed: ${syncedCount} synced (${createdCount} created, ${updatedCount} updated, ${skippedCount} skipped)`);

      return {
        success: errors.length === 0,
        syncedCount,
        createdCount,
        updatedCount,
        skippedCount,
        errors,
        lastSyncAt: startTime,
        newTransactionsFound: createdCount,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('💥 Error in syncTransactions:', error);
      
      if (walletId) {
        await updateSyncStatus(walletId, {
          syncStatus: 'error',
          errorMessage,
        });
      }

      return {
        success: false,
        syncedCount,
        createdCount,
        updatedCount,
        skippedCount,
        errors: [errorMessage],
        lastSyncAt: startTime,
        newTransactionsFound: createdCount,
      };
    }
  },

  /**
   * Get recent transactions from database (for home screen)
   */
  getRecentTransactions: async (
    customerId: string,
    limit: number = 5
  ): Promise<TransactionServiceResponse<DatabaseTransaction[]>> => {
    return getTransactionsFromDatabase(customerId, limit);
  },

  /**
   * Get all transactions with pagination
   */
  getAllTransactions: async (
    customerId: string,
    options: TransactionQueryOptions = {}
  ): Promise<TransactionServiceResponse<DatabaseTransaction[]>> => {
    try {
      console.log('💾 Getting all transactions with options:', options);

      let query = supabaseAdmin
        .from('transactions')
        .select('*', { count: 'exact' })
        .eq('customer_id', customerId);

      // Apply filters
      if (options.status) {
        query = query.eq('status', options.status);
      }

      if (options.dateFrom) {
        query = query.gte('bridge_created_at', options.dateFrom);
      }

      if (options.dateTo) {
        query = query.lte('bridge_created_at', options.dateTo);
      }

      if (options.search) {
        // Search in description, amount, or transaction ID
        query = query.or(`description.ilike.%${options.search}%,amount.ilike.%${options.search}%,bridge_transaction_id.ilike.%${options.search}%`);
      }

      // Apply type filter (incoming/outgoing)
      if (options.type && options.type !== 'all') {
        if (options.type === 'incoming') {
          query = query.eq('recipient_wallet_id', customerId);
        } else if (options.type === 'outgoing') {
          query = query.eq('sender_wallet_id', customerId);
        }
      }

      // Apply pagination
      if (options.offset) {
        query = query.range(options.offset, (options.offset + (options.limit || 20)) - 1);
      } else if (options.limit) {
        query = query.limit(options.limit);
      }

      // Order by creation date (newest first)
      query = query.order('bridge_created_at', { ascending: false });

      const { data, error, count } = await query;

      if (error) {
        console.error('❌ Database transaction fetch error:', error);
        return {
          success: false,
          error: `Database error: ${error.message}`,
        };
      }

      console.log(`✅ Retrieved ${data?.length || 0} transactions (total: ${count || 0})`);
      return {
        success: true,
        data: (data || []) as DatabaseTransaction[],
        totalCount: count || 0,
      };
    } catch (error) {
      console.error('💥 Error getting all transactions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get sync status for a wallet
   */
  getSyncStatus: async (
    walletId: string
  ): Promise<TransactionServiceResponse<TransactionSyncStatus>> => {
    return getOrCreateSyncStatus(walletId);
  },

  /**
   * Force a manual sync
   */
  forceSyncTransactions: async (
    customerId: string,
    walletId?: string
  ): Promise<TransactionSyncResult> => {
    console.log('🔄 Force syncing transactions...');
    return transactionSyncService.syncTransactions(customerId, walletId);
  },
};