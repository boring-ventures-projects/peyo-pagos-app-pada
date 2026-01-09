import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useWithdrawNavigation } from "@/app/hooks/useWithdrawNavigation";
import { useAuthStore } from "@/app/store/authStore";
import { useBridgeStore } from "@/app/store/bridgeStore";
import { backendApiService } from "@/app/services/backendApiService";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback } from "react";
import {
    Alert,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Map technical error messages to user-friendly Spanish messages
const getErrorMessage = (error: string): string => {
  const errorLower = error.toLowerCase();
  
  if (errorLower.includes('external account not found')) {
    return 'La cuenta bancaria seleccionada no fue encontrada. Por favor selecciona otra cuenta o verifica que la información sea correcta.';
  }
  
  if (errorLower.includes('insufficient funds') || errorLower.includes('insufficient balance')) {
    return 'Fondos insuficientes. Verifica que tengas suficiente saldo en tu wallet para realizar este retiro.';
  }
  
  if (errorLower.includes('account not verified') || errorLower.includes('kyc')) {
    return 'Tu cuenta necesita verificación adicional. Contacta a soporte para completar el proceso.';
  }
  
  if (errorLower.includes('network error') || errorLower.includes('connection')) {
    return 'Error de conexión. Verifica tu internet e intenta nuevamente.';
  }
  
  if (errorLower.includes('rate limit') || errorLower.includes('too many requests')) {
    return 'Has realizado demasiadas solicitudes. Espera un momento e intenta nuevamente.';
  }
  
  if (errorLower.includes('invalid amount') || errorLower.includes('amount')) {
    return 'El monto ingresado no es válido. Verifica que sea mayor a $0 y no exceda tu saldo disponible.';
  }
  
  if (errorLower.includes('maintenance') || errorLower.includes('temporarily unavailable')) {
    return 'El servicio de retiros está temporalmente en mantenimiento. Intenta más tarde.';
  }
  
  if (errorLower.includes('unauthorized') || errorLower.includes('access denied')) {
    return 'No tienes permisos para realizar esta acción. Verifica tu sesión e intenta nuevamente.';
  }
  
  // If no specific error mapping is found, return a generic user-friendly message
  return 'Ocurrió un problema al procesar tu retiro. Por favor intenta nuevamente o contacta a soporte si el problema persiste.';
};

export default function WithdrawalConfirmationScreen() {
  const { method, methodName, destination, destinationName, accountId, amount, walletId, accountName, bankName } = useLocalSearchParams<{ 
    method: string; 
    methodName: string; 
    destination: string; 
    destinationName: string; 
    accountId: string;
    amount: string;
    walletId?: string;
    accountName?: string;
    bankName?: string;
  }>();
  const { navigateToHome } = useWithdrawNavigation();
  const router = useRouter();
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  const successColor = useThemeColor({}, "success");

  const { wallets } = useAuthStore();
  const { bridgeCustomerId } = useBridgeStore();
  const [isCreatingTransfer, setIsCreatingTransfer] = React.useState(false);
  const [transferError, setTransferError] = React.useState<string | null>(null);

  const handleConfirmWithdrawal = useCallback(async () => {
    try {
      setTransferError(null);
      setIsCreatingTransfer(true);

      const value = parseFloat(amount);

      if (!walletId) {
        throw new Error('Wallet ID no disponible');
      }

      if (!accountId) {
        throw new Error('Account ID no disponible');
      }

      console.log('🚀 Creating transfer via backend API:', {
        source: { type: 'wallet', id: walletId },
        destination: { type: 'external_account', id: accountId },
        amount: value.toString(),
        currency: 'USDC'
      });

      const result = await backendApiService.createTransfer({
        source: {
          type: 'wallet',
          id: walletId
        },
        destination: {
          type: 'external_account',
          id: accountId
        },
        amount: value.toString(),
        currency: 'USDC',
        description: `Withdrawal to ${bankName || 'external account'}`
      });

      if (result.success && result.data) {
        console.log('✅ Transfer created successfully via backend:', result.data.transferId);
        Alert.alert(
          'Retiro Exitoso',
          `Tu retiro de $${amount} USDC ha sido procesado exitosamente.\n\nID de transferencia: ${result.data.transferId.slice(0, 8)}...`,
          [{ text: 'Entendido', onPress: () => navigateToHome() }]
        );
      } else {
        const rawError = result.error?.message || 'No se pudo crear el retiro';
        const userFriendlyError = getErrorMessage(rawError);
        console.error('❌ Transfer failed:', rawError);
        setTransferError(rawError);

        Alert.alert(
          'Error en el retiro',
          userFriendlyError,
          [
            { text: 'Reintentar', onPress: () => setTransferError(null) },
            { text: 'Cancelar', style: 'cancel', onPress: () => router.back() }
          ]
        );
      }
    } catch (error) {
      const rawError = error instanceof Error ? error.message : 'Error desconocido';
      const userFriendlyError = getErrorMessage(rawError);
      console.error('💥 Transfer error:', error);
      setTransferError(rawError);

      Alert.alert(
        'Error en el retiro',
        userFriendlyError,
        [
          { text: 'Reintentar', onPress: () => setTransferError(null) },
          { text: 'Cancelar', style: 'cancel', onPress: () => router.back() }
        ]
      );
    } finally {
      setIsCreatingTransfer(false);
    }
  }, [amount, walletId, accountId, bankName, navigateToHome]);

  const handleBackPress = () => {
    router.back();
  };

  return (
    <ThemedView style={{ flex: 1, backgroundColor }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackPress}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={textColor} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <ThemedText style={styles.headerTitle}>Confirmar retiro</ThemedText>
            </View>
          </View>

          {/* Success Icon */}
          <View style={styles.successContainer}>
            <View style={[styles.successIcon, { backgroundColor: successColor }]}>
              <Ionicons name="checkmark" size={48} color="white" />
            </View>
            <ThemedText style={styles.successTitle}>Revisa los detalles</ThemedText>
            <ThemedText style={[styles.successSubtitle, { color: subtextColor }]}>
              Confirma que toda la información sea correcta
            </ThemedText>
          </View>

          {/* Withdrawal Details */}
          <View style={styles.detailsContainer}>
            <View style={[styles.detailCard, { backgroundColor: cardColor, borderColor }]}>
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Método de retiro
                </ThemedText>
                <ThemedText style={styles.detailValue}>
                  {methodName}
                </ThemedText>
              </View>
              
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Destino
                </ThemedText>
                <ThemedText style={styles.detailValue}>
                  {destinationName}
                </ThemedText>
              </View>
              
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Cuenta
                </ThemedText>
                <View style={styles.accountInfo}>
                  <ThemedText style={[styles.detailValue, styles.accountName]}>
                    {bankName || 'Cuenta bancaria'}
                  </ThemedText>
                  <ThemedText style={[styles.detailValue, { color: subtextColor, fontSize: 14 }]}>
                    {accountName || 'Cuenta'} • ••••{accountId?.slice(-4) || '0000'}
                  </ThemedText>
                </View>
              </View>
              
              <View style={styles.detailRow}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Monto
                </ThemedText>
                <ThemedText style={[styles.detailValue, { color: successColor, fontSize: 20, fontWeight: "bold" }]}>
                  ${amount}
                </ThemedText>
              </View>
              
              {/* Bridge handles fees internally - no separate fee display */}
              <View style={[styles.detailRow, styles.totalRow]}>
                <ThemedText style={[styles.detailLabel, { color: subtextColor, fontWeight: "bold" }]}>
                  Total a recibir
                </ThemedText>
                <ThemedText style={[styles.detailValue, { color: successColor, fontSize: 18, fontWeight: "bold" }]}>
                  ${amount} USDC
                </ThemedText>
              </View>
              
              <View style={styles.feeNote}>
                <Ionicons name="information-circle-outline" size={16} color={subtextColor} />
                <ThemedText style={[styles.feeNoteText, { color: subtextColor }]}>
                  Las comisiones son procesadas automáticamente
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[
                styles.confirmButton, 
                { 
                  backgroundColor: isCreatingTransfer ? subtextColor : successColor,
                  opacity: isCreatingTransfer ? 0.6 : 1
                }
              ]}
              onPress={handleConfirmWithdrawal}
              activeOpacity={0.8}
              disabled={isCreatingTransfer}
            >
              <ThemedText style={styles.confirmButtonText}>
                {isCreatingTransfer ? 'Procesando...' : 'Confirmar retiro'}
              </ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.cancelButton, { backgroundColor: cardColor, borderColor }]}
              onPress={handleBackPress}
              activeOpacity={0.8}
            >
              <ThemedText style={styles.cancelButtonText}>
                Cancelar
              </ThemedText>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
  },
  successContainer: {
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 16,
    textAlign: "center",
  },
  detailsContainer: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  detailCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start", // Changed from center to flex-start
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.05)",
    minHeight: 50, // Ensure minimum height for proper spacing
  },
  totalRow: {
    borderBottomWidth: 0,
    borderTopWidth: 2,
    borderTopColor: "rgba(0, 0, 0, 0.1)",
    marginTop: 8,
    paddingTop: 20,
  },
  detailLabel: {
    fontSize: 16,
    fontWeight: "500",
    flex: 0.4, // Take 40% of the width
    marginRight: 12,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: "600",
    flex: 0.6, // Take 60% of the width
    textAlign: "right", // Right-align values
  },
  accountInfo: {
    flex: 0.6,
    alignItems: "flex-end",
  },
  accountName: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "right",
    marginBottom: 2,
  },
  feeNote: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 16,
    gap: 8,
  },
  feeNoteText: {
    fontSize: 12,
    fontStyle: "italic",
    flex: 1,
  },
  buttonContainer: {
    paddingHorizontal: 20,
    gap: 12,
  },
  confirmButton: {
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  confirmButtonText: {
    fontSize: 18,
    fontWeight: "600",
    color: "white",
  },
  cancelButton: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 18,
    fontWeight: "600",
  },
}); 