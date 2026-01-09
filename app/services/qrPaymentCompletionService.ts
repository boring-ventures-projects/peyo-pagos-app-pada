/**
 * QR Payment Completion Service
 * Handles Bridge transactions and Supabase records when QR payments are completed
 */

import { supabase } from './supabaseClient';
import { qrAnalyticsService } from './qrAnalyticsService';
import { getBridgeConfig, getBridgeApiUrlSync, getBridgeApiKeySync } from '../lib/bridge-config';
import { formatAmountDisplay } from '@/app/utils/formatters';

// Bridge API configuration
const BRIDGE_API_CONFIG = {
  // DEPRECATED: Base URL and API key now fetched from backend
  get baseUrl() {
    const url = getBridgeApiUrlSync();
    if (!url) {
      throw new Error('Bridge API URL not loaded. Ensure getBridgeConfig() is called during app initialization.');
    }
    return url;
  },
  get apiKey() {
    const key = getBridgeApiKeySync();
    if (!key) {
      throw new Error('Bridge API key not loaded. Ensure getBridgeConfig() is called during app initialization.');
    }
    return key;
  },
  onBehalfOf: 'cb3ecb21-b99b-4092-9c29-9e03af70c174',
  sourceWalletId: '89eaa38c-5249-4297-8659-7dbc6eb2eb53', // Bridge wallet for Bolivian deposits
};

export interface PaymentCompletionData {
  paymentId: string;
  userId: string;
  walletId: string;
  walletAddress: string;
  usdAmount: number;
  bobAmount: number;
  exchangeRate: number;
  alias: string;
  transactionId?: string;
  reference?: string;
  paidAt: string;
}

export interface BridgeTransferRequest {
  amount: string;
  on_behalf_of: string;
  source: {
    currency: 'usdc';
    payment_rail: 'bridge_wallet';
    bridge_wallet_id: string;
  };
  destination: {
    currency: 'usdc';
    payment_rail: 'solana';
    bridge_wallet_id: string;
  };
}

export interface BridgeTransferResponse {
  id: string;
  client_reference_id: string | null;
  state: string;
  on_behalf_of: string;
  currency: string;
  amount: string;
  developer_fee: string;
  source: {
    payment_rail: string;
    currency: string;
    bridge_wallet_id: string;
  };
  destination: {
    payment_rail: string;
    currency: string;
    to_address: string;
  };
  created_at: string;
  updated_at: string;
  receipt: {
    initial_amount: string;
    developer_fee: string;
    exchange_fee: string;
    subtotal_amount: string;
    gas_fee: string;
    final_amount: string;
  };
}

export interface SupabaseTransaction {
  id: string;
  user_id: string;
  wallet_id: string;
  bridge_transfer_id?: string;
  qr_payment_id: string;
  amount_usd: number;
  amount_bob: number;
  exchange_rate: number;
  status: 'pending' | 'completed' | 'failed';
  type: 'qr_deposit';
  metadata: {
    alias: string;
    sip_reference?: string;
    sip_transaction_id?: string;
    bridge_receipt?: any;
  };
  created_at: string;
  updated_at: string;
}

class QRPaymentCompletionServiceClass {
  
  /**
   * Process completed QR payment - Create Bridge transfer and Supabase transaction
   */
  async processPaymentCompletion(data: PaymentCompletionData): Promise<{
    success: boolean;
    bridgeTransferId?: string;
    supabaseTransactionId?: string;
    error?: string;
  }> {
    console.log('🎉 Processing QR payment completion:', data.paymentId);

    try {
      // Step 1: Create Bridge transfer
      const bridgeResult = await this.createBridgeTransfer(data);
      
      if (!bridgeResult.success || !bridgeResult.transferId) {
        console.error('❌ Bridge transfer failed:', bridgeResult.error);
        return {
          success: false,
          error: `Bridge transfer failed: ${bridgeResult.error}`,
        };
      }

      console.log('✅ Bridge transfer created:', bridgeResult.transferId);

      // Step 2: Create Supabase transaction record
      const supabaseResult = await this.createSupabaseTransaction(data, bridgeResult.transferId, bridgeResult.receipt);
      
      if (!supabaseResult.success || !supabaseResult.transactionId) {
        console.error('❌ Supabase transaction failed:', supabaseResult.error);
        // Note: Bridge transfer was successful, but we failed to record it
        // This should be logged for manual reconciliation
        return {
          success: false,
          bridgeTransferId: bridgeResult.transferId,
          error: `Supabase transaction failed: ${supabaseResult.error}`,
        };
      }

      console.log('✅ Supabase transaction created:', supabaseResult.transactionId);

      // Step 3: Track payment completion in analytics
      await qrAnalyticsService.trackQRPayment({
        alias: data.alias,
        userId: data.userId,
        walletId: data.walletId,
        usdAmount: data.usdAmount,
        bobAmount: data.bobAmount,
        paymentTimeMin: this.calculatePaymentTime(data.paidAt),
        paidAt: data.paidAt,
      });

      return {
        success: true,
        bridgeTransferId: bridgeResult.transferId,
        supabaseTransactionId: supabaseResult.transactionId,
      };

    } catch (error) {
      console.error('❌ Payment completion error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error during payment completion',
      };
    }
  }

