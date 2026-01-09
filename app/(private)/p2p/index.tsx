import { AdvertisementCard } from '@/app/components/p2p/AdvertisementCard';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2PAdvertisement, P2PAdvertisementFilters } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function P2PMarketplace() {
  const [activeTab, setActiveTab] = useState<'buy' | 'sell'>('buy');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<P2PAdvertisementFilters>({
    type: 'buy',
    minAmount: undefined,
    maxAmount: undefined,
    paymentMethods: [],
    verifiedOnly: false,
    onlineOnly: true,
  });

  const storeData = useP2PStore();
  
  // Debug logging to understand what we're getting from the store
  console.log('🔍 P2P Store Debug:', {
    storeData: typeof storeData,
    advertisements: storeData?.advertisements,
    advertisementsType: typeof storeData?.advertisements,
    isArray: Array.isArray(storeData?.advertisements),
  });

  // Ensure we always have valid data with multiple fallbacks
  const safeAdvertisements = useMemo(() => {
    const ads = storeData?.advertisements;
    console.log('🔍 Safe advertisements check:', { ads, isArray: Array.isArray(ads) });
    
    if (Array.isArray(ads)) {
      return ads;
    }
    
    console.warn('⚠️ advertisements is not an array, falling back to empty array');
    return [];
  }, [storeData?.advertisements]);

  const {
    marketData,
    isLoading,
    error,
    loadAdvertisements,
    loadMarketData,
  } = storeData || {};

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');

  const filteredAdvertisements = safeAdvertisements.filter((ad: P2PAdvertisement) => {
    // Filter by tab type
    if (ad.type !== activeTab) return false;
    
    // Filter by search query (username or payment methods)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const matchesUsername = ad.userProfile.displayName.toLowerCase().includes(query);
      const matchesPaymentMethod = ad.paymentMethods.some((pm: any) => 
        pm.displayName.toLowerCase().includes(query)
      );
      if (!matchesUsername && !matchesPaymentMethod) return false;
    }
    
    // Filter by verification status
    if (filters.verifiedOnly && ad.userProfile.verificationStatus !== 'verified') return false;
    
    // Filter by online status
    if (filters.onlineOnly && !ad.userProfile.isOnline) return false;
    
    // Filter by amount range
    if (filters.minAmount && ad.maxOrderAmount < filters.minAmount) return false;
    if (filters.maxAmount && ad.minOrderAmount > filters.maxAmount) return false;
    
    // Filter by payment methods
    if (filters.paymentMethods && filters.paymentMethods.length > 0) {
      const hasMatchingPaymentMethod = ad.paymentMethods.some((pm: any) => 
        filters.paymentMethods!.includes(pm.id)
      );
      if (!hasMatchingPaymentMethod) return false;
    }
    
    return true;
  });

  const handleRefresh = async () => {
    try {
      console.log('🔄 handleRefresh called');
      const promises = [];
      
      if (loadAdvertisements && typeof loadAdvertisements === 'function') {
        promises.push(loadAdvertisements(filters));
      } else {
        console.warn('⚠️ loadAdvertisements is not available');
      }
      
      if (loadMarketData && typeof loadMarketData === 'function') {
        promises.push(loadMarketData());
      } else {
        console.warn('⚠️ loadMarketData is not available');
      }
      
      if (promises.length > 0) {
        await Promise.all(promises);
      }
    } catch (error) {
      console.error('💥 Error in handleRefresh:', error);
    }
  };

  const handleTabChange = async (tab: 'buy' | 'sell') => {
    try {
      console.log('🔄 handleTabChange called with tab:', tab);
      setActiveTab(tab);
      const newFilters = { ...filters, type: tab };
      setFilters(newFilters);
      
      if (loadAdvertisements && typeof loadAdvertisements === 'function') {
        await loadAdvertisements(newFilters);
      } else {
        console.warn('⚠️ loadAdvertisements is not available in handleTabChange');
      }
    } catch (error) {
      console.error('💥 Error in handleTabChange:', error);
    }
  };

  const handleAdvertisementPress = (advertisement: P2PAdvertisement) => {
    router.push({
      pathname: '/(private)/p2p/advertisement/[adId]',
      params: { adId: advertisement.id }
    });
  };

  const handleCreateAd = () => {
    router.push('/(private)/p2p/advertisement/create');
  };

  const handleMyAds = () => {
    router.push('/(private)/p2p/my-ads');
  };

  const handleOrderHistory = () => {
    router.push('/(private)/p2p/order/history');
  };

  useEffect(() => {
    handleRefresh();
  }, []);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: 'BOB',
      // Using formatAmountDisplay instead
    }).format(price);
  };

  const renderHeader = () => (
    <View style={styles.header}>
      {/* Market Stats */}
      {marketData?.marketStats && (
        <ThemedView style={[styles.statsContainer, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Precio promedio
              </ThemedText>
              <ThemedText style={[styles.statValue, { color: textColor }]}>
                {formatPrice(marketData?.marketStats?.averagePrice ?? 0)}
              </ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Volumen 24h
              </ThemedText>
              <ThemedText style={[styles.statValue, { color: textColor }]}>
                {(marketData?.marketStats?.totalVolume24h ?? 0).toLocaleString()} USDT
              </ThemedText>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Anuncios activos
              </ThemedText>
              <ThemedText style={[styles.statValue, { color: textColor }]}>
                {marketData?.marketStats?.activeAdvertisements ?? 0}
              </ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Comerciantes
              </ThemedText>
              <ThemedText style={[styles.statValue, { color: textColor }]}>
                {marketData?.marketStats?.onlineTraders ?? 0}
              </ThemedText>
            </View>
          </View>
        </ThemedView>
      )}

      {/* Buy/Sell Toggle */}
      <View style={[styles.tabContainer, { backgroundColor: cardColor, borderColor }]}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'buy' && { backgroundColor: successColor }
          ]}
          onPress={() => handleTabChange('buy')}
        >
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'buy' ? '#FFFFFF' : textColor }
          ]}>
            Comprar USDT
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'sell' && { backgroundColor: '#FF6347' }
          ]}
          onPress={() => handleTabChange('sell')}
        >
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'sell' ? '#FFFFFF' : textColor }
          ]}>
            Vender USDT
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Search and Filters */}
      <View style={[styles.searchContainer, { backgroundColor: cardColor, borderColor }]}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={subtextColor} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: textColor }]}
            placeholder="Buscar por usuario o método de pago..."
            placeholderTextColor={subtextColor}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity
          style={[styles.filterButton, { borderColor }]}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Ionicons name="filter-outline" size={20} color={tintColor} />
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActionsContainer}>
        <TouchableOpacity
          style={[styles.quickActionButton, { backgroundColor: tintColor }]}
          onPress={handleCreateAd}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <ThemedText style={styles.quickActionText}>
            Crear anuncio
          </ThemedText>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.quickActionButton, { backgroundColor: cardColor, borderColor, borderWidth: 1 }]}
          onPress={handleMyAds}
        >
          <Ionicons name="list-outline" size={20} color={tintColor} />
          <ThemedText style={[styles.quickActionTextSecondary, { color: tintColor }]}>
            Mis anuncios
          </ThemedText>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.quickActionButton, { backgroundColor: cardColor, borderColor, borderWidth: 1 }]}
          onPress={handleOrderHistory}
        >
          <Ionicons name="time-outline" size={20} color={tintColor} />
          <ThemedText style={[styles.quickActionTextSecondary, { color: tintColor }]}>
            Historial
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Results Header */}
      <View style={styles.resultsHeader}>
        <ThemedText style={[styles.resultsTitle, { color: textColor }]}>
          {activeTab === 'buy' ? 'Anuncios de venta' : 'Anuncios de compra'}
        </ThemedText>
        <ThemedText style={[styles.resultsCount, { color: subtextColor }]}>
          {filteredAdvertisements.length} resultados
        </ThemedText>
      </View>
    </View>
  );

  const renderAdvertisement = ({ item }: { item: P2PAdvertisement }) => (
    <AdvertisementCard
      advertisement={item}
      onPress={() => handleAdvertisementPress(item)}
      userType={activeTab === 'buy' ? 'buyer' : 'seller'}
    />
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="search-outline" size={64} color={subtextColor} />
      <ThemedText style={[styles.emptyStateTitle, { color: textColor }]}>
        No hay anuncios disponibles
      </ThemedText>
      <ThemedText style={[styles.emptyStateDescription, { color: subtextColor }]}>
        {searchQuery.trim() 
          ? 'Intenta cambiar los términos de búsqueda'
          : `No hay anuncios de ${activeTab === 'buy' ? 'venta' : 'compra'} disponibles en este momento`
        }
      </ThemedText>
      {!searchQuery.trim() && (
        <TouchableOpacity
          style={[styles.createAdButton, { backgroundColor: tintColor }]}
          onPress={handleCreateAd}
        >
          <ThemedText style={styles.createAdButtonText}>
            Crear primer anuncio
          </ThemedText>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderError = () => (
    <View style={styles.errorState}>
      <Ionicons name="warning-outline" size={64} color="#FF6347" />
      <ThemedText style={[styles.errorTitle, { color: textColor }]}>
        Error al cargar anuncios
      </ThemedText>
      <ThemedText style={[styles.errorDescription, { color: subtextColor }]}>
        {error || 'Ha ocurrido un error inesperado'}
      </ThemedText>
      <TouchableOpacity
        style={[styles.retryButton, { backgroundColor: tintColor }]}
        onPress={handleRefresh}
      >
        <ThemedText style={styles.retryButtonText}>
          Reintentar
        </ThemedText>
      </TouchableOpacity>
    </View>
  );

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        {renderError()}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <FlatList
        data={filteredAdvertisements}
        renderItem={renderAdvertisement}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={!isLoading ? renderEmptyState : null}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor={tintColor}
            colors={[tintColor]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          filteredAdvertisements.length === 0 ? styles.emptyContainer : undefined
        }
      />
      
      {isLoading && filteredAdvertisements.length === 0 && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: textColor }]}>
            Cargando anuncios...
          </ThemedText>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  statsContainer: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 16,
  },
  filterButton: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginLeft: 12,
  },
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 12,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  quickActionTextSecondary: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  resultsTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  resultsCount: {
    fontSize: 14,
    fontWeight: '500',
  },
  emptyContainer: {
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateDescription: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  createAdButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  createAdButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorDescription: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 12,
  },
});