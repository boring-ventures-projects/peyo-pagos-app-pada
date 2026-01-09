import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useTransferNavigation } from "@/app/hooks/useTransferNavigation";
import { useWithdrawNavigation } from "@/app/hooks/useWithdrawNavigation";
import { ExternalAccountRecord } from "@/app/services/externalAccountPersistenceService";
import { useAuthStore } from "@/app/store/authStore";
import { useBridgeStore } from "@/app/store/bridgeStore";
import { useGeoStore } from "@/app/store/geoStore";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * Withdrawal Methods Screen
 * 
 * Bridge.xyz Account Types:
 * - External Accounts: Used for bank withdrawals (outbound fiat transfers)
 * - Virtual Accounts: Used for receiving deposits (inbound fiat transfers)
 * 
 * Crypto withdrawal methods (Stellar, Polygon, etc.) only support USDC transfers
 * and use the existing transfer flow for crypto-to-crypto transactions.
 */

interface WithdrawalMethod {
  id: string;
  title: string;
  description: string;
  icon: string;
  iconColor: string;
  backgroundColor: string;
  flag?: string;
  iconImage?: any; // For image assets
}

interface Destination {
  id: string;
  title: string;
  icon: string;
}

interface AccountOwner {
  id: string;
  title: string;
  icon: string;
}

const withdrawalMethods: WithdrawalMethod[] = [
  {
    id: "peyo",
    title: "Peyo",
    description: "Transferencia instantánea",
    icon: "",
    iconColor: "#FFFFFF",
    backgroundColor: "#6366F1",
    iconImage: require("@/assets/main-icon.png"),
  },
  {
    id: "bank-transfer",
    title: "Transferencia bancaria",
    description: "A tu nombre o de terceros",
    icon: "🏦",
    iconColor: "#FFFFFF",
    backgroundColor: "#4A90E2",
  },
  {
    id: "solana",
    title: "Solana (USDC)",
    description: "Usando Solana Blockchain",
    icon: "◉",
    iconColor: "#FFFFFF",
    backgroundColor: "#9945FF",
    iconImage: require("@/assets/blockchain-logos/solana-logo.png"),
  },
  {
    id: "stellar",
    title: "Stellar (USDC)",
    description: "Usando Stellar Blockchain",
    icon: "✦",
    iconColor: "#FFFFFF",
    backgroundColor: "#14C6FF",
    iconImage: require("@/assets/blockchain-logos/stellar-logo.png"),
  },
  {
    id: "polygon",
    title: "Polygon (USDC)",
    description: "Usando la red Polygon",
    icon: "⬟",
    iconColor: "#FFFFFF",
    backgroundColor: "#8247E5",
    iconImage: require("@/assets/blockchain-logos/polygon-logo.png"),
  },
  {
    id: "ethereum",
    title: "Ethereum (USDC)",
    description: "Usando la red Ethereum",
    icon: "Ξ",
    iconColor: "#FFFFFF",
    backgroundColor: "#627EEA",
    iconImage: require("@/assets/blockchain-logos/ethereum-logo.png"),
  },
  {
    id: "arbitrum",
    title: "Arbitrum (USDC)",
    description: "Usando Arbitrum One",
    icon: "⟠",
    iconColor: "#FFFFFF",
    backgroundColor: "#28A0F0",
    iconImage: require("@/assets/blockchain-logos/arbitrum-logo.png"),
  },
  {
    id: "base",
    title: "Base (USDC)",
    description: "Usando la red Base",
    icon: "🔵",
    iconColor: "#FFFFFF",
    backgroundColor: "#0052FF",
    iconImage: require("@/assets/blockchain-logos/base-logo.png"),
  },
  {
    id: "avalanche",
    title: "Avalanche C-Chain (USDC)",
    description: "Usando Avalanche C-Chain",
    icon: "⛰️",
    iconColor: "#FFFFFF",
    backgroundColor: "#E84142",
    iconImage: require("@/assets/blockchain-logos/avalanche-logo.png"),
  },
  {
    id: "optimism",
    title: "Optimism (USDC)",
    description: "Usando Optimism Mainnet",
    icon: "🔴",
    iconColor: "#FFFFFF",
    backgroundColor: "#FF0420",
    iconImage: require("@/assets/blockchain-logos/optimism-logo.png"),
  },
];

