import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { 
  AddressBookNetwork, 
  addressBookService, 
  CreateAddressBookEntryInput,
  detectAddressNetwork,
  validateAddress 
} from "@/app/services/addressBookService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface AddAddressModalProps {
  visible: boolean;
  onClose: () => void;
  onAddressAdded: () => void;
  profileId: string;
  prefilledAddress?: string;
  prefilledNetwork?: AddressBookNetwork;
}

const NETWORK_CONFIGS: Record<AddressBookNetwork, { 
  name: string; 
  icon: string; 
  color: string;
  example: string;
  supportsMemo: boolean;
}> = {
  stellar: {
    name: "Stellar",
    icon: "✦",
    color: "#14C6FF",
    example: "GDQP2KPQGKIHYJGXNUIYOMHARUARCA7DJT5FO2FFOOKY3B2WSQHG4W37",
    supportsMemo: true,
  },
  polygon: {
    name: "Polygon",
    icon: "⬟",
    color: "#8247E5",
    example: "0x742d35Cc6634C0532925a3b8D9C9D8a6c1A3B4C5",
    supportsMemo: false,
  },
  ethereum: {
    name: "Ethereum",
    icon: "Ξ",
    color: "#627EEA",
    example: "0x742d35Cc6634C0532925a3b8D9C9D8a6c1A3B4C5",
    supportsMemo: false,
  },
  arbitrum: {
    name: "Arbitrum",
    icon: "⟠",
    color: "#28A0F0",
    example: "0x742d35Cc6634C0532925a3b8D9C9D8a6c1A3B4C5",
    supportsMemo: false,
  },
  base: {
    name: "Base",
    icon: "🔵",
    color: "#0052FF",
    example: "0x742d35Cc6634C0532925a3b8D9C9D8a6c1A3B4C5",
    supportsMemo: false,
  },
};

