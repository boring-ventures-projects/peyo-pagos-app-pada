/**
 * QR Payment Store
 * Zustand store for managing QR payment flow state
 * Handles Binance P2P rates, SIP QR generation, and payment tracking
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { debouncedStorage } from '../utils/zustandPersistConfig';
import { qrPaymentService } from '../services/qrPaymentService';
import { binanceP2PService } from '../services/binanceP2PService';
import { sipService } from '../services/sipService';
import {
  QRPaymentStoreState,
  QRPaymentStoreActions,
  QRPaymentRequest,
  QRPaymentResponse,
  QRPaymentFlowData,
  QRPaymentStatus,
  QRPaymentAnalytics,
  QRCodeGenerationRequest,
  QRCodeGenerationResponse,
  BOBCalculationRequest,
  BOBCalculationResponse,
} from '../types/QRPaymentTypes';
import { ExchangeRateResult } from '../types/BinanceTypes';

// Initial state
const initialState: QRPaymentStoreState = {
  // Current payment flow
  currentPayment: null,
  isProcessing: false,
  
  // Exchange rates
  currentRate: null,
  rateTimestamp: null,
  rateError: null,
  
  // QR state
  qrContent: null,
  qrImageData: null,
  qrAlias: null,
  
  // Payment history
  paymentHistory: [],
  historyLoading: false,
  
  // Error handling
  lastError: null,
  retryCount: 0,
  maxRetries: 3,
  
  // Analytics
  analytics: {
    totalPayments: 0,
    successfulPayments: 0,
    totalUSDAmount: 0,
    totalBOBAmount: 0,
    averageExchangeRate: 0,
    averagePaymentTime: 0,
    lastPaymentAt: null,
    conversionRate: 0,
    errorCount: 0,
    mostUsedAmounts: [],
  },
};

type QRPaymentStore = QRPaymentStoreState & QRPaymentStoreActions;

export const useQRPaymentStore = create<QRPaymentStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      /**
       * Initiate complete payment flow
       */
      initiatePayment: async (request: QRPaymentRequest): Promise<QRPaymentResponse> => {
        const state = get();
        
        if (state.isProcessing) {
          return {
            success: false,
            error: 'Another payment is currently being processed',
            errorCode: 'ALREADY_PROCESSING',
          };
        }

        console.log('🚀 QR Payment Store: Initiating payment flow');
        
        set({ 
          isProcessing: true, 
          lastError: null, 
          retryCount: 0,
          currentPayment: null,
          qrContent: null,
          qrImageData: null,
          qrAlias: null,
        });

        try {
          const result = await qrPaymentService.initiatePayment(request);
          
          if (result.success && result.paymentFlow) {
            console.log('🔍 Store setting QR data:', {
              hasQrContent: !!result.paymentFlow.qrContent,
              qrContentLength: result.paymentFlow.qrContent ? result.paymentFlow.qrContent.length : 0,
              hasQrImageData: !!result.paymentFlow.qrImageData,
              qrImageDataLength: result.paymentFlow.qrImageData ? result.paymentFlow.qrImageData.length : 0,
            });

            set({
              currentPayment: result.paymentFlow,
              qrContent: result.paymentFlow.qrContent || '',
              qrImageData: result.paymentFlow.qrImageData || null,
              qrAlias: result.paymentFlow.alias,
              currentRate: result.paymentFlow.exchangeRate,
              rateTimestamp: Date.now(),
              isProcessing: false,
            });

            // Add to history
            await get().addToHistory(result.paymentFlow);

            // Update analytics
            get().updateAnalytics({
              totalPayments: state.analytics.totalPayments + 1,
              totalUSDAmount: state.analytics.totalUSDAmount + request.usdAmount,
              totalBOBAmount: state.analytics.totalBOBAmount + (result.paymentFlow.bobAmount || 0),
              lastPaymentAt: Date.now(),
            });

            console.log('✅ QR Payment initiated successfully:', result.paymentFlow.id);
          } else {
            set({
              isProcessing: false,
              lastError: result.error || 'Payment initiation failed',
            });
          }

          return result;

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Payment initiation failed';
          console.error('❌ QR Payment initiation error:', error);
          
          set({
            isProcessing: false,
            lastError: errorMessage,
          });

          get().updateAnalytics({
            errorCount: state.analytics.errorCount + 1,
          });

          return {
            success: false,
            error: errorMessage,
            errorCode: 'SYSTEM_ERROR',
          };
        }
      },

      /**
       * Get payment status
       */
      getPaymentStatus: async (paymentId: string) => {
        try {
          console.log('🔍 Getting payment status for:', paymentId);
          
          const result = await qrPaymentService.getPaymentStatus(paymentId);
          
          if (result.success && result.payment) {
            // Update local state if it's the current payment
            const state = get();
            if (state.currentPayment && state.currentPayment.id === paymentId) {
              set({ currentPayment: result.payment });
            }
            
            // Update history as well
            const updatedHistory = state.paymentHistory.map(p =>
              p.id === paymentId ? result.payment! : p
            );
            set({ paymentHistory: updatedHistory });
          }
          
          return result;
        } catch (error) {
          console.error('❌ Get payment status error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to get payment status';
          
          return {
            success: false,
            error: errorMessage,
          };
        }
      },

      /**
       * Update payment status
       */
      updatePaymentStatus: (paymentId: string, status: QRPaymentStatus) => {
        const state = get();
        
        if (state.currentPayment && state.currentPayment.id === paymentId) {
          const updatedPayment: QRPaymentFlowData = {
            ...state.currentPayment,
            status,
            updatedAt: new Date().toISOString(),
          };

          set({ currentPayment: updatedPayment });

          // Update in history as well
          const updatedHistory = state.paymentHistory.map(p =>
            p.id === paymentId ? updatedPayment : p
          );
          
          set({ paymentHistory: updatedHistory });

          // Update analytics if payment completed
          if (status === 'PAID') {
            get().updateAnalytics({
              successfulPayments: state.analytics.successfulPayments + 1,
              conversionRate: ((state.analytics.successfulPayments + 1) / state.analytics.totalPayments) * 100,
            });
          }

          console.log('📊 Payment status updated:', paymentId, status);
        }
      },

      /**
       * Cancel payment
       */
      cancelPayment: async (paymentId: string) => {
        try {
          console.log('❌ Cancelling payment:', paymentId);
          
          const result = await qrPaymentService.cancelPayment(paymentId);
          
          if (result.success) {
            get().updatePaymentStatus(paymentId, 'CANCELLED');
            
            // Clear current payment if it's the one being cancelled
            const state = get();
            if (state.currentPayment && state.currentPayment.id === paymentId) {
              set({
                currentPayment: null,
                qrContent: null,
                qrImageData: null,
                qrAlias: null,
                isProcessing: false,
              });
            }
          }

          return result;

        } catch (error) {
          console.error('❌ Payment cancellation error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Cancellation failed';
          
          set({ lastError: errorMessage });
          
          return {
            success: false,
            paymentId,
            cancelled: false,
            error: errorMessage,
          };
        }
      },

      /**
       * Fetch exchange rate
       */
      fetchExchangeRate: async (usdAmount: number, forceRefresh?: boolean): Promise<ExchangeRateResult> => {
        try {
          console.log('📈 Fetching exchange rate for USD amount:', usdAmount);
          
          set({ rateError: null });

          const result = await binanceP2PService.getExchangeRate(usdAmount, 'BOB', forceRefresh);
          
          if (result.success && result.rate) {
            set({
              currentRate: result.rate,
              rateTimestamp: result.timestamp,
              rateError: null,
            });
          } else {
            set({
              rateError: result.error || 'Failed to fetch exchange rate',
            });
          }

          return result;

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Rate fetch failed';
          console.error('❌ Exchange rate fetch error:', error);
          
          set({ rateError: errorMessage });
          
          return {
            success: false,
            currency: 'BOB',
            amount: usdAmount,
            timestamp: Date.now(),
            source: 'binance_p2p',
            error: errorMessage,
            cached: false,
          };
        }
      },

      /**
       * Clear rate
       */
      clearRate: () => {
        set({
          currentRate: null,
          rateTimestamp: null,
          rateError: null,
        });
        console.log('🧹 Exchange rate cleared');
      },

      /**
       * Generate QR code
       */
      generateQR: async (request: QRCodeGenerationRequest): Promise<QRCodeGenerationResponse> => {
        try {
          console.log('🎯 Generating QR code:', request);
          
          const result = await qrPaymentService.generateQRCode(request);
          
          if (result.success) {
            set({
              qrContent: result.qrContent || null,
              qrImageData: result.qrImageData || null,
              qrAlias: result.alias || null,
            });
          }

          return result;

        } catch (error) {
          console.error('❌ QR generation error:', error);
          const errorMessage = error instanceof Error ? error.message : 'QR generation failed';
          
          return {
            success: false,
            error: errorMessage,
          };
        }
      },

      /**
       * Clear QR
       */
      clearQR: () => {
        set({
          qrContent: null,
          qrImageData: null,
          qrAlias: null,
        });
        console.log('🧹 QR code cleared');
      },

      /**
       * Load payment history
       */
      loadPaymentHistory: async (userId: string) => {
        try {
          console.log('📋 Loading payment history for user:', userId);
          
          set({ historyLoading: true });

          const result = await qrPaymentService.getPaymentHistory(userId);
          
          if (result.success && result.payments) {
            set({
              paymentHistory: result.payments,
              historyLoading: false,
            });
          } else {
            set({
              historyLoading: false,
              lastError: result.error || 'Failed to load payment history',
            });
          }

        } catch (error) {
          console.error('❌ Payment history load error:', error);
          set({
            historyLoading: false,
            lastError: error instanceof Error ? error.message : 'History load failed',
          });
        }
      },

      /**
       * Add to history
       */
      addToHistory: (payment: QRPaymentFlowData) => {
        const state = get();
        const updatedHistory = [payment, ...state.paymentHistory];
        
        // Keep only last 100 payments
        if (updatedHistory.length > 100) {
          updatedHistory.splice(100);
        }
        
        set({ paymentHistory: updatedHistory });
        console.log('📝 Payment added to history:', payment.id);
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
       * Clear current payment state
       */
      clearCurrentPayment: () => {
        console.log('🧹 Clearing current payment state');
        set({
          currentPayment: null,
          qrContent: null,
          qrImageData: null,
          qrAlias: null,
          isProcessing: false,
          lastError: null,
        });
      },

      /**
       * Retry last operation
       */
      retry: async () => {
        const state = get();
        
        if (state.retryCount >= state.maxRetries) {
          set({ lastError: 'Maximum retry attempts exceeded' });
          return;
        }

        set({ 
          retryCount: state.retryCount + 1,
          lastError: null,
        });

        // Retry logic would depend on the last operation
        // For now, just clear the error
        console.log(`🔄 Retry attempt ${state.retryCount + 1}/${state.maxRetries}`);
      },

      /**
       * Reset store
       */
      reset: () => {
        set({
          ...initialState,
          analytics: get().analytics, // Preserve analytics
          paymentHistory: [], // Clear history on reset
        });
        console.log('🔄 QR Payment store reset');
      },

      /**
       * Update analytics
       */
      updateAnalytics: (data: Partial<QRPaymentAnalytics>) => {
        const state = get();
        const updatedAnalytics = { ...state.analytics, ...data };
        
        // Recalculate derived metrics
        if (updatedAnalytics.totalPayments > 0) {
          updatedAnalytics.conversionRate = 
            (updatedAnalytics.successfulPayments / updatedAnalytics.totalPayments) * 100;
          
          updatedAnalytics.averageExchangeRate = 
            updatedAnalytics.totalBOBAmount / updatedAnalytics.totalUSDAmount;
        }

        set({ analytics: updatedAnalytics });
      },
    }),
    {
      name: 'qr-payment-storage',
      storage: createJSONStorage(() => debouncedStorage),
      // Partially persist state - don't persist loading states
      partialize: (state) => ({
        currentPayment: state.currentPayment,
        currentRate: state.currentRate,
        rateTimestamp: state.rateTimestamp,
        paymentHistory: state.paymentHistory.slice(0, 20), // Only persist last 20 payments
        analytics: state.analytics,
        // Don't persist: isProcessing, loading states, errors
      }),
    }
  )
);

export default useQRPaymentStore;