// Constants removed - not needed for mock implementation
import {
    P2PAdvertisement,
    P2PAdvertisementFilters,
    P2PApiResponse,
    P2PChatMessage,
    P2PCreateAdvertisementForm,
    P2PCreateAdvertisementResponse,
    P2PCreateOrderForm,
    P2PCreateOrderResponse,
    P2PGetAdvertisementResponse,
    P2PGetAdvertisementsResponse,
    P2PGetChatMessagesResponse,
    P2PGetExchangeRatesResponse,
    P2PGetMarketDataResponse,
    P2PGetOrderResponse,
    P2PGetOrdersResponse,
    P2POrder,
    P2PPaymentMethod,
    P2PSearchQuery,
    P2PSendChatMessageResponse,
    P2PSendMessageForm,
    P2PServiceResponse,
    P2PTradingStatistics,
    P2PUpdateAdvertisementResponse,
    P2PUpdateOrderResponse,
    P2PUserProfile
} from "../types/P2PTypes";

// Mock P2P API Configuration - UI-only implementation
// No API keys or URLs needed for mock implementation
console.log("🔄 P2P Service initialized in MOCK mode for UI testing");

// -------------------------------------------
// In-memory mock data for UI flows
// -------------------------------------------
const nowIso = () => new Date().toISOString();

const mockPaymentMethods: P2PPaymentMethod[] = [
  {
    id: 'pm-qr',
    type: 'bank_transfer',
    name: 'Pago QR',
    displayName: 'Pago QR',
    description: 'Transferencia bancaria mediante QR',
    processingTime: 'Instantáneo',
    isActive: true,
    bankName: 'BNB',
    accountHolder: 'Nombre Apellido',
    accountNumber: '4000-XXXX-XXXX',
    metadata: { updatedAt: nowIso() },
  },
];

const defaultUserProfile = {
  userId: 'user-1',
  username: 'cryptotrader_bo',
  displayName: 'CryptoTrader_BO',
  verificationStatus: 'verified' as const,
  tradingStats: {
    totalTrades: 156,
    completedTrades: 153,
    completionRate: 98.5,
    averageRating: 4.8,
    totalRatings: 120,
    totalVolume: 12450,
    averageResponseTime: 3,
    lastActiveAt: nowIso(),
  },
  reputation: {
    positiveRatings: 115,
    neutralRatings: 4,
    negativeRatings: 1,
    reputationScore: 96,
    badges: ['verified_trader', 'fast_responder'],
  },
  preferences: { preferredPaymentMethods: ['pm-qr'] },
  isOnline: true,
  lastSeen: nowIso(),
};

