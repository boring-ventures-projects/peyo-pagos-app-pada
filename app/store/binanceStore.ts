/**
 * Binance Store
 * Zustand store for managing Binance P2P exchange rate data
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { debouncedStorage } from '../utils/zustandPersistConfig';
import { binanceP2PService } from '../services/binanceP2PService';
import {
  ExchangeRateResult,
  BinanceP2PAnalytics,
} from '../types/BinanceTypes';

// Store state interface
interface BinanceStoreState {
  // Exchange rates
  rates: Record<string, ExchangeRateResult>;
  isLoading: boolean;
  lastError: string | null;
  
  // Cache status
  lastUpdateAt: number | null;
  cacheValidUntil: number | null;
  
  // Analytics
  analytics: BinanceP2PAnalytics;
  
  // Configuration
  preferredCurrency: string;
  autoRefreshEnabled: boolean;
  refreshInterval: number; // milliseconds
}

// Store actions interface
interface BinanceStoreActions {
  // Rate management
  fetchRate: (amount: number, currency?: string, forceRefresh?: boolean) => Promise<ExchangeRateResult>;
  getCurrentRate: (currency?: string) => ExchangeRateResult | null;
  clearRate: (currency?: string) => void;
  
  // Cache management
  refreshCache: () => Promise<void>;
  clearCache: () => Promise<void>;
  isCacheValid: (currency?: string) => boolean;
  
  // Settings
  setPreferredCurrency: (currency: string) => void;
  setAutoRefresh: (enabled: boolean) => void;
  setRefreshInterval: (interval: number) => void;
  
  // Analytics
  getAnalytics: () => BinanceP2PAnalytics;
  resetAnalytics: () => void;
  
  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;
  
  // Health check
  healthCheck: () => Promise<{ healthy: boolean; details: any }>;
}

type BinanceStore = BinanceStoreState & BinanceStoreActions;

const initialState: BinanceStoreState = {
  // Exchange rates
  rates: {},
  isLoading: false,
  lastError: null,
  
  // Cache status
  lastUpdateAt: null,
  cacheValidUntil: null,
  
  // Analytics
  analytics: {
    requestCount: 0,
    cacheHitCount: 0,
    errorCount: 0,
    averageResponseTime: 0,
    lastRequestTime: 0,
    rateHistory: [],
  },
  
  // Configuration
  preferredCurrency: 'BOB',
  autoRefreshEnabled: true,
  refreshInterval: 300000, // 5 minutes
};

export const useBinanceStore = create<BinanceStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      /**
       * Fetch exchange rate
       */
      fetchRate: async (
        amount: number, 
        currency: string = 'BOB', 
        forceRefresh: boolean = false
      ): Promise<ExchangeRateResult> => {
        const state = get();
        
        console.log('📈 Binance Store: Fetching rate for', amount, currency);
        
        // Check if we already have a valid cached rate and don't force refresh
        if (!forceRefresh && state.rates[currency]) {
          const cachedRate = state.rates[currency];
          const now = Date.now();
          
          // Check if cache is still valid (5 minutes)
          if (cachedRate.timestamp && (now - cachedRate.timestamp) < 300000) {
            console.log('💰 Using cached Binance rate:', cachedRate.rate);
            return cachedRate;
          }
        }

        set({ isLoading: true, lastError: null });

        try {
          const result = await binanceP2PService.getExchangeRate(amount, currency, forceRefresh);
          
          if (result.success) {
            // Update store with new rate
            const updatedRates = {
              ...state.rates,
              [currency]: result,
            };
            
            set({
              rates: updatedRates,
              isLoading: false,
              lastUpdateAt: Date.now(),
              cacheValidUntil: Date.now() + 300000, // 5 minutes
              lastError: null,
            });

            console.log('✅ Binance rate fetched and cached:', result.rate, currency);
          } else {
            set({
              isLoading: false,
              lastError: result.error || 'Failed to fetch exchange rate',
            });

            console.error('❌ Binance rate fetch failed:', result.error);
          }

          // Update analytics
          const analytics = binanceP2PService.getAnalytics();
          set({ analytics });

          return result;

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          console.error('❌ Binance rate fetch error:', error);
          
          set({
            isLoading: false,
            lastError: errorMessage,
          });

          return {
            success: false,
            currency,
            amount,
            timestamp: Date.now(),
            source: 'binance_p2p',
            error: errorMessage,
            cached: false,
          };
        }
      },

      /**
       * Get current cached rate
       */
      getCurrentRate: (currency: string = 'BOB'): ExchangeRateResult | null => {
        const state = get();
        return state.rates[currency] || null;
      },

      /**
       * Clear specific rate
       */
      clearRate: (currency?: string) => {
        const state = get();
        
        if (currency) {
          const updatedRates = { ...state.rates };
          delete updatedRates[currency];
          set({ rates: updatedRates });
          console.log('🧹 Cleared rate for currency:', currency);
        } else {
          set({ rates: {} });
          console.log('🧹 Cleared all rates');
        }
      },

      /**
       * Refresh cache for all currencies
       */
      refreshCache: async () => {
        const state = get();
        console.log('🔄 Refreshing Binance rate cache');
        
        // Refresh rates for all cached currencies
        const currencies = Object.keys(state.rates);
        const refreshPromises = currencies.map(currency => 
          get().fetchRate(100, currency, true) // Use 100 as default amount
        );

        try {
          await Promise.all(refreshPromises);
          console.log('✅ Binance cache refreshed for', currencies.length, 'currencies');
        } catch (error) {
          console.error('❌ Cache refresh error:', error);
          set({ lastError: 'Failed to refresh cache' });
        }
      },

      /**
       * Clear entire cache
       */
      clearCache: async () => {
        set({
          rates: {},
          lastUpdateAt: null,
          cacheValidUntil: null,
        });

        // Also clear service cache
        await binanceP2PService.clearCache();
        console.log('🧹 Binance cache completely cleared');
      },

      /**
       * Check if cache is valid
       */
      isCacheValid: (currency: string = 'BOB'): boolean => {
        const state = get();
        const rate = state.rates[currency];
        
        if (!rate) return false;
        
        const now = Date.now();
        return !!(rate.timestamp && (now - rate.timestamp) < 300000); // 5 minutes
      },

      /**
       * Set preferred currency
       */
      setPreferredCurrency: (currency: string) => {
        set({ preferredCurrency: currency });
        console.log('💱 Preferred currency set to:', currency);
      },

      /**
       * Set auto refresh
       */
      setAutoRefresh: (enabled: boolean) => {
        set({ autoRefreshEnabled: enabled });
        console.log('🔄 Auto refresh', enabled ? 'enabled' : 'disabled');
      },

      /**
       * Set refresh interval
       */
      setRefreshInterval: (interval: number) => {
        set({ refreshInterval: interval });
        console.log('⏰ Refresh interval set to:', interval, 'ms');
      },

      /**
       * Get analytics
       */
      getAnalytics: (): BinanceP2PAnalytics => {
        // Get fresh analytics from service
        const serviceAnalytics = binanceP2PService.getAnalytics();
        
        // Update store analytics
        set({ analytics: serviceAnalytics });
        
        return serviceAnalytics;
      },

      /**
       * Reset analytics
       */
      resetAnalytics: () => {
        const resetAnalytics: BinanceP2PAnalytics = {
          requestCount: 0,
          cacheHitCount: 0,
          errorCount: 0,
          averageResponseTime: 0,
          lastRequestTime: 0,
          rateHistory: [],
        };
        
        set({ analytics: resetAnalytics });
        console.log('📊 Binance analytics reset');
      },

      /**
       * Set error
       */
      setError: (error: string | null) => {
        set({ lastError: error });
      },

      /**
       * Clear error
       */
      clearError: () => {
        set({ lastError: null });
      },

      /**
       * Health check
       */
      healthCheck: async () => {
        try {
          const serviceHealth = await binanceP2PService.healthCheck();
          const state = get();
          
          const storeHealth = {
            hasCachedRates: Object.keys(state.rates).length > 0,
            cacheAge: state.lastUpdateAt ? Date.now() - state.lastUpdateAt : null,
            errorCount: state.analytics.errorCount,
            lastError: state.lastError,
          };

          const overall = serviceHealth.healthy && !state.lastError;

          return {
            healthy: overall,
            details: {
              service: serviceHealth,
              store: storeHealth,
            },
          };

        } catch (error) {
          return {
            healthy: false,
            details: {
              error: error instanceof Error ? error.message : 'Health check failed',
            },
          };
        }
      },
    }),
    {
      name: 'binance-storage',
      storage: createJSONStorage(() => debouncedStorage),
      // Partially persist state
      partialize: (state) => ({
        rates: state.rates,
        lastUpdateAt: state.lastUpdateAt,
        cacheValidUntil: state.cacheValidUntil,
        analytics: state.analytics,
        preferredCurrency: state.preferredCurrency,
        autoRefreshEnabled: state.autoRefreshEnabled,
        refreshInterval: state.refreshInterval,
        // Don't persist: isLoading, lastError
      }),
    }
  )
);

export default useBinanceStore;