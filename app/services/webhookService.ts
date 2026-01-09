/**
 * Webhook Service
 * Handles incoming webhook notifications from SIP payment system
 * Processes payment confirmations and updates Peyo Pagos user accounts
 */

import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { qrPaymentService } from './qrPaymentService';
import { supabase } from './supabaseClient';
import { analyticsService } from './analyticsService';
import {
  QRPaymentWebhookPayload,
  QRPaymentWebhookResponse,
} from '../types/QRPaymentTypes';
import {
  SIPWebhookPayload,
  SIPWebhookResponse,
  SIPTransactionStatus,
} from '../types/SIPTypes';

// Webhook configuration
const WEBHOOK_CONFIG = {
  maxRetries: 3,
  retryDelay: 2000,
  signatureHeader: 'X-SIP-Signature',
  timestampTolerance: 300000, // 5 minutes
  queueTimeout: 30000, // 30 seconds
};

// Storage keys
const WEBHOOK_STORAGE_KEYS = {
  PROCESSED_WEBHOOKS: 'processed_webhooks',
  FAILED_WEBHOOKS: 'failed_webhooks',
  WEBHOOK_ANALYTICS: 'webhook_analytics',
};

interface WebhookAnalytics {
  totalReceived: number;
  totalProcessed: number;
  totalFailed: number;
  averageProcessingTime: number;
  lastProcessedAt: number;
  errorsByType: Record<string, number>;
}

interface ProcessedWebhook {
  id: string;
  alias: string;
  status: SIPTransactionStatus;
  processedAt: number;
  processingTime: number;
}

class WebhookServiceClass {
  private processingQueue: Map<string, Promise<any>> = new Map();
  private analytics: WebhookAnalytics = {
    totalReceived: 0,
    totalProcessed: 0,
    totalFailed: 0,
    averageProcessingTime: 0,
    lastProcessedAt: 0,
    errorsByType: {},
  };

  constructor() {
    this.loadAnalytics();
  }

