import { useThemeColor } from '@/app/hooks/useThemeColor';
import { Ionicons } from '@expo/vector-icons';
import React, { useState, useMemo } from 'react';
import {
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
  FlatList,
  TextInput,
  Animated
} from 'react-native';
import { ThemedText } from '../ThemedText';

interface DropdownItem {
  label: string;
  value: string | number;
}

interface DropdownSelectorProps {
  items: DropdownItem[];
  selectedValue: string | number;
  onValueChange: (value: string | number) => void;
  label: string;
  enabled?: boolean;
  searchable?: boolean;
}

const DropdownSelector: React.FC<DropdownSelectorProps> = ({
  items,
  selectedValue,
  onValueChange,
  label,
  enabled = true,
  searchable = true,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scaleValue] = useState(new Animated.Value(1));

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const textSecondaryColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Filter items based on search query
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) {
      return items;
    }
    const query = searchQuery.toLowerCase();
    return items.filter(item =>
      item.label.toLowerCase().includes(query)
    );
  }, [searchQuery, items]);

  // Determine if search should be shown (more than 5 items)
  const showSearch = searchable && items.length > 5;

  const openModal = () => {
    if (enabled) {
      setShowModal(true);
      // Animate button press
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 0.95,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
    }
  };

  const handleSelect = (value: string | number) => {
    onValueChange(value);
    setShowModal(false);
    setSearchQuery('');
  };

  const handleModalClose = () => {
    setShowModal(false);
    setSearchQuery('');
  };

  const getSelectedLabel = () => {
    const selectedItem = items.find(item => item.value === selectedValue);
    return selectedItem ? selectedItem.label : `Selecciona ${label.toLowerCase()}`;
  };

  return (
    <View style={styles.container}>
      <ThemedText style={styles.label}>{label}</ThemedText>
      <Animated.View style={{ transform: [{ scale: scaleValue }] }}>
        <TouchableOpacity
          onPress={openModal}
          disabled={!enabled}
          style={[
            styles.inputContainer,
            {
              borderColor: enabled ? borderColor : '#E5E5E5',
              backgroundColor: cardColor,
              opacity: enabled ? 1 : 0.6
            }
          ]}
          activeOpacity={0.7}
        >
          <View style={styles.inputContent}>
            <Ionicons
              name="list-outline"
              size={20}
              color={selectedValue ? primaryColor : textSecondaryColor}
              style={styles.leadingIcon}
            />
            <ThemedText
              style={[
                styles.inputText,
                { color: selectedValue ? textColor : textSecondaryColor }
              ]}
              numberOfLines={1}
            >
              {getSelectedLabel()}
            </ThemedText>
          </View>
          <Ionicons
            name="chevron-down"
            size={20}
            color={textSecondaryColor}
          />
        </TouchableOpacity>
      </Animated.View>

      <Modal
        animationType="slide"
        transparent={false}
        visible={showModal}
        onRequestClose={handleModalClose}
      >
        <View style={[styles.modalContainer, { backgroundColor }]}>
          {/* Header */}
          <View style={[styles.modalHeader, { borderBottomColor: borderColor }]}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleModalClose}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
            <ThemedText style={styles.modalTitle}>{label}</ThemedText>
            <View style={styles.placeholder} />
          </View>

          {/* Search Input (conditional) */}
          {showSearch && (
            <View style={[styles.searchContainer, { borderColor }]}>
              <Ionicons name="search" size={20} color={textSecondaryColor} />
              <TextInput
                style={[styles.searchInput, { color: textColor }]}
                placeholder="Buscar..."
                placeholderTextColor={textSecondaryColor}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color={textSecondaryColor} />
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Items List */}
          <FlatList
            data={filteredItems}
            keyExtractor={(item) => String(item.value)}
            style={styles.itemsList}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.item,
                  selectedValue === item.value && {
                    backgroundColor: primaryColor + '15',
                    borderLeftWidth: 3,
                    borderLeftColor: primaryColor,
                  },
                ]}
                onPress={() => handleSelect(item.value)}
                activeOpacity={0.7}
              >
                <View style={styles.itemContent}>
                  <ThemedText
                    style={[
                      styles.itemText,
                      selectedValue === item.value && {
                        fontWeight: '600',
                        color: primaryColor,
                      }
                    ]}
                    numberOfLines={2}
                  >
                    {item.label}
                  </ThemedText>
                </View>
                {selectedValue === item.value && (
                  <Ionicons name="checkmark-circle" size={24} color={primaryColor} />
                )}
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => (
              <View style={[styles.separator, { backgroundColor: borderColor }]} />
            )}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Ionicons name="search-outline" size={48} color={textSecondaryColor} />
                <ThemedText style={[styles.emptyText, { color: textSecondaryColor }]}>
                  No se encontraron resultados
                </ThemedText>
              </View>
            )}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: '100%',
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
    fontWeight: '500',
  },
  inputContainer: {
    height: 56,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  leadingIcon: {
    marginRight: 12,
  },
  inputText: {
    fontSize: 16,
    flex: 1,
  },
  modalContainer: {
    flex: 1,
    paddingTop: 50,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 34,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 15,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    padding: 0,
  },
  itemsList: {
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    minHeight: 60,
  },
  itemContent: {
    flex: 1,
    marginRight: 12,
  },
  itemText: {
    fontSize: 16,
    lineHeight: 22,
  },
  separator: {
    height: 1,
    marginLeft: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
  },
});

export default DropdownSelector;
