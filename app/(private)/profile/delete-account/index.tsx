import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { ValidationErrorModal } from "@/app/components/shared/ValidationErrorModal";
import { useRouter } from "expo-router";
import React, { useState, useEffect } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { accountDeletionService } from "@/app/services/accountDeletionService";
import useAuthStore from "@/app/store/authStore";

interface RequirementItemProps {
  text: string;
  passed: boolean | null;
  loading?: boolean;
}

const RequirementItem: React.FC<RequirementItemProps> = ({ text, passed, loading }) => {
  const textColor = useThemeColor({}, "text");
  const successColor = "#10b981";
  const errorColor = "#ef4444";
  const warningColor = "#f59e0b";

  return (
    <View style={styles.requirementItem}>
      {loading ? (
        <ActivityIndicator size="small" color={warningColor} />
      ) : (
        <Ionicons
          name={passed ? "checkmark-circle" : "close-circle"}
          size={20}
          color={passed ? successColor : errorColor}
        />
      )}
      <ThemedText style={[styles.requirementText, { color: textColor }]}>
        {text}
      </ThemedText>
    </View>
  );
};

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Validation states
  const [balanceCheck, setBalanceCheck] = useState<boolean | null>(null);
  const [transferCheck, setTransferCheck] = useState<boolean | null>(null);
  const [cooldownCheck, setCooldownCheck] = useState<boolean | null>(null);

  // Modal state
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState<
    Array<{ icon: keyof typeof Ionicons.glyphMap; message: string }>
  >([]);

  // Form states
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const cardBackgroundColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const textColor = useThemeColor({}, "text");
  const dangerColor = "#ef4444";

  const predefinedReasons = [
    "Ya no uso la aplicación",
    "Encontré una mejor alternativa",
    "Preocupaciones de seguridad",
    "Problemas con el servicio",
    "Otro (especificar)",
  ];

  useEffect(() => {
    checkEligibility();
  }, []);

  const checkEligibility = async () => {
    if (!user?.email) {
      Alert.alert("Error", "No se pudo obtener el email del usuario");
      router.push('/(private)/profile/security' as any);
      return;
    }

    try {
      setLoading(true);
      const result = await accountDeletionService.checkEligibility(user.email);

      setBalanceCheck(result.validationResults.balanceCheck.passed);
      setTransferCheck(result.validationResults.transferCheck.passed);
      setCooldownCheck(result.validationResults.cooldownCheck.passed);

      if (!result.canProceed && result.errors) {
        // Map errors to validation error format with icons
        const errors: Array<{ icon: keyof typeof Ionicons.glyphMap; message: string }> = [];

        if (result.errors.balanceError) {
          errors.push({
            icon: "wallet-outline",
            message: result.errors.balanceError,
          });
        }

        if (result.errors.transferError) {
          errors.push({
            icon: "time-outline",
            message: result.errors.transferError,
          });
        }

        if (result.errors.cooldownError) {
          errors.push({
            icon: "hourglass-outline",
            message: result.errors.cooldownError,
          });
        }

        setValidationErrors(errors);
        setShowErrorModal(true);
      }
    } catch (error) {
      console.error("Error checking eligibility:", error);
      Alert.alert(
        "Error",
        "No se pudo verificar la elegibilidad. Intenta de nuevo.",
        [{ text: "Volver", onPress: () => router.push('/(private)/profile/security' as any) }]
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!user?.email) {
      Alert.alert("Error", "No se pudo obtener el email del usuario");
      return;
    }

    // Validations
    if (!password) {
      Alert.alert("Error", "Debes ingresar tu contraseña para continuar");
      return;
    }

    if (confirmText !== "ELIMINAR MI CUENTA") {
      Alert.alert(
        "Error",
        'Debes escribir exactamente "ELIMINAR MI CUENTA" para confirmar'
      );
      return;
    }

    if (!reason) {
      Alert.alert("Error", "Por favor selecciona un motivo");
      return;
    }

    if (reason === "Otro (especificar)" && !customReason.trim()) {
      Alert.alert("Error", "Por favor especifica el motivo");
      return;
    }

    // Final confirmation
    Alert.alert(
      "⚠️ Confirmación Final",
      "Esta acción es permanente e irreversible. ¿Estás seguro de que deseas eliminar tu cuenta?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              setSubmitting(true);

              const finalReason =
                reason === "Otro (especificar)" ? customReason : reason;

              const response = await accountDeletionService.createDeletionRequest({
                email: user?.email || "",
                password,
                reason: finalReason,
                confirmText: "ELIMINAR MI CUENTA",
              });

              if (response.requestCreated) {
                Alert.alert(
                  "✅ Solicitud Enviada",
                  "Tu solicitud de eliminación ha sido enviada. Un administrador la revisará en las próximas 24-48 horas.",
                  [
                    {
                      text: "Ver Estado",
                      onPress: () => router.push("/(private)/profile/delete-account/status"),
                    },
                  ]
                );
              } else {
                // Show validation errors using custom modal
                const errors: Array<{ icon: keyof typeof Ionicons.glyphMap; message: string }> = [];

                if (response.errors?.balanceError) {
                  errors.push({
                    icon: "wallet-outline",
                    message: response.errors.balanceError,
                  });
                }

                if (response.errors?.transferError) {
                  errors.push({
                    icon: "time-outline",
                    message: response.errors.transferError,
                  });
                }

                if (response.errors?.cooldownError) {
                  errors.push({
                    icon: "hourglass-outline",
                    message: response.errors.cooldownError,
                  });
                }

                setValidationErrors(errors);
                setShowErrorModal(true);
              }
            } catch (error: any) {
              console.error("Error creating deletion request:", error);
              Alert.alert(
                "Error",
                error.message || "No se pudo enviar la solicitud. Intenta de nuevo."
              );
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const canSubmit =
    balanceCheck === true &&
    transferCheck === true &&
    cooldownCheck === true &&
    !submitting;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.push('/(private)/profile/security' as any)}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Eliminar Cuenta</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        {/* Warning Banner */}
        <View style={[styles.warningBanner, { backgroundColor: dangerColor + "15", borderColor: dangerColor }]}>
          <Ionicons name="warning" size={24} color={dangerColor} />
          <View style={styles.warningContent}>
            <ThemedText style={[styles.warningTitle, { color: dangerColor }]}>
              Acción Permanente e Irreversible
            </ThemedText>
            <ThemedText style={styles.warningText}>
              Una vez eliminada tu cuenta, no podrás recuperar tus datos, historial de transacciones ni saldo.
            </ThemedText>
          </View>
        </View>

        {/* Requirements Section */}
        <View style={[styles.section, { backgroundColor: cardBackgroundColor, borderColor }]}>
          <ThemedText style={styles.sectionTitle}>Requisitos</ThemedText>
          <ThemedText style={styles.sectionSubtitle}>
            Tu cuenta debe cumplir con los siguientes requisitos:
          </ThemedText>

          {loading ? (
            <ActivityIndicator size="large" color={tintColor} style={styles.loader} />
          ) : (
            <View style={styles.requirementsList}>
              <RequirementItem
                text="Saldo en cero en todas las billeteras"
                passed={balanceCheck}
              />
              <RequirementItem
                text="Sin transferencias en los últimos 3 días"
                passed={transferCheck}
              />
              <RequirementItem
                text="Sin solicitudes previas en los últimos 15 días"
                passed={cooldownCheck}
              />
            </View>
          )}
        </View>

        {canSubmit && (
          <>
            {/* Process Info */}
            <View style={[styles.section, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Proceso de Eliminación</ThemedText>
              <View style={styles.infoItem}>
                <Ionicons name="time-outline" size={20} color={tintColor} />
                <ThemedText style={styles.infoText}>
                  Un administrador revisará tu solicitud en 24-48 horas
                </ThemedText>
              </View>
              <View style={styles.infoItem}>
                <Ionicons name="trash-outline" size={20} color={tintColor} />
                <ThemedText style={styles.infoText}>
                  Tu cuenta será eliminada dentro de las 24 horas después de la aprobación
                </ThemedText>
              </View>
            </View>

            {/* Reason Selection */}
            <View style={[styles.section, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Motivo (opcional)</ThemedText>
              {predefinedReasons.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[
                    styles.reasonOption,
                    { borderColor },
                    reason === r && { backgroundColor: tintColor + "15", borderColor: tintColor },
                  ]}
                  onPress={() => setReason(r)}
                >
                  <Ionicons
                    name={reason === r ? "radio-button-on" : "radio-button-off"}
                    size={20}
                    color={reason === r ? tintColor : borderColor}
                  />
                  <ThemedText style={styles.reasonText}>{r}</ThemedText>
                </TouchableOpacity>
              ))}

              {reason === "Otro (especificar)" && (
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor, borderColor, color: textColor },
                  ]}
                  placeholder="Especifica el motivo..."
                  placeholderTextColor={borderColor}
                  value={customReason}
                  onChangeText={setCustomReason}
                  multiline
                  numberOfLines={3}
                />
              )}
            </View>

            {/* Password Verification */}
            <View style={[styles.section, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Verificación de Identidad</ThemedText>
              <ThemedText style={styles.sectionSubtitle}>
                Ingresa tu contraseña para confirmar tu identidad
              </ThemedText>

              <View style={styles.passwordContainer}>
                <TextInput
                  style={[
                    styles.passwordInput,
                    { backgroundColor, borderColor, color: textColor },
                  ]}
                  placeholder="Contraseña"
                  placeholderTextColor={borderColor}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={borderColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Final Confirmation */}
            <View style={[styles.section, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ThemedText style={styles.sectionTitle}>Confirmación Final</ThemedText>
              <ThemedText style={styles.sectionSubtitle}>
                Escribe exactamente "ELIMINAR MI CUENTA" para confirmar
              </ThemedText>

              <TextInput
                style={[
                  styles.input,
                  { backgroundColor, borderColor, color: textColor },
                ]}
                placeholder="ELIMINAR MI CUENTA"
                placeholderTextColor={borderColor}
                value={confirmText}
                onChangeText={setConfirmText}
                autoCapitalize="characters"
              />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[
                styles.submitButton,
                { backgroundColor: dangerColor },
                (!canSubmit || submitting) && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={!canSubmit || submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="trash" size={20} color="#fff" />
                  <ThemedText style={styles.submitButtonText}>
                    Eliminar Mi Cuenta
                  </ThemedText>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Validation Error Modal */}
      <ValidationErrorModal
        visible={showErrorModal}
        title="No puedes eliminar tu cuenta"
        errors={validationErrors}
        onClose={() => {
          setShowErrorModal(false);
          router.push('/(private)/profile/security' as any);
        }}
        buttonText="Entendido"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "600",
  },
  warningBanner: {
    flexDirection: "row",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 20,
  },
  warningContent: {
    flex: 1,
    marginLeft: 12,
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 16,
  },
  loader: {
    marginVertical: 20,
  },
  requirementsList: {
    gap: 12,
  },
  requirementItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  requirementText: {
    fontSize: 14,
    flex: 1,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  reasonOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  reasonText: {
    fontSize: 14,
    flex: 1,
  },
  input: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 14,
    marginTop: 8,
  },
  passwordContainer: {
    position: "relative",
  },
  passwordInput: {
    padding: 12,
    paddingRight: 48,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 14,
  },
  eyeIcon: {
    position: "absolute",
    right: 12,
    top: 12,
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
