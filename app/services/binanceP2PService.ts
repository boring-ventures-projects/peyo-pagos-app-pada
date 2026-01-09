/**
 * Binance P2P Service
 * Fetches real-time USD/BOB exchange rates from Binance P2P marketplace
 * Includes caching, rate limiting, and comprehensive error handling
 */

import {
    BinanceP2PAnalytics,
    BinanceP2PConfig,
    ExchangeRateCache,
    ExchangeRateResult,
    RateValidationResult
} from '../types/BinanceTypes';
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { formatAmountDisplay, formatAmountInput, INPUT_MAX_DECIMALS } from '@/app/utils/formatters';

// Configuration
const BINANCE_P2P_CONFIG: BinanceP2PConfig = {
  baseUrl: 'https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search',
  searchEndpoint: '/bapi/c2c/v2/friendly/c2c/adv/search',
  defaultAsset: 'USDT',
  defaultRows: 20,
  cacheDuration: 2 * 60 * 1000, // 2 minutes for fresh rates
  rateValidationThreshold: 0.15, // 15% max deviation
  maxOffersForAverage: 5,
  supportedFiats: ['BOB', 'USD', 'EUR', 'PEN', 'CLP', 'COP'],
};

// Cache keys
const CACHE_KEYS = {
  EXCHANGE_RATE: 'binance_p2p_exchange_rate_',
  ANALYTICS: 'binance_p2p_analytics',
  LAST_REQUEST: 'binance_p2p_last_request',
  ERROR_COUNT: 'binance_p2p_error_count',
};

// Rate limiting configuration
const RATE_LIMIT = {
  MAX_REQUESTS_PER_MINUTE: 12, // Conservative limit
  MIN_REQUEST_INTERVAL: 5000, // 5 seconds between requests
};

class BinanceP2PServiceClass {
  private analytics: BinanceP2PAnalytics = {
    requestCount: 0,
    cacheHitCount: 0,
    errorCount: 0,
    averageResponseTime: 0,
    lastRequestTime: 0,
    rateHistory: [],
  };

  private rateLimitQueue: number[] = [];

  constructor() {
    this.loadAnalytics();
  }

