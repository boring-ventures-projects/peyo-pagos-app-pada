/**
 * Simple QR Display Component
 * Focused display with QR code, countdown timer, and instructions
 * Following Meru design reference
 */

import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  Platform,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { captureRef } from 'react-native-view-shot';
import { useThemeColor } from '../../hooks/useThemeColor';
import { sipService } from '../../services/sipService';
import { supabase } from '../../services/supabaseClient';
import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';

const { width } = Dimensions.get('window');
const QR_SIZE = Math.min(width * 0.6, 240); // Larger QR size

interface SimpleQRDisplayProps {
  qrContent: string;
  qrImageData?: string;
  expiresAt: string;
  alias: string; // SIP alias for cancellation
  onExpired: () => void;
  onRefresh: () => void;
  onPaymentSuccess?: () => void;
  onStateChange?: (state: QRDisplayState) => void; // New prop to notify parent of state changes
}

type QRDisplayState = 'active' | 'pending_payment' | 'expired' | 'paid' | 'error';

export function SimpleQRDisplay({
  qrContent,
  qrImageData,
  expiresAt,
  alias,
  onExpired,
  onRefresh,
  onPaymentSuccess,
  onStateChange,
}: SimpleQRDisplayProps) {
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [displayState, setDisplayState] = useState<QRDisplayState>('active');
  const [saving, setSaving] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [finalExpiryDate, setFinalExpiryDate] = useState<string>('');
  
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const qrCardRef = useRef<View>(null);
  const qrImageRef = useRef<View>(null); // Separate ref for just the QR image
  const fiveMinuteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const backgroundColor = useThemeColor({}, 'background');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  // Reset state when a new QR is generated (detected by alias change)
  useEffect(() => {
    if (alias) {
      console.log('🔄 New QR alias detected, resetting state to active:', alias);
      setDisplayState('active');
      setCheckingPayment(false);

      // Clear any existing polling
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    }
  }, [alias]); // Only monitor alias changes as it's unique per QR

  // Main effect: Handle timing, polling, and state management
  useEffect(() => {
    const now = new Date().getTime();
    const userDisplayExpiry = now + (5 * 60 * 1000); // 5 minutes for user display
    const finalExpiryTime = new Date(expiresAt).getTime(); // Actual SIP expiry (1 hour)
    
    // Set final expiry date for display in pending state
    const finalDate = new Date(finalExpiryTime);
    if (!isNaN(finalDate.getTime())) {
      setFinalExpiryDate(finalDate.toLocaleString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }));
    } else {
      console.warn('Invalid expiry date:', expiresAt);
      setFinalExpiryDate('1 hora después de generado');
    }

    console.log('🕐 QR Timer setup:', {
      now,
      userDisplayExpiry,
      finalExpiryTime,
      alias
    });

    // Start polling for payment status every 10 seconds
    const startPolling = () => {
      pollingIntervalRef.current = setInterval(async () => {
        await checkPaymentStatus();
      }, 10000); // Check every 10 seconds
    };

    // Set up 5-minute timer to switch to "pending payment" state
    const userDisplayTimer = setTimeout(() => {
      console.log('⏰ 5 minutes elapsed, switching to pending payment state');
      setDisplayState('pending_payment');
      startPolling(); // Start polling when we switch to pending state
      // Notify parent component of state change
      if (onStateChange) {
        onStateChange('pending_payment');
      }
      // NO llamar onExpired() para evitar regeneración automática
      // onExpired();
    }, 5 * 60 * 1000); // 5 minutes in milliseconds

    // Set up countdown timer
    const countdownInterval = setInterval(() => {
      const currentTime = new Date().getTime();
      const timeLeft = userDisplayExpiry - currentTime;

      if (timeLeft <= 0) {
        setTimeRemaining(0);
      } else {
        setTimeRemaining(timeLeft);
      }
    }, 1000);

    // Cleanup function
    return () => {
      clearInterval(countdownInterval);
      clearTimeout(userDisplayTimer);
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [expiresAt, alias]);

  // Check payment status using Edge Function
  const checkPaymentStatus = async () => {
    if (checkingPayment || displayState === 'paid' || displayState === 'expired') {
      return;
    }

    setCheckingPayment(true);
    try {
      console.log('🔍 Checking payment status for alias:', alias);
      
      const { data, error } = await supabase.functions.invoke('qr-payment-processor', {
        body: {
          action: 'check_single_qr',
          qrAlias: alias,
        },
      });

      if (error) {
        console.error('❌ Error checking payment status:', error);
        return;
      }

      if (data?.success && data?.status) {
        console.log('📊 Payment status response:', JSON.stringify(data, null, 2));
        
        // Edge Function returns simplified status directly
        const paymentStatus = data.status;
        console.log('🔍 Payment status from Edge Function:', paymentStatus);
        
        if (paymentStatus === 'PAGADO') {
          console.log('✅ Payment confirmed! QR was paid.');
          setDisplayState('paid');
          
          // Notify parent component of state change
          if (onStateChange) {
            onStateChange('paid');
          }
          
          // Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
          }
          
          // Call success callback
          if (onPaymentSuccess) {
            onPaymentSuccess();
          }
        } else if (['EXPIRADO', 'INHABILITADO', 'ERROR', 'CANCELADO', 'EXPIRED', 'CANCELLED'].includes(paymentStatus)) {
          console.log('❌ QR is no longer valid:', paymentStatus);
          setDisplayState('expired');
          
          // Notify parent component of state change
          if (onStateChange) {
            onStateChange('expired');
          }
          
          // Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
          }
        } else if (paymentStatus === 'PENDIENTE') {
          console.log('ℹ️ QR still pending payment from bank');
          // QR is still pending - continue polling
          // No state change needed, stays in current state
        } else {
          console.log('⚠️ Unknown QR status:', paymentStatus);
          // Unknown status - continue polling but log warning
        }
      }
    } catch (error) {
      console.error('❌ Error in checkPaymentStatus:', error);
    } finally {
      setCheckingPayment(false);
    }
  };

  // Pulse animation for QR code
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    );
    
    if (displayState === 'active') {
      pulse.start();
    } else {
      pulse.stop();
    }

    return () => pulse.stop();
  }, [pulseAnim, displayState]);

  const formatTime = (milliseconds: number) => {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    
    // Always show minutes and seconds countdown format for clarity
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const getTimerColor = () => {
    const totalSeconds = Math.floor(timeRemaining / 1000);
    
    // Use color coding based on time remaining
    if (totalSeconds >= 120) return tintColor; // Normal color for more than 2 minutes
    if (totalSeconds >= 60) return '#FF9500'; // Orange for 1-2 minutes
    if (totalSeconds >= 30) return '#FF3B30'; // Red for 30 seconds - 1 minute
    return '#FF3B30'; // Red for final 30 seconds
  };

  const handleSaveQR = async () => {
    setSaving(true);
    try {
      if (!qrImageRef.current) {
        Alert.alert("Error", "No se pudo preparar el código QR para guardar.");
        return;
      }

      // Capture only the QR image (without instructions)
      const uri = await captureRef(qrImageRef, {
        format: 'png',
        quality: 1.0,
        result: 'tmpfile',
      });

      // Use sharing dialog instead of directly saving to gallery
      // This doesn't require permissions on modern Android/iOS
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert("Error", "No se puede compartir en este dispositivo.");
        return;
      }

      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Guardar código QR',
        UTI: 'public.png',
      });

      // Note: User can now choose to save to gallery from the share dialog
    } catch (error) {
      console.error("Error saving QR:", error);
      Alert.alert("Error", "No se pudo guardar el código QR");
    } finally {
      setSaving(false);
    }
  };

  const handleShareQR = async () => {
    try {
      if (!qrImageRef.current) {
        Alert.alert("Error", "No se pudo preparar el código QR para compartir.");
        return;
      }

      // Capture only the QR image (without instructions)
      const uri = await captureRef(qrImageRef, {
        format: 'png',
        quality: 1.0,
        result: 'tmpfile',
      });

      if (Platform.OS === "ios") {
        await Share.share({
          url: uri,
          message: "Imagen del código QR para pago en Peyo Pagos",
        });
      } else {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Compartir código QR",
        });
      }
    } catch (error) {
      console.error("Error sharing QR:", error);
      Alert.alert("Error", "No se pudo compartir el código QR");
    }
  };

  // Render payment success state
  if (displayState === 'paid') {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <View style={[styles.successContainer, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.successIconContainer}>
            <Ionicons name="checkmark-circle" size={64} color="#34C759" />
          </View>
          <ThemedText style={styles.successTitle}>
            ¡Pago Confirmado!
          </ThemedText>
          <ThemedText style={[styles.successMessage, { color: subtextColor }]}>
            Tu pago fue procesado exitosamente. El USDC será acreditado a tu billetera en unos momentos.
          </ThemedText>
          <ThemedButton
            title="Continuar"
            onPress={onRefresh}
            style={styles.refreshButton}
            type="primary"
          />
        </View>
      </ThemedView>
    );
  }

  // Render pending payment state  
  if (displayState === 'pending_payment') {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <View style={[styles.pendingContainer, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.pendingIconContainer}>
            <Ionicons name="time-outline" size={64} color="#FF9500" />
          </View>
          <ThemedText style={styles.pendingTitle}>
            Pago Pendiente
          </ThemedText>
          <ThemedText style={[styles.pendingMessage, { color: subtextColor }]}>
            No hemos recibido tu pago en el tiempo establecido. Si ya realizaste el pago o lo realizas antes del{' '}
            <ThemedText style={{ fontWeight: 'bold' }}>{finalExpiryDate}</ThemedText>, el dinero será acreditado automáticamente a tu cuenta.
          </ThemedText>
          
          {checkingPayment && (
            <View style={styles.checkingContainer}>
              <Ionicons name="refresh" size={20} color={tintColor} />
              <ThemedText style={[styles.checkingText, { color: tintColor }]}>
                Verificando pago...
              </ThemedText>
            </View>
          )}

          <View style={styles.pendingActions}>
            <ThemedButton
              title="Verificar Pago Ahora"
              onPress={checkPaymentStatus}
              style={styles.checkButton}
              type="secondary"
              disabled={checkingPayment}
            />
          </View>
        </View>
      </ThemedView>
    );
  }

  // Render expired state
  if (displayState === 'expired') {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <View style={[styles.expiredContainer, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.expiredIconContainer}>
            <Ionicons name="close-circle" size={64} color="#FF3B30" />
          </View>
          <ThemedText style={styles.expiredTitle}>
            Código QR Expirado
          </ThemedText>
          <ThemedText style={[styles.expiredMessage, { color: subtextColor }]}>
            El código QR ha expirado o fue cancelado por el banco. Por favor, genera un nuevo código para continuar.
          </ThemedText>
          <ThemedButton
            title="Generar Nuevo Código"
            onPress={onRefresh}
            style={styles.refreshButton}
            type="primary"
          />
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      {/* QR Instructions - Moved to top for better visibility */}
      <View style={[styles.instructionsCard, { backgroundColor: cardColor, borderColor }]}>
        <ThemedText style={[styles.instructionsTitle, { color: textColor }]}>
          Pasos para completar el pago:
        </ThemedText>
        <View style={styles.instructionsList}>
          <View style={styles.instructionItem}>
            <View style={[styles.stepNumber, { backgroundColor: tintColor }]}>
              <ThemedText style={styles.stepText}>1</ThemedText>
            </View>
            <ThemedText style={[styles.instructionText, { color: textColor }]}>
              Abre tu aplicación bancaria
            </ThemedText>
          </View>
          <View style={styles.instructionItem}>
            <View style={[styles.stepNumber, { backgroundColor: tintColor }]}>
              <ThemedText style={styles.stepText}>2</ThemedText>
            </View>
            <ThemedText style={[styles.instructionText, { color: textColor }]}>
              Escanea este código QR
            </ThemedText>
          </View>
          <View style={styles.instructionItem}>
            <View style={[styles.stepNumber, { backgroundColor: tintColor }]}>
              <ThemedText style={styles.stepText}>3</ThemedText>
            </View>
            <ThemedText style={[styles.instructionText, { color: textColor }]}>
              Confirma el pago en tu app
            </ThemedText>
          </View>
        </View>
        <ThemedText style={[styles.completionNote, { color: '#34C759' }]}>
          El saldo se acreditará automáticamente en tu cuenta.
        </ThemedText>
      </View>

      {/* Main QR Card */}
      <View
        ref={qrCardRef}
        style={[styles.qrCard, { backgroundColor: 'white' }]}
        collapsable={false}
      >
        {/* QR Code */}
        <Animated.View
          ref={qrImageRef}
          style={[
            styles.qrContainer,
            styles.qrImageContainer, // Additional styling for capture
            { transform: [{ scale: pulseAnim }] }
          ]}
          collapsable={false}
        >
          {qrImageData ? (
            <Image
              source={{ uri: `data:image/png;base64,${qrImageData}` }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          ) : qrContent && qrContent.startsWith('iVBORw0KGgo') ? (
            <Image
              source={{ uri: `data:image/png;base64,${qrContent}` }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          ) : qrContent && qrContent.length > 0 && qrContent.length < 1000 ? (
            <QRCode
              value={qrContent}
              size={QR_SIZE}
              backgroundColor="white"
              color="black"
              logo={require("@/assets/main-icon.png")}
              logoSize={40}
              logoBackgroundColor="white"
              logoMargin={8}
              logoBorderRadius={8}
            />
          ) : (
            <View style={styles.loadingQR}>
              <ThemedText style={[styles.loadingText, { color: '#666' }]}>
                Generando QR...
              </ThemedText>
            </View>
          )}
        </Animated.View>

        {/* Countdown Timer */}
        <View style={styles.timerContainer}>
          <ThemedText style={[styles.timerLabel, { color: subtextColor }]}>
            Se verifica automáticamente en
          </ThemedText>
          <ThemedText style={[styles.timerValue, { color: getTimerColor() }]}>
            {formatTime(timeRemaining)}
          </ThemedText>
          {checkingPayment && (
            <View style={styles.checkingContainer}>
              <Ionicons name="refresh" size={16} color="#FF9500" />
              <ThemedText style={[styles.checkingText, { color: '#FF9500' }]}>
                Verificando pago...
              </ThemedText>
            </View>
          )}
        </View>

      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: tintColor }]}
          onPress={handleSaveQR}
          disabled={saving}
        >
          <Ionicons name="download-outline" size={20} color="white" />
          <ThemedText style={styles.actionButtonText}>
            {saving ? "Guardando..." : "Guardar"}
          </ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: cardColor, borderWidth: 1, borderColor }]}
          onPress={handleShareQR}
        >
          <Ionicons name="share-outline" size={20} color={tintColor} />
          <ThemedText style={[styles.actionButtonText, { color: tintColor }]}>
            Compartir
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Important Notice - Updated text */}
      <View style={[styles.noticeCard, { backgroundColor: 'rgba(33, 150, 243, 0.1)', borderColor: '#2196F3' }]}>
        <Ionicons name="information-circle" size={20} color="#2196F3" />
        <ThemedText style={[styles.noticeText, { color: '#1565C0' }]}>
          Puedes salir de esta pantalla. El código QR seguirá activo hasta que se complete el pago o expire.
        </ThemedText>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  qrCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  qrContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  qrImageContainer: {
    backgroundColor: 'white',
    padding: 20, // Add padding around QR for better capture
    borderRadius: 12,
  },
  qrImage: {
    width: QR_SIZE,
    height: QR_SIZE,
  },
  loadingQR: {
    width: QR_SIZE,
    height: QR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  timerContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  timerLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  timerValue: {
    fontSize: 32,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  // Checking status styles
  checkingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  checkingText: {
    fontSize: 12,
    fontWeight: '500',
  },
  instructionsCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    marginBottom: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  instructionsList: {
    width: '100%',
    marginBottom: 16,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  instructionText: {
    fontSize: 14,
    flex: 1,
    fontWeight: '500',
  },
  completionNote: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  noticeText: {
    fontSize: 12,
    flex: 1,
    marginLeft: 8,
    lineHeight: 16,
    fontWeight: '500',
  },
  // Success state styles
  successContainer: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 40,
  },
  successIconContainer: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    color: '#34C759',
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  // Pending payment state styles
  pendingContainer: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 40,
  },
  pendingIconContainer: {
    marginBottom: 16,
  },
  pendingTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    color: '#FF9500',
    textAlign: 'center',
  },
  pendingMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  pendingActions: {
    width: '100%',
    gap: 12,
    marginTop: 4,
  },
  checkButton: {
    marginBottom: 8,
  },
  // Expired state styles
  expiredContainer: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 40,
  },
  expiredIconContainer: {
    marginBottom: 16,
  },
  expiredTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    color: '#FF3B30',
    textAlign: 'center',
  },
  expiredMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  refreshButton: {
    minWidth: 200,
  },
  // Action buttons styles
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
    paddingHorizontal: 8,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
  },
});