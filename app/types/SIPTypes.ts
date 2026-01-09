/**
 * SIP API Types
 * Used for SIP QR payment integration with Bolivian payment system
 */

// Authentication Types
export interface SIPAuthRequest {
  usuario: string;
  password: string;
}

export interface SIPAuthResponse {
  success: boolean;
  token?: string;
  message?: string;
  expiresAt?: string;
  error?: string;
}

// QR Generation Types
export interface SIPQRGenerationRequest {
  montoTotal: number;
  glosa: string;
  alias: string;
  fechaVencimiento?: string;
  tipoQr?: 'UNICO' | 'MULTIPLE';
  moneda?: 'BOB' | 'USD';
}

export interface SIPQRGenerationResponse {
  success: boolean;
  qrContent?: string;
  qrId?: string;
  alias?: string;
  montoTotal?: number;
  fechaVencimiento?: string;
  estado?: string;
  error?: string;
  message?: string;
  isImage?: boolean;
}

// Transaction Status Types
export interface SIPTransactionStatusRequest {
  alias: string;
}

export interface SIPTransactionStatusResponse {
  success: boolean;
  alias?: string;
  estado?: SIPTransactionStatus;
  montoTotal?: number;
  montoPagado?: number;
  fechaCreacion?: string;
  fechaVencimiento?: string;
  fechaPago?: string;
  transaccionId?: string;
  referencia?: string;
  error?: string;
  message?: string;
  // New: detailed transaction information from SIP API response
  transactionDetails?: {
    numeroOrdenOriginante: string;
    monto: number;
    moneda: string;
    cuentaCliente: string;
    nombreCliente: string;
    documentoCliente: string;
    fechaProcesamiento: string;
    fechaRegistro: string;
    idQr: string;
  };
}

export type SIPTransactionStatus = 
  | 'PENDIENTE'
  | 'PAGADO'
  | 'VENCIDO'
  | 'CANCELADO'
  | 'ERROR';

// QR Disable Types
export interface SIPQRDisableRequest {
  alias: string;
}

export interface SIPQRDisableResponse {
  success: boolean;
  alias?: string;
  message?: string;
  error?: string;
}

// Webhook Types
export interface SIPWebhookPayload {
  alias: string;
  estado: SIPTransactionStatus;
  montoTotal: number;
  montoPagado: number;
  transaccionId: string;
  fechaPago: string;
  referencia?: string;
  banco?: string;
  cuentaOrigen?: string;
  timestamp: number;
  signature?: string;
}

export interface SIPWebhookResponse {
  success: boolean;
  message: string;
  processed: boolean;
  timestamp: number;
}

// Service Configuration
export interface SIPConfig {
  baseUrl: string;
  username: string;
  password: string;
  apiKey: string;
  apiKeyActions: string;
  tokenDuration: number; // milliseconds
  endpoints: {
    auth: string;
    generateQR: string;
    transactionStatus: string;
    disableQR: string;
  };
  qrDefaults: {
    currency: 'BOB' | 'USD';
    type: 'UNICO' | 'MULTIPLE';
    expirationHours: number;
  };
}

// Token Management Types
export interface SIPTokenData {
  token: string;
  expiresAt: number;
  issuedAt: number;
}

export interface SIPTokenManager {
  getToken: () => Promise<string | null>;
  refreshToken: () => Promise<string | null>;
  isTokenValid: () => boolean;
  clearToken: () => void;
}

// QR Payment State Types
export interface SIPQRPaymentState {
  alias: string;
  qrContent: string;
  amount: number;
  currency: 'BOB' | 'USD';
  status: SIPTransactionStatus;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
  transactionId?: string;
  reference?: string;
}

// API Error Types
export interface SIPAPIError {
  code: string;
  message: string;
  details?: any;
  timestamp: number;
  endpoint?: string;
}

// Analytics Types
export interface SIPAnalytics {
  qrGenerated: number;
  qrPaid: number;
  qrExpired: number;
  qrCancelled: number;
  totalAmount: number;
  averageAmount: number;
  successRate: number;
  averagePaymentTime: number; // seconds
  lastActivity: number;
}

// Validation Types
export interface SIPAmountValidation {
  isValid: boolean;
  amount: number;
  currency: string;
  minAmount: number;
  maxAmount: number;
  reason?: string;
}

export interface SIPAliasValidation {
  isValid: boolean;
  alias: string;
  isUnique: boolean;
  format: boolean;
  length: boolean;
  reason?: string;
}

// Payment Flow Types
export interface SIPPaymentFlow {
  id: string;
  userId: string;
  usdAmount: number;
  exchangeRate: number;
  bobAmount: number;
  alias: string;
  qrContent: string;
  status: SIPTransactionStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  paidAt?: string;
  transactionId?: string;
  metadata?: {
    source: 'peyo_pagos';
    userAgent?: string;
    ipAddress?: string;
    deviceId?: string;
  };
}