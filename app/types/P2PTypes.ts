// P2P Trading Types for Peyo Pagos
// Following patterns from BridgeTypes.ts and existing codebase conventions

// ===========================================
// CORE P2P TYPES
// ===========================================

export type P2PTradeType = 'buy' | 'sell';

export type P2POrderStatus = 
  | 'pending'           // Order created, waiting for seller response
  | 'accepted'          // Seller accepted, waiting for payment
  | 'payment_pending'   // Buyer marked as paid, waiting for seller confirmation
  | 'payment_confirmed' // Seller confirmed payment, releasing crypto
  | 'completed'         // Order completed successfully
  | 'cancelled'         // Order cancelled by either party
  | 'disputed'          // Order in dispute resolution
  | 'expired';          // Order expired due to timeout

export type P2PUserType = 'buyer' | 'seller';

export type P2PPaymentMethodType = 
  | 'bank_transfer'
  | 'mobile_money'
  | 'cash_deposit'
  | 'digital_wallet'
  | 'cryptocurrency'
  | 'western_union'
  | 'moneygram'
  | 'paypal'
  | 'other';

export type P2PChatMessageType = 
  | 'text'
  | 'image'
  | 'payment_proof'
  | 'system'
  | 'dispute';

export type P2PChatMessageStatus = 
  | 'sending'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed';

export type P2PAdvertisementStatus = 
  | 'active'
  | 'inactive' 
  | 'paused'
  | 'expired'
  | 'deleted';

export type P2PDisputeStatus = 
  | 'open'
  | 'investigating'
  | 'resolved'
  | 'closed';

export type P2PFilterType = 
  | 'amount'
  | 'payment_method'
  | 'price'
  | 'completion_rate'
  | 'online_status';

// ===========================================
// PAYMENT METHOD INTERFACES
// ===========================================

export interface P2PPaymentMethod {
  id: string;
  type: P2PPaymentMethodType;
  name: string;
  displayName: string;
  description?: string;
  iconUrl?: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  instructions?: string;
  processingTime: string; // e.g., "5-10 minutes"
  isActive: boolean;
  metadata?: Record<string, any>;
}

// ===========================================
// USER PROFILE INTERFACES
// ===========================================

export interface P2PUserProfile {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  verificationStatus: 'unverified' | 'verified' | 'premium';
  tradingStats: {
    totalTrades: number;
    completedTrades: number;
    completionRate: number;
    averageRating: number;
    totalRatings: number;
    totalVolume: number;
    averageResponseTime: number; // in minutes
    firstTradeDate?: string;
    lastActiveAt: string;
  };
  reputation: {
    positiveRatings: number;
    neutralRatings: number;
    negativeRatings: number;
    reputationScore: number; // 0-100
    badges: string[]; // e.g., ['verified_trader', 'fast_responder']
  };
  preferences: {
    autoReply?: string;
    minOrderAmount?: number;
    maxOrderAmount?: number;
    preferredPaymentMethods: string[];
    tradingHours?: {
      timezone: string;
      start: string; // HH:MM format
      end: string;   // HH:MM format
    };
  };
  isOnline: boolean;
  lastSeen: string;
}

// ===========================================
// ADVERTISEMENT INTERFACES
// ===========================================

