/**
 * ActiveQRModal Component
 * Modal to handle existing active QR payments before creating new ones
 */

import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { qrAnalyticsService } from "@/app/services/qrAnalyticsService";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from "react-native";

interface ActiveQR {
  id: string;
  transfer_id: string;
  qr_alias: string;
  usd_amount: number;
  bob_amount: number;
  expires_at: string;
  generated_at: string;
  description?: string;
  wallet_name?: string;
}

interface ActiveQRModalProps {
  visible: boolean;
  onClose: () => void;
  activeQR: ActiveQR | null;
  userId: string;
  onQRCancelled: () => void;
  onNavigateHome: () => void;
}

export function ActiveQRModal({
  visible,
  onClose,
  activeQR,
  userId,
  onQRCancelled,
  onNavigateHome,
}: ActiveQRModalProps) {
  const [isCancelling, setIsCancelling] = useState(false);
  
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const backgroundColor = useThemeColor({}, "background");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: currency === 'BOB' ? 'BOB' : 'USD',
      minimumFractionDigits: 3,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    // Convert UTC timestamp to Bolivia local time (GMT-4)
    const utcDate = new Date(dateString);
    // Bolivia is GMT-4, so we subtract 4 hours from UTC
    const boliviaDate = new Date(utcDate.getTime() - (4 * 60 * 60 * 1000));
    
    return boliviaDate.toLocaleString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/La_Paz'
    });
  };

  const getTimeRemaining = () => {
    if (!activeQR) return null;
    
    // Parse UTC timestamps from Supabase
    const expiresAtUTC = new Date(activeQR.expires_at);
    const nowUTC = new Date();
    
    // Convert to Bolivia time (GMT-4) by subtracting 4 hours from UTC for both times
    const expiresAtBolivia = new Date(expiresAtUTC.getTime() - (4 * 60 * 60 * 1000));
    const nowBolivia = new Date(nowUTC.getTime() - (4 * 60 * 60 * 1000));
    
    // Calculate difference in local Bolivia time
    const diffMs = expiresAtBolivia.getTime() - nowBolivia.getTime();
    
    if (diffMs <= 0) return 'Expirado';
    
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (diffHours > 0) {
      return `${diffHours}h ${diffMinutes}m`;
    }
    return `${diffMinutes}m`;
  };

  const handleCancelQR = async () => {
    if (!activeQR) return;

    Alert.alert(
      "Cancelar QR Activo",
      "¿Estás seguro que quieres cancelar el QR activo? Esta acción no se puede deshacer.",
      [
        {
          text: "No, Mantener",
          style: "cancel"
        },
        {
          text: "Sí, Cancelar",
          style: "destructive",
          onPress: async () => {
            setIsCancelling(true);
            try {
              const result = await qrAnalyticsService.cancelActiveQR(userId, activeQR.qr_alias);
              
              if (result.success) {
                Alert.alert(
                  "QR Cancelado",
                  "El QR anterior ha sido cancelado exitosamente. Ahora puedes generar uno nuevo.",
                  [
                    {
                      text: "Continuar",
                      onPress: () => {
                        onQRCancelled();
                        onClose();
                      }
                    }
                  ]
                );
              } else {
                Alert.alert(
                  "Error",
                  result.error || "No se pudo cancelar el QR. Inténtalo de nuevo."
                );
              }
            } catch (error) {
              console.error('Error cancelling QR:', error);
              Alert.alert(
                "Error",
                "Ocurrió un error al cancelar el QR. Inténtalo de nuevo."
              );
            } finally {
              setIsCancelling(false);
            }
          }
        }
      ]
    );
  };

  if (!activeQR) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Header */}
          <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.iconContainer}>
              <Ionicons name="qr-code" size={32} color="#FF9500" />
            </View>
            <ThemedText style={styles.title}>
              QR Activo Detectado
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: subtextColor }]}>
              Ya tienes un QR de depósito pendiente
            </ThemedText>
          </View>
          
          <TouchableOpacity
            style={[styles.closeButton, { backgroundColor: cardColor, borderColor }]}
            onPress={onClose}
          >
            <Ionicons name="close" size={24} color={textColor} />
          </TouchableOpacity>
        </View>

        {/* QR Details Card */}
        <View style={[styles.qrCard, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.qrHeader}>
            <View style={styles.statusBadge}>
              <View style={[styles.statusDot, { backgroundColor: '#FF9500' }]} />
              <ThemedText style={[styles.statusText, { color: '#FF9500' }]}>
                Pendiente
              </ThemedText>
            </View>
            <ThemedText style={[styles.timeRemaining, { color: subtextColor }]}>
              Expira en {getTimeRemaining()}
            </ThemedText>
          </View>

          <View style={styles.amountContainer}>
            <ThemedText style={styles.primaryAmount}>
              {formatCurrency(activeQR.bob_amount, 'BOB')}
            </ThemedText>
            <ThemedText style={[styles.secondaryAmount, { color: subtextColor }]}>
              ≈ {formatCurrency(activeQR.usd_amount, 'USD')}
            </ThemedText>
          </View>

          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Ionicons name="receipt-outline" size={16} color={subtextColor} />
              <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                Referencia:
              </ThemedText>
              <ThemedText style={styles.detailValue} numberOfLines={1}>
                {activeQR.transfer_id}
              </ThemedText>
            </View>

            {activeQR.wallet_name && (
              <View style={styles.detailRow}>
                <Ionicons name="wallet-outline" size={16} color={subtextColor} />
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Billetera:
                </ThemedText>
                <ThemedText style={styles.detailValue} numberOfLines={1}>
                  {activeQR.wallet_name}
                </ThemedText>
              </View>
            )}

            <View style={styles.detailRow}>
              <Ionicons name="time-outline" size={16} color={subtextColor} />
              <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                Creado:
              </ThemedText>
              <ThemedText style={styles.detailValue} numberOfLines={1}>
                {formatDate(activeQR.generated_at)}
              </ThemedText>
            </View>

            <View style={styles.detailRow}>
              <Ionicons name="alarm-outline" size={16} color={subtextColor} />
              <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                Expira:
              </ThemedText>
              <ThemedText style={styles.detailValue} numberOfLines={1}>
                {formatDate(activeQR.expires_at)}
              </ThemedText>
            </View>
          </View>

          {activeQR.description && (
            <View style={[styles.descriptionContainer, { backgroundColor: 'rgba(0,0,0,0.03)' }]}>
              <ThemedText style={[styles.descriptionLabel, { color: subtextColor }]}>
                Descripción:
              </ThemedText>
              <ThemedText style={styles.descriptionText}>
                {activeQR.description}
              </ThemedText>
            </View>
          )}
        </View>

        {/* Info Section */}
        <View style={[styles.infoContainer, { backgroundColor: 'rgba(52, 199, 89, 0.1)' }]}>
          <View style={styles.infoRow}>
            <Ionicons name="information-circle" size={20} color="#34C759" />
            <View style={styles.infoContent}>
              <ThemedText style={[styles.infoTitle, { color: '#34C759' }]}>
                ¿Qué significa esto?
              </ThemedText>
              <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                Ya tienes un QR de depósito activo esperando pago. Solo puedes tener un QR activo a la vez para evitar confusiones.
              </ThemedText>
            </View>
          </View>
        </View>

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            <ThemedButton
              title="Cancelar QR y Crear Nuevo"
              type="secondary"
              size="large"
              onPress={handleCancelQR}
              style={styles.cancelButton}
              disabled={isCancelling}
              loading={isCancelling}
            />
            
            <ThemedButton
              title="Volver al Inicio"
              type="primary"
              size="large"
              onPress={() => {
                onClose();
                onNavigateHome();
              }}
              style={styles.homeButton}
            />
          </View>
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
    marginTop: 20,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 149, 0, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 24,
  },
  qrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  timeRemaining: {
    fontSize: 14,
    fontWeight: '500',
  },
  amountContainer: {
    alignItems: 'center',
    marginBottom: 20,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  primaryAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  secondaryAmount: {
    fontSize: 16,
  },
  detailsContainer: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLabel: {
    fontSize: 14,
    minWidth: 70,
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  descriptionContainer: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 20,
  },
  infoContainer: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 32,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionContainer: {
    gap: 12,
    marginTop: 24,
    paddingBottom: 20,
  },
  cancelButton: {
    borderWidth: 2,
    borderColor: '#FF3B30',
  },
  homeButton: {
    // Primary button styling from ThemedButton
  },
});