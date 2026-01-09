/**
 * Transfer State Polling Service
 *
 * Polls backend API to check for state updates on transfers.
 *
 * Strategy:
 * - Runs IMMEDIATELY when app starts
 * - Then checks every 2-3 minutes
 * - Queries ALL transfers that are NOT in 'payment_processed' state
 * - Updates are propagated via Supabase Realtime
 */

import { supabase } from './supabaseClient';

interface PendingTransfer {
  id: string;
  bridge_transaction_id: string;
  state: string;
  customer_id: string;
}

class TransferStatePollingService {
  private pollingInterval: ReturnType<typeof setInterval> | null = null;
  private isPolling = false;
  private pollIntervalMs = 2.5 * 60 * 1000; // 2.5 minutes (between 2-3 mins)
  private customerId: string | null = null;

  /**
   * Start polling for transfer state updates
   * Runs immediately, then every 2-3 minutes
   */
  async startPolling(customerId: string): Promise<void> {
    if (this.isPolling && this.customerId === customerId) {
      console.log('⏱️ Polling already active for this customer');
      return;
    }

    console.log('⏱️ Starting transfer state polling for customer:', customerId);
    this.isPolling = true;
    this.customerId = customerId;

    // ✅ Run IMMEDIATELY on start
    await this.pollTransferStates(customerId);

    // Then poll every 2-3 minutes
    this.pollingInterval = setInterval(() => {
      this.pollTransferStates(customerId);
    }, this.pollIntervalMs);
  }

  /**
   * Stop polling
   */
  stopPolling(): void {
    if (this.pollingInterval) {
      console.log('⏱️ Stopping transfer state polling');
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      this.isPolling = false;
      this.customerId = null;
    }
  }

  /**
   * Check and update transfer states (all except payment_processed)
   */
  private async pollTransferStates(customerId: string): Promise<void> {
    try {
      console.log('⏱️ Polling transfer states for customer:', customerId);

      // Get all transfers that are NOT payment_processed from Supabase
      const { data: pendingTransfers, error } = await supabase
        .from('transactions')
        .select('id, bridge_transaction_id, state, customer_id')
        .eq('customer_id', customerId)
        .neq('state', 'payment_processed')
        .order('createdAt', { ascending: false })
        .limit(50); // Check up to 50 most recent non-completed transfers

      if (error) {
        console.error('❌ Error fetching transfers to poll:', error);
        return;
      }

      if (!pendingTransfers || pendingTransfers.length === 0) {
        console.log('✅ No transfers to poll (all are payment_processed)');
        return;
      }

      console.log(`⏱️ Found ${pendingTransfers.length} transfers to check (excluding payment_processed)`);

      // Check each transfer in Bridge
      let updatedCount = 0;

      for (const transfer of pendingTransfers as PendingTransfer[]) {
        if (!transfer.bridge_transaction_id) {
          console.warn(`⚠️ Transfer ${transfer.id} has no bridge_transaction_id`);
          continue;
        }

        try {
          // Query Bridge API for current state
          const bridgeTransfer = await this.getBridgeTransferState(
            transfer.bridge_transaction_id
          );

          if (bridgeTransfer && bridgeTransfer.state !== transfer.state) {
            console.log(`🔄 State changed for transfer ${transfer.id}:`, {
              oldState: transfer.state,
              newState: bridgeTransfer.state,
              bridgeTransferId: transfer.bridge_transaction_id,
            });

            // Update the transaction in Supabase
            await this.updateTransactionState(transfer.id, bridgeTransfer);
            updatedCount++;
          }
        } catch (error) {
          console.error(`❌ Error checking transfer ${transfer.id}:`, error);
        }
      }

      if (updatedCount > 0) {
        console.log(`✅ Updated ${updatedCount} transfer(s)`);
      } else {
        console.log('✅ No state changes detected');
      }
    } catch (error) {
      console.error('❌ Error in pollTransferStates:', error);
    }
  }

  /**
   * Get transfer state from backend API
   */
  private async getBridgeTransferState(bridgeTransferId: string): Promise<any | null> {
    try {
      // Import backend API service
      const { backendApiService } = await import('./backendApiService');

      // Query backend API for transfer state
      const response = await backendApiService.getTransferById(bridgeTransferId);

      if (response.success && response.data) {
        return response.data;
      }

      console.warn(`⚠️ No data returned for transfer ${bridgeTransferId}`);
      return null;
    } catch (error) {
      console.error(`❌ Error fetching transfer ${bridgeTransferId}:`, error);
      return null;
    }
  }

  /**
   * Update transaction state in Supabase
   */
  private async updateTransactionState(
    transactionId: string,
    bridgeData: any
  ): Promise<void> {
    try {
      const now = new Date().toISOString();

      const updateData: any = {
        state: bridgeData.state,
        status: bridgeData.state,
        bridge_updated_at: bridgeData.updated_at || now,
        bridge_raw_data: bridgeData,
        updatedAt: now,
      };

      // Update receipt data if available
      if (bridgeData.receipt) {
        updateData.receipt_data = bridgeData.receipt;
        
        // Extract specific receipt fields
        if (bridgeData.receipt.gas_fee) {
          updateData.gas_fee = bridgeData.receipt.gas_fee;
        }
        if (bridgeData.receipt.exchange_fee) {
          updateData.exchange_fee = bridgeData.receipt.exchange_fee;
        }
        if (bridgeData.receipt.exchange_rate) {
          updateData.exchange_rate = bridgeData.receipt.exchange_rate;
        }
        if (bridgeData.receipt.final_amount) {
          updateData.final_amount = bridgeData.receipt.final_amount;
        }
        if (bridgeData.receipt.initial_amount) {
          updateData.initial_amount = bridgeData.receipt.initial_amount;
        }
        if (bridgeData.receipt.subtotal_amount) {
          updateData.subtotal_amount = bridgeData.receipt.subtotal_amount;
        }
        if (bridgeData.receipt.source_tx_hash) {
          updateData.deposit_tx_hash = bridgeData.receipt.source_tx_hash;
        }
        if (bridgeData.receipt.destination_tx_hash) {
          updateData.destination_tx_hash = bridgeData.receipt.destination_tx_hash;
        }
      }

      const { error } = await supabase
        .from('transactions')
        .update(updateData)
        .eq('id', transactionId);

      if (error) {
        console.error(`❌ Error updating transaction ${transactionId}:`, error);
      } else {
        console.log(`✅ Updated transaction ${transactionId} to state: ${bridgeData.state}`);
      }
    } catch (error) {
      console.error(`❌ Error in updateTransactionState for ${transactionId}:`, error);
    }
  }

  /**
   * Manually trigger a poll (useful for testing or pull-to-refresh)
   */
  async pollNow(customerId: string): Promise<void> {
    console.log('⏱️ Manual poll triggered');
    await this.pollTransferStates(customerId);
  }

  /**
   * Get polling status
   */
  getPollingStatus(): {
    isPolling: boolean;
    intervalMs: number;
    intervalMinutes: number;
    customerId: string | null;
  } {
    return {
      isPolling: this.isPolling,
      intervalMs: this.pollIntervalMs,
      intervalMinutes: this.pollIntervalMs / 60000,
      customerId: this.customerId,
    };
  }
}

// Export singleton instance
export const transferStatePollingService = new TransferStatePollingService();