  /**
   * Create Bridge transfer for the USDC deposit
   */
  private async createBridgeTransfer(data: PaymentCompletionData): Promise<{
    success: boolean;
    transferId?: string;
    receipt?: any;
    error?: string;
  }> {
    try {
      const transferRequest: BridgeTransferRequest = {
        amount: formatAmountDisplay(data.usdAmount.toString()),
        on_behalf_of: BRIDGE_API_CONFIG.onBehalfOf,
        source: {
          currency: 'usdc',
          payment_rail: 'bridge_wallet',
          bridge_wallet_id: BRIDGE_API_CONFIG.sourceWalletId,
        },
        destination: {
          currency: 'usdc',
          payment_rail: 'solana',
          bridge_wallet_id: data.walletId, // User's destination wallet
        },
      };

      console.log('🌉 Creating Bridge transfer:', transferRequest);

      const response = await fetch(`${BRIDGE_API_CONFIG.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'Api-Key': BRIDGE_API_CONFIG.apiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': `qr_${data.paymentId}_${Date.now()}`,
        },
        body: JSON.stringify(transferRequest),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Bridge API error response:', response.status, errorText);
        return {
          success: false,
          error: `Bridge API error: ${response.status} - ${errorText}`,
        };
      }

      const transferResponse: BridgeTransferResponse = await response.json();
      console.log('✅ Bridge transfer response:', transferResponse);

      return {
        success: true,
        transferId: transferResponse.id,
        receipt: transferResponse.receipt,
      };

    } catch (error) {
      console.error('❌ Bridge transfer error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Bridge transfer failed',
      };
    }
  }

  /**
   * Create transaction record in Supabase
   */
  private async createSupabaseTransaction(
    data: PaymentCompletionData, 
    bridgeTransferId: string,
    bridgeReceipt?: any
  ): Promise<{
    success: boolean;
    transactionId?: string;
    error?: string;
  }> {
    try {
      const transaction: Omit<SupabaseTransaction, 'id' | 'created_at' | 'updated_at'> = {
        user_id: data.userId,
        wallet_id: data.walletId,
        bridge_transfer_id: bridgeTransferId,
        qr_payment_id: data.paymentId,
        amount_usd: data.usdAmount,
        amount_bob: data.bobAmount,
        exchange_rate: data.exchangeRate,
        status: 'completed',
        type: 'qr_deposit',
        metadata: {
          alias: data.alias,
          sip_reference: data.reference,
          sip_transaction_id: data.transactionId,
          bridge_receipt: bridgeReceipt,
        },
      };

      console.log('💾 Creating Supabase transaction:', transaction);

      const { data: insertedTransaction, error } = await supabase
        .from('transactions')
        .insert([transaction])
        .select('id')
        .single();

      if (error) {
        console.error('❌ Supabase insert error:', error);
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        transactionId: insertedTransaction.id,
      };

    } catch (error) {
      console.error('❌ Supabase transaction error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Supabase transaction failed',
      };
    }
  }

  /**
   * Calculate payment time in minutes from QR creation to payment
   */
  private calculatePaymentTime(paidAt: string): number {
    try {
      const now = new Date().getTime();
      const paymentTime = new Date(paidAt).getTime();
      // Estimate QR creation time as 5 minutes before payment (max QR lifetime)
      const estimatedQRCreationTime = paymentTime - (5 * 60 * 1000);
      const paymentTimeMs = paymentTime - estimatedQRCreationTime;
      return Math.max(1, Math.round(paymentTimeMs / (60 * 1000))); // At least 1 minute
    } catch (error) {
      console.warn('⚠️ Error calculating payment time:', error);
      return 3; // Default 3 minutes
    }
  }

  /**
   * Health check for the completion service
   */
  async healthCheck(): Promise<{ healthy: boolean; error?: string }> {
    try {
      // Test Bridge API connectivity
      const response = await fetch(`${BRIDGE_API_CONFIG.baseUrl}/health`, {
        headers: {
          'Api-Key': BRIDGE_API_CONFIG.apiKey,
        },
      });

      if (!response.ok) {
        return {
          healthy: false,
          error: `Bridge API unhealthy: ${response.status}`,
        };
      }

      // Test Supabase connectivity
      const { error: supabaseError } = await supabase
        .from('transactions')
        .select('id')
        .limit(1);

      if (supabaseError) {
        return {
          healthy: false,
          error: `Supabase unhealthy: ${supabaseError.message}`,
        };
      }

      return { healthy: true };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Health check failed',
      };
    }
  }
}

// Export singleton instance
export const qrPaymentCompletionService = new QRPaymentCompletionServiceClass();