export default function AddAddressModal({
  visible,
  onClose,
  onAddressAdded,
  profileId,
  prefilledAddress = "",
  prefilledNetwork,
}: AddAddressModalProps) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState(prefilledAddress);
  const [selectedNetwork, setSelectedNetwork] = useState<AddressBookNetwork | null>(prefilledNetwork || null);
  const [memo, setMemo] = useState("");
  const [tag, setTag] = useState("");
  const [description, setDescription] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addressValidation, setAddressValidation] = useState<{
    isValid: boolean;
    detectedNetwork: AddressBookNetwork | null;
    message: string;
  } | null>(null);

  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const backgroundColor = useThemeColor({}, "background");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");

  // Reset form when modal opens
  useEffect(() => {
    if (visible) {
      setName("");
      setAddress(prefilledAddress);
      setSelectedNetwork(prefilledNetwork || null);
      setMemo("");
      setTag("");
      setDescription("");
      setIsFavorite(false);
      setAddressValidation(null);
    }
  }, [visible, prefilledAddress, prefilledNetwork]);

  // Validate address and detect network on address change
  useEffect(() => {
    if (!address.trim()) {
      setAddressValidation(null);
      return;
    }

    const detectedNetwork = detectAddressNetwork(address.trim());
    
    if (detectedNetwork) {
      const isValid = validateAddress(address.trim(), detectedNetwork);
      
      setAddressValidation({
        isValid,
        detectedNetwork,
        message: isValid 
          ? `Dirección válida de ${NETWORK_CONFIGS[detectedNetwork].name}`
          : `Formato inválido para ${NETWORK_CONFIGS[detectedNetwork].name}`
      });

      // Auto-select detected network if no network is selected
      if (!selectedNetwork) {
        setSelectedNetwork(detectedNetwork);
      }
    } else {
      setAddressValidation({
        isValid: false,
        detectedNetwork: null,
        message: "Formato de dirección no reconocido"
      });
    }
  }, [address, selectedNetwork]);

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Por favor ingresa un nombre para la dirección");
      return;
    }

    if (!address.trim()) {
      Alert.alert("Error", "Por favor ingresa una dirección");
      return;
    }

    if (!selectedNetwork) {
      Alert.alert("Error", "Por favor selecciona una red");
      return;
    }

    if (!addressValidation?.isValid) {
      Alert.alert("Error", "La dirección ingresada no es válida");
      return;
    }

    setIsSubmitting(true);
    Keyboard.dismiss();

    try {
      const input: CreateAddressBookEntryInput = {
        name: name.trim(),
        address: address.trim(),
        network: selectedNetwork,
        memo: memo.trim() || undefined,
        tag: tag.trim() || undefined,
        description: description.trim() || undefined,
        is_favorite: isFavorite,
        address_type: 'external',
      };

      const result = await addressBookService.createAddressBookEntry(profileId, input);

      if (result.success) {
        Alert.alert(
          "¡Éxito!",
          "La dirección se agregó correctamente a tu libro de direcciones",
          [
            {
              text: "OK",
              onPress: () => {
                onAddressAdded();
                onClose();
              }
            }
          ]
        );
      } else {
        Alert.alert("Error", result.error || "No se pudo agregar la dirección");
      }
    } catch (error) {
      console.error('Error adding address:', error);
      Alert.alert("Error", "Ocurrió un error inesperado");
    } finally {
      setIsSubmitting(false);
    }
  };

  const networkConfig = selectedNetwork ? NETWORK_CONFIGS[selectedNetwork] : null;
  const supportsMemo = networkConfig?.supportsMemo || false;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        style={[styles.container, { backgroundColor }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={[styles.closeButton, { backgroundColor: cardColor }]}
            onPress={onClose}
            disabled={isSubmitting}
          >
            <Ionicons name="close" size={24} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>
            Agregar Dirección
          </ThemedText>
          <View style={styles.placeholder} />
        </View>

        <ScrollView 
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Name Field */}
          <View style={styles.fieldContainer}>
            <ThemedText style={styles.fieldLabel}>
              Nombre de la dirección *
            </ThemedText>
            <TextInput
              style={[
                styles.textInput,
                { color: textColor, borderColor }
              ]}
              placeholder="Ej: Billetera Principal, Exchange Binance..."
              placeholderTextColor={subtextColor}
              value={name}
              onChangeText={setName}
              maxLength={50}
            />
          </View>

          {/* Address Field */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldHeader}>
              <ThemedText style={styles.fieldLabel}>
                Dirección de wallet *
              </ThemedText>
              {addressValidation && (
                <View style={styles.validationBadge}>
                  <Ionicons
                    name={addressValidation.isValid ? "checkmark-circle" : "close-circle"}
                    size={14}
                    color={addressValidation.isValid ? successColor : errorColor}
                  />
                  <ThemedText
                    style={[
                      styles.validationText,
                      { color: addressValidation.isValid ? successColor : errorColor }
                    ]}
                  >
                    {addressValidation.message}
                  </ThemedText>
                </View>
              )}
            </View>
            
            <TextInput
              style={[
                styles.textInput,
                styles.addressInput,
                { 
                  color: textColor, 
                  borderColor: addressValidation?.isValid 
                    ? successColor 
                    : addressValidation?.isValid === false 
                    ? errorColor 
                    : borderColor 
                }
              ]}
              placeholder={networkConfig?.example || "Dirección de wallet..."}
              placeholderTextColor={subtextColor}
              value={address}
              onChangeText={setAddress}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* Network Selection */}
          <View style={styles.fieldContainer}>
            <ThemedText style={styles.fieldLabel}>
              Red blockchain *
            </ThemedText>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.networksList}
            >
              {(Object.keys(NETWORK_CONFIGS) as AddressBookNetwork[]).map((network) => {
                const config = NETWORK_CONFIGS[network];
                const isSelected = selectedNetwork === network;
                const isDetected = addressValidation?.detectedNetwork === network;
                
                return (
                  <TouchableOpacity
                    key={network}
                    style={[
                      styles.networkOption,
                      {
                        backgroundColor: isSelected ? config.color + '15' : cardColor,
                        borderColor: isSelected ? config.color : isDetected ? config.color + '80' : borderColor,
                        borderWidth: isSelected ? 2 : isDetected ? 1.5 : 1,
                      }
                    ]}
                    onPress={() => setSelectedNetwork(network)}
                  >
                    <View
                      style={[
                        styles.networkIcon,
                        { backgroundColor: config.color + '20' }
                      ]}
                    >
                      <ThemedText style={[styles.networkIconText, { color: config.color }]}>
                        {config.icon}
                      </ThemedText>
                    </View>
                    <ThemedText style={styles.networkName}>
                      {config.name}
                    </ThemedText>
                    {isDetected && !isSelected && (
                      <View style={[styles.detectedBadge, { backgroundColor: backgroundColor + 'E6' }]}>
                        <ThemedText style={[styles.detectedText, { color: config.color }]}>
                          Detectada
                        </ThemedText>
                      </View>
                    )}
                    {isSelected && (
                      <Ionicons 
                        name="checkmark-circle" 
                        size={16} 
                        color={config.color} 
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Memo Field (if supported) */}
          {supportsMemo && (
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>
                Memo (Opcional)
              </ThemedText>
              <TextInput
                style={[
                  styles.textInput,
                  { color: textColor, borderColor }
                ]}
                placeholder="Memo para transacciones..."
                placeholderTextColor={subtextColor}
                value={memo}
                onChangeText={setMemo}
                maxLength={28}
              />
              <ThemedText style={[styles.fieldHint, { color: subtextColor }]}>
                Algunas wallets de Stellar requieren memo
              </ThemedText>
            </View>
          )}

          {/* Tag Field */}
          <View style={styles.fieldContainer}>
            <ThemedText style={styles.fieldLabel}>
              Etiqueta (Opcional)
            </ThemedText>
            <TextInput
              style={[
                styles.textInput,
                { color: textColor, borderColor }
              ]}
              placeholder="Ej: Exchange, DeFi, Personal..."
              placeholderTextColor={subtextColor}
              value={tag}
              onChangeText={setTag}
              maxLength={20}
            />
          </View>

          {/* Description Field */}
          <View style={styles.fieldContainer}>
            <ThemedText style={styles.fieldLabel}>
              Descripción (Opcional)
            </ThemedText>
            <TextInput
              style={[
                styles.textInput,
                styles.descriptionInput,
                { color: textColor, borderColor }
              ]}
              placeholder="Notas adicionales sobre esta dirección..."
              placeholderTextColor={subtextColor}
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={200}
            />
          </View>

          {/* Favorite Toggle */}
          <TouchableOpacity
            style={styles.favoriteContainer}
            onPress={() => setIsFavorite(!isFavorite)}
          >
            <View style={styles.favoriteInfo}>
              <Ionicons 
                name={isFavorite ? "heart" : "heart-outline"} 
                size={20} 
                color={isFavorite ? errorColor : subtextColor} 
              />
              <ThemedText style={styles.favoriteLabel}>
                Marcar como favorita
              </ThemedText>
            </View>
            <Ionicons 
              name={isFavorite ? "toggle" : "toggle-outline"} 
              size={24} 
              color={isFavorite ? tintColor : subtextColor} 
            />
          </TouchableOpacity>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: borderColor }]}>
          <ThemedButton
            title={isSubmitting ? "Agregando..." : "Agregar Dirección"}
            onPress={handleSubmit}
            disabled={isSubmitting || !name.trim() || !address.trim() || !selectedNetwork || !addressValidation?.isValid}
            style={styles.submitButton}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    paddingBottom: 32,
  },
  fieldContainer: {
    marginBottom: 24,
  },
  fieldHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 56,
  },
  addressInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  descriptionInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  validationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  validationText: {
    fontSize: 12,
    fontWeight: '500',
  },
  networksList: {
    gap: 12,
    paddingHorizontal: 4,
  },
  networkOption: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 100,
    gap: 8,
  },
  networkIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  networkIconText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  networkName: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  detectedBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  detectedText: {
    fontSize: 8,
    fontWeight: '700',
  },
  fieldHint: {
    fontSize: 12,
    marginTop: 6,
  },
  favoriteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  favoriteInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  favoriteLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
  },
  submitButton: {
    marginBottom: Platform.OS === 'ios' ? 20 : 0,
  },
});