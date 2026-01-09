/**
 * Binance P2P API Types
 * Used for fetching USD/BOB exchange rates from Binance P2P marketplace
 */

// API Response Types
export interface BinanceP2PSearchResponse {
  success: boolean;
  data?: BinanceP2PAdvertisement[];
  total: number;
  code?: string;
  message?: string;
  messageDetail?: string;
}

export interface BinanceP2PAdvertisement {
  adv: BinanceP2PAdvDetails;
  advertiser: BinanceP2PAdvertiser;
}

export interface BinanceP2PAdvDetails {
  advNo: string;
  classify: string;
  tradeType: string;
  asset: string;
  fiatUnit: string;
  advStatus: string;
  priceType: string;
  priceFloatingRatio: string;
  rateFloatingRatio: string;
  currencyRate: string;
  price: string;
  initAmount: string;
  surplusAmount: string;
  amountAfterEditing: string;
  maxSingleTransAmount: string;
  minSingleTransAmount: string;
  buyerKycLimit: string;
  buyerRegDaysLimit: number;
  buyerBtcPositionLimit: string;
  remarks: string;
  autoReplyMsg: string;
  payTimeLimit: number;
  tradeMethods: BinanceP2PTradeMethods[];
  userTradeCountFilterTime: string;
  userBuyTradeCountFilterTime: string;
  userBuyTradeCountMin: string;
  userSellTradeCountMin: string;
  userTradeCountMin: string;
  userTradeFinishRateFilterTime: string;
  userTradeFinishRateMin: string;
  userTradeVolumeFilterTime: string;
  userTradeType: string;
  userTradeVolumeMin: string;
  userTradeVolumeAsset: string;
  createTime: number;
  advUpdateTime: number;
  fiatVo: null;
  assetVo: null;
  advVisibleRet: null;
  assetLogo: null;
  assetScale: number;
  fiatScale: number;
  priceScale: number;
  fiatSymbol: string;
  isTradable: boolean;
  dynamicMaxSingleTransAmount: string;
  minSingleTransQuantity: string;
  maxSingleTransQuantity: string;
  dynamicMaxSingleTransQuantity: string;
  commissionRate: string;
  tradeMethodCommissionRates: any[];
  launchCountry: null;
  abnormalStatusList: null;
  closeReason: null;
  storeInformation: null;
  allowTradeMerchant: null;
}

export interface BinanceP2PAdvertiser {
  userNo: string;
  realName: null;
  nickName: string;
  margin: null;
  marginUnit: null;
  orderCount: null;
  monthOrderCount: number;
  monthFinishRate: number;
  positiveRate: number;
  advConfirmTime: number;
  email: null;
  registrationTime: null;
  mobile: null;
  userType: string;
  tagIconUrls: any[];
  userGrade: number;
  userIdentity: string;
  proMerchant: boolean;
  isBlocked: boolean;
  activeTimeInSecond: number;
}

export interface BinanceP2PTradeMethods {
  payId: null;
  payMethodId: string;
  payType: null;
  payAccount: null;
  payBank: null;
  paySubBank: null;
  identifier: string;
  iconUrlColor: string;
  tradeMethodName: string;
  tradeMethodShortName: string;
  tradeMethodBgColor: string;
}

// Service Request Types
export interface BinanceP2PSearchRequest {
  page: number;
  rows: number;
  payTypes?: string[];
  asset: string;
  tradeType: 'BUY' | 'SELL';
  fiat: string;
  publisherType?: string;
  merchantCheck?: boolean;
}

// Exchange Rate Types
export interface ExchangeRateResult {
  success: boolean;
  rate?: number;
  currency: string;
  amount: number;
  convertedAmount?: number;
  timestamp: number;
  source: 'binance_p2p';
  error?: string;
  cached?: boolean;
  offersUsed?: number;
}

export interface ExchangeRateCache {
  rate: number;
  timestamp: number;
  expiresAt: number;
  currency: string;
  offersUsed: number;
}

// Service Configuration
export interface BinanceP2PConfig {
  baseUrl: string;
  searchEndpoint: string;
  defaultAsset: string;
  defaultRows: number;
  cacheDuration: number; // milliseconds
  rateValidationThreshold: number; // max deviation percentage
  maxOffersForAverage: number;
  supportedFiats: string[];
}

// Rate Validation Types
export interface RateValidationResult {
  isValid: boolean;
  rate: number;
  deviation?: number;
  reason?: string;
  fallbackRate?: number;
}

// Error Types
export interface BinanceP2PError {
  code: string;
  message: string;
  details?: any;
  timestamp: number;
  currency?: string;
  amount?: number;
}

// Analytics Types
export interface BinanceP2PAnalytics {
  requestCount: number;
  cacheHitCount: number;
  errorCount: number;
  averageResponseTime: number;
  lastRequestTime: number;
  rateHistory: Array<{
    rate: number;
    timestamp: number;
    currency: string;
  }>;
}