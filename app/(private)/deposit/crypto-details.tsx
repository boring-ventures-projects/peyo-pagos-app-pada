import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import Shimmer from "@/app/components/shared/Shimmer";
import { useDepositNavigation } from "@/app/hooks/useDepositNavigation";
import { useQRCode } from "@/app/hooks/useQRCode";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { bridgeService } from "@/app/services/bridgeService";
import { liquidationAddressService } from "@/app/services/liquidationAddressService";
import { useAuthStore } from "@/app/store/authStore";
import { useBridgeStore } from "@/app/store/bridgeStore";
import { useLiquidationAddressStore } from "@/app/store/liquidationAddressStore";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Clipboard,
  Dimensions,
  Image,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { captureRef } from 'react-native-view-shot';

const { width: screenWidth } = Dimensions.get("window");

// Network logo mapping
const networkLogos: Record<string, any> = {
  stellar: require("@/assets/blockchain-logos/stellar-logo.png"),
  polygon: require("@/assets/blockchain-logos/polygon-logo.png"),
  ethereum: require("@/assets/blockchain-logos/ethereum-logo.png"),
  arbitrum: require("@/assets/blockchain-logos/arbitrum-logo.png"),
  base: require("@/assets/blockchain-logos/base-logo.png"),
};

// Helper function to check if a chain requires memo
const requiresMemo = (chain: string): boolean => {
  const memoChains = ['stellar', 'xrp', 'eos', 'cosmos'];
  return memoChains.includes(chain.toLowerCase());
};

// Helper function to get network logo
const getNetworkLogo = (chain: string) => {
  return networkLogos[chain.toLowerCase()] || null;
};

// Skeleton components for loading states
const QRSkeleton: React.FC<{ cardColor: string; skeletonColor: string }> = ({ cardColor, skeletonColor }) => (
  <Shimmer>
    <View style={[styles.enhancedQrCard, { backgroundColor: cardColor }]}>
      {/* Header skeleton */}
      <View style={styles.qrCardHeader}>
        <View style={styles.qrBrandingSection}>
          <View style={[styles.skeletonBox, { width: 48, height: 48, borderRadius: 12, backgroundColor: skeletonColor }]} />
          <View style={[styles.skeletonBox, { width: 140, height: 16, backgroundColor: skeletonColor, marginTop: 8 }]} />
          <View style={[styles.skeletonBox, { width: 100, height: 14, backgroundColor: skeletonColor, marginTop: 4 }]} />
        </View>
      </View>
      
      {/* QR code skeleton */}
      <View style={styles.qrContainer}>
        <View style={[styles.skeletonBox, { width: 200, height: 200, borderRadius: 12, backgroundColor: skeletonColor }]} />
      </View>
      
      {/* Info section skeleton */}
      <View style={styles.qrInfoSection}>
        <View style={styles.qrInfoRow}>
          <View style={[styles.skeletonBox, { width: 30, height: 14, backgroundColor: skeletonColor }]} />
          <View style={[styles.skeletonBox, { width: 80, height: 14, backgroundColor: skeletonColor }]} />
        </View>
        <View style={styles.qrAddressSection}>
          <View style={[styles.skeletonBox, { width: 60, height: 14, backgroundColor: skeletonColor, marginBottom: 8 }]} />
          <View style={[styles.addressTouchable, { backgroundColor: 'rgba(74, 144, 226, 0.1)' }]}>
            <View style={styles.addressContainer}>
              <View style={styles.skeletonAddressLines}>
                <View style={[styles.skeletonBox, { width: '100%', height: 12, backgroundColor: skeletonColor, marginBottom: 4 }]} />
                <View style={[styles.skeletonBox, { width: '80%', height: 12, backgroundColor: skeletonColor, marginBottom: 4 }]} />
                <View style={[styles.skeletonBox, { width: '60%', height: 12, backgroundColor: skeletonColor }]} />
              </View>
              <View style={[styles.skeletonBox, { width: 18, height: 18, borderRadius: 9, backgroundColor: skeletonColor }]} />
            </View>
          </View>
        </View>
      </View>
    </View>
  </Shimmer>
);

const HeaderSkeleton: React.FC<{ skeletonColor: string }> = ({ skeletonColor }) => (
  <Shimmer>
    <View style={styles.headerContainer}>
      <View style={[styles.skeletonBox, { width: 40, height: 40, borderRadius: 20, backgroundColor: skeletonColor }]} />
      <View style={styles.headerContent}>
        <View style={[styles.skeletonBox, { width: 180, height: 24, backgroundColor: skeletonColor, marginBottom: 8 }]} />
        <View style={[styles.skeletonBox, { width: 120, height: 16, backgroundColor: skeletonColor }]} />
      </View>
    </View>
  </Shimmer>
);

const ButtonsSkeleton: React.FC<{ skeletonColor: string }> = ({ skeletonColor }) => (
  <Shimmer>
    <View style={styles.bottomActions}>
      <View style={[styles.skeletonBox, { height: 48, borderRadius: 15, backgroundColor: skeletonColor, marginBottom: 12 }]} />
      <View style={[styles.skeletonBox, { height: 48, borderRadius: 15, backgroundColor: skeletonColor, marginBottom: 12 }]} />
      <View style={[styles.skeletonBox, { height: 48, borderRadius: 15, backgroundColor: skeletonColor }]} />
    </View>
  </Shimmer>
);

