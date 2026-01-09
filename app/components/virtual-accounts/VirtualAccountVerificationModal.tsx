import { ThemedText } from '@/app/components/ThemedText';
import { ThemedButton } from '@/app/components/ThemedButton';
import { getCurrencyConfig } from '@/app/config/currencyConfig';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useAuthStore } from '@/app/store/authStore';
import { useVirtualAccountStore } from '@/app/store/virtualAccountStore';
import { BridgeVirtualAccountSourceCurrency } from '@/app/types/BridgeTypes';
import { Wallet } from '@/app/types/WalletTypes';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    Modal,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

interface VirtualAccountVerificationModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (currency: BridgeVirtualAccountSourceCurrency, destinationAddress: string) => void;
  selectedCurrency: BridgeVirtualAccountSourceCurrency | null;
  customerId: string;
}

export function VirtualAccountVerificationModal({
  visible,
  onClose,
  onConfirm,
  selectedCurrency,
  customerId,
}: VirtualAccountVerificationModalProps) {
  const { user, profile, wallets } = useAuthStore();
  const { getVirtualAccountsByCurrency } = useVirtualAccountStore();
  
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const errorColor = useThemeColor({}, 'error');
  const warningColor = useThemeColor({}, 'warning');

  const currencyConfig = selectedCurrency ? getCurrencyConfig(selectedCurrency) : null;

  // Reset form when modal opens/closes
  useEffect(() => {
    if (visible && selectedCurrency) {
      // Set default wallet
      const defaultWallet = wallets?.[0];
      if (defaultWallet) {
        setSelectedWallet(defaultWallet);
      }
    } else {
      setSelectedWallet(null);
      setIsCreating(false);
    }
  }, [visible, selectedCurrency, wallets]);

  // Check for existing accounts in this currency
  const existingAccounts = selectedCurrency ? getVirtualAccountsByCurrency(selectedCurrency) : [];
  const hasActiveAccount = existingAccounts.some(acc => acc.isActive);
  const hasDeactivatedAccount = existingAccounts.some(acc => !acc.isActive);
  
  // Since we're not allowing reactivation anymore, this check is no longer needed
  const canReactivateAny = false;

  const handleConfirm = async () => {
    if (!selectedWallet) {
      Alert.alert('Error', 'Por favor selecciona una wallet de Peyo Pagos');
      return;
    }

    if (!selectedCurrency) {
      Alert.alert('Error', 'Por favor verifica que todos los campos estén completos');
      return;
    }

    const finalAddress = selectedWallet.address;

    // Check if already has active account
    if (hasActiveAccount) {
      Alert.alert(
        'Cuenta Existente',
        `Ya tienes una cuenta virtual activa en ${selectedCurrency.toUpperCase()}. No puedes crear otra.`,
        [{ text: 'OK' }]
      );
      return;
    }

    // If has deactivated account that can be reactivated, suggest that instead
    if (hasDeactivatedAccount && canReactivateAny) {
      Alert.alert(
        'Cuenta Desactivada Encontrada',
        `Tienes una cuenta virtual desactivada en ${selectedCurrency.toUpperCase()} que puede ser reactivada. ¿Prefieres reactivarla en lugar de crear una nueva?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Reactivar Existente', onPress: () => onClose() },
          { text: 'Crear Nueva', onPress: () => proceedWithCreation(finalAddress) },
        ]
      );
      return;
    }

    await proceedWithCreation(finalAddress);
  };

  const proceedWithCreation = async (address: string) => {
    setIsCreating(true);
    try {
      await onConfirm(selectedCurrency!, address);
    } finally {
      setIsCreating(false);
    }
  };

  const renderUserInfo = () => (
    <View style={[styles.section, { backgroundColor: cardColor, borderColor }]}>
      <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
        Información del Usuario
      </ThemedText>
      
      <View style={styles.infoRow}>
        <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>Email:</ThemedText>
        <ThemedText style={[styles.infoValue, { color: textColor }]}>{user?.email}</ThemedText>
      </View>
      
      {profile?.first_name && (
        <View style={styles.infoRow}>
          <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>Nombre:</ThemedText>
          <ThemedText style={[styles.infoValue, { color: textColor }]}>
            {profile.first_name} {profile.last_name || ''}
          </ThemedText>
        </View>
      )}
      
      {user?.phone && (
        <View style={styles.infoRow}>
          <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>Teléfono:</ThemedText>
          <ThemedText style={[styles.infoValue, { color: textColor }]}>
            {user.phone}
          </ThemedText>
        </View>
      )}
      
      <View style={styles.infoRow}>
        <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>Customer ID:</ThemedText>
        <ThemedText style={[styles.infoValue, { color: textColor, fontSize: 12 }]}>
          {customerId}
        </ThemedText>
      </View>
    </View>
  );

  const renderAccountInfo = () => (
    <View style={[styles.section, { backgroundColor: cardColor, borderColor }]}>
      <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
        Detalles de la Cuenta Virtual
      </ThemedText>
      
      {currencyConfig && (
        <>
          <View style={styles.currencyHeader}>
            <Text style={styles.currencyFlag}>{currencyConfig.flag}</Text>
            <View style={styles.currencyDetails}>
              <ThemedText style={[styles.currencyName, { color: textColor }]}>
                {currencyConfig.name}
              </ThemedText>
              <ThemedText style={[styles.currencyCode, { color: subtextColor }]}>
                {currencyConfig.code.toUpperCase()} • {currencyConfig.region.toUpperCase()}
              </ThemedText>
            </View>
          </View>

          <View style={styles.accountDetails}>
            <View style={styles.infoRow}>
              <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                Tipo de cuenta:
              </ThemedText>
              <ThemedText style={[styles.infoValue, { color: textColor }]}>
                {currencyConfig.bankingTerms.accountLabel}
              </ThemedText>
            </View>
            
            <View style={styles.infoRow}>
              <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                Payment Rail:
              </ThemedText>
              <ThemedText style={[styles.infoValue, { color: textColor }]}>
                {currencyConfig.paymentRail.toUpperCase()}
              </ThemedText>
            </View>
            
            <View style={styles.infoRow}>
              <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                Comisión:
              </ThemedText>
              <ThemedText style={[styles.infoValue, { color: textColor }]}>
                0.1%
              </ThemedText>
            </View>
          </View>
        </>
      )}
    </View>
  );

  const renderDestinationInfo = () => (
    <View style={[styles.section, { backgroundColor: cardColor, borderColor }]}>
      <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
        Wallet de Destino
      </ThemedText>

      <ThemedText style={[styles.inputLabel, { color: subtextColor }]}>
        Los fondos recibidos se convertirán y enviarán a tu wallet de Peyo Pagos:
      </ThemedText>

      {/* Wallet Selector - Only show if user has multiple wallets */}
      {wallets && wallets.length > 1 ? (
        <TouchableOpacity
          style={[
            styles.walletSelector,
            { backgroundColor: backgroundColor, borderColor }
          ]}
          onPress={() => setShowWalletSelector(true)}
        >
          <View style={styles.walletSelectorContent}>
            <Ionicons name="wallet-outline" size={24} color={tintColor} />
            <View style={styles.walletInfo}>
              {selectedWallet ? (
                <>
                  <ThemedText style={[styles.walletName, { color: textColor }]}>
                    {selectedWallet.wallet_name || 'Mi Wallet'}
                  </ThemedText>
                  <ThemedText style={[styles.walletDetails, { color: subtextColor }]}>
                    {selectedWallet.peyo_wallet_id || `${selectedWallet.address.slice(0, 6)}...${selectedWallet.address.slice(-4)}`} • {selectedWallet.chain?.toUpperCase()}
                  </ThemedText>
                </>
              ) : (
                <ThemedText style={[styles.walletPlaceholder, { color: subtextColor }]}>
                  Seleccionar wallet
                </ThemedText>
              )}
            </View>
          </View>
          <Ionicons name="chevron-down" size={20} color={subtextColor} />
        </TouchableOpacity>
      ) : (
        /* Single wallet display - no selector needed */
        selectedWallet && (
          <View style={[styles.singleWalletDisplay, { backgroundColor: backgroundColor + '50', borderColor }]}>
            <View style={styles.singleWalletContent}>
              <Ionicons name="wallet-outline" size={24} color={tintColor} />
              <View style={styles.walletInfo}>
                <ThemedText style={[styles.walletName, { color: textColor }]}>
                  {selectedWallet.wallet_name || 'Mi Wallet'}
                </ThemedText>
                <ThemedText style={[styles.walletDetails, { color: subtextColor }]}>
                  {selectedWallet.peyo_wallet_id || `${selectedWallet.address.slice(0, 6)}...${selectedWallet.address.slice(-4)}`} • {selectedWallet.chain?.toUpperCase()}
                </ThemedText>
              </View>
            </View>
          </View>
        )
      )}

      {/* Selected Wallet Address Display */}
      {selectedWallet && (
        <View style={[styles.addressDisplay, { backgroundColor: backgroundColor + '50', borderColor }]}>
          <ThemedText style={[styles.addressLabel, { color: subtextColor }]}>Dirección:</ThemedText>
          <ThemedText style={[styles.addressText, { color: textColor }]} selectable>
            {selectedWallet.address}
          </ThemedText>
        </View>
      )}

      <ThemedText style={[styles.inputHelp, { color: subtextColor }]}>
        💡 Los fondos se enviarán automáticamente a tu wallet de Peyo Pagos seleccionada
      </ThemedText>
    </View>
  );

  const renderWarnings = () => {
    const warnings = [];
    
    if (hasActiveAccount) {
      warnings.push(
        <View key="active" style={[styles.warningBox, { backgroundColor: errorColor + '10', borderColor: errorColor }]}>
          <Ionicons name="warning" size={20} color={errorColor} />
          <ThemedText style={[styles.warningText, { color: errorColor }]}>
            Ya tienes una cuenta activa en {selectedCurrency?.toUpperCase()}
          </ThemedText>
        </View>
      );
    }
    
    if (hasDeactivatedAccount && !canReactivateAny) {
      warnings.push(
        <View key="deactivated" style={[styles.warningBox, { backgroundColor: warningColor + '10', borderColor: warningColor }]}>
          <Ionicons name="information-circle" size={20} color={warningColor} />
          <ThemedText style={[styles.warningText, { color: warningColor }]}>
            Tienes una cuenta desactivada en {selectedCurrency?.toUpperCase()} que no puede reactivarse. Esta nueva cuenta tendrá diferentes datos bancarios.
          </ThemedText>
        </View>
      );
    }
    
    return warnings.length > 0 ? (
      <View style={styles.warningsSection}>
        {warnings}
      </View>
    ) : null;
  };

  if (!selectedCurrency || !currencyConfig) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <View style={styles.headerContent}>
            <ThemedText style={[styles.title, { color: textColor }]}>
              Verificar Información
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: subtextColor }]}>
              Revisa los datos antes de crear tu cuenta virtual
            </ThemedText>
          </View>
          
          <TouchableOpacity
            style={[styles.closeButton, { borderColor }]}
            onPress={onClose}
          >
            <Ionicons name="close" size={24} color={textColor} />
          </TouchableOpacity>
        </View>

        <ScrollView 
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {renderWarnings()}
          {renderUserInfo()}
          {renderAccountInfo()}
          {renderDestinationInfo()}
          
          <View style={[styles.termsSection, { backgroundColor: cardColor + '80', borderColor }]}>
            <ThemedText style={[styles.termsText, { color: subtextColor }]}>
              Al crear esta cuenta virtual aceptas que:
              {'\n'}• Los fondos recibidos se convertirán automáticamente a crypto
              {'\n'}• Se aplicará una comisión del 0.1% por conversión
              {'\n'}• La cuenta puede tardar hasta 24 horas en activarse completamente
              {'\n'}• Los datos bancarios serán únicos para esta cuenta
            </ThemedText>
          </View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: borderColor }]}>
          <ThemedButton
            title="Cancelar"
            onPress={onClose}
            type="secondary"
            style={styles.footerButton}
          />
          <ThemedButton
            title={isCreating ? "Creando..." : "Crear Cuenta"}
            onPress={handleConfirm}
            disabled={isCreating || hasActiveAccount || !selectedWallet}
            style={styles.footerButton}
            loading={isCreating}
          />
        </View>
      </SafeAreaView>
      
      {/* Wallet Selector Modal */}
      <Modal
        visible={showWalletSelector}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWalletSelector(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.walletSelectorModal, { backgroundColor: cardColor }]}>
            <View style={styles.walletSelectorHeader}>
              <ThemedText style={[styles.walletSelectorTitle, { color: textColor }]}>Seleccionar Wallet</ThemedText>
              <TouchableOpacity onPress={() => setShowWalletSelector(false)}>
                <Ionicons name="close" size={24} color={textColor} />
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              style={styles.walletScrollView}
              contentContainerStyle={styles.walletScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {wallets?.map((wallet) => (
                <TouchableOpacity
                  key={wallet.id}
                  style={[
                    styles.walletItem,
                    { 
                      borderColor: wallet.id === selectedWallet?.id ? tintColor : borderColor,
                      backgroundColor: wallet.id === selectedWallet?.id ? tintColor + '10' : 'transparent'
                    }
                  ]}
                  onPress={() => {
                    setSelectedWallet(wallet);
                    setShowWalletSelector(false);
                  }}
                >
                  <View style={styles.walletItemLeft}>
                    <Ionicons name="wallet-outline" size={24} color={tintColor} />
                  </View>
                  <View style={styles.walletItemCenter}>
                    <ThemedText style={[styles.walletItemTitle, { color: textColor }]}>
                      {wallet.wallet_name || 'Mi Wallet'}
                    </ThemedText>
                    <ThemedText style={[styles.walletItemSubtitle, { color: subtextColor }]}>
                      {wallet.peyo_wallet_id || `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}`} • {wallet.chain?.toUpperCase()}
                    </ThemedText>
                  </View>
                  <View style={styles.walletItemRight}>
                    {wallet.id === selectedWallet?.id ? (
                      <Ionicons name="checkmark-circle" size={20} color={tintColor} />
                    ) : (
                      <Ionicons name="ellipse-outline" size={20} color={borderColor} />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 16,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    flex: 2,
    textAlign: 'right',
  },
  currencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  currencyFlag: {
    fontSize: 32,
    marginRight: 16,
  },
  currencyDetails: {
    flex: 1,
  },
  currencyName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  currencyCode: {
    fontSize: 14,
    fontWeight: '500',
  },
  accountDetails: {
    marginTop: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  inputHelp: {
    fontSize: 12,
    marginTop: 8,
    lineHeight: 16,
  },
  warningsSection: {
    marginVertical: 8,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  warningText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 12,
    flex: 1,
    lineHeight: 20,
  },
  termsSection: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginTop: 16,
  },
  termsText: {
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  footerButton: {
    flex: 1,
  },
  // Wallet selector styles
  walletSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
  },
  walletSelectorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  walletInfo: {
    marginLeft: 12,
    flex: 1,
  },
  walletName: {
    fontSize: 14,
    fontWeight: '600',
  },
  walletDetails: {
    fontSize: 12,
    marginTop: 2,
  },
  walletPlaceholder: {
    fontSize: 14,
  },
  addressDisplay: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  addressLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  addressText: {
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 16,
  },
  // Single wallet display styles
  singleWalletDisplay: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
  },
  singleWalletContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  walletSelectorModal: {
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    minHeight: 400,
  },
  walletSelectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  walletSelectorTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  walletScrollView: {
    flex: 1,
  },
  walletScrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  walletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
    marginVertical: 4,
  },
  walletItemLeft: {
    marginRight: 12,
  },
  walletItemCenter: {
    flex: 1,
  },
  walletItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  walletItemSubtitle: {
    fontSize: 14,
  },
  walletItemRight: {
    marginLeft: 12,
  },
});

export default VirtualAccountVerificationModal;