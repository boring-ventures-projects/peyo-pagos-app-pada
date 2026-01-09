/**
 * Automatic Card Recharge Service
 * Handles automated card recharge through Bridge -> Moon Reserve -> Card
 */

import { supabase } from './supabaseClient';
import { supabaseAdmin } from './supabaseAdmin';
import { moonInvoiceService } from './moonInvoiceService';
import { cryptoTransferService } from './cryptoTransferService';
import { BridgeTransferRequest } from '../types/TransferTypes';

export interface CardRechargeTransaction {
  id: string;
  profile_id: string;
  card_id: string;
  wallet_id: string;
  amount: number;
  currency: string;
  moon_invoice_id: string;
  bridge_wallet_id: string;
  bridge_transaction_id?: string;
  polygon_address: string;
  crypto_amount_owed?: string;
  crypto_amount_paid?: string;
  status: 'pending_payment' | 'processing' | 'completed' | 'failed' | 'expired' | 'cancelled';
  moon_invoice_status?: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  expired_at?: string;
  error_code?: string;
  error_message?: string;
  retry_count: number;
  description?: string;
  metadata?: any;
}

export interface InitiateRechargeRequest {
  userId: string;
  profileId: string;
  cardId: string;
  walletId: string;
  bridgeWalletId: string;
  amount: number;
  currency?: 'USDC' | 'USDT';
  description?: string;
}

export interface InitiateRechargeResponse {
  success: boolean;
  transaction?: CardRechargeTransaction;
  invoiceId?: string;
  polygonAddress?: string;
  cryptoAmount?: string;
  error?: string;
}

export interface TransferToMoonRequest {
  rechargeTransactionId: string;
  bridgeCustomerId: string;
  fromWalletId: string;
  toAddress: string;
  amount: number;
  currency: 'USDC' | 'USDT';
}

export interface TransferToMoonResponse {
  success: boolean;
  bridgeTransferId?: string;
  error?: string;
}

class AutomaticCardRechargeService {