const destinations: Destination[] = [
  { id: "us", title: "A un banco en Estados Unidos (USD)", icon: "🇺🇸" },
  { id: "eu", title: "A un banco en Europa (EUR)", icon: "🇪🇺" },
  { id: "mx", title: "A un banco en México (MXN)", icon: "🇲🇽" },
];

const accountOwners: AccountOwner[] = [
  {
    id: "my-account",
    title: "La cuenta es mía",
    icon: "🏦",
  },
  {
    id: "third-party",
    title: "La cuenta es de un tercero",
    icon: "🏦",
  },
];

const { height: screenHeight } = Dimensions.get("window");

export default function WithdrawalMethodScreen() {
  const router = useRouter();
  const {
    navigateToHome,
    navigateToAddBankAccount,
    navigateToWithdrawalAmount,
  } = useWithdrawNavigation();
  const { navigateToRecipientSelection } = useTransferNavigation();
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");

  // Modal states
  const [showDestinationModal, setShowDestinationModal] = useState(false);
  const [showAccountOwnerModal, setShowAccountOwnerModal] = useState(false);
  const [showExternalAccountsModal, setShowExternalAccountsModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<WithdrawalMethod | null>(
    null
  );
  const [selectedDestination, setSelectedDestination] = useState<Destination | null>(null);
  const [externalAccounts, setExternalAccounts] = useState<ExternalAccountRecord[]>([]);
  
  // Use ref to persist external accounts across re-renders
  const persistedExternalAccounts = useRef<ExternalAccountRecord[]>([]);
  
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Animation values for swipe-to-dismiss
  const translateY = useSharedValue(0);
  const { geo } = useGeoStore();
  const { user, profile } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  
  // Load profile ID from database when user is available
  useEffect(() => {
    const loadProfileId = async () => {
      if (user?.id && !profileId) {
        try {
          console.log('🔄 Loading profile ID for user:', user.id);
          const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
          const { data: profileData, error } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('userId', user.id)
            .single();
          
          if (profileData && !error) {
            console.log('✅ Profile ID loaded:', profileData.id);
            setProfileId(profileData.id);
          } else {
            console.warn('Failed to load profile ID:', error);
          }
        } catch (error) {
          console.error('Error loading profile ID:', error);
        }
      }
    };
    
    loadProfileId();
  }, [user?.id, profileId]);

  const localizedAbroadTitle = useMemo(() => {
    if (!geo?.countryName) return 'A un banco en el extranjero';
    return `A un banco en ${geo.countryName}`;
  }, [geo]);

  // Filter external accounts based on search query
  const filteredExternalAccounts = useMemo(() => {
    if (!searchQuery.trim()) return externalAccounts;
    
    return externalAccounts.filter(account => {
      const searchLower = searchQuery.toLowerCase();
      return (
        account.account_owner_name?.toLowerCase().includes(searchLower) ||
        account.bank_name?.toLowerCase().includes(searchLower) ||
        account.last_4?.includes(searchQuery) ||
        account.iban?.toLowerCase().includes(searchLower) ||
        account.clabe_number?.includes(searchQuery)
      );
    });
  }, [externalAccounts, searchQuery]);

  // Swipe-to-dismiss gesture handler
  const panGesture = Gesture.Pan()
    .onStart(() => {
      // Reset to 0 when starting
    })
    .onUpdate((event) => {
      // Only allow downward swipes
      if (event.translationY > 0) {
        translateY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (event.translationY > 150) {
        // If swiped down more than 150px, dismiss modal
        runOnJS(() => {
          setShowExternalAccountsModal(false);
          setShowDestinationModal(false);
          setShowAccountOwnerModal(false);
        })();
      }
      // Always animate back to 0
      translateY.value = withSpring(0);
    });

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: translateY.value }],
    };
  });

  const handleMethodSelect = (method: WithdrawalMethod) => {
    // Check if this is the Peyo method - redirect to QR scanner with param
    if (method.id === 'peyo') {
      router.push({
        pathname: '/(private)/qr' as any,
        params: { fromWithdrawal: 'true' }
      });
      return;
    }
    
    // Check if this is a crypto transfer method (all except bank-transfer support USDC only)
    const cryptoMethods = ['solana', 'stellar', 'polygon', 'ethereum', 'arbitrum', 'base', 'avalanche', 'optimism'];

    if (cryptoMethods.includes(method.id)) {
      // Navigate directly to transfer flow for crypto methods
      // These methods only support USDC transfers
      // Map withdrawal method ID to payment rail
      const paymentRailMap: Record<string, string> = {
        'solana': 'solana',
        'stellar': 'stellar',
        'polygon': 'polygon',
        'ethereum': 'ethereum',
        'arbitrum': 'arbitrum',
        'base': 'base',
        'avalanche': 'avalanche',
        'optimism': 'optimism',
      };
      
      const selectedPaymentRail = paymentRailMap[method.id] as any;
      navigateToRecipientSelection(selectedPaymentRail, method.title, { fromWithdrawal: 'true' });
    } else {
      // Continue with traditional bank withdrawal flow using External Accounts
      setSelectedMethod(method);
      setShowDestinationModal(true);
    }
  };

  const handleDestinationSelect = async (destination: Destination) => {
    console.log('🎆 Destination selected:', destination.id, destination.title);
    setSelectedDestination(destination);
    setShowDestinationModal(false);
    
    console.log('🔍 Pre-load check:', {
      userId: user?.id,
      profileId,
      bridgeCustomerId,
      canLoad: !!(user?.id && profileId && bridgeCustomerId)
    });
    
    // Load existing external accounts before showing account owner modal
    if (user?.id && profileId && bridgeCustomerId) {
      console.log('🚀 Loading external accounts for destination:', destination.id);
      await loadExternalAccounts(destination.id);
      console.log('📱 Showing external accounts modal');
      setShowExternalAccountsModal(true);
    } else {
      console.warn('⚠️ Cannot load external accounts - missing required data');
      console.log('📱 Showing external accounts modal anyway');
      setShowExternalAccountsModal(true);
    }
  };

  const handleAccountOwnerSelect = (accountOwner: AccountOwner) => {
    setShowAccountOwnerModal(false);
    if (selectedMethod && selectedDestination) {
      // Navigate to add bank account screen to create External Account in Bridge
      // External Accounts are used for outbound fiat transfers/withdrawals
      // Pass account owner type to determine if data should be auto-populated
      navigateToAddBankAccount(
        selectedMethod.id,
        selectedMethod.title,
        selectedDestination.id,
        selectedDestination.title,
        accountOwner.id // Pass the account owner type
      );
    }
  };

  const handleAddNewAccount = () => {
    setShowAccountOwnerModal(false);
    if (selectedMethod && selectedDestination) {
      // Create new External Account for bank withdrawals
      // Default to 'my-account' for auto-population
      navigateToAddBankAccount(
        selectedMethod.id,
        selectedMethod.title,
        selectedDestination.id,
        selectedDestination.title,
        'my-account' // Default to my-account for auto-population
      );
    }
  };

  const loadExternalAccounts = async (destinationCountry: string) => {
    setLoadingAccounts(true);
    setAccountsError(null);
    
    try {
      // First, sync external accounts from Bridge to Supabase
      if (bridgeCustomerId && profileId) {
        console.log('🔄 Syncing external accounts from Bridge...');
        const { default: externalAccountService } = await import('@/app/services/externalAccountService');
        const syncResult = await externalAccountService.syncExternalAccounts(bridgeCustomerId, profileId);
        
        if (syncResult.success) {
          console.log('✅ External accounts synced successfully:', syncResult.count, 'accounts');
        } else {
          console.warn('⚠️ Failed to sync external accounts:', syncResult.error);
        }
      }
      
      // Load external accounts from Supabase
      console.log('📱 Loading external accounts from Supabase...');
      const { default: externalAccountPersistenceService } = await import('@/app/services/externalAccountPersistenceService');
      const result = await externalAccountPersistenceService.listByProfile(profileId || '');
      
      if (result.success && result.data) {
        // Filter accounts by destination country and account type
        const countryToAccountTypeMap: Record<string, string[]> = {
          'us': ['us'],
          'eu': ['iban', 'sepa'],
          'mx': ['clabe']
        };
        
        const allowedAccountTypes = countryToAccountTypeMap[destinationCountry] || [];
        console.log('🎯 Filtering accounts:', {
          destinationCountry,
          allowedAccountTypes,
          totalAccounts: result.data.length,
          allAccountTypes: result.data.map(acc => acc.account_type)
        });
        
        const filteredAccounts = result.data.filter(account => 
          allowedAccountTypes.includes(account.account_type) && account.active !== false
        );
        
        console.log('📊 After filtering:', {
          filteredCount: filteredAccounts.length,
          originalCount: result.data.length,
          filteredAccountTypes: filteredAccounts.map(acc => acc.account_type)
        });
        
        console.log('✅ External accounts loaded:', filteredAccounts.length, 'matching accounts for', destinationCountry);
        console.log('🔍 Filtered accounts details:', filteredAccounts.map(acc => ({
          id: acc.id,
          bridge_id: acc.bridge_external_account_id,
          account_type: acc.account_type,
          bank_name: acc.bank_name,
          account_owner_name: acc.account_owner_name,
          last_4: acc.last_4,
          active: acc.active
        })));
        
        // Persist accounts in ref and state
        persistedExternalAccounts.current = filteredAccounts;
        setExternalAccounts(filteredAccounts);
      } else {
        console.error('❌ Failed to load external accounts:', result.error);
        setExternalAccounts([]);
        setAccountsError(result.error || 'Failed to load accounts');
      }
    } catch (error) {
      console.error('💥 Error loading external accounts:', error);
      setExternalAccounts([]);
      setAccountsError(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setLoadingAccounts(false);
    }
  };
  
  const handleExternalAccountSelect = (account: ExternalAccountRecord) => {
    console.log('🎯 External account selected:', account.id, account.account_owner_name);
    setShowExternalAccountsModal(false);
    
    // Navigate directly to withdrawal amount with the selected account
    if (selectedMethod && selectedDestination) {
      navigateToWithdrawalAmount(
        selectedMethod.id,
        selectedMethod.title,
        selectedDestination.id,
        selectedDestination.title,
        account.bridge_external_account_id,
        account.account_owner_name || 'Unknown Account',
        account.bank_name || undefined,
        account.last_4 || ''
      );
    }
  };
  
  const handleAddNewExternalAccount = () => {
    setShowExternalAccountsModal(false);
    setShowAccountOwnerModal(true);
  };
  
  const getAccountDisplayInfo = (account: ExternalAccountRecord) => {
    console.log('🏷️ Getting display info for account:', {
      id: account.id,
      account_type: account.account_type,
      bank_name: account.bank_name,
      account_owner_name: account.account_owner_name,
      last_4: account.last_4
    });
    
    switch (account.account_type) {
      case 'us':
        return {
          title: account.bank_name || 'US Bank Account',
          subtitle: `${account.account_owner_name || 'Account'} • ••••${account.last_4 || ''}`,
          icon: '🏦'
        };
      case 'iban':
      case 'sepa':
        return {
          title: account.bank_name || 'European Bank Account',
          subtitle: `${account.account_owner_name || 'Account'} • ${account.iban_country || 'EU'} • ••••${account.iban?.slice(-4) || ''}`,
          icon: '🏦'
        };
      case 'clabe':
        return {
          title: account.bank_name || 'Mexican Bank Account',
          subtitle: `${account.account_owner_name || 'Account'} • ••••${account.clabe_number?.slice(-4) || ''}`,
          icon: '🏦'
        };
      default:
        return {
          title: 'Bank Account',
          subtitle: account.account_owner_name || 'Unknown Account',
          icon: '🏦'
        };
    }
  };

  const handleBackPress = () => {
    router.back();
  };

  // Debug useEffect to track when externalAccounts changes
  useEffect(() => {
    console.log('🔄 External accounts state changed:', {
      count: externalAccounts.length,
      showExternalAccountsModal,
      selectedDestination: selectedDestination?.id,
      profileId,
      bridgeCustomerId,
      accounts: externalAccounts.slice(0, 2).map(acc => ({
        id: acc.id,
        bridge_id: acc.bridge_external_account_id,
        bank_name: acc.bank_name,
        account_type: acc.account_type
      }))
    });
  }, [externalAccounts]);
  
  // Additional debug to track key state changes
  useEffect(() => {
    console.log('🎭 Component state changed:', {
      showExternalAccountsModal,
      selectedDestination: selectedDestination?.id,
      profileId,
      bridgeCustomerId,
      externalAccountsCount: externalAccounts.length,
      persistedCount: persistedExternalAccounts.current.length
    });
  }, [showExternalAccountsModal, selectedDestination, profileId, bridgeCustomerId, externalAccounts.length]);
  
  // Restore external accounts from ref if they get lost during re-renders
  useEffect(() => {
    if (showExternalAccountsModal && 
        externalAccounts.length === 0 && 
        persistedExternalAccounts.current.length > 0) {
      console.log('🔄 Restoring external accounts from ref:', persistedExternalAccounts.current.length);
      setExternalAccounts(persistedExternalAccounts.current);
    }
  }, [showExternalAccountsModal, externalAccounts.length]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemedView style={{ flex: 1, backgroundColor }}>
        <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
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
                ¿Cómo deseas retirar dinero?
              </ThemedText>
            </View>
          </View>

          {/* Withdrawal Methods */}
          <View style={styles.methodsContainer}>
            {withdrawalMethods.map((method) => (
              <TouchableOpacity
                key={method.id}
                style={[
                  styles.methodCard,
                  {
                    backgroundColor: cardColor,
                    borderColor,
                  },
                ]}
                onPress={() => handleMethodSelect(method)}
                activeOpacity={0.8}
              >
                <View style={styles.cardContent}>
                  <View style={[styles.iconContainer, { borderRadius: method.iconImage ? 0 : 24 }]}>
                    {method.iconImage ? (
                      <Image 
                        source={method.iconImage}
                        style={styles.iconImage}
                        resizeMode="contain"
                      />
                    ) : method.flag ? (
                      <Text style={styles.flagIcon}>{method.flag}</Text>
                    ) : (
                      <View
                        style={[
                          styles.iconBackground,
                          { borderRadius: method.iconImage ? 0 : 24 },
                          { backgroundColor: method.backgroundColor },
                        ]}
                      >
                        <Text
                          style={[
                            styles.methodIcon,
                            { color: method.iconColor },
                          ]}
                        >
                          {method.icon}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.cardTextContainer}>
                    <ThemedText style={styles.methodTitle}>
                      {method.title}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.methodDescription,
                        { color: subtextColor },
                      ]}
                    >
                      {method.description}
                    </ThemedText>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={subtextColor}
                  />
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Destination Selection Modal */}
          <Modal
            visible={showDestinationModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => {
              setShowDestinationModal(false);
            }}
          >
            <TouchableOpacity 
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowDestinationModal(false)}
            >
              <GestureDetector gesture={panGesture}>
                <Animated.View
                  style={[
                    styles.modalContent,
                    { backgroundColor: backgroundColor },
                    animatedStyle,
                  ]}
                >
                  {/* Drag indicator */}
                  <View style={styles.dragIndicator} />
                  
                  <TouchableOpacity activeOpacity={1} onPress={() => {}}>
                    <View style={styles.modalHeader}>
                      <ThemedText style={styles.modalTitle}>
                        ¿A dónde deseas retirar?
                      </ThemedText>
                    </View>

                    <View style={styles.destinationsContainer}>
                      {destinations.map((destination) => (
                        <TouchableOpacity
                          key={destination.id}
                          style={[
                            styles.destinationCard,
                            {
                              backgroundColor: cardColor,
                              borderColor,
                            },
                          ]}
                          onPress={() => handleDestinationSelect(destination)}
                          activeOpacity={0.8}
                        >
                          <View style={styles.cardContent}>
                            <Text style={styles.destinationIcon}>
                              {destination.icon}
                            </Text>
                            <View style={styles.cardTextContainer}>
                              <ThemedText style={styles.destinationTitle}>
                                {destination.title}
                              </ThemedText>
                            </View>
                            <Ionicons
                              name="chevron-forward"
                              size={20}
                              color={subtextColor}
                            />
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              </GestureDetector>
            </TouchableOpacity>
          </Modal>

          {/* External Accounts Selection Modal */}
          <Modal
            visible={showExternalAccountsModal}
            transparent={true}
            animationType="slide"
            statusBarTranslucent
            onRequestClose={() => {
              console.log('🔙 Closing external accounts modal');
              setShowExternalAccountsModal(false);
              setSearchQuery(""); // Clear search when closing
            }}
          >
            {(() => {
              console.log('🎭 External Accounts Modal render:', {
                visible: showExternalAccountsModal,
                selectedDestination: selectedDestination?.title,
                loadingAccounts,
                accountsError,
                externalAccountsCount: externalAccounts.length
              });
              return null;
            })()}
            <View style={styles.modalOverlay}>
              <TouchableOpacity 
                style={styles.modalOverlayBackground}
                activeOpacity={1}
                onPress={() => {
                  setShowExternalAccountsModal(false);
                  setSearchQuery("");
                }}
              />
              {/* <KeyboardAvoidingView 
                style={styles.keyboardAvoidingView}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                // keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 50}
              > */}
                <GestureDetector gesture={panGesture}>
                  <Animated.View
                    style={[
                      styles.fullScreenModalContent,
                      { backgroundColor: backgroundColor },
                      animatedStyle,
                    ]}
                  >
                    {/* Drag indicator */}
                    <View style={styles.dragIndicator} />
                    
                    <View style={styles.modalHeader}>
                      <ThemedText style={styles.modalTitle}>
                        Seleccionar cuenta bancaria
                      </ThemedText>
                      <ThemedText style={[styles.modalSubtitle, { color: subtextColor }]}>
                        {selectedDestination?.title}
                      </ThemedText>
                    </View>

                    {/* Add New Account Button at the top - only show if there are existing accounts */}
                    {externalAccounts.length > 0 && (
                      <View style={styles.topButtonContainer}>
                        <TouchableOpacity
                          style={[
                            styles.addNewAccountButtonTop,
                            {
                              backgroundColor: tintColor,
                              borderColor: tintColor,
                            },
                          ]}
                          onPress={handleAddNewExternalAccount}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="add" size={20} color="white" />
                          <ThemedText style={styles.addNewAccountButtonTopText}>
                            Agregar nueva cuenta
                          </ThemedText>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Search Bar */}
                    <View style={styles.searchContainer}>
                      <View style={[styles.searchInputContainer, { backgroundColor: cardColor, borderColor }]}>
                        <Ionicons name="search" size={20} color={subtextColor} style={styles.searchIcon} />
                        <TextInput
                          style={[styles.searchInput, { color: textColor }]}
                          placeholder="Buscar cuenta bancaria..."
                          placeholderTextColor={subtextColor}
                          value={searchQuery}
                          onChangeText={setSearchQuery}
                          autoCapitalize="none"
                          autoCorrect={false}
                          selectionColor={tintColor}
                          cursorColor={tintColor}
                        />
                        {searchQuery && (
                          <TouchableOpacity onPress={() => setSearchQuery("")}>
                            <Ionicons name="close-circle" size={20} color={subtextColor} />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    <ScrollView 
                      style={styles.accountsScrollView}
                      contentContainerStyle={styles.accountsScrollContent}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                  {(() => {
                    console.log('🎭 Modal render check:', {
                      loadingAccounts,
                      accountsError,
                      externalAccountsLength: externalAccounts.length,
                      externalAccounts: externalAccounts.slice(0, 2), // Log first 2 accounts for debugging
                      showExternalAccountsModal
                    });
                    return null;
                  })()}
                  {loadingAccounts ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="large" color={subtextColor} />
                      <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
                        Cargando cuentas...
                      </ThemedText>
                    </View>
                  ) : accountsError ? (
                    <View style={styles.errorContainer}>
                      <Ionicons name="alert-circle-outline" size={24} color={subtextColor} />
                      <ThemedText style={[styles.errorText, { color: subtextColor }]}>
                        {accountsError}
                      </ThemedText>
                    </View>
                  ) : filteredExternalAccounts.length > 0 ? (
                    <View style={styles.externalAccountsContainer}>
                      {(() => {
                        console.log('🏦 Rendering', filteredExternalAccounts.length, 'filtered external accounts');
                        return null;
                      })()}
                      {filteredExternalAccounts.map((account, index) => {
                        const displayInfo = getAccountDisplayInfo(account);
                        console.log('🎯 Rendering account', index + 1, ':', {
                          id: account.id,
                          bridge_id: account.bridge_external_account_id,
                          displayInfo
                        });
                        return (
                          <TouchableOpacity
                            key={account.id || index}
                            style={[
                              styles.externalAccountCard,
                              {
                                backgroundColor: cardColor,
                                borderColor,
                              },
                            ]}
                            onPress={() => handleExternalAccountSelect(account)}
                            activeOpacity={0.8}
                          >
                            <View style={styles.cardContent}>
                              <Text style={styles.externalAccountIcon}>
                                {displayInfo.icon}
                              </Text>
                              <View style={styles.cardTextContainer}>
                                <ThemedText style={styles.externalAccountTitle}>
                                  {displayInfo.title}
                                </ThemedText>
                                <ThemedText style={[styles.externalAccountSubtitle, { color: subtextColor }]}>
                                  {displayInfo.subtitle}
                                </ThemedText>
                              </View>
                              <Ionicons
                                name="chevron-forward"
                                size={20}
                                color={subtextColor}
                              />
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : externalAccounts.length > 0 && filteredExternalAccounts.length === 0 ? (
                    <View style={styles.emptyContainer}>
                      <Ionicons name="search-outline" size={48} color={subtextColor} />
                      <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                        No se encontraron cuentas
                      </ThemedText>
                      <ThemedText style={[styles.emptySubtitle, { color: subtextColor }]}>
                        Intenta con otro término de búsqueda o agrega una nueva cuenta
                      </ThemedText>
                    </View>
                  ) : (
                    <View style={styles.emptyContainer}>
                      {(() => {
                        console.log('🚫 Showing empty state - no external accounts found');
                        console.log('🔍 Debug info:', {
                          externalAccountsLength: externalAccounts.length,
                          loadingAccounts,
                          accountsError,
                          profileId,
                          bridgeCustomerId
                        });
                        return null;
                      })()}
                      <Ionicons name="card-outline" size={48} color={subtextColor} />
                      <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                        No tienes cuentas registradas
                      </ThemedText>
                      <ThemedText style={[styles.emptySubtitle, { color: subtextColor }]}>
                        Agrega una nueva cuenta bancaria para comenzar
                      </ThemedText>
                      <TouchableOpacity
                        style={[
                          styles.emptyActionButton,
                          {
                            backgroundColor: cardColor,
                            borderColor,
                          },
                        ]}
                        onPress={handleAddNewExternalAccount}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="add" size={20} color={textColor} />
                        <ThemedText style={styles.emptyActionText}>
                          Agregar cuenta bancaria
                        </ThemedText>
                      </TouchableOpacity>
                    </View>
                  )}
                  </ScrollView>
                  </Animated.View>
                </GestureDetector>
              {/* </KeyboardAvoidingView> */}
            </View>
          </Modal>

          {/* Account Owner Selection Modal */}
          <Modal
            visible={showAccountOwnerModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => {
              setShowAccountOwnerModal(false);
            }}
          >
            <TouchableOpacity 
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowAccountOwnerModal(false)}
            >
              <GestureDetector gesture={panGesture}>
                <Animated.View
                  style={[
                    styles.modalContent,
                    { backgroundColor: backgroundColor },
                    animatedStyle,
                  ]}
                >
                  <TouchableOpacity activeOpacity={1} onPress={() => {}}>
                    {/* Drag indicator */}
                    <View style={styles.dragIndicator} />
                    
                    <View style={styles.modalHeader}>
                      <ThemedText style={styles.modalTitle}>
                        ¿De quién es la cuenta?
                      </ThemedText>
                    </View>

                    <View style={styles.accountOwnersContainer}>
                      {accountOwners.map((accountOwner) => (
                        <TouchableOpacity
                          key={accountOwner.id}
                          style={[
                            styles.accountOwnerCard,
                            {
                              backgroundColor: cardColor,
                              borderColor,
                            },
                          ]}
                          onPress={() => handleAccountOwnerSelect(accountOwner)}
                          activeOpacity={0.8}
                        >
                          <View style={styles.cardContent}>
                            <Text style={styles.accountOwnerIcon}>
                              {accountOwner.icon}
                            </Text>
                            <View style={styles.cardTextContainer}>
                              <ThemedText style={styles.accountOwnerTitle}>
                                {accountOwner.title}
                              </ThemedText>
                            </View>
                            <Ionicons
                              name="chevron-forward"
                              size={20}
                              color={subtextColor}
                            />
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              </GestureDetector>
            </TouchableOpacity>
          </Modal>
        </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </GestureHandlerRootView>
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
  },
  methodsContainer: {
    paddingHorizontal: 20,
    gap: 12,
  },
  methodCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 80,
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    marginRight: 16,
  },
  iconBackground: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  methodIcon: {
    fontSize: 20,
    fontWeight: "bold",
  },
  flagIcon: {
    fontSize: 32,
  },
  iconImage: {
    width: 48,
    height: 48,
  },
  cardTextContainer: {
    flex: 1,
  },
  methodTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  methodDescription: {
    fontSize: 14,
    fontWeight: "400",
  },
  methodInfoContainer: {
    marginTop: 8,
    gap: 4,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "500",
    flex: 1,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "right",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
    zIndex: 1000,
  },
  modalOverlayBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  keyboardAvoidingView: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 20,
    paddingBottom: 40,
    minHeight: screenHeight * 0.5,
    maxHeight: screenHeight * 0.8,
    zIndex: 1001,
  },
  fullScreenModalContent: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 12,
    paddingBottom: 40,
    height: screenHeight * 0.9,
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1001,
  },
  dragIndicator: {
    width: 40,
    height: 4,
    backgroundColor: "#E1E8EA",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  topButtonContainer: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  addNewAccountButtonTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  addNewAccountButtonTopText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  searchIcon: {
    marginRight: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    // Fix Android clipping where text becomes invisible due to small height
    paddingVertical: 0,
  },
  modalHeader: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E1E8EA",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
  },
  accountsScrollView: {
    flex: 1,
  },
  accountsScrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: "500",
  },
  errorContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
  },
  externalAccountsContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
    minHeight: 200, // Force minimum height
    backgroundColor: 'transparent', // Ensure it's visible
  },
  externalAccountCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 70,
  },
  externalAccountIcon: {
    fontSize: 24,
    marginRight: 16,
  },
  externalAccountTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  externalAccountSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  addNewAccountCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 70,
    marginTop: 8,
  },
  addNewAccountIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  addNewAccountTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  addNewAccountSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 20,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 8,
  },
  emptyActionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  emptyActionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  destinationsContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  destinationCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 70,
  },
  destinationIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  destinationTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  accountOwnersContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  accountOwnerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 70,
  },
  accountOwnerIcon: {
    fontSize: 24,
    marginRight: 16,
  },
  accountOwnerTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
});
