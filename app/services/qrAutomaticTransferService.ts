/**
 * QR Automatic Transfer Service
 * Handles Bridge.xyz transfers for paid QR codes
 * Integrates with Supabase Edge Functions for automatic processing
 */

import Constants from 'expo-constants';
import { supabase } from './supabaseClient';
import { getBridgeConfig, getBridgeApiUrlSync, getBridgeApiKeySync } from '../lib/bridge-config';

// Bridge.xyz configuration for QR payments
const BRIDGE_QR_CONFIG = {
  // TODO: Set these to your actual Peyo Pagos source wallet/customer
  // These should be environment variables in production
  sourceCustomerId: Constants.expoConfig?.extra?.PEYO_SOURCE_CUSTOMER_ID ||
                    process.env.PEYO_SOURCE_CUSTOMER_ID ||
                    'your-peyo-source-customer-id',
  sourceWalletId: Constants.expoConfig?.extra?.PEYO_SOURCE_WALLET_ID ||
                  process.env.PEYO_SOURCE_WALLET_ID ||
                  'your-peyo-source-wallet-id',
  // DEPRECATED: Bridge API configuration now fetched from backend
  get apiUrl() {
    return getBridgeApiUrlSync() || 'https://api.sandbox.bridge.xyz/v0';
  },
  get apiKey() {
    return getBridgeApiKeySync();
  },
};

interface QRTransferResult {
  success: boolean;
  transferId?: string;
  transactionId?: string;
  message?: string;
  error?: string;
}

interface PendingQRPayment {
  qr_id: string;
  qr_alias: string;
  user_id: string;
  wallet_id: string;
  usd_amount: number;
  bob_amount: number;
  bridge_customer_id?: string;
  bridge_wallet_id?: string;
}

class QRAutomaticTransferServiceClass {

