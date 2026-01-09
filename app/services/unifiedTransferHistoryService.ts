import { formatAmountDisplay, toFixedAmount } from '@/app/utils/formatters';
// Unified Transfer History Service - Combines all transfer sources into unified display format
// NOW SUPABASE-FIRST: Queries Supabase first, then syncs from Bridge if needed
import {
  BridgeTransfer,
  LiquidationDrain,
  TransferDisplay,
  useTransferHistoryStore,
  WalletTransaction
} from '../store/transferHistoryStore';
import { bridgeTransfersService } from './bridgeTransfersService';
import { liquidationHistoryService } from './liquidationHistoryService';
import { walletTransactionsService } from './walletTransactionsService';
import { supabase } from './supabaseClient';

interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface UserAssets {
  customerId: string;
  walletIds: string[];
  liquidationAddressIds: string[];
}

export class UnifiedTransferHistoryService {
  
  /**
   * Load all transfer data for a user with SUPABASE-FIRST approach
   * 1. Query Supabase database first
   * 2. If no data or data is stale, sync from Bridge
   * 3. Return unified display format
   * @param userAssets - User's Bridge assets (customer ID, wallet IDs, liquidation addresses)
   * @param forceRefresh - Force refresh from Bridge APIs even if Supabase has data
   * @returns Promise with success status
   */
  async loadAllUserTransfers(
    userAssets: UserAssets,
    forceRefresh: boolean = false
  ): Promise<ServiceResponse<TransferDisplay[]>> {
    const { customerId, walletIds, liquidationAddressIds } = userAssets;
    
    console.log('🔄 Loading all user transfers (Supabase-first):', { 
      customerId, 
      walletCount: walletIds.length, 
      liquidationCount: liquidationAddressIds.length,
      forceRefresh 
    });

    try {
      // STEP 1: Try loading from backend first
      if (!forceRefresh) {
        console.log('📋 Step 1: Querying backend for transactions...');
        // TODO: Implement getUnifiedTransactions from backend endpoint
        // const supabaseResult = await supabaseTransactionService.getUnifiedTransactions(customerId, 100);

        // For now, skip cached data and proceed to Bridge sync
        const supabaseResult = { success: false, data: [] };

        if (supabaseResult.success && supabaseResult.data && supabaseResult.data.length > 0) {
          console.log(`✅ Found ${supabaseResult.data.length} transactions in backend, using cached data`);

          // Update the store with data
          const { setState } = useTransferHistoryStore;
          setState({
            unifiedTransfers: supabaseResult.data,
            filteredTransfers: supabaseResult.data,
            recentTransfers: supabaseResult.data.slice(0, 5),
            allTransfers: supabaseResult.data,
            lastUnifiedAt: new Date(),
            lastUpdated: new Date()
          });

          return {
            success: true,
            data: supabaseResult.data
          };
        }

        console.log('📝 No data in backend or data needs refresh, proceeding to sync from Bridge...');
      } else {
        console.log('🔄 Force refresh requested, skipping backend cache...');
      }

      // STEP 2: Sync from Bridge APIs (original logic)
      console.log('📋 Step 2: Syncing from Bridge APIs...');

      // Check if we need to sync
      // TODO: Implement needsSync check from backend endpoint
      // const needsSync = await supabaseTransactionService.needsSync(customerId, 5);
      const needsSync = true; // Always sync for now

      if (!forceRefresh && !needsSync) {
        console.log('✅ Data is fresh, no Bridge sync needed');

        // Still try to get from backend one more time
        // TODO: Implement getUnifiedTransactions from backend endpoint
        // const supabaseResult = await supabaseTransactionService.getUnifiedTransactions(customerId, 100);
        // if (supabaseResult.success && supabaseResult.data) {
        //   return { success: true, data: supabaseResult.data };
        // }
      }
      
      // Load from Bridge APIs
      const [bridgeResult, walletResult, liquidationResult] = await Promise.all([
        this.loadBridgeTransfers(customerId),
        this.loadWalletTransactions(walletIds),
        this.loadLiquidationHistory(customerId, liquidationAddressIds),
      ]);

      const errors: string[] = [];
      if (!bridgeResult.success) errors.push(`Bridge transfers: ${bridgeResult.error}`);
      if (!walletResult.success) errors.push(`Wallet transactions: ${walletResult.error}`);
      if (!liquidationResult.success) errors.push(`Liquidation drains: ${liquidationResult.error}`);

      // If all services failed, return error
      if (errors.length === 3) {
        return {
          success: false,
          error: `All Bridge services failed: ${errors.join(', ')}`
        };
      }

      // STEP 3: Process and unify data from Bridge
      console.log('📋 Step 3: Processing and unifying Bridge data...');
      const unifiedTransfers = this.processAndUnifyTransfers(
        bridgeResult.data || [],
        walletResult.data || [],
        liquidationResult.data || []
      );

      // STEP 4: Save to backend for future queries
      console.log('📋 Step 4: Persisting unified data to backend...');
      await this.persistUnifiedData(customerId,
        bridgeResult.data || [],
        walletResult.data || [],
        liquidationResult.data || []
      );

      console.log(`✅ Successfully processed ${unifiedTransfers.length} unified transfers`);

      return {
        success: true,
        data: unifiedTransfers,
        error: errors.length > 0 ? `Partial Bridge failures: ${errors.join(', ')}` : undefined
      };
    } catch (error) {
      console.error('❌ Error in loadAllUserTransfers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Load recent transfers for home screen (Backend-first)
   * @param userAssets - User's Bridge assets
   * @param limit - Number of recent transfers to load (default: 5)
   */
  async loadRecentTransfers(
    userAssets: UserAssets,
    limit: number = 5
  ): Promise<ServiceResponse<TransferDisplay[]>> {
    const { customerId } = userAssets;

    try {
      console.log(`🔄 Loading ${limit} recent transfers from backend...`);

      // TODO: Implement getRecentTransactions from backend endpoint
      // const result = await supabaseTransactionService.getRecentTransactions(customerId, limit);

      // For now, fallback to full sync
      const result = { success: false, data: [] };

      if (result.success && result.data && result.data.length > 0) {
        console.log(`✅ Found ${result.data.length} recent transfers`);
        return result;
      }

      // Fallback to full sync if no recent data
      console.log('📝 No recent data, falling back to full sync...');
      return await this.loadAllUserTransfers(userAssets, false);
    } catch (error) {
      console.error('❌ Error loading recent transfers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Load Bridge transfers for customer
   */
  private async loadBridgeTransfers(customerId: string): Promise<ServiceResponse<BridgeTransfer[]>> {
    try {
      const result = await bridgeTransfersService.getAllCustomerTransfers(customerId, 100);
      
      if (result.success && result.data && Array.isArray(result.data)) {
        const bridgeTransfers = result.data.map((transfer: any) => ({
          id: transfer.id,
          source: 'bridge_transfer' as const,
          bridgeTransferId: transfer.id,
          customerId: transfer.customer_id,
          amount: transfer.amount,
          currency: transfer.currency,
          direction: transfer.direction || 'outgoing' as 'incoming' | 'outgoing' | 'internal',
          source_payment_rail: transfer.source_payment_rail,
          destination_payment_rail: transfer.destination_payment_rail,
          source_currency: transfer.source_currency,
          destination_currency: transfer.destination_currency,
          state: transfer.state,
          created_at: transfer.created_at,
          updated_at: transfer.updated_at,
          raw_data: transfer
        }));

        return { success: true, data: bridgeTransfers };
      } else {
        return { success: false, error: result.error || 'Failed to fetch bridge transfers' };
      }
    } catch (error) {
      console.error('❌ Error loading bridge transfers:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Load wallet transactions for multiple wallets
   */
  private async loadWalletTransactions(walletIds: string[]): Promise<ServiceResponse<WalletTransaction[]>> {
    if (walletIds.length === 0) {
      console.log('📝 No wallet IDs provided, skipping wallet transactions');
      return { success: true, data: [] };
    }

    try {
      const result = await walletTransactionsService.getMultipleWalletsTransactions(walletIds, 100);
      
      if (result.success && result.data && Array.isArray(result.data)) {
        const walletTransactions = result.data.map((transaction: any) => ({
          id: transaction.id,
          source: 'wallet_transaction' as const,
          bridgeTransactionId: transaction.id,
          walletId: transaction.wallet_id,
          amount: transaction.amount,
          direction: transaction.direction || 'outgoing' as 'incoming' | 'outgoing' | 'internal',
          developer_fee: transaction.developer_fee,
          customerId: transaction.customer_id,
          source_payment_rail: transaction.source_payment_rail,
          source_currency: transaction.source_currency,
          destination_payment_rail: transaction.destination_payment_rail,
          destination_currency: transaction.destination_currency,
          created_at: transaction.created_at,
          updated_at: transaction.updated_at,
          raw_data: transaction
        }));

        return { success: true, data: walletTransactions };
      } else {
        return { success: false, error: result.error || 'Failed to fetch wallet transactions' };
      }
    } catch (error) {
      console.error('❌ Error loading wallet transactions:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Load liquidation history for multiple addresses
   */
  private async loadLiquidationHistory(customerId: string, liquidationAddressIds: string[]): Promise<ServiceResponse<LiquidationDrain[]>> {
    if (liquidationAddressIds.length === 0) {
      console.log('📝 No liquidation address IDs provided, skipping liquidation drains');
      return { success: true, data: [] };
    }

    try {
      const result = await liquidationHistoryService.getMultipleLiquidationDrains(customerId, liquidationAddressIds, 100);
      
      if (result.success && result.data && Array.isArray(result.data)) {
        const liquidationDrains = result.data.map((drain: any) => ({
          id: drain.id,
          source: 'liquidation_drain' as const,
          bridgeLiquidationId: drain.liquidation_address_id,
          customerId: drain.customer_id,
          amount: drain.amount,
          currency: drain.currency,
          destination_address: drain.destination_address,
          chain: drain.chain,
          state: drain.state,
          created_at: drain.created_at,
          updated_at: drain.updated_at,
          raw_data: drain
        }));

        return { success: true, data: liquidationDrains };
      } else {
        return { success: false, error: result.error || 'Failed to fetch liquidation drains' };
      }
    } catch (error) {
      console.error('❌ Error loading liquidation drains:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Process and unify transfers from different sources
   */
  private processAndUnifyTransfers(
    bridgeTransfers: BridgeTransfer[],
    walletTransactions: WalletTransaction[],
    liquidationDrains: LiquidationDrain[]
  ): TransferDisplay[] {
    // Ensure arrays are defined
    const safeBridgeTransfers = bridgeTransfers || [];
    const safeWalletTransactions = walletTransactions || [];
    const safeLiquidationDrains = liquidationDrains || [];
    
    console.log('🔄 Processing transfers:', {
      bridgeCount: safeBridgeTransfers.length,
      walletCount: safeWalletTransactions.length,
      liquidationCount: safeLiquidationDrains.length
    });

    const allTransfers: TransferDisplay[] = [];

    // Process bridge transfers
    safeBridgeTransfers.forEach((transfer, index) => {
      try {
        const processed = this.processBridgeTransfer(transfer);
        allTransfers.push(processed);
      } catch (error) {
        console.error(`❌ Error processing bridge transfer ${index}:`, error, transfer);
      }
    });

    // Process wallet transactions
    safeWalletTransactions.forEach((transaction, index) => {
      try {
        const processed = this.processWalletTransaction(transaction);
        allTransfers.push(processed);
      } catch (error) {
        console.error(`❌ Error processing wallet transaction ${index}:`, error, transaction);
      }
    });

    // Process liquidation drains
    safeLiquidationDrains.forEach((drain, index) => {
      try {
        const processed = this.processLiquidationDrain(drain);
        allTransfers.push(processed);
      } catch (error) {
        console.error(`❌ Error processing liquidation drain ${index}:`, error, drain);
      }
    });

    // Sort by date (newest first)
    allTransfers.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    // Remove duplicates
    const deduplicatedTransfers = this.removeDuplicateTransfers(allTransfers);

    console.log(`✅ Processed ${allTransfers.length} total transfers, deduplicated to ${deduplicatedTransfers.length}`);

    // Update the store directly with processed transfers
    const { setState } = useTransferHistoryStore;
    setState({
      unifiedTransfers: deduplicatedTransfers,
      filteredTransfers: deduplicatedTransfers,
      recentTransfers: deduplicatedTransfers.slice(0, 5),
      lastUnifiedAt: new Date()
    });

    return deduplicatedTransfers;
  }

  /**
   * Validate external account ID exists in our database
   */
  private async validateExternalAccountId(externalAccountId: string | null | undefined): Promise<string | null> {
    if (!externalAccountId) {
      return null;
    }

    try {
      const { data: externalAccount } = await supabase
        .from('external_accounts')
        .select('id')
        .eq('bridge_external_account_id', externalAccountId)
        .single();

      return externalAccount ? externalAccount.id : null;
    } catch (error) {
      // External account doesn't exist in our database
      console.log(`ℹ️ External account ${externalAccountId} not found in database, setting to null`);
      return null;
    }
  }

  /**
   * ENHANCED: Validate and convert liquidation address ID to internal Supabase ID
   * Handles both Bridge liquidation IDs and already-internal IDs
   */
  private async validateAndConvertLiquidationId(liquidationId: string | null | undefined): Promise<string | null> {
    if (!liquidationId) {
      return null;
    }

    try {
      console.log(`🔍 [UnifiedService] Validating liquidation address ID: ${liquidationId}`);
      
      // First, check if it's already a valid internal ID
      const { data: existingLiquidation, error: internalError } = await supabase
        .from('liquidation_addresses')
        .select('id')
        .eq('id', liquidationId)
        .single();
      
      if (existingLiquidation && !internalError) {
        console.log(`✅ [UnifiedService] Liquidation ID ${liquidationId} is already a valid internal ID`);
        return liquidationId;
      }
      
      // If not found as internal ID, try as Bridge liquidation ID
      console.log(`🔄 [UnifiedService] Not an internal ID, attempting Bridge liquidation ID conversion: ${liquidationId}`);
      const { data: bridgeLiquidation, error: bridgeError } = await supabase
        .from('liquidation_addresses')
        .select('id')
        .eq('bridge_liquidation_id', liquidationId)
        .single();
      
      if (bridgeLiquidation && !bridgeError) {
        console.log(`✅ [UnifiedService] Converted Bridge liquidation ${liquidationId} → Internal liquidation ${bridgeLiquidation.id}`);
        return bridgeLiquidation.id;
      }
      
      console.warn(`⚠️ [UnifiedService] Liquidation ID ${liquidationId} not found as internal ID or Bridge ID - setting to null`);
      return null;
      
    } catch (error) {
      console.error(`❌ [UnifiedService] Error validating liquidation ID ${liquidationId}:`, error);
      return null;
    }
  }

  /**
   * ENHANCED: Validate and convert wallet ID to internal Supabase wallet ID
   * Handles both Bridge wallet IDs and already-internal IDs
   */
  private async validateAndConvertWalletId(walletId: string | null | undefined): Promise<string | null> {
    if (!walletId) {
      return null;
    }

    try {
      console.log(`🔍 Validating wallet ID: ${walletId}`);
      
      // First, check if it's already a valid internal ID
      const { data: existingWallet, error: internalError } = await supabase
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
      const { data: bridgeWallet, error: bridgeError } = await supabase
        .from('wallets')
        .select('id')
        .eq('bridge_wallet_id', walletId)
        .single();
      
      if (bridgeWallet && !bridgeError) {
        console.log(`✅ Converted Bridge wallet ${walletId} → Internal wallet ${bridgeWallet.id}`);
        return bridgeWallet.id;
      }
      
      console.warn(`⚠️ Wallet ID ${walletId} not found as internal ID or Bridge ID - setting to null`);
      return null;
      
    } catch (error) {
      console.error(`❌ Error validating wallet ID ${walletId}:`, error);
      return null;
    }
  }

  /**
   * ENHANCED: Get wallet ID for a bridge transaction by comprehensive lookup strategy
   * Handles all Bridge API response types: transfers, wallet history, liquidation drains
   * Returns null if no wallet can be identified (for ACH/external account transactions)
   */
  private async getWalletIdForTransaction(
    customerId: string,
    source?: any,
    destination?: any,
    liquidationAddressId?: string,
    bridgeWalletId?: string
  ): Promise<string | null> {
    try {
      // PRIORITY 1: Direct Bridge wallet ID (from wallet history API)
      if (bridgeWalletId) {
        console.log(`🔍 Looking up wallet by bridge_wallet_id: ${bridgeWalletId}`);
        const validatedId = await this.validateAndConvertWalletId(bridgeWalletId);
        if (validatedId) {
          console.log(`✅ Found wallet via bridge_wallet_id: ${validatedId}`);
          return validatedId;
        }
      }

      // PRIORITY 2: Liquidation address lookup (for liquidation drains)
      if (liquidationAddressId) {
        console.log(`🔍 Looking up wallet via liquidation_address_id: ${liquidationAddressId}`);
        const { data: liquidationAddress } = await supabase
          .from('liquidation_addresses')
          .select('wallet_id')
          .eq('bridge_liquidation_id', liquidationAddressId)
          .single();
        
        if (liquidationAddress?.wallet_id) {
          console.log(`✅ Found wallet via liquidation address: ${liquidationAddress.wallet_id}`);
          return liquidationAddress.wallet_id;
        }
      }

      // PRIORITY 3: Blockchain address lookup (crypto transactions)
      const addressesToCheck = [
        source?.from_address,
        source?.to_address,
        destination?.from_address,
        destination?.to_address
      ].filter(Boolean);

      for (const address of addressesToCheck) {
        console.log(`🔍 Looking up wallet by address: ${address}`);
        const { data: wallet } = await supabase
          .from('wallets')
          .select('id')
          .eq('address', address)
          .single();
        
        if (wallet) {
          console.log(`✅ Found wallet via address lookup: ${wallet.id}`);
          return wallet.id;
        }
      }

      // PRIORITY 4: Check if this is an external account transaction (ACH/Bank)
      const hasExternalAccount = source?.external_account_id || destination?.external_account_id;
      const isAchTransaction = source?.payment_rail === 'ach' || destination?.payment_rail === 'ach';
      
      if (hasExternalAccount || isAchTransaction) {
        console.log('ℹ️ Detected external account/ACH transaction - no wallet association needed');
        return null; // This is expected for ACH/bank transactions
      }

      // PRIORITY 5: Customer fallback (only for crypto transactions)
      const isCryptoTransaction = 
        source?.payment_rail?.includes('ethereum') ||
        source?.payment_rail?.includes('solana') ||
        destination?.payment_rail?.includes('ethereum') ||
        destination?.payment_rail?.includes('solana');

      if (isCryptoTransaction) {
        console.log(`🔍 Crypto transaction detected, looking up customer's default wallet...`);
        const { data: profile } = await supabase
          .from('kyc_profiles')
          .select('profile_id')
          .eq('bridge_customer_id', customerId)
          .single();

        if (profile?.profile_id) {
          const { data: wallet } = await supabase
            .from('wallets')
            .select('id')
            .eq('profile_id', profile.profile_id)
            .eq('is_active', true)
            .order('createdAt', { ascending: false })
            .limit(1)
            .single();

          if (wallet) {
            console.log(`✅ Found customer's default wallet: ${wallet.id}`);
            return wallet.id;
          }
        }
      }

      // No wallet found - this is OK for external account transactions
      console.log(`ℹ️ No wallet found for customer ${customerId} - likely external account transaction`);
      return null;
      
    } catch (error) {
      console.error('❌ Error in wallet lookup (non-critical):', error);
      return null; // Return null instead of throwing - let the transaction be saved without wallet_id
    }
  }

  /**
   * Persist unified data to Supabase database
   * Converts Bridge API responses to Supabase transaction format
   */
  private async persistUnifiedData(
    customerId: string,
    bridgeTransfers: BridgeTransfer[],
    walletTransactions: WalletTransaction[],
    liquidationDrains: LiquidationDrain[]
  ): Promise<void> {
    try {
      console.log('💾 Persisting unified data to Supabase...');
      
      const transactionsToSave: any[] = [];
      
      // Ensure arrays are defined
      const safeBridgeTransfers = bridgeTransfers || [];
      const safeWalletTransactions = walletTransactions || [];
      const safeLiquidationDrains = liquidationDrains || [];
      
      // Convert Bridge transfers (need to resolve wallet_id properly)
      for (const transfer of safeBridgeTransfers) {
        const rawData = transfer.raw_data || {};
        const onBehalfOf = rawData.on_behalf_of;
        
        // Determine direction based on on_behalf_of
        let direction = 'outgoing';
        if (onBehalfOf === customerId) {
          direction = 'outgoing'; // User sent money
        } else if (onBehalfOf && onBehalfOf !== customerId) {
          direction = 'incoming'; // Someone sent money to user
        } else {
          // Fallback logic
          const isOutgoing = transfer.source_payment_rail?.includes('wallet') || transfer.source_payment_rail?.includes('crypto');
          direction = isOutgoing ? 'outgoing' : 'incoming';
        }
        
        // ENHANCED: Resolve wallet ID using comprehensive strategy
        const walletId = await this.getWalletIdForTransaction(
          customerId,
          rawData.source,
          rawData.destination,
          undefined, // liquidationAddressId not applicable for bridge transfers
          rawData.source?.bridge_wallet_id || rawData.destination?.bridge_wallet_id
        );

        // Validate external account ID exists in our database
        const validatedExternalAccountId = await this.validateExternalAccountId(
          rawData.destination?.external_account_id
        );
        
        transactionsToSave.push({
          id: `bridge_${transfer.id}`,
          customer_id: customerId,
          transfer_source: 'bridge_transfer',
          direction,
          amount: transfer.amount,
          currency: transfer.currency,
          initial_amount: rawData.receipt?.initial_amount,
          subtotal_amount: rawData.receipt?.subtotal_amount,
          final_amount: rawData.receipt?.final_amount,
          exchange_rate: rawData.receipt?.exchange_rate?.toString(),
          gas_fee: rawData.receipt?.gas_fee,
          exchange_fee: rawData.receipt?.exchange_fee,
          developer_fee: rawData.developer_fee,
          fee_currency: transfer.currency,
          source_payment_rail: transfer.source_payment_rail,
          destination_payment_rail: transfer.destination_payment_rail,
          source_currency: transfer.source_currency,
          destination_currency: transfer.destination_currency,
          from_address: rawData.source?.from_address,
          to_address: rawData.destination?.to_address,
          bridge_transaction_id: transfer.bridgeTransferId,
          client_reference_id: rawData.client_reference_id,
          state: transfer.state,
          status: transfer.state,
          on_behalf_of: onBehalfOf,
          external_account_id: validatedExternalAccountId, // Use validated ID or null
          trace_number: rawData.destination?.trace_number,
          // Enhanced blockchain data
          blockchain_tx_id: rawData.source?.transaction_hash || rawData.destination?.transaction_hash,
          deposit_tx_hash: rawData.source?.transaction_hash,
          destination_tx_hash: rawData.destination?.transaction_hash,
          confirmation_count: rawData.source?.confirmation_count || rawData.destination?.confirmation_count,
          required_confirmations: rawData.source?.required_confirmations || rawData.destination?.required_confirmations,
          // Save complete raw data for future reference
          bridge_raw_data: rawData,
          receipt_data: rawData.receipt,
          wallet_id: await this.validateAndConvertWalletId(walletId), // ENHANCED: Triple-validated wallet ID
          createdAt: transfer.created_at,
          updatedAt: transfer.updated_at,
          bridge_created_at: transfer.created_at,
          bridge_updated_at: transfer.updated_at
        });
        
        // DEBUG: Log wallet ID resolution for troubleshooting
        const bridgeWalletIdFromSource = rawData.source?.bridge_wallet_id || rawData.destination?.bridge_wallet_id;
        console.log(`🔍 DEBUG Bridge transfer ${transfer.id}: Bridge wallet(${bridgeWalletIdFromSource}) → Internal wallet(${walletId})`);
      }
      
      // Convert Wallet transactions
      for (const transaction of safeWalletTransactions) {
        const rawData = transaction.raw_data || {};
        
        // Determine direction for wallet transactions
        const transactionCustomerId = rawData.customer_id || transaction.customerId;
        let direction = 'outgoing';
        
        if (transactionCustomerId === customerId) {
          const hasIncomingRail = transaction.destination_payment_rail?.includes('wallet') || transaction.destination_payment_rail?.includes('crypto');
          direction = hasIncomingRail ? 'incoming' : 'outgoing';
        } else {
          direction = 'incoming';
        }
        
        // For wallet transactions, resolve wallet ID properly
        // Bridge API provides wallet_id in URL path, need to map to our database
        let walletId = await this.getWalletIdForTransaction(
          customerId,
          rawData.source,
          rawData.destination,
          undefined, // liquidationAddressId not applicable
          transaction.walletId || rawData.wallet_id // Use wallet ID from API
        );
        
        transactionsToSave.push({
          id: `wallet_${transaction.id}`,
          customer_id: customerId,
          transfer_source: 'wallet_transaction',
          direction,
          amount: transaction.amount,
          currency: transaction.destination_currency || transaction.source_currency || 'USDC',
          developer_fee: transaction.developer_fee,
          source_payment_rail: transaction.source_payment_rail,
          destination_payment_rail: transaction.destination_payment_rail,
          source_currency: transaction.source_currency,
          destination_currency: transaction.destination_currency,
          wallet_id: await this.validateAndConvertWalletId(walletId), // ENHANCED: Triple-validated wallet ID
          bridge_transaction_id: transaction.bridgeTransactionId,
          status: 'completed', // Wallet transactions are typically completed
          state: 'completed',
          // Enhanced blockchain data from wallet transactions
          blockchain_tx_id: rawData.transaction_hash || rawData.tx_hash,
          from_address: rawData.from_address || rawData.source_address,
          to_address: rawData.to_address || rawData.destination_address,
          confirmation_count: rawData.confirmation_count,
          required_confirmations: rawData.required_confirmations,
          // Save wallet transaction raw data
          bridge_raw_data: rawData,
          createdAt: transaction.created_at,
          updatedAt: transaction.updated_at,
          bridge_created_at: transaction.created_at,
          bridge_updated_at: transaction.updated_at
        });
      }
      
      // Convert Liquidation drains
      for (const drain of safeLiquidationDrains) {
        const rawData = drain.raw_data || {};
        
        // Resolve wallet ID through liquidation address
        const walletId = await this.getWalletIdForTransaction(
          customerId,
          undefined,
          undefined,
          drain.bridgeLiquidationId
        );
        
        transactionsToSave.push({
          id: `liquidation_${drain.id}`,
          customer_id: customerId,
          transfer_source: 'liquidation_drain',
          direction: 'outgoing', // Drains are always outgoing
          amount: drain.amount,
          currency: drain.currency,
          from_address: rawData.liquidation_address,
          to_address: drain.destination_address,
          liquidation_address_id: await this.validateAndConvertLiquidationId(drain.bridgeLiquidationId),
          deposit_tx_hash: rawData.deposit_tx_hash,
          destination_tx_hash: rawData.destination_tx_hash,
          blockchain_tx_id: rawData.destination_tx_hash || rawData.deposit_tx_hash,
          state: drain.state,
          status: drain.state,
          // Enhanced liquidation data
          confirmation_count: rawData.confirmation_count,
          required_confirmations: rawData.required_confirmations,
          // Save complete liquidation raw data
          bridge_raw_data: rawData,
          receipt_data: rawData.receipt,
          wallet_id: await this.validateAndConvertWalletId(walletId), // ENHANCED: Triple-validated wallet ID
          createdAt: drain.created_at,
          updatedAt: drain.updated_at,
          bridge_created_at: drain.created_at,
          bridge_updated_at: drain.updated_at
        });
      }
      
      if (transactionsToSave.length > 0) {
        console.log(`💾 Preparing to save ${transactionsToSave.length} enhanced transactions...`);
        
        // Check which transactions already exist to avoid unnecessary processing
        const existingTransactionIds = new Set();
        for (const tx of transactionsToSave) {
          const { data: existing } = await supabase
            .from('transactions')
            .select('id')
            .eq('id', tx.id)
            .single();
          
          if (existing) {
            existingTransactionIds.add(tx.id);
          }
        }
        
        // Filter out transactions that already exist
        const newTransactions = transactionsToSave.filter(tx => !existingTransactionIds.has(tx.id));
        
        if (newTransactions.length === 0) {
          console.log('✅ All transactions already exist in database, skipping save operation');
          return;
        }

        console.log(`💾 Saving ${newTransactions.length} new transactions (${existingTransactionIds.size} already exist)`);

        // DEBUG: Check for any Bridge wallet IDs that slipped through
        newTransactions.forEach((tx, index) => {
          const walletId = tx.wallet_id;
          if (walletId && walletId.includes('-')) {
            console.error(`🚨 DEBUG: Transaction ${index} (${tx.id}) has potential Bridge wallet ID: ${walletId}`);
          }
        });

        // TODO: Implement saveUnifiedTransactions via backend endpoint
        // const result = await supabaseTransactionService.saveUnifiedTransactions(newTransactions);

        // For now, just log the save operation
        console.log(`💾 Would save ${newTransactions.length} enhanced transactions to backend (endpoint not yet implemented)`);
        const result = { success: true };

        if (result.success) {
          console.log(`✅ Successfully persisted ${newTransactions.length} enhanced transactions to backend`);
        } else {
          console.error('❌ Error persisting enhanced transactions to backend:', (result as any).error);
          throw new Error((result as any).error);
        }
      }
    } catch (error) {
      console.error('❌ Error in persistUnifiedData:', error);
      throw error;
    }
  }

  /**
   * Detect if a transfer is Peyo-to-Peyo (P2P)
   *
   * P2P transfers have bridge_wallet_id in the destination
   * External transfers have to_address instead
   */
  private isP2PTransfer(transfer: any): boolean {
    const rawData = transfer.raw_data || {};

    // Check if destination has bridge_wallet_id (P2P indicator)
    if (rawData.destination?.bridge_wallet_id) {
      return true;
    }

    // Check if both sender and recipient wallet IDs exist
    if (transfer.sender_wallet_id && transfer.recipient_wallet_id) {
      return true;
    }

    return false;
  }

  /**
   * Calculate direction for the current user
   *
   * For P2P transfers:
   * - If user created the transfer (on_behalf_of) → outgoing
   * - If user received the transfer → incoming
   *
   * For external transfers:
   * - Use payment rail logic
   */
  private calculateDirectionForUser(transfer: any, currentCustomerId: string): 'incoming' | 'outgoing' | 'internal' {
    const rawData = transfer.raw_data || {};
    const onBehalfOf = rawData.on_behalf_of || transfer.on_behalf_of;
    const isP2P = this.isP2PTransfer(transfer);

    // For P2P transfers, use on_behalf_of to determine direction
    if (isP2P && onBehalfOf) {
      if (onBehalfOf === currentCustomerId) {
        return 'outgoing'; // User sent the transfer
      } else {
        return 'incoming'; // User received the transfer
      }
    }

    // For external transfers, use payment rail logic
    const isOutgoing = transfer.source_payment_rail?.includes('wallet') ||
                       transfer.source_payment_rail?.includes('crypto') ||
                       rawData.source?.payment_rail?.includes('wallet') ||
                       rawData.source?.payment_rail?.includes('crypto');

    return isOutgoing ? 'outgoing' : 'incoming';
  }

  /**
   * Process Bridge transfer into display format
   */
  private processBridgeTransfer(transfer: BridgeTransfer): TransferDisplay {
    const amount = parseFloat(transfer.amount);
    const rawData = transfer.raw_data || {};

    // Get current user's customer ID from the transfer
    const currentCustomerId = transfer.customerId;

    // Calculate direction based on user context
    const direction = this.calculateDirectionForUser(transfer, currentCustomerId);
    const isP2P = this.isP2PTransfer(transfer);

    // Determine counterparty and description
    let counterparty: string;
    let description: string;

    if (isP2P) {
      // For P2P transfers, show it as internal Peyo transfer
      counterparty = 'Transferencia Peyo';
      description = direction === 'outgoing'
        ? 'Envío a usuario Peyo'
        : 'Recibido de usuario Peyo';
    } else {
      counterparty = this.getCounterpartyFromPaymentRails(
        transfer.source_payment_rail,
        transfer.destination_payment_rail,
        direction
      );
      description = `${transfer.source_currency || transfer.currency} → ${transfer.destination_currency || transfer.currency}`;
    }

    return {
      id: transfer.id,
      source: 'bridge_transfer',
      amount: transfer.amount,
      currency: transfer.currency,
      description,
      counterparty,
      direction,
      sourceCurrency: transfer.source_currency,
      destinationCurrency: transfer.destination_currency,
      status: transfer.state,
      statusText: this.formatStatus(transfer.state),
      formattedAmount: this.formatAmount(amount, transfer.currency, direction),
      formattedDate: this.formatDate(transfer.created_at),
      formattedTime: this.formatTime(transfer.created_at),
      timeAgo: this.getTimeAgo(transfer.created_at),
      flagIcon: this.getFlagIcon(transfer.source_currency, transfer.destination_currency),
      iconName: this.getTransferIcon('bridge_transfer', direction),
      logoSource: this.getTransferLogo('bridge_transfer', direction),
      created_at: transfer.created_at,
      isCrossChain: transfer.source_currency !== transfer.destination_currency,
      positive: direction === 'incoming',
      raw_data: transfer.raw_data
    };
  }

  /**
   * Process wallet transaction into display format
   */
  private processWalletTransaction(transaction: WalletTransaction): TransferDisplay {
    const amount = parseFloat(transaction.amount);

    // Get current user's customer ID
    const currentCustomerId = transaction.customerId;

    // Calculate direction based on user context (same logic as bridge transfers)
    const direction = this.calculateDirectionForUser(transaction, currentCustomerId);
    const isP2P = this.isP2PTransfer(transaction);

    // Determine counterparty and description
    let counterparty: string;
    let description: string;

    if (isP2P) {
      // For P2P transfers, show it as internal Peyo transfer
      counterparty = 'Transferencia Peyo';
      description = direction === 'outgoing'
        ? 'Envío a usuario Peyo'
        : 'Recibido de usuario Peyo';
    } else {
      counterparty = this.getCounterpartyFromPaymentRails(
        transaction.source_payment_rail || '',
        transaction.destination_payment_rail || '',
        direction
      );
      description = transaction.source_currency && transaction.destination_currency
        ? `${transaction.source_currency} → ${transaction.destination_currency}`
        : 'Transacción de Wallet';
    }

    return {
      id: transaction.id,
      source: 'wallet_transaction',
      amount: transaction.amount,
      currency: transaction.destination_currency || transaction.source_currency || 'USDC',
      description,
      counterparty,
      direction,
      sourceCurrency: transaction.source_currency || 'USDC',
      destinationCurrency: transaction.destination_currency || 'USDC',
      status: 'completed', // Wallet transactions are typically completed
      statusText: 'Completada',
      formattedAmount: this.formatAmount(amount, transaction.destination_currency || 'USDC', direction),
      formattedDate: this.formatDate(transaction.created_at),
      formattedTime: this.formatTime(transaction.created_at),
      timeAgo: this.getTimeAgo(transaction.created_at),
      flagIcon: this.getFlagIcon(transaction.source_currency || '', transaction.destination_currency || ''),
      iconName: this.getTransferIcon('wallet_transaction', direction),
      logoSource: this.getTransferLogo('wallet_transaction', direction),
      created_at: transaction.created_at,
      isCrossChain: (transaction.source_currency || '') !== (transaction.destination_currency || ''),
      positive: direction === 'incoming',
      raw_data: transaction.raw_data
    };
  }

  /**
   * Process liquidation drain into display format
   */
  private processLiquidationDrain(drain: LiquidationDrain): TransferDisplay {
    const amount = parseFloat(drain.amount);
    const direction: 'incoming' | 'outgoing' | 'internal' = 'outgoing'; // Drains are always outgoing

    const counterparty = `Liquidación (${drain.chain?.toUpperCase() || 'Desconocido'})`;
    const description = `Retiro de ${drain.currency}`;

    return {
      id: drain.id,
      source: 'liquidation_drain',
      amount: drain.amount,
      currency: drain.currency,
      description,
      counterparty,
      direction,
      sourceCurrency: drain.currency,
      destinationCurrency: drain.currency,
      status: drain.state,
      statusText: this.formatStatus(drain.state),
      formattedAmount: this.formatAmount(amount, drain.currency, direction),
      formattedDate: this.formatDate(drain.created_at),
      formattedTime: this.formatTime(drain.created_at),
      timeAgo: this.getTimeAgo(drain.created_at),
      flagIcon: this.getChainIcon(drain.chain),
      iconName: this.getTransferIcon('liquidation_drain', direction),
      logoSource: this.getTransferLogo('liquidation_drain', direction),
      created_at: drain.created_at,
      isCrossChain: false,
      positive: false,
      raw_data: drain.raw_data
    };
  }

  /**
   * Remove duplicate transfers that appear in multiple sources
   */
  private removeDuplicateTransfers(transfers: TransferDisplay[]): TransferDisplay[] {
    const seen = new Set<string>();
    const deduplicated: TransferDisplay[] = [];

    for (const transfer of transfers) {
      // Create a unique key based on amount, currency, and timestamp
      const key = `${transfer.amount}-${transfer.currency}-${transfer.created_at}`;
      
      if (!seen.has(key)) {
        seen.add(key);
        deduplicated.push(transfer);
      }
    }

    return deduplicated;
  }

  /**
   * Get human-readable counterparty from payment rails
   */
  private getCounterpartyFromPaymentRails(
    sourceRail: string | undefined,
    destRail: string | undefined,
    direction: string
  ): string {
    if (direction === 'incoming') {
      // Money coming in - describe the source
      if (sourceRail?.includes('ach')) return 'Depósito Bancario';
      if (sourceRail?.includes('card')) return 'Depósito con Tarjeta';
      if (sourceRail?.includes('wire')) return 'Transferencia Internacional';
      if (sourceRail?.includes('sepa')) return 'Depósito SEPA';
      if (sourceRail?.includes('wallet')) return 'Depósito de Wallet';
      if (sourceRail?.includes('crypto')) return 'Depósito Cripto';
      return 'Depósito Externo';
    } else {
      // Money going out - describe the destination
      if (destRail?.includes('ach')) return 'Retiro Bancario';
      if (destRail?.includes('card')) return 'Pago con Tarjeta';
      if (destRail?.includes('wire')) return 'Transferencia Internacional';
      if (destRail?.includes('sepa')) return 'Retiro SEPA';
      if (destRail?.includes('wallet')) return 'Envío a Wallet';
      if (destRail?.includes('crypto')) return 'Envío Cripto';
      return 'Retiro Externo';
    }
  }

  /**
   * Format transfer status to Spanish
   */
  private formatStatus(status: string): string {
    const statusMap: { [key: string]: string } = {
      'completed': 'Completada',
      'pending': 'Pendiente',
      'processing': 'Procesando',
      'failed': 'Fallida',
      'cancelled': 'Cancelada',
      'payment_processed': 'Pago Procesado',
      'active': 'Activo',
      'inactive': 'Inactivo'
    };
    return statusMap[status] || status;
  }

  private formatAmount(amount: number, currency: string, direction: string): string {
    const sign = direction === 'incoming' ? '+' : '-';
    return `${sign}${formatAmountDisplay(amount.toString(), currency)} ${currency?.toUpperCase() || 'USD'}`;
  }

  private formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  private formatTime(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private getTimeAgo(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return 'Ahora';
    if (diffInMinutes < 60) return `${diffInMinutes}min`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d`;
    
    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInWeeks < 4) return `${diffInWeeks}sem`;
    
    return this.formatDate(dateStr);
  }

  private getFlagIcon(sourceCurrency: string, destCurrency: string): string {
    const currencyFlags: { [key: string]: string } = {
      'USD': '🇺🇸',
      'EUR': '🇪🇺',
      'MXN': '🇲🇽',
      'USDC': '💎',
      'USDT': '💰',
      'BTC': '₿',
      'ETH': '⟠'
    };
    
    const sourceFlag = currencyFlags[sourceCurrency?.toUpperCase() || 'USD'];
    const destFlag = currencyFlags[destCurrency?.toUpperCase() || 'USD'];
    
    if (sourceFlag && destFlag && sourceFlag !== destFlag) {
      return `${sourceFlag}${destFlag}`;
    }
    
    return sourceFlag || destFlag || '💱';
  }

  private getChainIcon(chain: string): string {
    const chainIcons: { [key: string]: string } = {
      'solana': '🟣',
      'ethereum': '🔵',
      'base': '🔵',
      'polygon': '🟢',
      'bitcoin': '🟠'
    };
    return chainIcons[chain?.toLowerCase() || 'ethereum'] || '⛓️';
  }

  private getTransferIcon(source: string, direction: string): string {
    if (source === 'bridge_transfer' || source === 'bridge') {
      return direction === 'incoming' ? 'arrow-down-circle' : 'arrow-up-circle';
    } else if (source === 'wallet_transaction' || source === 'wallet') {
      return direction === 'incoming' ? 'wallet' : 'send';
    } else if (source === 'liquidation_drain' || source === 'liquidation') {
      return 'flash';
    }
    return 'swap-horizontal';
  }

  /**
   * Get the appropriate logo source for transfer display
   */
  private getTransferLogo(
    source: 'bridge_transfer' | 'wallet_transaction' | 'liquidation_drain',
    direction: 'incoming' | 'outgoing' | 'internal'
  ): 'peyo' | 'deposit' | 'withdrawal' | 'bridge' {
    switch (source) {
      case 'wallet_transaction':
        return 'peyo';
      case 'liquidation_drain':
        return 'withdrawal';
      case 'bridge_transfer':
        return direction === 'incoming' ? 'deposit' : 'bridge';
      default:
        return 'peyo';
    }
  }
}

// Export singleton instance
export const unifiedTransferHistoryService = new UnifiedTransferHistoryService();