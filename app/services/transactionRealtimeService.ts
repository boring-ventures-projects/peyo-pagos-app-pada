import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { useWalletBalanceStore } from '../store/walletBalanceStore';
import { useTransferHistoryStore } from '../store/transferHistoryStore';

/**
 * Service for managing real-time subscriptions to the transactions table
 * Automatically updates the UI when new transactions are created or updated
 * 
 * OPTIMIZATIONS:
 * - Debouncing: Groups multiple rapid events into a single refresh (2 seconds)
 * - Sync Mode: Pauses updates during bulk syncs to prevent lag
 * - Batch Processing: Accumulates changes and applies them together
 * - Smart Refresh: Only refreshes if there are actual changes
 */
class TransactionRealtimeService {
  private channel: RealtimeChannel | null = null;
  private isSubscribed = false;
  
  // Debouncing configuration
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingRefresh = false;
  private lastRefreshTime = 0;
  private readonly DEBOUNCE_DELAY = 2000; // 2 seconds
  private readonly MIN_REFRESH_INTERVAL = 3000; // Minimum 3 seconds between refreshes
  
  // Sync mode flag (pauses realtime updates during bulk sync)
  private isSyncMode = false;
  private pendingCustomerIds = new Set<string>();
  
  // Event accumulator for batch processing
  private eventQueue: Array<{ type: string; transaction: any; timestamp: number }> = [];
  private readonly MAX_QUEUE_SIZE = 50; // Process in batches of 50

