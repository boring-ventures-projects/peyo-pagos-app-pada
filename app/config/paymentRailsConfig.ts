import { BridgeVirtualAccountDestinationRail, BridgeVirtualAccountSourceCurrency } from '../types/BridgeTypes';

/**
 * Payment Rails Reactivation Configuration
 * 
 * Based on Bridge.xyz API documentation:
 * - Some payment rails (ach_push, wire, sepa, fps, iban) CANNOT be reactivated once deactivated
 * - This is due to regulatory requirements and banking partner restrictions
 */

export interface PaymentRailConfig {
  rail: string;
  name: string;
  description: string;
  canReactivate: boolean;
  reactivationError?: string;
  regulatoryNote?: string;
  supportedCurrencies: BridgeVirtualAccountSourceCurrency[];
  destinationRails: BridgeVirtualAccountDestinationRail[];
}

export const PAYMENT_RAILS_CONFIG: Record<string, PaymentRailConfig> = {
  // Non-reactivatable rails (regulatory restrictions)
  ach_push: {
    rail: 'ach_push',
    name: 'ACH Push',
    description: 'US ACH direct deposits',
    canReactivate: false,
    reactivationError: 'Las cuentas ACH no pueden ser reactivadas una vez desactivadas debido a regulaciones bancarias.',
    regulatoryNote: 'Banking regulations prohibit reactivation of deactivated ACH accounts',
    supportedCurrencies: ['usd'],
    destinationRails: ['ethereum', 'polygon', 'solana', 'arbitrum', 'optimism', 'base']
  },
  wire: {
    rail: 'wire',
    name: 'Wire Transfer',
    description: 'International wire transfers',
    canReactivate: false,
    reactivationError: 'Las cuentas Wire no pueden ser reactivadas una vez desactivadas debido a regulaciones internacionales.',
    regulatoryNote: 'International banking regulations prohibit reactivation of deactivated wire accounts',
    supportedCurrencies: ['usd', 'eur'],
    destinationRails: ['ethereum', 'polygon', 'solana', 'arbitrum', 'optimism', 'base']
  },
  sepa: {
    rail: 'sepa',
    name: 'SEPA',
    description: 'Single Euro Payments Area transfers',
    canReactivate: false,
    reactivationError: 'Las cuentas SEPA no pueden ser reactivadas una vez desactivadas debido a regulaciones europeas.',
    regulatoryNote: 'European banking regulations (PSD2) prohibit reactivation of deactivated SEPA accounts',
    supportedCurrencies: ['eur'],
    destinationRails: ['ethereum', 'polygon', 'solana', 'arbitrum', 'optimism', 'base']
  },
  fps: {
    rail: 'fps',
    name: 'Faster Payments',
    description: 'UK Faster Payments Service',
    canReactivate: false,
    reactivationError: 'Las cuentas FPS no pueden ser reactivadas una vez desactivadas debido a regulaciones del Reino Unido.',
    regulatoryNote: 'UK banking regulations prohibit reactivation of deactivated FPS accounts',
    supportedCurrencies: ['eur'], // May support GBP in future
    destinationRails: ['ethereum', 'polygon', 'solana']
  },
  iban: {
    rail: 'iban',
    name: 'IBAN',
    description: 'International Bank Account Number',
    canReactivate: false,
    reactivationError: 'Las cuentas IBAN no pueden ser reactivadas una vez desactivadas debido a regulaciones bancarias internacionales.',
    regulatoryNote: 'International banking regulations prohibit reactivation of deactivated IBAN accounts',
    supportedCurrencies: ['eur'],
    destinationRails: ['ethereum', 'polygon', 'solana', 'arbitrum', 'optimism', 'base']
  },

  // Potentially reactivatable rails (subject to Bridge approval)
  spei: {
    rail: 'spei',
    name: 'SPEI',
    description: 'Mexican Electronic Payment System',
    canReactivate: true,
    regulatoryNote: 'SPEI accounts may be reactivated subject to compliance review',
    supportedCurrencies: ['mxn'],
    destinationRails: ['polygon', 'solana', 'tron']
  },
  pix: {
    rail: 'pix',
    name: 'PIX',
    description: 'Brazilian Instant Payment System',
    canReactivate: true,
    regulatoryNote: 'PIX accounts may be reactivated subject to compliance review',
    supportedCurrencies: [], // Not yet supported but may be added
    destinationRails: ['polygon', 'solana', 'tron']
  },

  // Crypto-to-crypto rails (generally reactivatable)
  ethereum: {
    rail: 'ethereum',
    name: 'Ethereum',
    description: 'Ethereum mainnet',
    canReactivate: true,
    supportedCurrencies: ['usd', 'eur'],
    destinationRails: ['ethereum', 'polygon', 'arbitrum', 'optimism', 'base']
  },
  polygon: {
    rail: 'polygon',
    name: 'Polygon',
    description: 'Polygon PoS network',
    canReactivate: true,
    supportedCurrencies: ['usd', 'eur', 'mxn'],
    destinationRails: ['ethereum', 'polygon', 'solana', 'arbitrum', 'optimism', 'base']
  },
  solana: {
    rail: 'solana',
    name: 'Solana',
    description: 'Solana network',
    canReactivate: true,
    supportedCurrencies: ['usd', 'eur', 'mxn'],
    destinationRails: ['solana', 'ethereum', 'polygon']
  }
};

/**
 * Check if a payment rail can be reactivated
 */
