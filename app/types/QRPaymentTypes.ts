/**
 * QR Payment Flow Types
 * Combined types for Binance P2P + SIP QR payment integration
 */

import { ExchangeRateResult } from './BinanceTypes';
import { SIPQRPaymentState, SIPTransactionStatus } from './SIPTypes';

// Combined Payment Flow Types
export interface QRPaymentRequest {
  usdAmount: number;
  bobAmount?: number; // Optional: original BOB amount entered by user to avoid conversion precision issues
  userId: string;
  description?: string;
  expirationHours?: number;
  // Wallet information for deposit destination
  walletId?: string;
  walletName?: string;
  walletAddress?: string;
}

export interface QRPaymentResponse {
  success: boolean;
  paymentFlow?: QRPaymentFlowData;
  error?: string;
  errorCode?: string;
}

export interface QRPaymentFlowData {
  id: string;
  userId: string;
  usdAmount: number;
  bobAmount: number;
  exchangeRate: number;
  alias: string;
  qrContent: string;
  qrImageData?: string; // Base64 QR code image
  status: QRPaymentStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  paidAt?: string;
  transactionId?: string;
  reference?: string;
  metadata: QRPaymentMetadata;
}

export type QRPaymentStatus = 
  | 'RATE_FETCHING'
  | 'QR_GENERATING'
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'ERROR';

export interface QRPaymentMetadata {
  exchangeRateSource: 'binance_p2p';
  binanceOffersUsed: number;
  sipAlias: string;
  walletId?: string;
  walletName?: string;
  walletAddress?: string;
  walletChain?: string;
  bridgeTransferId?: string;
  supabaseTransactionId?: string;
  transactionId?: string; // Added for initial QR transaction ID
  userAgent?: string;
  deviceInfo?: string;
  paymentMethod?: string;
  bank?: string;
  transferId?: string;
  generatedAt?: string;
  description?: string;
  expirationHours?: number;
}

// Service Interfaces
export interface QRPaymentService {
  initiatePayment: (request: QRPaymentRequest) => Promise<QRPaymentResponse>;
  getPaymentStatus: (paymentId: string) => Promise<QRPaymentStatusResponse>;
  cancelPayment: (paymentId: string) => Promise<QRPaymentCancelResponse>;
  processWebhook: (payload: QRPaymentWebhookPayload) => Promise<QRPaymentWebhookResponse>;
  getPaymentHistory: (userId: string, limit?: number) => Promise<QRPaymentHistoryResponse>;
}

export interface QRPaymentStatusResponse {
  success: boolean;
  payment?: QRPaymentFlowData;
  error?: string;
}

export interface QRPaymentCancelResponse {
  success: boolean;
  paymentId: string;
  cancelled: boolean;
  error?: string;
}

export interface QRPaymentHistoryResponse {
  success: boolean;
  payments?: QRPaymentFlowData[];
  total?: number;
  error?: string;
}

// Exchange Rate Integration Types
export interface BOBCalculationRequest {
  usdAmount: number;
  userId?: string;
  forceRefresh?: boolean;
}

export interface BOBCalculationResponse {
  success: boolean;
  usdAmount: number;
  bobAmount?: number;
  exchangeRate?: number;
  rateInfo?: ExchangeRateResult;
  error?: string;
}

// QR Code Generation Types
export interface QRCodeGenerationRequest {
  bobAmount: number;
  alias: string;
  description: string;
  expirationHours?: number;
}

export interface QRCodeGenerationResponse {
  success: boolean;
  qrContent?: string;
  qrImageData?: string;
  alias?: string;
  expiresAt?: string;
  error?: string;
}

// Webhook Processing Types
export interface QRPaymentWebhookPayload {
  paymentId: string;
  alias: string;
  status: SIPTransactionStatus;
  amountPaid: number;
  transactionId: string;
  paidAt: string;
  reference?: string;
  bank?: string;
  timestamp: number;
  signature: string;
}

export interface QRPaymentWebhookResponse {
  success: boolean;
  processed: boolean;
  paymentId: string;
  message: string;
  timestamp: number;
}

// Store State Types
export interface QRPaymentStoreState {
  // Current payment flow
  currentPayment: QRPaymentFlowData | null;
  isProcessing: boolean;
  