export interface P2PAdvertisement {
  id: string;
  userId: string;
  userProfile: P2PUserProfile;
  type: P2PTradeType;
  cryptocurrency: 'USDT'; // Currently only USDT
  fiatCurrency: 'BOB';    // Currently only Bolivianos
  price: number;          // Price per USDT in BOB
  priceType: 'fixed' | 'floating';
  marginPercentage?: number; // For floating prices
  minOrderAmount: number;    // Minimum order in BOB
  maxOrderAmount: number;    // Maximum order in BOB
  availableAmount: number;   // Available USDT amount
  totalAmount: number;       // Total USDT amount posted
  paymentMethods: P2PPaymentMethod[];
  paymentTimeLimit: number;  // Payment timeout in minutes
  terms: string;
  autoReply?: string;
  requiresVerification: boolean;
  minCompletionRate?: number; // e.g., 95 for 95%
  minTradesCount?: number;    // Minimum number of completed trades
  status: P2PAdvertisementStatus;
  isActive: boolean;
  tags: string[];
  location?: {
    country: string;
    city?: string;
    region?: string;
  };
  statistics: {
    totalOrders: number;
    completedOrders: number;
    activeOrders: number;
    viewCount: number;
    favoriteCount: number;
  };
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

// ===========================================
// ORDER INTERFACES
// ===========================================

export interface P2POrder {
  id: string;
  advertisementId: string;
  advertisement: P2PAdvertisement;
  buyerId: string;
  sellerId: string;
  buyerProfile: P2PUserProfile;
  sellerProfile: P2PUserProfile;
  type: P2PTradeType;
  cryptocurrency: 'USDT';
  fiatCurrency: 'BOB';
  cryptoAmount: number;       // Amount of USDT
  fiatAmount: number;         // Amount in BOB
  price: number;              // Agreed price per USDT
  totalAmount: number;        // Total fiat amount (cryptoAmount * price)
  paymentMethod: P2PPaymentMethod;
  status: P2POrderStatus;
  timeline: P2POrderTimeline[];
  paymentDetails?: {
    instructions: string;
    accountInfo: string;
    reference?: string;
    proofImages: string[];
    confirmedAt?: string;
    confirmedBy?: string;
  };
  dispute?: P2POrderDispute;
  fees: {
    platformFee: number;
    networkFee?: number;
    totalFees: number;
  };
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  cancelledAt?: string;
}

export interface P2POrderTimeline {
  id: string;
  orderId: string;
  action: string;           // e.g., 'order_created', 'payment_sent'
  description: string;
  actor: 'buyer' | 'seller' | 'system' | 'admin';
  actorId?: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface P2POrderDispute {
  id: string;
  orderId: string;
  initiatedBy: 'buyer' | 'seller';
  reason: string;
  description: string;
  status: P2PDisputeStatus;
  evidence: P2PDisputeEvidence[];
  resolution?: {
    decision: 'buyer_wins' | 'seller_wins' | 'split' | 'cancelled';
    explanation: string;
    compensation?: {
      toBuyer: number;
      toSeller: number;
    };
    resolvedBy: string;
    resolvedAt: string;
  };
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface P2PDisputeEvidence {
  id: string;
  disputeId: string;
  submittedBy: 'buyer' | 'seller';
  type: 'text' | 'image' | 'document';
  content: string;
  fileUrl?: string;
  description?: string;
  submittedAt: string;
}

// ===========================================
// CHAT INTERFACES
// ===========================================

export interface P2PChatMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderType: P2PUserType | 'system' | 'admin';
  recipientId?: string;
  type: P2PChatMessageType;
  content: string;
  imageUrl?: string;
  imageMetadata?: {
    width: number;
    height: number;
    size: number;
    mimeType: string;
  };
  status: P2PChatMessageStatus;
  isRead: boolean;
  readAt?: string;
  editedAt?: string;
  deletedAt?: string;
  replyToMessageId?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface P2PChatSession {
  id: string;
  orderId: string;
  participants: {
    buyerId: string;
    sellerId: string;
  };
  lastMessage?: P2PChatMessage;
  unreadCount: {
    buyer: number;
    seller: number;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ===========================================
// EXCHANGE RATE INTERFACES
// ===========================================

export interface P2PExchangeRate {
  pair: string;              // e.g., 'USDT/BOB'
  price: number;
  change24h: number;
  changePercentage24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  timestamp: string;
  source: string;            // e.g., 'coingecko', 'binance'
}

export interface P2PMarketData {
  rates: P2PExchangeRate[];
  marketStats: {
    totalVolume24h: number;
    totalTrades24h: number;
    averagePrice: number;
    priceSpread: {
      buy: { min: number; max: number; average: number };
      sell: { min: number; max: number; average: number };
    };
    activeAdvertisements: number;
    onlineTraders: number;
  };
  lastUpdated: string;
}

// ===========================================
// FILTER AND SEARCH INTERFACES
// ===========================================

export interface P2PAdvertisementFilters {
  type?: P2PTradeType;
  minAmount?: number;
  maxAmount?: number;
  paymentMethods?: string[];
  priceRange?: {
    min: number;
    max: number;
  };
  onlineOnly?: boolean;
  verifiedOnly?: boolean;
  minCompletionRate?: number;
  minTradesCount?: number;
  location?: {
    country?: string;
    city?: string;
  };
  sortBy?: 'price' | 'completion_rate' | 'response_time' | 'created_at';
  sortDirection?: 'asc' | 'desc';
}

export interface P2PSearchQuery {
  query?: string;
  filters: P2PAdvertisementFilters;
  pagination: {
    page: number;
    limit: number;
  };
}

// ===========================================
// STATISTICS AND ANALYTICS INTERFACES
// ===========================================

export interface P2PTradingStatistics {
  userId: string;
  period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all_time';
  startDate: string;
  endDate: string;
  stats: {
    totalTrades: number;
    completedTrades: number;
    cancelledTrades: number;
    disputedTrades: number;
    totalVolume: number;
    averageOrderSize: number;
    completionRate: number;
    averageResponseTime: number;
    profitLoss: number;
    fees: {
      platformFees: number;
      networkFees: number;
      totalFees: number;
    };
  };
  breakdown: {
    byPaymentMethod: Record<string, number>;
    byOrderSize: Record<string, number>;
    byMonth: Record<string, number>;
  };
}

// ===========================================
// NOTIFICATION INTERFACES
// ===========================================

export interface P2PNotification {
  id: string;
  userId: string;
  type: 'order' | 'chat' | 'payment' | 'dispute' | 'system' | 'promotion';
  title: string;
  message: string;
  data?: {
    orderId?: string;
    advertisementId?: string;
    chatMessageId?: string;
    actionUrl?: string;
  };
  isRead: boolean;
  readAt?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  expiresAt?: string;
  createdAt: string;
}

// ===========================================
// API RESPONSE INTERFACES
// ===========================================

export interface P2PApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: string;
}

export interface P2PApiResponse<T> {
  data?: T;
  error?: P2PApiError;
  success: boolean;
  message?: string;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  };
}

// Service Response Types
export type P2PServiceResponse<T> = P2PApiResponse<T>;

// Specific API Response Types
export type P2PGetAdvertisementsResponse = P2PApiResponse<P2PAdvertisement[]>;
export type P2PGetAdvertisementResponse = P2PApiResponse<P2PAdvertisement>;
export type P2PCreateAdvertisementResponse = P2PApiResponse<P2PAdvertisement>;
export type P2PUpdateAdvertisementResponse = P2PApiResponse<P2PAdvertisement>;

export type P2PGetOrdersResponse = P2PApiResponse<P2POrder[]>;
export type P2PGetOrderResponse = P2PApiResponse<P2POrder>;
export type P2PCreateOrderResponse = P2PApiResponse<P2POrder>;
export type P2PUpdateOrderResponse = P2PApiResponse<P2POrder>;

export type P2PGetChatMessagesResponse = P2PApiResponse<P2PChatMessage[]>;
export type P2PSendChatMessageResponse = P2PApiResponse<P2PChatMessage>;

export type P2PGetExchangeRatesResponse = P2PApiResponse<P2PExchangeRate[]>;
export type P2PGetMarketDataResponse = P2PApiResponse<P2PMarketData>;

// ===========================================
// WEBSOCKET INTERFACES
// ===========================================

export interface P2PWebSocketMessage {
  type: 'price_update' | 'order_update' | 'chat_message' | 'user_online' | 'user_offline';
  payload: any;
  timestamp: string;
}

export interface P2PPriceUpdateMessage extends P2PWebSocketMessage {
  type: 'price_update';
  payload: P2PExchangeRate;
}

export interface P2POrderUpdateMessage extends P2PWebSocketMessage {
  type: 'order_update';
  payload: {
    orderId: string;
    status: P2POrderStatus;
    updates: Partial<P2POrder>;
  };
}

export interface P2PChatWebSocketMessage extends P2PWebSocketMessage {
  type: 'chat_message';
  payload: P2PChatMessage;
}

export interface P2PUserStatusMessage extends P2PWebSocketMessage {
  type: 'user_online' | 'user_offline';
  payload: {
    userId: string;
    status: 'online' | 'offline';
    lastSeen?: string;
  };
}

// ===========================================
// FORM VALIDATION INTERFACES
// ===========================================

export interface P2PCreateAdvertisementForm {
  type: P2PTradeType;
  price: number;
  priceType: 'fixed' | 'floating';
  marginPercentage?: number;
  minOrderAmount: number;
  maxOrderAmount: number;
  totalAmount: number;
  paymentMethods: string[];
  paymentTimeLimit: number;
  terms: string;
  autoReply?: string;
  requiresVerification: boolean;
  minCompletionRate?: number;
  minTradesCount?: number;
}

export interface P2PCreateOrderForm {
  advertisementId: string;
  cryptoAmount: number;
  fiatAmount: number;
  paymentMethodId: string;
  terms: boolean; // Terms acceptance
}

export interface P2PSendMessageForm {
  orderId: string;
  content: string;
  type: P2PChatMessageType;
  image?: {
    uri: string;
    type: string;
    name: string;
  };
}

// ===========================================
// STORE STATE INTERFACES
// ===========================================

export interface P2PFilterState {
  advertisements: P2PAdvertisementFilters;
  orders: {
    status?: P2POrderStatus;
    type?: P2PTradeType;
    dateRange?: {
      start: string;
      end: string;
    };
  };
}

export interface P2PUIState {
  activeTab: 'buy' | 'sell';
  selectedAdvertisement: string | null;
  selectedOrder: string | null;
  chatWindowOpen: boolean;
  filtersVisible: boolean;
  searchQuery: string;
}

// ===========================================
// CONSTANTS AND ENUMS
// ===========================================

export const P2P_ORDER_TIMEOUT_MINUTES = 30;
export const P2P_CHAT_MESSAGE_MAX_LENGTH = 500;
export const P2P_MAX_ADVERTISEMENT_IMAGES = 5;
export const P2P_MIN_ORDER_AMOUNT_BOB = 50;
export const P2P_MAX_ORDER_AMOUNT_BOB = 50000;
export const P2P_PLATFORM_FEE_PERCENTAGE = 0.5; // 0.5%

export const P2P_PAYMENT_METHOD_ICONS: Record<P2PPaymentMethodType, string> = {
  bank_transfer: '🏦',
  mobile_money: '📱',
  cash_deposit: '💵',
  digital_wallet: '💳',
  cryptocurrency: '₿',
  western_union: '🌎',
  moneygram: '💸',
  paypal: '🅿️',
  other: '📋',
};

export const P2P_ORDER_STATUS_COLORS: Record<P2POrderStatus, string> = {
  pending: '#FFA500',
  accepted: '#4169E1',
  payment_pending: '#FF6347',
  payment_confirmed: '#32CD32',
  completed: '#008000',
  cancelled: '#808080',
  disputed: '#DC143C',
  expired: '#A52A2A',
};