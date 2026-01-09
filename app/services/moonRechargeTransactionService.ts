/**
 * Moon Recharge Transaction Service
 * Handles recording Moon Reserve recharge transactions in Supabase
 */

import { supabaseAdmin } from './supabaseAdmin';

export interface MoonRechargeTransaction {
  id: string;
  createdAt: string;
  updatedAt: string;
  bridge_transaction_id: string;
  wallet_id: string;
  amount: string;
  developer_fee: string | null;
  customer_id: string;
  source_payment_rail: string | null;
  source_currency: string | null;
  destination_payment_rail: string | null;
  destination_currency: string | null;
  bridge_created_at: string;
  bridge_updated_at: string;
  bridge_raw_data: any;
}

export interface CreateRechargeTransactionRequest {
  userId: string;
  amount: number;
  currency: 'USDC' | 'USDT';
  blockchain: 'POLYGON' | 'ETHEREUM';
  invoiceId: string;
  walletAddress: string;
}

export interface CreateRechargeTransactionResponse {
  success: boolean;
  transaction?: MoonRechargeTransaction;
  error?: string;
}

class MoonRechargeTransactionService {
  
  /**
   * Create a new Moon Reserve recharge transaction record
   */
  async createRechargeTransaction(request: CreateRechargeTransactionRequest): Promise<CreateRechargeTransactionResponse> {
    try {
      console.log('💾 Creating Moon recharge transaction record:', request);

      // Get user's Bridge customer ID and wallet
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('bridgeCustomerId')
        .eq('userId', request.userId)
        .single();

      if (profileError || !profile?.bridgeCustomerId) {
        return {
          success: false,
          error: 'User Bridge customer ID not found',
        };
      }

      // Get user's wallet - we'll use the first available wallet
      const { data: wallet, error: walletError } = await supabaseAdmin
        .from('wallets')
        .select('id')
        .eq('customer_id', profile.bridgeCustomerId)
        .limit(1)
        .single();

      if (walletError || !wallet?.id) {
        return {
          success: false,
          error: 'User wallet not found',
        };
      }

      // Generate transaction ID
      const transactionId = `moon_recharge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const now = new Date().toISOString();

      // Create transaction record
      const transactionData: Omit<MoonRechargeTransaction, 'id'> = {
        createdAt: now,
        updatedAt: now,
        bridge_transaction_id: `MOON_${request.invoiceId}`, // Use invoice ID as bridge transaction ID
        wallet_id: wallet.id,
        amount: request.amount.toString(),
        developer_fee: null,
        customer_id: profile.bridgeCustomerId,
        source_payment_rail: 'crypto',
        source_currency: request.currency,
        destination_payment_rail: 'moon_reserve',
        destination_currency: 'USD',
        bridge_created_at: now,
        bridge_updated_at: now,
        bridge_raw_data: {
          type: 'moon_reserve_recharge',
          invoice_id: request.invoiceId,
          blockchain: request.blockchain,
          wallet_address: request.walletAddress,
          purpose: 'card_creation_funding',
          description: `Recarga de Moon Reserve para creación de tarjeta - ${request.amount} ${request.currency}`,
        },
      };

      const { data: transaction, error } = await supabaseAdmin
        .from('transactions')
        .insert([{ id: transactionId, ...transactionData }])
        .select()
        .single();

      if (error) {
        console.error('❌ Failed to create transaction record:', error);
        return {
          success: false,
          error: 'Failed to create transaction record',
        };
      }

      console.log('✅ Moon recharge transaction recorded:', transaction.id);

      return {
        success: true,
        transaction: transaction as MoonRechargeTransaction,
      };

    } catch (error) {
      console.error('❌ Error creating recharge transaction:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create transaction',
      };
    }
  }

  /**
   * Update transaction status after payment confirmation
   */
  async updateTransactionStatus(
    transactionId: string, 
    status: 'completed' | 'failed',
    paymentDetails?: any
  ): Promise<boolean> {
    try {
      console.log('🔄 Updating transaction status:', transactionId, status);

      const updateData: any = {
        updatedAt: new Date().toISOString(),
        bridge_updated_at: new Date().toISOString(),
      };

      if (paymentDetails) {
        updateData.bridge_raw_data = {
          ...updateData.bridge_raw_data,
          payment_status: status,
          payment_details: paymentDetails,
          completed_at: status === 'completed' ? new Date().toISOString() : null,
        };
      }

      const { error } = await supabaseAdmin
        .from('transactions')
        .update(updateData)
        .eq('id', transactionId);

      if (error) {
        console.error('❌ Failed to update transaction:', error);
        return false;
      }

      console.log('✅ Transaction status updated:', status);
      return true;

    } catch (error) {
      console.error('❌ Error updating transaction:', error);
      return false;
    }
  }

  /**
   * Get recharge transactions for a user
   */
  async getUserRechargeTransactions(userId: string): Promise<MoonRechargeTransaction[]> {
    try {
      // Get user's Bridge customer ID
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('bridgeCustomerId')
        .eq('userId', userId)
        .single();

      if (!profile?.bridgeCustomerId) {
        return [];
      }

      const { data: transactions, error } = await supabaseAdmin
        .from('transactions')
        .select('*')
        .eq('customer_id', profile.bridgeCustomerId)
        .eq('destination_payment_rail', 'moon_reserve')
        .order('createdAt', { ascending: false });

      if (error) {
        console.error('❌ Failed to get recharge transactions:', error);
        return [];
      }

      return transactions as MoonRechargeTransaction[];

    } catch (error) {
      console.error('❌ Error getting recharge transactions:', error);
      return [];
    }
  }
}

// Export singleton instance
export const moonRechargeTransactionService = new MoonRechargeTransactionService();