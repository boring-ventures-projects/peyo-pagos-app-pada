/**
 * SIP API Service
 * Integration with SIP payment system for Bolivian QR payments
 * Handles JWT authentication, QR generation, and transaction management
 */

import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { formatAmountDisplay, formatAmountInput, INPUT_MAX_DECIMALS } from '@/app/utils/formatters';
import {
  SIPAliasValidation,
  SIPAmountValidation,
  SIPAnalytics,
  SIPAuthResponse,
  SIPConfig,
  SIPQRDisableRequest,
  SIPQRDisableResponse,
  SIPQRGenerationRequest,
  SIPQRGenerationResponse,
  SIPTransactionStatusRequest,
  SIPTransactionStatusResponse,
  SIPWebhookPayload,
  SIPWebhookResponse
} from '../types/SIPTypes';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';

// SIP API Configuration
const SIP_CONFIG: SIPConfig = {
  baseUrl: Constants.expoConfig?.extra?.EXPO_PUBLIC_SIP_API_BASE_URL || 
           process.env.EXPO_PUBLIC_SIP_API_BASE_URL || 
           'https://dev-sip.mc4.com.bo:8443',
  username: Constants.expoConfig?.extra?.EXPO_PUBLIC_SIP_USERNAME || 
            process.env.EXPO_PUBLIC_SIP_USERNAME || 
            'miguelluizaga',
  password: Constants.expoConfig?.extra?.EXPO_PUBLIC_SIP_PASSWORD || 
            process.env.EXPO_PUBLIC_SIP_PASSWORD || 
            'Kiohei135.',
  apiKey: Constants.expoConfig?.extra?.EXPO_PUBLIC_SIP_API_KEY || 
          process.env.EXPO_PUBLIC_SIP_API_KEY || 
          '00a8519cf848bd294f8e68f3b29ef233c7629985bd9ebda0',
  apiKeyActions: Constants.expoConfig?.extra?.EXPO_PUBLIC_SIP_API_KEY_ACTIONS ||
                 process.env.EXPO_PUBLIC_SIP_API_KEY_ACTIONS ||
                 '',
  tokenDuration: 3600000, // 1 hour in milliseconds
  endpoints: {
    auth: '/autenticacion/v1/generarToken',
    generateQR: '/api/v1/generaQr',
    transactionStatus: '/api/v1/estadoTransaccion',
    disableQR: '/api/v1/inhabilitarPago',
  },
  qrDefaults: {
    currency: 'BOB',
    type: 'UNICO',
    expirationHours: 24,
  },
};

// Secure storage keys
const SECURE_KEYS = {
  SIP_TOKEN: 'sip_jwt_token',
  SIP_TOKEN_EXPIRES: 'sip_token_expires',
};

// Cache keys
const CACHE_KEYS = {
  ANALYTICS: 'sip_analytics',
  QR_HISTORY: 'sip_qr_history',
};

// Validation limits
const VALIDATION_LIMITS = {
  BOB_AMOUNT: {
    min: 1,
    max: 50000,
  },
  USD_AMOUNT: {
    min: 0.1,
    max: 7500,
  },
  ALIAS: {
    minLength: 8,
    maxLength: 50,
    pattern: /^[a-zA-Z0-9_-]+$/,
  },
};

class SIPServiceClass {
  private analytics: SIPAnalytics = {
    qrGenerated: 0,
    qrPaid: 0,
    qrExpired: 0,
    qrCancelled: 0,
    totalAmount: 0,
    averageAmount: 0,
    successRate: 0,
    averagePaymentTime: 0,
    lastActivity: 0,
  };

  constructor() {
    this.loadAnalytics();
  }

  /**
   * Authenticate with SIP API and get JWT token - EXACT implementation from working test
   */
  async authenticate(): Promise<SIPAuthResponse> {
    const authUrl = `${SIP_CONFIG.baseUrl}${SIP_CONFIG.endpoints.auth}`;
    console.log(`🔍 SIP Auth URL: ${authUrl}`);
    console.log(`🔍 SIP Auth payload:`, {
      username: SIP_CONFIG.username,
      password: '***',
      apiKey: '***',
    });

    try {
      const response = await fetch(authUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          // Per Postman: apiKey sent as a header, not as Bearer
          'apiKey': SIP_CONFIG.apiKey,
        },
        body: JSON.stringify({
          username: SIP_CONFIG.username,
          password: SIP_CONFIG.password,
        }),
      });

