import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { p2pService } from '../services/p2pService';
import { p2pWebSocketService } from '../services/p2pWebSocketService';
import {
    P2PAdvertisement,
    P2PAdvertisementFilters,
    P2PChatMessage,
    P2PCreateAdvertisementForm,
    P2PCreateOrderForm,
    P2PExchangeRate,
    P2PFilterState,
    P2PMarketData,
    P2POrder,
    P2POrderStatus,
    P2PPaymentMethod,
    P2PSendMessageForm,
    P2PTradingStatistics,
    P2PUIState,
    P2PUserProfile,
    P2PWebSocketMessage
} from '../types/P2PTypes';
import { debouncedStorage } from '../utils/zustandPersistConfig';

// P2P Store State
interface P2PState {
  // Market data
  marketData: P2PMarketData | null;
  exchangeRates: P2PExchangeRate[];
  lastRateUpdate: string | null;
  
  // Advertisements
  advertisements: P2PAdvertisement[];
  userAdvertisements: P2PAdvertisement[];
  paymentMethods: P2PPaymentMethod[];
  advertisementFilters: P2PAdvertisementFilters;
  selectedAdvertisement: P2PAdvertisement | null;
  
  // Orders
  activeOrders: P2POrder[];
  orderHistory: P2POrder[];
  selectedOrder: P2POrder | null;
  
  // Chat
  chatMessages: Record<string, P2PChatMessage[]>; // orderId -> messages[]
  unreadCounts: Record<string, number>; // orderId -> unread count
  
  // User profile and statistics
  userProfile: P2PUserProfile | null;
  userStatistics: P2PTradingStatistics | null;
  onlineUsers: Set<string>;
  
  // UI state
  ui: P2PUIState;
  filters: P2PFilterState;
  
  // Loading and error states
  isLoading: boolean;
  isConnecting: boolean;
  error: string | null;
  lastSyncAt: string | null;
  
  // WebSocket connection
  isWebSocketConnected: boolean;
  webSocketError: string | null;
}

// P2P Store Actions
interface P2PActions {
  // Market data actions
  loadMarketData: () => Promise<void>;
  loadExchangeRates: () => Promise<void>;
  updateExchangeRate: (rate: P2PExchangeRate) => void;
  
  // Advertisement actions
  loadAdvertisements: (filters?: P2PAdvertisementFilters) => Promise<void>;
  loadUserAdvertisements: (userId: string) => Promise<void>;
  loadAdvertisement: (advertisementId: string) => Promise<void>;
  createAdvertisement: (advertisementData: P2PCreateAdvertisementForm) => Promise<P2PAdvertisement>;
  updateAdvertisement: (advertisementId: string, updates: Partial<P2PCreateAdvertisementForm & { isActive?: boolean }>) => Promise<boolean>;
  deleteAdvertisement: (advertisementId: string) => Promise<boolean>;
  setSelectedAdvertisement: (advertisement: P2PAdvertisement | null) => void;
  // Payment methods
  fetchPaymentMethods: () => Promise<P2PPaymentMethod[]>;
  // My ads
  fetchMyAdvertisements: () => Promise<P2PAdvertisement[]>;
  
  // Order actions
  loadUserOrders: (userId: string) => Promise<void>;
  loadOrder: (orderId: string) => Promise<void>;
  createOrder: (orderData: P2PCreateOrderForm) => Promise<P2POrder>;
  updateOrderStatus: (orderId: string, status: P2POrderStatus) => Promise<boolean>;
  cancelOrder: (orderId: string, reason: string) => Promise<boolean>;
  confirmPayment: (orderId: string, paymentData: any) => Promise<boolean>;
  releaseCrypto: (orderId: string) => Promise<boolean>;
  setSelectedOrder: (order: P2POrder | null) => void;
  // Additional order fetchers for UI screens
  fetchOrderById: (orderId: string) => Promise<P2POrder | null>;
  fetchOrderHistory: () => Promise<P2POrder[]>;
  
