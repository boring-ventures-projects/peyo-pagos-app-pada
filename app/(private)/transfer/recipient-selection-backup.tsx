import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/app/components/ThemedView';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedButton } from '@/app/components/ThemedButton';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useTransferNavigation } from '@/app/hooks/useTransferNavigation';
import { useTransferStore } from '@/app/store/transferStore';
import { TransferRecipient, BridgePaymentRail } from '@/app/types/TransferTypes';
import { cryptoTransferService } from '@/app/services/cryptoTransferService';

export default function RecipientSelectionScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showExternalAddress, setShowExternalAddress] = useState(false);
  const [externalAddress, setExternalAddress] = useState('');
  const [selectedPaymentRail, setSelectedPaymentRail] = useState<BridgePaymentRail>('ethereum');
  const [memo, setMemo] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { navigateToTransferAmount } = useTransferNavigation();
  const {
    savedRecipients,
    recentRecipients,
    isLoadingRecipients,
    isValidatingAddress,
    addressValidation,
    loadSavedRecipients,
    validateAddress,
    clearAddressValidation,
  } = useTransferStore();

  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const backgroundColor = useThemeColor({}, 'background');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');

  // Load recipients on mount
  useEffect(() => {
    loadSavedRecipients();
  }, [loadSavedRecipients]);

  // Get supported payment rails
  const supportedRails = cryptoTransferService.getSupportedPaymentRails();

  // Filter recipients based on search query
  const filteredSavedRecipients = savedRecipients.filter(recipient =>
    recipient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    recipient.address?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredRecentRecipients = recentRecipients.filter(recipient =>
    recipient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    recipient.address?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Handle refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadSavedRecipients();
    } catch (error) {
      console.error('Error refreshing recipients:', error);
    } finally {
      setRefreshing(false);
    }
  }, [loadSavedRecipients]);

  // Handle recipient selection
  const handleRecipientSelect = useCallback((recipient: TransferRecipient) => {
    navigateToTransferAmount(recipient);
  }, [navigateToTransferAmount]);

  // Handle external address validation
  const handleValidateAddress = useCallback(async () => {
    if (!externalAddress.trim()) {
      Alert.alert('Error', 'Por favor ingrese una dirección');
      return;
    }

    clearAddressValidation();
    const isValid = await validateAddress(externalAddress.trim(), selectedPaymentRail);

    if (isValid && addressValidation?.valid) {
      // Create external recipient
      const externalRecipient: TransferRecipient = {
        id: externalAddress.trim(),
        name: `Wallet Externa (${externalAddress.slice(0, 8)}...)`,
        type: 'external_address',
        address: externalAddress.trim(),
        paymentRail: selectedPaymentRail,
        memo: memo.trim() || undefined,
        isVerified: false,
        lastUsed: new Date().toISOString(),
      };

      navigateToTransferAmount(externalRecipient);
    } else {
      const errors = addressValidation?.errors || ['Dirección inválida'];
      Alert.alert('Dirección Inválida', errors.join(', '));
    }
  }, [externalAddress, selectedPaymentRail, memo, validateAddress, addressValidation, clearAddressValidation, navigateToTransferAmount]);

  // Check if selected payment rail supports memo
  const selectedRailInfo = supportedRails.find(rail => rail.rail === selectedPaymentRail);
  const memoSupported = selectedRailInfo?.memoSupported || false;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tintColor}
            />
          }
        >
          {/* Search */}
          <View style={[styles.searchContainer, { borderColor }]}>
            <Ionicons name="search" size={20} color={subtextColor} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, { color: textColor }]}
              placeholder="Buscar destinatarios..."
              placeholderTextColor={subtextColor}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color={subtextColor} />
              </TouchableOpacity>
            )}
          </View>

          {/* External Address Option */}
          <View style={[styles.externalAddressCard, { backgroundColor: cardColor, borderColor }]}>
            <TouchableOpacity
              style={styles.externalAddressButton}
              onPress={() => setShowExternalAddress(!showExternalAddress)}
              activeOpacity={0.7}
            >
              <View style={[styles.externalAddressIconContainer, { backgroundColor: tintColor + '20' }]}>
                <Ionicons
                  name="wallet-outline"
                  size={24}
                  color={tintColor}
                />
              </View>
              <View style={styles.externalAddressContent}>
                <ThemedText style={styles.externalAddressTitle}>
                  Enviar a dirección externa
                </ThemedText>
                <ThemedText style={[styles.externalAddressSubtitle, { color: subtextColor }]}>
                  Wallet externa en blockchain
                </ThemedText>
              </View>
              <Ionicons
                name={showExternalAddress ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={subtextColor}
              />
            </TouchableOpacity>
          </View>

          {/* External Address Form */}
          {showExternalAddress && (
            <View style={[styles.externalAddressForm, { backgroundColor: cardColor, borderColor }]}>
              {/* Payment Rail Selection */}
              <View style={styles.fieldContainer}>
                <ThemedText style={styles.fieldLabel}>Red blockchain</ThemedText>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.railSelector}
                >
                  {supportedRails.map((rail) => (
                    <TouchableOpacity
                      key={rail.rail}
                      style={[
                        styles.railButton,
                        {
                          backgroundColor: selectedPaymentRail === rail.rail ? tintColor : backgroundColor,
                          borderColor: selectedPaymentRail === rail.rail ? tintColor : borderColor,
                        },
                      ]}
                      onPress={() => setSelectedPaymentRail(rail.rail)}
                    >
                      <ThemedText
                        style={[
                          styles.railButtonText,
                          {
                            color: selectedPaymentRail === rail.rail ? '#fff' : textColor,
                          },
                        ]}
                      >
                        {rail.name}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Address Input */}
              <View style={styles.fieldContainer}>
                <View style={styles.fieldHeader}>
                  <ThemedText style={styles.fieldLabel}>Dirección de destino</ThemedText>
                  <TouchableOpacity
                    style={[styles.qrButton, { borderColor, backgroundColor: backgroundColor }]}
                    onPress={() => Alert.alert('QR Scanner', 'Función de escaneo QR próximamente disponible')}
                  >
                    <Ionicons name="qr-code-outline" size={16} color={tintColor} />
                    <ThemedText style={[styles.qrButtonText, { color: tintColor }]}>QR</ThemedText>
                  </TouchableOpacity>
                </View>
                <View style={styles.addressInputContainer}>
                  <TextInput
                    style={[styles.addressInput, { color: textColor, borderColor }]}
                    placeholder={selectedRailInfo?.addressFormat?.example || "0x..."}
                    placeholderTextColor={subtextColor}
                    value={externalAddress}
                    onChangeText={setExternalAddress}
                    autoCapitalize="none"
                    autoCorrect={false}
                    multiline
                  />
                  {externalAddress && (
                    <TouchableOpacity
                      style={styles.clearButton}
                      onPress={() => setExternalAddress('')}
                    >
                      <Ionicons name="close-circle" size={20} color={subtextColor} />
                    </TouchableOpacity>
                  )}
                </View>
                {selectedRailInfo?.addressFormat && (
                  <ThemedText style={[styles.fieldHint, { color: subtextColor }]}>
                    {selectedRailInfo.addressFormat.description}
                  </ThemedText>
                )}
              </View>

              {/* Memo Input (if supported) */}
              {memoSupported && (
                <View style={styles.fieldContainer}>
                  <ThemedText style={styles.fieldLabel}>
                    Memo {selectedRailInfo?.memoRequired ? '(Requerido)' : '(Opcional)'}
                  </ThemedText>
                  <TextInput
                    style={[styles.memoInput, { color: textColor, borderColor }]}
                    placeholder="Ingrese memo si es necesario"
                    placeholderTextColor={subtextColor}
                    value={memo}
                    onChangeText={setMemo}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              )}

              {/* Validation Status */}
              {addressValidation && (
                <View style={styles.validationContainer}>
                  {addressValidation.valid ? (
                    <View style={styles.validationSuccess}>
                      <Ionicons name="checkmark-circle" size={16} color={successColor} />
                      <ThemedText style={[styles.validationText, { color: successColor }]}>
                        Dirección válida
                      </ThemedText>
                    </View>
                  ) : (
                    <View style={styles.validationError}>
                      <Ionicons name="alert-circle" size={16} color={errorColor} />
                      <ThemedText style={[styles.validationText, { color: errorColor }]}>
                        {addressValidation.errors?.join(', ') || 'Dirección inválida'}
                      </ThemedText>
                    </View>
                  )}
                </View>
              )}

              <ThemedButton
                title={isValidatingAddress ? "Validando..." : "Continuar"}
                onPress={handleValidateAddress}
                disabled={isValidatingAddress || !externalAddress.trim()}
                loading={isValidatingAddress}
                style={styles.validateButton}
              />
            </View>
          )}

          {/* Recent Recipients */}
          {filteredRecentRecipients.length > 0 && (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle}>Recientes</ThemedText>
              {filteredRecentRecipients.map((recipient) => (
                <TouchableOpacity
                  key={recipient.id}
                  style={[styles.recipientItem, { backgroundColor: cardColor, borderColor }]}
                  onPress={() => handleRecipientSelect(recipient)}
                  activeOpacity={0.7}
                >
                  <View style={styles.recipientIcon}>
                    <Ionicons
                      name={recipient.type === 'internal_user' ? 'person' : 'wallet'}
                      size={24}
                      color={tintColor}
                    />
                  </View>
                  <View style={styles.recipientInfo}>
                    <ThemedText style={styles.recipientName}>{recipient.name}</ThemedText>
                    <ThemedText style={[styles.recipientDetail, { color: subtextColor }]}>
                      {recipient.type === 'internal_user' ? 'Usuario Peyo Pagos' : 
                       `${recipient.paymentRail || 'ethereum'} • ${recipient.address?.slice(0, 12)}...`}
                    </ThemedText>
                  </View>
                  {recipient.isVerified && (
                    <Ionicons name="checkmark-circle" size={16} color={successColor} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Saved Recipients */}
          {filteredSavedRecipients.length > 0 && (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle}>Guardados</ThemedText>
              {filteredSavedRecipients.map((recipient) => (
                <TouchableOpacity
                  key={recipient.id}
                  style={[styles.recipientItem, { backgroundColor: cardColor, borderColor }]}
                  onPress={() => handleRecipientSelect(recipient)}
                  activeOpacity={0.7}
                >
                  <View style={styles.recipientIcon}>
                    <Ionicons
                      name={recipient.type === 'internal_user' ? 'person' : 'wallet'}
                      size={24}
                      color={tintColor}
                    />
                  </View>
                  <View style={styles.recipientInfo}>
                    <ThemedText style={styles.recipientName}>{recipient.name}</ThemedText>
                    <ThemedText style={[styles.recipientDetail, { color: subtextColor }]}>
                      {recipient.type === 'internal_user' ? 'Usuario Peyo Pagos' : 
                       `${recipient.paymentRail || 'ethereum'} • ${recipient.address?.slice(0, 12)}...`}
                    </ThemedText>
                  </View>
                  {recipient.isVerified && (
                    <Ionicons name="checkmark-circle" size={16} color={successColor} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Empty State */}
          {filteredRecentRecipients.length === 0 && filteredSavedRecipients.length === 0 && searchQuery && (
            <View style={styles.emptyState}>
              <Ionicons name="search" size={48} color={subtextColor} />
              <ThemedText style={[styles.emptyStateTitle, { color: subtextColor }]}>
                No se encontraron destinatarios
              </ThemedText>
              <ThemedText style={[styles.emptyStateSubtitle, { color: subtextColor }]}>
                Prueba con otro término de búsqueda o usa una dirección externa
              </ThemedText>
            </View>
          )}

          {/* Initial Empty State */}
          {filteredRecentRecipients.length === 0 && filteredSavedRecipients.length === 0 && !searchQuery && (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={48} color={subtextColor} />
              <ThemedText style={[styles.emptyStateTitle, { color: subtextColor }]}>
                No tienes destinatarios guardados
              </ThemedText>
              <ThemedText style={[styles.emptyStateSubtitle, { color: subtextColor }]}>
                Los destinatarios aparecerán aquí después de realizar transferencias
              </ThemedText>
            </View>
          )}
        </ScrollView>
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
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingBottom: 32,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  externalAddressCard: {
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 8,
    overflow: 'hidden',
  },
  externalAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
  },
  externalAddressIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  externalAddressContent: {
    flex: 1,
  },
  externalAddressTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  externalAddressSubtitle: {
    fontSize: 14,
  },
  externalAddressForm: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  fieldHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  qrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 20,
    gap: 4,
  },
  qrButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  railSelector: {
    paddingRight: 16,
  },
  railButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  railButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  addressInputContainer: {
    position: 'relative',
  },
  addressInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    minHeight: 54,
    textAlignVertical: 'top',
    paddingRight: 44,
  },
  clearButton: {
    position: 'absolute',
    right: 12,
    top: 12,
    padding: 4,
  },
  memoInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 44,
  },
  fieldHint: {
    fontSize: 12,
    marginTop: 4,
  },
  validationContainer: {
    marginBottom: 16,
  },
  validationSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  validationError: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  validationText: {
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '500',
  },
  validateButton: {
    marginTop: 8,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  recipientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  recipientIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  recipientInfo: {
    flex: 1,
  },
  recipientName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  recipientDetail: {
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 32,
  },
});