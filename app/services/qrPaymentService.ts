/**
 * QR Payment Service
 * Orchestrates the complete Binance P2P + SIP QR payment flow
 * Combines exchange rate fetching with QR generation for seamless payments
 */

import {
  BOBCalculationRequest,
  BOBCalculationResponse,
  QRCodeGenerationRequest,
  QRCodeGenerationResponse,
  QRPaymentAnalytics,
  QRPaymentCancelResponse,
  QRPaymentConfig,
  QRPaymentFlowData,
  QRPaymentHistoryResponse,
  QRPaymentRequest,
  QRPaymentResponse,
  QRPaymentStatus,
  QRPaymentStatusResponse,
  QRPaymentWebhookPayload,
  QRPaymentWebhookResponse,
} from '../types/QRPaymentTypes';
import { ExchangeRateResult } from '../types/BinanceTypes';
import { SIPQRGenerationRequest } from '../types/SIPTypes';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { binanceP2PService } from './binanceP2PService';
import { qrAnalyticsService } from './qrAnalyticsService';
import { qrPaymentCompletionService } from './qrPaymentCompletionService';
import { sipService } from './sipService';
import { supabase } from './supabaseClient';

// Configuration
const QR_PAYMENT_CONFIG: QRPaymentConfig = {
  // App-defined limits: Binance is used only for exchange rate, not for min/max
  usdAmountLimits: {
    min: 1,
    max: 1000000, // effectively no max for our use case
  },
  bobAmountLimits: {
    min: 1,
    max: 100000000, // sufficiently high ceiling
  },
  expirationLimits: {
    minHours: 1,
    maxHours: 48,
    defaultHours: 24,
  },
  rateCacheDuration: 300000, // 5 minutes
  aliasSettings: {
    prefix: 'PEYO',
    length: 20,
    includeTimestamp: true,
  },
  retrySettings: {
    maxRetries: 3,
    retryDelay: 2000,
    exponentialBackoff: true,
  },
};

// Storage keys
const STORAGE_KEYS = {
  PAYMENT_HISTORY: 'qr_payment_history',
  ANALYTICS: 'qr_payment_analytics',
  ACTIVE_PAYMENTS: 'qr_active_payments',
};

class QRPaymentServiceClass {
  private analytics: QRPaymentAnalytics = {
    totalPayments: 0,
    successfulPayments: 0,
    totalUSDAmount: 0,
    totalBOBAmount: 0,
    averageExchangeRate: 0,
    averagePaymentTime: 0,
    lastPaymentAt: null,
    conversionRate: 0,
    errorCount: 0,
    mostUsedAmounts: [],
  };

  constructor() {
    this.loadAnalytics();
  }

  /**
   * Initiate complete payment flow: get rate + generate QR
   */
  async initiatePayment(request: QRPaymentRequest): Promise<QRPaymentResponse> {
    const paymentId = this.generatePaymentId();
    const startTime = Date.now();

    console.log('🚀 Initiating QR payment flow:', {
      paymentId,
      usdAmount: request.usdAmount,
      userId: request.userId,
    });

    try {
      // Validate request
      const validation = this.validatePaymentRequest(request);
      if (!validation.valid) {
        return {
          success: false,
          error: validation.error,
          errorCode: 'VALIDATION_ERROR',
        };
      }

      // Step 1: Get exchange rate from Binance P2P
      console.log('📈 Step 1: Fetching USD/BOB exchange rate...');
      
      let finalBobAmount: number;
      let exchangeRate: number;
      let rateInfo: ExchangeRateResult | undefined;
      
      // If the user provided the original BOB amount, use it directly to avoid conversion precision issues
      if (request.bobAmount !== undefined && request.bobAmount > 0) {
        console.log(`📊 Using original BOB amount from user: ${request.bobAmount} BOB`);
        finalBobAmount = request.bobAmount;
        // Calculate the implied exchange rate for display purposes
        exchangeRate = request.bobAmount / request.usdAmount;
        console.log(`📈 Implied exchange rate: ${exchangeRate} BOB/USD`);
        rateInfo = undefined; // No external rate info when using user's amount
      } else {
        // Fall back to calculating BOB from USD
        const rateResult = await this.calculateBOBAmount({
          usdAmount: request.usdAmount,
          userId: request.userId,
        });

        if (!rateResult.success || !rateResult.bobAmount || !rateResult.exchangeRate) {
          return {
            success: false,
            error: rateResult.error || 'Failed to get exchange rate',
            errorCode: 'EXCHANGE_RATE_ERROR',
          };
        }
        
        finalBobAmount = rateResult.bobAmount;
        exchangeRate = rateResult.exchangeRate;
        rateInfo = rateResult.rateInfo;
        console.log(`✅ Exchange rate: ${exchangeRate} BOB/USD`);
      }

      console.log(`💰 Final amounts: $${request.usdAmount} USD = ${finalBobAmount} BOB`);

      // Step 2: Generate unique identifiers for QR
      const alias = this.generatePaymentAlias(request.userId);
      const transferId = this.generateTransferId();
      
      // Step 3: Generate professional description with Peyo branding
      const currentDate = new Date().toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      const currentTime = new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit'
      });
      