export default function CryptoDetailsScreen() {
  const { navigateToNetworkSelection } = useDepositNavigation();
  const params = useLocalSearchParams();
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  const errorColor = useThemeColor({}, "error");
  const skeletonColor = useThemeColor({}, "border");

  // Auth and Bridge data
  const { user, profile } = useAuthStore();
  const {
    bridgeCustomerId,
    wallets,
    loadCustomerWallets,
    isLoading: bridgeLoading,
  } = useBridgeStore();

  // Liquidation address store
  const {
    currentAddress,
    currentLiquidationData,
    isLoading,
    error,
    getOrCreateDepositAddress,
    refreshAddress,
    clearError,
    clearCurrentData,
    debugClearAllCache,
    debugGetCacheInfo,
  } = useLiquidationAddressStore();

  // Get route params
  const cryptoType = useMemo(
    () => (params.cryptoType as string) || "usdc",
    [params.cryptoType]
  );
  const cryptoName = useMemo(
    () => (params.cryptoName as string) || "USDC",
    [params.cryptoName]
  );
  const networkType = useMemo(
    () => (params.networkType as string) || "solana",
    [params.networkType]
  );
  const networkName = useMemo(
    () => (params.networkName as string) || "Solana (SPL)",
    [params.networkName]
  );
  const chain = useMemo(
    () => (params.chain as string) || "solana",
    [params.chain]
  );

  // Local state
  const [retryAttempts, setRetryAttempts] = useState(0);
  const [maxRetries] = useState(3);
  const [initializationStatus, setInitializationStatus] = useState<
    "checking" | "loading_wallets" | "loading_address" | "ready" | "error"
  >("checking");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [liquidationAddressLoaded, setLiquidationAddressLoaded] =
    useState(false);

  // QR Code state and hook
  const {
    generateQR,
    isGenerating: isGeneratingQR,
    error: qrError,
    clearError: clearQRError,
  } = useQRCode();
  const [addressQrSVG, setAddressQrSVG] = useState<string | null>(null);
  const [memoQrSVG, setMemoQrSVG] = useState<string | null>(null);
  
  // Animation and modal state
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const [showShareModal, setShowShareModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const qrCardRef = useRef<View>(null);
  const shareCardRef = useRef<View>(null);

  // Check if current chain requires memo
  const chainRequiresMemo = useMemo(() => requiresMemo(chain), [chain]);
  const hasBlockchainMemo = useMemo(() => {
    return currentLiquidationData?.blockchainMemo && currentLiquidationData.blockchainMemo.trim().length > 0;
  }, [currentLiquidationData?.blockchainMemo]);

  // Memoized values to prevent unnecessary re-renders
  const hasUserData = useMemo(
    () => Boolean(user?.id && profile),
    [user?.id, profile]
  );
  const hasBridgeData = useMemo(
    () => Boolean(bridgeCustomerId),
    [bridgeCustomerId]
  );
  const hasWallets = useMemo(
    () => Boolean(wallets && wallets.length > 0),
    [wallets]
  );

  // Helper function to get the correct profile.id from profiles table
  const getProfileId = useCallback(async (): Promise<string | null> => {
    if (!user?.id) {
      console.error("❌ No user.id available");
      return null;
    }

    try {
      console.log("🔍 Getting profile.id from profiles table...");
      const { supabaseAdmin } = await import("@/app/services/supabaseAdmin");
      const { data: profileData, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("userId", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("❌ Failed to get profile.id:", profileError);
        console.error(
          "❌ This means the profile record is missing in the profiles table"
        );
        return null;
      }

      const profileId = profileData.id;
      console.log(`✅ Found profile.id: ${profileId} for user.id: ${user.id}`);
      return profileId;
    } catch (error) {
      console.error("💥 Error getting profile data:", error);
      return null;
    }
  }, [user?.id]);

  // Initialize data on mount
  const initializeData = useCallback(async () => {
    try {
      console.log("🚀 Initializing crypto-details data");
      console.log("📊 Debug data:", {
        hasUser: !!user?.id,
        userId: user?.id,
        hasProfile: !!profile,
        hasBridgeCustomerId: !!bridgeCustomerId,
        bridgeCustomerId,
        hasWallets: !!wallets?.length,
        walletsCount: wallets?.length || 0,
      });

      if (!hasUserData) {
        console.log("⏳ Waiting for user authentication...");
        setInitializationStatus("checking");
        return;
      }

      if (!hasBridgeData) {
        console.log("⏳ Waiting for Bridge customer ID...");
        setInitializationStatus("checking");
        return;
      }

      // Check if we need to load wallets
      if (!hasWallets) {
        console.log("📱 Loading Bridge wallets...");
        setInitializationStatus("loading_wallets");

        try {
          const result = await loadCustomerWallets();
          if (!result.success) {
            console.error("❌ Failed to load wallets:", result.error);
            setInitializationStatus("error");
            return;
          }
          console.log("✅ Wallets loaded successfully");
        } catch (error) {
          console.error("💥 Exception loading wallets:", error);
          setInitializationStatus("error");
          return;
        }
      }

      setInitializationStatus("ready");
    } catch (error) {
      console.error("💥 Exception in initializeData:", error);
      setInitializationStatus("error");
    }
  }, [
    hasUserData,
    hasBridgeData,
    hasWallets,
    loadCustomerWallets,
    user?.id,
    profile,
    bridgeCustomerId,
    wallets,
  ]);

  const loadLiquidationAddress = useCallback(async () => {
    // Prevent multiple simultaneous calls
    if (liquidationAddressLoaded || isLoading) {
      console.log(
        "💰 Liquidation address already loaded or loading, skipping..."
      );
      return;
    }

    try {
      console.log("🔄 Starting liquidation address loading process");
      console.log("📊 Debug parameters for liquidation address:", {
        userId: user?.id,
        bridgeCustomerId,
        chain,
        cryptoType,
        walletsAvailable: wallets?.length || 0,
      });

      // Check if the combination is supported by Bridge.xyz
      const isSupported = bridgeService.isLiquidationPairSupported(
        chain,
        cryptoType,
        'solana', // Always liquidate to Solana
        'usdc'    // Always liquidate to USDC
      );

      if (!isSupported) {
        const supportedPairs = bridgeService.getSupportedLiquidationPairs(chain);
        const errorMessage = `La combinación ${cryptoName} (${networkName}) no está soportada por Bridge.xyz para liquidación a Solana USDC. ` +
          `Para ${networkName}, las opciones soportadas son: ${supportedPairs.map(p => p.currency.toUpperCase()).join(', ')}`;
        
        console.error("❌ Unsupported liquidation pair:", errorMessage);
        setInitializationStatus("error");
        setLiquidationAddressLoaded(false);
        // Set error in store
        useLiquidationAddressStore.getState().clearError();
        useLiquidationAddressStore.setState({ error: errorMessage });
        return;
      }

      setLiquidationAddressLoaded(true); // Set flag immediately to prevent re-runs

      if (!user?.id || !bridgeCustomerId || !wallets?.length) {
        console.log(
          "⏳ Missing required data:",
          "user:",
          !!user?.id,
          "customerId:",
          !!bridgeCustomerId,
          "wallets:",
          wallets?.length || 0
        );
        setInitializationStatus("error");
        setLiquidationAddressLoaded(false);
        return;
      }

      // Get the actual profile.id from profiles table (not user.id)
      const profileId = await getProfileId();
      if (!profileId) {
        setInitializationStatus("error");
        setLiquidationAddressLoaded(false);
        return;
      }

      // Find the primary wallet for the selected chain
      const primaryWallet =
        wallets.find(
          (wallet) =>
            wallet.network === chain ||
            (chain === "solana" && wallet.network === "solana") ||
            (chain === "ethereum" && wallet.network === "mainnet") ||
            (chain === "polygon" && wallet.network === "polygon")
        ) || wallets[0];

      if (!primaryWallet) {
        console.error("❌ No suitable wallet found for chain:", chain);
        console.log(
          "Available wallets:",
          wallets.map((w) => `${w.id}:${w.network}`)
        );
        setInitializationStatus("error");
        setLiquidationAddressLoaded(false);
        return;
      }

      console.log(
        `🔄 Loading liquidation address for ${chain}/${cryptoType} with wallet:`,
        primaryWallet.address
      );

      // Get the Supabase wallet.id for this Bridge wallet
      console.log(
        `🔍 Finding Supabase wallet.id for Bridge wallet: ${primaryWallet.id}`
      );
      let supabaseWalletId: string | undefined = undefined;

      try {
        const { supabaseAdmin } = await import("@/app/services/supabaseAdmin");
        const { data: walletData, error: walletError } = await supabaseAdmin
          .from("wallets")
          .select("id")
          .eq("bridge_wallet_id", primaryWallet.id)
          .single();

        if (walletError || !walletData) {
          console.warn(
            "⚠️ Could not find Supabase wallet for Bridge wallet:",
            primaryWallet.id
          );
          console.warn("⚠️ Continuing without wallet_id reference");
        } else {
          supabaseWalletId = walletData.id;
          console.log(
            `✅ Found Supabase wallet.id: ${supabaseWalletId} for Bridge: ${primaryWallet.id}`
          );
        }
      } catch (error) {
        console.warn("⚠️ Error looking up Supabase wallet:", error);
      }

      // Call with correct profile.id from profiles table
      await getOrCreateDepositAddress(
        profileId, // Using correct profile.id from profiles table
        bridgeCustomerId,
        primaryWallet.address,
        chain,
        cryptoType,
        supabaseWalletId // Pass Supabase wallet.id directly
      );

      // Reset retry attempts on success
      setRetryAttempts(0);
      console.log("✅ Liquidation address loading completed successfully");
    } catch (error) {
      console.error("💥 Error loading liquidation address:", error);
      setInitializationStatus("error");
      setLiquidationAddressLoaded(false);
    }
  }, [
    user?.id,
    bridgeCustomerId,
    wallets,
    chain,
    cryptoType,
    getOrCreateDepositAddress,
    liquidationAddressLoaded,
    isLoading,
    getProfileId,
  ]);

  // Effect for initialization - only runs when core dependencies change
  useEffect(() => {
    console.log("🔄 useEffect: initialization check");
    initializeData();
  }, [hasUserData, hasBridgeData]);

  // Effect for loading liquidation address - only when ready and not loaded
  useEffect(() => {
    console.log("🔄 useEffect: liquidation address check", {
      initializationStatus,
      hasWallets,
      liquidationAddressLoaded,
      currentAddress,
      isLoading,
    });

    if (
      initializationStatus === "ready" &&
      hasWallets &&
      !liquidationAddressLoaded &&
      !currentAddress &&
      !isLoading
    ) {
      console.log("🎯 Triggering liquidation address load");
      loadLiquidationAddress();
    }
  }, [
    initializationStatus,
    hasWallets,
    liquidationAddressLoaded,
    currentAddress,
    isLoading,
  ]);

  // Reset liquidation address loaded flag when key parameters change
  useEffect(() => {
    console.log("🔄 useEffect: resetting liquidation flag for new parameters");
    setLiquidationAddressLoaded(false);
    // Clear current address and liquidation data when parameters change
    clearCurrentData();
    setAddressQrSVG(null);
    setMemoQrSVG(null);
  }, [chain, cryptoType, clearCurrentData]);

  // Animation effects for QR display
  useEffect(() => {
    if (addressQrSVG) {
      // Initial entrance animation when QR is generated
      Animated.sequence([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Reset animations when QR is cleared
      scaleAnim.setValue(0);
      opacityAnim.setValue(0);
    }
  }, [addressQrSVG, scaleAnim, opacityAnim]);

  // Generate QR codes when liquidation data is ready
  useEffect(() => {
    const generateQRCodes = async () => {
      if (!currentLiquidationData || !currentAddress) {
        setAddressQrSVG(null);
        setMemoQrSVG(null);
        return;
      }

      try {
        clearQRError();
        console.log("🔄 Generating QR codes for liquidation address...");

        const qrOptions = {
          width: 200,
          margin: 2,
          errorCorrectionLevel: "M" as const,
          color: {
            dark: textColor,
            light: backgroundColor,
          },
        };

        // Always generate address QR code
        const addressDataURL = await generateQR(currentAddress, qrOptions);
        setAddressQrSVG(addressDataURL);

        // Generate memo QR code if memo exists
        if (hasBlockchainMemo && currentLiquidationData.blockchainMemo) {
          const memoDataURL = await generateQR(currentLiquidationData.blockchainMemo, qrOptions);
          setMemoQrSVG(memoDataURL);
        } else {
          setMemoQrSVG(null);
        }

        console.log("✅ QR codes generated successfully");
      } catch (error) {
        console.error("❌ Failed to generate QR codes:", error);
        setAddressQrSVG(null);
        setMemoQrSVG(null);
      }
    };

    generateQRCodes();
  }, [currentLiquidationData, currentAddress, hasBlockchainMemo, generateQR, clearQRError, textColor, backgroundColor]);

  const handleRetry = useCallback(async () => {
    if (retryAttempts >= maxRetries) {
      Alert.alert(
        "Error",
        "Se ha intentado varias veces sin éxito. Por favor, contacta soporte.",
        [{ text: "OK" }]
      );
      return;
    }

    setRetryAttempts((prev) => prev + 1);
    clearError();
    setLiquidationAddressLoaded(false);
    setInitializationStatus("checking");
    await initializeData();
  }, [retryAttempts, maxRetries, clearError, initializeData]);

  const handleRefreshAddress = useCallback(async () => {
    if (!user?.id || !bridgeCustomerId || !wallets?.length) {
      return;
    }

    try {
      // Get the actual profile.id from profiles table (not user.id)
      const profileId = await getProfileId();
      if (!profileId) {
        Alert.alert("Error", "No se pudo obtener la información del perfil");
        return;
      }

      const primaryWallet =
        wallets.find(
          (wallet) =>
            wallet.network === chain ||
            (chain === "solana" && wallet.network === "solana")
        ) || wallets[0];

      if (!primaryWallet) {
        return;
      }

      await refreshAddress(
        profileId,
        bridgeCustomerId,
        primaryWallet.address,
        chain,
        cryptoType,
        primaryWallet.id
      );
    } catch (error) {
      console.error("💥 Error in handleRefreshAddress:", error);
      Alert.alert("Error", "No se pudo actualizar la dirección");
    }
  }, [
    user?.id,
    bridgeCustomerId,
    wallets,
    chain,
    cryptoType,
    refreshAddress,
    getProfileId,
  ]);

  const handleCopyAddress = useCallback(() => {
    if (currentAddress) {
      Clipboard.setString(currentAddress);
      Alert.alert(
        "Dirección copiada",
        "La dirección de depósito ha sido copiada al portapapeles.",
        [{ text: "OK" }]
      );
    }
  }, [currentAddress]);

  const handleCopyMemo = useCallback(() => {
    if (currentLiquidationData?.blockchainMemo) {
      Clipboard.setString(currentLiquidationData.blockchainMemo);
      Alert.alert(
        "Memo copiado",
        "El memo ha sido copiado al portapapeles.",
        [{ text: "OK" }]
      );
    }
  }, [currentLiquidationData?.blockchainMemo]);

  const handleShareAddress = useCallback(async () => {
    try {
      if (currentAddress && currentLiquidationData) {
        let shareText = `Dirección de depósito ${cryptoName} (${networkName}):\n\n${currentAddress}`;
        
        if (hasBlockchainMemo && currentLiquidationData.blockchainMemo) {
          shareText += `\n\nMemo:\n${currentLiquidationData.blockchainMemo}`;
        }
        
        await Share.share({
          message: shareText,
          title: "Dirección de Depósito",
        });
      }
    } catch (error) {
      console.error("Error sharing address:", error);
      Alert.alert("Error", "No se pudo compartir la información");
    }
  }, [currentAddress, currentLiquidationData, cryptoName, networkName, hasBlockchainMemo]);

  const router = useRouter();

  const handleBackPress = useCallback(() => {
    router.push({
      pathname: '/(private)/deposit/network-selection',
      params: {
        cryptoType,
        cryptoName
      }
    });
  }, [router, cryptoType, cryptoName]);

  // Helper functions for enhanced QR functionality
  const getNetworkName = () => {
    if (chain === 'ethereum') return 'Ethereum';
    if (chain === 'polygon') return 'Polygon';
    if (chain === 'arbitrum') return 'Arbitrum';
    if (chain === 'bsc') return 'BSC';
    if (chain === 'avalanche') return 'Avalanche';
    if (chain === 'stellar') return 'Stellar';
    return networkName || 'Red desconocida';
  };

  const handleSaveQR = async () => {
    setSaving(true);
    try {
      if (!qrCardRef.current) {
        Alert.alert("Error", "No se pudo preparar la tarjeta QR.");
        return;
      }

      const uri = await captureRef(qrCardRef, {
        format: 'png',
        quality: 1.0,
        result: 'tmpfile',
      });

      // Use sharing dialog instead of directly saving to gallery
      // This doesn't require permissions on modern Android/iOS
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert("Error", "No se puede compartir en este dispositivo.");
        return;
      }

      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Guardar código QR',
        UTI: 'public.png',
      });

      // Note: User can now choose to save to gallery from the share dialog
    } catch (error) {
      console.error("Error saving QR:", error);
      Alert.alert("Error", "No se pudo guardar el código QR");
    } finally {
      setSaving(false);
    }
  };

  const handleShareQRImage = () => {
    setShowShareModal(true);
  };

  const handleShareFromModal = async () => {
    try {
      if (!shareCardRef.current) {
        Alert.alert("Error", "No se pudo preparar la tarjeta QR.");
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 500));

      const uri = await captureRef(shareCardRef, {
        format: 'png',
        quality: 1.0,
        result: 'tmpfile',
      });

      const networkName = getNetworkName();
      
      if (Platform.OS === "ios") {
        await Share.share({
          url: uri,
          message: `Depósito ${cryptoType.toUpperCase()} - Red ${networkName}`,
        });
      } else {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Compartir código QR de depósito",
        });
      }
      
      setShowShareModal(false);
    } catch (error) {
      console.error("Error sharing QR:", error);
      Alert.alert("Error", "No se pudo compartir el código QR");
    }
  };

  // Determine what to show based on initialization status
  const isInitializing =
    initializationStatus === "checking" ||
    initializationStatus === "loading_wallets" ||
    initializationStatus === "loading_address";
  const hasInitializationError =
    initializationStatus === "error" && !currentAddress;
  const isLoadingLiquidation =
    isLoading || initializationStatus === "loading_address";
  const showSuccessState =
    currentAddress &&
    currentLiquidationData &&
    initializationStatus === "ready" &&
    !isLoadingLiquidation &&
    !renderError;

  // Show loading state when any loading is happening or when we don't have data yet
  const shouldShowLoading = isInitializing || isLoadingLiquidation || (!currentAddress && !hasInitializationError);

  // Safe address formatting
  const formattedAddress = useMemo(() => {
    try {
      if (!currentAddress) return "";
      return liquidationAddressService.formatAddressForDisplay(currentAddress);
    } catch (error) {
      console.error("Error formatting address:", error);
      return currentAddress || "";
    }
  }, [currentAddress]);

  // Early return for render errors
  if (renderError) {
    return (
      <ThemedView style={{ flex: 1, backgroundColor }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={48} color={errorColor} />
            <ThemedText style={styles.errorTitle}>
              Error de Renderizado
            </ThemedText>
            <ThemedText style={[styles.errorMessage, { color: subtextColor }]}>
              {renderError}
            </ThemedText>
            <ThemedButton
              title="Volver"
              onPress={handleBackPress}
              style={styles.retryButton}
            />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          {shouldShowLoading ? (
            <HeaderSkeleton skeletonColor={skeletonColor} />
          ) : (
            <View style={styles.headerContainer}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={handleBackPress}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={24} color={textColor} />
              </TouchableOpacity>
              <View style={styles.headerContent}>
                <ThemedText style={styles.headerTitle}>
                  Depositar {cryptoName}
                </ThemedText>
                <ThemedText
                  style={[styles.headerSubtitle, { color: subtextColor }]}
                >
                  {networkName}
                </ThemedText>
              </View>
            </View>
          )}

          {/* Loading State with Skeletons */}
          {shouldShowLoading && (
            <>
              <QRSkeleton cardColor={cardColor} skeletonColor={skeletonColor} />
              <ButtonsSkeleton skeletonColor={skeletonColor} />
            </>
          )}

          {/* Error State */}
          {(hasInitializationError || (error && !isLoadingLiquidation)) && (
            <View
              style={[
                styles.errorContainer,
                { backgroundColor: cardColor, borderColor },
              ]}
            >
              <View style={styles.errorContent}>
                <Ionicons name="alert-circle" size={48} color={errorColor} />
                <ThemedText style={styles.errorTitle}>
                  {initializationStatus === "error"
                    ? "Error de inicialización"
                    : "Error al cargar dirección"}
                </ThemedText>
                <ThemedText
                  style={[styles.errorMessage, { color: subtextColor }]}
                >
                  {error || "No se pudieron cargar los datos necesarios"}
                </ThemedText>
                {error && error.includes("no está soportada") && (
                  <View style={styles.unsupportedInfo}>
                    <ThemedText
                      style={[styles.unsupportedTitle, { color: errorColor }]}
                    >
                      💡 Información importante:
                    </ThemedText>
                    <ThemedText
                      style={[styles.unsupportedText, { color: subtextColor }]}
                    >
                      Peyo tiene limitaciones en las combinaciones de criptomonedas y redes que soporta. 
                      Para depósitos en {networkName}, considera usar las opciones disponibles.
                    </ThemedText>
                    
                    <View style={styles.alternativesContainer}>
                      <ThemedText
                        style={[styles.alternativesTitle, { color: subtextColor }]}
                      >
                        Opciones disponibles para {networkName}:
                      </ThemedText>
                      {(() => {
                        const supportedPairs = bridgeService.getSupportedLiquidationPairs(chain);
                        return supportedPairs.map((pair, index) => (
                          <TouchableOpacity
                            key={index}
                            style={[
                              styles.alternativeOption,
                              { backgroundColor: "rgba(76, 175, 80, 0.1)", borderColor: "#4CAF50" }
                            ]}
                            onPress={() => {
                              navigateToNetworkSelection(pair.currency, pair.currency.toUpperCase());
                            }}
                          >
                            <ThemedText style={[styles.alternativeText, { color: "#4CAF50" }]}>
                              {pair.currency.toUpperCase()} en {networkName}
                            </ThemedText>
                            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
                          </TouchableOpacity>
                        ));
                      })()}
                    </View>
                  </View>
                )}
                {initializationStatus === "error" && !error?.includes("no está soportada") && (
                  <ThemedText
                    style={[styles.errorDetails, { color: subtextColor }]}
                  >
                    Verifica tu conexión a internet y que tu cuenta Bridge esté
                    activa.
                  </ThemedText>
                )}
              </View>
              <ThemedButton
                title={
                  retryAttempts < maxRetries
                    ? "Reintentar"
                    : "Contactar Soporte"
                }
                onPress={handleRetry}
                style={styles.retryButton}
              />
            </View>
          )}

          {/* Success State */}
          {showSuccessState && (
            <>
              {/* Enhanced QR Code Container */}
              <Animated.View 
                  ref={qrCardRef}
                  style={[
                    styles.enhancedQrCard, 
                    { 
                      backgroundColor: "white",
                      transform: addressQrSVG ? [{ scale: scaleAnim }] : [{ scale: 1 }],
                      opacity: addressQrSVG ? opacityAnim : 1,
                    }
                  ]}
                >
                  {/* Enhanced Header with Icon */}
                  <View style={styles.qrCardHeader}>
                    <View style={styles.qrBrandingSection}>
                      <Image 
                        source={require("@/assets/images/icon-light.png")}
                        style={styles.qrHeaderIconLarge}
                        resizeMode="contain"
                      />
                      <View style={styles.networkLogoContainer}>
                        {getNetworkLogo(chain) && (
                          <Image 
                            source={getNetworkLogo(chain)}
                            style={styles.networkLogo}
                            resizeMode="contain"
                          />
                        )}
                        <ThemedText style={[styles.qrBrandSubtitle, { color: "#666" }]}>
                          {getNetworkName()}
                        </ThemedText>
                      </View>
                    </View>
                  </View>

                  {/* QR Codes Container */}
                  <View style={styles.qrContainer}>
                    {isGeneratingQR ? (
                      <View style={styles.qrLoadingContainer}>
                        <View style={styles.qrLoadingSkeleton}>
                          <Shimmer>
                            <View style={[styles.skeletonBox, { width: 200, height: 200, borderRadius: 12, backgroundColor: skeletonColor }]} />
                          </Shimmer>
                        </View>
                        <ThemedText
                          style={[styles.qrLoadingText, { color: tintColor }]}
                        >
                          Generando código QR...
                        </ThemedText>
                      </View>
                    ) : addressQrSVG ? (
                      <View style={styles.qrCodesContainer}>
                        {/* Address QR Code with USDC Logo */}
                        <View style={styles.qrWrapper}>
                          <ThemedText style={[styles.qrLabel, { color: "#666" }]}>
                            Dirección
                          </ThemedText>
                          <View style={styles.qrWithLogo}>
                            <SvgXml xml={addressQrSVG} width={200} height={200} />
                            {/* USDC Logo in the center */}
                            <View style={styles.qrCenterLogo}>
                              <Image 
                                source={require("@/assets/blockchain-logos/usd-coin.png")}
                                style={styles.usdcLogo}
                                resizeMode="contain"
                              />
                            </View>
                          </View>
                          
                          {/* USDC Only Alert */}
                          <View style={styles.usdcAlert}>
                            <Ionicons name="warning" size={16} color="#FF4444" />
                            <Text style={styles.usdcAlertText}>
                              Solo envía USDC en esta red. Otros tokens se perderán.
                            </Text>
                          </View>
                        </View>
                        
                        {/* Memo QR Code (if exists) */}
                        {hasBlockchainMemo && memoQrSVG && (
                          <View style={[styles.qrWrapper, { marginTop: 16 }]}>
                            <ThemedText style={[styles.qrLabel, { color: "#666" }]}>
                              Memo
                            </ThemedText>
                            <SvgXml xml={memoQrSVG} width={200} height={200} />
                          </View>
                        )}
                      </View>
                    ) : qrError ? (
                      <View style={styles.qrErrorContainer}>
                        <Ionicons name="alert-circle" size={32} color={errorColor} />
                        <ThemedText style={[styles.qrErrorText, { color: errorColor }]}>
                          Error generando QR
                        </ThemedText>
                        <ThemedText
                          style={[
                            styles.qrErrorText,
                            { fontSize: 12, marginTop: 4, color: subtextColor },
                          ]}
                        >
                          {qrError}
                        </ThemedText>
                        <TouchableOpacity
                          style={[
                            styles.retryQRButton,
                            { borderColor: tintColor },
                          ]}
                          onPress={() => {
                            clearQRError();
                            setAddressQrSVG(null);
                            setMemoQrSVG(null);
                          }}
                        >
                          <ThemedText
                            style={[styles.retryQRText, { color: tintColor }]}
                          >
                            Reintentar
                          </ThemedText>
                        </TouchableOpacity>
                      </View>
                    ) : currentAddress && currentLiquidationData ? (
                      <View style={styles.qrLoadingContainer}>
                        <View style={styles.qrLoadingSkeleton}>
                          <Shimmer>
                            <View style={[styles.skeletonBox, { width: 200, height: 200, borderRadius: 12, backgroundColor: skeletonColor }]} />
                          </Shimmer>
                        </View>
                        <ThemedText
                          style={[styles.qrLoadingText, { color: subtextColor }]}
                        >
                          Preparando código QR...
                        </ThemedText>
                      </View>
                    ) : (
                      <View style={styles.qrErrorContainer}>
                        <Ionicons name="qr-code" size={64} color={subtextColor} />
                        <ThemedText
                          style={[styles.qrErrorText, { color: subtextColor }]}
                        >
                          Sin datos para QR
                        </ThemedText>
                      </View>
                    )}
                  </View>

                  {/* Network and Address Information */}
                  {addressQrSVG && !isGeneratingQR && (
                    <View style={styles.qrInfoSection}>
                      <View style={styles.qrInfoRow}>
                        <ThemedText style={[styles.qrInfoLabel, { color: "#666" }]}>
                          Red:
                        </ThemedText>
                        <ThemedText style={[styles.qrInfoValue, { color: "#4A90E2" }]}>
                          {getNetworkName()}
                        </ThemedText>
                      </View>
                      
                      <View style={styles.qrAddressSection}>
                        <ThemedText style={[styles.qrInfoLabel, { color: "#666" }]}>
                          Dirección:
                        </ThemedText>
                        <TouchableOpacity
                          style={styles.addressTouchable}
                          onPress={handleCopyAddress}
                        >
                          <View style={styles.addressContainer}>
                            <ThemedText style={[styles.qrAddressValue, { color: "#000" }]}>
                              {currentAddress}
                            </ThemedText>
                            <Ionicons name="copy-outline" size={18} color="#4A90E2" style={styles.copyIcon} />
                          </View>
                        </TouchableOpacity>
                      </View>

                      {/* Memo Information (if exists) */}
                      {hasBlockchainMemo && currentLiquidationData.blockchainMemo && (
                        <View style={styles.qrAddressSection}>
                          <ThemedText style={[styles.qrInfoLabel, { color: "#666" }]}>
                            Memo:
                          </ThemedText>
                          <TouchableOpacity
                            style={styles.addressTouchable}
                            onPress={handleCopyMemo}
                          >
                            <View style={styles.addressContainer}>
                              <ThemedText style={[styles.qrAddressValue, { color: "#000" }]}>
                                {currentLiquidationData.blockchainMemo}
                              </ThemedText>
                              <Ionicons name="copy-outline" size={18} color="#4A90E2" style={styles.copyIcon} />
                            </View>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  )}
                </Animated.View>

              {/* Action Buttons */}
              <View style={styles.bottomActions}>
                {addressQrSVG && (
                  <>
                    <ThemedButton
                      title={saving ? "Guardando..." : "Guardar QR"}
                      type="primary"
                      onPress={handleSaveQR}
                      style={styles.bottomButton}
                      disabled={saving}
                    />
                    <ThemedButton
                      title="Compartir QR"
                      type="outline"
                      onPress={handleShareQRImage}
                      style={styles.bottomButton}
                    />
                  </>
                )}
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      {/* Share Modal */}
      <Modal
        visible={showShareModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowShareModal(false)}
      >
        <View style={styles.qrModalOverlay}>
          <View style={[styles.qrModalContent, { backgroundColor: cardColor }]}>
            <TouchableOpacity
              style={styles.qrModalClose}
              onPress={() => setShowShareModal(false)}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>

            <View 
              ref={shareCardRef}
              style={[styles.qrShareContent, { backgroundColor: "white" }]}
              collapsable={false}
            >
              {/* Enhanced Share Header with Icon */}
              <View style={styles.qrShareHeader}>
                <Image 
                  source={require("@/assets/images/icon-light.png")}
                  style={styles.qrShareHeaderIconLarge}
                  resizeMode="contain"
                />
                <View style={styles.shareNetworkLogoContainer}>
                  {getNetworkLogo(chain) && (
                    <Image 
                      source={getNetworkLogo(chain)}
                      style={styles.shareNetworkLogo}
                      resizeMode="contain"
                    />
                  )}
                </View>
              </View>

              {/* QR Codes */}
              <View style={styles.qrShareQRContainer}>
                {addressQrSVG && (
                  <View>
                    <View style={styles.qrWithLogo}>
                      <SvgXml xml={addressQrSVG} width={200} height={200} />
                      {/* USDC Logo in the center */}
                      <View style={styles.qrCenterLogo}>
                        <Image 
                          source={require("@/assets/blockchain-logos/usd-coin.png")}
                          style={styles.usdcLogo}
                          resizeMode="contain"
                        />
                      </View>
                    </View>
                    
                    {/* USDC Only Alert */}
                    <View style={styles.shareUsdcAlert}>
                      <Ionicons name="warning" size={14} color="#FF4444" />
                      <Text style={styles.shareUsdcAlertText}>
                        Solo envía USDC en esta red. Otros tokens se perderán.
                      </Text>
                    </View>
                  </View>
                )}
                {hasBlockchainMemo && memoQrSVG && (
                  <View style={{ marginTop: 16 }}>
                    <ThemedText style={[styles.qrShareLabel, { color: "#666" }]}>
                      Memo
                    </ThemedText>
                    <SvgXml xml={memoQrSVG} width={200} height={200} />
                  </View>
                )}
              </View>

              {/* Enhanced Share Payment Info */}
              <View style={styles.qrShareWalletInfo}>
                <ThemedText style={[styles.qrShareWalletId, { color: "#4A90E2" }]}>
                  Red: {getNetworkName()}
                </ThemedText>
                <View style={styles.shareAddressContainer}>
                  <ThemedText style={[styles.qrShareAddress, { color: "#666" }]}>
                    {currentAddress}
                  </ThemedText>
                </View>
                {hasBlockchainMemo && currentLiquidationData?.blockchainMemo && (
                  <View style={[styles.shareAddressContainer, { marginTop: 8 }]}>
                    <ThemedText style={[styles.qrShareMemoLabel, { color: "#666" }]}>
                      Memo:
                    </ThemedText>
                    <ThemedText style={[styles.qrShareAddress, { color: "#666", fontWeight: 'bold' }]}>
                      {currentLiquidationData.blockchainMemo}
                    </ThemedText>
                  </View>
                )}
              </View>
            </View>

            {/* Share Button */}
            <TouchableOpacity
              style={[styles.qrShareButton, { backgroundColor: tintColor }]}
              onPress={handleShareFromModal}
            >
              <Ionicons name="share-outline" size={24} color="white" />
              <ThemedText style={styles.qrShareButtonText}>Compartir</ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: "500",
  },
  errorContainer: {
    marginHorizontal: 20,
    marginBottom: 24,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
  },
  errorContent: {
    alignItems: "center",
    marginBottom: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 12,
    marginBottom: 8,
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  errorDetails: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginTop: 8,
    fontStyle: "italic",
  },
  retryButton: {
    minWidth: 140,
  },
  qrContainer: {
    marginBottom: 8,
    padding: 12,
    backgroundColor: "white",
    borderRadius: 12,
  },
  qrCodesContainer: {
    alignItems: "center",
  },
  qrLoadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  qrLoadingSkeleton: {
    marginBottom: 12,
  },
  qrLoadingText: {
    fontSize: 14,
  },
  qrErrorContainer: {
    width: 200,
    height: 200,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 8,
  },
  qrErrorText: {
    marginTop: 8,
    fontSize: 12,
    textAlign: "center",
  },
  retryQRButton: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  retryQRText: {
    fontSize: 14,
    fontWeight: "600",
  },
  qrWrapper: {
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  qrLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  bottomActions: {
    paddingHorizontal: 20,
    gap: 12,
  },
  bottomButton: {
    minHeight: 48,
  },
  // Enhanced QR Card Styles
  enhancedQrCard: {
    borderRadius: 24,
    padding: 24,
    marginHorizontal: 20,
    marginBottom: 16,
    alignItems: 'center',
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    minHeight: 450,
    justifyContent: 'space-between',
    width: 'auto',
  },
  qrCardHeader: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 8,
  },
  qrBrandingSection: {
    alignItems: 'center',
  },
  qrBrandTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 4,
  },
  qrBrandSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },
  qrHeaderIcon: {
    width: 48,
    height: 48,
    marginBottom: 8,
  },
  qrHeaderIconLarge: {
    width: 72,
    height: 72,
    marginBottom: 6,
  },
  networkLogoContainer: {
    alignItems: 'center',
    marginTop: 4,
  },
  networkLogo: {
    width: 50,
    height: 50,
    marginBottom: 2,
  },
  qrWithLogo: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCenterLogo: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -20 }, { translateY: -20 }],
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 4,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  usdcLogo: {
    width: 32,
    height: 32,
  },
  usdcAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    borderColor: '#FF4444',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    gap: 8,
  },
  usdcAlertText: {
    flex: 1,
    fontSize: 12,
    color: '#FF4444',
    fontWeight: '600',
    lineHeight: 16,
  },
  // QR Info Section Styles
  qrInfoSection: {
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    gap: 16,
  },
  qrInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  qrAddressSection: {
    width: '100%',
    gap: 8,
  },
  qrInfoLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  qrInfoValue: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  addressTouchable: {
    width: '100%',
    backgroundColor: 'rgba(74, 144, 226, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(74, 144, 226, 0.2)',
  },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    gap: 8,
    minHeight: 60,
  },
  qrAddressValue: {
    fontSize: 11,
    fontWeight: '500',
    fontFamily: 'monospace',
    flex: 1,
    lineHeight: 16,
    color: '#000',
    flexWrap: 'wrap',
  },
  copyIcon: {
    marginTop: 2,
  },
  unsupportedInfo: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FF6B6B",
  },
  unsupportedTitle: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 4,
  },
  unsupportedText: {
    fontSize: 13,
    lineHeight: 18,
  },
  alternativesContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "rgba(76, 175, 80, 0.1)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#4CAF50",
  },
  alternativesTitle: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 8,
  },
  alternativeOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  alternativeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  // Enhanced Modal Styles
  qrModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  qrModalContent: {
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
  },
  qrModalClose: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 1,
  },
  qrShareContent: {
    padding: 30,
    borderRadius: 15,
    alignItems: "center",
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  qrShareHeader: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  qrShareHeaderIcon: {
    width: 36,
    height: 36,
    marginBottom: 8,
  },
  qrShareHeaderIconLarge: {
    width: 56,
    height: 56,
    marginBottom: 6,
  },
  shareNetworkLogoContainer: {
    alignItems: 'center',
    marginTop: 4,
  },
  shareNetworkLogo: {
    width: 28,
    height: 28,
    marginBottom: 2,
  },
  shareUsdcAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    borderColor: '#FF4444',
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    marginTop: 8,
    gap: 6,
  },
  shareUsdcAlertText: {
    flex: 1,
    fontSize: 10,
    color: '#FF4444',
    fontWeight: '600',
    lineHeight: 14,
  },
  qrShareTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  qrShareSubtitle: {
    fontSize: 14,
  },
  qrShareQRContainer: {
    padding: 20,
    backgroundColor: "white",
    borderRadius: 16,
    marginBottom: 24,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  qrShareLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  qrShareWalletInfo: {
    alignItems: "center",
    marginBottom: 16,
  },
  qrShareWalletId: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  shareAddressContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 8,
    padding: 16,
    marginTop: 8,
    width: '100%',
    maxWidth: 380,
    minHeight: 60,
  },
  qrShareAddress: {
    fontSize: 10,
    fontFamily: "monospace",
    textAlign: 'center',
    lineHeight: 14,
    letterSpacing: 0.3,
    flexWrap: 'wrap',
  },
  qrShareMemoLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
  },
  qrShareButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 15,
    gap: 10,
    marginTop: 20,
    width: "100%",
  },
  qrShareButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
  // Skeleton styles
  skeletonBox: {
    borderRadius: 6,
  },
  skeletonAddressLines: {
    flex: 1,
  },
});