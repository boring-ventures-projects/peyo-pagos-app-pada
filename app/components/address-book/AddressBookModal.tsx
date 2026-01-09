import { ThemedText } from "@/app/components/ThemedText";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { 
  AddressBookEntry,
  AddressBookNetwork, 
  addressBookService, 
  AddressBookFilters 
} from "@/app/services/addressBookService";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AddAddressModal from "./AddAddressModal";

interface AddressBookModalProps {
  visible: boolean;
  onClose: () => void;
  profileId: string;
  onSelectAddress?: (address: AddressBookEntry) => void;
  selectionMode?: boolean;
}

const NETWORK_CONFIGS: Record<AddressBookNetwork, { 
  name: string; 
  icon: string; 
  color: string;
}> = {
  stellar: {
    name: "Stellar",
    icon: "✦",
    color: "#14C6FF",
  },
  polygon: {
    name: "Polygon",
    icon: "⬟",
    color: "#8247E5",
  },
  ethereum: {
    name: "Ethereum",
    icon: "Ξ",
    color: "#627EEA",
  },
  arbitrum: {
    name: "Arbitrum",
    icon: "⟠",
    color: "#28A0F0",
  },
  base: {
    name: "Base",
    icon: "🔵",
    color: "#0052FF",
  },
};

export default function AddressBookModal({
  visible,
  onClose,
  profileId,
  onSelectAddress,
  selectionMode = false,
}: AddressBookModalProps) {
  const [addresses, setAddresses] = useState<AddressBookEntry[]>([]);
  const [filteredAddresses, setFilteredAddresses] = useState<AddressBookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNetworkFilter, setSelectedNetworkFilter] = useState<AddressBookNetwork | 'all'>('all');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showAddAddressModal, setShowAddAddressModal] = useState(false);
  const [networkStats, setNetworkStats] = useState<Partial<Record<AddressBookNetwork, number>>>({});

  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const backgroundColor = useThemeColor({}, "background");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");

  const loadAddresses = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    
    try {
      // Load all addresses without server-side filtering to avoid conflicts with local filtering
      const [addressesResult, statsResult] = await Promise.all([
        addressBookService.getAddressBook(profileId),
        addressBookService.getNetworkStats(profileId)
      ]);

      if (addressesResult.success) {
        setAddresses(addressesResult.data || []);
      } else {
        Alert.alert("Error", "No se pudieron cargar las direcciones");
      }

      if (statsResult.success) {
        setNetworkStats(statsResult.data || {});
      }
    } catch (error) {
      console.error('Error loading addresses:', error);
      Alert.alert("Error", "Ocurrió un error al cargar las direcciones");
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [profileId]);

  // Apply filters locally for better performance
  useEffect(() => {
    let filtered = addresses;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(addr => 
        addr.name.toLowerCase().includes(query) ||
        addr.address.toLowerCase().includes(query) ||
        (addr.tag && addr.tag.toLowerCase().includes(query)) ||
        (addr.description && addr.description.toLowerCase().includes(query))
      );
    }

    if (selectedNetworkFilter !== 'all') {
      filtered = filtered.filter(addr => addr.network === selectedNetworkFilter);
    }

    if (showFavoritesOnly) {
      filtered = filtered.filter(addr => addr.is_favorite);
    }

    setFilteredAddresses(filtered);
  }, [addresses, searchQuery, selectedNetworkFilter, showFavoritesOnly]);

  useEffect(() => {
    if (visible) {
      loadAddresses();
    }
  }, [visible, loadAddresses]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAddresses(false);
    setRefreshing(false);
  }, [loadAddresses]);

  const handleToggleFavorite = useCallback(async (address: AddressBookEntry) => {
    try {
      const result = await addressBookService.toggleFavorite(address.id, !address.is_favorite);
      
      if (result.success) {
        // Update local state
        setAddresses(prev => prev.map(addr => 
          addr.id === address.id ? { ...addr, is_favorite: !addr.is_favorite } : addr
        ));
      } else {
        Alert.alert("Error", "No se pudo actualizar la dirección");
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert("Error", "Ocurrió un error inesperado");
    }
  }, []);

  const handleDeleteAddress = useCallback((address: AddressBookEntry) => {
    Alert.alert(
      "Eliminar dirección",
      `¿Estás seguro de que quieres eliminar "${address.name}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              const result = await addressBookService.deleteAddressBookEntry(address.id);
              
              if (result.success) {
                setAddresses(prev => prev.filter(addr => addr.id !== address.id));
              } else {
                Alert.alert("Error", "No se pudo eliminar la dirección");
              }
            } catch (error) {
              console.error('Error deleting address:', error);
              Alert.alert("Error", "Ocurrió un error inesperado");
            }
          }
        }
      ]
    );
  }, []);

  const handleSelectAddress = useCallback(async (address: AddressBookEntry) => {
    if (onSelectAddress) {
      // Increment usage count
      await addressBookService.incrementUsage(address.id);
      onSelectAddress(address);
    }
    onClose();
  }, [onSelectAddress, onClose]);

  const formatAddress = (address: string) => {
    if (address.length > 20) {
      return `${address.slice(0, 8)}...${address.slice(-8)}`;
    }
    return address;
  };

  const getNetworkCount = (network: AddressBookNetwork) => {
    return networkStats[network] || 0;
  };

  const renderAddressItem = useCallback(({ item }: { item: AddressBookEntry }) => {
    const networkConfig = NETWORK_CONFIGS[item.network];
    
    return (
      <TouchableOpacity
        style={[styles.addressCard, { backgroundColor: cardColor, borderColor }]}
        onPress={() => selectionMode ? handleSelectAddress(item) : undefined}
        activeOpacity={selectionMode ? 0.7 : 1}
      >
        <View style={styles.addressHeader}>
          <View style={styles.addressInfo}>
            <View style={styles.networkBadge}>
              <View
                style={[
                  styles.networkIcon,
                  { backgroundColor: networkConfig.color + '20' }
                ]}
              >
                <ThemedText style={[styles.networkIconText, { color: networkConfig.color }]}>
                  {networkConfig.icon}
                </ThemedText>
              </View>
              <ThemedText style={[styles.networkText, { color: networkConfig.color }]}>
                {networkConfig.name}
              </ThemedText>
            </View>
            
            <View style={styles.addressDetails}>
              <View style={styles.nameRow}>
                <ThemedText style={styles.addressName} numberOfLines={1}>
                  {item.name}
                </ThemedText>
                {item.is_favorite && (
                  <Ionicons name="heart" size={16} color={errorColor} />
                )}
              </View>
              
              <ThemedText style={[styles.addressValue, { color: subtextColor }]} numberOfLines={1}>
                {formatAddress(item.address)}
              </ThemedText>
              
              {(item.tag || item.memo) && (
                <View style={styles.tagsRow}>
                  {item.tag && (
                    <View style={[styles.tag, { backgroundColor: tintColor + '15' }]}>
                      <ThemedText style={[styles.tagText, { color: tintColor }]}>
                        {item.tag}
                      </ThemedText>
                    </View>
                  )}
                  {item.memo && (
                    <View style={[styles.tag, { backgroundColor: networkConfig.color + '15' }]}>
                      <ThemedText style={[styles.tagText, { color: networkConfig.color }]}>
                        Memo: {item.memo}
                      </ThemedText>
                    </View>
                  )}
                </View>
              )}
              
              {item.usage_count > 0 && (
                <ThemedText style={[styles.usageText, { color: subtextColor }]}>
                  Usado {item.usage_count} {item.usage_count === 1 ? 'vez' : 'veces'}
                </ThemedText>
              )}
            </View>
          </View>
          
          {!selectionMode && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: cardColor }]}
                onPress={() => handleToggleFavorite(item)}
              >
                <Ionicons 
                  name={item.is_favorite ? "heart" : "heart-outline"} 
                  size={20} 
                  color={item.is_favorite ? errorColor : subtextColor} 
                />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: cardColor }]}
                onPress={() => handleDeleteAddress(item)}
              >
                <Ionicons name="trash-outline" size={20} color={errorColor} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }, [selectionMode, cardColor, borderColor, errorColor, subtextColor, tintColor, handleSelectAddress, handleToggleFavorite, handleDeleteAddress]);

  const renderEmptyState = useCallback(() => (
    <View style={styles.emptyContainer}>
      <Ionicons name="wallet-outline" size={64} color={subtextColor} />
      <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
        {searchQuery.trim() || selectedNetworkFilter !== 'all' || showFavoritesOnly
          ? "No se encontraron direcciones"
          : "No tienes direcciones guardadas"
        }
      </ThemedText>
      <ThemedText style={[styles.emptySubtitle, { color: subtextColor }]}>
        {searchQuery.trim() || selectedNetworkFilter !== 'all' || showFavoritesOnly
          ? "Intenta cambiar los filtros de búsqueda"
          : "Agrega tu primera dirección para comenzar"
        }
      </ThemedText>
      {!searchQuery.trim() && selectedNetworkFilter === 'all' && !showFavoritesOnly && (
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: tintColor }]}
          onPress={() => setShowAddAddressModal(true)}
        >
          <Ionicons name="add" size={20} color="white" />
          <ThemedText style={[styles.addButtonText, { color: 'white' }]}>
            Agregar Dirección
          </ThemedText>
        </TouchableOpacity>
      )}
    </View>
  ), [searchQuery, selectedNetworkFilter, showFavoritesOnly, subtextColor, textColor, tintColor]);

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={onClose}
      >
        <SafeAreaView style={[styles.container, { backgroundColor }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: borderColor }]}>
            <TouchableOpacity
              style={[styles.headerButton, { backgroundColor: cardColor }]}
              onPress={onClose}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
            
            <ThemedText style={styles.headerTitle}>
              {selectionMode ? "Seleccionar Dirección" : "Libro de Direcciones"}
            </ThemedText>
            
            {!selectionMode && (
              <TouchableOpacity
                style={[styles.headerButton, { backgroundColor: cardColor }]}
                onPress={() => setShowAddAddressModal(true)}
              >
                <Ionicons name="add" size={24} color={tintColor} />
              </TouchableOpacity>
            )}
          </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <View style={[styles.searchInput, { backgroundColor: cardColor, borderColor }]}>
              <Ionicons name="search" size={20} color={subtextColor} />
              <TextInput
                style={[styles.searchText, { color: textColor }]}
                placeholder="Buscar direcciones..."
                placeholderTextColor={subtextColor}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons name="close-circle" size={20} color={subtextColor} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Filters */}
          <View style={styles.filtersContainer}>
            {/* Network Filter */}
            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: selectedNetworkFilter === 'all' ? tintColor + '15' : cardColor,
                    borderColor: selectedNetworkFilter === 'all' ? tintColor : borderColor,
                  }
                ]}
                onPress={() => setSelectedNetworkFilter('all')}
              >
                <ThemedText
                  style={[
                    styles.filterText,
                    { color: selectedNetworkFilter === 'all' ? tintColor : textColor }
                  ]}
                >
                  Todas ({addresses.length})
                </ThemedText>
              </TouchableOpacity>
              
              {(Object.keys(NETWORK_CONFIGS) as AddressBookNetwork[]).map((network) => {
                const config = NETWORK_CONFIGS[network];
                const count = getNetworkCount(network);
                const isSelected = selectedNetworkFilter === network;
                
                if (count === 0) return null;
                
                return (
                  <TouchableOpacity
                    key={network}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: isSelected ? config.color + '15' : cardColor,
                        borderColor: isSelected ? config.color : borderColor,
                      }
                    ]}
                    onPress={() => setSelectedNetworkFilter(network)}
                  >
                    <ThemedText style={[styles.filterIcon, { color: config.color }]}>
                      {config.icon}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.filterText,
                        { color: isSelected ? config.color : textColor }
                      ]}
                    >
                      {config.name} ({count})
                    </ThemedText>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Favorites Filter */}
            <TouchableOpacity
              style={styles.favoritesFilter}
              onPress={() => setShowFavoritesOnly(!showFavoritesOnly)}
            >
              <Ionicons 
                name={showFavoritesOnly ? "heart" : "heart-outline"} 
                size={16} 
                color={showFavoritesOnly ? errorColor : subtextColor} 
              />
              <ThemedText
                style={[
                  styles.filterText,
                  { color: showFavoritesOnly ? errorColor : subtextColor }
                ]}
              >
                Solo favoritas
              </ThemedText>
            </TouchableOpacity>
          </View>

          {/* Address List */}
          <FlatList
            data={filteredAddresses}
            keyExtractor={(item) => item.id}
            renderItem={renderAddressItem}
            contentContainerStyle={[
              styles.listContainer,
              filteredAddresses.length === 0 && styles.emptyListContainer
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
            }
            ListEmptyComponent={!loading ? renderEmptyState : null}
          />
        </SafeAreaView>
      </Modal>

      {/* Add Address Modal */}
      <AddAddressModal
        visible={showAddAddressModal}
        onClose={() => setShowAddAddressModal(false)}
        onAddressAdded={() => {
          setShowAddAddressModal(false);
          loadAddresses();
        }}
        profileId={profileId}
      />
    </>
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
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  searchText: {
    flex: 1,
    fontSize: 16,
  },
  filtersContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  filterIcon: {
    fontSize: 12,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '500',
  },
  favoritesFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listContainer: {
    padding: 16,
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  addressCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  addressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  addressInfo: {
    flex: 1,
  },
  networkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  networkIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  networkIconText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  networkText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addressDetails: {
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addressName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  addressValue: {
    fontSize: 14,
    fontFamily: 'monospace',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '500',
  },
  usageText: {
    fontSize: 10,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});