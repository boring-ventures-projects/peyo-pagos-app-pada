import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import {
    Alert,
    Modal,
    ScrollView,
    Share,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemeColor } from '../../hooks/useThemeColor';
import { ThemedButton } from '../ThemedButton';
import { ThemedText } from '../ThemedText';
import { ThemedView } from '../ThemedView';

interface InvoiceDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  invoiceId: string;
  address: string;
  amount: number;
  currency: string;
  blockchain: string;
  usdAmount: string;
  cryptoAmount: string;
  expirationTime?: number;
}

export const InvoiceDetailsModal: React.FC<InvoiceDetailsModalProps> = ({
  visible,
  onClose,
  invoiceId,
  address,
  amount,
  currency,
  blockchain,
  usdAmount,
  cryptoAmount,
  expirationTime,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  const handleCopy = async (text: string, field: string) => {
    try {
      await Clipboard.setStringAsync(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (error) {
      Alert.alert('Error', 'No se pudo copiar al portapapeles');
    }
  };

  const handleShare = async () => {
    try {
      const shareText = `Invoice Moon Reserve\n\nMonto: $${amount.toFixed(3)}\nDirección: ${address}\nRed: ${blockchain}\nMoneda: ${currency}`;
      
      await Share.share({
        message: shareText,
        title: 'Invoice Moon Reserve',
      });
    } catch (error) {
      Alert.alert('Error', 'No se pudo compartir el invoice');
    }
  };

  const formatExpirationTime = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleString('es-ES', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getBlockchainName = (blockchainId: string) => {
    const names: Record<string, string> = {
      'POLY': 'Polygon',
      'ETH': 'Ethereum',
      'BSC': 'BNB Smart Chain',
    };
    return names[blockchainId] || blockchainId;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <SafeAreaView style={styles.safeArea}>
          {/* Header */}
          <View style={styles.header}>
            <ThemedButton
              title="Cerrar"
              type="text"
              onPress={onClose}
              style={styles.closeButton}
            />
            <ThemedText style={[styles.title, { color: textColor }]}>
              Detalles del Invoice
            </ThemedText>
            <TouchableOpacity onPress={handleShare} style={styles.shareButton}>
              <Ionicons name="share-outline" size={24} color={tintColor} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Invoice ID */}
            <View style={[styles.section, { backgroundColor: cardBackground }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="receipt-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                  ID del Invoice
                </ThemedText>
              </View>
              <View style={styles.copyContainer}>
                <ThemedText style={[styles.copyText, { color: subtextColor }]}>
                  {invoiceId}
                </ThemedText>
                <TouchableOpacity
                  onPress={() => handleCopy(invoiceId, 'invoiceId')}
                  style={styles.copyButton}
                >
                  <Ionicons
                    name={copiedField === 'invoiceId' ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={copiedField === 'invoiceId' ? '#10B981' : tintColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Amount Information */}
            <View style={[styles.section, { backgroundColor: cardBackground }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="cash-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                  Monto
                </ThemedText>
              </View>
              <View style={styles.amountContainer}>
                <ThemedText style={[styles.amountLabel, { color: subtextColor }]}>
                  USD
                </ThemedText>
                <ThemedText style={[styles.amountValue, { color: textColor }]}>
                  ${usdAmount}
                </ThemedText>
              </View>
              <View style={styles.amountContainer}>
                <ThemedText style={[styles.amountLabel, { color: subtextColor }]}>
                  {currency}
                </ThemedText>
                <ThemedText style={[styles.amountValue, { color: textColor }]}>
                  {cryptoAmount}
                </ThemedText>
              </View>
            </View>

            {/* Payment Address */}
            <View style={[styles.section, { backgroundColor: cardBackground }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="location-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                  Dirección de Pago
                </ThemedText>
              </View>
              <View style={styles.copyContainer}>
                <ThemedText style={[styles.copyText, { color: subtextColor }]}>
                  {address}
                </ThemedText>
                <TouchableOpacity
                  onPress={() => handleCopy(address, 'address')}
                  style={styles.copyButton}
                >
                  <Ionicons
                    name={copiedField === 'address' ? 'checkmark' : 'copy-outline'}
                    size={16}
                    color={copiedField === 'address' ? '#10B981' : tintColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Blockchain Information */}
            <View style={[styles.section, { backgroundColor: cardBackground }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="globe-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                  Red y Moneda
                </ThemedText>
              </View>
              <View style={styles.infoRow}>
                <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                  Red:
                </ThemedText>
                <ThemedText style={[styles.infoValue, { color: textColor }]}>
                  {getBlockchainName(blockchain)}
                </ThemedText>
              </View>
              <View style={styles.infoRow}>
                <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                  Moneda:
                </ThemedText>
                <ThemedText style={[styles.infoValue, { color: textColor }]}>
                  {currency}
                </ThemedText>
              </View>
            </View>

            {/* Expiration Time */}
            {expirationTime && (
              <View style={[styles.section, { backgroundColor: cardBackground }]}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="time-outline" size={20} color={tintColor} />
                  <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                    Válido hasta
                  </ThemedText>
                </View>
                <ThemedText style={[styles.expirationText, { color: subtextColor }]}>
                  {formatExpirationTime(expirationTime)}
                </ThemedText>
              </View>
            )}

            {/* Instructions */}
            <View style={styles.instructionsSection}>
              <View style={styles.instructionsHeader}>
                <Ionicons name="information-circle-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.instructionsTitle, { color: textColor }]}>
                  Instrucciones de Pago
                </ThemedText>
              </View>
              <View style={styles.instructionsList}>
                <View style={styles.instructionItem}>
                  <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>
                    1
                  </ThemedText>
                  <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                    Copia la dirección de pago
                  </ThemedText>
                </View>
                <View style={styles.instructionItem}>
                  <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>
                    2
                  </ThemedText>
                  <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                    Envía exactamente {cryptoAmount} {currency} a la dirección
                  </ThemedText>
                </View>
                <View style={styles.instructionItem}>
                  <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>
                    3
                  </ThemedText>
                  <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                    Espera la confirmación de la red {getBlockchainName(blockchain)}
                  </ThemedText>
                </View>
                <View style={styles.instructionItem}>
                  <ThemedText style={[styles.instructionNumber, { color: tintColor }]}>
                    4
                  </ThemedText>
                  <ThemedText style={[styles.instructionText, { color: subtextColor }]}>
                    El balance se agregará automáticamente a tu Moon Reserve
                  </ThemedText>
                </View>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  closeButton: {
    minWidth: 80,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  shareButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  copyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.02)',
    padding: 12,
    borderRadius: 8,
  },
  copyText: {
    fontSize: 14,
    fontFamily: 'monospace',
    flex: 1,
    marginRight: 8,
  },
  copyButton: {
    padding: 4,
  },
  amountContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  amountLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  amountValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  expirationText: {
    fontSize: 14,
    fontWeight: '500',
  },
  instructionsSection: {
    marginTop: 24,
    marginBottom: 32,
  },
  instructionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  instructionsList: {
    gap: 12,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  instructionNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.1)',
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 14,
    fontWeight: '600',
  },
  instructionText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
}); 