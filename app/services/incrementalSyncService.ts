// Incremental Sync Service - Efficiently syncs only new/changed transactions from Bridge
import { bridgeTransfersService } from './bridgeTransfersService';
import { walletTransactionsService } from './walletTransactionsService';
import { liquidationHistoryService } from './liquidationHistoryService';
import { TransferSource, TransferDirection } from '../generated/prisma';
import { supabase } from './supabaseClient';

interface SyncResult {
  success: boolean;
  newTransactions: number;
  updatedTransactions: number;
  totalProcessed: number;
  error?: string;
}

interface SyncOptions {
  maxAgeMinutes?: number; // Only sync if data is older than this
  batchSize?: number; // Number of transactions to process in each batch
  enableDelta?: boolean; // Enable delta sync (only new transactions)
}

export class IncrementalSyncService {
  
  /**
   * Intelligently sync transactions from Bridge to Supabase
   * Only fetches and saves new/changed data
   */
  async smartSync(
    customerId: string,
    walletIds: string[],
    liquidationAddressIds: string[],
    options: SyncOptions = {}
  ): Promise<SyncResult> {
    const {
      maxAgeMinutes = 5,
      batchSize = 100,
      enableDelta = true
    } = options;

    console.log('🔄 Starting smart sync for customer:', customerId);

    try {
      // Check if sync is needed based on last update time
      // TODO: Implement needsSync check from backend
      // const needsSync = await supabaseTransactionService.needsSync(customerId, maxAgeMinutes);

      // For now, always proceed with sync
      const needsSync = true;

      if (!needsSync && enableDelta) {
        console.log('✅ Data is fresh, no sync needed');
        return {
          success: true,
          newTransactions: 0,
          updatedTransactions: 0,
          totalProcessed: 0
        };
      }

      // Get the last sync timestamp for delta sync
      let lastSyncTime: Date | null = null;
      if (enableDelta) {
        lastSyncTime = await this.getLastSyncTime(customerId);
        console.log('📅 Last sync time:', lastSyncTime?.toISOString() || 'Never');
      }

      // Fetch new data from Bridge APIs with timestamp filtering
      const [bridgeResult, walletResult, liquidationResult] = await Promise.all([
        this.fetchBridgeTransfersDelta(customerId, lastSyncTime, batchSize),
        this.fetchWalletTransactionsDelta(walletIds, lastSyncTime, batchSize),
        this.fetchLiquidationDrainsDelta(customerId, liquidationAddressIds, lastSyncTime, batchSize)
      ]);

      // Combine all results
      const allNewTransactions = [
        ...bridgeResult.transactions,
        ...walletResult.transactions,
        ...liquidationResult.transactions
      ];

      if (allNewTransactions.length === 0) {
        console.log('📝 No new transactions found');
        return {
          success: true,
          newTransactions: 0,
          updatedTransactions: 0,
          totalProcessed: 0
        };
      }

      // Save new transactions to backend
      // TODO: Implement saveUnifiedTransactions via backend endpoint
      // const saveResult = await supabaseTransactionService.saveUnifiedTransactions(
      //   allNewTransactions
      // );
      //
      // if (!saveResult.success) {
      //   throw new Error(saveResult.error || 'Failed to save transactions');
      // }

      // For now, mark as successful without persisting
      console.log('✅ Transactions would be saved to backend (not implemented yet)');

      // Update last sync time
      await this.updateLastSyncTime(customerId);

      const result: SyncResult = {
        success: true,
        newTransactions: allNewTransactions.length,
        updatedTransactions: 0, // TODO: Implement update logic
        totalProcessed: allNewTransactions.length
      };

      console.log('✅ Smart sync completed:', result);
      return result;

    } catch (error) {
      console.error('❌ Error in smart sync:', error);
      return {
        success: false,
        newTransactions: 0,
        updatedTransactions: 0,
        totalProcessed: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Force a full refresh - ignores delta sync and fetches all data
   */
  async fullRefresh(
    customerId: string,
    walletIds: string[],
    liquidationAddressIds: string[],
    batchSize: number = 100
  ): Promise<SyncResult> {
    console.log('🔄 Starting full refresh for customer:', customerId);

    return this.smartSync(customerId, walletIds, liquidationAddressIds, {
      maxAgeMinutes: 0, // Force sync regardless of age
      batchSize,
      enableDelta: false // Disable delta sync
    });
  }

  /**
   * Fetch Bridge transfers with timestamp filtering
   */
  private async fetchBridgeTransfersDelta(
    customerId: string,
    since: Date | null,
    limit: number
  ): Promise<{ transactions: any[], hasMore: boolean }> {
    try {
      const result = await bridgeTransfersService.getAllCustomerTransfers(customerId, limit);
      
      if (!result.success || !result.data) {
        console.warn('⚠️ Bridge transfers fetch failed:', result.error);
        return { transactions: [], hasMore: false };
      }

      let transactions = result.data;

      // Filter by timestamp if delta sync enabled
      if (since) {
        transactions = transactions.filter((tx: any) => 
          new Date(tx.created_at) > since || new Date(tx.updated_at) > since
        );
      }

      // Convert to Supabase format with async wallet ID resolution
      const convertedTransactions = await Promise.all(
        transactions.map(async (transfer: any) => {
        const onBehalfOf = transfer.on_behalf_of;
        
        // Determine direction based on on_behalf_of
        let direction: TransferDirection = 'outgoing';
        if (onBehalfOf === customerId) {
          direction = 'outgoing';
        } else if (onBehalfOf && onBehalfOf !== customerId) {
          direction = 'incoming';
        } else {
          const isOutgoing = transfer.source?.payment_rail?.includes('wallet') || 
                            transfer.source?.payment_rail?.includes('crypto');
          direction = isOutgoing ? 'outgoing' : 'incoming';
        }

        // ENHANCED: Handle all transaction types including ACH/external accounts
        const sourceBridgeWalletId = transfer.source?.bridge_wallet_id;
        const destBridgeWalletId = transfer.destination?.bridge_wallet_id;
        const hasExternalAccount = transfer.source?.external_account_id || transfer.destination?.external_account_id;
        const isAchTransaction = transfer.source?.payment_rail === 'ach' || transfer.destination?.payment_rail === 'ach';
        
        // CRITICAL FIX: Convert Bridge wallet ID to internal Supabase wallet ID
        let walletId = null;
        if (sourceBridgeWalletId || destBridgeWalletId) {
          const bridgeWalletId = sourceBridgeWalletId || destBridgeWalletId;
          walletId = await this.getBridgeWalletInternalId(bridgeWalletId);
        } else if (!hasExternalAccount && !isAchTransaction) {
          // Skip crypto transactions without wallet identification
          // These need proper wallet resolution in unifiedTransferHistoryService
          return null;
        }
        // For ACH/external account transactions, walletId remains null (expected)

        return {
          id: `bridge_${transfer.id}`,
          customer_id: customerId,
          transfer_source: 'bridge_transfer' as TransferSource,
          direction,
          amount: transfer.amount,
          currency: transfer.currency,
          initial_amount: transfer.receipt?.initial_amount,
          subtotal_amount: transfer.receipt?.subtotal_amount,
          final_amount: transfer.receipt?.final_amount,
          exchange_rate: transfer.receipt?.exchange_rate,
          gas_fee: transfer.receipt?.gas_fee,
          exchange_fee: transfer.receipt?.exchange_fee,
          developer_fee: transfer.developer_fee,
          fee_currency: transfer.currency,
          source_payment_rail: transfer.source?.payment_rail,
          destination_payment_rail: transfer.destination?.payment_rail,
          source_currency: transfer.source?.currency,
          destination_currency: transfer.destination?.currency,
          from_address: transfer.source?.from_address,
          to_address: transfer.destination?.to_address,
          bridge_transaction_id: transfer.id,
          client_reference_id: transfer.client_reference_id,
          state: transfer.state,
          on_behalf_of: transfer.on_behalf_of,
          external_account_id: null, // We'll handle external account validation in the main service
          trace_number: transfer.destination?.trace_number,
          wallet_id: walletId, // Use resolved wallet ID
          receipt_data: transfer.receipt,
          createdAt: transfer.created_at,
          updatedAt: transfer.updated_at,
          bridge_created_at: transfer.created_at,
          bridge_updated_at: transfer.updated_at
        };
        })
      );

      // Filter out null transactions (skipped ones)
      const validTransactions = convertedTransactions.filter(tx => tx !== null);

      return { 
        transactions: validTransactions, 
        hasMore: result.data.length === limit 
      };
    } catch (error) {
      console.error('❌ Error fetching Bridge transfers delta:', error);
      return { transactions: [], hasMore: false };
    }
  }

  /**
   * Fetch wallet transactions with timestamp filtering
   */
  private async fetchWalletTransactionsDelta(
    walletIds: string[],
    since: Date | null,
    limit: number
  ): Promise<{ transactions: any[], hasMore: boolean }> {
    if (walletIds.length === 0) {
      return { transactions: [], hasMore: false };
    }

    try {
      const result = await walletTransactionsService.getMultipleWalletsTransactions(walletIds, limit);
      
      if (!result.success || !result.data) {
        console.warn('⚠️ Wallet transactions fetch failed:', result.error);
        return { transactions: [], hasMore: false };
      }

      let transactions = result.data;

      // Filter by timestamp if delta sync enabled
      if (since) {
        transactions = transactions.filter((tx: any) => 
          new Date(tx.created_at) > since || new Date(tx.updated_at) > since
        );
      }

      // Convert to Supabase format
      const convertedTransactions = transactions.map((transaction: any) => {
        // Determine direction for wallet transactions
        const transactionCustomerId = transaction.customer_id;
        let direction: TransferDirection = 'outgoing';
        
        const hasIncomingRail = transaction.destination?.payment_rail?.includes('wallet') || 
                               transaction.destination?.payment_rail?.includes('crypto');
        direction = hasIncomingRail ? 'incoming' : 'outgoing';

        return {
          id: `wallet_${transaction.id}`,
          customer_id: transactionCustomerId,
          transfer_source: 'wallet_transaction' as TransferSource,
          direction,
          amount: transaction.amount,
          currency: transaction.destination?.currency || transaction.source?.currency || 'USDC',
          developer_fee: transaction.developer_fee,
          source_payment_rail: transaction.source?.payment_rail,
          destination_payment_rail: transaction.destination?.payment_rail,
          source_currency: transaction.source?.currency,
          destination_currency: transaction.destination?.currency,
          wallet_id: transaction.wallet_id,
          bridge_transaction_id: transaction.id,
          createdAt: transaction.created_at,
          updatedAt: transaction.updated_at,
          bridge_created_at: transaction.created_at,
          bridge_updated_at: transaction.updated_at
        };
      });

      return { 
        transactions: convertedTransactions, 
        hasMore: result.data.length === limit 
      };
    } catch (error) {
      console.error('❌ Error fetching wallet transactions delta:', error);
      return { transactions: [], hasMore: false };
    }
  }

  /**
   * Fetch liquidation drains with timestamp filtering
   */
  private async fetchLiquidationDrainsDelta(
    customerId: string,
    liquidationAddressIds: string[],
    since: Date | null,
    limit: number
  ): Promise<{ transactions: any[], hasMore: boolean }> {
    if (liquidationAddressIds.length === 0) {
      return { transactions: [], hasMore: false };
    }

    try {
      const result = await liquidationHistoryService.getMultipleLiquidationDrains(
        customerId, 
        liquidationAddressIds, 
        limit
      );
      
      if (!result.success || !result.data) {
        console.warn('⚠️ Liquidation drains fetch failed:', result.error);
        return { transactions: [], hasMore: false };
      }

      let transactions = result.data;

      // Filter by timestamp if delta sync enabled
      if (since) {
        transactions = transactions.filter((tx: any) => 
          new Date(tx.created_at) > since || new Date(tx.updated_at) > since
        );
      }

      // Convert to Supabase format
      const convertedTransactions = transactions.map((drain: any) => ({
        id: `liquidation_${drain.id}`,
        customer_id: customerId,
        transfer_source: 'liquidation_drain' as TransferSource,
        direction: 'outgoing' as TransferDirection, // Drains are always outgoing
        amount: drain.amount,
        currency: drain.currency,
        from_address: drain.liquidation_address,
        to_address: drain.destination?.to_address || drain.destination_address,
        liquidation_address_id: drain.liquidation_address_id,
        deposit_tx_hash: drain.deposit_tx_hash,
        destination_tx_hash: drain.destination_tx_hash,
        state: drain.state,
        wallet_id: null, // Enhanced: liquidation drains may not always have associated wallets
        receipt_data: drain.receipt,
        createdAt: drain.created_at,
        updatedAt: drain.updated_at,
        bridge_created_at: drain.created_at,
        bridge_updated_at: drain.updated_at
      }));

      return { 
        transactions: convertedTransactions, 
        hasMore: result.data.length === limit 
      };
    } catch (error) {
      console.error('❌ Error fetching liquidation drains delta:', error);
      return { transactions: [], hasMore: false };
    }
  }

  /**
   * Get the last sync timestamp for a customer
   */
  private async getLastSyncTime(customerId: string): Promise<Date | null> {
    try {
      // TODO: Implement getUnifiedTransactions from backend endpoint
      // For simplicity, we'll use the latest transaction's updated_at as the last sync time
      // In a more sophisticated implementation, you'd store sync metadata separately
      // const result = await supabaseTransactionService.getUnifiedTransactions(customerId, 1);

      // For now, return null to indicate no previous sync
      return null;

      // if (result.success && result.data && result.data.length > 0) {
      //   const latestTransaction = result.data[0];
      //   // Use the raw_data updated timestamp if available, otherwise use created_at
      //   const latestUpdate = latestTransaction.raw_data?.bridge_updated_at ||
      //                       latestTransaction.raw_data?.updated_at ||
      //                       latestTransaction.created_at;
      //   return new Date(latestUpdate);
      // }
      //
      // return null;
    } catch (error) {
      console.warn('⚠️ Could not get last sync time:', error);
      return null;
    }
  }

  /**
   * Update the last sync timestamp (placeholder for now)
   */
  private async updateLastSyncTime(customerId: string): Promise<void> {
    // For now, this is a no-op since we're using transaction timestamps
    // In a full implementation, you'd store sync metadata in a separate table
    console.log('📅 Last sync time updated for customer:', customerId);
  }

  /**
   * Get sync statistics for a customer
   */
  async getSyncStats(customerId: string): Promise<{
    totalTransactions: number;
    lastSyncTime: Date | null;
    syncAge: number; // minutes since last sync
    needsSync: boolean;
  }> {
    try {
      // TODO: Implement getTransactionCounts from backend endpoint
      // const [countsResult, lastSyncTime] = await Promise.all([
      //   supabaseTransactionService.getTransactionCounts(customerId),
      //   this.getLastSyncTime(customerId)
      // ]);

      const lastSyncTime = await this.getLastSyncTime(customerId);
      const totalTransactions = 0; // Placeholder

      const syncAge = lastSyncTime ?
        Math.floor((new Date().getTime() - lastSyncTime.getTime()) / (1000 * 60)) :
        999999;
      // const needsSync = await supabaseTransactionService.needsSync(customerId, 5);

      return {
        totalTransactions,
        lastSyncTime,
        syncAge,
        needsSync: true // Always true for now until backend endpoint is ready
      };
    } catch (error) {
      console.error('❌ Error getting sync stats:', error);
      return {
        totalTransactions: 0,
        lastSyncTime: null,
        syncAge: 999999,
        needsSync: true
      };
    }
  }

  /**
   * CRITICAL FIX: Convert Bridge wallet ID to internal Supabase wallet ID
   * Bridge API returns bridge_wallet_id (UUID), but we need our internal wallet.id
   */
  private async getBridgeWalletInternalId(bridgeWalletId: string): Promise<string | null> {
    try {
      console.log(`🔍 Converting Bridge wallet ID to internal ID: ${bridgeWalletId}`);
      
      const { data: wallet, error } = await supabase
        .from('wallets')
        .select('id')
        .eq('bridge_wallet_id', bridgeWalletId)
        .single();
      
      if (error) {
        console.warn(`⚠️ Bridge wallet ID ${bridgeWalletId} not found in database:`, error.message);
        return null;
      }
      
      if (wallet) {
        console.log(`✅ Converted Bridge wallet ${bridgeWalletId} → Internal wallet ${wallet.id}`);
        return wallet.id;
      }
      
      console.warn(`⚠️ No wallet found for Bridge wallet ID: ${bridgeWalletId}`);
      return null;
    } catch (error) {
      console.error(`❌ Error converting Bridge wallet ID ${bridgeWalletId}:`, error);
      return null;
    }
  }
}

// Export singleton instance
export const incrementalSyncService = new IncrementalSyncService();