import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { BalanceToggle } from "@/app/components/wallet/BalanceToggle";
import { WalletSelectorModal } from "@/app/components/wallet/WalletSelectorModal";
import { useDepositNavigation } from "@/app/hooks/useDepositNavigation";
import { usePreloadHomeData } from "@/app/hooks/usePreloadHomeData";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useTransferNavigation } from "@/app/hooks/useTransferNavigation";
import { useWithdrawNavigation } from "@/app/hooks/useWithdrawNavigation";
import {
  IndividualWalletBalance
} from "@/app/services/individualWalletService";
import { walletBalanceService } from "@/app/services/walletBalanceService";
// TanStack Query hooks - uncomment to use automatic refresh every minute
import { CurrencySelector } from "@/app/components/virtual-accounts/CurrencySelector";
import { getEnabledCurrencies } from "@/app/config/currencyConfig";
import { useBalanceQuery, useTransactionsQuery } from "@/app/hooks/queries";
import { bridgeStatusService } from "@/app/services/bridgeStatusService";
import { useAuthStore } from "@/app/store/authStore";
import { useBridgeStore } from "@/app/store/bridgeStore";
import { useLiquidationAddressStore } from "@/app/store/liquidationAddressStore";
import {
  TransferDisplay,
  useTransferHistoryStore,
} from "@/app/store/transferHistoryStore";
import { useVirtualAccountStore } from "@/app/store/virtualAccountStore";
import { useWalletBalanceStore } from "@/app/store/walletBalanceStore";
import {
  BridgeVirtualAccountSourceCurrency,
  VirtualAccount,
} from "@/app/types/BridgeTypes";

// Import new skeleton components
import { ActionButtonsSkeleton } from "@/app/components/home/ActionButtonsSkeleton";
import { BalanceSkeleton } from "@/app/components/home/BalanceSkeleton";
import { RecentTransfersSkeleton } from "@/app/components/home/RecentTransfersSkeleton";
import { VirtualAccountsSkeleton } from "@/app/components/home/VirtualAccountsSkeleton";

// Import enhanced transfer components
import { EnhancedTransferItem } from "@/app/components/transfers/EnhancedTransferItem";
import { TransactionDetailsModal } from "@/app/components/transfers/TransactionDetailsModal";
import { VirtualAccountDetailsModal } from "@/app/components/virtual-accounts/VirtualAccountDetailsModal";
import { VirtualAccountVerificationModal } from "@/app/components/virtual-accounts/VirtualAccountVerificationModal";
import { SyncStatusIndicator, SyncStatusData } from "@/app/components/SyncStatusIndicator";

// Import sync service
import { syncService } from "@/app/services/syncService";

import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { transactionRealtimeService } from "@/app/services/transactionRealtimeService";
import { transferStatePollingService } from "@/app/services/transferStatePollingService";

