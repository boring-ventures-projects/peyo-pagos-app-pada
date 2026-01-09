import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedButton } from '../../components/ThemedButton';
import { CreateVirtualAccountModal } from '../../components/virtual-accounts/CreateVirtualAccountModal';
import { CurrencySelector } from '../../components/virtual-accounts/CurrencySelector';
import { VirtualAccountCard } from '../../components/virtual-accounts/VirtualAccountCard';
import { VirtualAccountCardSkeleton } from '../../components/virtual-accounts/VirtualAccountCardSkeleton';
import { VirtualAccountDetailsModal } from '../../components/virtual-accounts/VirtualAccountDetailsModal';
import { VirtualAccountVerificationModal } from '../../components/virtual-accounts/VirtualAccountVerificationModal';
import { getCurrencyConfig, getEnabledCurrencies } from '../../config/currencyConfig';
import { useThemeColor } from '../../hooks/useThemeColor';
import { useAuthStore } from '../../store/authStore';
import { useBridgeStore } from '../../store/bridgeStore';
import { useVirtualAccountStore } from '../../store/virtualAccountStore';
import { BridgeVirtualAccountSourceCurrency, VirtualAccount } from '../../types/BridgeTypes';

export default function VirtualAccountsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const {
    virtualAccounts,
    isLoadingVirtualAccounts,
    virtualAccountsError,
    loadVirtualAccounts,
    createVirtualAccountForCurrency,
    showCreateModal,
    setShowCreateModal,
    getVirtualAccountsByCurrency,
  } = useVirtualAccountStore();

  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const errorColor = useThemeColor({}, 'error');
  const successColor = useThemeColor({}, 'success');

  const [refreshing, setRefreshing] = useState(false);
  const [showCurrencySelector, setShowCurrencySelector] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<VirtualAccount | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [selectedCurrencyForCreation, setSelectedCurrencyForCreation] = useState<BridgeVirtualAccountSourceCurrency | null>(null);
  const [hasHandledCreateCurrency, setHasHandledCreateCurrency] = useState(false);

  // Memoize navigation handlers to prevent re-renders
  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // Fallback to home if no previous screen in stack
      router.replace('/(private)/home');
    }
  }, [router]);

  // Load virtual accounts on mount
  useEffect(() => {
    if (bridgeCustomerId && user) {
      // Additional authentication check to prevent API calls during logout
      const { isAuthenticated, user: currentUser } = useAuthStore.getState();
      if (!isAuthenticated || !currentUser) {
        console.log('🏦 User not authenticated, skipping virtual accounts load');
        return;
      }
      loadVirtualAccounts(bridgeCustomerId);
    }
  }, [bridgeCustomerId]); // Remove loadVirtualAccounts from dependencies to prevent infinite loop

  // Handle createCurrency parameter from navigation
  useEffect(() => {
    const createCurrency = params?.createCurrency as BridgeVirtualAccountSourceCurrency;
    if (createCurrency && !showVerificationModal && !hasHandledCreateCurrency) {
      // Auto-open verification modal for the specified currency
      setSelectedCurrencyForCreation(createCurrency);
      setShowVerificationModal(true);
      setHasHandledCreateCurrency(true);
    }
  }, [params?.createCurrency, showVerificationModal, hasHandledCreateCurrency]);

  // Handle refresh
  const handleRefresh = async () => {
    if (!bridgeCustomerId) return;
    
    // Additional authentication check to prevent API calls during logout
    const { isAuthenticated, user: currentUser } = useAuthStore.getState();
    if (!isAuthenticated || !currentUser) {
      console.log('🏦 User not authenticated, skipping virtual accounts refresh');
      setRefreshing(false);
      return;
    }
    
    setRefreshing(true);
    await loadVirtualAccounts(bridgeCustomerId);
    setRefreshing(false);
  };

  // Handle account actions
  const handleViewActivities = (account: VirtualAccount) => {
    router.push(`/virtual-accounts/${account.bridgeVirtualAccountId}/activities` as any);
  };

  const handleCreateAccount = () => {
    setShowCurrencySelector(true);
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
  };

  const handleCurrencySelected = (currency: BridgeVirtualAccountSourceCurrency) => {
    const stateBridgeId = useBridgeStore.getState().bridgeCustomerId;
    const customerId = bridgeCustomerId || stateBridgeId;
    
    if (!customerId || !user) {
      Alert.alert('Error', 'No se encontró la información de Bridge');
      return;
    }

    // Open verification modal instead of creating directly
    setSelectedCurrencyForCreation(currency);
    setShowCurrencySelector(false);
    setShowVerificationModal(true);
  };

  const handleConfirmAccountCreation = async (currency: BridgeVirtualAccountSourceCurrency, destinationAddress: string) => {
    const stateBridgeId = useBridgeStore.getState().bridgeCustomerId;
    const customerId = bridgeCustomerId || stateBridgeId;
    
    if (!customerId || !user) {
      Alert.alert('Error', 'No se encontró la información de Bridge');
      return;
    }

    console.log('customerId', customerId);
    console.log('user', user);
    console.log('🏦 Creating virtual account with destination address:', destinationAddress);

    try {
      const success = await createVirtualAccountForCurrency(
        customerId,
        currency,
        destinationAddress
      );

      if (success) {
        const config = getCurrencyConfig(currency);
        setShowVerificationModal(false);
        Alert.alert(
          'Cuenta creada',
          `Tu cuenta virtual ${config.name} ha sido creada exitosamente`
        );
        // Refresh virtual accounts
        await loadVirtualAccounts(customerId);
      } else {
        // Error handling is done in the store with specific messages
        const currentStore = useVirtualAccountStore.getState();
        const errorMessage = currentStore.createVirtualAccountError || currentStore.virtualAccountsError || 'No se pudo crear la cuenta virtual';
        Alert.alert('Error', errorMessage);
      }
    } catch (error) {
      console.error('Error creating virtual account:', error);
      Alert.alert('Error', 'Ocurrió un error al crear la cuenta virtual');
    }
  };

  const handleCloseVerificationModal = () => {
    setShowVerificationModal(false);
    setSelectedCurrencyForCreation(null);
    
    // If we came here from home with createCurrency param, go back to home
    const createCurrency = params?.createCurrency as BridgeVirtualAccountSourceCurrency;
    if (createCurrency) {
      router.replace('/(private)/home');
    }
  };

  // Show skeleton loading if initial load
  if (isLoadingVirtualAccounts && virtualAccounts.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
            <Text style={[styles.backButtonText, { color: textColor }]}>←</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: textColor }]}>Cuentas Virtuales</Text>
          <View style={styles.placeholder} />
        </View>

        <FlatList
          data={Array(6).fill(null)}
          renderItem={() => <VirtualAccountCardSkeleton />}
          keyExtractor={(_, index) => `skeleton-${index}`}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>
    );
  }

  // Show error state
  if (virtualAccountsError && virtualAccounts.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
            <Text style={[styles.backButtonText, { color: textColor }]}>←</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: textColor }]}>Cuentas Virtuales</Text>
          <View style={styles.placeholder} />
        </View>

        <View style={styles.errorContainer}>
          <Text style={[styles.errorTitle, { color: errorColor }]}>
            Error al cargar cuentas
          </Text>
          <Text style={[styles.errorMessage, { color: subtextColor }]}>
            {virtualAccountsError}
          </Text>
          <ThemedButton
            title="Reintentar"
            onPress={() => bridgeCustomerId && loadVirtualAccounts(bridgeCustomerId)}
            style={styles.retryButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="wallet-outline" size={64} color={subtextColor} style={styles.emptyIcon} />
      <Text style={[styles.emptyTitle, { color: textColor }]}>
        No tienes cuentas virtuales
      </Text>
      <Text style={[styles.emptyMessage, { color: subtextColor }]}>
        Crea cuentas virtuales para recibir transferencias bancarias que se convertirán automáticamente a criptomonedas en tu billetera.
      </Text>
      <ThemedButton
        title="Crear Primera Cuenta"
        onPress={handleCreateAccount}
        style={styles.createButton}
      />
    </View>
  );

  const renderHeader = () => {
    // Only count active accounts for display
    const activeAccounts = virtualAccounts.filter(account => account.isActive && account.status === 'active');
    const totalAccounts = activeAccounts.length;
    const enabledCurrencies = getEnabledCurrencies();
    const accountsWithCurrency = enabledCurrencies.filter(config => 
      getVirtualAccountsByCurrency(config.code).length > 0
    );
    
    return (
      <View style={styles.headerContainer}>
        <View style={styles.headerInfo}>
          <Text style={[styles.headerSubtitle, { color: subtextColor }]}>
            {totalAccounts > 0 
              ? `${totalAccounts} cuenta${totalAccounts > 1 ? 's' : ''} activa${totalAccounts > 1 ? 's' : ''} en ${accountsWithCurrency.length} país${accountsWithCurrency.length > 1 ? 'es' : ''}`
              : 'Administra tus cuentas virtuales por país'}
          </Text>
        </View>

        {/* Único botón Crear */}
        <ThemedButton
          title="+ Crear"
          onPress={handleCreateAccount}
          type="secondary"
          style={styles.newButton}
        />
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={[styles.backButtonText, { color: textColor }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: textColor }]}>Cuentas Virtuales</Text>
      </View>

      {/* Content */}
      <FlatList
        data={[{ key: 'content' }]} // Single item to render content
        renderItem={() => (
          <View>
            {renderHeader()}
            {(() => {
              // Only show active accounts
              console.log('🏦 VIRTUAL ACCOUNTS PAGE: virtualAccounts from store:', virtualAccounts.length, 'accounts');
              virtualAccounts.forEach((account, index) => {
                console.log(`🏦 VIRTUAL ACCOUNTS PAGE: Account ${index + 1}:`, {
                  id: account.id,
                  bridgeVirtualAccountId: account.bridgeVirtualAccountId,
                  currency: account.currency,
                  status: account.status,
                  isActive: account.isActive,
                  country: account.country
                });
              });
              const activeAccounts = virtualAccounts.filter(account => account.isActive && account.status === 'active');
              console.log('🏦 VIRTUAL ACCOUNTS PAGE: Filtered activeAccounts:', activeAccounts.length, 'accounts');
              activeAccounts.forEach((account, index) => {
                console.log(`🏦 VIRTUAL ACCOUNTS PAGE: Active Account ${index + 1}:`, {
                  id: account.id,
                  bridgeVirtualAccountId: account.bridgeVirtualAccountId,
                  currency: account.currency,
                  status: account.status,
                  isActive: account.isActive
                });
              });
              return activeAccounts.length > 0 && (
                <View style={styles.accountsSection}>
                  <View style={styles.sectionTitleRow}>
                    <Text style={[styles.sectionTitle, { color: textColor }]}>
                      Cuentas activas ({activeAccounts.length})
                    </Text>
                    <View style={styles.accountsSummary}>
                      <View style={[styles.summaryItem, { backgroundColor: successColor + '20' }]}>
                        <Text style={[styles.summaryNumber, { color: successColor }]}>
                          {activeAccounts.length}
                        </Text>
                        <Text style={[styles.summaryLabel, { color: successColor }]}>Activas</Text>
                      </View>
                    </View>
                  </View>
                  
                  {activeAccounts.map((account) => (
                    <VirtualAccountCard
                      key={account.bridgeVirtualAccountId}
                      account={account}
                      onViewDetails={() => {
                        setSelectedAccount(account);
                        setShowDetails(true);
                      }}
                      onViewActivities={() => handleViewActivities(account)}
                    />
                  ))}
                  
                  <View style={styles.syncInfo}>
                    <Text style={[styles.syncText, { color: subtextColor }]}> 
                      Última sincronización: {new Date().toLocaleString('es-ES')}
                    </Text>
                  </View>
                </View>
              );
            })()}
          </View>
        )}
        keyExtractor={(item) => item.key}
        ListEmptyComponent={virtualAccounts.filter(account => account.isActive && account.status === 'active').length === 0 ? renderEmptyState : null}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[successColor]}
            tintColor={successColor}
          />
        }
        showsVerticalScrollIndicator={false}
      />

      {/* Modals */}
      <CurrencySelector
        visible={showCurrencySelector}
        onClose={() => setShowCurrencySelector(false)}
        onSelectCurrency={handleCurrencySelected}
        title="Crear cuenta virtual"
        subtitle="Selecciona la moneda para tu nueva cuenta"
      />
      
      {bridgeCustomerId && (
        <CreateVirtualAccountModal
          visible={showCreateModal}
          onClose={handleCloseCreateModal}
          customerId={bridgeCustomerId}
          userCountry="US"
        />
      )}

      <VirtualAccountDetailsModal
        visible={showDetails}
        account={selectedAccount}
        onClose={() => setShowDetails(false)}
        onViewActivities={(acc) => { setShowDetails(false); handleViewActivities(acc); }}
      />

      {bridgeCustomerId && selectedCurrencyForCreation && (
        <VirtualAccountVerificationModal
          visible={showVerificationModal}
          onClose={handleCloseVerificationModal}
          onConfirm={handleConfirmAccountCreation}
          selectedCurrency={selectedCurrencyForCreation}
          customerId={bridgeCustomerId}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    fontSize: 24,
    fontWeight: '600',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  createHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  createHeaderButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  listContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 16,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  newButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  emptyIcon: {
    marginBottom: 20,
  },
  currencyGrid: {
    gap: 12,
    marginBottom: 24,
  },
  currencyCard: {
    // Styling handled by MultiCurrencyAccountCard component
  },
  accountsSection: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  accountsSummary: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryItem: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 50,
  },
  summaryNumber: {
    fontSize: 14,
    fontWeight: '700',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  syncInfo: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  syncText: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  syncSubtext: {
    fontSize: 10,
    lineHeight: 14,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  createButton: {
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  retryButton: {
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  limitBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitText: {
    fontSize: 12,
    fontWeight: '600',
  },
}); 