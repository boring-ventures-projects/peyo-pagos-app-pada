import { PaymentMethodSelector } from '@/app/components/p2p/PaymentMethodSelector';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { P2PCreateAdvertisementForm, P2PPaymentMethod } from '@/app/types/P2PTypes';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Switch,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function CreateAdvertisement() {
  const [formData, setFormData] = useState<P2PCreateAdvertisementForm>({
    type: 'buy',
    price: 0,
    priceType: 'fixed',
    minOrderAmount: 0,
    maxOrderAmount: 0,
    totalAmount: 1000,
    paymentMethods: [],
    paymentTimeLimit: 30,
    terms: '',
    requiresVerification: false,
  });

  const [availablePaymentMethods, setAvailablePaymentMethods] = useState<P2PPaymentMethod[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingPaymentMethods, setIsLoadingPaymentMethods] = useState(true);
  const [priceInput, setPriceInput] = useState('');
  const [minAmountInput, setMinAmountInput] = useState('');
  const [maxAmountInput, setMaxAmountInput] = useState('');

  const {
    createAdvertisement,
    fetchPaymentMethods,
    error
  } = useP2PStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');

  const loadPaymentMethods = async () => {
    setIsLoadingPaymentMethods(true);
    try {
      const methods = await fetchPaymentMethods();
      setAvailablePaymentMethods(methods);
    } catch (error) {
      console.error('Error loading payment methods:', error);
      Alert.alert('Error', 'No se pudieron cargar los métodos de pago');
    } finally {
      setIsLoadingPaymentMethods(false);
    }
  };

  const handleNumberInput = (value: string, field: 'price' | 'minOrderAmount' | 'maxOrderAmount') => {
    // Remove non-numeric characters except decimal point
    const cleanValue = value.replace(/[^0-9.]/g, '');
    
    // Prevent multiple decimal points
    const parts = cleanValue.split('.');
    const formattedValue = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleanValue;
    
    const numericValue = parseFloat(formattedValue) || 0;
    
    // Update input display
    switch (field) {
      case 'price':
        setPriceInput(formattedValue);
        setFormData(prev => ({ ...prev, price: numericValue }));
        break;
      case 'minOrderAmount':
        setMinAmountInput(formattedValue);
        setFormData(prev => ({ ...prev, minOrderAmount: numericValue }));
        break;
      case 'maxOrderAmount':
        setMaxAmountInput(formattedValue);
        setFormData(prev => ({ ...prev, maxOrderAmount: numericValue }));
        break;
    }
  };

  const validateForm = (): string | null => {
    if (formData.price <= 0) {
      return 'El precio debe ser mayor a 0';
    }

    if (formData.minOrderAmount <= 0) {
      return 'El monto mínimo debe ser mayor a 0';
    }

    if (formData.maxOrderAmount <= formData.minOrderAmount) {
      return 'El monto máximo debe ser mayor al monto mínimo';
    }

    if (formData.paymentMethods.length === 0) {
      return 'Debes seleccionar al menos un método de pago';
    }

    if (formData.terms.trim().length < 10) {
      return 'Los términos deben tener al menos 10 caracteres';
    }

    return null;
  };

  const handleCreateAdvertisement = async () => {
    const validationError = validateForm();
    if (validationError) {
      Alert.alert('Error de validación', validationError);
      return;
    }

    Alert.alert(
      'Confirmar creación',
      `¿Confirmas la creación del anuncio de ${formData.type === 'buy' ? 'compra' : 'venta'} de USDT?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Crear anuncio',
          onPress: async () => {
            setIsLoading(true);
            try {
              const advertisement = await createAdvertisement(formData);
              
              Alert.alert(
                'Anuncio creado',
                'Tu anuncio ha sido creado exitosamente y está activo en el mercado',
                [
                  {
                    text: 'Ver anuncio',
                    onPress: () => {
                      router.push(`/(private)/p2p/advertisement/${advertisement.id}`);
                    }
                  },
                  {
                    text: 'Crear otro',
                    onPress: () => {
                      // Reset form
                      setFormData({
                        type: 'buy',
                        price: 0,
                        priceType: 'fixed' as const,
                        minOrderAmount: 0,
                        maxOrderAmount: 0,
                        totalAmount: 1000,
                        paymentMethods: [],
                        paymentTimeLimit: 30,
                        terms: '',
                        requiresVerification: false,
                      });
                      setPriceInput('');
                      setMinAmountInput('');
                      setMaxAmountInput('');
                    }
                  }
                ]
              );
            } catch (error: any) {
              console.error('Error creating advertisement:', error);
              Alert.alert('Error', error.message || 'No se pudo crear el anuncio');
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  const formatPrice = (price: number) => {
    return `Bs ${formatAmountDisplay(price, 'BOB')}`;
  };

  const canSubmit = () => {
    const validationError = validateForm();
    return !validationError && !isLoading;
  };

  useEffect(() => {
    loadPaymentMethods();
  }, []);

  if (isLoadingPaymentMethods) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={[styles.loadingText, { color: textColor }]}>
            Cargando métodos de pago...
          </ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header is provided by router */}

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Trade Type Selection */}
          <ThemedView style={[styles.formCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Tipo de operación
            </ThemedText>
            <ThemedText style={[styles.sectionDescription, { color: subtextColor }]}>
              ¿Qué quieres hacer con USDT?
            </ThemedText>

            <View style={styles.tradeTypeContainer}>
              <TouchableOpacity
                style={[
                  styles.tradeTypeButton,
                  {
                    backgroundColor: formData.type === 'buy' ? successColor : cardColor,
                    borderColor: formData.type === 'buy' ? successColor : borderColor,
                  }
                ]}
                onPress={() => setFormData(prev => ({ ...prev, type: 'buy' }))}
              >
                <Ionicons 
                  name="trending-up" 
                  size={24} 
                  color={formData.type === 'buy' ? '#FFFFFF' : textColor} 
                />
                <ThemedText style={[
                  styles.tradeTypeText,
                  { color: formData.type === 'buy' ? '#FFFFFF' : textColor }
                ]}>
                  Comprar USDT
                </ThemedText>
                <ThemedText style={[
                  styles.tradeTypeSubtext,
                  { color: formData.type === 'buy' ? 'rgba(255,255,255,0.8)' : subtextColor }
                ]}>
                  Pagar BOB, recibir USDT
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tradeTypeButton,
                  {
                    backgroundColor: formData.type === 'sell' ? '#FF6347' : cardColor,
                    borderColor: formData.type === 'sell' ? '#FF6347' : borderColor,
                  }
                ]}
                onPress={() => setFormData(prev => ({ ...prev, type: 'sell' }))}
              >
                <Ionicons 
                  name="trending-down" 
                  size={24} 
                  color={formData.type === 'sell' ? '#FFFFFF' : textColor} 
                />
                <ThemedText style={[
                  styles.tradeTypeText,
                  { color: formData.type === 'sell' ? '#FFFFFF' : textColor }
                ]}>
                  Vender USDT
                </ThemedText>
                <ThemedText style={[
                  styles.tradeTypeSubtext,
                  { color: formData.type === 'sell' ? 'rgba(255,255,255,0.8)' : subtextColor }
                ]}>
                  Entregar USDT, recibir BOB
                </ThemedText>
              </TouchableOpacity>
            </View>
          </ThemedView>

          {/* Price and Amounts */}
          <ThemedView style={[styles.formCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Precio y límites
            </ThemedText>
            <ThemedText style={[styles.sectionDescription, { color: subtextColor }]}>
              Define el precio por USDT y los límites de orden
            </ThemedText>

            {/* Price Input */}
            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: textColor }]}>
                Precio por USDT (BOB)
              </ThemedText>
              <View style={[styles.inputContainer, { backgroundColor, borderColor }]}>
                <ThemedText style={[styles.currencySymbol, { color: textColor }]}>
                  Bs.
                </ThemedText>
                <TextInput
                  style={[styles.input, { color: textColor }]}
                  value={priceInput}
                  onChangeText={(text) => handleNumberInput(text, 'price')}
                  placeholder="0.00"
                  placeholderTextColor={subtextColor}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Min Amount */}
            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: textColor }]}>
                Monto mínimo por orden (BOB)
              </ThemedText>
              <View style={[styles.inputContainer, { backgroundColor, borderColor }]}>
                <ThemedText style={[styles.currencySymbol, { color: textColor }]}>
                  Bs.
                </ThemedText>
                <TextInput
                  style={[styles.input, { color: textColor }]}
                  value={minAmountInput}
                  onChangeText={(text) => handleNumberInput(text, 'minOrderAmount')}
                  placeholder="0.00"
                  placeholderTextColor={subtextColor}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Max Amount */}
            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: textColor }]}>
                Monto máximo por orden (BOB)
              </ThemedText>
              <View style={[styles.inputContainer, { backgroundColor, borderColor }]}>
                <ThemedText style={[styles.currencySymbol, { color: textColor }]}>
                  Bs.
                </ThemedText>
                <TextInput
                  style={[styles.input, { color: textColor }]}
                  value={maxAmountInput}
                  onChangeText={(text) => handleNumberInput(text, 'maxOrderAmount')}
                  placeholder="0.00"
                  placeholderTextColor={subtextColor}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Price Preview */}
            {formData.price > 0 && formData.minOrderAmount > 0 && formData.maxOrderAmount > 0 && (
              <View style={[styles.pricePreview, { backgroundColor: borderColor + '10' }]}>
                <ThemedText style={[styles.previewTitle, { color: textColor }]}>
                  Vista previa
                </ThemedText>
                <ThemedText style={[styles.previewText, { color: subtextColor }]}>
                  Precio: {formatPrice(formData.price)} por USDT
                </ThemedText>
                <ThemedText style={[styles.previewText, { color: subtextColor }]}>
                  Límites: {formatPrice(formData.minOrderAmount)} - {formatPrice(formData.maxOrderAmount)}
                </ThemedText>
                <ThemedText style={[styles.previewText, { color: subtextColor }]}>
                  USDT por orden: {formatAmountDisplay(formData.minOrderAmount / formData.price, 'usdt')} - {formatAmountDisplay(formData.maxOrderAmount / formData.price, 'usdt')}
                </ThemedText>
              </View>
            )}
          </ThemedView>

          {/* Payment Methods */}
          <ThemedView style={[styles.formCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Métodos de pago
            </ThemedText>
            <ThemedText style={[styles.sectionDescription, { color: subtextColor }]}>
              Selecciona los métodos de pago que aceptas
            </ThemedText>

            <PaymentMethodSelector
              availableMethods={availablePaymentMethods}
              selectedMethods={formData.paymentMethods}
              onSelectionChange={(selectedIds) => 
                setFormData(prev => ({ ...prev, paymentMethods: selectedIds }))
              }
              multiSelect={true}
              placeholder="Seleccionar métodos de pago"
              style={styles.paymentMethodSelector}
            />
          </ThemedView>

          {/* Terms and Conditions */}
          <ThemedView style={[styles.formCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Términos y condiciones
            </ThemedText>
            <ThemedText style={[styles.sectionDescription, { color: subtextColor }]}>
              Establece las reglas para tus transacciones
            </ThemedText>

            <TextInput
              style={[styles.termsInput, { backgroundColor, borderColor, color: textColor }]}
              value={formData.terms}
              onChangeText={(text) => setFormData(prev => ({ ...prev, terms: text }))}
              placeholder="Ej: Pago debe realizarse en máximo 30 minutos. Solo acepto transferencias bancarias verificadas."
              placeholderTextColor={subtextColor}
              multiline
              numberOfLines={4}
              maxLength={500}
            />
            <View style={styles.termsFooter}>
              <ThemedText style={[styles.termsCounter, { color: subtextColor }]}>
                {formData.terms.length}/500
              </ThemedText>
              <ThemedText style={[styles.termsMinimum, { color: subtextColor }]}>
                Mínimo 10 caracteres
              </ThemedText>
            </View>
          </ThemedView>

          {/* Advertisement Settings */}
          <ThemedView style={[styles.formCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Configuración
            </ThemedText>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <ThemedText style={[styles.settingTitle, { color: textColor }]}>
                  Verificación requerida
                </ThemedText>
                <ThemedText style={[styles.settingDescription, { color: subtextColor }]}>
                  Solo usuarios verificados pueden comerciar contigo
                </ThemedText>
              </View>
              <Switch
                value={formData.requiresVerification}
                onValueChange={(value) => setFormData(prev => ({ ...prev, requiresVerification: value }))}
                trackColor={{ false: borderColor, true: tintColor }}
                thumbColor="#FFFFFF"
              />
            </View>
          </ThemedView>

          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              {
                backgroundColor: canSubmit() ? tintColor : borderColor,
                opacity: isLoading ? 0.7 : 1,
              }
            ]}
            onPress={handleCreateAdvertisement}
            disabled={!canSubmit()}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <ThemedText style={styles.submitButtonText}>
                Crear anuncio
              </ThemedText>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 12,
  },
  header: {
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  formCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  sectionDescription: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 16,
    lineHeight: 20,
  },
  tradeTypeContainer: {
    gap: 12,
  },
  tradeTypeButton: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 16,
    alignItems: 'center',
  },
  tradeTypeText: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  tradeTypeSubtext: {
    fontSize: 14,
    fontWeight: '500',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  currencySymbol: {
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    paddingVertical: 16,
  },
  pricePreview: {
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  previewText: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  paymentMethodSelector: {
    marginTop: 0,
  },
  termsInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  termsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  termsCounter: {
    fontSize: 12,
    fontWeight: '500',
  },
  termsMinimum: {
    fontSize: 12,
    fontWeight: '500',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    fontWeight: '500',
  },
  submitButton: {
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
});