  // Exchange rates
  currentRate: number | null;
  rateTimestamp: number | null;
  rateError: string | null;
  
  // QR state
  qrContent: string | null;
  qrImageData: string | null;
  qrAlias: string | null;
  
  // Payment history
  paymentHistory: QRPaymentFlowData[];
  historyLoading: boolean;
  
  // Error handling
  lastError: string | null;
  retryCount: number;
  maxRetries: number;
  
  // Analytics
  analytics: QRPaymentAnalytics;
}

export interface QRPaymentStoreActions {
  // Payment flow actions
  initiatePayment: (request: QRPaymentRequest) => Promise<QRPaymentResponse>;
  getPaymentStatus: (paymentId: string) => Promise<{ success: boolean; payment?: QRPaymentFlowData; error?: string }>;
  updatePaymentStatus: (paymentId: string, status: QRPaymentStatus) => void;
  cancelPayment: (paymentId: string) => Promise<QRPaymentCancelResponse>;
  
  // Exchange rate actions
  fetchExchangeRate: (usdAmount: number, forceRefresh?: boolean) => Promise<ExchangeRateResult>;
  clearRate: () => void;
  
  // QR actions
  generateQR: (request: QRCodeGenerationRequest) => Promise<QRCodeGenerationResponse>;
  clearQR: () => void;
  
  // History actions
  loadPaymentHistory: (userId: string) => Promise<void>;
  addToHistory: (payment: QRPaymentFlowData) => void;
  
  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;
  clearCurrentPayment: () => void;
  retry: () => Promise<void>;
  
  // State management
  reset: () => void;
  updateAnalytics: (data: Partial<QRPaymentAnalytics>) => void;
}

// Analytics Types
export interface QRPaymentAnalytics {
  totalPayments: number;
  successfulPayments: number;
  totalUSDAmount: number;
  totalBOBAmount: number;
  averageExchangeRate: number;
  averagePaymentTime: number; // seconds
  lastPaymentAt: number | null;
  conversionRate: number; // successful / total
  errorCount: number;
  mostUsedAmounts: Array<{
    amount: number;
    count: number;
  }>;
}

// Validation Types
export interface QRPaymentValidation {
  isValidUSDAmount: (amount: number) => { valid: boolean; error?: string };
  isValidBOBAmount: (amount: number) => { valid: boolean; error?: string };
  isValidAlias: (alias: string) => { valid: boolean; error?: string };
  isValidExpiration: (hours: number) => { valid: boolean; error?: string };
}

// Configuration Types
export interface QRPaymentConfig {
  usdAmountLimits: {
    min: number;
    max: number;
  };
  bobAmountLimits: {
    min: number;
    max: number;
  };
  expirationLimits: {
    minHours: number;
    maxHours: number;
    defaultHours: number;
  };
  rateCacheDuration: number;
  aliasSettings: {
    prefix: string;
    length: number;
    includeTimestamp: boolean;
  };
  retrySettings: {
    maxRetries: number;
    retryDelay: number;
    exponentialBackoff: boolean;
  };
}

// UI State Types
export interface QRPaymentUIState {
  step: QRPaymentStep;
  showQRModal: boolean;
  showConfirmationModal: boolean;
  showSuccessModal: boolean;
  showErrorModal: boolean;
  isLoading: boolean;
  loadingMessage: string;
}

export type QRPaymentStep = 
  | 'INPUT_AMOUNT'
  | 'CONFIRM_RATE'
  | 'GENERATE_QR'
  | 'SHOW_QR'
  | 'WAITING_PAYMENT'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_ERROR';

// Component Props Types
export interface QRPaymentScreenProps {
  navigation: any;
  route: any;
}

export interface QRCodeDisplayProps {
  qrContent: string;
  qrImageData?: string;
  bobAmount: number;
  usdAmount: number;
  exchangeRate: number;
  expiresAt: string;
  onCancel: () => void;
  onRefresh: () => void;
}

export interface ExchangeRateDisplayProps {
  usdAmount: number;
  bobAmount: number;
  exchangeRate: number;
  timestamp: number;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onRefresh: () => void;
}