  // Chat actions
  loadChatMessages: (orderId: string) => Promise<void>;
  sendChatMessage: (messageData: P2PSendMessageForm) => Promise<boolean>;
  addChatMessage: (message: P2PChatMessage) => void;
  markMessagesAsRead: (orderId: string, messageIds: string[]) => Promise<void>;
  
  // User profile actions
  loadUserProfile: (userId: string) => Promise<void>;
  updateUserProfile: (userId: string, profileData: Partial<P2PUserProfile>) => Promise<boolean>;
  loadUserStatistics: (userId: string, period?: string) => Promise<void>;
  
  // WebSocket actions
  connectWebSocket: (userId: string) => Promise<void>;
  disconnectWebSocket: () => void;
  handleWebSocketMessage: (message: P2PWebSocketMessage) => void;
  joinOrderRoom: (orderId: string) => void;
  leaveOrderRoom: (orderId: string) => void;
  updateUserOnlineStatus: (userId: string, isOnline: boolean) => void;
  
  // Filter and search actions
  updateAdvertisementFilters: (filters: Partial<P2PAdvertisementFilters>) => void;
  clearAdvertisementFilters: () => void;
  setUIState: (updates: Partial<P2PUIState>) => void;
  
  // Utility actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  refreshData: () => Promise<void>;
  resetP2PData: () => void;
}

type P2PStore = P2PState & P2PActions;

