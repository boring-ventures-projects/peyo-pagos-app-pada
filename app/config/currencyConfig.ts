import { 
  BridgeVirtualAccountSourceCurrency, 
  BridgeVirtualAccountDestinationCurrency, 
  BridgeVirtualAccountDestinationRail,
  BridgeVirtualAccountType 
} from '@/app/types/BridgeTypes';

export interface CurrencyDestinationOption {
  currency: BridgeVirtualAccountDestinationCurrency;
  chain: BridgeVirtualAccountDestinationRail;
}

export interface CurrencyLimits {
  maxAccounts: number;
  dailyLimit?: string;
  monthlyLimit?: string;
}

export interface CurrencyConfig {
  code: BridgeVirtualAccountSourceCurrency;
  name: string;
  symbol: string;
  region: string;
  accountType: BridgeVirtualAccountType;
  paymentRail: string;
  flag: string;
  description: string;
  enabled: boolean;
  destinationOptions: CurrencyDestinationOption[];
  limits: CurrencyLimits;
  bankingTerms: {
    accountLabel: string;
    routingLabel: string;
    exampleAccount: string;
    exampleRouting: string;
  };
}

export const SUPPORTED_CURRENCIES: Record<BridgeVirtualAccountSourceCurrency, CurrencyConfig> = {
  usd: {
    code: 'usd',
    name: 'Dólar Estadounidense',
    symbol: '$',
    region: 'us',
    accountType: 'routing_number',
    paymentRail: 'ach_push',
    flag: '🇺🇸',
    description: 'Cuenta virtual en Estados Unidos para recibir transferencias ACH y Wire. NOTA: No puede reactivarse una vez desactivada.',
    enabled: true,
    destinationOptions: [
      { currency: 'usdc', chain: 'solana' },
      { currency: 'usdc', chain: 'polygon' },
      { currency: 'usdt', chain: 'ethereum' }
    ],
    limits: {
      maxAccounts: 1,
      dailyLimit: '50000',
      monthlyLimit: '500000'
    },
    bankingTerms: {
      accountLabel: 'Número de cuenta',
      routingLabel: 'Routing number',
      exampleAccount: '123456789',
      exampleRouting: '021000021'
    }
  },
  eur: {
    code: 'eur',
    name: 'Euro',
    symbol: '€',
    region: 'eu',
    accountType: 'iban',
    paymentRail: 'sepa',
    flag: '🇪🇺',
    description: 'Cuenta IBAN europea para recibir transferencias SEPA. NOTA: No puede reactivarse una vez desactivada.',
    enabled: true,
    destinationOptions: [
      { currency: 'usdc', chain: 'solana' },
      { currency: 'eurc', chain: 'ethereum' },
      { currency: 'usdc', chain: 'polygon' },
      { currency: 'usdc', chain: 'ethereum' }
    ],
    limits: {
      maxAccounts: 1,
      dailyLimit: '45000',
      monthlyLimit: '450000'
    },
    bankingTerms: {
      accountLabel: 'IBAN',
      routingLabel: 'BIC/SWIFT',
      exampleAccount: 'DE89370400440532013000',
      exampleRouting: 'COBADEFFXXX'
    }
  },
  mxn: {
    code: 'mxn',
    name: 'Peso Mexicano',
    symbol: '$',
    region: 'mx',
    accountType: 'account_number',
    paymentRail: 'spei',
    flag: '🇲🇽',
    description: 'Cuenta virtual en México para recibir transferencias SPEI',
    enabled: true,
    destinationOptions: [
      { currency: 'usdc', chain: 'solana' },
      { currency: 'usdc', chain: 'polygon' },
      { currency: 'usdt', chain: 'tron' }
    ],
    limits: {
      maxAccounts: 1,
      dailyLimit: '900000',
      monthlyLimit: '9000000'
    },
    bankingTerms: {
      accountLabel: 'CLABE',
      routingLabel: 'Banco',
      exampleAccount: '127180001234567890',
      exampleRouting: 'Banco Azteca'
    }
  }
};

export const getEnabledCurrencies = (): CurrencyConfig[] => {
  return Object.values(SUPPORTED_CURRENCIES).filter(currency => currency.enabled);
};

export const getCurrencyConfig = (currency: BridgeVirtualAccountSourceCurrency): CurrencyConfig => {
  return SUPPORTED_CURRENCIES[currency];
};

export const getDefaultDestinationForCurrency = (currency: BridgeVirtualAccountSourceCurrency): CurrencyDestinationOption => {
  const config = getCurrencyConfig(currency);
  return config.destinationOptions[0];
};

export const formatCurrencyAmount = (amount: string | number, currency: BridgeVirtualAccountSourceCurrency): string => {
  const config = getCurrencyConfig(currency);
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 3,
    maximumFractionDigits: 8
  }).format(numAmount);
};

export const getCurrencySymbol = (currency: BridgeVirtualAccountSourceCurrency): string => {
  const config = getCurrencyConfig(currency);
  return config.symbol;
};

export const validateAccountForCurrency = (
  accountValue: string, 
  currency: BridgeVirtualAccountSourceCurrency
): { isValid: boolean; error?: string } => {
  const config = getCurrencyConfig(currency);
  
  switch (config.accountType) {
    case 'routing_number':
      // US account number validation (8-17 digits)
      if (!/^\d{8,17}$/.test(accountValue)) {
        return { isValid: false, error: 'El número de cuenta debe tener entre 8 y 17 dígitos' };
      }
      break;
      
    case 'iban':
      // Basic IBAN validation (15-34 characters, starts with country code)
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(accountValue.toUpperCase())) {
        return { isValid: false, error: 'Formato IBAN inválido (ej: DE89370400440532013000)' };
      }
      break;
      
    case 'account_number':
      // For Mexican accounts (CLABE) - 18 digits
      if (currency === 'mxn') {
        if (!/^\d{18}$/.test(accountValue)) {
          return { isValid: false, error: 'CLABE debe tener exactamente 18 dígitos' };
        }
      } else {
        // General account number validation (8-17 digits)
        if (!/^\d{8,17}$/.test(accountValue)) {
          return { isValid: false, error: 'El número de cuenta debe tener entre 8 y 17 dígitos' };
        }
      }
      break;
  }
  
  return { isValid: true };
};