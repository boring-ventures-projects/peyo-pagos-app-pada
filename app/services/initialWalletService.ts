/**
 * Initial Wallet Service
 * Handles automatic creation of initial Solana wallet for new approved users
 */

import { walletService } from './walletService';
import { bridgeService } from './bridgeService';
import { useAuthStore } from '../store/authStore';
import { useBridgeStore } from '../store/bridgeStore';

export interface InitialWalletCreationResult {
  success: boolean;
  walletId?: string;
  bridgeWalletId?: string;
  address?: string;
  error?: string;
  skipped?: boolean;
  skipReason?: string;
}

export class InitialWalletService {
  /**
   * Create initial Solana wallet for a newly verified user
   */
  static async createInitialWallet(customerId: string, userId: string): Promise<InitialWalletCreationResult> {
    try {
      console.log('💳 [INITIAL WALLET] Starting creation process for customer:', customerId);

      // Check environment variables to skip wallet creation if needed
      const enableWalletCreation = process.env.EXPO_PUBLIC_ENABLE_WALLET_CREATION;
      const isSandboxMode = process.env.EXPO_PUBLIC_BRIDGE_SANDBOX_MODE === 'true';

      if (enableWalletCreation === 'false') {
        console.log('💳 [INITIAL WALLET] Wallet creation disabled via EXPO_PUBLIC_ENABLE_WALLET_CREATION');
        return {
          success: true,
          skipped: true,
          skipReason: 'Wallet creation disabled in environment'
        };
      }

      if (isSandboxMode) {
        console.log('💳 [INITIAL WALLET] Skipping wallet creation in sandbox mode');
        return {
          success: true,
          skipped: true,
          skipReason: 'Wallet creation not available in Bridge sandbox mode'
        };
      }

      // Get the actual profile.id from the profiles table first
      const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
      const { data: profileData, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .single();

      if (profileError || !profileData) {
        console.error('💳 [INITIAL WALLET] Failed to get profile ID:', profileError);
        return {
          success: false,
          error: 'Failed to get profile ID from database'
        };
      }

      console.log('💳 [INITIAL WALLET] Using profile ID:', profileData.id);

      // 1. Check if user already has wallets
      const existingWallets = await walletService.getWallets(profileData.id, customerId);
      
      if (existingWallets.success && existingWallets.data && existingWallets.data.length > 0) {
        console.log('💳 [INITIAL WALLET] User already has wallets, skipping creation');
        return {
          success: true,
          skipped: true,
          skipReason: 'User already has existing wallets'
        };
      }

      // 2. Get user profile for wallet creation
      const { user, profile } = useAuthStore.getState();
      if (!user || !profile) {
        return {
          success: false,
          error: 'User profile not available for wallet creation'
        };
      }

      // 4. Create wallet using Bridge API
      console.log('💳 [INITIAL WALLET] Creating Solana wallet via Bridge...');
      const bridgeResult = await bridgeService.createDefaultWallet(customerId);

      if (!bridgeResult.success || !bridgeResult.data) {
        console.error('💳 [INITIAL WALLET] Bridge wallet creation failed:', bridgeResult.error);
        return {
          success: false,
          error: bridgeResult.error || 'Failed to create wallet on Bridge'
        };
      }

      const bridgeWallet = bridgeResult.data;
      console.log('💳 [INITIAL WALLET] Bridge wallet created:', {
        id: bridgeWallet.id,
        chain: bridgeWallet.chain,
        address: bridgeWallet.address
      });

      // 5. Create wallet in Supabase database
      console.log('💳 [INITIAL WALLET] Saving wallet to database...');
      const walletCreateResult = await walletService.createWallet({
        profileId: profileData.id,
        customerId: customerId,
        chain: 'solana',
        currency: 'usdc',
        walletTag: 'general_use'
      });

      if (!walletCreateResult.success) {
        console.error('💳 [INITIAL WALLET] Database wallet creation failed:', walletCreateResult.error);
        // Note: Bridge wallet was created successfully, but database save failed
        return {
          success: false,
          error: `Database error: ${walletCreateResult.error}`,
          bridgeWalletId: bridgeWallet.id,
          address: bridgeWallet.address
        };
      }

      // 5. Update Bridge store with new wallet
      const bridgeStore = useBridgeStore.getState();
      bridgeStore.updateBridgeData({
        wallets: [...bridgeStore.wallets, bridgeWallet]
      });

      console.log('💳 [INITIAL WALLET] Initial wallet created successfully:', {
        walletId: walletCreateResult.data?.id,
        bridgeWalletId: bridgeWallet.id,
        address: bridgeWallet.address,
        chain: bridgeWallet.chain
      });

      return {
        success: true,
        walletId: walletCreateResult.data?.id,
        bridgeWalletId: bridgeWallet.id,
        address: bridgeWallet.address
      };

    } catch (error) {
      console.error('💳 [INITIAL WALLET] Error in creation process:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Check if user needs an initial wallet and create it
   */
  static async ensureUserHasWallet(customerId: string, userId: string): Promise<InitialWalletCreationResult> {
    try {
      console.log('💳 [ENSURE WALLET] Checking if user needs initial wallet');

      // Check environment variables to skip wallet creation if needed
      const enableWalletCreation = process.env.EXPO_PUBLIC_ENABLE_WALLET_CREATION;
      const isSandboxMode = process.env.EXPO_PUBLIC_BRIDGE_SANDBOX_MODE === 'true';

      if (enableWalletCreation === 'false') {
        console.log('💳 [ENSURE WALLET] Wallet creation disabled via EXPO_PUBLIC_ENABLE_WALLET_CREATION');
        return {
          success: true,
          skipped: true,
          skipReason: 'Wallet creation disabled in environment'
        };
      }

      if (isSandboxMode) {
        console.log('💳 [ENSURE WALLET] Skipping wallet creation in sandbox mode');
        return {
          success: true,
          skipped: true,
          skipReason: 'Wallet creation not available in Bridge sandbox mode'
        };
      }

      // Get the actual profile.id from the profiles table
      const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
      const { data: profileData, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .single();

      if (profileError || !profileData) {
        console.error('💳 [ENSURE WALLET] Failed to get profile ID:', profileError);
        return {
          success: false,
          error: 'Failed to get profile ID from database'
        };
      }

      // Check if user has any active wallets
      const walletsResult = await walletService.getWallets(profileData.id, customerId);
      
      if (walletsResult.success && walletsResult.data && walletsResult.data.length > 0) {
        const activeWallets = walletsResult.data.filter(wallet => wallet.isActive);
        
        if (activeWallets.length > 0) {
          console.log(`💳 [ENSURE WALLET] User has ${activeWallets.length} active wallet(s), no action needed`);
          return {
            success: true,
            skipped: true,
            skipReason: `User has ${activeWallets.length} active wallet(s)`
          };
        }
      }

      // User needs an initial wallet
      console.log('💳 [ENSURE WALLET] User needs initial wallet, creating...');
      return await this.createInitialWallet(customerId, userId);

    } catch (error) {
      console.error('💳 [ENSURE WALLET] Error ensuring user has wallet:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Create initial wallet during the verification process
   * This is called when user is approved and doesn't have wallets
   */
  static async createDuringVerification(customerId: string, userId: string): Promise<InitialWalletCreationResult> {
    console.log('💳 [VERIFICATION] Creating initial wallet during verification process');

    const result = await this.ensureUserHasWallet(customerId, userId);

    if (result.success && !result.skipped) {
      console.log('💳 [VERIFICATION] Initial wallet created successfully during verification');
      
      // Track analytics event
      try {
        const { analyticsService } = await import('./analyticsService');
        analyticsService.trackEvent('initial_wallet_created', {
          customerId,
          userId,
          walletId: result.walletId,
          bridgeWalletId: result.bridgeWalletId,
          chain: 'solana',
          createdDuring: 'verification'
        });
      } catch (analyticsError) {
        console.warn('💳 [VERIFICATION] Analytics tracking failed:', analyticsError);
      }
    }

    return result;
  }
}

export const initialWalletService = InitialWalletService;