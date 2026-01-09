import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2PAdvertisement, P2P_PAYMENT_METHOD_ICONS } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    RefreshControl,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function MyAdvertisements() {
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [myAdvertisements, setMyAdvertisements] = useState<P2PAdvertisement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingAds, setUpdatingAds] = useState<Set<string>>(new Set());

  const {
    fetchMyAdvertisements,
    updateAdvertisement,
    deleteAdvertisement,
    error
  } = useP2PStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');

  const loadMyAdvertisements = async () => {
    setIsLoading(true);
    try {
      const ads = await fetchMyAdvertisements();
      setMyAdvertisements(ads);
    } catch (error) {
      console.error('Error loading my advertisements:', error);
      Alert.alert('Error', 'No se pudieron cargar tus anuncios');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (advertisement: P2PAdvertisement) => {
    const adId = advertisement.id;
    setUpdatingAds(prev => new Set([...prev, adId]));

    try {
      const newStatus = !advertisement.isActive;
      await updateAdvertisement(adId, { isActive: newStatus });
      
      // Update local state
      setMyAdvertisements(prev => prev.map(ad => 
        ad.id === adId ? { ...ad, isActive: newStatus } : ad
      ));
      
      const statusText = newStatus ? 'activado' : 'desactivado';
      Alert.alert('Éxito', `Anuncio ${statusText} correctamente`);
    } catch (error: any) {
      console.error('Error updating advertisement:', error);
      Alert.alert('Error', error.message || 'No se pudo actualizar el anuncio');
    } finally {
      setUpdatingAds(prev => {
        const newSet = new Set(prev);
        newSet.delete(adId);
        return newSet;
      });
    }
  };

  const handleDeleteAdvertisement = (advertisement: P2PAdvertisement) => {
    Alert.alert(
      'Eliminar anuncio',
      `¿Estás seguro de que quieres eliminar este anuncio de ${advertisement.type === 'buy' ? 'compra' : 'venta'}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const adId = advertisement.id;
            setUpdatingAds(prev => new Set([...prev, adId]));

            try {
              await deleteAdvertisement(adId);
              
              // Remove from local state
              setMyAdvertisements(prev => prev.filter(ad => ad.id !== adId));
              
              Alert.alert('Éxito', 'Anuncio eliminado correctamente');
            } catch (error: any) {
              console.error('Error deleting advertisement:', error);
              Alert.alert('Error', error.message || 'No se pudo eliminar el anuncio');
            } finally {
              setUpdatingAds(prev => {
                const newSet = new Set(prev);
                newSet.delete(adId);
                return newSet;
              });
            }
          }
        }
      ]
    );
  };

  const handleViewAdvertisement = (advertisement: P2PAdvertisement) => {
    router.push({
      pathname: '/(private)/p2p/advertisement/[adId]',
      params: { adId: advertisement.id }
    });
  };

  const handleCreateAdvertisement = () => {
    router.push('/(private)/p2p/advertisement/create');
  };

  const filteredAdvertisements = myAdvertisements.filter(ad => {
    switch (activeTab) {
      case 'active':
        return ad.isActive;
      case 'inactive':
        return !ad.isActive;
      default:
        return true;
    }
  });

  const getStats = () => {
    const total = myAdvertisements.length;
    const active = myAdvertisements.filter(ad => ad.isActive).length;
    const inactive = total - active;
    const totalOrders = myAdvertisements.reduce((sum, ad) => sum + (ad.statistics?.totalOrders || 0), 0);
    
    return { total, active, inactive, totalOrders };
  };

  const stats = getStats();

  const formatPrice = (price: number) => {
    return `Bs ${formatAmountDisplay(price, 'BOB')}`;
  };

  const formatAmount = (amount: number) => {
    return formatAmountDisplay(amount, 'usdt');
  };

  const getTradeTypeColor = (type: 'buy' | 'sell') => {
    return type === 'buy' ? successColor : '#FF6347';
  };

  const getTradeTypeText = (type: 'buy' | 'sell') => {
    return type === 'buy' ? 'COMPRA' : 'VENDE';
  };

  useEffect(() => {
    loadMyAdvertisements();
  }, []);

  const renderAdvertisementCard = ({ item: advertisement }: { item: P2PAdvertisement }) => {
    const isUpdating = updatingAds.has(advertisement.id);

    return (
      <ThemedView style={[styles.adCard, { backgroundColor: cardColor, borderColor }]}>
        {/* Header */}
        <View style={styles.adHeader}>
          <View style={styles.adHeaderLeft}>
            <View style={[styles.tradeTypeBadge, { backgroundColor: getTradeTypeColor(advertisement.type) }]}>
              <ThemedText style={styles.tradeTypeText}>
                {getTradeTypeText(advertisement.type)}
              </ThemedText>
            </View>
            <View style={styles.statusContainer}>
              <View style={[
                styles.statusIndicator,
                { backgroundColor: advertisement.isActive ? successColor : '#FF6347' }
              ]} />
              <ThemedText style={[styles.statusText, { color: subtextColor }]}>
                {advertisement.isActive ? 'Activo' : 'Inactivo'}
              </ThemedText>
            </View>
          </View>

          <View style={styles.adActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleViewAdvertisement(advertisement)}
            >
              <Ionicons name="eye-outline" size={20} color={tintColor} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDeleteAdvertisement(advertisement)}
              disabled={isUpdating}
            >
              <Ionicons name="trash-outline" size={20} color="#FF6347" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Price and Limits */}
        <View style={styles.priceSection}>
          <View style={styles.priceRow}>
            <ThemedText style={[styles.priceLabel, { color: subtextColor }]}>
              Precio por USDT
            </ThemedText>
            <ThemedText style={[styles.price, { color: textColor }]}>
              {formatPrice(advertisement.price)}
            </ThemedText>
          </View>
          <View style={styles.limitsRow}>
            <ThemedText style={[styles.limitLabel, { color: subtextColor }]}>
              Límites: {formatPrice(advertisement.minOrderAmount)} - {formatPrice(advertisement.maxOrderAmount)}
            </ThemedText>
          </View>
        </View>

        {/* Available Amount */}
        <View style={styles.availabilityRow}>
          <ThemedText style={[styles.availabilityLabel, { color: subtextColor }]}>
            Disponible:
          </ThemedText>
          <ThemedText style={[styles.availabilityAmount, { color: tintColor }]}>
            {formatAmount(advertisement.availableAmount)} USDT
          </ThemedText>
        </View>

        {/* Payment Methods */}
        <View style={styles.paymentMethodsSection}>
          <ThemedText style={[styles.paymentMethodsLabel, { color: subtextColor }]}>
            Métodos de pago:
          </ThemedText>
          <View style={styles.paymentMethodsList}>
            {advertisement.paymentMethods.slice(0, 3).map((method, index) => (
              <View key={method.id} style={[styles.paymentMethodBadge, { backgroundColor: borderColor + '30' }]}>
                <Text style={styles.paymentMethodIcon}>
                  {P2P_PAYMENT_METHOD_ICONS[method.type] || '💳'}
                </Text>
                <ThemedText style={[styles.paymentMethodText, { color: textColor }]}>
                  {method.displayName}
                </ThemedText>
              </View>
            ))}
            {advertisement.paymentMethods.length > 3 && (
              <ThemedText style={[styles.moreMethodsText, { color: subtextColor }]}>
                +{advertisement.paymentMethods.length - 3} más
              </ThemedText>
            )}
          </View>
        </View>

        {/* Statistics */}
        {advertisement.statistics && (
          <View style={styles.statisticsSection}>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statValue, { color: textColor }]}>
                {advertisement.statistics.totalOrders}
              </ThemedText>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Órdenes
              </ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statValue, { color: textColor }]}>
                {advertisement.statistics.completedOrders}
              </ThemedText>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Completadas
              </ThemedText>
            </View>
            <View style={styles.statItem}>
              <ThemedText style={[styles.statValue, { color: successColor }]}>
                {Math.round((advertisement.statistics.completedOrders / Math.max(advertisement.statistics.totalOrders, 1)) * 100)}%
              </ThemedText>
              <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
                Éxito
              </ThemedText>
            </View>
          </View>
        )}

        {/* Toggle Active Status */}
        <View style={[styles.toggleSection, { borderTopColor: borderColor }]}>
          <View style={styles.toggleInfo}>
            <ThemedText style={[styles.toggleTitle, { color: textColor }]}>
              Anuncio activo
            </ThemedText>
            <ThemedText style={[styles.toggleDescription, { color: subtextColor }]}>
              {advertisement.isActive 
                ? 'Visible en el mercado' 
                : 'Oculto del mercado'
              }
            </ThemedText>
          </View>
          {isUpdating ? (
            <ActivityIndicator size="small" color={tintColor} />
          ) : (
            <Switch
              value={advertisement.isActive}
              onValueChange={() => handleToggleStatus(advertisement)}
              trackColor={{ false: borderColor, true: tintColor }}
              thumbColor="#FFFFFF"
            />
          )}
        </View>
      </ThemedView>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statCardValue, { color: textColor }]}>
            {stats.total}
          </ThemedText>
          <ThemedText style={[styles.statCardLabel, { color: subtextColor }]}>
            Total
          </ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statCardValue, { color: successColor }]}>
            {stats.active}
          </ThemedText>
          <ThemedText style={[styles.statCardLabel, { color: subtextColor }]}>
            Activos
          </ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statCardValue, { color: '#FF6347' }]}>
            {stats.inactive}
          </ThemedText>
          <ThemedText style={[styles.statCardLabel, { color: subtextColor }]}>
            Inactivos
          </ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statCardValue, { color: tintColor }]}>
            {stats.totalOrders}
          </ThemedText>
          <ThemedText style={[styles.statCardLabel, { color: subtextColor }]}>
            Órdenes
          </ThemedText>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={[styles.tabContainer, { backgroundColor: cardColor, borderColor }]}>
        {[
          { key: 'all', label: 'Todos' },
          { key: 'active', label: 'Activos' },
          { key: 'inactive', label: 'Inactivos' }
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tabButton,
              activeTab === tab.key && { backgroundColor: tintColor }
            ]}
            onPress={() => setActiveTab(tab.key as any)}
          >
            <ThemedText style={[
              styles.tabButtonText,
              { color: activeTab === tab.key ? '#FFFFFF' : textColor }
            ]}>
              {tab.label}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      {/* Create Ad Button */}
      <TouchableOpacity
        style={[styles.createButton, { backgroundColor: tintColor }]}
        onPress={handleCreateAdvertisement}
      >
        <Ionicons name="add" size={20} color="#FFFFFF" />
        <ThemedText style={styles.createButtonText}>
          Crear nuevo anuncio
        </ThemedText>
      </TouchableOpacity>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="megaphone-outline" size={64} color={subtextColor} />
      <ThemedText style={[styles.emptyStateTitle, { color: textColor }]}>
        {activeTab === 'all' 
          ? 'No tienes anuncios' 
          : `No tienes anuncios ${activeTab === 'active' ? 'activos' : 'inactivos'}`
        }
      </ThemedText>
      <ThemedText style={[styles.emptyStateDescription, { color: subtextColor }]}>
        {activeTab === 'all' 
          ? 'Crea tu primer anuncio para empezar a comerciar en P2P'
          : `Cambia el estado de tus anuncios o crea ${activeTab === 'active' ? 'nuevos anuncios' : 'anuncios activos'}`
        }
      </ThemedText>
      {activeTab === 'all' && (
        <TouchableOpacity
          style={[styles.emptyCreateButton, { backgroundColor: tintColor }]}
          onPress={handleCreateAdvertisement}
        >
          <ThemedText style={styles.emptyCreateButtonText}>
            Crear primer anuncio
          </ThemedText>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      {/* Header is provided by router */}

      <FlatList
        data={filteredAdvertisements}
        renderItem={renderAdvertisementCard}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={!isLoading ? renderEmptyState : null}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadMyAdvertisements}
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 40,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
  },
  statCardValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  statCardLabel: {
    fontSize: 12,
    fontWeight: '500',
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
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  adCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 16,
  },
  adHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  adHeaderLeft: {
    flex: 1,
  },
  tradeTypeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  tradeTypeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  adActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 8,
  },
  priceSection: {
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  priceLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  price: {
    fontSize: 18,
    fontWeight: '700',
  },
  limitsRow: {
    marginBottom: 4,
  },
  limitLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  availabilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  availabilityLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  availabilityAmount: {
    fontSize: 14,
    fontWeight: '600',
  },
  paymentMethodsSection: {
    marginBottom: 12,
  },
  paymentMethodsLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 6,
  },
  paymentMethodsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  paymentMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  paymentMethodIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  paymentMethodText: {
    fontSize: 10,
    fontWeight: '600',
  },
  moreMethodsText: {
    fontSize: 10,
    fontWeight: '500',
    alignSelf: 'center',
    marginLeft: 4,
  },
  statisticsSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  toggleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  toggleInfo: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  toggleDescription: {
    fontSize: 12,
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
  emptyCreateButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyCreateButtonText: {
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