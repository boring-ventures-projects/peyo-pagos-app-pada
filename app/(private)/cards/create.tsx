import { BackButton, CardCreation } from '@/app/components/cards';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { moonService } from '@/app/services/moonService';
import { MoonCardProduct } from '@/app/types/Card';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function CreateCardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    cardProductId?: string;
    cardProductName?: string;
  }>();
  
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  
  const [moonProduct, setMoonProduct] = useState<MoonCardProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Fetch Moon Reloadable Prepaid Visa Card product
  useEffect(() => {
    const fetchMoonProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const result = await moonService.getCardProducts(10);
        
        if (result.success && result.data?.card_products) {
          // Find the Moon Reloadable Prepaid Visa Card specifically
          const reloadableCard = result.data.card_products.find(
            (product) => product.name === "Moon Reloadable Prepaid Visa® Card"
          );
          
          if (reloadableCard) {
            setMoonProduct(reloadableCard);
          } else {
            // Fallback to first product if specific one not found
            setMoonProduct(result.data.card_products[0]);
          }
        } else {
          setError(result.error || 'No se pudieron cargar los productos de tarjetas');
        }
      } catch (err) {
        setError('Error al cargar información de la tarjeta');
        console.error('Error fetching Moon products:', err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchMoonProduct();
  }, []);
  
  // Use fetched product or fallback to params/defaults
  const cardProductId = moonProduct?.id || params.cardProductId || process.env.EXPO_PUBLIC_MOON_CARD_PRODUCT_ID || '';
  const cardProductName = moonProduct?.name || params.cardProductName || 'Tarjeta Visa Recargable';

  const handleCardCreated = (cardId: string) => {
    // Navigate to the new card details and close the modal
    router.dismiss();
    router.push(`/(private)/cards/${cardId}` as any);
  };

  const handleGoBack = () => {
    router.dismiss(); // Use dismiss for modal navigation
  };

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
          <BackButton 
            title="Cancelar" 
            onPress={handleGoBack}
            style={styles.backButton}
          />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Cargando información de la tarjeta...
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }
  
  if (error) {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
          <BackButton 
            title="Cancelar" 
            onPress={handleGoBack}
            style={styles.backButton}
          />
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={48} color={tintColor} />
            <ThemedText style={[styles.errorTitle, { color: textColor }]}>
              Error al cargar
            </ThemedText>
            <ThemedText style={[styles.errorText, { color: subtextColor }]}>
              {error}
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <BackButton 
          title="Cancelar" 
          onPress={handleGoBack}
          style={styles.backButton}
        />
        
        <CardCreation 
          onCardCreated={handleCardCreated} 
          style={styles.cardCreation}
          cardProductId={cardProductId}
          cardProductName={cardProductName}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 20,
  },
  backButton: {
    marginTop: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
  },
  productHeader: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 12,
  },
  productIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productName: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  productDetails: {
    gap: 8,
    alignItems: 'center',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLabel: {
    fontSize: 14,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  cardCreation: {
    flex: 1,
    justifyContent: 'center',
    alignSelf: 'center',
  },
}); 