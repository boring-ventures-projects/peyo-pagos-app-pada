import { BackButton, CardDetailsDrawer, CardDisplay, CardError, CardLoading } from '@/app/components/cards';
import { AutomaticCardRechargeModal } from '@/app/components/cards/AutomaticCardRechargeModal';
import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useCardStore } from '@/app/store/cardStore';
import { Card } from '@/app/types/Card';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function CardDetailsScreen() {
  const { cardId } = useLocalSearchParams<{ cardId: string }>();
  const [currentCard, setCurrentCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCardDetailsDrawer, setShowCardDetailsDrawer] = useState(false);
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [showAmountSelector, setShowAmountSelector] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState(5);
  
  
  const {
    getCardById,
    isLoading,
    clearError,
  } = useCardStore();

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  const loadCardDetails = useCallback(async () => {
    if (!cardId) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const card = await getCardById(cardId);
      if (card) {
        setCurrentCard(card);
      } else {
        setError('No se pudo encontrar la tarjeta');
      }
    } catch (err) {
      setError('Error cargando detalles de la tarjeta');
    } finally {
      setLoading(false);
    }
  }, [cardId, getCardById]);

  useFocusEffect(
    useCallback(() => {
      loadCardDetails();
    }, [loadCardDetails])
  );


  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <SafeAreaView style={styles.safeArea}>
          <BackButton style={styles.backButton} />
          <View style={styles.loadingContainer}>
            <CardLoading message="Cargando detalles de la tarjeta..." />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (error || !currentCard) {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>
        <SafeAreaView style={styles.safeArea}>
          <BackButton style={styles.backButton} />
          <View style={styles.errorContainer}>
            <CardError 
              error={error || 'Tarjeta no encontrada'} 
              onRetry={() => {
                clearError();
                loadCardDetails();
              }} 
            />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={loadCardDetails}
              tintColor={tintColor}
            />
          }
        >
          {/* Back Button */}
          <BackButton style={styles.backButton} />

          {/* Card Display - without arrow */}
          <CardDisplay
            card={currentCard}
            showFullPAN={false}
            size="large"
            showVirtualIdentifier={true}
            showArrow={false}
            style={styles.cardDisplay}
          />

          {/* Action Buttons */}
          <View style={styles.actionsSection}>
            <ThemedButton
              title="Recargar saldo"
              type="primary"
              onPress={() => setShowAmountSelector(true)}
              style={styles.actionButton}
            />
            <ThemedButton
              title="Ver datos"
              type="outline"
              onPress={() => setShowCardDetailsDrawer(true)}
              style={styles.actionButton}
            />
          </View>

          {/* Balance Information - moved up */}
          <View style={styles.balanceSection}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Balance
            </ThemedText>

            <View style={[styles.infoCard, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.infoRow}>
                <View style={styles.infoLabelContainer}>
                  <Ionicons name="wallet-outline" size={20} color={tintColor} />
                  <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                    Balance total
                  </ThemedText>
                </View>
                <ThemedText style={[styles.balanceValue, { color: textColor }]}>
                  ${formatAmountDisplay(currentCard.balance)}
                </ThemedText>
              </View>

              <View style={styles.infoRow}>
                <View style={styles.infoLabelContainer}>
                  <Ionicons name="cash-outline" size={20} color={tintColor} />
                  <ThemedText style={[styles.infoLabel, { color: subtextColor }]}>
                    Balance disponible
                  </ThemedText>
                </View>
                <ThemedText style={[styles.balanceValue, { color: textColor }]}>
                  ${formatAmountDisplay(currentCard.available_balance)}
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Movements/Transactions Section */}
          <View style={styles.movementsSection}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
              Movimientos
            </ThemedText>

            <View style={[styles.infoCard, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.emptyMovementsContainer}>
                <View style={[styles.emptyMovementsIconContainer, { backgroundColor: `${tintColor}20` }]}>
                  <Ionicons name="receipt-outline" size={32} color={tintColor} />
                </View>
                <ThemedText style={[styles.emptyMovementsTitle, { color: textColor }]}>
                  No hay movimientos recientes
                </ThemedText>
                <ThemedText style={[styles.emptyMovementsDescription, { color: subtextColor }]}>
                  Aquí aparecerán tus transacciones y compras realizadas con esta tarjeta.
                </ThemedText>
              </View>
            </View>
          </View>

        </ScrollView>


        {/* Card Details Drawer */}
        <CardDetailsDrawer
          visible={showCardDetailsDrawer}
          onClose={() => setShowCardDetailsDrawer(false)}
          card={currentCard}
        />

        {/* Amount Selector Modal */}
        <Modal
          visible={showAmountSelector}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowAmountSelector(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.amountSelectorContent, { backgroundColor: cardBackground }]}>
              <View style={styles.amountSelectorHeader}>
                <ThemedText style={[styles.amountSelectorTitle, { color: textColor }]}>
                  ¿Cuánto deseas recargar?
                </ThemedText>
                <TouchableOpacity 
                  onPress={() => setShowAmountSelector(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={24} color={textColor} />
                </TouchableOpacity>
              </View>

              {/* Preset amounts */}
              <View style={styles.presetAmountsContainer}>
                {[5, 10, 25, 50, 100, 250].map((amount) => (
                  <TouchableOpacity
                    key={amount}
                    style={[
                      styles.presetAmount,
                      {
                        backgroundColor: selectedAmount === amount ? tintColor : cardBackground,
                        borderColor: selectedAmount === amount ? tintColor : borderColor,
                      }
                    ]}
                    onPress={() => setSelectedAmount(amount)}
                  >
                    <ThemedText 
                      style={[
                        styles.presetAmountText,
                        { color: selectedAmount === amount ? 'white' : textColor }
                      ]}
                    >
                      ${amount}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Custom amount input */}
              <View style={styles.customAmountContainer}>
                <ThemedText style={[styles.customAmountLabel, { color: subtextColor }]}>
                  Otro monto:
                </ThemedText>
                <View style={[styles.customAmountInput, { borderColor, backgroundColor }]}>
                  <ThemedText style={[styles.dollarSign, { color: textColor }]}>$</ThemedText>
                  <TextInput
                    style={[styles.amountInput, { color: textColor }]}
                    value={selectedAmount.toString()}
                    onChangeText={(text) => {
                      // Convert comma to period first
                      const textWithPeriod = text.replace(/,/g, '.');
                      const numericValue = parseFloat(textWithPeriod) || 0;
                      if (numericValue >= 5 && numericValue <= 10000) {
                        setSelectedAmount(numericValue);
                      }
                    }}
                    keyboardType="numeric"
                    placeholder="5"
                    placeholderTextColor={subtextColor}
                  />
                </View>
                <ThemedText style={[styles.amountLimits, { color: subtextColor }]}>
                  Mín: $5 • Máx: $10,000
                </ThemedText>
                <View style={styles.importantInfoContainer}>
                  <View style={styles.infoDetailRow}>
                    <Ionicons name="information-circle" size={16} color={tintColor} />
                    <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                      Monto mínimo requerido: $5 USDC
                    </ThemedText>
                  </View>
                  <View style={styles.infoDetailRow}>
                    <Ionicons name="flash" size={16} color={tintColor} />
                    <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                      Recarga instantánea desde tu billetera
                    </ThemedText>
                  </View>
                </View>
              </View>

              {/* Continue button */}
              <ThemedButton
                title={`Recargar $${selectedAmount} USDC`}
                type="primary"
                onPress={() => {
                  if (selectedAmount >= 5 && selectedAmount <= 10000) {
                    setShowAmountSelector(false);
                    setShowRechargeModal(true);
                  } else {
                    Alert.alert('Monto inválido', 'El monto debe estar entre $5 y $10,000');
                  }
                }}
                style={styles.continueButton}
                disabled={selectedAmount < 5 || selectedAmount > 10000}
              />
            </View>
          </View>
        </Modal>

        {/* Automatic Recharge Modal */}
        <AutomaticCardRechargeModal
          visible={showRechargeModal}
          onClose={() => setShowRechargeModal(false)}
          onRechargeComplete={() => {
            setShowRechargeModal(false);
            loadCardDetails(); // Refresh card data after successful recharge
          }}
          cardId={cardId!}
          amount={selectedAmount}
          currency="USDC"
        />
      </SafeAreaView>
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
  backButton: {
    paddingHorizontal: 20,
    marginTop: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cardDisplay: {
    marginBottom: 24,
  },
  actionsSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
    gap: 12,
  },
  actionButton: {
    alignSelf: 'stretch',
  },
  movementsSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  emptyMovementsContainer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyMovementsIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyMovementsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyMovementsDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },

  balanceSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  infoLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'right',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  // Amount Selector Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  amountSelectorContent: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
  },
  amountSelectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  amountSelectorTitle: {
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  presetAmountsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
    justifyContent: 'center',
  },
  presetAmount: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    minWidth: 80,
    alignItems: 'center',
  },
  presetAmountText: {
    fontSize: 16,
    fontWeight: '600',
  },
  customAmountContainer: {
    marginBottom: 24,
  },
  customAmountLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  customAmountInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  },
  dollarSign: {
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
  },
  amountLimits: {
    fontSize: 12,
    textAlign: 'center',
  },
  importantInfoContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
    gap: 8,
  },
  infoDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 12,
    flex: 1,
  },
  continueButton: {
    marginTop: 8,
  },
}); 