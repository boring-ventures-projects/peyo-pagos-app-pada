import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VirtualAccountActivitySkeleton } from '../../../components/virtual-accounts/VirtualAccountActivitySkeleton';
import { useThemeColor } from '../../../hooks/useThemeColor';
import { useAuthStore } from '../../../store/authStore';
import { useBridgeStore } from '../../../store/bridgeStore';
import { useVirtualAccountStore } from '../../../store/virtualAccountStore';
import { VirtualAccountActivity } from '../../../types/BridgeTypes';

export default function VirtualAccountActivitiesScreen() {
  const router = useRouter();
  const { virtualAccountId } = useLocalSearchParams<{ virtualAccountId: string }>();
  const { user } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const {
    activities,
    isLoadingActivities,
    activitiesError,
    loadVirtualAccountActivities,
    clearActivitiesError,
  } = useVirtualAccountStore();

  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const warningColor = useThemeColor({}, 'warning');

  const [refreshing, setRefreshing] = useState(false);

  // Load activities on mount
  useEffect(() => {
    if (bridgeCustomerId && virtualAccountId && user) {
      // Additional authentication check to prevent API calls during logout
      const { isAuthenticated, user: currentUser } = useAuthStore.getState();
      if (!isAuthenticated || !currentUser) {
        console.log('🏦 User not authenticated, skipping activities load');
        return;
      }
      loadVirtualAccountActivities(bridgeCustomerId, virtualAccountId, { limit: 50 });
    }
  }, [bridgeCustomerId, virtualAccountId, loadVirtualAccountActivities]);

  // Handle refresh
  const handleRefresh = async () => {
    if (!bridgeCustomerId || !virtualAccountId) return;
    
    // Additional authentication check to prevent API calls during logout
    const { isAuthenticated, user: currentUser } = useAuthStore.getState();
    if (!isAuthenticated || !currentUser) {
      console.log('🏦 User not authenticated, skipping activities refresh');
      setRefreshing(false);
      return;
    }
    
    setRefreshing(true);
    await loadVirtualAccountActivities(bridgeCustomerId, virtualAccountId, { limit: 50 });
    setRefreshing(false);
  };

  // Show skeleton loading if initial load
  if (isLoadingActivities && activities.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={[styles.backButtonText, { color: textColor }]}>←</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: textColor }]}>Actividad de Cuenta</Text>
          <View style={styles.placeholder} />
        </View>

        <FlatList
          data={Array(8).fill(null)}
          renderItem={() => <VirtualAccountActivitySkeleton />}
          keyExtractor={(_, index) => `skeleton-${index}`}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>
    );
  }

  const getActivityTypeText = (type: string) => {
    switch (type) {
      case 'credit':
        return 'Crédito';
      case 'debit':
        return 'Débito';
      case 'fee':
        return 'Comisión';
      case 'adjustment':
        return 'Ajuste';
      case 'reversal':
        return 'Reversión';
      default:
        return type;
    }
  };

  const getActivityStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Pendiente';
      case 'completed':
        return 'Completado';
      case 'failed':
        return 'Fallido';
      case 'cancelled':
        return 'Cancelado';
      default:
        return status;
    }
  };

  const getActivityStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return successColor;
      case 'pending':
        return warningColor;
      case 'failed':
      case 'cancelled':
        return errorColor;
      default:
        return subtextColor;
    }
  };

  const formatAmount = (amount: string, currency: string) => {
    const numAmount = parseFloat(amount);
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 3,
    }).format(numAmount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderActivity = ({ item }: { item: VirtualAccountActivity }) => (
    <View style={[styles.activityCard, { backgroundColor: cardColor, borderColor }]}>
      {/* Header */}
      <View style={styles.activityHeader}>
        <View style={styles.activityTypeContainer}>
          <Text style={[styles.activityType, { color: textColor }]}>
            {getActivityTypeText(item.type)}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: getActivityStatusColor(item.status) }]}>
            <Text style={[styles.statusText, { color: 'white' }]}>
              {getActivityStatusText(item.status)}
            </Text>
          </View>
        </View>
        <Text style={[styles.activityAmount, { color: textColor }]}>
          {formatAmount(item.amount, item.currency)}
        </Text>
      </View>

      {/* Details */}
      <View style={styles.activityDetails}>
        {item.description && (
          <Text style={[styles.activityDescription, { color: subtextColor }]}>
            {item.description}
          </Text>
        )}

        {item.reference && (
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: subtextColor }]}>
              Referencia:
            </Text>
            <Text style={[styles.detailValue, { color: textColor }]}>
              {item.reference}
            </Text>
          </View>
        )}

        {item.sourceName && (
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: subtextColor }]}>
              Origen:
            </Text>
            <Text style={[styles.detailValue, { color: textColor }]}>
              {item.sourceName}
            </Text>
          </View>
        )}

        {item.destinationName && (
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: subtextColor }]}>
              Destino:
            </Text>
            <Text style={[styles.detailValue, { color: textColor }]}>
              {item.destinationName}
            </Text>
          </View>
        )}

        {item.fee && parseFloat(item.fee) > 0 && (
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: subtextColor }]}>
              Comisión:
            </Text>
            <Text style={[styles.detailValue, { color: errorColor }]}>
              {formatAmount(item.fee, item.currency)}
            </Text>
          </View>
        )}
      </View>

      {/* Balance Impact */}
      <View style={styles.balanceSection}>
        <View style={styles.balanceRow}>
          <Text style={[styles.balanceLabel, { color: subtextColor }]}>
            Balance antes:
          </Text>
          <Text style={[styles.balanceValue, { color: textColor }]}>
            {formatAmount(item.balanceBefore, item.currency)}
          </Text>
        </View>
        <View style={styles.balanceRow}>
          <Text style={[styles.balanceLabel, { color: subtextColor }]}>
            Balance después:
          </Text>
          <Text style={[styles.balanceValue, { color: textColor }]}>
            {formatAmount(item.balanceAfter, item.currency)}
          </Text>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.activityFooter}>
        <Text style={[styles.activityDate, { color: subtextColor }]}>
          {formatDate(item.bridgeCreatedAt)}
        </Text>
        {item.processedAt && (
          <Text style={[styles.activityDate, { color: subtextColor }]}>
            Procesado: {formatDate(item.processedAt)}
          </Text>
        )}
      </View>

      {/* Error Display */}
      {item.errorMessage && (
        <View style={[styles.errorContainer, { backgroundColor: 'rgba(255, 68, 68, 0.1)' }]}>
          <Text style={[styles.errorText, { color: errorColor }]}>
            Error: {item.errorMessage}
          </Text>
          {item.errorCode && (
            <Text style={[styles.errorCode, { color: subtextColor }]}>
              Código: {item.errorCode}
            </Text>
          )}
        </View>
      )}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Text style={[styles.emptyTitle, { color: textColor }]}>
        No hay actividades
      </Text>
      <Text style={[styles.emptyMessage, { color: subtextColor }]}>
        Esta cuenta virtual aún no tiene transacciones registradas.
      </Text>
    </View>
  );

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <Text style={[styles.headerTitle, { color: textColor }]}>
        Actividad de la Cuenta
      </Text>
      <Text style={[styles.headerSubtitle, { color: subtextColor }]}>
        Historial de transacciones y movimientos
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={[styles.backButtonText, { color: textColor }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: textColor }]}>Actividad</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Content */}
      <FlatList
        data={activities}
        renderItem={renderActivity}
        keyExtractor={(item) => item.bridgeActivityId}
        ListHeaderComponent={activities.length > 0 ? renderHeader : null}
        ListEmptyComponent={renderEmptyState}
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
  listContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContainer: {
    marginBottom: 20,
    marginTop: 16,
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
  activityCard: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  activityTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityType: {
    fontSize: 16,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '500',
  },
  activityAmount: {
    fontSize: 18,
    fontWeight: '700',
  },
  activityDetails: {
    marginBottom: 12,
  },
  activityDescription: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 20,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '400',
  },
  balanceSection: {
    marginBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  balanceLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  balanceValue: {
    fontSize: 12,
    fontWeight: '400',
  },
  activityFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  activityDate: {
    fontSize: 11,
    marginBottom: 2,
  },
  errorContainer: {
    marginTop: 8,
    padding: 8,
    borderRadius: 6,
  },
  errorText: {
    fontSize: 12,
    marginBottom: 2,
  },
  errorCode: {
    fontSize: 10,
    fontStyle: 'italic',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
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
  },
}); 