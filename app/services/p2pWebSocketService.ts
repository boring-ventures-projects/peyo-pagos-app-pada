// Mock P2P WebSocket Service for UI Development
// This service simulates real-time updates without requiring actual backend infrastructure

import {
  P2PChatMessage,
  P2PChatWebSocketMessage,
  P2PExchangeRate,
  P2POrderStatus,
  P2POrderUpdateMessage,
  P2PPriceUpdateMessage,
  P2PUserStatusMessage,
  P2PWebSocketMessage
} from '../types/P2PTypes';

type WebSocketEventCallback = (message: P2PWebSocketMessage) => void;
type ConnectionStatusCallback = (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void;

/**
 * Mock P2P WebSocket Service following singleton pattern
 * Simulates real-time updates for P2P trading UI components
 */
class P2PWebSocketService {
  private static instance: P2PWebSocketService;
  private eventCallbacks: Map<string, WebSocketEventCallback[]> = new Map();
  private connectionCallbacks: ConnectionStatusCallback[] = [];
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private simulationIntervals: Map<string, NodeJS.Timeout> = new Map();
  private mockOrderId: string | null = null;
  private mockUserId: string | null = null;

  private constructor() {
    // Private constructor for singleton pattern
  }

  public static getInstance(): P2PWebSocketService {
    if (!P2PWebSocketService.instance) {
      P2PWebSocketService.instance = new P2PWebSocketService();
    }
    return P2PWebSocketService.instance;
  }

  /**
   * Connect to P2P WebSocket (mock implementation)
   */
  public connect(userId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.mockUserId = userId;
      this.notifyConnectionStatus('connecting');
      
      console.log('🤝 Connecting to P2P WebSocket (mock)...');
      
      // Simulate connection delay
      setTimeout(() => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.notifyConnectionStatus('connected');
        
        console.log('✅ P2P WebSocket connected (mock)');
        
        // Start mock data simulations
        this.startMockSimulations();
        
        resolve();
      }, 1000);
    });
  }

  /**
   * Disconnect from P2P WebSocket
   */
  public disconnect(): void {
    console.log('🔌 Disconnecting P2P WebSocket (mock)...');
    
    this.isConnected = false;
    this.stopMockSimulations();
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    
    this.notifyConnectionStatus('disconnected');
    console.log('✅ P2P WebSocket disconnected (mock)');
  }

  /**
   * Subscribe to specific event types
   */
  public subscribe(
    eventType: 'price_update' | 'order_update' | 'chat_message' | 'user_status' | 'all',
    callback: WebSocketEventCallback
  ): () => void {
    if (!this.eventCallbacks.has(eventType)) {
      this.eventCallbacks.set(eventType, []);
    }
    
    this.eventCallbacks.get(eventType)!.push(callback);
    
    console.log(`🔔 Subscribed to P2P WebSocket event: ${eventType}`);
    
    // Return unsubscribe function
    return () => {
      const callbacks = this.eventCallbacks.get(eventType);
      if (callbacks) {
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
          console.log(`🔕 Unsubscribed from P2P WebSocket event: ${eventType}`);
        }
      }
    };
  }

  /**
   * Subscribe to connection status changes
   */
  public onConnectionStatus(callback: ConnectionStatusCallback): () => void {
    this.connectionCallbacks.push(callback);
    
    // Return unsubscribe function
    return () => {
      const index = this.connectionCallbacks.indexOf(callback);
      if (index > -1) {
        this.connectionCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Send message (mock implementation for chat)
   */
  public sendMessage(message: {
    type: 'chat_message' | 'order_action';
    payload: any;
  }): void {
    if (!this.isConnected) {
      console.warn('⚠️ Cannot send message: WebSocket not connected');
      return;
    }
    
    console.log('📤 Sending P2P WebSocket message (mock):', message);
    
    // Simulate message acknowledgment
    setTimeout(() => {
      if (message.type === 'chat_message') {
        this.simulateIncomingMessage(message.payload);
      }
    }, 500);
  }

  /**
   * Join order room for real-time updates
   */
  public joinOrderRoom(orderId: string): void {
    console.log(`🏠 Joining order room: ${orderId} (mock)`);
    this.mockOrderId = orderId;
    
    // Start order-specific simulations
    this.startOrderSimulations(orderId);
  }

  /**
   * Leave order room
   */
  public leaveOrderRoom(orderId: string): void {
    console.log(`🚪 Leaving order room: ${orderId} (mock)`);
    this.mockOrderId = null;
    
    // Stop order-specific simulations
    this.stopOrderSimulations(orderId);
  }

  /**
   * Get connection status
   */
  public getConnectionStatus(): 'connecting' | 'connected' | 'disconnected' | 'error' {
    if (this.isConnected) return 'connected';
    if (this.reconnectTimeout) return 'connecting';
    return 'disconnected';
  }

  // ===========================================
  // PRIVATE METHODS - MOCK SIMULATIONS
  // ===========================================

  private startMockSimulations(): void {
    // Simulate price updates every 30 seconds
    const priceInterval = setInterval(() => {
      this.simulatePriceUpdate();
    }, 30000);
    this.simulationIntervals.set('price_updates', priceInterval as unknown as NodeJS.Timeout);

    // Simulate user status changes
    const userStatusInterval = setInterval(() => {
      this.simulateUserStatusChange();
    }, 45000);
    this.simulationIntervals.set('user_status', userStatusInterval as unknown as NodeJS.Timeout);

    console.log('🎭 Started mock P2P WebSocket simulations');
  }

  private stopMockSimulations(): void {
    this.simulationIntervals.forEach((interval, key) => {
      clearInterval(interval);
      console.log(`🛑 Stopped simulation: ${key}`);
    });
    this.simulationIntervals.clear();
  }

  private startOrderSimulations(orderId: string): void {
    // Simulate order status updates
    const orderInterval = setInterval(() => {
      this.simulateOrderUpdate(orderId);
    }, 60000); // Every minute
    this.simulationIntervals.set(`order_${orderId}`, orderInterval as unknown as NodeJS.Timeout);

    // Simulate incoming chat messages
    const chatInterval = setInterval(() => {
      this.simulateIncomingChatMessage(orderId);
    }, 120000); // Every 2 minutes
    this.simulationIntervals.set(`chat_${orderId}`, chatInterval as unknown as NodeJS.Timeout);
  }

  private stopOrderSimulations(orderId: string): void {
    const orderKey = `order_${orderId}`;
    const chatKey = `chat_${orderId}`;
    
    [orderKey, chatKey].forEach(key => {
      const interval = this.simulationIntervals.get(key);
      if (interval) {
        clearInterval(interval);
        this.simulationIntervals.delete(key);
      }
    });
  }

  private simulatePriceUpdate(): void {
    const mockRate: P2PExchangeRate = {
      pair: 'USDT/BOB',
      price: 7.2 + (Math.random() - 0.5) * 0.2, // Random price around 7.2 BOB
      change24h: (Math.random() - 0.5) * 0.5,
      changePercentage24h: (Math.random() - 0.5) * 5,
      high24h: 7.4,
      low24h: 7.0,
      volume24h: 150000 + Math.random() * 50000,
      timestamp: new Date().toISOString(),
      source: 'mock_exchange'
    };

    const message: P2PPriceUpdateMessage = {
      type: 'price_update',
      payload: mockRate,
      timestamp: new Date().toISOString()
    };

    this.notifySubscribers('price_update', message);
    this.notifySubscribers('all', message);
  }

  private simulateOrderUpdate(orderId: string): void {
    const statuses: P2POrderStatus[] = ['accepted', 'payment_pending', 'payment_confirmed'];
    const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];

    const message: P2POrderUpdateMessage = {
      type: 'order_update',
      payload: {
        orderId,
        status: randomStatus,
        updates: {
          status: randomStatus,
          updatedAt: new Date().toISOString(),
        }
      },
      timestamp: new Date().toISOString()
    };

    this.notifySubscribers('order_update', message);
    this.notifySubscribers('all', message);
  }

  private simulateIncomingChatMessage(orderId: string): void {
    const mockMessages = [
      "Hola, ¿ya realizaste el pago?",
      "Por favor envía el comprobante cuando hagas la transferencia",
      "Perfecto, liberando los USDT ahora",
      "Gracias por la transacción!"
    ];

    const mockMessage: P2PChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      orderId,
      senderId: 'mock_seller_123',
      senderType: 'seller',
      type: 'text',
      content: mockMessages[Math.floor(Math.random() * mockMessages.length)],
      status: 'sent',
      isRead: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const message: P2PChatWebSocketMessage = {
      type: 'chat_message',
      payload: mockMessage,
      timestamp: new Date().toISOString()
    };

    this.notifySubscribers('chat_message', message);
    this.notifySubscribers('all', message);
  }

  private simulateIncomingMessage(sentMessage: any): void {
    // Simulate echo or response to sent message
    const responseMessage: P2PChatMessage = {
      ...sentMessage,
      id: `msg_${Date.now()}_response`,
      senderId: 'mock_counterpart_456',
      senderType: sentMessage.senderType === 'buyer' ? 'seller' : 'buyer',
      content: "Mensaje recibido, gracias.",
      status: 'sent',
      isRead: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const message: P2PChatWebSocketMessage = {
      type: 'chat_message',
      payload: responseMessage,
      timestamp: new Date().toISOString()
    };

    // Delay the response slightly
    setTimeout(() => {
      this.notifySubscribers('chat_message', message);
      this.notifySubscribers('all', message);
    }, 2000);
  }

  private simulateUserStatusChange(): void {
    const mockUserIds = ['user_123', 'user_456', 'user_789'];
    const randomUserId = mockUserIds[Math.floor(Math.random() * mockUserIds.length)];
    const isOnline = Math.random() > 0.3; // 70% chance of being online

    const message: P2PUserStatusMessage = {
      type: isOnline ? 'user_online' : 'user_offline',
      payload: {
        userId: randomUserId,
        status: isOnline ? 'online' : 'offline',
        lastSeen: isOnline ? undefined : new Date().toISOString()
      },
      timestamp: new Date().toISOString()
    };

    this.notifySubscribers('user_status', message);
    this.notifySubscribers('all', message);
  }

  private notifySubscribers(eventType: string, message: P2PWebSocketMessage): void {
    const callbacks = this.eventCallbacks.get(eventType);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(message);
        } catch (error) {
          console.error('Error in WebSocket callback:', error);
        }
      });
    }
  }

  private notifyConnectionStatus(status: 'connecting' | 'connected' | 'disconnected' | 'error'): void {
    this.connectionCallbacks.forEach(callback => {
      try {
        callback(status);
      } catch (error) {
        console.error('Error in connection status callback:', error);
      }
    });
  }

  // ===========================================
  // PUBLIC MOCK DATA GENERATORS
  // ===========================================

  /**
   * Generate mock advertisement data for testing
   */
  public static generateMockAdvertisements(count: number = 10) {
    const advertisements = [];
    const paymentMethods = ['bank_transfer', 'mobile_money', 'digital_wallet'];
    const types = ['buy', 'sell'];
    
    for (let i = 0; i < count; i++) {
      advertisements.push({
        id: `ad_${i + 1}`,
        userId: `user_${(i % 5) + 1}`,
        userProfile: {
          userId: `user_${(i % 5) + 1}`,
          username: `trader${(i % 5) + 1}`,
          displayName: `Trader ${(i % 5) + 1}`,
          verificationStatus: Math.random() > 0.3 ? 'verified' : 'unverified',
          tradingStats: {
            totalTrades: Math.floor(Math.random() * 100) + 10,
            completedTrades: Math.floor(Math.random() * 90) + 10,
            completionRate: 95 + Math.random() * 5,
            averageRating: 4.0 + Math.random() * 1,
            totalRatings: Math.floor(Math.random() * 50) + 5,
            totalVolume: Math.floor(Math.random() * 50000) + 1000,
            averageResponseTime: Math.floor(Math.random() * 10) + 2,
            lastActiveAt: new Date().toISOString()
          },
          reputation: {
            positiveRatings: Math.floor(Math.random() * 40) + 10,
            neutralRatings: Math.floor(Math.random() * 5),
            negativeRatings: Math.floor(Math.random() * 3),
            reputationScore: 80 + Math.random() * 20,
            badges: ['verified_trader']
          },
          isOnline: Math.random() > 0.4,
          lastSeen: new Date().toISOString()
        },
        type: types[Math.floor(Math.random() * types.length)],
        cryptocurrency: 'USDT',
        fiatCurrency: 'BOB',
        price: 7.0 + Math.random() * 0.4,
        priceType: 'fixed',
        minOrderAmount: 100 + Math.random() * 400,
        maxOrderAmount: 1000 + Math.random() * 4000,
        availableAmount: 500 + Math.random() * 2000,
        totalAmount: 1000 + Math.random() * 3000,
        paymentMethods: [paymentMethods[Math.floor(Math.random() * paymentMethods.length)]],
        paymentTimeLimit: 30,
        terms: "Transferencia rápida y segura. Respondo en menos de 5 minutos.",
        status: 'active',
        isActive: true,
        tags: [],
        statistics: {
          totalOrders: Math.floor(Math.random() * 50),
          completedOrders: Math.floor(Math.random() * 45),
          activeOrders: Math.floor(Math.random() * 3),
          viewCount: Math.floor(Math.random() * 200),
          favoriteCount: Math.floor(Math.random() * 20)
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    
    return advertisements;
  }
}

// Export singleton instance
export const p2pWebSocketService = P2PWebSocketService.getInstance();
export default p2pWebSocketService;