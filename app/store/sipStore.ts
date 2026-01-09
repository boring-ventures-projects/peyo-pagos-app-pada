/**
 * SIP Store
 * Zustand store for managing SIP API state and QR generation
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { debouncedStorage } from '../utils/zustandPersistConfig';
import { sipService } from '../services/sipService';
import {
  SIPQRGenerationRequest,
  SIPQRGenerationResponse,
  SIPTransactionStatusResponse,
  SIPQRDisableResponse,
  SIPQRPaymentState,
  SIPAnalytics,
  SIPTransactionStatus,
} from '../types/SIPTypes';

// Store state interface
interface SIPStoreState {
  // Authentication
  isAuthenticated: boolean;
  tokenExpiresAt: number | null;
  authError: string | null;
  
  // QR Generation
  activeQRs: SIPQRPaymentState[];
  isGeneratingQR: boolean;
  lastGeneratedQR: SIPQRPaymentState | null;
  qrError: string | null;
  
  // Transaction monitoring
  monitoredTransactions: Record<string, SIPQRPaymentState>;
  isMonitoring: boolean;
  
  // Analytics
  analytics: SIPAnalytics;
  
  // Settings
  defaultCurrency: 'BOB' | 'USD';
  defaultExpirationHours: number;
  autoMonitorPayments: boolean;
}

// Store actions interface
interface SIPStoreActions {
  // Authentication
  authenticate: () => Promise<{ success: boolean; error?: string }>;
  checkTokenValidity: () => boolean;
  clearAuth: () => Promise<void>;
  
  // QR Generation
  generateQR: (request: SIPQRGenerationRequest) => Promise<SIPQRGenerationResponse>;
  getQRByAlias: (alias: string) => SIPQRPaymentState | null;
  updateQRStatus: (alias: string, status: SIPTransactionStatus) => void;
  
  // Transaction management
  checkTransactionStatus: (alias: string) => Promise<SIPTransactionStatusResponse>;
  disableQR: (alias: string) => Promise<SIPQRDisableResponse>;
  monitorTransaction: (alias: string) => Promise<void>;
  stopMonitoring: (alias: string) => void;
  
  // Bulk operations
  checkAllActiveTransactions: () => Promise<void>;
  disableAllExpiredQRs: () => Promise<void>;
  
  // Settings
  setDefaultCurrency: (currency: 'BOB' | 'USD') => void;
  setDefaultExpiration: (hours: number) => void;
  setAutoMonitor: (enabled: boolean) => void;
  
  // Analytics
  getAnalytics: () => SIPAnalytics;
  resetAnalytics: () => void;
  
  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;
  
  // Utility
  generateAlias: (prefix?: string) => string;
  cleanupOldQRs: () => void;
  healthCheck: () => Promise<{ healthy: boolean; details: any }>;
}

type SIPStore = SIPStoreState & SIPStoreActions;

const initialState: SIPStoreState = {
  // Authentication
  isAuthenticated: false,
  tokenExpiresAt: null,
  authError: null,
  
  // QR Generation
  activeQRs: [],
  isGeneratingQR: false,
  lastGeneratedQR: null,
  qrError: null,
  
  // Transaction monitoring
  monitoredTransactions: {},
  isMonitoring: false,
  
  // Analytics
  analytics: {
    qrGenerated: 0,
    qrPaid: 0,
    qrExpired: 0,
    qrCancelled: 0,
    totalAmount: 0,
    averageAmount: 0,
    successRate: 0,
    averagePaymentTime: 0,
    lastActivity: 0,
  },
  
  // Settings
  defaultCurrency: 'BOB',
  defaultExpirationHours: 24,
  autoMonitorPayments: true,
};

export const useSIPStore = create<SIPStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      /**
       * Authenticate with SIP API
       */
      authenticate: async () => {
        console.log('🔐 SIP Store: Authenticating');
        
        set({ authError: null });

        try {
          const result = await sipService.authenticate();
          
          if (result.success) {
            set({
              isAuthenticated: true,
              tokenExpiresAt: result.expiresAt ? new Date(result.expiresAt).getTime() : null,
              authError: null,
            });

            console.log('✅ SIP authentication successful');
          } else {
            set({
              isAuthenticated: false,
              authError: result.error || 'Authentication failed',
            });

            console.error('❌ SIP authentication failed:', result.error);
          }

          return {
            success: result.success,
            error: result.error,
          };

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Authentication error';
          console.error('❌ SIP authentication error:', error);
          
          set({
            isAuthenticated: false,
            authError: errorMessage,
          });

          return {
            success: false,
            error: errorMessage,
          };
        }
      },

      /**
       * Check token validity
       */
      checkTokenValidity: (): boolean => {
        const state = get();
        
        if (!state.isAuthenticated || !state.tokenExpiresAt) {
          return false;
        }

        const now = Date.now();
        const expiresAt = state.tokenExpiresAt;
        
        // Consider token invalid if it expires within 5 minutes
        const isValid = now < (expiresAt - 300000);
        
        if (!isValid) {
          set({
            isAuthenticated: false,
            tokenExpiresAt: null,
          });
          console.log('⚠️ SIP token expired');
        }

        return isValid;
      },

      /**
       * Clear authentication
       */
      clearAuth: async () => {
        await sipService.clearToken();
        set({
          isAuthenticated: false,
          tokenExpiresAt: null,
          authError: null,
        });
        console.log('🧹 SIP authentication cleared');
      },

      /**
       * Generate QR code
       */
      generateQR: async (request: SIPQRGenerationRequest): Promise<SIPQRGenerationResponse> => {
        const state = get();
        
        console.log('🎯 SIP Store: Generating QR for alias:', request.alias);
        
        set({ isGeneratingQR: true, qrError: null });

        try {
          // Ensure we're authenticated
          if (!get().checkTokenValidity()) {
            const authResult = await get().authenticate();
            if (!authResult.success) {
              throw new Error(authResult.error || 'Authentication required');
            }
          }

          const result = await sipService.generateQR(request);
          
          if (result.success) {
            // Create QR payment state
            const qrState: SIPQRPaymentState = {
              alias: request.alias,
              qrContent: result.qrContent || '',
              amount: request.montoTotal,
              currency: request.moneda || 'BOB',
              status: 'PENDIENTE',
              createdAt: new Date().toISOString(),
              expiresAt: result.fechaVencimiento || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            };

            // Add to active QRs
            const updatedActiveQRs = [...state.activeQRs, qrState];
            
            // Add to monitored transactions if auto-monitor is enabled
            const updatedMonitored = state.autoMonitorPayments 
              ? { ...state.monitoredTransactions, [request.alias]: qrState }
              : state.monitoredTransactions;

            set({
              activeQRs: updatedActiveQRs,
              lastGeneratedQR: qrState,
              monitoredTransactions: updatedMonitored,
              isGeneratingQR: false,
              qrError: null,
            });

            // Update analytics
            const updatedAnalytics = sipService.getAnalytics();
            set({ analytics: updatedAnalytics });

            console.log('✅ SIP QR generated successfully:', request.alias);
          } else {
            set({
              isGeneratingQR: false,
              qrError: result.error || 'QR generation failed',
            });

            console.error('❌ SIP QR generation failed:', result.error);
          }

          return result;

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'QR generation error';
          console.error('❌ SIP QR generation error:', error);
          
          set({
            isGeneratingQR: false,
            qrError: errorMessage,
          });

          return {
            success: false,
            error: errorMessage,
          };
        }
      },

      /**
       * Get QR by alias
       */
      getQRByAlias: (alias: string): SIPQRPaymentState | null => {
        const state = get();
        return state.activeQRs.find(qr => qr.alias === alias) || null;
      },

      /**
       * Update QR status
       */
      updateQRStatus: (alias: string, status: SIPTransactionStatus) => {
        const state = get();
        
        // Update in active QRs
        const updatedActiveQRs = state.activeQRs.map(qr =>
          qr.alias === alias ? { ...qr, status } : qr
        );

        // Update in monitored transactions
        const updatedMonitored = { ...state.monitoredTransactions };
        if (updatedMonitored[alias]) {
          updatedMonitored[alias] = { ...updatedMonitored[alias], status };
          
          // If paid, add paid timestamp
          if (status === 'PAGADO') {
            updatedMonitored[alias].paidAt = new Date().toISOString();
          }
        }

        set({
          activeQRs: updatedActiveQRs,
          monitoredTransactions: updatedMonitored,
        });

        console.log('📊 SIP QR status updated:', alias, status);
      },

      /**
       * Check transaction status
       */
      checkTransactionStatus: async (alias: string): Promise<SIPTransactionStatusResponse> => {
        try {
          console.log('🔍 SIP Store: Checking status for alias:', alias);
          
          const result = await sipService.checkTransactionStatus(alias);
          
          if (result.success && result.estado) {
            // Update local state
            get().updateQRStatus(alias, result.estado);
          }

          return result;

        } catch (error) {
          console.error('❌ SIP status check error:', error);
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Status check failed',
          };
        }
      },

      /**
       * Disable QR code
       */
      disableQR: async (alias: string): Promise<SIPQRDisableResponse> => {
        try {
          console.log('❌ SIP Store: Disabling QR for alias:', alias);
          
          const result = await sipService.disableQR(alias);
          
          if (result.success) {
            // Update status to cancelled
            get().updateQRStatus(alias, 'CANCELADO');
            
            // Remove from monitoring
            get().stopMonitoring(alias);
          }

          return result;

        } catch (error) {
          console.error('❌ SIP QR disable error:', error);
          return {
            success: false,
            alias,
            error: error instanceof Error ? error.message : 'QR disable failed',
          };
        }
      },

      /**
       * Monitor transaction
       */
      monitorTransaction: async (alias: string) => {
        const state = get();
        const qr = get().getQRByAlias(alias);
        
        if (qr) {
          set({
            monitoredTransactions: {
              ...state.monitoredTransactions,
              [alias]: qr,
            },
          });
          console.log('👁️ Started monitoring transaction:', alias);
        }
      },

      /**
       * Stop monitoring transaction
       */
      stopMonitoring: (alias: string) => {
        const state = get();
        const updatedMonitored = { ...state.monitoredTransactions };
        delete updatedMonitored[alias];
        
        set({ monitoredTransactions: updatedMonitored });
        console.log('👁️ Stopped monitoring transaction:', alias);
      },

      /**
       * Check all active transactions
       */
      checkAllActiveTransactions: async () => {
        const state = get();
        const aliases = Object.keys(state.monitoredTransactions);
        
        if (aliases.length === 0) return;

        console.log('🔍 Checking all active transactions:', aliases.length);
        
        set({ isMonitoring: true });

        const checkPromises = aliases.map(alias => 
          get().checkTransactionStatus(alias)
        );

        try {
          await Promise.all(checkPromises);
          console.log('✅ All transactions checked');
        } catch (error) {
          console.error('❌ Error checking transactions:', error);
        } finally {
          set({ isMonitoring: false });
        }
      },

      /**
       * Disable all expired QRs
       */
      disableAllExpiredQRs: async () => {
        const state = get();
        const now = Date.now();
        
        const expiredQRs = state.activeQRs.filter(qr => {
          const expiresAt = new Date(qr.expiresAt).getTime();
          return now > expiresAt && qr.status === 'PENDIENTE';
        });

        if (expiredQRs.length === 0) return;

        console.log('⏰ Disabling expired QRs:', expiredQRs.length);

        const disablePromises = expiredQRs.map(qr => 
          get().disableQR(qr.alias)
        );

        try {
          await Promise.all(disablePromises);
          console.log('✅ All expired QRs disabled');
        } catch (error) {
          console.error('❌ Error disabling expired QRs:', error);
        }
      },

      /**
       * Set default currency
       */
      setDefaultCurrency: (currency: 'BOB' | 'USD') => {
        set({ defaultCurrency: currency });
        console.log('💱 Default currency set to:', currency);
      },

      /**
       * Set default expiration
       */
      setDefaultExpiration: (hours: number) => {
        set({ defaultExpirationHours: hours });
        console.log('⏰ Default expiration set to:', hours, 'hours');
      },

      /**
       * Set auto monitor
       */
      setAutoMonitor: (enabled: boolean) => {
        set({ autoMonitorPayments: enabled });
        console.log('👁️ Auto monitor payments', enabled ? 'enabled' : 'disabled');
      },

      /**
       * Get analytics
       */
      getAnalytics: (): SIPAnalytics => {
        // Get fresh analytics from service
        const serviceAnalytics = sipService.getAnalytics();
        
        // Update store analytics
        set({ analytics: serviceAnalytics });
        
        return serviceAnalytics;
      },

      /**
       * Reset analytics
       */
      resetAnalytics: () => {
        const resetAnalytics: SIPAnalytics = {
          qrGenerated: 0,
          qrPaid: 0,
          qrExpired: 0,
          qrCancelled: 0,
          totalAmount: 0,
          averageAmount: 0,
          successRate: 0,
          averagePaymentTime: 0,
          lastActivity: 0,
        };
        
        set({ analytics: resetAnalytics });
        console.log('📊 SIP analytics reset');
      },

      /**
       * Set error
       */
      setError: (error: string | null) => {
        set({ qrError: error });
      },

      /**
       * Clear error
       */
      clearError: () => {
        set({ qrError: null, authError: null });
      },

      /**
       * Generate unique alias
       */
      generateAlias: (prefix: string = 'PEYO'): string => {
        return sipService.generateAlias(prefix);
      },

      /**
       * Clean up old QRs
       */
      cleanupOldQRs: () => {
        const state = get();
        const now = Date.now();
        const dayAgo = now - (24 * 60 * 60 * 1000);
        
        // Remove QRs older than 24 hours
        const activeQRs = state.activeQRs.filter(qr => {
          const createdAt = new Date(qr.createdAt).getTime();
          return createdAt > dayAgo;
        });

        // Remove from monitoring as well
        const monitoredTransactions: Record<string, SIPQRPaymentState> = {};
        Object.values(state.monitoredTransactions).forEach(qr => {
          const createdAt = new Date(qr.createdAt).getTime();
          if (createdAt > dayAgo) {
            monitoredTransactions[qr.alias] = qr;
          }
        });

        set({
          activeQRs,
          monitoredTransactions,
        });

        console.log('🧹 Cleaned up old QRs');
      },

      /**
       * Health check
       */
      healthCheck: async () => {
        try {
          const serviceHealth = await sipService.healthCheck();
          const state = get();
          
          const storeHealth = {
            authenticated: state.isAuthenticated,
            tokenValid: get().checkTokenValidity(),
            activeQRs: state.activeQRs.length,
            monitoredTransactions: Object.keys(state.monitoredTransactions).length,
            lastError: state.qrError || state.authError,
          };

          const overall = serviceHealth.healthy && state.isAuthenticated && !state.authError;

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
      name: 'sip-storage',
      storage: createJSONStorage(() => debouncedStorage),
      // Partially persist state
      partialize: (state) => ({
        activeQRs: state.activeQRs.slice(0, 50), // Only persist last 50 QRs
        analytics: state.analytics,
        defaultCurrency: state.defaultCurrency,
        defaultExpirationHours: state.defaultExpirationHours,
        autoMonitorPayments: state.autoMonitorPayments,
        // Don't persist: authentication state, loading states, errors, monitored transactions
      }),
    }
  )
);

export default useSIPStore;