import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useRouter } from "expo-router";
import React, { useState, useEffect } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { accountDeletionService, DeletionStatus } from "@/app/services/accountDeletionService";
import useAuthStore from "@/app/store/authStore";

export default function DeletionStatusScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState<DeletionStatus | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const cardBackgroundColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const textColor = useThemeColor({}, "text");

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    if (!user?.email) {
      Alert.alert("Error", "No se pudo obtener el email del usuario");
      router.back();
      return;
    }

    try {
      setLoading(true);
      const result = await accountDeletionService.getDeletionStatus(user.email);
      setStatus(result);

      if (!result.hasActiveRequest) {
        Alert.alert(
          "Sin Solicitudes",
          "No tienes solicitudes de eliminación activas",
          [{ text: "Volver", onPress: () => router.back() }]
        );
      }
    } catch (error) {
      console.error("Error loading status:", error);
      Alert.alert("Error", "No se pudo cargar el estado de la solicitud");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadStatus();
  };

  const handleCancel = () => {
    if (!status?.deletionRequest) return;

    Alert.alert(
      "Cancelar Solicitud",
      "¿Estás seguro de que deseas cancelar tu solicitud de eliminación?",
      [
        { text: "No", style: "cancel" },
        {
          text: "Sí, Cancelar",
          style: "destructive",
          onPress: async () => {
            try {
              setCancelling(true);
              await accountDeletionService.cancelDeletionRequest({
                email: user?.email || "",
                requestId: status.deletionRequest!.id,
              });

              Alert.alert(
                "✅ Solicitud Cancelada",
                "Tu solicitud de eliminación ha sido cancelada exitosamente",
                [{ text: "OK", onPress: () => router.back() }]
              );
            } catch (error: any) {
              Alert.alert("Error", error.message || "No se pudo cancelar la solicitud");
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  const handleOpenChat = () => {
    if (status?.ticket?.id) {
      router.push(`/(private)/support/tickets/${status.ticket.id}`);
    }
  };

  const getStatusColor = (statusValue: string) => {
    switch (statusValue) {
      case "pending_admin_review":
        return "#f59e0b"; // Orange
      case "approved":
        return "#10b981"; // Green
      case "rejected":
        return "#ef4444"; // Red
      case "completed":
        return "#6b7280"; // Gray
      case "cancelled":
        return "#6b7280"; // Gray
      default:
        return borderColor;
    }
  };

  const getStatusIcon = (statusValue: string) => {
    switch (statusValue) {
      case "pending_admin_review":
        return "time-outline";
      case "approved":
        return "checkmark-circle";
      case "rejected":
        return "close-circle";
      case "completed":
        return "trash";
      case "cancelled":
        return "ban";
      default:
        return "help-circle";
    }
  };

  const getStatusLabel = (statusValue: string) => {
    switch (statusValue) {
      case "pending_admin_review":
        return "Pendiente de Revisión";
      case "approved":
        return "Aprobada";
      case "rejected":
        return "Rechazada";
      case "completed":
        return "Completada";
      case "cancelled":
        return "Cancelada";
      default:
        return statusValue;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={tintColor} />
          <ThemedText style={styles.loadingText}>Cargando estado...</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  if (!status || !status.hasActiveRequest) {
    return null;
  }

  const statusColor = getStatusColor(status.deletionRequest!.status);
  const statusIcon = getStatusIcon(status.deletionRequest!.status);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={tintColor} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Estado de Solicitud</ThemedText>
          <TouchableOpacity onPress={handleRefresh}>
            <Ionicons name="refresh" size={24} color={textColor} />
          </TouchableOpacity>
        </View>

        {/* Status Card */}
        <View style={[styles.statusCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + "15" }]}>
            <Ionicons name={statusIcon as any} size={32} color={statusColor} />
          </View>

          <ThemedText style={styles.statusLabel}>
            {getStatusLabel(status.deletionRequest!.status)}
          </ThemedText>

          <ThemedText style={styles.statusMessage}>
            {status.message}
          </ThemedText>

          {/* Timeline Info */}
          <View style={styles.timeline}>
            <View style={styles.timelineItem}>
              <ThemedText style={styles.timelineLabel}>Solicitado</ThemedText>
              <ThemedText style={styles.timelineValue}>
                {new Date(status.deletionRequest!.requested_at).toLocaleDateString("es-ES", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </ThemedText>
            </View>

            {status.deletionRequest!.approved_at && (
              <View style={styles.timelineItem}>
                <ThemedText style={styles.timelineLabel}>Aprobado</ThemedText>
                <ThemedText style={styles.timelineValue}>
                  {new Date(status.deletionRequest!.approved_at).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </ThemedText>
              </View>
            )}

            {status.deletionRequest!.rejected_at && (
              <View style={styles.timelineItem}>
                <ThemedText style={styles.timelineLabel}>Rechazado</ThemedText>
                <ThemedText style={styles.timelineValue}>
                  {new Date(status.deletionRequest!.rejected_at).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </ThemedText>
              </View>
            )}

            {status.deletionRequest!.deleted_at && (
              <View style={styles.timelineItem}>
                <ThemedText style={styles.timelineLabel}>Eliminado</ThemedText>
                <ThemedText style={styles.timelineValue}>
                  {new Date(status.deletionRequest!.deleted_at).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </ThemedText>
              </View>
            )}
          </View>

          {/* Reason */}
          {status.deletionRequest!.reason && (
            <View style={styles.reasonContainer}>
              <ThemedText style={styles.reasonLabel}>Motivo:</ThemedText>
              <ThemedText style={styles.reasonText}>
                {status.deletionRequest!.reason}
              </ThemedText>
            </View>
          )}

          {/* Rejection Reason */}
          {status.deletionRequest!.rejection_reason && (
            <View style={[styles.rejectionContainer, { backgroundColor: "#ef4444" + "15", borderColor: "#ef4444" }]}>
              <Ionicons name="information-circle" size={20} color="#ef4444" />
              <View style={styles.rejectionContent}>
                <ThemedText style={[styles.rejectionLabel, { color: "#ef4444" }]}>
                  Motivo de Rechazo
                </ThemedText>
                <ThemedText style={styles.rejectionText}>
                  {status.deletionRequest!.rejection_reason}
                </ThemedText>
              </View>
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actionsContainer}>
          {/* Chat with Support */}
          {status.ticket && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: tintColor }]}
              onPress={handleOpenChat}
            >
              <Ionicons name="chatbubble-ellipses" size={20} color="#fff" />
              <ThemedText style={styles.actionButtonText}>Chat con Soporte</ThemedText>
            </TouchableOpacity>
          )}

          {/* Cancel Request */}
          {status.canCancel && (
            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: borderColor },
                cancelling && styles.actionButtonDisabled,
              ]}
              onPress={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="close-circle" size={20} color="#fff" />
                  <ThemedText style={styles.actionButtonText}>Cancelar Solicitud</ThemedText>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Info Box */}
        <View style={[styles.infoBox, { backgroundColor: tintColor + "10", borderColor: tintColor }]}>
          <Ionicons name="information-circle" size={20} color={tintColor} />
          <ThemedText style={styles.infoText}>
            Puedes chatear con el equipo de soporte si tienes preguntas sobre tu solicitud.
          </ThemedText>
        </View>
      </ScrollView>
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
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
    fontWeight: "600",
  },
  statusCard: {
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    marginBottom: 20,
  },
  statusBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  statusLabel: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  statusMessage: {
    fontSize: 14,
    textAlign: "center",
    opacity: 0.7,
    marginBottom: 20,
  },
  timeline: {
    width: "100%",
    gap: 12,
    marginBottom: 16,
  },
  timelineItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timelineLabel: {
    fontSize: 14,
    opacity: 0.7,
  },
  timelineValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  reasonContainer: {
    width: "100%",
    marginTop: 16,
  },
  reasonLabel: {
    fontSize: 12,
    opacity: 0.7,
    marginBottom: 4,
  },
  reasonText: {
    fontSize: 14,
  },
  rejectionContainer: {
    width: "100%",
    flexDirection: "row",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    gap: 12,
  },
  rejectionContent: {
    flex: 1,
  },
  rejectionLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  rejectionText: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  infoBox: {
    flexDirection: "row",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    alignItems: "flex-start",
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
});