export const canReactivatePaymentRail = (paymentRail: string): boolean => {
  const config = PAYMENT_RAILS_CONFIG[paymentRail];
  return config?.canReactivate ?? true; // Default to true for unknown rails
};

/**
 * Get reactivation error message for a payment rail
 */
export const getReactivationError = (paymentRail: string): string | null => {
  const config = PAYMENT_RAILS_CONFIG[paymentRail];
  return config?.reactivationError ?? null;
};

/**
 * Get payment rail configuration
 */
export const getPaymentRailConfig = (paymentRail: string): PaymentRailConfig | null => {
  return PAYMENT_RAILS_CONFIG[paymentRail] ?? null;
};

/**
 * Get all non-reactivatable payment rails
 */
export const getNonReactivatableRails = (): PaymentRailConfig[] => {
  return Object.values(PAYMENT_RAILS_CONFIG).filter(config => !config.canReactivate);
};

/**
 * Get reactivatable payment rails
 */
export const getReactivatableRails = (): PaymentRailConfig[] => {
  return Object.values(PAYMENT_RAILS_CONFIG).filter(config => config.canReactivate);
};

/**
 * Check if virtual account can be reactivated based on its metadata
 */
export const canReactivateVirtualAccount = (
  account: { 
    status: string; 
    metadata?: any;
    bridgeRawData?: any;
  }
): { canReactivate: boolean; reason?: string } => {
  // Already active accounts don't need reactivation
  if (account.status === 'active' || account.status === 'activated') {
    return { canReactivate: false, reason: 'La cuenta ya está activa' };
  }

  // Check if account is permanently closed
  if (account.status === 'closed' || account.status === 'suspended') {
    return { canReactivate: false, reason: 'Las cuentas cerradas o suspendidas no pueden ser reactivadas' };
  }

  // Extract payment rail from account data
  let paymentRail: string | null = null;

  // Try to get payment rail from various sources
  if (account.bridgeRawData?.source_deposit_instructions?.payment_rail) {
    paymentRail = account.bridgeRawData.source_deposit_instructions.payment_rail;
  } else if (account.bridgeRawData?.source_deposit_instructions?.payment_rails?.length > 0) {
    paymentRail = account.bridgeRawData.source_deposit_instructions.payment_rails[0];
  } else if (account.metadata?.payment_rail) {
    paymentRail = account.metadata.payment_rail;
  } else if (account.metadata?.source_deposit_instructions?.payment_rail) {
    paymentRail = account.metadata.source_deposit_instructions.payment_rail;
  }

  // If we can't determine the payment rail, be conservative
  if (!paymentRail) {
    return { 
      canReactivate: false, 
      reason: 'No se puede determinar el método de pago de la cuenta' 
    };
  }

  // Check if this payment rail supports reactivation
  const canReactivate = canReactivatePaymentRail(paymentRail);
  const error = getReactivationError(paymentRail);

  if (!canReactivate && error) {
    return { canReactivate: false, reason: error };
  }

  return { canReactivate: true };
};

/**
 * Enhanced error messages for Bridge API responses
 */
export const ENHANCED_ERROR_MESSAGES: Record<string, string> = {
  // Reactivation specific errors
  'REACTIVATION_NOT_SUPPORTED': 'Este tipo de cuenta no puede ser reactivada una vez desactivada debido a regulaciones bancarias.',
  'ACCOUNT_PERMANENTLY_CLOSED': 'La cuenta ha sido cerrada permanentemente y no puede ser reactivada.',
  'REGULATORY_RESTRICTION': 'Las regulaciones financieras no permiten reactivar esta cuenta.',
  'BANKING_PARTNER_RESTRICTION': 'Nuestro socio bancario no permite reactivar cuentas de este tipo.',
  
  // Creation specific errors
  'CUSTOMER_NOT_AUTHORIZED': 'El cliente no está autorizado para crear cuentas en esta moneda.',
  'CURRENCY_NOT_SUPPORTED': 'La moneda seleccionada no está soportada para este cliente.',
  'COUNTRY_RESTRICTION': 'No se pueden crear cuentas en este país debido a restricciones regulatorias.',
  'MAX_ACCOUNTS_REACHED': 'Se ha alcanzado el límite máximo de cuentas para esta moneda.',
  'KYC_INCOMPLETE': 'La verificación KYC del cliente debe completarse antes de crear cuentas.',
  
  // General errors
  'INSUFFICIENT_PERMISSIONS': 'Permisos insuficientes para realizar esta operación.',
  'ACCOUNT_NOT_FOUND': 'La cuenta virtual no fue encontrada.',
  'CUSTOMER_NOT_FOUND': 'El cliente no fue encontrado.',
  'INVALID_REQUEST': 'Los datos de la solicitud son inválidos.',
  'RATE_LIMIT_EXCEEDED': 'Se ha excedido el límite de solicitudes. Intenta de nuevo en unos momentos.',
  'SERVICE_UNAVAILABLE': 'El servicio no está disponible temporalmente. Intenta de nuevo más tarde.',
  'NETWORK_ERROR': 'Error de conexión. Verifica tu conexión a internet e intenta de nuevo.',
};

/**
 * Get enhanced error message from Bridge error code
 */
export const getEnhancedErrorMessage = (errorCode: string, defaultMessage?: string): string => {
  return ENHANCED_ERROR_MESSAGES[errorCode] ?? defaultMessage ?? 'Ha ocurrido un error inesperado.';
};