  /**
   * Check a single QR payment status and process if paid
   */
  async checkAndProcessSingleQR(qrAlias: string): Promise<QRTransferResult> {
    try {
      console.log('🔍 Checking QR payment status:', qrAlias);

      const { data, error } = await supabase.functions.invoke('qr-payment-processor', {
        body: {
          action: 'check_single_qr',
          qrAlias,
        },
      });

      if (error) {
        console.error('❌ Error from Edge Function:', error);
        return {
          success: false,
          error: error.message || 'Edge Function error',
        };
      }

      if (!data?.success) {
        return {
          success: false,
          error: data?.error || 'QR check failed',
        };
      }

      console.log('✅ QR check result:', data);

      return {
        success: true,
        message: `QR ${qrAlias} status: ${data.status}`,
        transferId: data.bridge_transfer_id,
        transactionId: data.transaction_id,
      };

    } catch (error) {
      console.error('❌ Error in checkAndProcessSingleQR:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Process multiple pending QR payments in batch
   */
  async processPendingQRPayments(batchSize: number = 10): Promise<{
    success: boolean;
    processed: number;
    paid: number;
    expired: number;
    errors: number;
    details: any[];
    error?: string;
  }> {
    try {
      console.log('📦 Processing batch of pending QR payments, batch size:', batchSize);

      const { data, error } = await supabase.functions.invoke('qr-payment-processor', {
        body: {
          action: 'process_pending_qrs',
          batchSize,
        },
      });

      if (error) {
        console.error('❌ Error from Edge Function:', error);
        return {
          success: false,
          processed: 0,
          paid: 0,
          expired: 0,
          errors: 1,
          details: [],
          error: error.message || 'Edge Function error',
        };
      }

      if (!data?.success) {
        return {
          success: false,
          processed: 0,
          paid: 0,
          expired: 0,
          errors: 1,
          details: [],
          error: data?.error || 'Batch processing failed',
        };
      }

      console.log('✅ Batch processing result:', data.results);

      return {
        success: true,
        processed: data.results.processed,
        paid: data.results.paid,
        expired: data.results.expired,
        errors: data.results.errors,
        details: data.results.details,
      };

    } catch (error) {
      console.error('❌ Error in processPendingQRPayments:', error);
      return {
        success: false,
        processed: 0,
        paid: 0,
        expired: 0,
        errors: 1,
        details: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get pending QR payments for a user
   */
  async getUserPendingQRs(userId: string): Promise<{
    success: boolean;
    data?: PendingQRPayment[];
    error?: string;
  }> {
    try {
      const { data, error } = await supabase
        .from('qr_generation_logs')
        .select(`
          id,
          qr_alias,
          user_id,
          wallet_id,
          usd_amount,
          bob_amount,
          profiles!qr_generation_logs_user_id_fkey (
            bridge_customer_id
          ),
          wallets!qr_generation_logs_wallet_id_fkey (
            bridge_wallet_id
          )
        `)
        .eq('user_id', userId)
        .eq('status', 'PENDING')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Error fetching user pending QRs:', error);
        return {
          success: false,
          error: error.message,
        };
      }

      const pendingQRs = data?.map((qr: any) => ({
        qr_id: qr.id,
        qr_alias: qr.qr_alias,
        user_id: qr.user_id,
        wallet_id: qr.wallet_id,
        usd_amount: qr.usd_amount,
        bob_amount: qr.bob_amount,
        bridge_customer_id: qr.profiles?.bridge_customer_id,
        bridge_wallet_id: qr.wallets?.bridge_wallet_id,
      })) || [];

      return {
        success: true,
        data: pendingQRs,
      };

    } catch (error) {
      console.error('❌ Error in getUserPendingQRs:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Force check a specific QR payment for a user (manual refresh)
   */
  async forceCheckUserQR(userId: string, qrAlias: string): Promise<QRTransferResult> {
    try {
      // First verify the QR belongs to the user
      const { data: qrData, error: qrError } = await supabase
        .from('qr_generation_logs')
        .select('id, qr_alias, user_id, status')
        .eq('qr_alias', qrAlias)
        .eq('user_id', userId)
        .single();

      if (qrError || !qrData) {
        return {
          success: false,
          error: 'QR no encontrado o no pertenece al usuario',
        };
      }

      if (qrData.status !== 'PENDING') {
        return {
          success: false,
          error: `QR ya está en estado: ${qrData.status}`,
        };
      }

      // Process the QR
      return await this.checkAndProcessSingleQR(qrAlias);

    } catch (error) {
      console.error('❌ Error in forceCheckUserQR:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get QR payment analytics for monitoring
   */
  async getQRPaymentAnalytics(days: number = 30): Promise<{
    success: boolean;
    data?: any;
    error?: string;
  }> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase.rpc('get_qr_payment_analytics', {
        p_start_date: startDate.toISOString().split('T')[0],
        p_end_date: new Date().toISOString().split('T')[0],
      });

      if (error) {
        console.error('❌ Error fetching QR analytics:', error);
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        data: data?.[0] || {},
      };

    } catch (error) {
      console.error('❌ Error in getQRPaymentAnalytics:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Health check for the QR payment system
   */
  async healthCheck(): Promise<{
    healthy: boolean;
    edgeFunctionReachable: boolean;
    pendingQRsCount: number;
    bridgeConfigured: boolean;
    error?: string;
  }> {
    try {
      // Test Edge Function
      let edgeFunctionReachable = false;
      try {
        const { error } = await supabase.functions.invoke('qr-payment-processor', {
          body: { action: 'health_check' },
        });
        edgeFunctionReachable = !error;
      } catch {
        edgeFunctionReachable = false;
      }

      // Count pending QRs
      const { count: pendingCount } = await supabase
        .from('qr_generation_logs')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING')
        .gt('expires_at', new Date().toISOString());

      const pendingQRsCount = pendingCount || 0;

      // Check Bridge configuration
      const bridgeConfigured = !!(BRIDGE_QR_CONFIG.apiKey && 
                                  BRIDGE_QR_CONFIG.sourceCustomerId && 
                                  BRIDGE_QR_CONFIG.sourceWalletId);

      const healthy = edgeFunctionReachable && bridgeConfigured;

      return {
        healthy,
        edgeFunctionReachable,
        pendingQRsCount,
        bridgeConfigured,
      };

    } catch (error) {
      return {
        healthy: false,
        edgeFunctionReachable: false,
        pendingQRsCount: 0,
        bridgeConfigured: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get configuration info (for debugging/setup)
   */
  getConfiguration(): {
    bridgeApiUrl: string;
    hasApiKey: boolean;
    hasSourceCustomerId: boolean;
    hasSourceWalletId: boolean;
    isConfigured: boolean;
  } {
    return {
      bridgeApiUrl: BRIDGE_QR_CONFIG.apiUrl,
      hasApiKey: !!BRIDGE_QR_CONFIG.apiKey,
      hasSourceCustomerId: !!BRIDGE_QR_CONFIG.sourceCustomerId,
      hasSourceWalletId: !!BRIDGE_QR_CONFIG.sourceWalletId,
      isConfigured: !!(BRIDGE_QR_CONFIG.apiKey && 
                       BRIDGE_QR_CONFIG.sourceCustomerId && 
                       BRIDGE_QR_CONFIG.sourceWalletId),
    };
  }
}

// Export singleton instance
export const qrAutomaticTransferService = new QRAutomaticTransferServiceClass();