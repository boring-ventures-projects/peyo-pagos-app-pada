import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { TransferQrSkeleton } from "@/app/components/transfer/TransferQrSkeleton";
import { WalletSelectorModal } from "@/app/components/wallet/WalletSelectorModal";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { cryptoTransferService } from "@/app/services/cryptoTransferService";
import { supabase } from "@/app/services/supabaseClient";
import { transferQrService } from "@/app/services/transferQrService";
import { walletBalanceService } from "@/app/services/walletBalanceService";
import { useAuthStore } from "@/app/store/authStore";
import { useBridgeStore } from "@/app/store/bridgeStore";
import { useWalletBalanceStore } from "@/app/store/walletBalanceStore";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, usePathname, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface RecipientWallet {
  id: string;
  peyo_wallet_id: string;
  wallet_name: string;
  wallet_color?: string;
  wallet_icon?: string;
  owner_first_name: string;
  owner_last_name: string;
  owner_avatar_url?: string;
  bridge_customer_id?: string;
  bridge_wallet_id: string;
  chain?: string;
  address?: string;
}

export default function TransferQRScreen() {
  const params = useLocalSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile: userProfile, wallets: userWallets } = useAuthStore();
  const { balanceData } = useWalletBalanceStore();
  const { bridgeCustomerId } = useBridgeStore();
  const hasAlertedRef = useRef(false);

  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [recipient, setRecipient] = useState<RecipientWallet | null>(null);
  const [senderWallet, setSenderWallet] = useState<any>(null);
  const [senderWalletBalance, setSenderWalletBalance] = useState<number>(0);
  const [loadingSenderBalance, setLoadingSenderBalance] = useState(false);
  const [findingRecipient, setFindingRecipient] = useState(true);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showWalletSelector, setShowWalletSelector] = useState(false);
  const [loadingWalletChange, setLoadingWalletChange] = useState(false);

  const backgroundColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const errorColor = useThemeColor({}, "error");
  const successColor = useThemeColor({}, "success");

  // Get sender wallet individual balance
  const hasInsufficientBalance = parseFloat(amount || "0") > senderWalletBalance;

  // Helper to get wallet color (default to tint if no color)
  const getWalletColor = (wallet: any) => {
    return wallet?.wallet_color || tintColor;
  };

  // Helper to get wallet icon based on chain
  const getWalletIcon = (chain: string) => {
    switch (chain?.toLowerCase()) {
      case 'solana':
        return '🟣';
      case 'base':
        return '🔵';
      case 'ethereum':
        return '💎';
      default:
        return '💳';
    }
  };

  // Stable params key to avoid re-running on object identity changes
  const paramsKey = JSON.stringify({
    id: (params as any)?.recipientWalletId,
    byId: (params as any)?.findByWalletId,
  });

  // Find recipient wallet and sender wallet when actually on this route
  useEffect(() => {
    console.log('🚀 transfer-qr init. Params:', params);
    console.log('🚀 transfer-qr init. Pathname:', pathname);
    if (!String(pathname || '').includes('/transfer-qr')) return;
    findRecipientWallet();
    findSenderWallet();
  }, [paramsKey, pathname]);

  const loadWalletBalance = async (bridgeWalletId: string) => {
    if (!bridgeCustomerId) return 0;

    try {
      setLoadingSenderBalance(true);
      console.log('💳 Loading wallet balance for:', bridgeWalletId);
      const result = await walletBalanceService.getIndividualWalletBalance(bridgeCustomerId, bridgeWalletId);

      if (result.success && result.data) {
        const balance = parseFloat(result.data.balance);
        console.log('✅ Wallet balance loaded:', balance, result.data.currency);
        return balance;
      } else {
        console.warn('⚠️ Failed to load wallet balance:', result.error);
        return 0;
      }
    } catch (error) {
      console.error('Error loading wallet balance:', error);
      return 0;
    } finally {
      setLoadingSenderBalance(false);
    }
  };

  const findSenderWallet = async () => {
    try {
      if (!user?.id) return;
      const res = await transferQrService.getSenderWalletForUser(user.id);
      if (res.success) {
        console.log('🔍 Sender wallet found:', {
          id: res.data?.id,
          bridge_wallet_id: res.data?.bridge_wallet_id,
          wallet_name: res.data?.wallet_name,
          chain: res.data?.chain,
          address: res.data?.address,
        });
        setSenderWallet(res.data);

        // Load balance for this wallet
        if (res.data?.bridge_wallet_id && bridgeCustomerId) {
          const balance = await loadWalletBalance(res.data.bridge_wallet_id);
          setSenderWalletBalance(balance);
        }
      } else {
        console.error('Could not find sender wallet:', res.error);
      }
    } catch (error) {
      console.error("Error finding sender wallet:", error);
    }
  };

  const findRecipientWallet = async () => {
    setFindingRecipient(true);
    try {
      if (!params.recipientWalletId) {
        throw new Error('No wallet ID provided');
      }

      const res = await transferQrService.getRecipientWalletByPeyoId(String(params.recipientWalletId));

      if (!res.success || !res.data) {
        if (hasAlertedRef.current) return;
        hasAlertedRef.current = true;
        console.warn('⚠️ Wallet not found or missing profile. Error:', res);
        Alert.alert(
          "Wallet no encontrada",
          "No se pudo encontrar la wallet con ese ID",
          [{ text: "OK", onPress: () => router.back() }]
        );
        return;
      }

      // Transform data to match our interface
      const recipientWallet: RecipientWallet = res.data;

      setRecipient(recipientWallet);
    } catch (error) {
      console.error("Error finding recipient wallet:", error);
      if (hasAlertedRef.current) return;
      hasAlertedRef.current = true;
      Alert.alert(
        "Error",
        "Ocurrió un error al buscar la wallet destinataria",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } finally {
      setFindingRecipient(false);
    }
  };

  const handleAmountChange = (text: string) => {
    // Convert comma to period for iOS keyboard compatibility
    const textWithPeriod = text.replace(/,/g, '.');

    // Only allow numbers and one decimal point
    const cleaned = textWithPeriod.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 2) return; // Max 2 decimal places
    setAmount(cleaned);
  };

  const handleContinue = () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert("Error", "Por favor ingresa un monto válido");
      return;
    }

    if (parseFloat(amount) < 1) {
      Alert.alert("Monto mínimo", "El monto mínimo de transferencia es $1.00 USDC");
      return;
    }

    if (hasInsufficientBalance) {
      Alert.alert("Saldo insuficiente", "No tienes suficiente USDC para esta transferencia");
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirmTransfer = async () => {
    if (!recipient) {
      Alert.alert("Error", "No se encontró la wallet destinataria del QR.");
      return;
    }
    if (!senderWallet) {
      Alert.alert("Error", "No se encontró tu wallet de origen.");
      return;
    }
    // Prevent cross-chain internal transfers (Bridge exige que el rail coincida con la chain de cada Bridge Wallet)
    if (senderWallet?.chain && recipient?.bridge_wallet_id && recipient?.chain && senderWallet.chain !== recipient.chain) {
      Alert.alert(
        "Transferencia no válida",
        "No puedes transferir entre wallets de distintas redes. Selecciona una wallet destino en la misma red.",
        [{ text: "OK" }]
      );
      return;
    }
    // Prevent self-transfer to the exact same Bridge Wallet
    if (
      senderWallet?.bridge_wallet_id &&
      recipient?.bridge_wallet_id &&
      senderWallet.bridge_wallet_id === recipient.bridge_wallet_id
    ) {
      Alert.alert(
        "Transferencia no válida",
        "No puedes transferir a la misma wallet de origen y destino. Selecciona otra wallet o destino.",
        [{ text: "OK" }]
      );
      return;
    }
    if (!bridgeCustomerId) {
      // Intentar obtener el bridgeCustomerId directamente desde la DB como fallback
      if (user?.id) {
        const res = await transferQrService.getMyBridgeCustomerIdByUserId(user.id);
        if (res.success) {
          console.log('🔄 Bridge customer id recovered via service fallback:', res.data);
        } else {
          Alert.alert("Error", "Tu cuenta no está habilitada en Bridge para transferencias.");
          return;
        }
      } else {
        Alert.alert("Error", "Tu cuenta no está habilitada en Bridge para transferencias.");
        return;
      }
    }

    setProcessing(true);
    try {
      // Create transfer using Bridge API (wallet-to-wallet)
      const fromCustomerId = bridgeCustomerId || (user?.id ? (await transferQrService.getMyBridgeCustomerIdByUserId(user.id)).data : undefined);
      if (!fromCustomerId) {
        throw new Error('No se pudo obtener tu Bridge customer ID');
      }
      
      // Verify bridge wallet IDs are present
      if (!senderWallet.bridge_wallet_id) {
        throw new Error('Tu wallet no tiene un Bridge Wallet ID asignado');
      }
      if (!recipient.bridge_wallet_id) {
        throw new Error('La wallet destinataria no tiene un Bridge Wallet ID asignado');
      }
      
      console.log('🔍 Transfer details:', {
        fromCustomerId,
        senderWallet: {
          id: senderWallet.id,
          bridge_wallet_id: senderWallet.bridge_wallet_id,
          chain: senderWallet.chain,
          address: senderWallet.address,
        },
        recipient: {
          id: recipient.id,
          bridge_wallet_id: recipient.bridge_wallet_id,
          chain: recipient.chain,
          address: recipient.address,
        }
      });
      
      const transferResult = await cryptoTransferService.transferBetweenCustomers({
        fromCustomerId,
        toCustomerId: recipient.bridge_customer_id!,
        fromWalletId: senderWallet.bridge_wallet_id,
        toWalletId: recipient.bridge_wallet_id,
        fromWalletChain: senderWallet?.chain || "ethereum",
        toWalletChain: recipient?.chain || senderWallet?.chain || "ethereum",
        fromWalletAddress: senderWallet?.address,
        toWalletAddress: recipient?.address,
        amount: parseFloat(amount),
        currency: "usdc",
        description: note || `Transferencia desde ${senderWallet.wallet_name || 'Mi Wallet'} a ${recipient.wallet_name}`,
      });

      if (!transferResult.success) {
        throw new Error(transferResult.error || "Error al crear la transferencia");
      }

      // The backend API already saved the transaction to the database
      // Now refresh transactions to show the new transfer
      console.log('✅ Transfer created via backend, refreshing transactions...');
      
      // Refresh balance and transactions
      if (bridgeCustomerId) {
        try {
          // Use the store to refresh data
          const { refreshAll } = useWalletBalanceStore.getState();
          await refreshAll(bridgeCustomerId);
          console.log('✅ Balance and transactions refreshed');
        } catch (refreshError) {
          console.warn('⚠️ Could not refresh balance/transactions:', refreshError);
          // Don't fail the transfer if refresh fails
        }
      }

      // Success!
      const transferState = (transferResult.data as any)?.state;
      const isInReview = transferState === 'in_review';
      
      Alert.alert(
        "Transferencia creada",
        `${isInReview 
          ? `Tu transferencia de ${amount} USDC está siendo procesada por Bridge. Puede tomar entre 3-5 minutos en completarse.`
          : `Se procesó la transferencia de ${amount} USDC desde ${senderWallet.wallet_name || 'tu wallet'} a ${recipient.wallet_name}.`
        }\n\nDestinatario: ${recipient.owner_first_name} ${recipient.owner_last_name}\nWallet: ${recipient.wallet_name}`,
        [
          {
            text: "OK",
            onPress: () => {
              router.replace("/(private)/home");
            },
          },
        ]
      );
    } catch (error) {
      console.error("Transfer error:", error);
      Alert.alert(
        "Error en la transferencia",
        error instanceof Error ? error.message : "Ocurrió un error al procesar la transferencia"
      );
    } finally {
      setProcessing(false);
      setShowConfirmModal(false);
    }
  };

  if (findingRecipient) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <TransferQrSkeleton />
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (!recipient) {
    return null;
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={24} color={textColor} />
              </TouchableOpacity>
              <ThemedText style={styles.headerTitle}>Enviar USDC</ThemedText>
              <View style={{ width: 24 }} />
            </View>

            {/* Recipient Wallet Info */}
            <View style={[styles.recipientCard, { backgroundColor: cardColor }]}>
              <View style={styles.recipientInfo}>
                <View style={styles.recipientAvatar}>
                  <Ionicons name="wallet-outline" size={50} color={tintColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.recipientWalletName}>
                    {recipient.wallet_name}
                  </ThemedText>
                  <ThemedText style={styles.recipientOwnerName}>
                    {recipient.owner_first_name} {recipient.owner_last_name}
                  </ThemedText>
                  <ThemedText style={[styles.recipientWalletId, { color: subtextColor }]}>
                    {recipient.peyo_wallet_id}
                  </ThemedText>
                </View>
              </View>
            </View>

          {/* Sender wallet selector trigger */}
          {userWallets && userWallets.length > 1 && (
            <TouchableOpacity
              style={[styles.walletSelectorButton, { borderColor, backgroundColor: cardColor }]}
              onPress={() => setShowWalletSelector(true)}
            >
              <Ionicons name="swap-horizontal" size={20} color={tintColor} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ThemedText style={styles.selectorTitle}>Cambiar billetera de origen</ThemedText>
                  {loadingWalletChange && (
                    <ActivityIndicator size="small" color={tintColor} />
                  )}
                </View>
                <ThemedText style={[styles.selectorSubtitle, { color: subtextColor }]}> 
                  Actual: {(senderWallet?.wallet_name || 'Mi Wallet')} {senderWallet?.peyo_wallet_id ? `• ${senderWallet.peyo_wallet_id}` : ''}
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={tintColor} />
            </TouchableOpacity>
          )}

            {/* Sender Wallet Info */}
            {senderWallet && (
              <View style={[styles.senderCard, { backgroundColor: cardColor, borderLeftWidth: 4, borderLeftColor: getWalletColor(senderWallet) }]}>
                <View style={styles.senderCardHeader}>
                  <Text style={styles.walletEmoji}>{getWalletIcon(senderWallet.chain)}</Text>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={[styles.senderLabel, { color: subtextColor }]}>
                      Enviando desde:
                    </ThemedText>
                    <ThemedText style={styles.senderWalletName}>
                      {senderWallet.wallet_name || 'Mi Wallet Principal'}
                    </ThemedText>
                    {!!senderWallet?.peyo_wallet_id && (
                      <ThemedText style={[styles.recipientWalletId, { color: subtextColor }]}>
                        {senderWallet.peyo_wallet_id}
                      </ThemedText>
                    )}
                  </View>
                </View>
              </View>
            )}

            {/* Amount Input */}
            <View style={styles.amountSection}>
              <ThemedText style={styles.sectionLabel}>Monto</ThemedText>
              <View style={[styles.amountInputContainer, { backgroundColor: cardColor }]}>
                <Text style={[styles.currencySymbol, { color: textColor }]}>$</Text>
                <TextInput
                  style={[styles.amountInput, { color: textColor }]}
                  placeholder="0.00"
                  placeholderTextColor={subtextColor}
                  value={amount}
                  onChangeText={handleAmountChange}
                  keyboardType="decimal-pad"
                  autoFocus
                />
                <Text style={[styles.currencyLabel, { color: subtextColor }]}>USDC</Text>
              </View>
              <View>
                {loadingSenderBalance ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color={tintColor} />
                    <ThemedText style={[styles.balanceText, { color: subtextColor }]}>
                      Cargando saldo...
                    </ThemedText>
                  </View>
                ) : (
                  <ThemedText
                    style={[
                      styles.balanceText,
                      { color: hasInsufficientBalance ? errorColor : subtextColor },
                    ]}
                  >
                    Saldo disponible: ${senderWalletBalance.toFixed(3)} USDC
                  </ThemedText>
                )}
                {parseFloat(amount || "0") > 0 && parseFloat(amount) < 1 && (
                  <ThemedText style={[styles.balanceText, { color: errorColor, marginTop: 4 }]}>
                    Monto mínimo: $1.00 USDC
                  </ThemedText>
                )}
              </View>
            </View>

            {/* Note Input */}
            <View style={styles.noteSection}>
              <ThemedText style={styles.sectionLabel}>Nota (opcional)</ThemedText>
              <TextInput
                style={[
                  styles.noteInput,
                  { backgroundColor: cardColor, color: textColor, borderColor },
                ]}
                placeholder="Agregar una nota..."
                placeholderTextColor={subtextColor}
                value={note}
                onChangeText={setNote}
                multiline
                maxLength={100}
              />
            </View>

            {/* Continue Button */}
            <TouchableOpacity
              style={[
                styles.continueButton,
                {
                  backgroundColor:
                    amount && parseFloat(amount) >= 1 && !hasInsufficientBalance && !loadingWalletChange
                      ? tintColor
                      : borderColor,
                },
              ]}
              onPress={handleContinue}
              disabled={!amount || parseFloat(amount) < 1 || hasInsufficientBalance || loadingWalletChange}
            >
              <ThemedText style={styles.continueButtonText}>
                {loadingWalletChange ? 'Cargando wallet...' : 'Continuar'}
              </ThemedText>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Confirmation Modal */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="slide"
        onRequestClose={() => !processing && setShowConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: cardColor }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Confirmar transferencia</ThemedText>
              {!processing && (
                <TouchableOpacity onPress={() => setShowConfirmModal(false)}>
                  <Ionicons name="close" size={24} color={textColor} />
                </TouchableOpacity>
              )}
            </View>

            {/* Transfer Details */}
            <View style={styles.transferDetails}>
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Wallet destino
                </ThemedText>
                <View style={styles.detailValue}>
                  <ThemedText style={styles.detailText}>
                    {recipient.wallet_name}
                  </ThemedText>
                  <ThemedText style={[styles.detailSubtext, { color: subtextColor }]}>
                    {recipient.owner_first_name} {recipient.owner_last_name}
                  </ThemedText>
                  <ThemedText style={[styles.detailSubtext, { color: subtextColor }]}>
                    {recipient.peyo_wallet_id}
                  </ThemedText>
                </View>
              </View>

              {senderWallet && (
                <View style={styles.detailRow}>
                  <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                    Wallet origen
                  </ThemedText>
                  <ThemedText style={[styles.detailText, { flex: 1, textAlign: "right" }]}>
                    {senderWallet.wallet_name || 'Mi Wallet'}
                  </ThemedText>
                </View>
              )}

              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Monto
                </ThemedText>
                <ThemedText style={styles.detailAmount}>${amount} USDC</ThemedText>
              </View>

              {note ? (
                <View style={styles.detailRow}>
                  <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                    Nota
                  </ThemedText>
                  <ThemedText style={[styles.detailText, { flex: 1, textAlign: "right" }]}>
                    {note}
                  </ThemedText>
                </View>
              ) : null}

              <View style={[styles.detailRow, styles.totalRow]}>
                <ThemedText style={styles.totalLabel}>Total a enviar</ThemedText>
                <ThemedText style={[styles.totalAmount, { color: tintColor }]}>
                  ${amount} USDC
                </ThemedText>
              </View>
            </View>

            {/* Confirm Button */}
            <TouchableOpacity
              style={[
                styles.confirmButton,
                { backgroundColor: processing ? borderColor : successColor },
              ]}
              onPress={handleConfirmTransfer}
              disabled={processing}
            >
              {processing ? (
                <ActivityIndicator color="white" />
              ) : (
                <ThemedText style={styles.confirmButtonText}>Confirmar</ThemedText>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Wallet Selector Modal */}
      {userWallets && userWallets.length > 1 && (
        <WalletSelectorModal
          visible={showWalletSelector}
          onClose={() => setShowWalletSelector(false)}
          wallets={userWallets}
          selectedWalletId={senderWallet?.id}
          onWalletSelect={async (wallet) => {
            setShowWalletSelector(false);
            setLoadingWalletChange(true);

            try {
              const { data: walletData, error } = await supabase
                .from('wallets')
                .select('*')
                .eq('id', wallet.id)
                .single();

              if (walletData && !error) {
                console.log('🔄 Updated sender wallet:', {
                  id: walletData.id,
                  bridge_wallet_id: walletData.bridge_wallet_id,
                  wallet_name: walletData.wallet_name,
                  chain: walletData.chain,
                  address: walletData.address,
                });
                setSenderWallet(walletData);

                // Update balance for new wallet
                if (walletData.bridge_wallet_id && bridgeCustomerId) {
                  const balance = await loadWalletBalance(walletData.bridge_wallet_id);
                  setSenderWalletBalance(balance);
                }
              } else {
                console.error('Error loading wallet data:', error);
                setSenderWallet(wallet);
              }
            } catch (error) {
              console.error('Error fetching wallet:', error);
              setSenderWallet(wallet);
            } finally {
              setLoadingWalletChange(false);
            }
          }}
          title="Seleccionar billetera de origen"
          subtitle="Elige la billetera desde la cual enviarás USDC"
        />
      )}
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
  scrollContent: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  recipientCard: {
    borderRadius: 15,
    padding: 15,
    marginBottom: 30,
  },
  recipientInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  recipientAvatar: {
    marginRight: 15,
  },
  recipientWalletName: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 2,
  },
  recipientOwnerName: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 2,
  },
  recipientWalletId: {
    fontSize: 12,
    fontFamily: "monospace",
  },
  senderCard: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  senderCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  walletEmoji: {
    fontSize: 32,
  },
  senderLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  senderWalletName: {
    fontSize: 16,
    fontWeight: "500",
  },
  amountSection: {
    marginBottom: 30,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 10,
  },
  amountInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 15,
    padding: 15,
    marginBottom: 10,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: "500",
    marginRight: 5,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: "600",
  },
  currencyLabel: {
    fontSize: 18,
    fontWeight: "500",
  },
  balanceText: {
    fontSize: 14,
    marginLeft: 5,
  },
  noteSection: {
    marginBottom: 30,
  },
  noteInput: {
    borderRadius: 15,
    padding: 15,
    minHeight: 80,
    borderWidth: 1,
    fontSize: 16,
    textAlignVertical: "top",
  },
  continueButton: {
    borderRadius: 15,
    padding: 18,
    alignItems: "center",
  },
  continueButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 25,
    paddingBottom: 40,
  },
  // Wallet selector styles
  walletSelectorButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  selectorTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  selectorSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
  },
  transferDetails: {
    marginBottom: 25,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 15,
  },
  detailLabel: {
    fontSize: 14,
    flex: 1,
  },
  detailValue: {
    alignItems: "flex-end",
  },
  detailText: {
    fontSize: 16,
    fontWeight: "500",
  },
  detailSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  detailAmount: {
    fontSize: 18,
    fontWeight: "600",
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.1)",
    paddingTop: 15,
    marginTop: 10,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: "bold",
  },
  confirmButton: {
    borderRadius: 15,
    padding: 18,
    alignItems: "center",
  },
  confirmButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },
});