  /**
   * Initiate a card recharge process
   * 1. Create Moon invoice
   * 2. Store recharge transaction
   * 3. Return payment details for user confirmation
   */
  async initiateRecharge(request: InitiateRechargeRequest): Promise<InitiateRechargeResponse> {
    try {
      console.log('💳 Initiating automatic card recharge:', request);

      // Validate input - Moon API requires minimum $5
      if (request.amount < 5 || request.amount > 10000) {
        return {
          success: false,
          error: 'El monto debe estar entre $5 y $10,000'
        };
      }

      // Check if card exists and belongs to profile
      const { data: cardData, error: cardError } = await supabase
        .from('cards')
        .select('id, moon_card_id, profile_id')
        .eq('id', request.cardId)
        .eq('profile_id', request.profileId)
        .single();

      if (cardError || !cardData) {
        return {
          success: false,
          error: 'Tarjeta no encontrada o no pertenece al usuario'
        };
      }

      // Check if wallet exists and belongs to profile
      const { data: walletData, error: walletError } = await supabase
        .from('wallets')
        .select('id, bridge_wallet_id, address, chain')
        .eq('id', request.walletId)
        .eq('profile_id', request.profileId)
        .single();

      if (walletError || !walletData) {
        return {
          success: false,
          error: 'Billetera no encontrada'
        };
      }

      if (walletData.bridge_wallet_id !== request.bridgeWalletId) {
        return {
          success: false,
          error: 'ID de billetera Bridge no coincide'
        };
      }

      // Create Moon invoice for the recharge
      console.log('💳 Creating Moon invoice...');
      const invoiceResult = await moonInvoiceService.createInvoice({
        creditPurchaseAmount: request.amount,
        currency: request.currency || 'USDC',
        blockchain: 'POLYGON', // Always use Polygon for automatic recharges
      });

      if (!invoiceResult.success || !invoiceResult.invoice) {
        return {
          success: false,
          error: invoiceResult.error || 'Failed to create Moon invoice'
        };
      }

      const invoice = invoiceResult.invoice;

      // Create recharge transaction record
      const rechargeData = {
        profile_id: request.profileId,
        card_id: request.cardId,
        wallet_id: request.walletId,
        amount: request.amount,
        currency: request.currency || 'USDC',
        moon_invoice_id: invoice.id,
        bridge_wallet_id: request.bridgeWalletId,
        polygon_address: invoice.address,
        crypto_amount_owed: invoice.cryptoAmountOwed,
        status: 'pending_payment' as const,
        description: request.description || `Recarga automática de tarjeta - $${request.amount}`,
        metadata: {
          wallet_chain: walletData.chain,
          wallet_address: walletData.address,
          moon_invoice_data: invoice,
          initiated_by: request.userId,
        }
      };

      const { data: transaction, error: transactionError } = await supabaseAdmin
        .from('card_recharge_transactions')
        .insert([rechargeData])
        .select()
        .single();

      if (transactionError || !transaction) {
        console.error('❌ Failed to create recharge transaction:', transactionError);
        return {
          success: false,
          error: 'Failed to create recharge transaction'
        };
      }

      console.log('✅ Recharge transaction created:', transaction.id);

      return {
        success: true,
        transaction: transaction as CardRechargeTransaction,
        invoiceId: invoice.id,
        polygonAddress: invoice.address,
        cryptoAmount: invoice.cryptoAmountOwed,
      };

    } catch (error) {
      console.error('❌ Error initiating card recharge:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Execute the Bridge transfer to Moon Reserve address
   * This is called after user confirms the recharge
   */
  async executeTransferToMoon(request: TransferToMoonRequest): Promise<TransferToMoonResponse> {
    try {
      console.log('💳 Executing Bridge transfer to Moon:', request);

      // Get recharge transaction
      const { data: rechargeTransaction, error: rechargeError } = await supabaseAdmin
        .from('card_recharge_transactions')
        .select('*')
        .eq('id', request.rechargeTransactionId)
        .single();

      if (rechargeError || !rechargeTransaction) {
        return {
          success: false,
          error: 'Recharge transaction not found'
        };
      }

      if (rechargeTransaction.status !== 'pending_payment') {
        return {
          success: false,
          error: `Transaction is not in pending_payment status: ${rechargeTransaction.status}`
        };
      }

      // Update status to processing
      await supabaseAdmin
        .from('card_recharge_transactions')
        .update({
          status: 'processing',
          updated_at: new Date().toISOString()
        })
        .eq('id', request.rechargeTransactionId);

      // Create Bridge transfer to Polygon address
      const transferRequest: BridgeTransferRequest = {
        on_behalf_of: request.bridgeCustomerId,
        source: {
          bridge_wallet_id: request.fromWalletId,
          payment_rail: 'bridge_wallet' as any,
          currency: request.currency.toLowerCase() as any,
        },
        destination: {
          to_address: request.toAddress,
          payment_rail: 'polygon' as any,
          currency: request.currency.toLowerCase() as any,
        },
        amount: request.amount.toString(),
        description: `Automatic card recharge - Transfer to Moon Reserve`,
        metadata: {
          type: 'automatic_card_recharge',
          recharge_transaction_id: request.rechargeTransactionId,
          moon_invoice_id: rechargeTransaction.moon_invoice_id,
          card_id: rechargeTransaction.card_id,
        },
      };

      console.log('🌉 Creating Bridge transfer:', transferRequest);

      const transferResult = await cryptoTransferService.createTransfer(transferRequest);

      if (!transferResult.success || !transferResult.data) {
        console.error('❌ Bridge transfer failed:', transferResult.error);
        
        // Update transaction status to failed
        await supabaseAdmin
          .from('card_recharge_transactions')
          .update({
            status: 'failed',
            error_message: transferResult.error || 'Bridge transfer failed',
            updated_at: new Date().toISOString()
          })
          .eq('id', request.rechargeTransactionId);

        return {
          success: false,
          error: transferResult.error || 'Bridge transfer failed'
        };
      }

      const bridgeTransfer = transferResult.data;

      // Update recharge transaction with Bridge transfer ID
      await supabaseAdmin
        .from('card_recharge_transactions')
        .update({
          bridge_transaction_id: bridgeTransfer.id,
          updated_at: new Date().toISOString(),
          metadata: {
            ...rechargeTransaction.metadata,
            bridge_transfer_data: bridgeTransfer,
          }
        })
        .eq('id', request.rechargeTransactionId);

      console.log('✅ Bridge transfer created:', bridgeTransfer.id);

      return {
        success: true,
        bridgeTransferId: bridgeTransfer.id,
      };

    } catch (error) {
      console.error('❌ Error executing transfer to Moon:', error);
      
      // Update transaction status to failed
      await supabaseAdmin
        .from('card_recharge_transactions')
        .update({
          status: 'failed',
          error_message: error instanceof Error ? error.message : 'Unknown error',
          updated_at: new Date().toISOString()
        })
        .eq('id', request.rechargeTransactionId);

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get recharge transactions for a user
   */
  async getUserRechargeTransactions(userId: string): Promise<{
    success: boolean;
    transactions?: CardRechargeTransaction[];
    error?: string;
  }> {
    try {
      // Get user's profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .single();

      if (profileError || !profile) {
        return {
          success: false,
          error: 'User profile not found'
        };
      }

      const { data: transactions, error } = await supabase
        .from('card_recharge_transactions')
        .select(`
          *,
          cards (
            moon_card_id,
            balance,
            available_balance
          ),
          wallets (
            address,
            chain,
            wallet_name
          )
        `)
        .eq('profile_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) {
        return {
          success: false,
          error: 'Failed to fetch recharge transactions'
        };
      }

      return {
        success: true,
        transactions: transactions as any[]
      };

    } catch (error) {
      console.error('❌ Error getting user recharge transactions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Cancel a pending recharge transaction
   */
  async cancelRecharge(rechargeId: string, userId: string): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      // Get user's profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .single();

      if (profileError || !profile) {
        return {
          success: false,
          error: 'User profile not found'
        };
      }

      // Cancel the recharge using the SQL function
      const { data, error } = await supabaseAdmin
        .rpc('cancel_card_recharge', { recharge_id: rechargeId });

      if (error) {
        return {
          success: false,
          error: 'Failed to cancel recharge'
        };
      }

      return {
        success: data === true,
        error: data === false ? 'Recharge not found or cannot be cancelled' : undefined
      };

    } catch (error) {
      console.error('❌ Error cancelling recharge:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get recharge statistics for a user
   */
  async getRechargeStats(userId: string): Promise<{
    success: boolean;
    stats?: {
      total_recharges: number;
      completed_recharges: number;
      pending_recharges: number;
      failed_recharges: number;
      total_amount: number;
      completed_amount: number;
    };
    error?: string;
  }> {
    try {
      // Get user's profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .single();

      if (profileError || !profile) {
        return {
          success: false,
          error: 'User profile not found'
        };
      }

      // Get stats using the SQL function
      const { data, error } = await supabase
        .rpc('get_card_recharge_stats', { profile_id_param: profile.id });

      if (error || !data || data.length === 0) {
        return {
          success: false,
          error: 'Failed to get recharge stats'
        };
      }

      return {
        success: true,
        stats: {
          total_recharges: parseInt(data[0].total_recharges),
          completed_recharges: parseInt(data[0].completed_recharges),
          pending_recharges: parseInt(data[0].pending_recharges),
          failed_recharges: parseInt(data[0].failed_recharges),
          total_amount: parseFloat(data[0].total_amount),
          completed_amount: parseFloat(data[0].completed_amount),
        }
      };

    } catch (error) {
      console.error('❌ Error getting recharge stats:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

// Export singleton instance
export const automaticCardRechargeService = new AutomaticCardRechargeService();