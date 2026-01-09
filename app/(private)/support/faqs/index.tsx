/**
 * FAQ List Screen
 *
 * Displays FAQs with search functionality and category filtering.
 * Uses FAQItem component for expandable accordion-style display.
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useSupportStore } from '@/app/store/supportStore';
import { FAQItem } from '@/app/components/support/FAQItem';
import type { FAQ, FAQCategoryFilter } from '@/app/types/SupportTypes';

export default function FAQListScreen() {
  const {
    faqCategories,
    allFAQs,
    loading,
    error,
    fetchFAQs,
    searchFAQs,
    filterFAQsByCategory,
  } = useSupportStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [displayedFAQs, setDisplayedFAQs] = useState<FAQ[]>([]);

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Load FAQs on mount
  useFocusEffect(
    useCallback(() => {
      fetchFAQs();
    }, [fetchFAQs])
  );

  // Update displayed FAQs based on search and category filter
  useEffect(() => {
    let faqs = allFAQs;

    // Apply category filter
    if (selectedCategory !== 'all') {
      console.log('🔍 FAQ Filter: Filtering by category:', selectedCategory);
      console.log('🔍 FAQ Filter: Total FAQs before filter:', allFAQs.length);
      faqs = filterFAQsByCategory(selectedCategory);
      console.log('🔍 FAQ Filter: FAQs after category filter:', faqs.length);
    }

    // Apply search filter
    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase();
      faqs = faqs.filter(
        (faq) =>
          faq.question.toLowerCase().includes(lowerQuery) ||
          faq.answer.toLowerCase().includes(lowerQuery)
      );
    }

    setDisplayedFAQs(faqs);
  }, [searchQuery, selectedCategory, allFAQs, filterFAQsByCategory]);

  // Build category filter options
  const categoryFilters: FAQCategoryFilter[] = [
    { id: 'all', name: 'Todos' },
    ...faqCategories.map((cat) => ({ id: cat.id, name: cat.name })),
  ];

  // Handle pull-to-refresh
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFAQs(true); // Force refresh
    setRefreshing(false);
  }, [fetchFAQs]);

  // Loading state
  if (loading && allFAQs.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={primaryColor} />
          <ThemedText style={styles.loadingText}>Cargando preguntas frecuentes...</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error && allFAQs.length === 0) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color="#EF4444" />
          <ThemedText style={styles.errorTitle}>Error al cargar FAQs</ThemedText>
          <ThemedText style={[styles.errorMessage, { color: subtitleColor }]}>{error}</ThemedText>
          <TouchableOpacity style={[styles.retryButton, { backgroundColor: primaryColor }]} onPress={() => fetchFAQs()}>
            <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <ThemedText style={styles.headerTitle}>Preguntas Frecuentes</ThemedText>
            <ThemedText style={[styles.headerSubtitle, { color: subtitleColor }]}>
              {displayedFAQs.length} {displayedFAQs.length === 1 ? 'pregunta' : 'preguntas'}
            </ThemedText>
          </View>
        </View>

        {/* Search Bar */}
        <View style={[styles.searchContainer, { backgroundColor: cardBackground, borderColor }]}>
          <Ionicons name="search" size={20} color={subtitleColor} />
          <TextInput
            style={[styles.searchInput, { color: textColor }]}
            placeholder="Buscar preguntas..."
            placeholderTextColor={subtitleColor}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={subtitleColor} />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesContainer}>
          {categoryFilters.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryChip,
                {
                  backgroundColor: selectedCategory === category.id ? primaryColor : cardBackground,
                  borderColor: selectedCategory === category.id ? primaryColor : borderColor,
                },
              ]}
              onPress={() => setSelectedCategory(category.id)}
            >
              <ThemedText
                style={[
                  styles.categoryChipText,
                  { color: selectedCategory === category.id ? '#FFFFFF' : textColor },
                ]}
              >
                {category.name}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* FAQ List */}
        <ScrollView
          style={styles.faqList}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primaryColor} />}
        >
          {displayedFAQs.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="search" size={64} color={subtitleColor} />
              <ThemedText style={styles.emptyTitle}>No se encontraron preguntas</ThemedText>
              <ThemedText style={[styles.emptyMessage, { color: subtitleColor }]}>
                {searchQuery ? 'Intenta con otros términos de búsqueda' : 'Aún no hay preguntas frecuentes disponibles'}
              </ThemedText>
            </View>
          ) : (
            <View style={styles.faqContainer}>
              {displayedFAQs.map((faq) => (
                <FAQItem key={faq.id} faq={faq} />
              ))}
            </View>
          )}

          {/* Help Section */}
          {displayedFAQs.length > 0 && (
            <View style={[styles.helpSection, { backgroundColor: cardBackground, borderColor }]}>
              <ThemedText style={styles.helpTitle}>¿No encontraste lo que buscabas?</ThemedText>
              <ThemedText style={[styles.helpMessage, { color: subtitleColor }]}>
                Nuestro equipo de soporte está aquí para ayudarte
              </ThemedText>
              <TouchableOpacity
                style={[styles.helpButton, { backgroundColor: primaryColor }]}
                onPress={() => router.push('/(private)/support' as any)}
              >
                <Ionicons name="chatbubbles" size={20} color="#FFFFFF" />
                <ThemedText style={styles.helpButtonText}>Crear Ticket de Soporte</ThemedText>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  categoriesContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    maxHeight: 60, // Limit height to prevent taking too much screen space
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  categoryChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  faqList: {
    flex: 1,
  },
  faqContainer: {
    padding: 16,
    gap: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  errorMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  emptyMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  helpSection: {
    margin: 16,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 12,
  },
  helpTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  helpMessage: {
    fontSize: 14,
    textAlign: 'center',
  },
  helpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  helpButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