      console.log(`🔍 SIP Auth Response: ${response.status} ${response.statusText}`);

      const responseText = await response.text();
      console.log(`🔍 SIP Auth Response body: ${responseText}`);

      if (!response.ok) {
        const error = `HTTP ${response.status}: ${response.statusText} - ${responseText}`;
        console.log(`❌ SIP Auth Error: ${error}`);
        return {
          success: false,
          error,
        };
      }

      let data: any;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        const error = `Invalid JSON response: ${responseText}`;
        console.log(`❌ SIP Auth Error: ${error}`);
        return {
          success: false,
          error,
        };
      }
      
      // Token may come as data.objeto.token per Postman example, or data.token as fallback
      const token: string | undefined = data?.objeto?.token || data?.token;
      const fechaExpiracion: string | null = data?.objeto?.fechaExpiracion || null;

      if (!token) {
        const error = `No token received from SIP API. Response: ${JSON.stringify(data)}`;
        console.log(`❌ SIP Auth Error: ${error}`);
        return {
          success: false,
          error,
        };
      }

      // Store token securely
      const expiresAtMs = fechaExpiracion ? Date.parse(fechaExpiracion) : (Date.now() + SIP_CONFIG.tokenDuration);
      await SecureStore.setItemAsync(SECURE_KEYS.SIP_TOKEN, token);
      await SecureStore.setItemAsync(SECURE_KEYS.SIP_TOKEN_EXPIRES, expiresAtMs.toString());

      console.log('✅ SIP authentication successful, token stored securely');

      return {
        success: true,
        token,
        expiresAt: new Date(expiresAtMs).toISOString(),
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Authentication failed';
      console.log(`❌ SIP Auth Error: ${errorMessage}`);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Get valid JWT token (refresh if needed)
   */
  async getToken(): Promise<string | null> {
    try {
      // Check if we have a token and if it's still valid
      const token = await SecureStore.getItemAsync(SECURE_KEYS.SIP_TOKEN);
      const expiresStr = await SecureStore.getItemAsync(SECURE_KEYS.SIP_TOKEN_EXPIRES);

      if (!token || !expiresStr) {
        console.log('🔐 No stored SIP token, authenticating...');
        const authResult = await this.authenticate();
        return authResult.success ? authResult.token || null : null;
      }

      const expiresAt = parseInt(expiresStr);
      const now = Date.now();

      // Check if token expires within 5 minutes (refresh early)
      if (now >= (expiresAt - 300000)) {
        console.log('🔄 SIP token expiring soon, refreshing...');
        const authResult = await this.authenticate();
        return authResult.success ? authResult.token || null : null;
      }

      return token;

    } catch (error) {
      console.error('❌ Error getting SIP token:', error);
      return null;
    }
  }

  /**
   * Generate QR code for payment
   */
  async generateQR(request: SIPQRGenerationRequest): Promise<SIPQRGenerationResponse> {
    try {
      console.log('🎯 Generating SIP QR code:', request);

      // Validate request
      const amountValidation = this.validateAmount(request.montoTotal, request.moneda || 'BOB');
      if (!amountValidation.isValid) {
        return {
          success: false,
          error: amountValidation.reason,
        };
      }

      const aliasValidation = this.validateAlias(request.alias);
      if (!aliasValidation.isValid) {
        return {
          success: false,
          error: aliasValidation.reason,
        };
      }

      // Get valid token
      const token = await this.getToken();
      if (!token) {
        return {
          success: false,
          error: 'Failed to obtain authentication token',
        };
      }

      // Prepare payload to match SIP API contract
      const moneda = request.moneda || SIP_CONFIG.qrDefaults.currency;
      const fechaISO = request.fechaVencimiento || this.getDefaultExpiration();
      const fechaVencimiento = this.formatDateDDMMYYYY(fechaISO);
      const payload = {
        alias: request.alias,
        callback: '000',
        detalleGlosa: request.glosa,
        monto: formatAmountInput(request.montoTotal.toString(), 'BOB'),
        moneda,
        fechaVencimiento,
        tipoSolicitud: 'API',
      };

      console.log('🔍 SIP QR request (payload):', payload);

      const response = await fetch(`${SIP_CONFIG.baseUrl}${SIP_CONFIG.endpoints.generateQR}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
          // Per API docs: service API key goes as apikeyServicio header
          'apikeyServicio': SIP_CONFIG.apiKeyActions || SIP_CONFIG.apiKey,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = `HTTP ${response.status}: ${response.statusText}`;
        console.error('❌ SIP QR generation failed:', error);
        return {
          success: false,
          error,
        };
      }

      const data = await response.json();

      // Check for base64 image first (from SIP response)
      const qrImageBase64 = data?.objeto?.imagenQr;
      const qrId = data?.objeto?.idQr;
      
      // SIP returns the QR as a base64 image, not as text content
      if (!qrImageBase64) {
        return {
          success: false,
          error: 'No QR image received from SIP',
        };
      }

      // Update analytics
      this.analytics.qrGenerated++;
      this.analytics.totalAmount += request.montoTotal;
      this.analytics.averageAmount = this.analytics.totalAmount / this.analytics.qrGenerated;
      this.analytics.lastActivity = Date.now();
      await this.saveAnalytics();

      console.log('✅ SIP QR code generated successfully');
      console.log('📊 QR ID:', qrId);

      return {
        success: true,
        qrContent: qrImageBase64, // This is the base64 image
        qrId: qrId || data?.objeto?.idTransaccion,
        alias: request.alias,
        montoTotal: request.montoTotal,
        fechaVencimiento: data?.objeto?.fechaVencimiento || data?.fechaVencimiento,
        isImage: true, // Always true for SIP responses
      };

    } catch (error) {
      console.error('❌ SIP QR generation error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'QR generation failed',
      };
    }
  }

  /**
   * Check transaction status
   */
  async checkTransactionStatus(alias: string): Promise<SIPTransactionStatusResponse> {
    try {
      console.log('🔍 Checking SIP transaction status for alias:', alias);

      const token = await this.getToken();
      if (!token) {
        return {
          success: false,
          error: 'Failed to obtain authentication token',
        };
      }

      const statusRequest: SIPTransactionStatusRequest = { alias };

      const response = await fetch(`${SIP_CONFIG.baseUrl}${SIP_CONFIG.endpoints.transactionStatus}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
          'apikeyServicio': SIP_CONFIG.apiKeyActions || SIP_CONFIG.apiKey,
        },
        body: JSON.stringify(statusRequest),
      });

      if (!response.ok) {
        const error = `HTTP ${response.status}: ${response.statusText}`;
        console.error('❌ SIP status check failed:', error);
        return {
          success: false,
          error,
        };
      }

      const data = await response.json();
      console.log('🔍 SIP status check response:', JSON.stringify(data, null, 2));

      // Extract the actual status from the correct location in the response
      const actualStatus = data.objeto?.estadoActual || data.estado || 'PENDIENTE';
      console.log('📊 Payment status extracted:', actualStatus);

      // Update analytics based on status
      if (actualStatus === 'PAGADO' && this.analytics.qrPaid !== undefined) {
        this.analytics.qrPaid++;
        console.log('✅ Payment confirmed in SIP service - updating analytics');
      } else if (actualStatus === 'VENCIDO' && this.analytics.qrExpired !== undefined) {
        this.analytics.qrExpired++;
      }

      // Calculate success rate
      const totalProcessed = this.analytics.qrPaid + this.analytics.qrExpired + this.analytics.qrCancelled;
      if (totalProcessed > 0) {
        this.analytics.successRate = (this.analytics.qrPaid / totalProcessed) * 100;
      }

      await this.saveAnalytics();

      return {
        success: true,
        estado: actualStatus,
        alias: alias,
        // Include additional transaction details from the response
        transactionDetails: data.objeto ? {
          numeroOrdenOriginante: data.objeto.numeroOrdenOriginante,
          monto: data.objeto.monto,
          moneda: data.objeto.moneda,
          cuentaCliente: data.objeto.cuentaCliente,
          nombreCliente: data.objeto.nombreCliente,
          documentoCliente: data.objeto.documentoCliente,
          fechaProcesamiento: data.objeto.fechaProcesamiento,
          fechaRegistro: data.objeto.fechaRegistro,
          idQr: data.objeto.idQr
        } : undefined
      };

    } catch (error) {
      console.error('❌ SIP status check error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Status check failed',
      };
    }
  }

  /**
   * Disable QR code (cancel payment)
   */
  async disableQR(alias: string): Promise<SIPQRDisableResponse> {
    try {
      console.log('❌ Disabling SIP QR code for alias:', alias);

      const token = await this.getToken();
      if (!token) {
        return {
          success: false,
          error: 'Failed to obtain authentication token',
        };
      }

      const disableRequest: SIPQRDisableRequest = { alias };

      const response = await fetch(`${SIP_CONFIG.baseUrl}${SIP_CONFIG.endpoints.disableQR}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
          'apikeyServicio': SIP_CONFIG.apiKeyActions || SIP_CONFIG.apiKey,
        },
        body: JSON.stringify(disableRequest),
      });

      const responseData = await response.json();
      console.log('🔍 SIP disable QR response status:', response.status);

      if (!response.ok) {
        console.error('❌ SIP disable QR failed:', responseData);
        return {
          success: false,
          error: responseData.message || `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      // Update analytics
      this.analytics.qrCancelled++;
      await this.saveAnalytics();

      console.log('✅ SIP QR code disabled successfully');

      return {
        success: true,
        alias,
        message: responseData.message || 'QR code disabled successfully',
      };

    } catch (error) {
      console.error('❌ SIP disable QR error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'QR disable failed',
      };
    }
  }

  /**
   * Process webhook notification
   */
  async processWebhook(payload: SIPWebhookPayload): Promise<SIPWebhookResponse> {
    try {
      console.log('📨 Processing SIP webhook:', payload.alias, payload.estado);

      // Validate webhook signature if present
      if (payload.signature) {
        const isValid = await this.validateWebhookSignature(payload);
        if (!isValid) {
          return {
            success: false,
            message: 'Invalid webhook signature',
            processed: false,
            timestamp: Date.now(),
          };
        }
      }

      // Update analytics based on webhook status
      if (payload.estado === 'PAGADO') {
        this.analytics.qrPaid++;
        
        // Calculate average payment time if we have creation time
        const createdAt = await this.getQRCreationTime(payload.alias);
        if (createdAt) {
          const paymentTime = (Date.now() - createdAt) / 1000; // seconds
          this.analytics.averagePaymentTime = 
            (this.analytics.averagePaymentTime * (this.analytics.qrPaid - 1) + paymentTime) / 
            this.analytics.qrPaid;
        }
      }

      this.analytics.lastActivity = Date.now();
      await this.saveAnalytics();

      // Here you would typically:
      // 1. Update your database with the payment status
      // 2. Notify the user about the payment
      // 3. Process any business logic related to the payment
      
      console.log('✅ Webhook processed successfully');

      return {
        success: true,
        message: 'Webhook processed successfully',
        processed: true,
        timestamp: Date.now(),
      };

    } catch (error) {
      console.error('❌ Webhook processing error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Webhook processing failed',
        processed: false,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Validate amount
   */
  private validateAmount(amount: number, currency: 'BOB' | 'USD'): SIPAmountValidation {
    const limits = currency === 'BOB' ? VALIDATION_LIMITS.BOB_AMOUNT : VALIDATION_LIMITS.USD_AMOUNT;
    
    if (!amount || amount <= 0) {
      return {
        isValid: false,
        amount,
        currency,
        minAmount: limits.min,
        maxAmount: limits.max,
        reason: 'Amount must be greater than 0',
      };
    }

    if (amount < limits.min) {
      return {
        isValid: false,
        amount,
        currency,
        minAmount: limits.min,
        maxAmount: limits.max,
        reason: `Amount must be at least ${limits.min} ${currency}`,
      };
    }

    if (amount > limits.max) {
      return {
        isValid: false,
        amount,
        currency,
        minAmount: limits.min,
        maxAmount: limits.max,
        reason: `Amount cannot exceed ${limits.max} ${currency}`,
      };
    }

    return {
      isValid: true,
      amount,
      currency,
      minAmount: limits.min,
      maxAmount: limits.max,
    };
  }

  /**
   * Validate alias
   */
  private validateAlias(alias: string): SIPAliasValidation {
    if (!alias) {
      return {
        isValid: false,
        alias: '',
        isUnique: false,
        format: false,
        length: false,
        reason: 'Alias is required',
      };
    }

    const length = alias.length >= VALIDATION_LIMITS.ALIAS.minLength && 
                   alias.length <= VALIDATION_LIMITS.ALIAS.maxLength;
    
    const format = VALIDATION_LIMITS.ALIAS.pattern.test(alias);

    if (!length) {
      return {
        isValid: false,
        alias,
        isUnique: true, // We assume it's unique for now
        format,
        length: false,
        reason: `Alias must be between ${VALIDATION_LIMITS.ALIAS.minLength} and ${VALIDATION_LIMITS.ALIAS.maxLength} characters`,
      };
    }

    if (!format) {
      return {
        isValid: false,
        alias,
        isUnique: true,
        format: false,
        length,
        reason: 'Alias can only contain letters, numbers, underscores and hyphens',
      };
    }

    return {
      isValid: true,
      alias,
      isUnique: true, // We assume it's unique for now
      format,
      length,
    };
  }

  /**
   * Generate default expiration date
   */
  private getDefaultExpiration(): string {
    const now = new Date();
    now.setHours(now.getHours() + SIP_CONFIG.qrDefaults.expirationHours);
    return now.toISOString();
  }

  /**
   * Format ISO date to dd/MM/yyyy expected by SIP for QR generation
   */
  private formatDateDDMMYYYY(isoDate: string): string {
    const d = new Date(isoDate);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  /**
   * Validate webhook signature (placeholder implementation)
   */
  private async validateWebhookSignature(payload: SIPWebhookPayload): Promise<boolean> {
    // This would implement actual signature validation using your webhook secret
    // For now, we'll return true
    console.log('🔒 Validating webhook signature for:', payload.alias);
    return true;
  }

  /**
   * Get QR creation time from cache (for payment time calculation)
   */
  private async getQRCreationTime(alias: string): Promise<number | null> {
    try {
      const history = await queuedAsyncStorage.getItem(CACHE_KEYS.QR_HISTORY);
      if (history) {
        const qrHistory = JSON.parse(history);
        const qr = qrHistory.find((item: any) => item.alias === alias);
        return qr ? qr.createdAt : null;
      }
      return null;
    } catch (error) {
      console.warn('⚠️ Error getting QR creation time:', error);
      return null;
    }
  }

  /**
   * Save analytics
   */
  private async saveAnalytics(): Promise<void> {
    try {
      await queuedAsyncStorage.setItem(CACHE_KEYS.ANALYTICS, JSON.stringify(this.analytics));
    } catch (error) {
      console.warn('⚠️ Error saving SIP analytics:', error);
    }
  }

  /**
   * Load analytics
   */
  private async loadAnalytics(): Promise<void> {
    try {
      const saved = await queuedAsyncStorage.getItem(CACHE_KEYS.ANALYTICS);
      if (saved) {
        this.analytics = { ...this.analytics, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.warn('⚠️ Error loading SIP analytics:', error);
    }
  }

  /**
   * Clear stored token
   */
  async clearToken(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(SECURE_KEYS.SIP_TOKEN);
      await SecureStore.deleteItemAsync(SECURE_KEYS.SIP_TOKEN_EXPIRES);
      console.log('🧹 SIP token cleared');
    } catch (error) {
      console.warn('⚠️ Error clearing SIP token:', error);
    }
  }

  /**
   * Get analytics
   */
  getAnalytics(): SIPAnalytics {
    return { ...this.analytics };
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ 
    healthy: boolean; 
    tokenValid: boolean; 
    lastActivity: number; 
    apiReachable: boolean 
  }> {
    const tokenValid = !!(await this.getToken());
    const lastActivityAge = Date.now() - this.analytics.lastActivity;
    const apiReachable = await this.testConnection();
    
    return {
      healthy: tokenValid && apiReachable && lastActivityAge < 86400000, // Healthy if used in last 24h
      tokenValid,
      lastActivity: this.analytics.lastActivity,
      apiReachable,
    };
  }

  /**
   * Test API connection
   */
  private async testConnection(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(SIP_CONFIG.baseUrl, { 
        method: 'HEAD',
        signal: controller.signal 
      });
      
      clearTimeout(timeoutId);
      return response.ok || response.status === 404; // 404 is fine, means server is reachable
    } catch (error) {
      return false;
    }
  }

  /**
   * Generate unique alias
   */
  generateAlias(prefix: string = 'PEYO'): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${timestamp}_${random}`.toUpperCase();
  }
}

// Export singleton instance
export const sipService = new SIPServiceClass();