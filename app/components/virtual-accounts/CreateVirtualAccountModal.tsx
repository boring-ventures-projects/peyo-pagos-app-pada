import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useThemeColor } from "../../hooks/useThemeColor";
import { virtualAccountService } from "../../services/virtualAccountService";
import { useVirtualAccountStore } from "../../store/virtualAccountStore";
import { useBridgeStore } from "../../store/bridgeStore";
import {
  BridgeVirtualAccountDestinationCurrency,
  BridgeVirtualAccountDestinationRail,
  BridgeVirtualAccountRequest,
  BridgeVirtualAccountSourceCurrency,
} from "../../types/BridgeTypes";
import { ThemedButton } from "../ThemedButton";

// Extended wallet type to handle both BridgeTypes and WalletTypes formats
type ExtendedBridgeWallet = {
  id: string;
  address: string;
  network?: string; // From BridgeTypes
  chain?: string;   // From WalletTypes  
  currency?: string;
  is_enabled?: boolean;
  created_at?: string;
  updated_at?: string;
  tags?: string[];
  [key: string]: any; // Allow additional properties
};

interface CreateVirtualAccountModalProps {
  visible: boolean;
  onClose: () => void;
  customerId: string;
  userCountry?: string;
}

export const CreateVirtualAccountModal: React.FC<
  CreateVirtualAccountModalProps
