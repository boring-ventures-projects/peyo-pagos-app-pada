import { ImageFile } from "@/app/components/ImagePickerModal";
import { authService } from "@/app/services/authService";
import { walletService } from "@/app/services/walletService";
import { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { queuedAsyncStorage } from '../utils/asyncStorageQueue';
import { VerificationStatus } from "../types/KycTypes";
import {
    Wallet,
    WalletServiceCreateRequest,
    WalletSyncResult
} from "../types/WalletTypes";

// Session key for AsyncStorage
const SESSION_KEY = 'supabase.session';

type ProfileState = {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  status?: 'active' | 'disabled' | 'deleted';
  role?: 'USER' | 'SUPERADMIN';
  user_tag?: string | null; // 🏷️ NEW: User tag field
};

type AuthState = {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  profile: ProfileState | null;
  error: string | null;
  kycStatus: VerificationStatus;
  userTag: string | null; // 🏷️ NEW: User tag state
  wallet: Wallet | null; // 🏷️ NEW: Wallet state

  // Acciones
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (
    email: string,
    password: string,
    profile: ProfileState,
    avatar?: ImageFile | null
  ) => Promise<boolean>;
  logout: () => Promise<void>;
  setError: (error: string | null) => void;
  clearError: () => void;
  restoreSession: () => Promise<boolean>;
  updateProfile: (profileData: ProfileState) => void;
  updateKycStatus: (status: VerificationStatus) => void;
  
  // 🏷️ NEW: User tag management actions
  updateUserTag: (userTag: string | null) => void;
  loadUserTag: () => Promise<void>;

  // 💳 NEW: Wallet management actions  
  wallets: Wallet[];
  walletsLoading: boolean;
  walletsError: string | null;
  walletsSyncedAt: Date | null;
  loadUserWallets: () => Promise<boolean>;
  createWallet: (request: WalletServiceCreateRequest) => Promise<Wallet | null>;
  syncWallets: () => Promise<WalletSyncResult>;
  refreshWallets: () => Promise<boolean>;
  clearWalletError: () => void;
  setWalletLoading: (loading: boolean) => void;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: false,
  isLoading: true,
  user: null,
  profile: null,
  error: null,
  kycStatus: 'pending',
  userTag: null, // 🏷️ NEW: Initialize user tag as null
  
  // 💳 NEW: Initialize wallet state
  wallets: [],
  walletsLoading: false,
  walletsError: null,
  walletsSyncedAt: null,
  wallet: null, // 🏷️ NEW: Initialize wallet as null

  initialize: async () => {
    // set({ isLoading: true });
    try {
      const success = await get().restoreSession();

      if (!success) {
        set({ isAuthenticated: false, user: null, profile: null });
      }
    } catch (error) {
      console.error("Error initializing auth store:", error);
      set({ isAuthenticated: false, user: null, profile: null });
    } finally {
      set({ isLoading: false });
    }
  },

  restoreSession: async () => {
    try {
      // Intentar recuperar sesión desde AsyncStorage primero
      const storedSession = await authService.getStoredSession();

      // Si hay una sesión almacenada, usarla
      if (storedSession?.user) {
        const user = storedSession.user;
        const userData = user.user_metadata as ProfileState;

        // También obtener el perfil completo desde la base de datos si es necesario
        let profileData = userData;

        if (user.id) {
          const dbProfile = await authService.getProfile(user.id, true);
          if (dbProfile) {
            profileData = dbProfile;
            console.log('✅ Profile found in database');
          } else {
            console.log('⚠️ No profile in database yet (might be during registration flow)');
            // Use user metadata as fallback during registration flow
            profileData = {
              first_name: userData?.first_name || '',
              last_name: userData?.last_name || '',
              email: user.email || '',
              phone: userData?.phone || user.phone || '',
              avatar_url: userData?.avatar_url,
              status: 'active', // Default status during registration
              role: 'USER',     // Default role for regular users
              user_tag: null,   // 🏷️ NEW: Default user tag as null
            };
          }
        }

        // Load KYC status for session restoration (from AsyncStorage)
        let kycStatus: VerificationStatus = 'pending';
        try {
          console.log('🔍 Loading KYC status during session restoration (AsyncStorage)...');
          const kycResult = await authService.checkKycStatus(user.id);
          
          if (kycResult.hasKyc) {
            // Map Bridge KYC status to our VerificationStatus type
            kycStatus = kycResult.kycStatus === 'active' ? 'completed' : 
                       kycResult.kycStatus === 'under_review' ? 'in_progress' :
                       kycResult.kycStatus === 'rejected' ? 'rejected' : 'pending';
          } else {
            // No KYC profile exists yet, user needs to start KYC
            kycStatus = 'pending';
          }
          
          console.log('✅ KYC status loaded during session restoration (AsyncStorage):', kycStatus);
        } catch (kycError) {
          console.error('❌ Failed to load KYC status during session restoration (AsyncStorage):', kycError);
          // Default to pending if KYC check fails
          kycStatus = 'pending';
        }

        set({
          isAuthenticated: true,
          user,
          profile: {
            first_name: profileData.first_name || '',
            last_name: profileData.last_name || '',
            email: user.email || profileData.email || "",
            phone: profileData.phone || user.phone || "",
            avatar_url: profileData.avatar_url,
            status: profileData.status || 'active',
            role: profileData.role || 'USER',
            user_tag: profileData.user_tag || null, // 🏷️ NEW: Include user tag
          },
          userTag: profileData.user_tag || null, // 🏷️ NEW: Set user tag in state
          kycStatus, // Set the proper KYC status
        });

        return true;
      }

      // Si no hay sesión en AsyncStorage o no es válida, verificar con Supabase
      const session = await authService.getSession();

      if (session?.user) {
        const user = session.user;
        const userData = user.user_metadata as ProfileState;

        // También obtener el perfil completo desde la base de datos
        let profileData = userData;
        if (user.id) {
          const dbProfile = await authService.getProfile(user.id, true);
          if (dbProfile) {
            profileData = dbProfile;
            console.log('✅ Profile found in database');
          } else {
            console.log('⚠️ No profile in database yet (might be during registration flow)');
            // Use user metadata as fallback during registration flow
            profileData = {
              first_name: userData?.first_name || '',
              last_name: userData?.last_name || '',
              email: user.email || '',
              phone: userData?.phone || user.phone || '',
              avatar_url: userData?.avatar_url,
              status: 'active', // Default status during registration
              role: 'USER',     // Default role for regular users
              user_tag: null,   // 🏷️ NEW: Default user tag as null
            };
          }
        }

        // Load KYC status for session restoration (from Supabase)
        let kycStatus: VerificationStatus = 'pending';
        try {
          console.log('🔍 Loading KYC status during session restoration (Supabase)...');
          const kycResult = await authService.checkKycStatus(user.id);
          
          if (kycResult.hasKyc) {
            // Map Bridge KYC status to our VerificationStatus type
            kycStatus = kycResult.kycStatus === 'active' ? 'completed' : 
                       kycResult.kycStatus === 'under_review' ? 'in_progress' :
                       kycResult.kycStatus === 'rejected' ? 'rejected' : 'pending';
          } else {
            // No KYC profile exists yet, user needs to start KYC
            kycStatus = 'pending';
          }
          
          console.log('✅ KYC status loaded during session restoration (Supabase):', kycStatus);
        } catch (kycError) {
          console.error('❌ Failed to load KYC status during session restoration (Supabase):', kycError);
          // Default to pending if KYC check fails
          kycStatus = 'pending';
        }

        set({
          isAuthenticated: true,
          user,
          profile: {
            first_name: profileData.first_name || '',
            last_name: profileData.last_name || '',
            email: user.email || profileData.email || "",
            phone: profileData.phone || user.phone || "",
            avatar_url: profileData.avatar_url,
            status: profileData.status || 'active',
            role: profileData.role || 'USER',
            user_tag: profileData.user_tag || null, // 🏷️ NEW: Include user tag
          },
          userTag: profileData.user_tag || null, // 🏷️ NEW: Set user tag in state
          kycStatus, // Set the proper KYC status
        });

        return true;
      }

      return false;
    } catch (error) {
      console.error("Error restoring session:", error);
      return false;
    }
  },

  login: async (email, password) => {
    // set({ isLoading: true, error: null });
    try {
      console.log('🔐 Starting comprehensive login...', { email });

      // Use the new comprehensive login with validation
      const loginResult = await authService.signInWithValidation(email, password);

      if (!loginResult.success) {
        console.error('❌ Login failed:', loginResult.error);
        
        // Handle specific error cases
        if (loginResult.nextStep === 'account_disabled') {
          set({ 
            error: `Account is ${loginResult.userStatus}. Please contact support.`,
            isLoading: false 
          });
        } else {
          set({ 
            error: loginResult.error || 'Login failed',
            isLoading: false 
          });
        }
        return false;
      }

      const { user, session, userStatus, role, kycStatus, bridgeCustomerId, nextStep } = loginResult;

      if (!user) {
        set({ error: 'No user data received', isLoading: false });
        return false;
      }

      console.log('✅ Login successful, next step:', nextStep);

      // Get user metadata and profile
      const userData = user.user_metadata as ProfileState;
      let profileData = userData;

      // Get complete profile from database, skip session check to reduce API calls
      const dbProfile = await authService.getProfile(user.id, true);
      if (dbProfile) {
        profileData = {
          ...dbProfile,
          status: userStatus || dbProfile.status,
          role: role || dbProfile.role,
        };
        console.log('✅ Profile loaded from database');
      } else {
        console.log('⚠️ Using metadata as profile fallback');
        profileData = {
          first_name: userData?.first_name || '',
          last_name: userData?.last_name || '',
          email: user.email || '',
          phone: userData?.phone || user.phone || '',
          avatar_url: userData?.avatar_url,
          status: userStatus || 'active',
          role: role || 'USER',
          user_tag: null, // 🏷️ NEW: Default for fallback
        };
      }

      // Update auth state
      set({
        isAuthenticated: true,
        user,
        profile: profileData,
        kycStatus: kycStatus === 'active' ? 'completed' : 
                  kycStatus === 'under_review' ? 'in_progress' :
                  kycStatus === 'rejected' ? 'rejected' : 'pending',
        isLoading: false,
        error: null,
        userTag: profileData.user_tag || null, // 🏷️ NEW: Set user tag from profile
      });

      // Save session to AsyncStorage
      if (session) {
        await queuedAsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }

      // Log successful login with next step information
      console.log('🎉 Login completed successfully', {
        userId: user.id,
        email: user.email,
        role,
        kycStatus,
        nextStep,
        hasBridgeCustomer: !!bridgeCustomerId
      });

      return true;

    } catch (err) {
      console.error('💥 Error in login:', err);
      const error = err as Error;
      set({ 
        error: error.message || 'Login failed',
        isLoading: false 
      });
      return false;
    }
  },

  register: async (email, password, profile, avatar) => {
    // set({ isLoading: true, error: null });
    try {
      const { user, error } = await authService.signUp(
        email,
        password,
        {
          email,
          first_name: profile.first_name,
          last_name: profile.last_name,
          phone: profile.phone,
          avatar_url: profile.avatar_url,
        },
        avatar
      );

      if (error) {
        set({ error: error.message, isLoading: false });
        return false;
      }

      const dbProfile = await authService.getProfile(user?.id || "");

      if (dbProfile) {
        profile.avatar_url = dbProfile.avatar_url;
      }

      if (user) {
        // Check KYC status for newly registered user
        let kycStatus: VerificationStatus = 'pending';
        try {
          console.log('🔍 Checking KYC status for newly registered user...');
          const kycResult = await authService.checkKycStatus(user.id);
          
          if (kycResult.hasKyc) {
            // Map Bridge KYC status to our VerificationStatus type
            kycStatus = kycResult.kycStatus === 'active' ? 'completed' : 
                       kycResult.kycStatus === 'under_review' ? 'in_progress' :
                       kycResult.kycStatus === 'rejected' ? 'rejected' : 'pending';
          } else {
            // No KYC profile exists yet, user needs to start KYC
            kycStatus = 'pending';
          }
          
          console.log('✅ KYC status loaded for new user:', kycStatus);
        } catch (kycError) {
          console.error('❌ Failed to load KYC status for new user:', kycError);
          // Default to pending if KYC check fails
          kycStatus = 'pending';
        }

        set({
          isAuthenticated: true,
          user,
          profile,
          kycStatus, // Set the proper KYC status
        });
        return true;
      }

      return false;
    } catch (err) {
      const error = err as Error;
      set({ error: error.message });
      return false;
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    // Prevent concurrent logout attempts
    const currentState = get();
    if (currentState.isLoading && !currentState.isAuthenticated) {
      console.log('🚪 Logout already in progress or completed, skipping...');
      return;
    }

    set({ isLoading: true, error: null });
    
    // Create an abort controller for timeout handling
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      abortController.abort();
    }, 8000); // 8 second timeout

    try {
      console.log('🚪 AuthStore: Starting comprehensive logout process...');
      
      // Phase 0: Cancel all pending queries and clear React Query cache
      console.log('🔄 Phase 0: Clearing React Query cache and cancelling queries...');
      try {
        const { queryClient } = await import('../providers/QueryProvider');
        
        // Cancel all outgoing queries
        await queryClient.cancelQueries();
        
        // Clear all cached data
        queryClient.clear();
        
        // Reset query client to fresh state
        queryClient.resetQueries();
        
        console.log('✅ React Query cache cleared and queries cancelled');
      } catch (queryError) {
        console.warn('⚠️ React Query cleanup failed:', queryError);
      }
      
      // Phase 1: Clear user-specific stores with error isolation
      console.log('🧹 Phase 1: Clearing user-specific stores...');
      
      const storeCleanupResults = await Promise.allSettled([
        // Bridge store cleanup
        import('./bridgeStore').then(({ default: useBridgeStore }) => {
          try {
            useBridgeStore.getState().resetBridgeIntegration();
            console.log('✅ Bridge store cleared');
          } catch (e) {
            console.warn('⚠️ Bridge store cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ Bridge store import failed:', e)),
        
        // KYC store cleanup
        import('./kycStore').then(({ default: useKycStore }) => {
          try {
            useKycStore.getState().resetKyc();
            console.log('✅ KYC store cleared');
          } catch (e) {
            console.warn('⚠️ KYC store cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ KYC store import failed:', e)),
        
        // Virtual Account store cleanup
        import('./virtualAccountStore').then(({ useVirtualAccountStore }) => {
          try {
            useVirtualAccountStore.getState().resetVirtualAccountStore();
            console.log('✅ Virtual Account store cleared');
          } catch (e) {
            console.warn('⚠️ Virtual Account store cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ Virtual Account store import failed:', e)),
        
        // Wallet Balance store cleanup
        import('./walletBalanceStore').then(({ useWalletBalanceStore }) => {
          try {
            useWalletBalanceStore.getState().clearAllData();
            console.log('✅ Wallet Balance store cleared');
          } catch (e) {
            console.warn('⚠️ Wallet Balance store cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ Wallet Balance store import failed:', e)),
        
        // Card store cleanup
        import('./cardStore').then(({ useCardStore }) => {
          try {
            useCardStore.getState().clearAllData();
            console.log('✅ Card store cleared');
          } catch (e) {
            console.warn('⚠️ Card store cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ Card store import failed:', e)),
        
        // Settings cleanup (user-specific)
        import('./settingsStore').then(({ default: useSettingsStore }) => {
          try {
            const settings = useSettingsStore.getState();
            settings.enablePin(false);
            settings.enableBiometric(false);
            console.log('✅ PIN and biometric settings cleared');
          } catch (e) {
            console.warn('⚠️ Settings store cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ Settings store import failed:', e)),
        
        // Biometric service cleanup
        import('../services/biometricService').then(({ biometricService }) => {
          try {
            biometricService.setBiometricEnabled(false);
            console.log('✅ Biometric service cleared');
          } catch (e) {
            console.warn('⚠️ Biometric service cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ Biometric service import failed:', e)),
        
        // App authentication service cleanup
        import('../services/appAuthenticationService').then(({ appAuthenticationService }) => {
          try {
            appAuthenticationService.clearAuthenticationState();
            appAuthenticationService.destroy();
            console.log('✅ App authentication service destroyed and cleared');
          } catch (e) {
            console.warn('⚠️ App authentication service cleanup failed:', e);
          }
        }).catch(e => console.warn('⚠️ App authentication service import failed:', e))
      ]);
      
      const failedStores = storeCleanupResults.filter(result => result.status === 'rejected').length;
      if (failedStores > 0) {
        console.warn(`⚠️ ${failedStores} store cleanup operations failed, but continuing logout...`);
      } else {
        console.log('✅ All user stores cleared successfully');
      }
      
      // Phase 2: Sign out from Supabase with timeout protection
      console.log('🔐 Phase 2: Signing out from Supabase...');
      
      if (abortController.signal.aborted) {
        throw new Error('Logout timed out during store cleanup');
      }
      
      const signOutPromise = authService.signOut();
      const signOutResult = await Promise.race([
        signOutPromise,
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Supabase signout timeout')), 3000)
        )
      ]);
      
      console.log('✅ Supabase signout completed');
      
      // Phase 3: Clear auth store state atomically
      console.log('🧹 Phase 3: Clearing auth store state...');
      
      set({
        isAuthenticated: false,
        user: null,
        profile: null,
        kycStatus: 'pending',
        error: null,
        userTag: null,
        wallets: [],
        walletsLoading: false,
        walletsError: null,
        walletsSyncedAt: null,
        wallet: null,
        isLoading: false // Important: reset loading state
      });
      
      console.log('✅ AuthStore: Logout completed successfully');
      
    } catch (error) {
      console.error("💥 AuthStore: Error during logout:", error);
      
      // Even if logout partially fails, clear the auth state to prevent app lock
      const errorMessage = error instanceof Error ? error.message : 'Logout failed';
      
      // Force clear critical auth state regardless of error
      set({
        isAuthenticated: false,
        user: null,
        profile: null,
        error: `Logout partially failed: ${errorMessage}`,
        isLoading: false,
        userTag: null
      });
      
      // Re-throw for handling by the caller
      throw error;
      
    } finally {
      clearTimeout(timeoutId);
      
      // Final safety check to ensure loading state is cleared
      const finalState = get();
      if (finalState.isLoading) {
        console.log('🔄 Final safety: Clearing loading state');
        set({ isLoading: false });
      }
    }
  },

  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
  
  updateProfile: (profileData) => {
    set((state) => ({
      ...state,
      profile: profileData
    }));
  },

  updateKycStatus: (status: VerificationStatus) => set({ kycStatus: status }),
  
  // 🏷️ NEW: User tag management actions
  updateUserTag: (userTag: string | null) => {
    console.log('🏷️ Updating user tag in store:', userTag);
    set({ userTag });
  },

  loadUserTag: async () => {
    const { user } = get();
    if (!user?.id) {
      console.log('⚠️ No user ID available for loading user tag');
      return;
    }

    try {
      console.log('🏷️ Loading user tag from database...');
      const { userTagService } = await import('../services/userTagService');
      const result = await userTagService.getUserTag(user.id);
      
      if (result.success) {
        set({ userTag: result.data });
        console.log('✅ User tag loaded successfully:', result.data);
      } else {
        console.error('❌ Failed to load user tag:', result.error);
      }
    } catch (error) {
      console.error('💥 Error loading user tag:', error);
    }
  },

  // 💳 NEW: Wallet management actions implementation
  loadUserWallets: async () => {
    const { user } = get();
    if (!user?.id) {
      console.log('⚠️ No user ID available for loading wallets');
      return false;
    }

    set({ walletsLoading: true, walletsError: null });
    try {
      console.log('💳 Loading user wallets...');
      
      // Get the actual profile.id from profiles table
      const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('userId', user.id)
        .single();

      if (profileError || !profile) {
        console.error('❌ Failed to get profile for loading wallets:', profileError);
        set({ 
          walletsLoading: false,
          walletsError: 'Profile not found for loading wallets'
        });
        return false;
      }
      
      const result = await walletService.getWallets(profile.id);
      
      if (result.success && result.data) {
        set({ 
          wallets: result.data,
          walletsLoading: false,
          walletsSyncedAt: new Date(),
          walletsError: null
        });
        console.log('✅ Wallets loaded successfully:', result.data.length);
        return true;
      } else {
        set({ 
          walletsLoading: false,
          walletsError: result.error || 'Failed to load wallets'
        });
        console.error('❌ Failed to load wallets:', result.error);
        return false;
      }
    } catch (error) {
      console.error('💥 Error loading wallets:', error);
      set({ 
        walletsLoading: false,
        walletsError: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  },

  createWallet: async (request: WalletServiceCreateRequest) => {
    const { user } = get();
    if (!user?.id) {
      console.log('⚠️ No user ID available for creating wallet');
      return null;
    }

    // Get Bridge customer ID from Bridge store
    const { default: useBridgeStore } = await import('./bridgeStore');
    const bridgeState = useBridgeStore.getState();
    const bridgeCustomerId = bridgeState.bridgeCustomerId;

    if (!bridgeCustomerId) {
      console.error('❌ No Bridge customer ID available for wallet creation');
      set({ walletsError: 'Bridge customer ID required for wallet creation' });
      return null;
    }

    set({ walletsLoading: true, walletsError: null });
    try {
      console.log('💳 Creating new wallet...');
      
      // Get the actual profile.id from profiles table
      const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('userId', user.id)
        .single();

      if (profileError || !profile) {
        console.error('❌ Failed to get profile for wallet creation:', profileError);
        set({ 
          walletsLoading: false,
          walletsError: 'Profile not found for wallet creation'
        });
        return null;
      }
      
      // Prepare the complete request with all required fields
      const completeRequest: WalletServiceCreateRequest = {
        ...request,
        profileId: request.profileId || profile.id, // Use provided profileId or the one we just fetched
        customerId: bridgeCustomerId,
      };
      
      const result = await walletService.createWallet(completeRequest);
      
      if (result.success && result.data) {
        // Add the new wallet to the current list
        const currentWallets = get().wallets;
        set({ 
          wallets: [...currentWallets, result.data],
          walletsLoading: false,
          walletsError: null
        });
        console.log('✅ Wallet created successfully:', result.data);
        return result.data;
      } else {
        set({ 
          walletsLoading: false,
          walletsError: result.error || 'Failed to create wallet'
        });
        console.error('❌ Failed to create wallet:', result.error);
        return null;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      set({ 
        walletsLoading: false,
        walletsError: errorMessage
      });
      console.error('💥 Error creating wallet:', error);
      return null;
    }
  },

  syncWallets: async () => {
    const { user } = get();
    if (!user?.id) {
      console.log('⚠️ No user ID available for syncing wallets');
      return { 
        success: false, 
        syncedCount: 0, 
        createdCount: 0, 
        updatedCount: 0, 
        errors: ['No user ID available'] 
      };
    }

    // Get Bridge customer ID from Bridge store
    const { default: useBridgeStore } = await import('./bridgeStore');
    const bridgeState = useBridgeStore.getState();
    const bridgeCustomerId = bridgeState.bridgeCustomerId;

    if (!bridgeCustomerId) {
      console.error('❌ No Bridge customer ID available for wallet sync');
      return { 
        success: false, 
        syncedCount: 0, 
        createdCount: 0, 
        updatedCount: 0, 
        errors: ['Bridge customer ID required for wallet sync'] 
      };
    }

    set({ walletsLoading: true, walletsError: null });
    try {
      console.log('💳 Syncing wallets...');
      
      // Get the actual profile.id from profiles table
      const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('userId', user.id)
        .single();

      if (profileError || !profile) {
        console.error('❌ Failed to get profile for wallet sync:', profileError);
        set({ 
          walletsLoading: false,
          walletsError: 'Profile not found for wallet sync'
        });
        return { 
          success: false, 
          syncedCount: 0, 
          createdCount: 0, 
          updatedCount: 0, 
          errors: ['Profile not found'] 
        };
      }
      
      const result = await walletService.syncWallets(profile.id, bridgeCustomerId);
      
      if (result.success) {
        // Reload wallets after sync
        await get().loadUserWallets();
        set({ walletsLoading: false });
        console.log('✅ Wallets synced successfully');
        return result;
      } else {
        set({ 
          walletsLoading: false,
          walletsError: result.errors.join(', ') || 'Failed to sync wallets'
        });
        console.error('❌ Failed to sync wallets:', result.errors);
        return result;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      set({ 
        walletsLoading: false,
        walletsError: errorMessage
      });
      console.error('💥 Error syncing wallets:', error);
      return { 
        success: false, 
        syncedCount: 0, 
        createdCount: 0, 
        updatedCount: 0, 
        errors: [errorMessage] 
      };
    }
  },

  refreshWallets: async () => {
    console.log('🔄 Refreshing wallets...');
    return await get().loadUserWallets();
  },

  clearWalletError: () => {
    set({ walletsError: null });
  },

  setWalletLoading: (loading: boolean) => {
    set({ walletsLoading: loading });
  },
}));

// Export emergency reset function for critical situations
export const emergencyLogout = () => {
  try {
    console.log('🚨 Emergency logout triggered');
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
      profile: null,
      userTag: null,
      wallets: [],
      isLoading: false,
      error: 'Emergency logout performed',
      kycStatus: 'pending',
      walletsLoading: false,
      walletsError: null,
      walletsSyncedAt: null,
      wallet: null
    });
  } catch (error) {
    console.error('💥 Emergency logout failed:', error);
  }
};

export default useAuthStore;
