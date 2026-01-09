/**
 * QR Code Display Component
 * Shows QR code with payment details and actions
 */

import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState, useRef } from 'react';
import {
    Alert,
    Dimensions,
    Image,
    Share,
    StyleSheet,
    TouchableOpacity,
    Animated,
    Platform,
    Modal,
    View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { captureRef } from 'react-native-view-shot';
import { useThemeColor } from '../../hooks/useThemeColor';
import { QRCodeDisplayProps } from '../../types/QRPaymentTypes';
import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const QR_SIZE = Math.min(width * 0.65, 280);

export function QRCodeDisplay({
  qrContent,
  qrImageData,
  bobAmount,
  usdAmount,
  exchangeRate,
  expiresAt,
  onCancel,
  onRefresh,
}: QRCodeDisplayProps) {
  // Animation refs
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const dotsAnim = useRef(new Animated.Value(0)).current;
  
  // Refs for capturing
  const qrCardRef = useRef<View>(null);
  const shareCardRef = useRef<View>(null);
  
  // Modal states
  const [showShareModal, setShowShareModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  // Debug QR data
  console.log('🔍 QRCodeDisplay received data:', {
    qrContentLength: qrContent ? qrContent.length : 0,
    qrContentValue: qrContent,
    qrImageDataLength: qrImageData ? qrImageData.length : 0,
    qrImageDataPreview: qrImageData ? qrImageData.substring(0, 50) + '...' : 'none',
  });

  const [timeRemaining, setTimeRemaining] = useState<string>('');
  
  // Get network name for display
  const getNetworkName = () => {
    if (qrContent && qrContent.includes('ethereum')) return 'Ethereum';
    if (qrContent && qrContent.includes('polygon')) return 'Polygon';
    if (qrContent && qrContent.includes('arbitrum')) return 'Arbitrum';
    return 'USDC'; // Default fallback
  };

  useEffect(() => {
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  
  // Enhanced entrance animations
  useEffect(() => {
    // Initial entrance animation
    Animated.sequence([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Glow animation
    const startGlowAnimation = () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 2500,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 2500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };

    // Animated dots animation
    const startDotsAnimation = () => {
      Animated.loop(
        Animated.timing(dotsAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        })
      ).start();
    };

    // Start animations after entrance
    const timer = setTimeout(() => {
      startGlowAnimation();
      startDotsAnimation();
    }, 1000);

    return () => clearTimeout(timer);
  }, [scaleAnim, opacityAnim, glowAnim, dotsAnim]);

  // Animation interpolations
  const glowInterpolate = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1],
  });

  const dot1Opacity = dotsAnim.interpolate({
    inputRange: [0, 0.2, 0.4, 1],
    outputRange: [0.3, 1, 0.3, 0.3],
  });
  
  const dot2Opacity = dotsAnim.interpolate({
    inputRange: [0, 0.2, 0.4, 0.6, 1],
    outputRange: [0.3, 0.3, 1, 0.3, 0.3],
  });
  
  const dot3Opacity = dotsAnim.interpolate({
    inputRange: [0, 0.4, 0.6, 0.8, 1],
    outputRange: [0.3, 0.3, 0.3, 1, 0.3],
  });

  // QR Logo function
  const getQRLogo = () => {
    return require("@/assets/main-icon.png");
  };

  const updateCountdown = () => {
    const now = new Date().getTime();
    const expiry = new Date(expiresAt).getTime();
    const timeDiff = expiry - now;

    if (timeDiff <= 0) {
      setTimeRemaining('Expirado');
    } else {
      const hours = Math.floor(timeDiff / (1000 * 60 * 60));
      const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
      
      if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeRemaining(`${minutes}m ${seconds}s`);
      }
    }
  };

  const handleShare = async () => {
    try {
      const message = qrContent && qrContent.length > 0 && qrContent.length < 1000 && !qrContent.startsWith('iVBORw0KGgo')
        ? `Paga ${formatCurrency(usdAmount, 'USD')} (${formatCurrency(bobAmount, 'BOB')}) via código QR:\n\n${qrContent}`
        : `Paga ${formatCurrency(usdAmount, 'USD')} (${formatCurrency(bobAmount, 'BOB')}) - Por favor escanea el código QR`;
      
      await Share.share({
        message,
        title: 'Pago QR Peyo Pagos',
      });
    } catch (error) {
      console.error('Error compartiendo QR:', error);
      Alert.alert('Error', 'No se pudo compartir el código QR');
    }
  };

  const handleCopyQR = async () => {
    try {
      if (!qrContent || qrContent.length === 0 || qrContent.length > 1000 || qrContent.startsWith('iVBORw0KGgo')) {
        Alert.alert('Información', 'El código QR es solo imagen y no se puede copiar como texto');
        return;
      }
      await Clipboard.setStringAsync(qrContent);
      Alert.alert('Copiado', 'Datos del código QR copiados al portapapeles');
    } catch (error) {
      console.error('Error copiando QR:', error);
      Alert.alert('Error', 'No se pudo copiar el código QR');
    }
  };

  const handleSaveQR = async () => {
    setSaving(true);
    try {
      if (!qrCardRef.current) {
        Alert.alert("Error", "No se pudo preparar la tarjeta QR.");
        return;
      }

      // Capture the entire QR card as image
      const uri = await captureRef(qrCardRef, {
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

  const handleShareQRImage = () => {
    setShowShareModal(true);
  };

  const handleShareFromModal = async () => {
    try {
      if (!shareCardRef.current) {
        Alert.alert("Error", "No se pudo preparar la tarjeta QR.");
        return;
      }

      // Wait for modal content to render
      await new Promise(resolve => setTimeout(resolve, 500));

      // Capture the share card as image
      const uri = await captureRef(shareCardRef, {
        format: 'png',
        quality: 1.0,
        result: 'tmpfile',
        width: 350,
        height: 500,
      });

      const networkName = getNetworkName();
      
      if (Platform.OS === "ios") {
        await Share.share({
          url: uri,
          message: `Depósito USDC - Red ${networkName}\\nMonto: ${formatCurrency(usdAmount, 'USD')}`,
        });
      } else {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Compartir código QR de depósito",
        });
      }
      
      setShowShareModal(false);
    } catch (error) {
      console.error("Error sharing QR:", error);
      Alert.alert("Error", "No se pudo compartir el código QR");
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: currency === 'BOB' ? 'BOB' : 'USD',
      minimumFractionDigits: 3,
    }).format(amount);
  };

  const formatRate = (rate: number) => {
    return new Intl.NumberFormat('es-BO', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(rate);
  };

  const isExpired = timeRemaining === 'Expirado';

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      {/* Header */}
      <ThemedView style={[styles.headerCard, { backgroundColor: cardBackground }]}>
        <ThemedText style={styles.title}>Código QR Listo</ThemedText>
        <ThemedText style={styles.subtitle}>
          Escanea el código QR para pagar en bolivianos
        </ThemedText>
      </ThemedView>

      {/* QR Code Container */}
      <Animated.View 
        ref={qrCardRef}
        style={[
          styles.qrCard, 
          { 
            backgroundColor: "white",
            transform: [{ scale: scaleAnim }],
            opacity: Animated.multiply(opacityAnim, glowInterpolate),
          }
        ]}
      >
        {/* Enhanced Header with Icon */}
        <View style={styles.cardHeader}>
          <View style={styles.brandingSection}>
            <Image 
              source={require("@/assets/images/icon-light.png")}
              style={styles.headerIcon}
              resizeMode="contain"
            />
            <ThemedText style={[styles.brandSubtitle, { color: "#666" }]}>
              Depósito USDC - {getNetworkName()}
            </ThemedText>
          </View>
        </View>

        <ThemedView style={styles.qrContainer}>
          {!isExpired ? (
            <ThemedView style={styles.qrWrapper}>
              {qrImageData ? (
                <Image
                  source={{ uri: `data:image/png;base64,${qrImageData}` }}
                  style={{ width: QR_SIZE, height: QR_SIZE, resizeMode: 'contain' }}
                />
              ) : qrContent && qrContent.startsWith('iVBORw0KGgo') ? (
                <Image
                  source={{ uri: `data:image/png;base64,${qrContent}` }}
                  style={{ width: QR_SIZE, height: QR_SIZE, resizeMode: 'contain' }}
                />
              ) : qrContent && qrContent.length > 0 && qrContent.length < 1000 ? (
                <QRCode
                  value={qrContent}
                  size={QR_SIZE}
                  backgroundColor="white"
                  color="black"
                  logo={getQRLogo()}
                  logoSize={60}
                  logoBackgroundColor="white"
                  logoMargin={10}
                  logoBorderRadius={8}
                />
              ) : (
                <ThemedText style={styles.expiredText}>Generando QR...</ThemedText>
              )}
            </ThemedView>
          ) : (
            <ThemedView style={[styles.qrWrapper, styles.expiredQR]}>
              <ThemedText style={styles.expiredText}>Código QR Expirado</ThemedText>
              <ThemedText style={styles.expiredIcon}>⏰</ThemedText>
            </ThemedView>
          )}
        </ThemedView>

        {/* QR Actions */}
        {!isExpired && (
          <ThemedView style={styles.qrActions}>
            {qrContent && qrContent.length > 0 && !qrContent.startsWith('iVBORw0KGgo') && (
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleCopyQR}
              >
                <ThemedText style={[styles.actionText, { color: tintColor }]}>
                  Copiar Datos QR
                </ThemedText>
              </TouchableOpacity>
            )}
            
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleShare}
            >
              <ThemedText style={[styles.actionText, { color: tintColor }]}>
                Compartir
              </ThemedText>
            </TouchableOpacity>
          </ThemedView>
        )}

        {/* Enhanced Footer with Animated Dots */}
        <View style={styles.cardFooter}>
          <View style={styles.footerDots}>
            <Animated.View style={[
              styles.dot, 
              { backgroundColor: "#4A90E2", opacity: dot1Opacity }
            ]} />
            <Animated.View style={[
              styles.dot, 
              { backgroundColor: "#4A90E2", opacity: dot2Opacity }
            ]} />
            <Animated.View style={[
              styles.dot, 
              { backgroundColor: "#4A90E2", opacity: dot3Opacity }
            ]} />
          </View>
          <ThemedText style={[styles.footerText, { color: "#666" }]}>
            Escanea para depositar
          </ThemedText>
        </View>
      </Animated.View>

      {/* Payment Details */}
      <ThemedView style={[styles.detailsCard, { backgroundColor: cardBackground }]}>
        <ThemedText style={styles.detailsTitle}>Detalles del Pago</ThemedText>
        
        <ThemedView style={styles.amountSection}>
          <ThemedView style={styles.amountRow}>
            <ThemedText style={styles.amountLabel}>Monto USD:</ThemedText>
            <ThemedText style={styles.usdAmount}>
              {formatCurrency(usdAmount, 'USD')}
            </ThemedText>
          </ThemedView>
          
          <ThemedView style={styles.amountRow}>
            <ThemedText style={styles.amountLabel}>Monto BOB:</ThemedText>
            <ThemedText style={[styles.bobAmount, { color: '#34C759' }]}>
              {formatCurrency(bobAmount, 'BOB')}
            </ThemedText>
          </ThemedView>
        </ThemedView>

        <ThemedView style={styles.rateSection}>
          <ThemedText style={styles.rateText}>
            Tasa de cambio: 1 USD = {formatRate(exchangeRate)} BOB
          </ThemedText>
        </ThemedView>

        {/* Timer */}
        <ThemedView style={styles.timerSection}>
          <ThemedText style={styles.timerLabel}>
            {isExpired ? 'Estado:' : 'Expira en:'}
          </ThemedText>
          <ThemedText style={[
            styles.timerValue,
            { color: isExpired ? '#FF3B30' : timeRemaining.includes('m') && !timeRemaining.includes('h') ? '#FF9500' : tintColor }
          ]}>
            {isExpired ? 'Expirado' : timeRemaining}
          </ThemedText>
        </ThemedView>
      </ThemedView>

      {/* Instructions */}
      <ThemedView style={[styles.instructionsCard, { backgroundColor: cardBackground }]}>
        <ThemedText style={styles.instructionsTitle}>Cómo Pagar</ThemedText>
        <ThemedView style={styles.instructionsList}>
          <ThemedText style={styles.instructionItem}>
            1. Abre tu aplicación bancaria o billetera digital
          </ThemedText>
          <ThemedText style={styles.instructionItem}>
            2. Escanea este código QR con la cámara de tu aplicación
          </ThemedText>
          <ThemedText style={styles.instructionItem}>
            3. Confirma el monto del pago ({formatCurrency(bobAmount, 'BOB')})
          </ThemedText>
          <ThemedText style={styles.instructionItem}>
            4. Completa el pago en tu aplicación bancaria
          </ThemedText>
        </ThemedView>
      </ThemedView>

      {/* Enhanced Action Buttons */}
      <View style={styles.actionButtons}>
        {!isExpired && (
          <>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: tintColor }]}
              onPress={handleSaveQR}
              disabled={saving}
            >
              <Ionicons name="download-outline" size={24} color="white" />
              <ThemedText style={styles.actionButtonText}>
                {saving ? "Guardando..." : "Guardar QR"}
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: backgroundColor, borderWidth: 1, borderColor },
              ]}
              onPress={handleShareQRImage}
            >
              <Ionicons name="share-outline" size={24} color={tintColor} />
              <ThemedText style={[styles.actionButtonText, { color: tintColor }]}>
                Compartir QR
              </ThemedText>
            </TouchableOpacity>
          </>
        )}
        
        {isExpired ? (
          <ThemedButton
            title="Generar Nuevo QR"
            onPress={onRefresh}
            style={styles.refreshButton}
          />
        ) : (
          <ThemedButton
            title="Cancelar Pago"
            onPress={onCancel}
            type="secondary"
            style={styles.cancelButton}
          />
        )}
      </View>

      {/* Share Modal */}
      <Modal
        visible={showShareModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowShareModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: cardBackground }]}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setShowShareModal(false)}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>

            <View 
              ref={shareCardRef}
              style={[styles.shareContent, { backgroundColor: "white" }]}
              collapsable={false}
            >
              {/* Enhanced Share Header with Icon */}
              <View style={styles.shareHeader}>
                <Image 
                  source={require("@/assets/images/icon-light.png")}
                  style={styles.shareHeaderIcon}
                  resizeMode="contain"
                />
                <ThemedText style={[styles.shareSubtitle, { color: "#666" }]}>
                  Depósito USDC - {getNetworkName()}
                </ThemedText>
              </View>

              {/* QR Code */}
              <View style={styles.shareQRContainer}>
                {qrImageData ? (
                  <Image
                    source={{ uri: `data:image/png;base64,${qrImageData}` }}
                    style={{ width: 200, height: 200, resizeMode: 'contain' }}
                  />
                ) : qrContent && qrContent.startsWith('iVBORw0KGgo') ? (
                  <Image
                    source={{ uri: `data:image/png;base64,${qrContent}` }}
                    style={{ width: 200, height: 200, resizeMode: 'contain' }}
                  />
                ) : qrContent && qrContent.length > 0 && qrContent.length < 1000 ? (
                  <QRCode
                    value={qrContent}
                    size={200}
                    color="#000"
                    backgroundColor="white"
                    logo={getQRLogo()}
                    logoSize={50}
                    logoBackgroundColor="white"
                    logoMargin={8}
                    logoBorderRadius={6}
                  />
                ) : (
                  <ThemedText style={[styles.expiredText, { color: "#000" }]}>Generando QR...</ThemedText>
                )}
              </View>

              {/* Enhanced Share Payment Info */}
              <View style={styles.shareWalletInfo}>
                <ThemedText style={[styles.shareWalletName, { color: "#000" }]}>
                  {formatCurrency(usdAmount, 'USD')}
                </ThemedText>
                <ThemedText style={[styles.shareWalletId, { color: "#4A90E2" }]}>
                  Red: {getNetworkName()}
                </ThemedText>
              </View>

              {/* Share Footer */}
              <View style={styles.shareFooter}>
                <View style={styles.shareFooterDots}>
                  <View style={[styles.dot, { backgroundColor: "#4A90E2" }]} />
                  <View style={[styles.dot, { backgroundColor: "#4A90E260" }]} />
                  <View style={[styles.dot, { backgroundColor: "#4A90E230" }]} />
                </View>
              </View>
            </View>

            {/* Share Button */}
            <TouchableOpacity
              style={[styles.shareButton, { backgroundColor: tintColor }]}
              onPress={handleShareFromModal}
            >
              <Ionicons name="share-outline" size={24} color="white" />
              <ThemedText style={styles.shareButtonText}>Compartir</ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  headerCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
  },
  qrCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 16,
    alignItems: 'center',
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    minHeight: 480,
    justifyContent: 'space-between',
  },
  qrContainer: {
    marginBottom: 16,
  },
  qrWrapper: {
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: QR_SIZE + 40,
    minHeight: QR_SIZE + 40,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  expiredQR: {
    backgroundColor: '#f5f5f5',
  },
  expiredText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3B30',
    marginBottom: 8,
  },
  expiredIcon: {
    fontSize: 32,
  },
  qrActions: {
    flexDirection: 'row',
    gap: 20,
  },
  actionButtonSmall: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  amountSection: {
    marginBottom: 16,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  amountLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  usdAmount: {
    fontSize: 16,
    fontWeight: '600',
  },
  bobAmount: {
    fontSize: 18,
    fontWeight: '700',
  },
  rateSection: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.1)',
    marginBottom: 12,
  },
  rateText: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.8,
  },
  timerSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timerLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  timerValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  instructionsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  instructionsList: {
    gap: 8,
  },
  instructionItem: {
    fontSize: 14,
    lineHeight: 20,
  },
  buttonsContainer: {
    marginBottom: 32,
  },
  cancelButton: {
    marginBottom: 12,
  },
  refreshButton: {
    marginBottom: 12,
  },
  // Enhanced action button styles
  actionButtons: {
    gap: 15,
    marginBottom: 30,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 15,
    gap: 10,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
  // Enhanced card header styles
  cardHeader: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandingSection: {
    alignItems: 'center',
  },
  brandSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },
  headerIcon: {
    width: 48,
    height: 48,
    marginBottom: 8,
  },
  // Enhanced card footer styles
  cardFooter: {
    width: '100%',
    alignItems: 'center',
    marginTop: 8,
  },
  footerDots: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalContent: {
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
  },
  modalClose: {
    position: "absolute",
    top: 15,
    right: 15,
    zIndex: 1,
  },
  shareContent: {
    padding: 30,
    borderRadius: 15,
    alignItems: "center",
    width: "100%",
  },
  shareHeader: {
    alignItems: "center",
    marginBottom: 30,
  },
  shareHeaderIcon: {
    width: 36,
    height: 36,
    marginBottom: 8,
  },
  shareSubtitle: {
    fontSize: 14,
  },
  shareQRContainer: {
    padding: 20,
    backgroundColor: "white",
    borderRadius: 16,
    marginBottom: 24,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  shareWalletInfo: {
    alignItems: "center",
    marginBottom: 16,
  },
  shareWalletName: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 3,
  },
  shareWalletId: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "monospace",
    marginTop: 4,
  },
  shareFooter: {
    alignItems: 'center',
    marginTop: 16,
  },
  shareFooterDots: {
    flexDirection: 'row',
    gap: 6,
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 15,
    gap: 10,
    marginTop: 20,
    width: "100%",
  },
  shareButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
  },
});