> = ({ visible, onClose, customerId, userCountry = "US" }) => {
  const backgroundColor = useThemeColor({}, "background");
  const cardColor = useThemeColor({}, "card");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const borderColor = useThemeColor({}, "border");
  const errorColor = useThemeColor({}, "error");

  const {
    virtualAccounts,
    createVirtualAccount,
    isCreatingVirtualAccount,
    createVirtualAccountError,
    clearCreateError,
  } = useVirtualAccountStore();
  
  const { wallets = [] } = useBridgeStore();
  
  // Type cast wallets to handle both possible formats
  const typedWallets = wallets as ExtendedBridgeWallet[];

  // Fixed values - no user selection needed
  const sourceCurrency: BridgeVirtualAccountSourceCurrency = "usd";
  const destinationCurrency: BridgeVirtualAccountDestinationCurrency = "usdc";
  const paymentRail: BridgeVirtualAccountDestinationRail = "solana";
  
  // No user input fields needed
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Get supported options
  const supportedSourceCurrencies =
    virtualAccountService.getSupportedSourceCurrencies();

  // Clear errors when modal opens
  useEffect(() => {
    if (visible) {
      setErrors({});
      clearCreateError();
    }
  }, [visible, clearCreateError]);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Check if user already has a virtual account (single account limit)
    if (virtualAccounts && virtualAccounts.length >= 1) {
      newErrors.limit = "Solo puedes tener una cuenta virtual USD";
      setErrors(newErrors);
      return false;
    }

    // Check if user has a compatible wallet
    const hasCompatibleWallet = typedWallets && Array.isArray(typedWallets) && typedWallets.some(wallet => 
      wallet && 
      wallet.chain &&
      wallet.chain.toLowerCase() === paymentRail.toLowerCase()
    );
    
    if (!hasCompatibleWallet) {
      newErrors.wallet = "Necesitas una wallet de Solana para crear una cuenta virtual USD";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreate = async () => {
    if (!validateForm()) {
      return;
    }

    // Buscar wallet compatible de Solana
    const compatibleWallet = typedWallets && Array.isArray(typedWallets) ? typedWallets.find(wallet => 
      wallet && 
      wallet.chain &&
      wallet.address &&
      wallet.chain.toLowerCase() === paymentRail.toLowerCase()
    ) : null;

    const request: BridgeVirtualAccountRequest = {
      source: {
        currency: sourceCurrency,
      },
      destination: {
        currency: destinationCurrency,
        payment_rail: paymentRail,
        // Usar bridge_wallet_id de la wallet de Peyo
        bridge_wallet_id: compatibleWallet!.id,
      },
      developer_fee_percent: '1.0',
      metadata: {
        country: userCountry,
        created_from: "mobile_app",
      },
    };

    const success = await createVirtualAccount(customerId, request);

    if (success) {
      Alert.alert(
        "Cuenta Virtual USD Creada",
        "Tu cuenta virtual USD ha sido creada exitosamente. Recibirás los detalles bancarios por correo electrónico desde Peyo.",
        [{ text: "OK", onPress: onClose }]
      );
    }
  };

  // Check if customerId is provided
  if (!customerId) {
    return null;
  }

  // Check if user already has a virtual account (single account limit)
  if (virtualAccounts && virtualAccounts.length >= 1) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClose}
      >
        <View style={[styles.overlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
          <View style={[styles.modal, { backgroundColor, borderColor }]}>
            <View style={styles.header}>
              <Text style={[styles.title, { color: textColor }]}>
                Límite Alcanzado
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Text style={[styles.closeButtonText, { color: subtextColor }]}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.content}>
              <Text style={[styles.errorText, { color: errorColor }]}>
                Ya tienes una cuenta virtual USD
              </Text>
              <Text style={[styles.subtext, { color: subtextColor }]}>
                Solo puedes tener una cuenta virtual USD por usuario. Si necesitas modificar tu cuenta existente, ponte en contacto con soporte.
              </Text>
            </View>

            <View style={styles.footer}>
              <ThemedButton
                title="Entendido"
                onPress={onClose}
                style={styles.button}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // Check if virtual accounts are supported
  if (supportedSourceCurrencies.length === 0) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClose}
      >
        <View style={[styles.overlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
          <View style={[styles.modal, { backgroundColor, borderColor }]}>
            <View style={styles.header}>
              <Text style={[styles.title, { color: textColor }]}>
                Cuentas Virtuales
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Text style={[styles.closeButtonText, { color: subtextColor }]}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.content}>
              <Text style={[styles.errorText, { color: errorColor }]}>
                Las cuentas virtuales USD no están disponibles en este momento.
              </Text>
              <Text style={[styles.subtext, { color: subtextColor }]}>
                Ponte en contacto con soporte para más información.
              </Text>
            </View>

            <View style={styles.footer}>
              <ThemedButton
                title="Cerrar"
                onPress={onClose}
                style={styles.button}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
        <View style={[styles.modal, { backgroundColor, borderColor }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: textColor }]}>
              Crear Cuenta Virtual USD
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={[styles.closeButtonText, { color: subtextColor }]}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.subtitle, { color: subtextColor }]}>
              Crea tu cuenta virtual USD única que convertirá automáticamente los dólares recibidos a USDC en tu wallet de Solana.
            </Text>

            {/* Configuration Display */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: textColor }]}>
                Configuración
              </Text>
              <View style={[styles.configCard, { backgroundColor: cardColor, borderColor }]}>
                <View style={styles.configItem}>
                  <Text style={[styles.configLabel, { color: subtextColor }]}>Moneda de origen:</Text>
                  <Text style={[styles.configValue, { color: textColor }]}>💵 USD (Dólar Estadounidense)</Text>
                </View>
                <View style={styles.configItem}>
                  <Text style={[styles.configLabel, { color: subtextColor }]}>Stablecoin destino:</Text>
                  <Text style={[styles.configValue, { color: textColor }]}>🔵 USDC (USD Coin)</Text>
                </View>
                <View style={styles.configItem}>
                  <Text style={[styles.configLabel, { color: subtextColor }]}>Blockchain:</Text>
                  <Text style={[styles.configValue, { color: textColor }]}>🟢 Solana Network</Text>
                </View>
              </View>
            </View>

            {/* Wallet Status */}
            <View style={styles.section}>
              {(() => {
                const compatibleWallet = typedWallets && Array.isArray(typedWallets) ? typedWallets.find(wallet => 
                  wallet && 
                  wallet.chain &&
                  wallet.address &&
                  wallet.chain.toLowerCase() === paymentRail.toLowerCase()
                ) : null;
                
                if (compatibleWallet) {
                  return (
                    <View style={[styles.destinationInfo, { backgroundColor: cardColor, borderColor }]}>
                      <Text style={[styles.destinationLabel, { color: textColor }]}>
                        ✅ Wallet compatible encontrada
                      </Text>
                      <Text style={[styles.destinationValue, { color: subtextColor }]}>
                        USDC en Solana • {compatibleWallet.address.slice(0, 8)}...{compatibleWallet.address.slice(-6)}
                      </Text>
                    </View>
                  );
                } else {
                  return (
                    <View style={[styles.destinationInfo, { backgroundColor: 'rgba(255, 68, 68, 0.1)', borderColor: errorColor }]}>
                      <Text style={[styles.destinationLabel, { color: errorColor }]}>
                        ⚠️ No hay wallet de Solana
                      </Text>
                      <Text style={[styles.destinationValue, { color: errorColor }]}>
                        Necesitas una wallet de USDC en Solana para crear tu cuenta virtual USD
                      </Text>
                    </View>
                  );
                }
              })()}
            </View>

            {/* Error Display */}
            {createVirtualAccountError && (
              <View style={styles.errorContainer}>
                <Text style={[styles.errorText, { color: errorColor }]}>
                  {createVirtualAccountError}
                </Text>
              </View>
            )}

            {errors.wallet && (
              <View style={styles.errorContainer}>
                <Text style={[styles.errorText, { color: errorColor }]}>
                  {errors.wallet}
                </Text>
              </View>
            )}

            {errors.limit && (
              <View style={styles.errorContainer}>
                <Text style={[styles.errorText, { color: errorColor }]}>
                  {errors.limit}
                </Text>
              </View>
            )}

            {/* Info Section */}
            <View
              style={[
                styles.infoSection,
                { backgroundColor: cardColor, borderColor },
              ]}
            >
              <Text style={[styles.infoTitle, { color: textColor }]}>
                ℹ️ Información Importante
              </Text>
              <Text style={[styles.infoText, { color: subtextColor }]}>
                • Recibirás detalles bancarios por correo electrónico{"\n"}
                • Los fondos USD se convertirán automáticamente a USDC{"\n"}
                • La cuenta estará activa inmediatamente{"\n"}
                • Podrás recibir transferencias bancarias locales e internacionales
              </Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <ThemedButton
              title="Cancelar"
              onPress={onClose}
              type="secondary"
              style={styles.button}
            />
            <ThemedButton
              title={isCreatingVirtualAccount ? "Creando..." : "Crear Cuenta USD"}
              onPress={handleCreate}
              disabled={isCreatingVirtualAccount}
              style={styles.button}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.1)",
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    fontSize: 20,
    fontWeight: "500",
  },
  content: {
    flex: 1,
    padding: 20,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  configCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  configItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  configLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  configValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  errorContainer: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255, 68, 68, 0.1)",
  },
  errorText: {
    fontSize: 14,
    textAlign: "center",
  },
  infoSection: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.1)",
  },
  button: {
    flex: 1,
  },
  subtext: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
  },
  destinationInfo: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  destinationLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  destinationValue: {
    fontSize: 12,
    fontFamily: "monospace",
  },
});