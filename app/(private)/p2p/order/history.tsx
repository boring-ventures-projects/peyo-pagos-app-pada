import { OrderStatusCard } from '@/app/components/p2p/OrderStatusCard';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2POrder } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type FilterType = 'all' | 'active' | 'completed' | 'cancelled';

export default function OrderHistory() {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [orderHistory, setOrderHistory] = useState<P2POrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const currentUserId = 'current-user-id'; // This would come from auth context
  
  const {
    fetchOrderHistory,
    error
  } = useP2PStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');

  const loadOrderHistory = async () => {
    setIsLoading(true);
    try {
      const orders = await fetchOrderHistory();
      setOrderHistory(orders);
    } catch (error) {
      console.error('Error loading order history:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredOrders = orderHistory.filter(order => {
    // Filter by status
    const statusMatch = (() => {
      switch (activeFilter) {
        case 'active':
          return ['pending', 'accepted', 'payment_pending', 'payment_confirmed'].includes(order.status);
        case 'completed':
          return order.status === 'completed';
        case 'cancelled':
          return ['cancelled', 'expired', 'disputed'].includes(order.status);
        default:
          return true;
      }
    })();

    if (!statusMatch) return false;

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const counterpartyName = (currentUserId === order.buyerId 
        ? order.sellerProfile.displayName 
        : order.buyerProfile.displayName
      ).toLowerCase();
      
      const orderIdMatch = order.id.toLowerCase().includes(query);
      const counterpartyMatch = counterpartyName.includes(query);
      const paymentMethodMatch = order.paymentMethod.displayName.toLowerCase().includes(query);
      
      if (!orderIdMatch && !counterpartyMatch && !paymentMethodMatch) {
        return false;
      }
    }

    return true;
  });

  const getOrderStats = () => {
    const total = orderHistory.length;
    const active = orderHistory.filter(order => 
      ['pending', 'accepted', 'payment_pending', 'payment_confirmed'].includes(order.status)
    ).length;
    const completed = orderHistory.filter(order => order.status === 'completed').length;
    const cancelled = orderHistory.filter(order => 
      ['cancelled', 'expired', 'disputed'].includes(order.status)
    ).length;

    const totalVolume = orderHistory
      .filter(order => order.status === 'completed')
      .reduce((sum, order) => sum + order.fiatAmount, 0);

    return { total, active, completed, cancelled, totalVolume };
  };

  const stats = getOrderStats();

  const handleOrderPress = (order: P2POrder) => {
    router.push({
      pathname: '/(private)/p2p/order/[orderId]',
      params: { orderId: order.id }
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      const minutes = Math.floor(diffInHours * 60);
      return `Hace ${minutes}min`;
    } else if (diffInHours < 24) {
      const hours = Math.floor(diffInHours);
      return `Hace ${hours}h`;
    } else if (diffInHours < 168) { // 7 days
      const days = Math.floor(diffInHours / 24);
      return `Hace ${days}d`;
    } else {
      return date.toLocaleDateString('es-ES', { 
        day: 'numeric', 
        month: 'short',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: 'BOB',
      minimumFractionDigits: 3,
    }).format(price);
  };

  const getUserRole = (order: P2POrder): 'buyer' | 'seller' => {
    return currentUserId === order.buyerId ? 'buyer' : 'seller';
  };

  const getFilterLabel = (filter: FilterType) => {
    const labels = {
      all: 'Todas',
      active: 'Activas',
      completed: 'Completadas',
      cancelled: 'Canceladas'
    };
    return labels[filter];
  };

  const getFilterCount = (filter: FilterType) => {
    switch (filter) {
      case 'active': return stats.active;
      case 'completed': return stats.completed;
      case 'cancelled': return stats.cancelled;
      default: return stats.total;
    }
  };

  useEffect(() => {
    loadOrderHistory();
  }, []);

  const renderOrderCard = ({ item: order }: { item: P2POrder }) => {
    const userRole = getUserRole(order);
    const counterparty = userRole === 'buyer' ? order.sellerProfile : order.buyerProfile;

    return (
      <TouchableOpacity
        onPress={() => handleOrderPress(order)}
        activeOpacity={0.7}
      >
        <ThemedView style={[styles.orderCard, { backgroundColor: cardColor, borderColor }]}>
          {/* Order Header */}
          <View style={styles.orderHeader}>
            <View style={styles.orderHeaderLeft}>
              <ThemedText style={[styles.orderType, { color: textColor }]}>
                {order.type === 'buy' ? 'Compra' : 'Venta'} USDT
              </ThemedText>
              <ThemedText style={[styles.orderDate, { color: subtextColor }]}>
                {formatDate(order.createdAt)}
              </ThemedText>
            </View>
            <View style={styles.orderHeaderRight}>
              <ThemedText style={[styles.orderId, { color: subtextColor }]}>
                #{order.id.slice(-8)}
              </ThemedText>
            </View>
          </View>

          {/* Order Details */}
          <View style={styles.orderDetails}>
            <View style={styles.orderDetailRow}>
              <ThemedText style={[styles.orderDetailLabel, { color: subtextColor }]}>
                Contraparte:
              </ThemedText>
              <ThemedText style={[styles.orderDetailValue, { color: textColor }]}>
                {counterparty.displayName}
              </ThemedText>
            </View>
            
            <View style={styles.orderDetailRow}>
              <ThemedText style={[styles.orderDetailLabel, { color: subtextColor }]}>
                Cantidad:
              </ThemedText>
              <ThemedText style={[styles.orderDetailValue, { color: textColor }]}>
                {order.cryptoAmount.toFixed(6)} USDT
              </ThemedText>
            </View>
            
            <View style={styles.orderDetailRow}>
              <ThemedText style={[styles.orderDetailLabel, { color: subtextColor }]}>
                Total:
              </ThemedText>
              <ThemedText style={[styles.orderDetailValueTotal, { color: textColor }]}>
                {formatPrice(order.fiatAmount)}
              </ThemedText>
            </View>
          </View>

          {/* Compact Status Display */}
          <View style={styles.compactStatusContainer}>
            <OrderStatusCard
              order={order}
              currentUserId={currentUserId}
              style={styles.compactStatus}
            />
          </View>
        </ThemedView>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      {/* Statistics Cards */}
      <View style={styles.statsContainer}>
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statValue, { color: textColor }]}>
            {stats.total}
          </ThemedText>
          <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
            Total órdenes
          </ThemedText>
        </View>
        
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statValue, { color: successColor }]}>
            {stats.completed}
          </ThemedText>
          <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
            Completadas
          </ThemedText>
        </View>
        
        <View style={[styles.statCard, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText style={[styles.statValue, { color: tintColor }]}>
            {formatPrice(stats.totalVolume)}
          </ThemedText>
          <ThemedText style={[styles.statLabel, { color: subtextColor }]}>
            Volumen total
          </ThemedText>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={[styles.filtersContainer, { backgroundColor: cardColor, borderColor }]}>
        {(['all', 'active', 'completed', 'cancelled'] as FilterType[]).map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[
              styles.filterButton,
              activeFilter === filter && { backgroundColor: tintColor }
            ]}
            onPress={() => setActiveFilter(filter)}
          >
            <ThemedText style={[
              styles.filterButtonText,
              { color: activeFilter === filter ? '#FFFFFF' : textColor }
            ]}>
              {getFilterLabel(filter)}
            </ThemedText>
            <ThemedText style={[
              styles.filterButtonCount,
              { color: activeFilter === filter ? 'rgba(255,255,255,0.8)' : subtextColor }
            ]}>
              {getFilterCount(filter)}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search */}
      <View style={[styles.searchContainer, { backgroundColor: cardColor, borderColor }]}>
        <Ionicons name="search" size={20} color={subtextColor} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: textColor }]}
          placeholder="Buscar por ID, usuario o método de pago..."
          placeholderTextColor={subtextColor}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            style={styles.clearSearch}
            onPress={() => setSearchQuery('')}
          >
            <Ionicons name="close-circle" size={20} color={subtextColor} />
          </TouchableOpacity>
        )}
      </View>

      {/* Results Count */}
      <View style={styles.resultsHeader}>
        <ThemedText style={[styles.resultsTitle, { color: textColor }]}>
          {getFilterLabel(activeFilter)}
        </ThemedText>
        <ThemedText style={[styles.resultsCount, { color: subtextColor }]}>
          {filteredOrders.length} resultado{filteredOrders.length !== 1 ? 's' : ''}
        </ThemedText>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons 
        name={searchQuery ? "search-outline" : "time-outline"} 
        size={64} 
        color={subtextColor} 
      />
      <ThemedText style={[styles.emptyStateTitle, { color: textColor }]}>
        {searchQuery 
          ? 'No se encontraron órdenes'
          : activeFilter === 'all' 
            ? 'No tienes órdenes'
            : `No tienes órdenes ${getFilterLabel(activeFilter).toLowerCase()}`
        }
      </ThemedText>
      <ThemedText style={[styles.emptyStateDescription, { color: subtextColor }]}>
        {searchQuery 
          ? 'Intenta con diferentes términos de búsqueda'
          : activeFilter === 'all'
            ? 'Cuando realices transacciones P2P aparecerán aquí'
            : 'Cambia el filtro o realiza más transacciones'
        }
      </ThemedText>
      {!searchQuery && activeFilter === 'all' && (
        <TouchableOpacity
          style={[styles.exploreButton, { backgroundColor: tintColor }]}
          onPress={() => router.push('/(private)/p2p')}
        >
          <ThemedText style={styles.exploreButtonText}>
            Explorar mercado P2P
          </ThemedText>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}> 
      {/* Header is provided by router */}

      <FlatList
        data={filteredOrders}
        renderItem={renderOrderCard}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={!isLoading ? renderEmptyState : null}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadOrderHistory}
            tintColor={tintColor}
            colors={[tintColor]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          filteredOrders.length === 0 ? styles.emptyContainer : undefined
        }
      />

      {isLoading && filteredOrders.length === 0 && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: textColor }]}>
            Cargando historial...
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
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'center',
  },
  filtersContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  filterButtonCount: {
    fontSize: 10,
    fontWeight: '500',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 16,
  },
  clearSearch: {
    padding: 4,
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
  orderCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 16,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderHeaderLeft: {
    flex: 1,
  },
  orderType: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  orderDate: {
    fontSize: 12,
    fontWeight: '500',
  },
  orderHeaderRight: {
    alignItems: 'flex-end',
  },
  orderId: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: 'monospace',
  },
  orderDetails: {
    marginBottom: 12,
  },
  orderDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderDetailLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  orderDetailValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  orderDetailValueTotal: {
    fontSize: 16,
    fontWeight: '700',
  },
  compactStatusContainer: {
    marginTop: 8,
  },
  compactStatus: {
    marginVertical: 0,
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
  exploreButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  exploreButtonText: {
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