export default function HomeScreen() {
  const { navigateToCurrencySelection } = useDepositNavigation();
  const { navigateToWithdrawalMethod } = useWithdrawNavigation();
  const { navigateToRecipientSelection } = useTransferNavigation();
  const { isPreloaded } = usePreloadHomeData();
  const { user, profile, wallets, loadUserWallets } = useAuthStore();
  const {
    virtualAccounts,
    isLoadingVirtualAccounts,
    loadVirtualAccounts,
    createVirtualAccountForCurrency,
    getEnabledCurrencies: getStoredEnabledCurrencies,
    getVirtualAccountsByCurrency,
  } = useVirtualAccountStore();
  const {
    balanceData,
    transactions,
    isLoadingBalance,
    isLoadingTransactions,
    balanceError,
    transactionError,
    loadBalance,
    loadTransactions,
    refreshAll,
    clearBalanceError,
    clearTransactionError,
    updateBalanceFromExternal,
    updateTransactionsFromExternal,
  } = useWalletBalanceStore();

  // Unified transfer history store
  const {
    recentTransfers,
    isLoadingUnified,
    unifiedError,
    loadUnifiedTransactionsFromBackend,
    clearErrors: clearTransferErrors,
  } = useTransferHistoryStore();

  // Liquidation addresses store
  const { getAllLiquidationAddresses } = useLiquidationAddressStore();

  // TanStack Query hooks for automatic updates
  const balanceQuery = useBalanceQuery();
  const transactionsQuery = useTransactionsQuery(3);

  const [isCheckingWallets, setIsCheckingWallets] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [bridgeCustomerId, setBridgeCustomerId] = useState<string | null>(null);
  const [userWallet, setUserWallet] = useState<any>(null);
  const [showCurrencySelector, setShowCurrencySelector] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);

  // New wallet selection states
  const [showTotalBalance, setShowTotalBalance] = useState(true);
  const [selectedWallet, setSelectedWallet] = useState<any>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [individualBalance, setIndividualBalance] =
    useState<IndividualWalletBalance | null>(null);
  const [isLoadingIndividualBalance, setIsLoadingIndividualBalance] =
    useState(false);

  // Enhanced transition state to handle balance mode switching
  const [isTransitioningBalance, setIsTransitioningBalance] = useState(false);

  // Transaction details modal state
  const [selectedTransfer, setSelectedTransfer] =
    useState<TransferDisplay | null>(null);
  const [showTransactionModal, setShowTransactionModal] = useState(false);

  // Virtual account details modal state
  const [selectedVirtualAccount, setSelectedVirtualAccount] =
    useState<VirtualAccount | null>(null);
  const [showVirtualAccountDetailsModal, setShowVirtualAccountDetailsModal] =
    useState(false);

  // Peyo Wallet ID info modal state
  const [showWalletIdInfoModal, setShowWalletIdInfoModal] = useState(false);

  // Copy feedback state
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Virtual account verification modal state
  const [showVirtualAccountVerificationModal, setShowVirtualAccountVerificationModal] = useState(false);
  const [selectedCurrencyForCreation, setSelectedCurrencyForCreation] = useState<BridgeVirtualAccountSourceCurrency | null>(null);

  // Background sync status state
  const [syncStatus, setSyncStatus] = useState<SyncStatusData>({
    isVisible: false,
    status: 'hidden',
    overallProgress: 0,
    progressItems: [],
    message: 'Listo',
  });

  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  const balanceTextColor = useThemeColor({}, "text");
  const router = useRouter();

  // Sync TanStack Query data with Zustand store
  useEffect(() => {
    if (balanceQuery.data && balanceQuery.isSuccess) {
      // Update the store with fresh data from TanStack Query
      updateBalanceFromExternal(balanceQuery.data);
      console.log("🔄 Synced TanStack Query balance data to store");
    }
  }, [balanceQuery.data, balanceQuery.isSuccess, updateBalanceFromExternal]);

  useEffect(() => {
    if (transactionsQuery.data && transactionsQuery.isSuccess) {
      // Update the store with fresh transaction data from TanStack Query
      updateTransactionsFromExternal(transactionsQuery.data);
      console.log("🔄 Synced TanStack Query transaction data to store");
    }
  }, [
    transactionsQuery.data,
    transactionsQuery.isSuccess,
    updateTransactionsFromExternal,
  ]);

  // Load user wallet on mount
  useEffect(() => {
    if (user && profile) {
      loadUserDefaultWallet();
    }
  }, [user, profile, loadUserWallets]);

  // Set default wallet from loaded wallets
  useEffect(() => {
    if (wallets && wallets.length > 0) {
      // Get the oldest wallet (first created) as default
      const defaultWallet = wallets.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )[0];
      setUserWallet(defaultWallet);

      // Set as selected wallet if not showing total balance
      if (!showTotalBalance && !selectedWallet) {
        setSelectedWallet(defaultWallet);
      }
    }
  }, [wallets, showTotalBalance, selectedWallet]);

  // Load individual wallet balance when selected wallet changes (OPTIMIZED - uses cached data)
  useEffect(() => {
    const loadIndividualBalance = async () => {
      if (!showTotalBalance && selectedWallet && bridgeCustomerId) {
        setIsLoadingIndividualBalance(true);
        try {
          console.log('🏠 [OPTIMIZED] Loading individual wallet balance from cached data...');
          const result = await walletBalanceService.getIndividualWalletBalance(
            bridgeCustomerId,
            selectedWallet.bridgeWalletId
          );
          if (result.success && result.data) {
            // Convert to IndividualWalletBalance format for compatibility
            const individualBalanceData: IndividualWalletBalance = {
              walletId: result.data.walletId,
              balance: result.data.balance,
              formattedBalance: result.data.formattedBalance,
              currency: result.data.currency,
              lastUpdated: result.data.lastUpdated,
            };
            setIndividualBalance(individualBalanceData);
            console.log('✅ [OPTIMIZED] Individual balance loaded from cache/bulk API (no individual API call)');
          } else {
            console.warn('⚠️ Failed to load individual wallet balance:', result.error);
          }
        } catch (error) {
          console.error("Error loading individual wallet balance:", error);
        } finally {
          setIsLoadingIndividualBalance(false);
        }
      } else if (showTotalBalance) {
        // Clear individual balance when switching to total
        setIndividualBalance(null);
        setIsLoadingIndividualBalance(false);
      }
    };

    loadIndividualBalance();
  }, [showTotalBalance, selectedWallet, bridgeCustomerId]);

  const loadUserDefaultWallet = async () => {
    if (!user?.id) return;

    try {
      // Use the existing wallet service to get wallets
      await loadUserWallets();
    } catch (error) {
      console.error("Error loading user wallets:", error);
    }
  };

  const loadUnifiedTransferHistory = async (
    customerId: string,
    forceRefresh: boolean = false
  ) => {
    if (!customerId || !user) return;

    try {
      console.log(
        "🏠 Loading unified transfer history for customer:",
        customerId,
        "forceRefresh:",
        forceRefresh
      );

      // Register progress callback to update UI in real-time
      const unsubscribe = syncService.onProgress((progress) => {
        setSyncStatus({
          isVisible: true,
          status: progress.stage === 'completed' ? 'completed' : progress.stage === 'error' ? 'error' : 'syncing',
          overallProgress: progress.percentage || 0,
          progressItems: [{
            type: 'transactions',
            completed: progress.current || Math.round((progress.percentage || 0)),
            total: progress.total || 100,
            status: progress.stage === 'completed' ? 'completed' : progress.stage === 'error' ? 'error' : 'syncing',
            message: progress.message
          }],
          message: progress.message,
        });
      });

      // STEP 1: Sync from backend API (with real-time progress)
      const syncResult = await syncService.syncAllTransactions(user.id, forceRefresh);

      // Unregister progress callback
      unsubscribe();

      if (!syncResult.success) {
        console.error('🏠 ❌ Sync failed:', syncResult.error);

        // Auto-hide error after 3 seconds
        setTimeout(() => {
          setSyncStatus({
            isVisible: false,
            status: 'hidden',
            overallProgress: 0,
            progressItems: [],
            message: '',
          });
        }, 3000);

        // Continue with loading from backend anyway (may have old data)
      }

      // STEP 2: Load from backend to app
      console.log("🏠 Loading from backend via store...");
      await loadUnifiedTransactionsFromBackend(customerId, 50, forceRefresh);

      // Check if we got data
      if (recentTransfers.length > 0) {
        console.log(
          `🏠 ✅ Successfully loaded ${recentTransfers.length} transfers from backend`
        );

        // Auto-hide sync indicator after 2 seconds
        setTimeout(() => {
          setSyncStatus({
            isVisible: false,
            status: 'hidden',
            overallProgress: 0,
            progressItems: [],
            message: '',
          });
        }, 2000);

        return;
      }

      console.log("🏠 📝 No data in backend after sync");

      // Hide sync indicator
      setSyncStatus({
        isVisible: false,
        status: 'hidden',
        overallProgress: 0,
        progressItems: [],
        message: '',
      });
    } catch (error) {
      console.error("🏠 Error in loadUnifiedTransferHistory:", error);

      // Show error in UI
      clearTransferErrors();

      // Auto-hide error indicator after 3 seconds
      setTimeout(() => {
        setSyncStatus({
          isVisible: false,
          status: 'hidden',
          overallProgress: 0,
          progressItems: [],
          message: '',
        });
      }, 3000);
    }
  };

  // Real-time subscription to transactions
  useEffect(() => {
    if (!bridgeCustomerId) {
      console.log("⚡ No Bridge customer ID, skipping realtime subscription");
      return;
    }

    console.log("⚡ Setting up real-time transaction subscription for customer:", bridgeCustomerId);
    
    // Subscribe to transaction updates
    const unsubscribe = transactionRealtimeService.subscribeToCustomerTransactions(bridgeCustomerId);
    
    // Cleanup on unmount or when customer ID changes
    return () => {
      console.log("⚡ Cleaning up real-time transaction subscription");
      unsubscribe();
    };
  }, [bridgeCustomerId]);

  // Transfer state polling - checks Bridge for state updates every 2-3 minutes
  useEffect(() => {
    if (!bridgeCustomerId) {
      console.log("⏱️ No Bridge customer ID, skipping transfer state polling");
      return;
    }

    console.log("⏱️ Starting transfer state polling for customer:", bridgeCustomerId);
    
    // Start polling (runs immediately, then every 2-3 minutes)
    transferStatePollingService.startPolling(bridgeCustomerId);
    
    // Cleanup on unmount or when customer ID changes
    return () => {
      console.log("⏱️ Stopping transfer state polling");
      transferStatePollingService.stopPolling();
    };
  }, [bridgeCustomerId]);

  // OPTIMIZED initialization - USE preloaded data immediately, NO loading states
  useEffect(() => {
    const initializeFromPreloadedData = async () => {
      if (!user) {
        console.log("🏠 No user available, skipping initialization");
        return;
      }

      // Enhanced authentication check to prevent API calls during logout
      const {
        isAuthenticated,
        user: currentUser,
        isLoading: authLoading,
      } = useAuthStore.getState();
      if (
        !isAuthenticated ||
        !currentUser ||
        (authLoading && !isAuthenticated)
      ) {
        console.log(
          "🏠 User not authenticated or in logout state, skipping data loading",
          {
            isAuthenticated,
            hasCurrentUser: !!currentUser,
            authLoading,
          }
        );
        return;
      }

      // 🚀 ALWAYS USE PRELOADED DATA - NO SKELETON LOADING EVER
      console.log("🏠 🚀 OPTIMIZED: Using preloaded data, no skeleton loading");
      
      const { bridgeCustomerId } = useBridgeStore.getState();
      if (bridgeCustomerId) {
        console.log("🏠 ✅ Bridge customer ID available from preload");
        setBridgeCustomerId(bridgeCustomerId);
        setIsCheckingWallets(false);
        
        // Start background sync coordinator with detailed status updates
        const { backgroundSyncCoordinator } = await import('../services/backgroundSyncCoordinator');
        
        // Listen for sync status updates
        const handleSyncStatusUpdate = (status: SyncStatusData) => {
          setSyncStatus(status);
        };
        
        backgroundSyncCoordinator.on('syncStatusUpdate', handleSyncStatusUpdate);
        
        setTimeout(() => {
          if (user?.id) {
            backgroundSyncCoordinator.startBackgroundSync(bridgeCustomerId, user.id, {
              skipTransactions: false,
              skipVirtualAccounts: false,
              skipExternalAccounts: false,
              includeBridgeStatus: true
            });
          }
          
          if (balanceQuery.refetch && transactionsQuery.refetch) {
            balanceQuery.refetch();
            transactionsQuery.refetch();
          }
        }, 5000);
        
        // Cleanup listener on unmount
        return () => {
          backgroundSyncCoordinator.removeListener('syncStatusUpdate', handleSyncStatusUpdate);
        };
        
        return;
      }

      // MINIMAL fallback (should almost never happen with optimized preload)
      console.log("🏠 ⚠️ No Bridge customer ID - running minimal fallback");
      
      // Don't show loading states, just try to get minimal Bridge data
      const bridgeResult = await bridgeStatusService.checkAndUpdateBridgeStatus(user.id);
      
      if (bridgeResult.success && bridgeResult.bridgeCustomerId) {
        setBridgeCustomerId(bridgeResult.bridgeCustomerId);
        useBridgeStore.setState({ bridgeCustomerId: bridgeResult.bridgeCustomerId });
        console.log("🏠 ✅ Fallback Bridge customer ID obtained");
      } else {
        console.log("🏠 ⚠️ Fallback Bridge verification failed - continuing with cached data");
      }
      
      setIsCheckingWallets(false);
    };

    initializeFromPreloadedData();
  }, [user, isPreloaded]);

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    if (!user) return;

    // Additional authentication check to prevent API calls during logout
    const { isAuthenticated, user: currentUser } = useAuthStore.getState();
    if (!isAuthenticated || !currentUser) {
      console.log("🏠 User not authenticated, skipping refresh");
      return;
    }

    setRefreshing(true);

    try {
      if (bridgeCustomerId) {
        // Refresh display data from database and Bridge API
        // Note: Transaction sync is handled automatically by backgroundSyncCoordinator with 5-day interval
        await Promise.all([
          refreshAll(bridgeCustomerId),
          loadVirtualAccounts(bridgeCustomerId),
          loadUnifiedTransferHistory(bridgeCustomerId, true), // Refresh unified transfers (force refresh)
        ]);
      } else {
        // Fallback: re-check Bridge status and load data
        const bridgeResult =
          await bridgeStatusService.checkAndUpdateBridgeStatus(user.id);

        if (bridgeResult.success && bridgeResult.bridgeCustomerId) {
          setBridgeCustomerId(bridgeResult.bridgeCustomerId);

          // Refresh display data
          // Note: Transaction sync is handled automatically by backgroundSyncCoordinator with 5-day interval
          await Promise.all([
            refreshAll(bridgeResult.bridgeCustomerId),
            loadVirtualAccounts(bridgeResult.bridgeCustomerId),
            loadUnifiedTransferHistory(bridgeResult.bridgeCustomerId, true), // Force refresh
          ]);
        }
      }
    } catch (error) {
      console.error("Error refreshing data:", error);
    } finally {
      setRefreshing(false);
    }
  }, [user, bridgeCustomerId, refreshAll]);

  const handleCopy = async () => {
    const copyText = selectedWallet?.peyo_wallet_id || "No Wallet ID";
    await Clipboard.setStringAsync(copyText);

    // Show copy feedback
    setCopyFeedback(true);

    // Reset after 2 seconds
    setTimeout(() => {
      setCopyFeedback(false);
    }, 2000);
  };

  const handleShowQR = () => {
    router.push("/(private)/my-qr" as any);
  };

  const handleDeposit = () => {
    navigateToCurrencySelection();
  };

  const handleWithdraw = () => {
    navigateToWithdrawalMethod();
  };

  const handleTransfer = () => {
    navigateToRecipientSelection();
  };

  const handleBalanceErrorRetry = () => {
    clearBalanceError();
    if (bridgeCustomerId) {
      loadBalance(bridgeCustomerId, true);
    }
  };

  const handleTransactionErrorRetry = () => {
    clearTransactionError();
    if (bridgeCustomerId) {
      loadTransactions(bridgeCustomerId, 3, true);
    }
  };

  const handleUnifiedTransferErrorRetry = () => {
    clearTransferErrors();
    if (bridgeCustomerId) {
      loadUnifiedTransferHistory(bridgeCustomerId, false); // Normal load (check Supabase first)
    }
  };

  const handleCreateVirtualAccount = () => {
    setShowCurrencySelector(true);
  };

  const handleCurrencySelected = async (
    currency: BridgeVirtualAccountSourceCurrency
  ) => {
    // Robustly obtain Bridge customer ID and wallet address
    const storeBridgeId = useBridgeStore.getState().bridgeCustomerId;
    const customerId = bridgeCustomerId || storeBridgeId;
    const walletAddress = showTotalBalance
      ? userWallet?.address
      : selectedWallet?.address;

    if (!customerId || !walletAddress) {
      Alert.alert("Error", "No se encontró la información de la billetera");
      return;
    }

    setIsCreatingAccount(true);
    try {
      const success = await createVirtualAccountForCurrency(
        customerId,
        currency,
        walletAddress
      );

      if (success) {
        Alert.alert(
          "Cuenta creada",
          `Tu cuenta virtual ${currency.toUpperCase()} ha sido creada exitosamente`
        );
        // Refresh virtual accounts
        await loadVirtualAccounts(customerId);
      } else {
        Alert.alert("Error", "No se pudo crear la cuenta virtual");
      }
    } catch (error) {
      console.error("Error creating virtual account:", error);
      Alert.alert("Error", "Ocurrió un error al crear la cuenta virtual");
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const handleBalanceToggle = (value: boolean) => {
    // Start transition state immediately
    setIsTransitioningBalance(true);
    setShowTotalBalance(value);

    if (!value && wallets && wallets.length > 0) {
      // Switch to individual mode - select the oldest wallet by default
      const defaultWallet = wallets.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )[0];
      setSelectedWallet(defaultWallet);
    } else if (value) {
      // Switch to total mode
      setSelectedWallet(null);
      setIndividualBalance(null);
    }

    // End transition state after a brief delay to ensure smooth loading display
    setTimeout(() => {
      setIsTransitioningBalance(false);
    }, 200);
  };

  const handleWalletSelect = (wallet: any) => {
    setSelectedWallet(wallet);
    setShowWalletSelector(false);
  };

  const handleBalancePress = () => {
    if (!showTotalBalance && selectedWallet) {
      // Navigate to wallet details screen
      router.push({
        pathname: "/(private)/wallet-details",
        params: {
          walletId: selectedWallet.id,
          bridgeWalletId: selectedWallet.bridgeWalletId,
        },
      } as any);
    }
  };

  const handleVirtualAccountPress = (
    currency: BridgeVirtualAccountSourceCurrency
  ) => {
    const accounts = getVirtualAccountsByCurrency(currency);
    const activeAccount = accounts.find(
      (account) => account.isActive && account.status === "active"
    );

    if (activeAccount) {
      // User has active account - show account details modal
      setSelectedVirtualAccount(activeAccount);
      setShowVirtualAccountDetailsModal(true);
    } else {
      // User doesn't have account - always show verification modal
      setSelectedCurrencyForCreation(currency);
      setShowVirtualAccountVerificationModal(true);
    }
  };

  // Handle transfer item press
  const handleTransferPress = (transfer: TransferDisplay) => {
    setSelectedTransfer(transfer);
    setShowTransactionModal(true);
  };

  // Handle viewing activities from virtual account details modal
  const handleViewVirtualAccountActivities = (account: VirtualAccount) => {
    setShowVirtualAccountDetailsModal(false);
    setSelectedVirtualAccount(null);
    router.push(
      `/virtual-accounts/${account.bridgeVirtualAccountId}/activities` as any
    );
  };

  // Handle virtual account verification modal confirmation
  const handleVirtualAccountVerificationConfirm = async (
    currency: BridgeVirtualAccountSourceCurrency,
    destinationAddress: string
  ) => {
    const storeBridgeId = useBridgeStore.getState().bridgeCustomerId;
    const customerId = bridgeCustomerId || storeBridgeId;

    if (!customerId) {
      Alert.alert("Error", "No se encontró la información de la billetera");
      return;
    }

    try {
      const success = await createVirtualAccountForCurrency(
        customerId,
        currency,
        destinationAddress
      );

      if (success) {
        setShowVirtualAccountVerificationModal(false);
        setSelectedCurrencyForCreation(null);

        Alert.alert(
          "Cuenta creada",
          `Tu cuenta virtual ${currency.toUpperCase()} ha sido creada exitosamente`
        );

        // Refresh virtual accounts
        await loadVirtualAccounts(customerId);
      } else {
        Alert.alert("Error", "No se pudo crear la cuenta virtual");
      }
    } catch (error) {
      console.error("Error creating virtual account:", error);
      Alert.alert("Error", "Ocurrió un error al crear la cuenta virtual");
    }
  };

  const getCurrencyCardColor = (
    currency: BridgeVirtualAccountSourceCurrency,
    hasActiveAccount: boolean = false
  ) => {
    const baseColors = {
      usd: "#4A90E2", // Blue
      eur: "#6B73FF", // Purple
      mxn: "#FF6B6B", // Red
    };

    const color = baseColors[currency] || "#4A90E2";

    // If user has active account, make it brighter/more saturated
    if (hasActiveAccount) {
      switch (currency) {
        case "usd":
          return "#2E7BD4"; // Brighter blue
        case "eur":
          return "#5A61FF"; // Brighter purple
        case "mxn":
          return "#FF5252"; // Brighter red
        default:
          return "#2E7BD4";
      }
    }

    return color;
  };

  // Enhanced display balance logic - never show "0.00" during loading
  const displayBalance = React.useMemo(() => {
    // If we're transitioning or loading, don't show any balance value
    if (isTransitioningBalance) {
      return null; // This will trigger skeleton display
    }

    if (showTotalBalance) {
      // For total balance mode
      if (balanceQuery.isLoading || isLoadingBalance) {
        return null; // Trigger skeleton
      }

      const balance =
        balanceQuery.data?.formattedBalance || balanceData?.formattedBalance;
      return balance || "0,00 USDC";
    } else {
      // For individual balance mode
      if (isLoadingIndividualBalance) {
        return null; // Trigger skeleton
      }

      return individualBalance?.formattedBalance || "0,00 USDC";
    }
  }, [
    isTransitioningBalance,
    showTotalBalance,
    balanceQuery.isLoading,
    balanceQuery.data?.formattedBalance,
    isLoadingBalance,
    balanceData?.formattedBalance,
    isLoadingIndividualBalance,
    individualBalance?.formattedBalance,
  ]);

  const displayWalletId = showTotalBalance
    ? profile?.first_name
      ? `Hola, ${profile.first_name}`
      : "Hola, usuario"
    : selectedWallet?.peyo_wallet_id || "Cargando...";

  const displayWalletName = showTotalBalance
    ? "Balance total de wallets"
    : selectedWallet?.wallet_name || "Billetera";

  // OPTIMIZED loading logic - NEVER show skeletons when ANY data exists
  const hasPreloadedBalanceData = React.useMemo(() => {
    if (showTotalBalance) {
      return !!(balanceQuery.data?.formattedBalance || balanceData?.formattedBalance);
    } else {
      return !!individualBalance?.formattedBalance;
    }
  }, [showTotalBalance, balanceQuery.data?.formattedBalance, balanceData?.formattedBalance, individualBalance?.formattedBalance]);

  const hasPreloadedTransfersData = React.useMemo(() => {
    return recentTransfers.length > 0 || (transactions && transactions.length > 0);
  }, [recentTransfers.length, transactions]);

  const hasPreloadedVirtualAccountsData = React.useMemo(() => {
    return virtualAccounts.length > 0;
  }, [virtualAccounts.length]);

  // NEVER show balance loading if we have ANY balance data (even if transitioning)
  const isBalanceLoading = 
    displayBalance === null && 
    !hasPreloadedBalanceData && 
    !isPreloaded &&
    (showTotalBalance
      ? balanceQuery.isLoading || isLoadingBalance
      : isLoadingIndividualBalance);

  // NEVER show transactions loading if we have ANY transfer data
  const isTransactionsLoading = 
    !hasPreloadedTransfersData && 
    !isPreloaded && 
    (transactionsQuery.isLoading || isLoadingTransactions || isLoadingUnified);

  // NEVER show virtual accounts loading if we have ANY virtual account data
  const isVirtualAccountsLoading = 
    !hasPreloadedVirtualAccountsData && 
    !isPreloaded && 
    isLoadingVirtualAccounts;

  // NEVER show initial loading if we have Bridge customer ID (from preload or cache)
  const isInitialLoading = 
    !bridgeCustomerId && 
    !isPreloaded && 
    isCheckingWallets && 
    !user;

  // Choose which transfers to display - prioritize unified transfers if available
  const displayTransfers = React.useMemo((): TransferDisplay[] => {
    // Prioritize recentTransfers if available
    if (recentTransfers && recentTransfers.length > 0) {
      console.log('📊 Using recentTransfers:', recentTransfers.length, 'transfers');
      return recentTransfers as TransferDisplay[];
    }
    // Fallback to transactions (cast to TransferDisplay if compatible)
    if (transactions && transactions.length > 0) {
      console.log('📊 Using transactions:', transactions.length, 'transactions');
      return transactions as unknown as TransferDisplay[];
    }
    // Return empty array as fallback
    console.log('📊 No transfers available, returning empty array');
    return [];
  }, [recentTransfers, transactions]);

  const displayTransferError = unifiedError || transactionError;

  // NEVER show transaction loading skeleton if we have preloaded data
  const shouldShowTransactionLoading =
    !isPreloaded && (
      isTransactionsLoading ||
      (isInitialLoading && !displayTransferError && displayTransfers.length === 0)
    );

  // Debug log to track state
  React.useEffect(() => {
    console.log('🔍 Transfer state:', {
      recentTransfersCount: recentTransfers?.length || 0,
      transactionsCount: transactions?.length || 0,
      displayTransfersCount: displayTransfers?.length || 0,
      hasError: !!displayTransferError,
      isLoading: shouldShowTransactionLoading,
    });
  }, [recentTransfers, transactions, displayTransfers, displayTransferError, shouldShowTransactionLoading]);

  // Format timestamp for display
  const formatLastUpdated = (timestamp: string | Date) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  // Get the most recent timestamp from either TanStack Query or store
  const getLastUpdatedTimestamp = () => {
    if (balanceQuery.data?.lastUpdated) {
      return balanceQuery.data.lastUpdated;
    }
    if (balanceData?.lastUpdated) {
      return balanceData.lastUpdated;
    }
    return null;
  };

  return (
    <>
      <ThemedView style={{ flex: 1, backgroundColor: cardColor }}>
        <SafeAreaView style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={tintColor}
              />
            }
          >
            {/* Header */}
            <View style={styles.headerContainer}>
              <View style={{ flex: 1 }}>
                {showTotalBalance ? (
                  <ThemedText
                    style={styles.headerTitle}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {displayWalletId}
                  </ThemedText>
                ) : (
                  <View style={styles.walletIdContainer}>
                    <ThemedText style={[styles.walletIdLabel, { color: subtextColor }]}>
                      Peyo Wallet ID
                    </ThemedText>
                    <TouchableOpacity onPress={handleCopy} activeOpacity={0.7} style={styles.walletIdRow}>
                      <ThemedText
                        style={styles.walletIdText}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {selectedWallet?.peyo_wallet_id || "Cargando..."}
                      </ThemedText>
                      <View style={styles.copyIconContainer}>
                        <Ionicons
                          name={copyFeedback ? "checkmark" : "copy-outline"}
                          size={16}
                          color={copyFeedback ? successColor : tintColor}
                        />
                      </View>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <View style={styles.headerActions}>
                {/* Wallet Selector Button - Only show in individual mode with multiple wallets */}
                {!showTotalBalance && wallets && wallets.length > 1 && (
                  <TouchableOpacity
                    style={[
                      styles.walletSelectorButton,
                      {
                        backgroundColor: cardColor,
                        borderColor: tintColor + "30",
                      },
                    ]}
                    onPress={() => setShowWalletSelector(true)}
                    activeOpacity={0.7}
                  >
                    <ThemedText
                      style={[styles.walletSelectorText, { color: tintColor }]}
                    >
                      Cambiar
                    </ThemedText>
                    <Ionicons name="chevron-down" size={14} color={tintColor} />
                  </TouchableOpacity>
                )}

                {/* Info button - only show in individual mode */}
                {!showTotalBalance && (
                  <TouchableOpacity
                    style={[styles.headerIconButton, { borderColor }]}
                    onPress={() => setShowWalletIdInfoModal(true)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="help-circle-outline"
                      size={20}
                      color={tintColor}
                    />
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.headerIconButton, { borderColor }]}
                  onPress={handleShowQR}
                >
                  <Ionicons
                    name="qr-code-outline"
                    size={20}
                    color={tintColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Balance */}
            <TouchableOpacity
              style={styles.balanceContainer}
              onPress={handleBalancePress}
              disabled={showTotalBalance}
              activeOpacity={showTotalBalance ? 1 : 0.7}
            >
              {isBalanceLoading ? (
                <BalanceSkeleton />
              ) : balanceError ? (
                <TouchableOpacity
                  onPress={handleBalanceErrorRetry}
                  style={styles.balanceErrorContainer}
                >
                  <ThemedText
                    style={[styles.balanceErrorText, { color: errorColor }]}
                  >
                    Error cargando balance
                  </ThemedText>
                  <ThemedText
                    style={[styles.balanceRetryText, { color: subtextColor }]}
                  >
                    Toca para reintentar
                  </ThemedText>
                </TouchableOpacity>
              ) : (
                <>
                  <View style={styles.balanceContent}>
                    <ThemedText
                      style={[styles.balanceText, { color: balanceTextColor }]}
                    >
                      {displayBalance}
                    </ThemedText>
                    {!showTotalBalance && (
                      <View style={styles.balanceIndicatorContainer}>
                        <View style={[styles.balanceIndicator, { backgroundColor: tintColor + "20", borderColor: tintColor + "40" }]}>
                          <ThemedText style={[styles.balanceIndicatorText, { color: tintColor }]}>
                            Ver detalles
                          </ThemedText>
                          <Ionicons
                            name="arrow-forward"
                            size={16}
                            color={tintColor}
                          />
                        </View>
                      </View>
                    )}
                  </View>
                  {(getLastUpdatedTimestamp() ||
                    individualBalance?.lastUpdated) && (
                    <ThemedText
                      style={[styles.lastUpdatedText, { color: subtextColor }]}
                    >
                      Actualizado:{" "}
                      {formatLastUpdated(
                        showTotalBalance
                          ? getLastUpdatedTimestamp()!
                          : individualBalance?.lastUpdated!
                      )}
                    </ThemedText>
                  )}
                </>
              )}
            </TouchableOpacity>

            {/* Balance Toggle */}
            <BalanceToggle
              showTotalBalance={showTotalBalance}
              onToggle={handleBalanceToggle}
              walletCount={wallets?.length || 0}
            />

            {/* Action Buttons Row */}
            {isInitialLoading ? (
              <ActionButtonsSkeleton />
            ) : (
              <View style={styles.actionContainer}>
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      { backgroundColor: cardColor, borderColor },
                    ]}
                    onPress={handleDeposit}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="arrow-down-circle-outline"
                      size={28}
                      color={tintColor}
                      style={styles.actionIcon}
                    />
                    <ThemedText style={styles.actionLabel}>Depósito</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      { backgroundColor: cardColor, borderColor },
                    ]}
                    onPress={handleWithdraw}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="arrow-up-circle-outline"
                      size={28}
                      color={tintColor}
                      style={styles.actionIcon}
                    />
                    <ThemedText style={styles.actionLabel}>Retiro</ThemedText>
                  </TouchableOpacity>
                </View>
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      { backgroundColor: cardColor, borderColor },
                    ]}
                    onPress={() => router.push("/(private)/cards" as any)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="card-outline"
                      size={28}
                      color={tintColor}
                      style={styles.actionIcon}
                    />
                    <ThemedText style={styles.actionLabel}>
                      Tarjeta de débito
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Virtual Accounts */}
            {isVirtualAccountsLoading ? (
              <VirtualAccountsSkeleton />
            ) : (
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeaderRow}>
                  <ThemedText style={styles.sectionTitle}>
                    Cuentas virtuales
                  </ThemedText>
                  <TouchableOpacity
                    onPress={() => router.push("/virtual-accounts" as any)}
                  >
                    <ThemedText
                      style={[styles.seeAllText, { color: tintColor }]}
                    >
                      Ver detalles
                    </ThemedText>
                  </TouchableOpacity>
                </View>

                <View style={styles.currencyAccountsHorizontalGrid}>
                  {getEnabledCurrencies().map((config, index) => {
                    const accounts = getVirtualAccountsByCurrency(config.code);
                    const hasActiveAccount = accounts.some(
                      (account) =>
                        account.isActive && account.status === "active"
                    );

                    // console.log(`🏠 HOME: Currency ${config.code}:`, {
                    //   accountsCount: accounts.length,
                    //   hasActiveAccount,
                    //   accounts: accounts.map((a) => ({
                    //     bridgeId: a.bridgeVirtualAccountId,
                    //     status: a.status,
                    //     isActive: a.isActive,
                    //   }))
                    // });

                    return (
                      <TouchableOpacity
                        key={config.code}
                        style={[
                          styles.smallAccountCard,
                          {
                            backgroundColor: getCurrencyCardColor(
                              config.code,
                              hasActiveAccount
                            ),
                            borderWidth: hasActiveAccount ? 2 : 1,
                            borderColor: hasActiveAccount
                              ? "#FFFFFF"
                              : "rgba(255, 255, 255, 0.2)",
                            shadowColor: hasActiveAccount
                              ? getCurrencyCardColor(config.code, false)
                              : "#000",
                            shadowOffset: {
                              width: 0,
                              height: hasActiveAccount ? 6 : 3,
                            },
                            shadowOpacity: hasActiveAccount ? 0.35 : 0.15,
                            shadowRadius: hasActiveAccount ? 12 : 6,
                            elevation: hasActiveAccount ? 10 : 4,
                            transform: hasActiveAccount
                              ? [{ scale: 1.02 }]
                              : [{ scale: 1 }],
                            // Staggered animation delay effect
                            opacity: 1,
                          },
                        ]}
                        onPress={() => handleVirtualAccountPress(config.code)}
                        activeOpacity={0.7}
                      >
                        {/* Background gradient overlay for premium feel */}
                        <View
                          style={[
                            styles.cardGradientOverlay,
                            {
                              backgroundColor: hasActiveAccount
                                ? "rgba(255, 255, 255, 0.1)"
                                : "rgba(255, 255, 255, 0.05)",
                            },
                          ]}
                        />

                        <Text
                          style={[
                            styles.smallAccountFlag,
                            {
                              textShadowColor: "rgba(0, 0, 0, 0.3)",
                              textShadowOffset: { width: 0, height: 1 },
                              textShadowRadius: 2,
                            },
                          ]}
                        >
                          {config.flag}
                        </Text>
                        <ThemedText
                          style={[
                            styles.smallAccountName,
                            {
                              textShadowColor: "rgba(0, 0, 0, 0.4)",
                              textShadowOffset: { width: 0, height: 1 },
                              textShadowRadius: 3,
                              fontWeight: hasActiveAccount ? "700" : "600",
                            },
                          ]}
                        >
                          {config.code.toUpperCase()}
                        </ThemedText>

                        {hasActiveAccount && (
                          <View style={styles.activeIndicator}>
                            <Ionicons
                              name="checkmark-circle"
                              size={18}
                              color="#FFFFFF"
                            />
                          </View>
                        )}

                        {/* Status indicator dot for inactive accounts */}
                        {!hasActiveAccount && (
                          <View style={styles.inactiveIndicator}>
                            <Ionicons
                              name="add-circle"
                              size={16}
                              color="rgba(255, 255, 255, 0.8)"
                            />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Recent Transfers */}
            {shouldShowTransactionLoading ? (
              <RecentTransfersSkeleton itemCount={3} />
            ) : (
              <View style={[styles.sectionContainer, { marginTop: 20 }]}>
                <View style={styles.sectionHeaderRow}>
                  <ThemedText style={styles.sectionTitle}>
                    Transferencias recientes
                  </ThemedText>
                  <View style={styles.sectionHeaderActions}>
                    <TouchableOpacity
                      onPress={() =>
                        router.push("/(private)/transactions" as any)
                      }
                    >
                      <ThemedText
                        style={[styles.seeAllText, { color: tintColor }]}
                      >
                        Ver todas
                      </ThemedText>
                    </TouchableOpacity>
                  </View>
                </View>

                {displayTransferError ? (
                  <TouchableOpacity
                    onPress={
                      unifiedError
                        ? handleUnifiedTransferErrorRetry
                        : handleTransactionErrorRetry
                    }
                    style={styles.transactionErrorContainer}
                  >
                    <ThemedText
                      style={[
                        styles.transactionErrorText,
                        { color: errorColor },
                      ]}
                    >
                      Error cargando transferencias
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.transactionRetryText,
                        { color: subtextColor },
                      ]}
                    >
                      Toca para reintentar
                    </ThemedText>
                  </TouchableOpacity>
                ) : (displayTransfers && displayTransfers.length > 0) ? (
                  <View style={styles.transfersList}>
                    {displayTransfers.map((transfer, idx) => (
                      <EnhancedTransferItem
                        key={`${transfer.id}-${idx}`}
                        transfer={transfer}
                        onPress={handleTransferPress}
                        showBorder={true}
                      />
                    ))}
                  </View>
                ) : (
                  <View style={styles.emptyTransfersContainer}>
                    <Ionicons
                      name="receipt-outline"
                      size={48}
                      color={subtextColor}
                      style={{ opacity: 0.6 }}
                    />
                    <ThemedText style={[styles.emptyTransfersText, { color: subtextColor }]}>
                      No hay transferencias recientes
                    </ThemedText>
                    <ThemedText style={[styles.emptyTransfersSubtext, { color: subtextColor }]}>
                      Realiza tu primera transferencia para ver el historial aquí
                    </ThemedText>
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Background Sync Status Indicator */}
          <SyncStatusIndicator syncData={syncStatus} />

          <CurrencySelector
            visible={showCurrencySelector}
            onClose={() => setShowCurrencySelector(false)}
            onSelectCurrency={handleCurrencySelected}
            title="Crear cuenta virtual"
            subtitle="Selecciona la moneda para tu nueva cuenta"
          />

          <WalletSelectorModal
            visible={showWalletSelector}
            onClose={() => setShowWalletSelector(false)}
            wallets={wallets || []}
            selectedWalletId={selectedWallet?.id}
            onWalletSelect={handleWalletSelect}
            title="Seleccionar Billetera"
            subtitle="Elige la billetera que deseas mostrar"
          />

          <TransactionDetailsModal
            visible={showTransactionModal}
            onClose={() => setShowTransactionModal(false)}
            transfer={selectedTransfer}
          />

          <VirtualAccountDetailsModal
            visible={showVirtualAccountDetailsModal}
            onClose={() => setShowVirtualAccountDetailsModal(false)}
            account={selectedVirtualAccount}
            onViewActivities={handleViewVirtualAccountActivities}
          />

          <VirtualAccountVerificationModal
            visible={showVirtualAccountVerificationModal}
            onClose={() => {
              setShowVirtualAccountVerificationModal(false);
              setSelectedCurrencyForCreation(null);
            }}
            onConfirm={handleVirtualAccountVerificationConfirm}
            selectedCurrency={selectedCurrencyForCreation}
            customerId={bridgeCustomerId || ""}
          />

          {/* Peyo Wallet ID Info Modal */}
          <Modal
            visible={showWalletIdInfoModal}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowWalletIdInfoModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={[styles.modalContainer, { backgroundColor: cardColor }]}>
                <ThemedText style={[styles.modalTitle, { color: textColor }]}>
                  ¿Qué es tu Peyo Wallet ID?
                </ThemedText>
                
                <ThemedText style={[styles.modalDescription, { color: subtextColor }]}>
                  Tu Peyo Wallet ID es un identificador único y autogenerado para cada una de tus billeteras. 
                  Cada billetera tiene su propio ID exclusivo que te permite recibir transferencias 
                  de otros usuarios de Peyo de forma instantánea y sin comisiones.
                  {'\n\n'}
                  Si tienes múltiples billeteras, cada una tendrá un Peyo Wallet ID diferente. 
                  Comparte el ID de la billetera específica donde quieres recibir el dinero.
                </ThemedText>

                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: tintColor }]}
                  onPress={() => setShowWalletIdInfoModal(false)}
                  activeOpacity={0.8}
                >
                  <ThemedText style={[styles.modalButtonText, { color: 'white' }]}>
                    Entendido
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </SafeAreaView>
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
    paddingHorizontal: 0,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 2,
    width: "90%",
  },
  headerSubtitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  walletSelectorButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.02,
    shadowRadius: 2,
    elevation: 1,
  },
  walletSelectorText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  copyButton: {
    minWidth: 70,
    height: 36,
    paddingHorizontal: 10,
    paddingVertical: 0,
  },
  balanceContainer: {
    alignItems: "center",
    marginTop: 4,
    marginBottom: 5,
  },
  balanceContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  balanceIndicatorContainer: {
    marginTop: 8,
  },
  balanceIndicator: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  balanceIndicatorText: {
    fontSize: 12,
    fontWeight: "600",
  },
  balanceText: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#0B1E3D",
  },
  balanceLoadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  balanceLoadingText: {
    fontSize: 16,
    fontWeight: "500",
  },
  balanceErrorContainer: {
    alignItems: "center",
  },
  balanceErrorText: {
    fontSize: 16,
    fontWeight: "600",
  },
  balanceRetryText: {
    fontSize: 12,
    marginTop: 4,
  },
  lastUpdatedText: {
    fontSize: 12,
    marginTop: 4,
  },
  actionContainer: {
    marginHorizontal: 20,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 0,
    borderWidth: 1.5,
    justifyContent: "center",
    minWidth: 0,
    marginHorizontal: 0,
  },
  actionIcon: {
    marginRight: 10,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  sectionContainer: {
    marginTop: 10,
    marginBottom: 0,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: "600",
  },
  accountsRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    marginBottom: 8,
    gap: 0,
  },
  currencyAccountsGrid: {
    gap: 8,
  },
  currencyAccountsHorizontalGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  smallAccountCard: {
    width: 100,
    height: 80,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    position: "relative",
    overflow: "hidden",
  },
  cardGradientOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
  },
  smallAccountFlag: {
    fontSize: 24,
    marginBottom: 4,
  },
  smallAccountName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
  },
  activeIndicator: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    borderRadius: 12,
    padding: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  inactiveIndicator: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 10,
    padding: 1,
  },
  currencyAccountCard: {
    // Individual card styling handled by MultiCurrencyAccountCard component
  },
  createAccountPrompt: {
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: "dashed",
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 120,
  },
  createAccountText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 8,
    textAlign: "center",
  },
  createAccountSubtext: {
    fontSize: 14,
    marginTop: 4,
    textAlign: "center",
  },
  accountCard: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    paddingVertical: 20,
    paddingHorizontal: 0,
    minWidth: 90,
    maxWidth: 120,
    opacity: 1,
  },
  accountFlag: {
    fontSize: 32,
    marginBottom: 4,
  },
  accountName: {
    fontSize: 17,
    fontWeight: "600",
    color: "#fff",
    letterSpacing: 0.2,
  },
  transfersList: {
    marginTop: 0,
  },
  transferItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 0,
  },
  transferLeftSection: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  transferFlagContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  transferFlag: {
    fontSize: 20,
  },
  transferDetails: {
    marginLeft: 12,
    flex: 1,
  },
  transferName: {
    fontSize: 16,
    fontWeight: "500",
  },
  transferMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 6,
  },
  transferTimeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginRight: 8,
  },
  transferTime: {
    fontSize: 11,
    fontWeight: "500",
  },
  crossChainBadge: {
    backgroundColor: "#E0F2F7",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  crossChainText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#4A90E2",
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  transferRightSection: {
    alignItems: "flex-end",
  },
  transferAmount: {
    fontSize: 16,
    fontWeight: "700",
  },
  transferDate: {
    fontSize: 11,
    marginTop: 4,
    fontWeight: "500",
  },
  transactionErrorContainer: {
    alignItems: "center",
    paddingVertical: 20,
  },
  transactionErrorText: {
    fontSize: 16,
    fontWeight: "600",
  },
  transactionRetryText: {
    fontSize: 12,
    marginTop: 4,
  },
  currencyPairTransfer: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  currencyPairTransferText: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  // Wallet ID styles
  walletIdContainer: {
    flexDirection: "column",
    alignItems: "flex-start",
  },
  walletIdLabel: {
    fontSize: 10,
    fontWeight: "500",
    marginBottom: 2,
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  walletIdRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  walletIdText: {
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  copyIconContainer: {
    padding: 2,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    borderRadius: 16,
    padding: 24,
    maxWidth: 340,
    width: "100%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
    textAlign: "center",
  },
  modalDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: "center",
  },
  modalButton: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  // Empty transfers state styles
  emptyTransfersContainer: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTransfersText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 16,
    textAlign: "center",
  },
  emptyTransfersSubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
    opacity: 0.8,
  },
});