      const professionalDescription = request.description || 
        `PEYO PAGOS - Transferencia ${transferId}\n` +
        `Monto: $${request.usdAmount} USD\n` +
        `Fecha: ${currentDate} - ${currentTime}\n` +
        `Procesado por Peyo Pagos Bolivia`;
      
      // Step 4: Generate QR code with SIP
      console.log('🎯 Step 3: Generating SIP QR code...');
      const qrResult = await this.generateQRCode({
        bobAmount: finalBobAmount,
        alias,
        description: professionalDescription,
        expirationHours: request.expirationHours || QR_PAYMENT_CONFIG.expirationLimits.defaultHours,
      });

      if (!qrResult.success || !qrResult.qrImageData) {
        return {
          success: false,
          error: qrResult.error || 'Failed to generate QR code',
          errorCode: 'QR_GENERATION_ERROR',
        };
      }

      console.log('✅ QR code generated successfully');
      console.log('🔍 Raw QR Result:', {
        success: qrResult.success,
        hasQrContent: !!qrResult.qrContent,
        qrContentLength: qrResult.qrContent ? qrResult.qrContent.length : 0,
        qrContentIsEmpty: qrResult.qrContent === '',
        hasQrImageData: !!qrResult.qrImageData,
        qrImageDataLength: qrResult.qrImageData ? qrResult.qrImageData.length : 0,
        qrImageDataPreview: qrResult.qrImageData ? qrResult.qrImageData.substring(0, 50) + '...' : 'none',
      });

      // Step 5: Create payment flow data with enhanced metadata

      const paymentFlow: QRPaymentFlowData = {
        id: paymentId,
        userId: request.userId,
        usdAmount: request.usdAmount,
        bobAmount: finalBobAmount,
        exchangeRate: exchangeRate,
        alias,
        qrContent: qrResult.qrContent || '',
        qrImageData: qrResult.qrImageData,
        status: 'PENDING_PAYMENT',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        expiresAt: qrResult.expiresAt || new Date(Date.now() + (24 * 60 * 60 * 1000)).toISOString(),
        metadata: {
          transferId,
          exchangeRateSource: 'binance_p2p',
          binanceOffersUsed: rateInfo?.offersUsed || 0,
          sipAlias: alias,
          walletId: request.walletId,
          walletName: request.walletName,
          walletAddress: request.walletAddress,
          walletChain: 'solana', // Default chain, could be determined from wallet
          description: professionalDescription,
          generatedAt: new Date().toISOString(),
          expirationHours: request.expirationHours || QR_PAYMENT_CONFIG.expirationLimits.defaultHours,
        },
      };

      // Step 5: Store payment data
      await this.storePaymentFlow(paymentFlow);
      await this.addToHistory(paymentFlow);