const initialState: P2PState = {
  // Market data with proper mock structure
  marketData: {
    rates: [],
    marketStats: {
      totalVolume24h: 1250.75,
      totalTrades24h: 127,
      averagePrice: 6.95,
      priceSpread: {
        buy: { min: 6.85, max: 7.10, average: 6.95 },
        sell: { min: 6.90, max: 7.15, average: 7.02 }
      },
      activeAdvertisements: 23,
      onlineTraders: 8
    },
    lastUpdated: new Date().toISOString()
  },
  exchangeRates: [],
  lastRateUpdate: null,
  
  // Advertisements with mock data
  advertisements: [
    {
      id: 'ad-1',
      userId: 'user-1',
      type: 'buy',
      cryptocurrency: 'USDT',
      fiatCurrency: 'BOB',
      price: 6.95,
      priceType: 'fixed',
      minOrderAmount: 100,
      maxOrderAmount: 5000,
      availableAmount: 2500.50,
      totalAmount: 3000,
      paymentMethods: [
        {
          id: 'pm-qr',
          type: 'bank_transfer',
          name: 'pago_qr',
          displayName: 'Pago QR',
          description: 'Transferencia bancaria mediante QR',
          processingTime: 'Instantáneo',
          isActive: true
        }
      ],
      paymentTimeLimit: 30,
      terms: 'Pago inmediato requerido. Disponible 24/7.',
      requiresVerification: true,
      status: 'active',
      tags: ['fast_trade', 'qr_payment'],
      userProfile: {
        userId: 'user-1',
        username: 'cryptotrader_bo',
        displayName: 'CryptoTrader_BO',
        verificationStatus: 'verified',
        isOnline: true,
        lastSeen: new Date().toISOString(),
        tradingStats: {
          totalTrades: 156,
          completedTrades: 153,
          completionRate: 98.5,
          averageRating: 4.8,
          totalRatings: 145,
          totalVolume: 25000,
          averageResponseTime: 3,
          lastActiveAt: new Date().toISOString()
        },
        reputation: {
          positiveRatings: 140,
          neutralRatings: 5,
          negativeRatings: 0,
          reputationScore: 95,
          badges: ['verified_trader', 'fast_responder']
        },
        preferences: {
          preferredPaymentMethods: ['bank_transfer']
        }
      },
      statistics: {
        totalOrders: 78,
        completedOrders: 76,
        activeOrders: 2,
        viewCount: 234,
        favoriteCount: 12
      },
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'ad-2',
      userId: 'user-2',
      type: 'sell',
      cryptocurrency: 'USDT',
      fiatCurrency: 'BOB',
      price: 7.02,
      priceType: 'fixed',
      minOrderAmount: 200,
      maxOrderAmount: 10000,
      availableAmount: 8750.25,
      totalAmount: 10000,
      paymentMethods: [
        {
          id: 'pm-qr',
          type: 'bank_transfer',
          name: 'pago_qr',
          displayName: 'Pago QR',
          description: 'Transferencia bancaria mediante QR',
          processingTime: 'Instantáneo',
          isActive: true
        }
      ],
      paymentTimeLimit: 45,
      terms: 'Verificación de identidad requerida.',
      requiresVerification: true,
      status: 'active',
      tags: ['verified_only'],
      userProfile: {
        userId: 'user-2',
        username: 'usdtvendedor',
        displayName: 'USDTVendedor',
        verificationStatus: 'verified',
        isOnline: false,
        lastSeen: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        tradingStats: {
          totalTrades: 89,
          completedTrades: 86,
          completionRate: 96.8,
          averageRating: 4.5,
          totalRatings: 82,
          totalVolume: 18500,
          averageResponseTime: 8,
          lastActiveAt: new Date().toISOString()
        },
        reputation: {
          positiveRatings: 78,
          neutralRatings: 4,
          negativeRatings: 0,
          reputationScore: 88,
          badges: ['verified_trader']
        },
        preferences: {
          preferredPaymentMethods: ['bank_transfer']
        }
      },
      statistics: {
        totalOrders: 45,
        completedOrders: 43,
        activeOrders: 1,
        viewCount: 156,
        favoriteCount: 8
      },
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ],
  userAdvertisements: [],
  paymentMethods: [],
  advertisementFilters: {},
  selectedAdvertisement: null,
  
  // Orders
  activeOrders: [],
  orderHistory: [],
  selectedOrder: null,
  
  // Chat
  chatMessages: {},
  unreadCounts: {},
  
  // User profile and statistics
  userProfile: null,
  userStatistics: null,
  onlineUsers: new Set(),
  
  // UI state
  ui: {
    activeTab: 'buy',
    selectedAdvertisement: null,
    selectedOrder: null,
    chatWindowOpen: false,
    filtersVisible: false,
    searchQuery: ''
  },
  filters: {
    advertisements: {},
    orders: {}
  },
  
  // Loading and error states
  isLoading: false,
  isConnecting: false,
  error: null,
  lastSyncAt: null,
  
  // WebSocket connection
  isWebSocketConnected: false,
  webSocketError: null,
};

export const useP2PStore = create<P2PStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ===========================================
      // MARKET DATA ACTIONS
      // ===========================================

      loadMarketData: async () => {
        try {
          set({ isLoading: true, error: null });
          console.log('📈 Loading P2P market data...');
          
          const response = await p2pService.getMarketData();
          if (response.success && response.data) {
            set({
              marketData: response.data,
              lastSyncAt: new Date().toISOString(),
              isLoading: false
            });
            console.log('✅ P2P market data loaded successfully');
          } else {
            set({
              error: response.error?.message || 'Failed to load market data',
              isLoading: false
            });
          }
        } catch (error) {
          console.error('💥 Error loading market data:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
        }
      },

      loadExchangeRates: async () => {
        try {
          console.log('💱 Loading exchange rates...');
          
          const response = await p2pService.getExchangeRates();
          if (response.success && response.data) {
            set({
              exchangeRates: response.data,
              lastRateUpdate: new Date().toISOString()
            });
            console.log('✅ Exchange rates loaded successfully');
          }
        } catch (error) {
          console.error('💥 Error loading exchange rates:', error);
        }
      },

      updateExchangeRate: (rate: P2PExchangeRate) => {
        const { exchangeRates } = get();
        const updatedRates = exchangeRates.map(r => 
          r.pair === rate.pair ? rate : r
        );
        
        // If rate doesn't exist, add it
        if (!exchangeRates.find(r => r.pair === rate.pair)) {
          updatedRates.push(rate);
        }
        
        set({
          exchangeRates: updatedRates,
          lastRateUpdate: new Date().toISOString()
        });
      },

      // ===========================================
      // ADVERTISEMENT ACTIONS
      // ===========================================

      loadAdvertisements: async (filters?: P2PAdvertisementFilters) => {
        try {
          set({ isLoading: true, error: null });
          console.log('📢 Loading advertisements...');
          
          const response = await p2pService.getAdvertisements(filters);
          if (response.success && response.data) {
            set({
              advertisements: response.data,
              lastSyncAt: new Date().toISOString(),
              isLoading: false
            });
            console.log(`✅ Loaded ${response.data.length} advertisements`);
          } else {
            set({
              error: response.error?.message || 'Failed to load advertisements',
              isLoading: false
            });
          }
        } catch (error) {
          console.error('💥 Error loading advertisements:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
        }
      },

      loadUserAdvertisements: async (userId: string) => {
        try {
          console.log(`👤 Loading user advertisements for: ${userId}`);
          
          const response = await p2pService.getUserAdvertisements(userId);
          if (response.success && response.data) {
            set({ userAdvertisements: response.data });
            console.log(`✅ Loaded ${response.data.length} user advertisements`);
          }
        } catch (error) {
          console.error('💥 Error loading user advertisements:', error);
        }
      },

      loadAdvertisement: async (advertisementId: string) => {
        try {
          console.log(`📖 Loading advertisement: ${advertisementId}`);
          
          const response = await p2pService.getAdvertisement(advertisementId);
          if (response.success && response.data) {
            set({ selectedAdvertisement: response.data });
            console.log('✅ Advertisement loaded successfully');
          }
        } catch (error) {
          console.error('💥 Error loading advertisement:', error);
        }
      },

      createAdvertisement: async (advertisementData: P2PCreateAdvertisementForm) => {
        try {
          set({ isLoading: true, error: null });
          console.log('🆕 Creating new advertisement...');
          
          const response = await p2pService.createAdvertisement(advertisementData);
          if (response.success && response.data) {
            const { userAdvertisements } = get();
            set({
              userAdvertisements: [...userAdvertisements, response.data],
              isLoading: false
            });
            console.log('✅ Advertisement created successfully');
            return response.data;
          } else {
            set({
              error: response.error?.message || 'Failed to create advertisement',
              isLoading: false
            });
            throw new Error(response.error?.message || 'Failed to create advertisement');
          }
        } catch (error) {
          console.error('💥 Error creating advertisement:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
          throw error instanceof Error ? error : new Error('Unknown error');
        }
      },

      updateAdvertisement: async (advertisementId: string, updates: Partial<P2PCreateAdvertisementForm & { isActive?: boolean }>) => {
        try {
          set({ isLoading: true, error: null });
          console.log(`✏️ Updating advertisement: ${advertisementId}`);
          
          const response = await p2pService.updateAdvertisement(advertisementId, updates);
          if (response.success && response.data) {
            const { userAdvertisements, advertisements } = get();
            
            set({
              userAdvertisements: userAdvertisements.map(ad => 
                ad.id === advertisementId ? response.data! : ad
              ),
              advertisements: advertisements.map(ad => 
                ad.id === advertisementId ? response.data! : ad
              ),
              isLoading: false
            });
            console.log('✅ Advertisement updated successfully');
            return true;
          } else {
            set({
              error: response.error?.message || 'Failed to update advertisement',
              isLoading: false
            });
            return false;
          }
        } catch (error) {
          console.error('💥 Error updating advertisement:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
          return false;
        }
      },

      deleteAdvertisement: async (advertisementId: string) => {
        try {
          set({ isLoading: true, error: null });
          console.log(`🗑️ Deleting advertisement: ${advertisementId}`);
          
          const response = await p2pService.deleteAdvertisement(advertisementId);
          if (response.success) {
            const { userAdvertisements, advertisements } = get();
            
            set({
              userAdvertisements: userAdvertisements.filter(ad => ad.id !== advertisementId),
              advertisements: advertisements.filter(ad => ad.id !== advertisementId),
              selectedAdvertisement: null,
              isLoading: false
            });
            console.log('✅ Advertisement deleted successfully');
            return true;
          } else {
            set({
              error: response.error?.message || 'Failed to delete advertisement',
              isLoading: false
            });
            return false;
          }
        } catch (error) {
          console.error('💥 Error deleting advertisement:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
          return false;
        }
      },

      setSelectedAdvertisement: (advertisement: P2PAdvertisement | null) => {
        set({ selectedAdvertisement: advertisement });
      },

      // ===========================================
      // ORDER ACTIONS
      // ===========================================

      loadUserOrders: async (userId: string) => {
        try {
          set({ isLoading: true, error: null });
          console.log(`📋 Loading orders for user: ${userId}`);
          
          const response = await p2pService.getUserOrders(userId);
          if (response.success && response.data) {
            const activeOrders = response.data.filter(order => 
              !['completed', 'cancelled', 'expired'].includes(order.status)
            );
            const orderHistory = response.data.filter(order => 
              ['completed', 'cancelled', 'expired'].includes(order.status)
            );
            
            set({
              activeOrders,
              orderHistory,
              lastSyncAt: new Date().toISOString(),
              isLoading: false
            });
            console.log(`✅ Loaded ${response.data.length} orders`);
          } else {
            set({
              error: response.error?.message || 'Failed to load orders',
              isLoading: false
            });
          }
        } catch (error) {
          console.error('💥 Error loading orders:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
        }
      },

      loadOrder: async (orderId: string) => {
        try {
          console.log(`📖 Loading order: ${orderId}`);
          
          const response = await p2pService.getOrder(orderId);
          if (response.success && response.data) {
            set({ selectedOrder: response.data });
            console.log('✅ Order loaded successfully');
          }
        } catch (error) {
          console.error('💥 Error loading order:', error);
        }
      },

      createOrder: async (orderData: P2PCreateOrderForm) => {
        try {
          set({ isLoading: true, error: null });
          console.log('🆕 Creating new order...');
          
          const response = await p2pService.createOrder(orderData);
          if (response.success && response.data) {
            const { activeOrders } = get();
            set({
              activeOrders: [...activeOrders, response.data],
              selectedOrder: response.data,
              isLoading: false
            });
            console.log('✅ Order created successfully');
            return response.data;
          } else {
            set({
              error: response.error?.message || 'Failed to create order',
              isLoading: false
            });
            throw new Error(response.error?.message || 'Failed to create order');
          }
        } catch (error) {
          console.error('💥 Error creating order:', error);
          set({
            error: error instanceof Error ? error.message : 'Unknown error',
            isLoading: false
          });
          throw error instanceof Error ? error : new Error('Unknown error');
        }
      },

      // Helpers used by UI screens
      fetchOrderById: async (orderId: string) => {
        try {
          const response = await p2pService.getOrder(orderId);
          if (response.success && response.data) {
            set({ selectedOrder: response.data });
            return response.data;
          }
          return null;
        } catch (error) {
          console.error('💥 Error fetching order by id:', error);
          return null;
        }
      },

      fetchOrderHistory: async (): Promise<P2POrder[]> => {
        try {
          // Using mock current user id for UI
          const currentUserId = 'current-user-id';
          const response = await p2pService.getUserOrders(currentUserId);
          if (response.success && response.data) {
            // Also populate store slices for screens that rely on them
            const activeOrders = response.data.filter(order => 
              !['completed', 'cancelled', 'expired'].includes(order.status)
            );
            const orderHistory = response.data.filter(order => 
              ['completed', 'cancelled', 'expired'].includes(order.status)
            );
            set({ activeOrders, orderHistory });
            return response.data;
          }
          return [];
        } catch (error) {
          console.error('💥 Error fetching order history:', error);
          return [];
        }
      },

      // ===========================================
      // MY ADVERTISEMENTS HELPERS
      // ===========================================

      fetchMyAdvertisements: async (): Promise<P2PAdvertisement[]> => {
        try {
          // Mock current user id aligned with service mock ads
          const mockUserId = 'user-1';
          const response = await p2pService.getUserAdvertisements(mockUserId);
          if (response.success && response.data) {
            set({ userAdvertisements: response.data });
            return response.data;
          }
          return [];
        } catch (error) {
          console.error('💥 Error fetching my advertisements:', error);
          return [];
        }
      },

      updateOrderStatus: async (orderId: string, status: P2POrderStatus) => {
        try {
          console.log(`🔄 Updating order status: ${orderId} -> ${status}`);
          
          const response = await p2pService.updateOrderStatus(orderId, status);
          if (response.success && response.data) {
            const { activeOrders, orderHistory } = get();
            const updatedOrder = response.data;
            
            // Update order in appropriate list
            const isHistoryStatus = ['completed', 'cancelled', 'expired'].includes(status);
            
            if (isHistoryStatus) {
              set({
                activeOrders: activeOrders.filter(order => order.id !== orderId),
                orderHistory: [...orderHistory, updatedOrder],
                selectedOrder: get().selectedOrder?.id === orderId ? updatedOrder : get().selectedOrder
              });
            } else {
              set({
                activeOrders: activeOrders.map(order => 
                  order.id === orderId ? updatedOrder : order
                ),
                selectedOrder: get().selectedOrder?.id === orderId ? updatedOrder : get().selectedOrder
              });
            }
            
            console.log('✅ Order status updated successfully');
            return true;
          }
          return false;
        } catch (error) {
          console.error('💥 Error updating order status:', error);
          return false;
        }
      },

      cancelOrder: async (orderId: string, reason: string) => {
        try {
          console.log(`❌ Cancelling order: ${orderId}`);
          
          const response = await p2pService.cancelOrder(orderId, reason);
          if (response.success) {
            await get().updateOrderStatus(orderId, 'cancelled');
            return true;
          }
          return false;
        } catch (error) {
          console.error('💥 Error cancelling order:', error);
          return false;
        }
      },

      confirmPayment: async (orderId: string, paymentData: any) => {
        try {
          console.log(`💳 Confirming payment for order: ${orderId}`);
          
          const response = await p2pService.confirmPayment(orderId, paymentData);
          if (response.success) {
            await get().updateOrderStatus(orderId, 'payment_confirmed');
            return true;
          }
          return false;
        } catch (error) {
          console.error('💥 Error confirming payment:', error);
          return false;
        }
      },

      releaseCrypto: async (orderId: string) => {
        try {
          console.log(`🚀 Releasing crypto for order: ${orderId}`);
          
          const response = await p2pService.releaseCrypto(orderId);
          if (response.success) {
            await get().updateOrderStatus(orderId, 'completed');
            return true;
          }
          return false;
        } catch (error) {
          console.error('💥 Error releasing crypto:', error);
          return false;
        }
      },

      setSelectedOrder: (order: P2POrder | null) => {
        set({ selectedOrder: order });
      },

      // ===========================================
      // CHAT ACTIONS
      // ===========================================

      loadChatMessages: async (orderId: string) => {
        try {
          console.log(`💬 Loading chat messages for order: ${orderId}`);
          
          const response = await p2pService.getChatMessages(orderId);
          if (response.success && response.data) {
            const { chatMessages } = get();
            set({
              chatMessages: {
                ...chatMessages,
                [orderId]: response.data
              }
            });
            console.log(`✅ Loaded ${response.data.length} chat messages`);
          }
        } catch (error) {
          console.error('💥 Error loading chat messages:', error);
        }
      },

      sendChatMessage: async (messageData: P2PSendMessageForm) => {
        try {
          console.log(`📤 Sending chat message for order: ${messageData.orderId}`);
          
          const response = await p2pService.sendChatMessage(messageData);
          if (response.success && response.data) {
            const { chatMessages } = get();
            const orderMessages = chatMessages[messageData.orderId] || [];
            
            set({
              chatMessages: {
                ...chatMessages,
                [messageData.orderId]: [...orderMessages, response.data]
              }
            });
            
            // Also send via WebSocket for real-time delivery
            if (get().isWebSocketConnected) {
              p2pWebSocketService.sendMessage({
                type: 'chat_message',
                payload: response.data
              });
            }
            
            console.log('✅ Chat message sent successfully');
            return true;
          }
          return false;
        } catch (error) {
          console.error('💥 Error sending chat message:', error);
          return false;
        }
      },

      addChatMessage: (message: P2PChatMessage) => {
        const { chatMessages, unreadCounts } = get();
        const orderMessages = chatMessages[message.orderId] || [];
        
        set({
          chatMessages: {
            ...chatMessages,
            [message.orderId]: [...orderMessages, message]
          },
          unreadCounts: {
            ...unreadCounts,
            [message.orderId]: (unreadCounts[message.orderId] || 0) + 1
          }
        });
      },

      markMessagesAsRead: async (orderId: string, messageIds: string[]) => {
        try {
          await p2pService.markMessagesAsRead(orderId, messageIds);
          const { unreadCounts } = get();
          set({
            unreadCounts: {
              ...unreadCounts,
              [orderId]: 0
            }
          });
        } catch (error) {
          console.error('💥 Error marking messages as read:', error);
        }
      },

      // ===========================================
      // USER PROFILE ACTIONS
      // ===========================================

      loadUserProfile: async (userId: string) => {
        try {
          console.log(`👤 Loading user profile: ${userId}`);
          
          const response = await p2pService.getUserProfile(userId);
          if (response.success && response.data) {
            set({ userProfile: response.data });
            console.log('✅ User profile loaded successfully');
          }
        } catch (error) {
          console.error('💥 Error loading user profile:', error);
        }
      },

      updateUserProfile: async (userId: string, profileData: Partial<P2PUserProfile>) => {
        try {
          console.log(`✏️ Updating user profile: ${userId}`);
          
          const response = await p2pService.updateUserProfile(userId, profileData);
          if (response.success && response.data) {
            set({ userProfile: response.data });
            console.log('✅ User profile updated successfully');
            return true;
          }
          return false;
        } catch (error) {
          console.error('💥 Error updating user profile:', error);
          return false;
        }
      },

      loadUserStatistics: async (userId: string, period: string = 'all_time') => {
        try {
          console.log(`📊 Loading user statistics: ${userId}`);
          
          const response = await p2pService.getUserStatistics(userId, period as any);
          if (response.success && response.data) {
            set({ userStatistics: response.data });
            console.log('✅ User statistics loaded successfully');
          }
        } catch (error) {
          console.error('💥 Error loading user statistics:', error);
        }
      },

      // ===========================================
      // WEBSOCKET ACTIONS
      // ===========================================

      connectWebSocket: async (userId: string) => {
        try {
          set({ isConnecting: true, webSocketError: null });
          console.log('🔌 Connecting to P2P WebSocket...');
          
          await p2pWebSocketService.connect(userId);
          
          // Subscribe to WebSocket events
          p2pWebSocketService.subscribe('all', get().handleWebSocketMessage);
          
          // Subscribe to connection status changes
          p2pWebSocketService.onConnectionStatus((status) => {
            set({
              isWebSocketConnected: status === 'connected',
              isConnecting: status === 'connecting',
              webSocketError: status === 'error' ? 'WebSocket connection error' : null
            });
          });
          
          set({
            isWebSocketConnected: true,
            isConnecting: false
          });
          
          console.log('✅ P2P WebSocket connected successfully');
        } catch (error) {
          console.error('💥 Error connecting to WebSocket:', error);
          set({
            isConnecting: false,
            webSocketError: error instanceof Error ? error.message : 'Connection failed'
          });
        }
      },

      disconnectWebSocket: () => {
        console.log('🔌 Disconnecting P2P WebSocket...');
        p2pWebSocketService.disconnect();
        set({
          isWebSocketConnected: false,
          isConnecting: false,
          webSocketError: null
        });
      },

      handleWebSocketMessage: (message: P2PWebSocketMessage) => {
        console.log('📨 Received WebSocket message:', message.type);
        
        switch (message.type) {
          case 'price_update':
            get().updateExchangeRate(message.payload);
            break;
            
          case 'order_update':
            const orderUpdate = message.payload;
            get().updateOrderStatus(orderUpdate.orderId, orderUpdate.status);
            break;
            
          case 'chat_message':
            get().addChatMessage(message.payload);
            break;
            
          case 'user_online':
          case 'user_offline':
            get().updateUserOnlineStatus(
              message.payload.userId, 
              message.type === 'user_online'
            );
            break;
        }
      },

      joinOrderRoom: (orderId: string) => {
        if (get().isWebSocketConnected) {
          p2pWebSocketService.joinOrderRoom(orderId);
        }
      },

      leaveOrderRoom: (orderId: string) => {
        if (get().isWebSocketConnected) {
          p2pWebSocketService.leaveOrderRoom(orderId);
        }
      },

      updateUserOnlineStatus: (userId: string, isOnline: boolean) => {
        const { onlineUsers } = get();
        const newOnlineUsers = new Set(onlineUsers);
        
        if (isOnline) {
          newOnlineUsers.add(userId);
        } else {
          newOnlineUsers.delete(userId);
        }
        
        set({ onlineUsers: newOnlineUsers });
      },

      // ===========================================
      // FILTER AND SEARCH ACTIONS
      // ===========================================

      updateAdvertisementFilters: (filters: Partial<P2PAdvertisementFilters>) => {
        const { advertisementFilters } = get();
        set({
          advertisementFilters: { ...advertisementFilters, ...filters }
        });
      },

      clearAdvertisementFilters: () => {
        set({ advertisementFilters: {} });
      },

      setUIState: (updates: Partial<P2PUIState>) => {
        const { ui } = get();
        set({
          ui: { ...ui, ...updates }
        });
      },

      // ===========================================
      // UTILITY ACTIONS
      // ===========================================

      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      clearError: () => {
        set({ error: null });
      },

      refreshData: async () => {
        console.log('🔄 Refreshing P2P data...');
        try {
          await Promise.all([
            get().loadMarketData(),
            get().loadExchangeRates(),
            get().loadAdvertisements()
          ]);
          console.log('✅ P2P data refresh completed');
        } catch (error) {
          console.error('💥 Error refreshing P2P data:', error);
        }
      },

      resetP2PData: () => {
        console.log('🔄 Resetting P2P data...');
        set({
          ...initialState,
          // Keep WebSocket connection status
          isWebSocketConnected: get().isWebSocketConnected,
          isConnecting: get().isConnecting
        });
      },

      // ===========================================
      // PAYMENT METHODS
      // ===========================================

      fetchPaymentMethods: async (): Promise<P2PPaymentMethod[]> => {
        try {
          console.log('💳 Loading payment methods...');
          const response = await p2pService.getPaymentMethods();
          if (response.success && response.data) {
            set({ paymentMethods: response.data });
            console.log(`✅ Loaded ${response.data.length} payment methods`);
            return response.data;
          }
          console.warn('⚠️ No payment methods returned, using empty list');
          set({ paymentMethods: [] });
          return [];
        } catch (error) {
          console.error('💥 Error loading payment methods:', error);
          set({ paymentMethods: [] });
          return [];
        }
      },
    }),
    {
      name: 'p2p-storage',
      storage: createJSONStorage(() => debouncedStorage),
      // Partial persistence - don't persist loading states and WebSocket connection
      partialize: (state) => ({
        // Market data
        marketData: state.marketData,
        exchangeRates: state.exchangeRates,
        lastRateUpdate: state.lastRateUpdate,
        
        // Advertisements
        advertisements: state.advertisements,
        userAdvertisements: state.userAdvertisements,
        advertisementFilters: state.advertisementFilters,
        
        // Orders (only persist completed/cancelled orders in history)
        orderHistory: state.orderHistory,
        
        // User data
        userProfile: state.userProfile,
        userStatistics: state.userStatistics,
        
        // UI state preferences
        ui: {
          activeTab: state.ui.activeTab,
          searchQuery: state.ui.searchQuery
        },
        filters: state.filters,
        
        // Sync timestamp
        lastSyncAt: state.lastSyncAt,
        
        // Don't persist: isLoading, error, activeOrders, chatMessages, 
        // WebSocket connection state, selectedOrder, selectedAdvertisement
      }),
    }
  )
);

export default useP2PStore;