  /**
   * Process incoming SIP webhook
   */
  async processSIPWebhook(
    payload: SIPWebhookPayload,
    signature?: string,
    timestamp?: string
  ): Promise<SIPWebhookResponse> {
    const startTime = Date.now();
    const webhookId = `sip_${payload.alias}_${payload.timestamp}`;

    console.log('📨 Processing SIP webhook:', {
      alias: payload.alias,
      status: payload.estado,
      amount: payload.montoPagado,
      transactionId: payload.transaccionId,
    });

    try {
      // Update analytics
      this.analytics.totalReceived++;

      // Validate webhook
      const validation = await this.validateSIPWebhook(payload, signature, timestamp);
      if (!validation.valid) {
        console.warn('⚠️ Webhook validation failed:', validation.reason);
        this.analytics.totalFailed++;
        this.updateErrorAnalytics('VALIDATION_ERROR');
        await this.saveAnalytics();

        return {
          success: false,
          message: validation.reason || 'Webhook validation failed',
          processed: false,
          timestamp: Date.now(),
        };
      }

      // Check for duplicate processing
      const isDuplicate = await this.checkDuplicateWebhook(webhookId);
      if (isDuplicate) {
        console.log('ℹ️ Webhook already processed, ignoring duplicate:', webhookId);
        return {
          success: true,
          message: 'Webhook already processed',
          processed: true,
          timestamp: Date.now(),
        };
      }

      // Prevent concurrent processing of same webhook
      if (this.processingQueue.has(webhookId)) {
        console.log('⏳ Webhook currently being processed, waiting:', webhookId);
        await this.processingQueue.get(webhookId);
        return {
          success: true,
          message: 'Webhook processed by concurrent request',
          processed: true,
          timestamp: Date.now(),
        };
      }

      // Start processing
      const processingPromise = this.processSIPWebhookInternal(payload, webhookId, startTime);
      this.processingQueue.set(webhookId, processingPromise);

      try {
        const result = await processingPromise;
        this.processingQueue.delete(webhookId);
        return result;
      } catch (error) {
        this.processingQueue.delete(webhookId);
        throw error;
      }

    } catch (error) {
      console.error('❌ Webhook processing error:', error);
      this.analytics.totalFailed++;
      this.updateErrorAnalytics('PROCESSING_ERROR');
      await this.saveAnalytics();
      await this.logFailedWebhook(payload, error);

      return {
        success: false,
        message: error instanceof Error ? error.message : 'Webhook processing failed',
        processed: false,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Internal webhook processing
   */
  private async processSIPWebhookInternal(
    payload: SIPWebhookPayload,
    webhookId: string,
    startTime: number
  ): Promise<SIPWebhookResponse> {
    
    // Convert SIP webhook to QR payment webhook format
    const qrWebhookPayload: QRPaymentWebhookPayload = {
      paymentId: '', // Will be set by qrPaymentService
      alias: payload.alias,
      status: payload.estado,
      amountPaid: payload.montoPagado,
      transactionId: payload.transaccionId,
      paidAt: payload.fechaPago,
      reference: payload.referencia,
      bank: payload.banco,
      timestamp: payload.timestamp,
      signature: payload.signature || '',
    };

    // Process with QR payment service
    const qrResult = await qrPaymentService.processWebhook(qrWebhookPayload);
    if (!qrResult.success) {
      throw new Error(`QR payment processing failed: ${qrResult.message}`);
    }

    // Additional Peyo Pagos specific processing
    await this.processPeyoPagosWebhook(payload, qrResult.paymentId);

    // Mark webhook as processed
    await this.markWebhookProcessed(webhookId, payload.alias, payload.estado, startTime);

    // Update analytics
    const processingTime = Date.now() - startTime;
    this.analytics.totalProcessed++;
    this.analytics.lastProcessedAt = Date.now();
    this.analytics.averageProcessingTime = 
      (this.analytics.averageProcessingTime * (this.analytics.totalProcessed - 1) + processingTime) / 
      this.analytics.totalProcessed;
    await this.saveAnalytics();

    console.log(`✅ Webhook processed successfully in ${processingTime}ms:`, webhookId);

    return {
      success: true,
      message: 'Webhook processed successfully',
      processed: true,
      timestamp: Date.now(),
    };
  }

  /**
   * Process Peyo Pagos specific webhook actions
   */
  private async processPeyoPagosWebhook(
    payload: SIPWebhookPayload,
    paymentId: string
  ): Promise<void> {
    try {
      console.log('💼 Processing Peyo Pagos webhook actions for payment:', paymentId);

      if (payload.estado === 'PAGADO') {
        // Payment successful - credit user account and handle settlement
        await this.handleSuccessfulPayment(payload, paymentId);
        
        // Track payment completion event
        await this.trackPaymentEvent(payload, 'PAYMENT_COMPLETED');
        
        // Send notification to user
        await this.sendPaymentNotification(payload, 'PAYMENT_SUCCESS');
        
        // Process internal settlement
        await this.processInternalSettlement(payload, paymentId);
        
      } else if (payload.estado === 'VENCIDO') {
        // Payment expired
        await this.handleExpiredPayment(payload, paymentId);
        await this.trackPaymentEvent(payload, 'PAYMENT_EXPIRED');
        await this.sendPaymentNotification(payload, 'PAYMENT_EXPIRED');
        
      } else if (payload.estado === 'CANCELADO') {
        // Payment cancelled
        await this.handleCancelledPayment(payload, paymentId);
        await this.trackPaymentEvent(payload, 'PAYMENT_CANCELLED');
        
      } else if (payload.estado === 'ERROR') {
        // Payment error
        await this.handlePaymentError(payload, paymentId);
        await this.trackPaymentEvent(payload, 'PAYMENT_ERROR');
        await this.sendPaymentNotification(payload, 'PAYMENT_ERROR');
      }

    } catch (error) {
      console.error('❌ Peyo Pagos webhook processing error:', error);
      // Don't throw - webhook was received and basic processing succeeded
      await this.logPeyoPagosError(payload, paymentId, error);
    }
  }

  /**
   * Handle successful payment
   */
  private async handleSuccessfulPayment(
    payload: SIPWebhookPayload,
    paymentId: string
  ): Promise<void> {
    try {
      console.log('💰 Processing successful payment:', {
        paymentId,
        amount: payload.montoPagado,
        transactionId: payload.transaccionId,
      });

      // Get payment details from QR payment service
      const paymentStatus = await qrPaymentService.getPaymentStatus(paymentId);
      if (!paymentStatus.success || !paymentStatus.payment) {
        console.warn('⚠️ Could not get payment details for crediting:', paymentId);
        return;
      }

      const payment = paymentStatus.payment;

      // Credit user account in Supabase
      const creditResult = await this.creditUserAccount(
        payment.userId,
        payment.usdAmount,
        payment.bobAmount,
        payload.transaccionId
      );

      if (!creditResult.success) {
        console.error('❌ Failed to credit user account:', creditResult.error);
        throw new Error(`Account crediting failed: ${creditResult.error}`);
      }

      console.log('✅ User account credited successfully');

    } catch (error) {
      console.error('❌ Error handling successful payment:', error);
      throw error;
    }
  }

  /**
   * Credit user account in Supabase
   */
  private async creditUserAccount(
    userId: string,
    usdAmount: number,
    bobAmount: number,
    transactionId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // This would integrate with your Supabase user balance/wallet system
      // For now, we'll create a transaction record

      const { error } = await supabase
        .from('qr_payment_transactions')
        .insert({
          user_id: userId,
          usd_amount: usdAmount,
          bob_amount: bobAmount,
          transaction_id: transactionId,
          status: 'completed',
          credited_at: new Date().toISOString(),
          payment_method: 'qr_sip',
        });

      if (error) {
        console.error('❌ Supabase insert error:', error);
        return { success: false, error: error.message };
      }

      return { success: true };

    } catch (error) {
      console.error('❌ Account crediting error:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Process internal settlement
   */
  private async processInternalSettlement(
    payload: SIPWebhookPayload,
    paymentId: string
  ): Promise<void> {
    try {
      console.log('🏦 Processing internal settlement for payment:', paymentId);

      // This would handle:
      // 1. Recording the BOB received from customer
      // 2. Converting to USD in internal systems
      // 3. Updating liquidity pools
      // 4. Handling regulatory reporting

      // For now, just log the settlement
      console.log('💱 Settlement processed:', {
        bobReceived: payload.montoPagado,
        transactionId: payload.transaccionId,
        reference: payload.referencia,
        bank: payload.banco,
      });

    } catch (error) {
      console.error('❌ Settlement processing error:', error);
      // Don't throw - settlement can be processed later
    }
  }

  /**
   * Handle expired payment
   */
  private async handleExpiredPayment(
    payload: SIPWebhookPayload,
    paymentId: string
  ): Promise<void> {
    console.log('⏰ Processing expired payment:', paymentId);
    // Clean up expired payment data, notify user if needed
  }

  /**
   * Handle cancelled payment
   */
  private async handleCancelledPayment(
    payload: SIPWebhookPayload,
    paymentId: string
  ): Promise<void> {
    console.log('❌ Processing cancelled payment:', paymentId);
    // Handle cancelled payment cleanup
  }

  /**
   * Handle payment error
   */
  private async handlePaymentError(
    payload: SIPWebhookPayload,
    paymentId: string
  ): Promise<void> {
    console.error('💥 Processing payment error:', paymentId);
    // Log error details, potentially retry or escalate
  }

  /**
   * Track payment event
   */
  private async trackPaymentEvent(
    payload: SIPWebhookPayload,
    eventType: string
  ): Promise<void> {
    try {
      // This would integrate with your analytics service
      await analyticsService.trackEvent('qr_payment_webhook', {
        event_type: eventType,
        alias: payload.alias,
        amount: payload.montoPagado,
        transaction_id: payload.transaccionId,
        timestamp: payload.timestamp,
      });
    } catch (error) {
      console.warn('⚠️ Analytics tracking error:', error);
    }
  }

  /**
   * Send payment notification
   */
  private async sendPaymentNotification(
    payload: SIPWebhookPayload,
    notificationType: string
  ): Promise<void> {
    try {
      console.log('📱 Sending payment notification:', notificationType);
      // This would integrate with your notification service
      // Send push notification, SMS, or email to user
    } catch (error) {
      console.warn('⚠️ Notification sending error:', error);
    }
  }

  /**
   * Validate SIP webhook
   */
  private async validateSIPWebhook(
    payload: SIPWebhookPayload,
    signature?: string,
    timestamp?: string
  ): Promise<{ valid: boolean; reason?: string }> {
    
    // Basic payload validation
    if (!payload.alias || !payload.estado || !payload.montoPagado) {
      return { valid: false, reason: 'Missing required webhook fields' };
    }

    // Timestamp validation (if provided)
    if (timestamp) {
      const webhookTime = parseInt(timestamp) * 1000; // Convert to milliseconds
      const now = Date.now();
      const timeDiff = Math.abs(now - webhookTime);
      
      if (timeDiff > WEBHOOK_CONFIG.timestampTolerance) {
        return { valid: false, reason: 'Webhook timestamp too old or too far in future' };
      }
    }

    // Signature validation (if provided)
    if (signature) {
      const isValidSignature = await this.validateWebhookSignature(payload, signature);
      if (!isValidSignature) {
        return { valid: false, reason: 'Invalid webhook signature' };
      }
    }

    return { valid: true };
  }

  /**
   * Validate webhook signature
   */
  private async validateWebhookSignature(
    payload: SIPWebhookPayload,
    signature: string
  ): Promise<boolean> {
    try {
      // This would implement proper HMAC signature validation
      // using your webhook secret key
      console.log('🔒 Validating webhook signature for:', payload.alias);
      return true; // Placeholder - implement actual validation
    } catch (error) {
      console.error('❌ Signature validation error:', error);
      return false;
    }
  }

  /**
   * Check for duplicate webhook
   */
  private async checkDuplicateWebhook(webhookId: string): Promise<boolean> {
    try {
      const processed = await queuedAsyncStorage.getItem(WEBHOOK_STORAGE_KEYS.PROCESSED_WEBHOOKS);
      if (!processed) return false;
      
      const processedWebhooks: ProcessedWebhook[] = JSON.parse(processed);
      return processedWebhooks.some(w => w.id === webhookId);
    } catch (error) {
      console.warn('⚠️ Error checking duplicate webhook:', error);
      return false;
    }
  }

  /**
   * Mark webhook as processed
   */
  private async markWebhookProcessed(
    webhookId: string,
    alias: string,
    status: SIPTransactionStatus,
    startTime: number
  ): Promise<void> {
    try {
      const processed = await queuedAsyncStorage.getItem(WEBHOOK_STORAGE_KEYS.PROCESSED_WEBHOOKS);
      const processedWebhooks: ProcessedWebhook[] = processed ? JSON.parse(processed) : [];
      
      processedWebhooks.push({
        id: webhookId,
        alias,
        status,
        processedAt: Date.now(),
        processingTime: Date.now() - startTime,
      });

      // Keep only last 500 processed webhooks
      if (processedWebhooks.length > 500) {
        processedWebhooks.splice(0, processedWebhooks.length - 500);
      }

      await queuedAsyncStorage.setItem(
        WEBHOOK_STORAGE_KEYS.PROCESSED_WEBHOOKS,
        JSON.stringify(processedWebhooks)
      );
    } catch (error) {
      console.warn('⚠️ Error marking webhook as processed:', error);
    }
  }

  /**
   * Log failed webhook
   */
  private async logFailedWebhook(payload: SIPWebhookPayload, error: any): Promise<void> {
    try {
      const failed = await queuedAsyncStorage.getItem(WEBHOOK_STORAGE_KEYS.FAILED_WEBHOOKS);
      const failedWebhooks = failed ? JSON.parse(failed) : [];
      
      failedWebhooks.push({
        payload,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      });

      // Keep only last 100 failed webhooks
      if (failedWebhooks.length > 100) {
        failedWebhooks.splice(0, failedWebhooks.length - 100);
      }

      await queuedAsyncStorage.setItem(
        WEBHOOK_STORAGE_KEYS.FAILED_WEBHOOKS,
        JSON.stringify(failedWebhooks)
      );
    } catch (storageError) {
      console.warn('⚠️ Error logging failed webhook:', storageError);
    }
  }

  /**
   * Log Peyo Pagos processing error
   */
  private async logPeyoPagosError(
    payload: SIPWebhookPayload,
    paymentId: string,
    error: any
  ): Promise<void> {
    console.error('📋 Logging Peyo Pagos processing error:', {
      paymentId,
      alias: payload.alias,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: Date.now(),
    });
  }

  /**
   * Update error analytics
   */
  private updateErrorAnalytics(errorType: string): void {
    if (!this.analytics.errorsByType[errorType]) {
      this.analytics.errorsByType[errorType] = 0;
    }
    this.analytics.errorsByType[errorType]++;
  }

  /**
   * Save analytics
   */
  private async saveAnalytics(): Promise<void> {
    try {
      await queuedAsyncStorage.setItem(
        WEBHOOK_STORAGE_KEYS.WEBHOOK_ANALYTICS,
        JSON.stringify(this.analytics)
      );
    } catch (error) {
      console.warn('⚠️ Error saving webhook analytics:', error);
    }
  }

  /**
   * Load analytics
   */
  private async loadAnalytics(): Promise<void> {
    try {
      const saved = await queuedAsyncStorage.getItem(WEBHOOK_STORAGE_KEYS.WEBHOOK_ANALYTICS);
      if (saved) {
        this.analytics = { ...this.analytics, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.warn('⚠️ Error loading webhook analytics:', error);
    }
  }

  /**
   * Get webhook analytics
   */
  getAnalytics(): WebhookAnalytics {
    return { ...this.analytics };
  }

  /**
   * Get processed webhooks
   */
  async getProcessedWebhooks(limit: number = 50): Promise<ProcessedWebhook[]> {
    try {
      const processed = await queuedAsyncStorage.getItem(WEBHOOK_STORAGE_KEYS.PROCESSED_WEBHOOKS);
      if (!processed) return [];
      
      const processedWebhooks: ProcessedWebhook[] = JSON.parse(processed);
      return processedWebhooks
        .sort((a, b) => b.processedAt - a.processedAt)
        .slice(0, limit);
    } catch (error) {
      console.warn('⚠️ Error getting processed webhooks:', error);
      return [];
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{
    healthy: boolean;
    totalProcessed: number;
    successRate: number;
    averageProcessingTime: number;
    lastProcessedAge: number;
  }> {
    const successRate = this.analytics.totalReceived > 0 
      ? (this.analytics.totalProcessed / this.analytics.totalReceived) * 100 
      : 100;

    const lastProcessedAge = this.analytics.lastProcessedAt > 0 
      ? Date.now() - this.analytics.lastProcessedAt 
      : Infinity;

    return {
      healthy: successRate > 90 && this.analytics.averageProcessingTime < 10000, // 10 seconds max
      totalProcessed: this.analytics.totalProcessed,
      successRate,
      averageProcessingTime: this.analytics.averageProcessingTime,
      lastProcessedAge,
    };
  }
}

// Export singleton instance
export const webhookService = new WebhookServiceClass();