      // Step 6: Update analytics
      await this.updateAnalytics(paymentFlow, startTime);

      // Step 7: Track QR generation in analytics with enhanced data
      await qrAnalyticsService.trackQRGeneration({
        userId: request.userId,
        walletId: paymentFlow.metadata.walletId || 'unknown',
        usdAmount: request.usdAmount,
        bobAmount: finalBobAmount,
        exchangeRate: exchangeRate,
        qrAlias: alias,
        transferId,
        description: professionalDescription,
        walletAddress: request.walletAddress || 'unknown',
        walletName: request.walletName,
        expirationHours: request.expirationHours || QR_PAYMENT_CONFIG.expirationLimits.defaultHours,
        generatedAt: paymentFlow.metadata.generatedAt || new Date().toISOString(),
        createdAt: paymentFlow.createdAt,
      });

      // Step 8: Create initial QR transaction in database
      try {
        // Get user's Bridge customer ID from KYC profiles
        const { data: kycProfile } = await supabase
          .from('kyc_profiles')
          .select('bridge_customer_id')
          .eq('profile_id', request.userId)
          .single();

        if (kycProfile?.bridge_customer_id) {
          console.log('🗃️ Creating initial QR transaction in database...');
          
          const { data: transactionId, error: txError } = await supabase.rpc('create_initial_qr_transaction', {
            p_qr_id: transferId,
            p_customer_id: kycProfile.bridge_customer_id,
            p_wallet_id: request.walletId,
            p_usd_amount: request.usdAmount,
            p_bob_amount: finalBobAmount,
            p_exchange_rate: exchangeRate,
            p_qr_alias: alias,
            p_wallet_address: request.walletAddress || 'unknown'
          });

          if (txError) {
            console.error('❌ Error creating initial QR transaction:', txError);
          } else {
            console.log('✅ Initial QR transaction created:', transactionId);
            // Store transaction ID in payment flow metadata
            paymentFlow.metadata.transactionId = transactionId;
          }
        } else {
          console.warn('⚠️ No Bridge customer ID found for user, skipping transaction creation');
        }
      } catch (error) {
        console.error('❌ Error creating initial QR transaction:', error);
        // Don't fail the entire payment flow if transaction creation fails
      }

      console.log('🎉 QR payment flow initiated successfully:', paymentId);