let mockAds: P2PAdvertisement[] = [
  {
    id: 'ad-1',
    userId: 'user-1',
    userProfile: defaultUserProfile,
    type: 'buy',
    cryptocurrency: 'USDT',
    fiatCurrency: 'BOB',
    price: 6.95,
    priceType: 'fixed',
    minOrderAmount: 100,
    maxOrderAmount: 5000,
    availableAmount: 2500.5,
    totalAmount: 5000,
    paymentMethods: [mockPaymentMethods[0]],
    paymentTimeLimit: 30,
    terms: 'Pago inmediato requerido. Disponible 24/7.',
    requiresVerification: false,
    status: 'active',
    isActive: true,
    tags: ['bank_transfer'],
    statistics: {
      totalOrders: 200,
      completedOrders: 197,
      activeOrders: 3,
      viewCount: 1200,
      favoriteCount: 45,
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'ad-2',
    userId: 'user-2',
    userProfile: {
      ...defaultUserProfile,
      userId: 'user-2',
      username: 'vend_usdt',
      displayName: 'USDTVendedor',
      isOnline: false,
    },
    type: 'sell',
    cryptocurrency: 'USDT',
    fiatCurrency: 'BOB',
    price: 6.98,
    priceType: 'fixed',
    minOrderAmount: 200,
    maxOrderAmount: 10000,
    availableAmount: 8750.25,
    totalAmount: 12000,
    paymentMethods: [mockPaymentMethods[0]],
    paymentTimeLimit: 20,
    terms: 'Verificación de identidad requerida.',
    requiresVerification: true,
    status: 'active',
    isActive: true,
    tags: ['bank_transfer'],
    statistics: {
      totalOrders: 110,
      completedOrders: 107,
      activeOrders: 2,
      viewCount: 860,
      favoriteCount: 30,
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

// In-memory orders for UI flows
let mockOrders: P2POrder[] = [];

// In-memory chat messages per order
const mockChat: Record<string, P2PChatMessage[]> = {};

/**
 * Generate request ID for P2P API calls for debugging and tracing
 */
const generateRequestId = (): string => {
  return `p2p-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * P2P API HTTP client with common headers and error handling
 */
const p2pRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<P2PApiResponse<T>> => {
  // Skip API key check for mock implementation
  console.log(`🎭 MOCK P2P API ${options.method || "GET"}: ${endpoint}`);
  
  // Simulate network delay for realistic UI testing
  await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 700));
  
  // Return mock success response - real API integration would replace this
  return {
    success: true,
    data: {} as T, // Mock data would be returned here
    message: "Mock response for UI testing",
  };
};

/**
 * Get authentication headers for authenticated requests
 */
const getAuthHeaders = (authToken?: string): Record<string, string> => {
  const token = authToken || getStoredAuthToken();
  return token ? { "Authorization": `Bearer ${token}` } : {};
};

/**
 * Get stored authentication token (implement based on your auth system)
 */
const getStoredAuthToken = (): string | null => {
  // This should integrate with your existing auth system
  // For now, returning null as placeholder
  return null;
};

/**
 * Service class for P2P API operations
 */
class P2PService {
  // ===========================================
  // ADVERTISEMENT OPERATIONS
  // ===========================================

  /**
   * Get all advertisements with optional filters
   */
  async getAdvertisements(
    filters?: P2PAdvertisementFilters,
    pagination?: { page: number; limit: number }
  ): Promise<P2PGetAdvertisementsResponse> {
    // Basic filtering by type and amounts to mimic server behavior
    const filtered = mockAds.filter((ad) => {
      if (filters?.type && ad.type !== filters.type) return false;
      if (filters?.minAmount && ad.maxOrderAmount < filters.minAmount) return false;
      if (filters?.maxAmount && ad.minOrderAmount > filters.maxAmount) return false;
      if (filters?.onlineOnly && !ad.userProfile.isOnline) return false;
      if (filters?.verifiedOnly && ad.userProfile.verificationStatus !== 'verified') return false;
      return true;
    });

    return {
      success: true,
      data: filtered,
      message: 'Mock advertisements',
    };
  }

  /**
   * Get a single advertisement by ID
   */
  async getAdvertisement(advertisementId: string): Promise<P2PGetAdvertisementResponse> {
    const ad = mockAds.find(a => a.id === advertisementId);
    return {
      success: !!ad,
      data: ad,
      message: ad ? 'Mock advertisement' : 'Not found',
    } as P2PGetAdvertisementResponse;
  }

  /**
   * Create a new advertisement
   */
  async createAdvertisement(
    advertisementData: P2PCreateAdvertisementForm,
    authToken?: string
  ): Promise<P2PCreateAdvertisementResponse> {
    const id = `ad-${Date.now()}`;
    const methods = mockPaymentMethods.filter(m => advertisementData.paymentMethods.includes(m.id));
    const created: P2PAdvertisement = {
      id,
      userId: defaultUserProfile.userId,
      userProfile: defaultUserProfile,
      type: advertisementData.type,
      cryptocurrency: 'USDT',
      fiatCurrency: 'BOB',
      price: advertisementData.price,
      priceType: advertisementData.priceType,
      marginPercentage: advertisementData.marginPercentage,
      minOrderAmount: advertisementData.minOrderAmount,
      maxOrderAmount: advertisementData.maxOrderAmount,
      availableAmount: advertisementData.totalAmount,
      totalAmount: advertisementData.totalAmount,
      paymentMethods: methods,
      paymentTimeLimit: advertisementData.paymentTimeLimit,
      terms: advertisementData.terms,
      autoReply: undefined,
      requiresVerification: advertisementData.requiresVerification,
      minCompletionRate: advertisementData.minCompletionRate,
      minTradesCount: advertisementData.minTradesCount,
      status: 'active',
      isActive: true,
      tags: ['bank_transfer'],
      statistics: {
        totalOrders: 0,
        completedOrders: 0,
        activeOrders: 0,
        viewCount: 0,
        favoriteCount: 0,
      },
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockAds.unshift(created);
    return { success: true, data: created, message: 'Created' };
  }

  /**
   * Update an existing advertisement
   */
  async updateAdvertisement(
    advertisementId: string,
    updates: Partial<P2PCreateAdvertisementForm & { isActive?: boolean }>,
    authToken?: string
  ): Promise<P2PUpdateAdvertisementResponse> {
    const idx = mockAds.findIndex(a => a.id === advertisementId);
    if (idx === -1) return { success: false, message: 'Not found' } as any;
    const current = mockAds[idx];
    const newMethods = updates.paymentMethods
      ? mockPaymentMethods.filter(m => updates.paymentMethods!.includes(m.id))
      : current.paymentMethods;
    const updated: P2PAdvertisement = {
      ...current,
      type: updates.type ?? current.type,
      price: updates.price ?? current.price,
      priceType: updates.priceType ?? current.priceType,
      marginPercentage: updates.marginPercentage ?? current.marginPercentage,
      minOrderAmount: updates.minOrderAmount ?? current.minOrderAmount,
      maxOrderAmount: updates.maxOrderAmount ?? current.maxOrderAmount,
      totalAmount: updates.totalAmount ?? current.totalAmount,
      availableAmount: updates.totalAmount ?? current.availableAmount,
      paymentMethods: newMethods,
      paymentTimeLimit: updates.paymentTimeLimit ?? current.paymentTimeLimit,
      terms: updates.terms ?? current.terms,
      requiresVerification: updates.requiresVerification ?? current.requiresVerification,
      isActive: updates.isActive ?? current.isActive,
      updatedAt: nowIso(),
    };
    mockAds[idx] = updated;
    return { success: true, data: updated, message: 'Updated' };
  }

  /**
   * Delete an advertisement
   */
  async deleteAdvertisement(
    advertisementId: string,
    authToken?: string
  ): Promise<P2PServiceResponse<void>> {
    mockAds = mockAds.filter(a => a.id !== advertisementId);
    return { success: true, message: 'Deleted' } as any;
  }

  /**
   * Get user's own advertisements
   */
  async getUserAdvertisements(
    userId: string,
    authToken?: string
  ): Promise<P2PGetAdvertisementsResponse> {
    return {
      success: true,
      data: mockAds.filter(a => a.userId === userId),
      message: 'Mock user advertisements',
    };
  }

  /**
   * Search advertisements
   */
  async searchAdvertisements(searchQuery: P2PSearchQuery): Promise<P2PGetAdvertisementsResponse> {
    return p2pRequest<P2PAdvertisement[]>("/advertisements/search", {
      method: "POST",
      body: JSON.stringify(searchQuery),
    });
  }

  // ===========================================
  // ORDER OPERATIONS
  // ===========================================

  /**
   * Get all orders for a user
   */
  async getUserOrders(
    userId: string,
    filters?: { status?: string; type?: string },
    authToken?: string
  ): Promise<P2PGetOrdersResponse> {
    let orders = mockOrders.filter(
      (o) => o.buyerId === userId || o.sellerId === userId
    );
    if (filters?.status) orders = orders.filter((o) => o.status === (filters.status as any));
    if (filters?.type) orders = orders.filter((o) => o.type === (filters.type as any));
    return { success: true, data: orders, message: 'Mock orders' };
  }

  /**
   * Get a single order by ID
   */
  async getOrder(orderId: string, authToken?: string): Promise<P2PGetOrderResponse> {
    const order = mockOrders.find((o) => o.id === orderId);
    return { success: !!order, data: order, message: order ? 'Mock order' : 'Not found' } as any;
  }

  /**
   * Create a new order
   */
  async createOrder(
    orderData: P2PCreateOrderForm,
    authToken?: string
  ): Promise<P2PCreateOrderResponse> {
    const ad = mockAds.find((a) => a.id === orderData.advertisementId);
    if (!ad) return { success: false, message: 'Ad not found' } as any;
    const pm = ad.paymentMethods.find((p) => p.id === orderData.paymentMethodId) || mockPaymentMethods[0];
    const id = `ord-${Date.now()}`;
    const order: P2POrder = {
      id,
      advertisementId: ad.id,
      advertisement: ad,
      buyerId: 'current-user-id',
      sellerId: ad.userId,
      buyerProfile: {
        ...defaultUserProfile,
        userId: 'current-user-id',
        username: 'yo',
        displayName: 'Tú',
      },
      sellerProfile: ad.userProfile,
      type: ad.type === 'buy' ? 'sell' : 'buy',
      cryptocurrency: 'USDT',
      fiatCurrency: 'BOB',
      cryptoAmount: orderData.cryptoAmount,
      fiatAmount: orderData.fiatAmount,
      price: ad.price,
      totalAmount: orderData.fiatAmount,
      paymentMethod: pm,
      status: 'pending',
      timeline: [
        {
          id: `tl-${Date.now()}`,
          orderId: id,
          action: 'order_created',
          description: 'Orden creada',
          actor: 'buyer',
          actorId: 'current-user-id',
          timestamp: nowIso(),
        },
      ],
      fees: { platformFee: 0, totalFees: 0 },
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    mockOrders.unshift(order);
    return { success: true, data: order, message: 'Created' };
  }

  /**
   * Update order status
   */
  async updateOrderStatus(
    orderId: string,
    status: string,
    authToken?: string
  ): Promise<P2PUpdateOrderResponse> {
    const idx = mockOrders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { success: false, message: 'Not found' } as any;
    const updated = { ...mockOrders[idx], status: status as any, updatedAt: nowIso() } as P2POrder;
    mockOrders[idx] = updated;
    return { success: true, data: updated, message: 'Updated' };
  }

  /**
   * Cancel an order
   */
  async cancelOrder(
    orderId: string,
    reason: string,
    authToken?: string
  ): Promise<P2PUpdateOrderResponse> {
    return p2pRequest<P2POrder>(`/orders/${orderId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
      headers: getAuthHeaders(authToken),
    });
  }

  /**
   * Confirm payment for an order
   */
  async confirmPayment(
    orderId: string,
    paymentData: {
      transactionId?: string;
      proofImages: string[];
      notes?: string;
    },
    authToken?: string
  ): Promise<P2PUpdateOrderResponse> {
    const idx = mockOrders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { success: false, message: 'Not found' } as any;
    const updated: P2POrder = {
      ...mockOrders[idx],
      status: 'payment_confirmed',
      updatedAt: nowIso(),
      timeline: [
        ...mockOrders[idx].timeline,
        {
          id: `tl-${Date.now()}`,
          orderId,
          action: 'payment_confirmed',
          description: 'Pago confirmado por el vendedor',
          actor: 'seller',
          timestamp: nowIso(),
        },
      ],
    };
    mockOrders[idx] = updated;
    return { success: true, data: updated, message: 'Payment confirmed' };
  }

  /**
   * Release crypto for completed order
   */
  async releaseCrypto(
    orderId: string,
    authToken?: string
  ): Promise<P2PUpdateOrderResponse> {
    const idx = mockOrders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { success: false, message: 'Not found' } as any;
    const updated: P2POrder = {
      ...mockOrders[idx],
      status: 'completed',
      updatedAt: nowIso(),
      completedAt: nowIso(),
      timeline: [
        ...mockOrders[idx].timeline,
        {
          id: `tl-${Date.now()}`,
          orderId,
          action: 'crypto_released',
          description: 'Cripto liberada por el vendedor',
          actor: 'seller',
          timestamp: nowIso(),
        },
      ],
    };
    mockOrders[idx] = updated;
    return { success: true, data: updated, message: 'Completed' };
  }

  // ===========================================
  // CHAT OPERATIONS
  // ===========================================

  /**
   * Get chat messages for an order
   */
  async getChatMessages(
    orderId: string,
    pagination?: { page: number; limit: number },
    authToken?: string
  ): Promise<P2PGetChatMessagesResponse> {
    const messages = mockChat[orderId] || [];
    return { success: true, data: messages, message: 'Mock chat messages' };
  }

  /**
   * Send a chat message
   */
  async sendChatMessage(
    messageData: P2PSendMessageForm,
    authToken?: string
  ): Promise<P2PSendChatMessageResponse> {
    const newMessage: P2PChatMessage = {
      id: `msg-${Date.now()}`,
      orderId: messageData.orderId,
      senderId: 'current-user-id',
      senderType: 'buyer',
      type: messageData.type,
      content: messageData.content,
      status: 'sent',
      isRead: false,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    } as P2PChatMessage;
    if (!mockChat[messageData.orderId]) mockChat[messageData.orderId] = [];
    mockChat[messageData.orderId].push(newMessage);
    return { success: true, data: newMessage, message: 'Message sent' };
  }

  /**
   * Mark messages as read
   */
  async markMessagesAsRead(
    orderId: string,
    messageIds: string[],
    authToken?: string
  ): Promise<P2PServiceResponse<void>> {
    // Mark messages as read in-memory
    const list = mockChat[orderId] || [];
    mockChat[orderId] = list.map(m => messageIds.includes(m.id) ? { ...m, isRead: true, updatedAt: nowIso(), readAt: nowIso() } as any : m);
    return { success: true, message: 'Marked as read' } as any;
  }

  // ===========================================
  // MARKET DATA OPERATIONS
  // ===========================================

  /**
   * Get current exchange rates
   */
  async getExchangeRates(): Promise<P2PGetExchangeRatesResponse> {
    const now = new Date().toISOString();
    return {
      success: true,
      data: [
        {
          pair: 'USDT/BOB',
          price: 6.98,
          change24h: 0.03,
          changePercentage24h: 0.43,
          high24h: 7.05,
          low24h: 6.9,
          volume24h: 125000,
          timestamp: now,
          source: 'mock',
        },
      ],
      message: 'Mock exchange rates',
    };
  }

  /**
   * Get comprehensive market data
   */
  async getMarketData(): Promise<P2PGetMarketDataResponse> {
    const now = new Date().toISOString();
    return {
      success: true,
      data: {
        rates: [
          {
            pair: 'USDT/BOB',
            price: 6.98,
            change24h: 0.03,
            changePercentage24h: 0.43,
            high24h: 7.05,
            low24h: 6.9,
            volume24h: 125000,
            timestamp: now,
            source: 'mock',
          },
        ],
        marketStats: {
          totalVolume24h: 1250.75,
          totalTrades24h: 127,
          averagePrice: 6.95,
          priceSpread: {
            buy: { min: 6.85, max: 7.1, average: 6.95 },
            sell: { min: 6.9, max: 7.15, average: 7.02 },
          },
          activeAdvertisements: 23,
          onlineTraders: 8,
        },
        lastUpdated: now,
      },
      message: 'Mock market data',
    };
  }

  /**
   * Get price history
   */
  async getPriceHistory(
    pair: string,
    timeframe: '1h' | '24h' | '7d' | '30d' = '24h'
  ): Promise<P2PServiceResponse<Array<{ timestamp: string; price: number }>>> {
    return p2pRequest(`/market/history?pair=${pair}&timeframe=${timeframe}`);
  }

  // ===========================================
  // USER PROFILE OPERATIONS
  // ===========================================

  /**
   * Get user profile for P2P trading
   */
  async getUserProfile(
    userId: string,
    authToken?: string
  ): Promise<P2PServiceResponse<P2PUserProfile>> {
    return p2pRequest<P2PUserProfile>(`/users/${userId}`, {
      headers: getAuthHeaders(authToken),
    });
  }

  /**
   * Update user P2P profile
   */
  async updateUserProfile(
    userId: string,
    profileData: Partial<P2PUserProfile>,
    authToken?: string
  ): Promise<P2PServiceResponse<P2PUserProfile>> {
    return p2pRequest<P2PUserProfile>(`/users/${userId}`, {
      method: "PUT",
      body: JSON.stringify(profileData),
      headers: getAuthHeaders(authToken),
    });
  }

  /**
   * Get user trading statistics
   */
  async getUserStatistics(
    userId: string,
    period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all_time' = 'all_time',
    authToken?: string
  ): Promise<P2PServiceResponse<P2PTradingStatistics>> {
    return p2pRequest<P2PTradingStatistics>(`/users/${userId}/statistics?period=${period}`, {
      headers: getAuthHeaders(authToken),
    });
  }

  // ===========================================
  // DISPUTE OPERATIONS
  // ===========================================

  /**
   * Create a dispute for an order
   */
  async createDispute(
    orderId: string,
    disputeData: {
      reason: string;
      description: string;
      evidence?: string[];
    },
    authToken?: string
  ): Promise<P2PServiceResponse<any>> {
    return p2pRequest(`/orders/${orderId}/dispute`, {
      method: "POST",
      body: JSON.stringify(disputeData),
      headers: getAuthHeaders(authToken),
    });
  }

  /**
   * Add evidence to a dispute
   */
  async addDisputeEvidence(
    disputeId: string,
    evidence: {
      type: 'text' | 'image' | 'document';
      content: string;
      description?: string;
    },
    authToken?: string
  ): Promise<P2PServiceResponse<any>> {
    return p2pRequest(`/disputes/${disputeId}/evidence`, {
      method: "POST",
      body: JSON.stringify(evidence),
      headers: getAuthHeaders(authToken),
    });
  }

  // ===========================================
  // IMAGE UPLOAD OPERATIONS
  // ===========================================

  /**
   * Upload image for payment proof or profile
   */
  async uploadImage(
    imageFile: {
      uri: string;
      type: string;
      name: string;
    },
    purpose: 'payment_proof' | 'profile_avatar' | 'dispute_evidence',
    authToken?: string
  ): Promise<P2PServiceResponse<{ imageUrl: string; imageId: string }>> {
    const formData = new FormData();
    formData.append('image', imageFile as any);
    formData.append('purpose', purpose);

    return p2pRequest("/upload/image", {
      method: "POST",
      body: formData,
      headers: {
        ...getAuthHeaders(authToken),
        // Remove Content-Type to let the browser set it with boundary
        "Content-Type": "multipart/form-data",
      },
    });
  }

  // ===========================================
  // UTILITY METHODS
  // ===========================================

  /**
   * Check service health and configuration
   */
  async checkServiceHealth(): Promise<P2PServiceResponse<{ status: string; timestamp: string }>> {
    return p2pRequest("/health");
  }

  /**
   * Get supported payment methods
   */
  async getPaymentMethods(): Promise<P2PServiceResponse<P2PPaymentMethod[]>> {
    return { success: true, data: mockPaymentMethods, message: 'Mock payment methods' };
  }

  /**
   * Get supported currencies
   */
  async getSupportedCurrencies(): Promise<P2PServiceResponse<any[]>> {
    return p2pRequest("/config/currencies");
  }
}

// Export singleton instance
export const p2pService = new P2PService();
export default p2pService;