  /**
   * Subscribe to real-time updates for a specific customer's transactions
   */
  subscribeToCustomerTransactions(customerId: string): () => void {
    if (this.isSubscribed) {
      console.log('⚡ Already subscribed to transaction updates');
      return this.unsubscribe.bind(this);
    }

    console.log('⚡ Subscribing to real-time transaction updates for customer:', customerId);

    // Create a channel for this customer's transactions
    this.channel = supabase
      .channel(`customer-transactions-${customerId}`)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'transactions',
          filter: `customer_id=eq.${customerId}`,
        },
        (payload) => {
          console.log('⚡ Real-time transaction event:', payload.eventType, payload.new);
          this.handleTransactionChange(payload);
        }
      )
      .subscribe((status) => {
        console.log('⚡ Realtime subscription status:', status);
        if (status === 'SUBSCRIBED') {
          this.isSubscribed = true;
          console.log('✅ Successfully subscribed to transaction updates');
        } else if (status === 'CLOSED') {
          this.isSubscribed = false;
          console.log('❌ Transaction subscription closed');
        } else if (status === 'CHANNEL_ERROR') {
          this.isSubscribed = false;
          console.error('❌ Transaction subscription error');
        }
      });

    // Return unsubscribe function
    return this.unsubscribe.bind(this);
  }

  /**
   * Enable sync mode - pauses realtime updates to prevent lag during bulk sync
   */
  enableSyncMode(): void {
    console.log('🚫 Sync mode ENABLED - Pausing realtime updates');
    this.isSyncMode = true;
    this.pendingCustomerIds.clear();
  }

  /**
   * Disable sync mode - resumes realtime updates and processes pending refreshes
   */
  disableSyncMode(): void {
    console.log('✅ Sync mode DISABLED - Resuming realtime updates');
    this.isSyncMode = false;
    
    // Process any pending refreshes that accumulated during sync
    if (this.pendingCustomerIds.size > 0) {
      console.log(`🔄 Processing ${this.pendingCustomerIds.size} pending customer refreshes...`);
      this.pendingCustomerIds.forEach(customerId => {
        this.scheduleRefresh(customerId);
      });
      this.pendingCustomerIds.clear();
    }
  }

  /**
   * Handle real-time transaction changes with debouncing and sync mode awareness
   */
  private handleTransactionChange(payload: any) {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    // Add to event queue for tracking
    this.eventQueue.push({
      type: eventType,
      transaction: newRecord || oldRecord,
      timestamp: Date.now()
    });

    // Clean old events from queue
    if (this.eventQueue.length > this.MAX_QUEUE_SIZE) {
      this.eventQueue = this.eventQueue.slice(-this.MAX_QUEUE_SIZE);
    }

    // If in sync mode, just queue the customer ID for later refresh
    if (this.isSyncMode) {
      const customerId = (newRecord || oldRecord)?.customer_id;
      if (customerId) {
        this.pendingCustomerIds.add(customerId);
        console.log(`⏸️ [Sync Mode] Queued customer ${customerId} for later refresh`);
      }
      return; // Don't refresh now
    }

    switch (eventType) {
      case 'INSERT':
        console.log('⚡ New transaction created:', newRecord.id);
        this.handleNewTransaction(newRecord);
        break;

      case 'UPDATE':
        console.log('⚡ Transaction updated:', newRecord.id);
        this.handleTransactionUpdate(newRecord, oldRecord);
        break;

      case 'DELETE':
        console.log('⚡ Transaction deleted:', oldRecord.id);
        this.handleTransactionDelete(oldRecord);
        break;
    }
  }

  /**
   * Schedule a debounced refresh for a customer
   * Groups multiple rapid events into a single refresh
   */
  private scheduleRefresh(customerId: string): void {
    // Clear existing timer
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    // Mark that we have a pending refresh
    this.pendingRefresh = true;

    // Schedule new refresh after debounce delay
    this.debounceTimer = setTimeout(() => {
      this.executeRefresh(customerId);
    }, this.DEBOUNCE_DELAY);

    console.log(`⏱️ Scheduled refresh for customer ${customerId} (debounced ${this.DEBOUNCE_DELAY}ms)`);
  }

  /**
   * Execute the actual refresh (called after debounce delay)
   */
  private executeRefresh(customerId: string): void {
    const now = Date.now();
    const timeSinceLastRefresh = now - this.lastRefreshTime;

    // Enforce minimum refresh interval to prevent too frequent updates
    if (timeSinceLastRefresh < this.MIN_REFRESH_INTERVAL) {
      console.log(`⏸️ Skipping refresh (too soon: ${timeSinceLastRefresh}ms < ${this.MIN_REFRESH_INTERVAL}ms)`);
      // Reschedule for later
      this.debounceTimer = setTimeout(() => {
        this.executeRefresh(customerId);
      }, this.MIN_REFRESH_INTERVAL - timeSinceLastRefresh);
      return;
    }

    console.log(`🔄 Executing debounced refresh for customer ${customerId}`);
    console.log(`📊 Processed ${this.eventQueue.length} events in this batch`);

    this.lastRefreshTime = now;
    this.pendingRefresh = false;

    // Get stores
    const walletStore = useWalletBalanceStore.getState();
    const transferStore = useTransferHistoryStore.getState();

    // Refresh wallet balance (this includes transaction list)
    walletStore.refreshAll(customerId).catch((error) => {
      console.error('❌ Error refreshing wallet balance:', error);
    });

    // Also refresh transfer history store
    transferStore.loadUnifiedTransactionsFromBackend(customerId, 50).catch((error: any) => {
      console.error('❌ Error refreshing transfer history:', error);
    });

    // Clear event queue after processing
    this.eventQueue = [];
  }

  /**
   * Handle new transaction insertion with debouncing
   */
  private handleNewTransaction(transaction: any) {
    // Get customer ID from transaction
    const customerId = transaction.customer_id;
    
    if (!customerId) {
      console.error('❌ No customer_id in transaction, cannot refresh');
      return;
    }

    // Schedule debounced refresh instead of immediate refresh
    this.scheduleRefresh(customerId);

    // Show notification (optional)
    this.showTransactionNotification(transaction, 'new');
  }

  /**
   * Handle transaction update with debouncing
   */
  private handleTransactionUpdate(newTransaction: any, oldTransaction: any) {
    // Check if the state changed (e.g., from pending to completed)
    const stateChanged = newTransaction.state !== oldTransaction.state;
    const statusChanged = newTransaction.status !== oldTransaction.status;

    if (stateChanged || statusChanged) {
      console.log('🔄 Transaction status changed:', {
        id: newTransaction.id,
        oldState: oldTransaction.state,
        newState: newTransaction.state,
        oldStatus: oldTransaction.status,
        newStatus: newTransaction.status,
      });

      // Get customer ID from transaction
      const customerId = newTransaction.customer_id;
      
      if (!customerId) {
        console.error('❌ No customer_id in transaction update, cannot refresh');
        return;
      }

      // Schedule debounced refresh instead of immediate refresh
      this.scheduleRefresh(customerId);

      // Show notification for important state changes
      if (newTransaction.state === 'completed') {
        this.showTransactionNotification(newTransaction, 'completed');
      } else if (newTransaction.state === 'failed') {
        this.showTransactionNotification(newTransaction, 'failed');
      }
    }
  }

  /**
   * Handle transaction deletion with debouncing
   */
  private handleTransactionDelete(transaction: any) {
    console.log('🗑️ Transaction deleted, refreshing...');
    
    // Get customer ID from transaction
    const customerId = transaction.customer_id;
    
    if (!customerId) {
      console.error('❌ No customer_id in deleted transaction, cannot refresh');
      return;
    }
    
    // Schedule debounced refresh instead of immediate refresh
    this.scheduleRefresh(customerId);
  }

  /**
   * Show notification for transaction events (optional enhancement)
   */
  private showTransactionNotification(transaction: any, type: 'new' | 'completed' | 'failed') {
    // This could be enhanced with a toast notification library
    const messages = {
      new: `Nueva transacción: ${transaction.amount} ${transaction.currency?.toUpperCase()}`,
      completed: `Transacción completada: ${transaction.amount} ${transaction.currency?.toUpperCase()}`,
      failed: `Transacción fallida: ${transaction.amount} ${transaction.currency?.toUpperCase()}`,
    };

    console.log('🔔', messages[type]);
    
    // Future enhancement: Show toast notification
    // Toast.show({
    //   type: type === 'failed' ? 'error' : 'success',
    //   text1: messages[type],
    //   position: 'top',
    // });
  }

  /**
   * Unsubscribe from all transaction updates
   */
  unsubscribe(): void {
    if (this.channel) {
      console.log('⚡ Unsubscribing from transaction updates...');
      
      // Clear any pending timers
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
      
      supabase.removeChannel(this.channel);
      this.channel = null;
      this.isSubscribed = false;
      this.pendingRefresh = false;
      this.eventQueue = [];
      this.pendingCustomerIds.clear();
      
      console.log('✅ Unsubscribed from transaction updates');
    }
  }

  /**
   * Check if currently subscribed
   */
  getSubscriptionStatus(): boolean {
    return this.isSubscribed;
  }

  /**
   * Get service statistics for debugging
   */
  getStats() {
    return {
      isSubscribed: this.isSubscribed,
      isSyncMode: this.isSyncMode,
      pendingRefresh: this.pendingRefresh,
      eventQueueSize: this.eventQueue.length,
      pendingCustomers: this.pendingCustomerIds.size,
      lastRefreshTime: this.lastRefreshTime,
      timeSinceLastRefresh: Date.now() - this.lastRefreshTime,
    };
  }

  /**
   * Force an immediate refresh (bypass debouncing) - use sparingly
   */
  forceRefresh(customerId: string): void {
    console.log('⚡ Force refresh requested');
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.executeRefresh(customerId);
  }
}

// Export singleton instance
export const transactionRealtimeService = new TransactionRealtimeService();