      return {
        success: true,
        paymentFlow,
      };

    } catch (error) {
      console.error('❌ QR payment initiation error:', error);
      this.analytics.errorCount++;
      await this.saveAnalytics();

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Payment initiation failed',
        errorCode: 'SYSTEM_ERROR',
      };
    }
  }

  /**
   * Calculate BOB amount from USD using Binance P2P rates
   */
  async calculateBOBAmount(request: BOBCalculationRequest): Promise<BOBCalculationResponse> {
    try {
      console.log('💱 Calculating BOB amount for USD:', request.usdAmount);

      const rateResult = await binanceP2PService.getExchangeRate(
        request.usdAmount,
        'BOB',
        request.forceRefresh || false
      );

      if (!rateResult.success || !rateResult.rate) {
        return {
          success: false,
          usdAmount: request.usdAmount,
          error: rateResult.error || 'Failed to get exchange rate',
        };
      }

      const bobAmount = Math.round(request.usdAmount * rateResult.rate * 100) / 100; // Round to 2 decimals

      return {
        success: true,
        usdAmount: request.usdAmount,
        bobAmount,
        exchangeRate: rateResult.rate,
        rateInfo: rateResult,
      };

    } catch (error) {
      console.error('❌ BOB calculation error:', error);
      return {
        success: false,
        usdAmount: request.usdAmount,
        error: error instanceof Error ? error.message : 'Calculation failed',
      };
    }
  }

  /**
   * Generate QR code using SIP service
   */
  async generateQRCode(request: QRCodeGenerationRequest): Promise<QRCodeGenerationResponse> {
    try {
      console.log('🎯 Generating QR code for BOB amount:', request.bobAmount);

      const sipRequest: SIPQRGenerationRequest = {
        montoTotal: request.bobAmount,
        glosa: request.description,
        alias: request.alias,
        fechaVencimiento: request.expirationHours 
          ? new Date(Date.now() + (request.expirationHours * 60 * 60 * 1000)).toISOString()
          : undefined,
        tipoQr: 'UNICO',
        moneda: 'BOB',
      };

      const sipResult = await sipService.generateQR(sipRequest);

      if (!sipResult.success) {
        return {
          success: false,
          error: sipResult.error || 'QR generation failed',
        };
      }

      // SIP returns the QR as a base64 image in qrContent field
      // We need to move it to qrImageData and leave qrContent empty
      console.log('🔍 QR generation result:', {
        hasQrContent: !!sipResult.qrContent,
        qrContentLength: sipResult.qrContent ? sipResult.qrContent.length : 0,
        isImage: sipResult.isImage,
      });

      return {
        success: true,
        qrContent: '', // Always empty for SIP QR codes (they come as images)
        qrImageData: sipResult.qrContent || '', // The base64 image from SIP
        alias: request.alias,
        expiresAt: sipResult.fechaVencimiento,
      };

    } catch (error) {
      console.error('❌ QR code generation error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'QR code generation failed',
      };
    }
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(paymentId: string): Promise<QRPaymentStatusResponse> {
    try {
      console.log('🔍 Getting payment status:', paymentId);

      const payment = await this.getStoredPaymentFlow(paymentId);
      if (!payment) {
        return {
          success: false,
          error: 'Payment not found',
        };
      }

      // Check with SIP for latest status
      const sipStatus = await sipService.checkTransactionStatus(payment.alias);
      if (sipStatus.success && sipStatus.estado) {
        // Update payment status based on SIP response
        const updatedStatus = this.mapSIPStatusToPaymentStatus(sipStatus.estado);
        if (updatedStatus !== payment.status) {
          payment.status = updatedStatus;
          payment.updatedAt = new Date().toISOString();
          
          if (updatedStatus === 'PAID') {
            payment.paidAt = sipStatus.fechaPago || new Date().toISOString();
            payment.transactionId = sipStatus.transaccionId;
            payment.reference = sipStatus.referencia;
          }

          await this.storePaymentFlow(payment);
        }
      }

      return {
        success: true,
        payment,
      };

    } catch (error) {
      console.error('❌ Payment status error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Status check failed',
      };
    }
  }

  /**
   * Cancel payment
   */
  async cancelPayment(paymentId: string): Promise<QRPaymentCancelResponse> {
    try {
      console.log('❌ Cancelling payment:', paymentId);

      const payment = await this.getStoredPaymentFlow(paymentId);
      if (!payment) {
        return {
          success: false,
          paymentId,
          cancelled: false,
          error: 'Payment not found',
        };
      }

      if (payment.status === 'PAID') {
        return {
          success: false,
          paymentId,
          cancelled: false,
          error: 'Cannot cancel paid payment',
        };
      }

      // Disable QR with SIP
      const sipResult = await sipService.disableQR(payment.alias);
      if (!sipResult.success) {
        console.warn('⚠️ Failed to disable QR with SIP, but marking as cancelled locally');
      }

      // Update payment status
      payment.status = 'CANCELLED';
      payment.updatedAt = new Date().toISOString();
      await this.storePaymentFlow(payment);

      return {
        success: true,
        paymentId,
        cancelled: true,
      };

    } catch (error) {
      console.error('❌ Payment cancellation error:', error);
      return {
        success: false,
        paymentId,
        cancelled: false,
        error: error instanceof Error ? error.message : 'Cancellation failed',
      };
    }
  }

  /**
   * Process webhook from SIP
   */
  async processWebhook(payload: QRPaymentWebhookPayload): Promise<QRPaymentWebhookResponse> {
    try {
      console.log('📨 Processing QR payment webhook:', payload.alias);

      // Find payment by alias
      const historyResult = await this.getPaymentHistory();
      const payment = historyResult.payments?.find((p: any) => p.alias === payload.alias);

      if (!payment) {
        return {
          success: false,
          processed: false,
          paymentId: '',
          message: 'Payment not found for alias: ' + payload.alias,
          timestamp: Date.now(),
        };
      }

      // Update payment status
      const updatedStatus = this.mapSIPStatusToPaymentStatus(payload.status);
      payment.status = updatedStatus;
      payment.updatedAt = new Date().toISOString();

      if (updatedStatus === 'PAID') {
        payment.paidAt = payload.paidAt;
        payment.transactionId = payload.transactionId;
        payment.reference = payload.reference;
        
        // Process payment completion - Create Bridge transfer and Supabase transaction
        const completionResult = await qrPaymentCompletionService.processPaymentCompletion({
          paymentId: payment.id,
          userId: payment.userId,
          walletId: payment.metadata.walletId || 'unknown',
          walletAddress: payment.metadata.walletAddress || 'unknown',
          usdAmount: payment.usdAmount,
          bobAmount: payment.bobAmount,
          exchangeRate: payment.exchangeRate,
          alias: payment.alias,
          transactionId: payload.transactionId,
          reference: payload.reference,
          paidAt: payload.paidAt || new Date().toISOString(),
        });

        if (completionResult.success) {
          console.log('✅ Payment completion processed successfully:', completionResult);
          // Store the Bridge transfer ID in payment metadata for reference
          if (completionResult.bridgeTransferId) {
            payment.metadata = {
              ...payment.metadata,
              bridgeTransferId: completionResult.bridgeTransferId,
              supabaseTransactionId: completionResult.supabaseTransactionId,
            };
          }
        } else {
          console.error('❌ Payment completion failed:', completionResult.error);
          // Log this for manual processing but don't fail the webhook
          // The payment was successful from SIP perspective
        }
        
        // Update analytics for successful payment
        this.analytics.successfulPayments++;
        if (payment.createdAt && payment.paidAt) {
          const paymentTime = (new Date(payment.paidAt).getTime() - new Date(payment.createdAt).getTime()) / 1000;
          this.analytics.averagePaymentTime = 
            (this.analytics.averagePaymentTime * (this.analytics.successfulPayments - 1) + paymentTime) / 
            this.analytics.successfulPayments;
        }
        
        this.analytics.conversionRate = 
          (this.analytics.successfulPayments / this.analytics.totalPayments) * 100;
        
        await this.saveAnalytics();
      }

      await this.storePaymentFlow(payment);

      // Process webhook with SIP service
      const sipPayload = {
        alias: payload.alias,
        estado: 'PAGADO' as any,
        montoTotal: payload.amountPaid,
        montoPagado: payload.amountPaid,
        transaccionId: payload.transactionId || payment.id,
        fechaPago: new Date().toISOString(),
        timestamp: Date.now(),
      };
      await sipService.processWebhook(sipPayload);

      return {
        success: true,
        processed: true,
        paymentId: payment.id,
        message: 'Webhook processed successfully',
        timestamp: Date.now(),
      };

    } catch (error) {
      console.error('❌ Webhook processing error:', error);
      return {
        success: false,
        processed: false,
        paymentId: '',
        message: error instanceof Error ? error.message : 'Webhook processing failed',
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Check if user has active QR payments
   */
  async hasActiveQRPayment(userId: string): Promise<{ hasActive: boolean; activePayment?: QRPaymentFlowData; error?: string }> {
    try {
      console.log('🔍 Checking for active QR payments for user:', userId);
      
      const history = await this.getStoredPaymentHistory();
      
      // Find active payments for user (PENDING_PAYMENT status and not expired)
      const now = new Date().getTime();
      const activePayment = history.find(payment => 
        payment.userId === userId &&
        payment.status === 'PENDING_PAYMENT' &&
        new Date(payment.expiresAt).getTime() > now
      );
      
      if (activePayment) {
        console.log('⚠️ Found active QR payment:', {
          paymentId: activePayment.id,
          alias: activePayment.alias,
          usdAmount: activePayment.usdAmount,
          expiresAt: activePayment.expiresAt
        });
        
        return {
          hasActive: true,
          activePayment
        };
      }
      
      console.log('✅ No active QR payments found for user');
      return { hasActive: false };
      
    } catch (error) {
      console.error('❌ Error checking active QR payments:', error);
      return {
        hasActive: false,
        error: error instanceof Error ? error.message : 'Failed to check active payments'
      };
    }
  }

  /**
   * Get payment history for a user
   */
  async getPaymentHistory(userId?: string, limit: number = 50): Promise<QRPaymentHistoryResponse> {
    try {
      const allPayments = await this.getStoredPaymentHistory();
      
      let payments = userId 
        ? allPayments.filter(p => p.userId === userId)
        : allPayments;

      // Sort by creation date (newest first) and limit
      payments = payments
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, limit);

      return {
        success: true,
        payments,
        total: payments.length,
      };

    } catch (error) {
      console.error('❌ Payment history error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get payment history',
      };
    }
  }

  // Private helper methods

  private validatePaymentRequest(request: QRPaymentRequest): { valid: boolean; error?: string } {
    if (!request.userId) {
      return { valid: false, error: 'User ID is required' };
    }

    if (!request.usdAmount || request.usdAmount <= 0) {
      return { valid: false, error: 'USD amount must be greater than 0' };
    }

    if (request.usdAmount < QR_PAYMENT_CONFIG.usdAmountLimits.min) {
      return { 
        valid: false, 
        error: `USD amount must be at least $${QR_PAYMENT_CONFIG.usdAmountLimits.min}` 
      };
    }

    if (request.usdAmount > QR_PAYMENT_CONFIG.usdAmountLimits.max) {
      return { 
        valid: false, 
        error: `USD amount cannot exceed $${QR_PAYMENT_CONFIG.usdAmountLimits.max}` 
      };
    }

    if (request.expirationHours) {
      if (request.expirationHours < QR_PAYMENT_CONFIG.expirationLimits.minHours) {
        return { 
          valid: false, 
          error: `Expiration must be at least ${QR_PAYMENT_CONFIG.expirationLimits.minHours} hours` 
        };
      }

      if (request.expirationHours > QR_PAYMENT_CONFIG.expirationLimits.maxHours) {
        return { 
          valid: false, 
          error: `Expiration cannot exceed ${QR_PAYMENT_CONFIG.expirationLimits.maxHours} hours` 
        };
      }
    }

    return { valid: true };
  }

  private generatePaymentId(): string {
    return `qr_payment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generatePaymentAlias(userId: string): string {
    const now = new Date();
    
    // Format date as YYYYMMDD
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    
    // Format time as HHMMSS
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
    
    // Get user suffix (last 4 characters of user ID)
    const userSuffix = userId.slice(-4).toUpperCase();
    
    // Generate random suffix for uniqueness
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    
    // Professional format: PEYO-YYYYMMDD-HHMMSS-XXXX-RRRR
    return `PEYO-${dateStr}-${timeStr}-${userSuffix}-${random}`;
  }

  private generateTransferId(): string {
    const now = new Date();
    
    // Format: PEY-YYYYMMDD-HHMMSS-XXXXX
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    
    return `PEY-${dateStr}-${timeStr}-${random}`;
  }

  private mapSIPStatusToPaymentStatus(sipStatus: string): QRPaymentStatus {
    const statusMap: Record<string, QRPaymentStatus> = {
      'PENDIENTE': 'PENDING_PAYMENT',
      'PAGADO': 'PAID',
      'VENCIDO': 'EXPIRED',
      'CANCELADO': 'CANCELLED',
      'ERROR': 'ERROR',
    };

    return statusMap[sipStatus] || 'ERROR';
  }

  private async generateQRImageData(qrContent: string): Promise<string | undefined> {
    // This would use react-native-qrcode-svg or similar to generate base64 image
    // For now, we'll return undefined and let the UI handle QR rendering
    return undefined;
  }

  private async storePaymentFlow(payment: QRPaymentFlowData): Promise<void> {
    try {
      const key = `payment_${payment.id}`;
      await queuedAsyncStorage.setItem(key, JSON.stringify(payment));
    } catch (error) {
      console.warn('⚠️ Error storing payment flow:', error);
    }
  }

  private async getStoredPaymentFlow(paymentId: string): Promise<QRPaymentFlowData | null> {
    try {
      const key = `payment_${paymentId}`;
      const stored = await queuedAsyncStorage.getItem(key);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.warn('⚠️ Error getting stored payment:', error);
      return null;
    }
  }

  private async addToHistory(payment: QRPaymentFlowData): Promise<void> {
    try {
      const history = await this.getStoredPaymentHistory();
      history.push(payment);
      
      // Keep only last 100 payments
      if (history.length > 100) {
        history.splice(0, history.length - 100);
      }
      
      await queuedAsyncStorage.setItem(STORAGE_KEYS.PAYMENT_HISTORY, JSON.stringify(history));
    } catch (error) {
      console.warn('⚠️ Error adding to payment history:', error);
    }
  }

  private async getStoredPaymentHistory(): Promise<QRPaymentFlowData[]> {
    try {
      const stored = await queuedAsyncStorage.getItem(STORAGE_KEYS.PAYMENT_HISTORY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.warn('⚠️ Error getting payment history:', error);
      return [];
    }
  }

  private async updateAnalytics(payment: QRPaymentFlowData, startTime: number): Promise<void> {
    this.analytics.totalPayments++;
    this.analytics.totalUSDAmount += payment.usdAmount;
    this.analytics.totalBOBAmount += payment.bobAmount;
    this.analytics.lastPaymentAt = Date.now();
    
    // Update average exchange rate
    this.analytics.averageExchangeRate = 
      (this.analytics.averageExchangeRate * (this.analytics.totalPayments - 1) + payment.exchangeRate) / 
      this.analytics.totalPayments;

    // Update most used amounts
    const amountEntry = this.analytics.mostUsedAmounts.find(a => a.amount === payment.usdAmount);
    if (amountEntry) {
      amountEntry.count++;
    } else {
      this.analytics.mostUsedAmounts.push({ amount: payment.usdAmount, count: 1 });
    }

    // Keep only top 10 most used amounts
    this.analytics.mostUsedAmounts = this.analytics.mostUsedAmounts
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    await this.saveAnalytics();
  }

  private async saveAnalytics(): Promise<void> {
    try {
      await queuedAsyncStorage.setItem(STORAGE_KEYS.ANALYTICS, JSON.stringify(this.analytics));
    } catch (error) {
      console.warn('⚠️ Error saving analytics:', error);
    }
  }

  private async loadAnalytics(): Promise<void> {
    try {
      const saved = await queuedAsyncStorage.getItem(STORAGE_KEYS.ANALYTICS);
      if (saved) {
        this.analytics = { ...this.analytics, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.warn('⚠️ Error loading analytics:', error);
    }
  }

  /**
   * Get analytics data
   */
  getAnalytics(): QRPaymentAnalytics {
    return { ...this.analytics };
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{
    healthy: boolean;
    binanceHealthy: boolean;
    sipHealthy: boolean;
    lastPaymentAge: number;
  }> {
    const binanceHealth = await binanceP2PService.healthCheck();
    const sipHealth = await sipService.healthCheck();
    const lastPaymentAge = this.analytics.lastPaymentAt 
      ? Date.now() - this.analytics.lastPaymentAt 
      : Infinity;

    return {
      healthy: binanceHealth.healthy && sipHealth.healthy,
      binanceHealthy: binanceHealth.healthy,
      sipHealthy: sipHealth.healthy,
      lastPaymentAge,
    };
  }
}

// Export singleton instance
export const qrPaymentService = new QRPaymentServiceClass();