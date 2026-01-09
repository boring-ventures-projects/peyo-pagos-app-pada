import { useCallback, useRef, useState } from 'react';
import { bridgeStatusService } from '@/app/services/bridgeStatusService';
import { transactionSyncService } from '@/app/services/transactionSyncService';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { useWalletBalanceStore } from '@/app/store/walletBalanceStore';
import { useVirtualAccountStore } from '@/app/store/virtualAccountStore';
import { useTransferHistoryStore } from '@/app/store/transferHistoryStore';
import { useLiquidationAddressStore } from '@/app/store/liquidationAddressStore';

interface PreloadResult {
  success: boolean;
  bridgeCustomerId?: string;
  error?: string;
}

interface PreloadProgress {
  progress: number;
  message: string;
}

/**
 * OPTIMIZED Hook - SUPABASE FIRST APPROACH
 * Pre-cargar datos críticos usando cache de Supabase primero, Bridge en background
 */
export const usePreloadHomeData = () => {
  const preloadExecuted = useRef(false);
  const [progress, setProgress] = useState<PreloadProgress>({ progress: 0, message: 'Iniciando...' });
  
  const preloadHomeData = useCallback(async (
    onProgress?: (progress: PreloadProgress) => void
  ): Promise<PreloadResult> => {
    const updateProgress = (progress: number, message: string) => {
      const progressData = { progress, message };
      setProgress(progressData);
      onProgress?.(progressData);
    };
    
    // Evitar ejecuciones múltiples
    if (preloadExecuted.current) {
      console.log('🚀 [OPTIMIZED] Preload already executed, skipping');
      return { success: true };
    }

    const { user, isAuthenticated } = useAuthStore.getState();
    
    if (!user || !isAuthenticated) {
      console.log('🚀 [OPTIMIZED] User not authenticated, skipping preload');
      return { success: false, error: 'Not authenticated' };
    }

    console.log('🚀 [OPTIMIZED] Starting SUPABASE-FIRST home data preload for user:', user.id);
    
    try {
      // Marcar como ejecutado para evitar duplicaciones
      preloadExecuted.current = true;

      // ===============================================
      // FASE 1: SUPABASE FIRST - Verificar datos en cache
      // ===============================================
      updateProgress(15, 'Verificando datos guardados...');
      console.log('🚀 [OPTIMIZED] Phase 1: SUPABASE FIRST - Checking cached data...');
      
      // Get bridge customer ID from existing data first
      let customerId = useBridgeStore.getState().bridgeCustomerId;
      
      if (!customerId) {
        // Try to get from Supabase cache
        console.log('🚀 [OPTIMIZED] No Bridge customer ID in memory, checking Supabase...');
        const bridgeResult = await bridgeStatusService.checkAndUpdateBridgeStatus(user.id);
        
        if (!bridgeResult.success || bridgeResult.verificationStatus !== 'active') {
          console.log('🚀 [OPTIMIZED] Bridge not active, user needs verification');
          return { success: false, error: 'Bridge verification required' };
        }

        customerId = bridgeResult.bridgeCustomerId || null;
        if (!customerId) {
          console.log('🚀 [OPTIMIZED] No Bridge customer ID found');
          return { success: false, error: 'No Bridge customer ID' };
        }

        // Persistir Bridge customer ID
        useBridgeStore.setState({ bridgeCustomerId: customerId });
        console.log('🚀 [OPTIMIZED] Bridge customer ID loaded:', customerId);
      } else {
        console.log('🚀 [OPTIMIZED] Using cached Bridge customer ID:', customerId);
      }

      // ===============================================  
      // FASE 2: SUPABASE FIRST - Cargar wallets desde cache
      // ===============================================
      updateProgress(30, 'Cargando billeteras...');
      console.log('🚀 [OPTIMIZED] Phase 2: SUPABASE FIRST - Loading cached wallets...');
      
      // Load wallets from Supabase first (fastest)
      const { loadUserWallets } = useAuthStore.getState();
      await loadUserWallets();
      
      const { wallets } = useAuthStore.getState();
      if (!wallets || wallets.length === 0) {
        console.log('🚀 [OPTIMIZED] No wallets found in cache, may need Bridge verification');
        // Don't block UI - let background sync handle wallet creation
      } else {
        console.log(`🚀 [OPTIMIZED] Found ${wallets.length} cached wallets`);
      }

      // ===============================================
      // FASE 3: SUPABASE FIRST - Cargar datos críticos desde cache
      // ===============================================
      updateProgress(50, 'Cargando balance y cuentas...');
      console.log('🚀 [OPTIMIZED] Phase 3: SUPABASE FIRST - Loading critical data from cache...');

      // Get stores
      const { loadBalance } = useWalletBalanceStore.getState();
      const { loadVirtualAccounts } = useVirtualAccountStore.getState();
      const { loadUnifiedTransactionsFromBackend } = useTransferHistoryStore.getState();

      // Load critical data from Supabase cache ONLY (super fast)
      const criticalCachePromises = [
        // Balance from cache (should be <200ms)
        loadBalance(customerId, false).catch(err => {
          console.warn('🚀 [OPTIMIZED] Balance cache load failed:', err);
          return null;
        }),

        // Virtual Accounts from cache (should be <100ms)
        loadVirtualAccounts(customerId).catch((err: any) => {
          console.warn('🚀 [OPTIMIZED] Virtual accounts cache load failed:', err);
          return null;
        }),

        // Recent transfers from backend (should be <300ms)
        loadUnifiedTransactionsFromBackend(customerId, 5).catch((err: any) => { // Load only 5 for speed
          console.warn('🚀 [OPTIMIZED] Transfers cache load failed:', err);
          return null;
        }),
      ];

      // Execute cache loads with NO timeout - should be very fast
      await Promise.allSettled(criticalCachePromises);

      // ===============================================
      // FASE 4: START BACKGROUND SYNC (non-blocking)
      // ===============================================
      updateProgress(80, 'Iniciando sincronización...');
      console.log('🚀 [OPTIMIZED] Phase 4: Starting background sync (non-blocking)...');
      
      // Import and start background sync coordinator
      const { backgroundSyncCoordinator } = await import('../services/backgroundSyncCoordinator');
      
      // Start comprehensive background sync (non-blocking)
      setTimeout(() => {
        backgroundSyncCoordinator.startBackgroundSync(customerId, user.id, {
          includeBridgeStatus: true,
          skipTransactions: false,
          skipBalances: false,
          skipVirtualAccounts: false,
        }).catch(error => {
          console.warn('🚀 [OPTIMIZED] Background sync failed:', error);
        });
      }, 100); // Start immediately after preload completes

      // ===============================================
      // FASE 5: Final verification of cached data
      // ===============================================
      updateProgress(95, 'Verificando datos...');
      console.log('🚀 [OPTIMIZED] Phase 5: Final verification of cached data...');
      
      // Verify that we have at least some data to show (even if stale)
      const finalVerification = {
        balance: useWalletBalanceStore.getState().balanceData,
        virtualAccounts: useVirtualAccountStore.getState().virtualAccounts,
        transfers: useTransferHistoryStore.getState().recentTransfers,
        wallets: useAuthStore.getState().wallets,
      };
      
      const hasAnyData = !!(
        finalVerification.balance ||
        finalVerification.virtualAccounts.length > 0 ||
        finalVerification.transfers.length > 0 ||
        (finalVerification.wallets && finalVerification.wallets.length > 0)
      );
      
      console.log('🚀 [OPTIMIZED] Final cached data verification:', {
        hasBalance: !!finalVerification.balance,
        hasVirtualAccounts: finalVerification.virtualAccounts.length > 0,
        hasTransfers: finalVerification.transfers.length > 0,
        hasWallets: finalVerification.wallets?.length > 0,
        hasAnyData,
      });

      updateProgress(100, 'Listo - datos cargados!');
      console.log('🚀 [OPTIMIZED] ✅ SUPABASE-FIRST preload completed successfully');
      
      return { 
        success: true, 
        bridgeCustomerId: customerId 
      };

    } catch (error) {
      console.error('🚀 ❌ Error during home data preload:', error);
      // Reset flag para permitir retry
      preloadExecuted.current = false;
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }, []);

  const resetPreload = useCallback(() => {
    preloadExecuted.current = false;
  }, []);

  return {
    preloadHomeData,
    resetPreload,
    isPreloaded: preloadExecuted.current,
    progress,
  };
};