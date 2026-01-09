import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { walletService } from '@/app/services/walletService';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const WALLET_COLORS = [
  { name: 'Índigo', value: '#6366F1' },
  { name: 'Azul', value: '#3B82F6' },
  { name: 'Cyan', value: '#06B6D4' },
  { name: 'Verde', value: '#10B981' },
  { name: 'Amarillo', value: '#F59E0B' },
  { name: 'Naranja', value: '#F97316' },
  { name: 'Rojo', value: '#EF4444' },
  { name: 'Rosa', value: '#EC4899' },
  { name: 'Púrpura', value: '#A855F7' },
];

export default function WalletCustomizationScreen() {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();

  // Fixed Peyo logo
  const logoAsset = require('@/assets/images/icon-dark.png');

  // Generate default wallet name
  const defaultWalletName = profile?.first_name
    ? `Billetera de ${profile.first_name}`
    : profile?.user_tag
    ? `Billetera de ${profile.user_tag}`
    : 'Mi Billetera Principal';

  const [walletName, setWalletName] = useState(defaultWalletName);
  const [selectedColor, setSelectedColor] = useState(WALLET_COLORS[0].value);
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateWallet = async () => {
    if (!walletName.trim()) {
      Alert.alert('Error', 'Por favor, ingresa un nombre para tu billetera');
      return;
    }

    if (!bridgeCustomerId) {
      Alert.alert('Error', 'No se encontró información de cliente. Por favor, intenta de nuevo.');
      console.error('❌ No bridgeCustomerId found for wallet creation');
      return;
    }

    setIsCreating(true);

    try {
      console.log('💳 Creating wallet with customization...');
      console.log('  - Name:', walletName);
      console.log('  - Color:', selectedColor);
      console.log('  - Bridge Customer ID:', bridgeCustomerId);

      const result = await walletService.createWallet({
        customer_id: bridgeCustomerId,
        chain: 'solana',
        currency: 'usdc',
        walletTag: 'general_use',
        firstWallet: true,
        wallet_name: walletName,
        wallet_color: selectedColor,
      });

      if (result.success && result.data) {
        console.log('✅ Wallet created successfully:', result.data);

        // Show success message and navigate to home
        setTimeout(() => {
          router.replace('/(private)/home');
        }, 500);
      } else {
        throw new Error(result.error || 'Error creating wallet');
      }
    } catch (error) {
      console.error('💥 Error creating wallet:', error);
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';

      Alert.alert(
        'Error al Crear Billetera',
        `${errorMessage}\n\n¿Deseas reintentar?`,
        [
          { text: 'Reintentar', onPress: () => handleCreateWallet() },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor: '#1A2B42' }]}>
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <Image source={logoAsset} style={styles.logo} />
      </SafeAreaView>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="wallet" size={64} color="#FFFFFF" />
          </View>
          <ThemedText type="title" style={styles.title}>
            Personaliza tu Billetera
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Dale un toque personal a tu primera billetera
          </ThemedText>
        </View>

        {/* Wallet Name Input */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>Nombre de la Billetera</ThemedText>
          <TextInput
            style={styles.input}
            value={walletName}
            onChangeText={setWalletName}
            placeholder="Mi Billetera Principal"
            placeholderTextColor="#9CA3AF"
            maxLength={50}
            editable={!isCreating}
          />
          <ThemedText style={styles.helperText}>
            Máximo 50 caracteres
          </ThemedText>
        </View>

        {/* Color Selection */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>Color</ThemedText>
          <View style={styles.colorsGrid}>
            {WALLET_COLORS.map((color) => (
              <TouchableOpacity
                key={color.value}
                style={[
                  styles.colorOption,
                  { backgroundColor: color.value },
                  selectedColor === color.value && styles.colorOptionSelected,
                ]}
                onPress={() => !isCreating && setSelectedColor(color.value)}
                disabled={isCreating}
              >
                {selectedColor === color.value && (
                  <Ionicons name="checkmark" size={24} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Preview Card */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>Vista Previa</ThemedText>
          <View style={[styles.previewCard, { backgroundColor: selectedColor }]}>
            <View style={styles.previewHeader}>
              <Ionicons name="wallet" size={32} color="#FFFFFF" />
              <View style={styles.previewBalance}>
                <ThemedText style={styles.previewBalanceLabel}>Balance</ThemedText>
                <ThemedText style={styles.previewBalanceValue}>$0.00</ThemedText>
              </View>
            </View>
            <ThemedText style={styles.previewWalletName}>
              {walletName || 'Mi Billetera'}
            </ThemedText>
            <ThemedText style={styles.previewChain}>Solana • USDC</ThemedText>
          </View>
        </View>
      </ScrollView>

      {/* Create Button */}
      <View style={styles.buttonContainer}>
        {isCreating ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <ThemedText style={styles.loadingText}>
              Creando tu billetera...
            </ThemedText>
          </View>
        ) : (
          <ThemedButton
            title="Crear Mi Billetera"
            type="primary"
            size="large"
            onPress={handleCreateWallet}
            style={styles.button}
          />
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 20,
  },
  logo: {
    width: 120,
    height: 24,
    resizeMode: 'contain',
    tintColor: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.9,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  section: {
    marginBottom: 32,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#FFFFFF',
  },
  helperText: {
    fontSize: 12,
    marginTop: 8,
    opacity: 0.7,
    color: '#FFFFFF',
  },
  colorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  colorOption: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorOptionSelected: {
    borderColor: '#FFFFFF',
  },
  previewCard: {
    borderRadius: 16,
    padding: 20,
    minHeight: 160,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  previewBalance: {
    alignItems: 'flex-end',
  },
  previewBalanceLabel: {
    fontSize: 12,
    opacity: 0.9,
    marginBottom: 4,
    color: '#FFFFFF',
  },
  previewBalanceValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  previewWalletName: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
    color: '#FFFFFF',
  },
  previewChain: {
    fontSize: 14,
    opacity: 0.8,
    color: '#FFFFFF',
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  button: {
    backgroundColor: '#4A90E2',
    borderRadius: 25,
    paddingVertical: 16,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#FFFFFF',
  },
});