  /**
   * Get exchange rate with caching and validation
   */
  async getExchangeRate(
    amount: number, 
    fiat: string = 'BOB',
    forceRefresh: boolean = false
  ): Promise<ExchangeRateResult> {
    const startTime = Date.now();
    
    try {
      // Validate inputs
      const validation = this.validateInputs(amount, fiat);
      if (!validation.isValid) {
        return this.createErrorResult(amount, fiat, validation.reason || 'Invalid input');
      }

      // Check cache first (unless force refresh)
      if (!forceRefresh) {
        const cachedRate = await this.getCachedRate(fiat);
        if (cachedRate) {
          console.log(`💰 Using cached Binance P2P rate: ${cachedRate.rate} ${fiat}/USDT`);
          this.analytics.cacheHitCount++;
          await this.saveAnalytics();
          
          return {
            success: true,
            rate: cachedRate.rate,
            currency: fiat,
            amount,
            convertedAmount: amount * cachedRate.rate,
            timestamp: cachedRate.timestamp,
            source: 'binance_p2p',
            cached: true,
            offersUsed: cachedRate.offersUsed,
          };
        }
      }

      // Check rate limiting
      const rateLimitResult = await this.checkRateLimit();
      if (!rateLimitResult.allowed) {
        return this.createErrorResult(
          amount, 
          fiat, 
          `Rate limited. Try again in ${Math.ceil(rateLimitResult.waitTime / 1000)}s`
        );
      }

      // Fetch fresh rate from Binance P2P
      console.log(`🌐 Fetching fresh Binance P2P rate for ${amount} ${fiat} -> USDT`);
      const rateResult = await this.fetchRateFromAPI(amount, fiat);
      
      // Calculate response time
      const responseTime = Date.now() - startTime;
      this.updateAnalytics(responseTime, rateResult.success);

      if (!rateResult.success) {
        return this.createErrorResult(amount, fiat, rateResult.error || 'Failed to fetch rate');
      }

      // Cache the result
      await this.cacheRate(fiat, rateResult.rate!, rateResult.offersUsed!);

      return {
        success: true,
        rate: rateResult.rate!,
        currency: fiat,
        amount,
        convertedAmount: amount * rateResult.rate!,
        timestamp: Date.now(),
        source: 'binance_p2p',
        cached: false,
        offersUsed: rateResult.offersUsed!,
      };

    } catch (error) {
      this.analytics.errorCount++;
      await this.saveAnalytics();
      
      console.error('❌ Binance P2P service error:', error);
      return this.createErrorResult(
        amount, 
        fiat, 
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  /**
   * Fetch rate from Binance P2P API - EXACT implementation from working test
   */
  private async fetchRateFromAPI(
    amount: number, 
    fiat: string
  ): Promise<{ success: boolean; rate?: number; offersUsed?: number; totalOffers?: number; validOffers?: number; error?: string }> {
    try {
      const payload = {
        page: 1,
        rows: 20,
        asset: 'USDT',
        fiat: fiat,
        tradeType: 'BUY'
      };

      const response = await fetch('https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept-Language': 'en-US,en;q=0.9',
          'Origin': 'https://p2p.binance.com',
          'Referer': 'https://p2p.binance.com/en/trade/sell/USDT',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const offers = data.data || [];

      console.log(`📊 Binance P2P: ${offers.length} offers received for ${amount} ${fiat} -> USDT`);

      if (offers.length === 0) {
        return {
          success: false,
          error: `No offers available for ${amount} ${fiat} -> USDT`,
        };
      }

      // Focus on best prices for accurate market rates
      
      // First pass: Get all offers with valid prices
      const allValidOffers = offers.filter((item: any) => {
        const adv = item?.adv;
        if (!adv) return false;
        
        const price = parseFloat(adv.price);
        
        // Only basic price validation
        if (isNaN(price) || price <= 0) return false;
        
        return true;
      });

      if (allValidOffers.length === 0) {
        return {
          success: false,
          error: 'No hay ofertas con precio válido',
        };
      }

      // Sort ALL offers by price (ascending = best BUY prices first - lowest BOB per USDT)
      allValidOffers.sort((a: any, b: any) => {
        return parseFloat(a.adv.price) - parseFloat(b.adv.price);
      });

      // Take the best 10 offers and remove obvious outliers (>15% above the lowest price)
      const bestOffers = allValidOffers.slice(0, 10);
      const lowestPrice = parseFloat(bestOffers[0].adv.price);
      const outlierThreshold = lowestPrice * 1.15; // 15% above lowest price
      
      const filteredBestOffers = bestOffers.filter((item: any) => {
        const price = parseFloat(item.adv.price);
        return price <= outlierThreshold; // Filter outliers silently
      });

      // Take the best 5 offers for averaging
      const validOffers = filteredBestOffers.slice(0, BINANCE_P2P_CONFIG.maxOffersForAverage);

      // Calculate average from the best offers
      const sum = validOffers.reduce((acc: number, item: any) => acc + parseFloat(item.adv.price), 0);
      const avgPrice = sum / validOffers.length;
      
      const pricesUsed = validOffers.map((item: any) => item.adv.price);
      console.log(`💰 Best rate calculated: ${formatAmountDisplay(avgPrice.toString(), 'BOB')} BOB/USDT (from ${pricesUsed.length} offers: ${pricesUsed.join(', ')})`);

      return {
        success: true,
        rate: parseFloat(formatAmountInput(avgPrice.toString(), 'BOB')),
        offersUsed: validOffers.length,
        totalOffers: offers.length,
        validOffers: validOffers.length,
      };

    } catch (error) {
      console.error('❌ Binance P2P API error:', error);
      return {
        success: false,
        error: error instanceof Error ? (error.message.includes('abort') ? 'Request timeout' : error.message) : 'API request failed',
      };
    }
  }

  /**
   * Get cached rate if still valid
   */
  private async getCachedRate(fiat: string): Promise<ExchangeRateCache | null> {
    try {
      const cacheKey = `${CACHE_KEYS.EXCHANGE_RATE}${fiat}`;
      const cached = await queuedAsyncStorage.getItem(cacheKey);
      
      if (!cached) return null;

      const cacheData: ExchangeRateCache = JSON.parse(cached);
      const now = Date.now();

      // Check if cache is still valid
      if (now > cacheData.expiresAt) {
        await queuedAsyncStorage.removeItem(cacheKey);
        return null;
      }

      return cacheData;
    } catch (error) {
      console.warn('⚠️ Error reading cache:', error);
      return null;
    }
  }

  /**
   * Cache exchange rate
   */
  private async cacheRate(fiat: string, rate: number, offersUsed: number): Promise<void> {
    try {
      const now = Date.now();
      const cacheData: ExchangeRateCache = {
        rate,
        timestamp: now,
        expiresAt: now + BINANCE_P2P_CONFIG.cacheDuration,
        currency: fiat,
        offersUsed,
      };

      const cacheKey = `${CACHE_KEYS.EXCHANGE_RATE}${fiat}`;
      await queuedAsyncStorage.setItem(cacheKey, JSON.stringify(cacheData));
      
      // Also add to rate history
      this.analytics.rateHistory.push({
        rate,
        timestamp: now,
        currency: fiat,
      });

      // Keep only last 50 entries
      if (this.analytics.rateHistory.length > 50) {
        this.analytics.rateHistory = this.analytics.rateHistory.slice(-50);
      }

      console.log(`💾 Cached exchange rate: ${rate} ${fiat}/USDT`);
    } catch (error) {
      console.warn('⚠️ Error caching rate:', error);
    }
  }

  /**
   * Clear all cache (for testing/debugging)
   */
  async clearCache(): Promise<void> {
    try {
      console.log('🧹 Clearing all Binance P2P cache...');
      
      // Clear exchange rate caches for all supported fiats
      for (const fiat of BINANCE_P2P_CONFIG.supportedFiats) {
        const cacheKey = `${CACHE_KEYS.EXCHANGE_RATE}${fiat}`;
        await queuedAsyncStorage.removeItem(cacheKey);
        console.log(`🗑️ Cleared cache for ${fiat}`);
      }
      
      // Clear analytics and rate limiting
      await queuedAsyncStorage.removeItem(CACHE_KEYS.ANALYTICS);
      await queuedAsyncStorage.removeItem(CACHE_KEYS.LAST_REQUEST);
      await queuedAsyncStorage.removeItem(CACHE_KEYS.ERROR_COUNT);
      
      // Reset analytics
      this.analytics = {
        requestCount: 0,
        cacheHitCount: 0,
        errorCount: 0,
        averageResponseTime: 0,
        lastRequestTime: 0,
        rateHistory: [],
      };
      
      console.log('✅ All Binance P2P cache cleared successfully');
    } catch (error) {
      console.error('❌ Error clearing cache:', error);
    }
  }

  /**
   * Validate inputs
   */
  private validateInputs(amount: number, fiat: string): { isValid: boolean; reason?: string } {
    if (!amount || amount <= 0) {
      return { isValid: false, reason: 'Amount must be greater than 0' };
    }

    if (amount > 100000) {
      return { isValid: false, reason: 'Amount too large (max 100,000 USDT)' };
    }

    if (!BINANCE_P2P_CONFIG.supportedFiats.includes(fiat)) {
      return { isValid: false, reason: `Unsupported fiat currency: ${fiat}` };
    }

    return { isValid: true };
  }

  /**
   * Validate calculated rate
   */
  private validateRate(rate: number, fiat: string): RateValidationResult {
    if (!rate || rate <= 0) {
      return {
        isValid: false,
        rate: 0,
        reason: 'Invalid rate calculated',
      };
    }

    // Basic range validation for BOB (should be between 10-20 typically)
    if (fiat === 'BOB') {
      if (rate < 5 || rate > 25) {
        return {
          isValid: false,
          rate,
          reason: `BOB rate ${rate} outside expected range (5-25)`,
        };
      }
    }

    // Check against recent history for anomaly detection
    const recentRates = this.analytics.rateHistory
      .filter(entry => entry.currency === fiat)
      .slice(-5);

    if (recentRates.length > 0) {
      const avgRecentRate = recentRates.reduce((sum, entry) => sum + entry.rate, 0) / recentRates.length;
      const deviation = Math.abs(rate - avgRecentRate) / avgRecentRate;
      
      if (deviation > BINANCE_P2P_CONFIG.rateValidationThreshold) {
        console.warn(`⚠️ Rate deviation detected: ${formatAmountDisplay((deviation * 100).toString())}%`);
        return {
          isValid: false,
          rate,
          deviation: deviation * 100,
          reason: `Rate deviates ${formatAmountDisplay((deviation * 100).toString())}% from recent average`,
          fallbackRate: avgRecentRate,
        };
      }
    }

    return { isValid: true, rate };
  }

  /**
   * Check rate limiting
   */
  private async checkRateLimit(): Promise<{ allowed: boolean; waitTime: number }> {
    const now = Date.now();
    
    // Clean old requests
    this.rateLimitQueue = this.rateLimitQueue.filter(
      timestamp => now - timestamp < 60000 // Keep last minute
    );

    // Check if we've exceeded the rate limit
    if (this.rateLimitQueue.length >= RATE_LIMIT.MAX_REQUESTS_PER_MINUTE) {
      const oldestRequest = Math.min(...this.rateLimitQueue);
      const waitTime = 60000 - (now - oldestRequest);
      return { allowed: false, waitTime };
    }

    // Check minimum interval
    const lastRequest = await queuedAsyncStorage.getItem(CACHE_KEYS.LAST_REQUEST);
    if (lastRequest) {
      const timeSinceLastRequest = now - parseInt(lastRequest);
      if (timeSinceLastRequest < RATE_LIMIT.MIN_REQUEST_INTERVAL) {
        const waitTime = RATE_LIMIT.MIN_REQUEST_INTERVAL - timeSinceLastRequest;
        return { allowed: false, waitTime };
      }
    }

    // Record this request
    this.rateLimitQueue.push(now);
    await queuedAsyncStorage.setItem(CACHE_KEYS.LAST_REQUEST, now.toString());

    return { allowed: true, waitTime: 0 };
  }

  /**
   * Update analytics
   */
  private updateAnalytics(responseTime: number, success: boolean): void {
    this.analytics.requestCount++;
    this.analytics.lastRequestTime = Date.now();
    
    if (success) {
      // Update average response time
      this.analytics.averageResponseTime = 
        (this.analytics.averageResponseTime * (this.analytics.requestCount - 1) + responseTime) / 
        this.analytics.requestCount;
    } else {
      this.analytics.errorCount++;
    }
  }

  /**
   * Save analytics to storage
   */
  private async saveAnalytics(): Promise<void> {
    try {
      await queuedAsyncStorage.setItem(
        CACHE_KEYS.ANALYTICS, 
        JSON.stringify(this.analytics)
      );
    } catch (error) {
      console.warn('⚠️ Error saving analytics:', error);
    }
  }

  /**
   * Load analytics from storage
   */
  private async loadAnalytics(): Promise<void> {
    try {
      const saved = await queuedAsyncStorage.getItem(CACHE_KEYS.ANALYTICS);
      if (saved) {
        this.analytics = { ...this.analytics, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.warn('⚠️ Error loading analytics:', error);
    }
  }

  /**
   * Create error result
   */
  private createErrorResult(amount: number, fiat: string, error: string): ExchangeRateResult {
    return {
      success: false,
      currency: fiat,
      amount,
      timestamp: Date.now(),
      source: 'binance_p2p',
      error,
      cached: false,
    };
  }

  /**
   * Get current cached rate (for UI display)
   */
  async getCurrentCachedRate(fiat: string): Promise<number | null> {
    const cached = await this.getCachedRate(fiat);
    return cached ? cached.rate : null;
  }


  /**
   * Get analytics data
   */
  getAnalytics(): BinanceP2PAnalytics {
    return { ...this.analytics };
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ healthy: boolean; lastRequestTime: number; cacheStatus: string }> {
    const lastRequestAge = Date.now() - this.analytics.lastRequestTime;
    const cacheStatus = await this.getCachedRate('BOB') ? 'active' : 'empty';
    
    return {
      healthy: lastRequestAge < 3600000, // Healthy if used in last hour
      lastRequestTime: this.analytics.lastRequestTime,
      cacheStatus,
    };
  }
}

// Export singleton instance
export const binanceP2PService = new BinanceP2PServiceClass();