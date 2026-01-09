import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { Card } from '@/app/types/Card';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface CardDetailsDrawerProps {
  visible: boolean;
  onClose: () => void;
  card: Card;
}

const { height: screenHeight } = Dimensions.get('window');

export function CardDetailsDrawer({ visible, onClose, card }: CardDetailsDrawerProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const slideAnim = useState(new Animated.Value(screenHeight))[0];
  const opacityAnim = useState(new Animated.Value(0))[0];

  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  useEffect(() => {
    if (visible) {
      // Show animation
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Hide animation
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: screenHeight,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, opacityAnim]);

  const formatCardNumber = (pan: string): string => {
    return pan.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiryDate = (expiration: string): string => {
    return card.display_expiration || expiration;
  };

  const handleCopy = async (text: string, fieldName: string) => {
    try {
      await Clipboard.setStringAsync(text);
      setCopiedField(fieldName);
      
      // Provide haptic feedback
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      // Clear the copied indicator after 2 seconds
      setTimeout(() => {
        setCopiedField(null);
      }, 2000);
    } catch (error) {
      Alert.alert('Error', 'No se pudo copiar al portapapeles');
    }
  };

  const handleCopyAll = async () => {
    const allDetails = `Número de tarjeta: ${formatCardNumber(card.pan)}
Fecha de vencimiento: ${formatExpiryDate(card.expiration)}
CVV: ${card.cvv}
Estado: ${card.frozen ? 'Congelada' : 'Activa'}
Tipo: Tarjeta Virtual`;

    try {
      await Clipboard.setStringAsync(allDetails);
      setCopiedField('all');
      
      // Provide haptic feedback
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      // Clear the copied indicator after 2 seconds
      setTimeout(() => {
        setCopiedField(null);
      }, 2000);
    } catch (error) {
      Alert.alert('Error', 'No se pudo copiar al portapapeles');
    }
  };

  const copyButtonColor = copiedField ? '#10B981' : tintColor;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      presentationStyle="overFullScreen"
      onRequestClose={onClose}
    >
      {/* Backdrop */}
      <Animated.View 
        style={[
          styles.backdrop, 
          { opacity: opacityAnim }
        ]}
      >
        <Pressable style={styles.backdropTouchable} onPress={onClose}>
          <View style={styles.backdropOverlay} />
        </Pressable>
      </Animated.View>

      {/* Drawer Content */}
      <Animated.View 
        style={[
          styles.drawerContainer, 
          { 
            backgroundColor,
            transform: [{ translateY: slideAnim }]
          }
        ]}
      >
        <SafeAreaView style={styles.drawerContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.dragHandle, { backgroundColor: borderColor }]} />
            <ThemedText style={[styles.title, { color: textColor }]}>
              Datos de la tarjeta
            </ThemedText>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeButton, { backgroundColor: `${borderColor}20` }]}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
          </View>

          {/* Card Details */}
          <View style={styles.detailsContainer}>
            {/* Card Number */}
            <View style={[styles.detailRow, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.detailLabelContainer}>
                <Ionicons name="card-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Número de tarjeta
                </ThemedText>
              </View>
              <View style={styles.detailValueContainer}>
                <ThemedText 
                  style={[styles.detailValue, { color: textColor }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {formatCardNumber(card.pan)}
                </ThemedText>
                <TouchableOpacity
                  onPress={() => handleCopy(formatCardNumber(card.pan), 'cardNumber')}
                  style={styles.copyButton}
                  activeOpacity={0.6}
                >
                  <Ionicons
                    name={copiedField === 'cardNumber' ? 'checkmark-circle' : 'copy-outline'}
                    size={20}
                    color={copiedField === 'cardNumber' ? copyButtonColor : tintColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Expiry Date */}
            <View style={[styles.detailRow, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.detailLabelContainer}>
                <Ionicons name="calendar-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Fecha de vencimiento
                </ThemedText>
              </View>
              <View style={styles.detailValueContainer}>
                <ThemedText style={[styles.detailValue, { color: textColor }]}>
                  {formatExpiryDate(card.expiration)}
                </ThemedText>
                <TouchableOpacity
                  onPress={() => handleCopy(formatExpiryDate(card.expiration), 'expiryDate')}
                  style={styles.copyButton}
                  activeOpacity={0.6}
                >
                  <Ionicons
                    name={copiedField === 'expiryDate' ? 'checkmark-circle' : 'copy-outline'}
                    size={20}
                    color={copiedField === 'expiryDate' ? copyButtonColor : tintColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* CVV */}
            <View style={[styles.detailRow, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.detailLabelContainer}>
                <Ionicons name="shield-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  CVV
                </ThemedText>
              </View>
              <View style={styles.detailValueContainer}>
                <ThemedText style={[styles.detailValue, { color: textColor }]}>
                  {card.cvv}
                </ThemedText>
                <TouchableOpacity
                  onPress={() => handleCopy(card.cvv, 'cvv')}
                  style={styles.copyButton}
                  activeOpacity={0.6}
                >
                  <Ionicons
                    name={copiedField === 'cvv' ? 'checkmark-circle' : 'copy-outline'}
                    size={20}
                    color={copiedField === 'cvv' ? copyButtonColor : tintColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Card Status */}
            <View style={[styles.detailRow, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.detailLabelContainer}>
                <Ionicons
                  name={card.frozen ? 'snow-outline' : 'flame-outline'}
                  size={20}
                  color={card.frozen ? '#6B7280' : tintColor}
                />
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Estado
                </ThemedText>
              </View>
              <View style={styles.statusValueContainer}>
                <View style={[
                  styles.statusDot,
                  { backgroundColor: card.frozen ? '#6B7280' : '#10B981' }
                ]} />
                <ThemedText style={[styles.detailValue, { color: textColor }]}>
                  {card.frozen ? 'Congelada' : 'Activa'}
                </ThemedText>
              </View>
            </View>

            {/* Card Type */}
            <View style={[styles.detailRow, { backgroundColor: cardBackground, borderColor }]}>
              <View style={styles.detailLabelContainer}>
                <Ionicons name="phone-portrait-outline" size={20} color={tintColor} />
                <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
                  Tipo
                </ThemedText>
              </View>
              <View style={styles.detailValueContainer}>
                <ThemedText style={[styles.detailValue, { color: textColor }]}>
                  Tarjeta Virtual
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Copy All Button */}
          <View style={styles.actionContainer}>
            <ThemedButton
              title={copiedField === 'all' ? 'Copiado!' : 'Copiar todos los datos'}
              type={copiedField === 'all' ? 'primary' : 'outline'}
              onPress={handleCopyAll}
              style={styles.copyAllButton}
            />
          </View>
        </SafeAreaView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  backdropTouchable: {
    flex: 1,
  },
  backdropOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  drawerContainer: {
    borderTopLeftRadius: Platform.select({ ios: 16, android: 24 }),
    borderTopRightRadius: Platform.select({ ios: 16, android: 24 }),
    maxHeight: '85%',
    minHeight: '60%',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {
          width: 0,
          height: -4,
        },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  drawerContent: {
    flex: 1,
    paddingBottom: Platform.select({ ios: 0, android: 8 }),
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: Platform.select({ ios: 12, android: 16 }),
    paddingBottom: 24,
    position: 'relative',
    borderBottomWidth: Platform.select({ ios: 0, android: 0.5 }),
    borderBottomColor: 'rgba(0, 0, 0, 0.05)',
  },
  dragHandle: {
    width: Platform.select({ ios: 36, android: 40 }),
    height: Platform.select({ ios: 5, android: 4 }),
    borderRadius: Platform.select({ ios: 2.5, android: 2 }),
    marginBottom: Platform.select({ ios: 20, android: 16 }),
    opacity: 0.3,
  },
  title: {
    fontSize: Platform.select({ ios: 18, android: 20 }),
    fontWeight: Platform.select({ ios: '600', android: '700' }),
  },
  closeButton: {
    position: 'absolute',
    right: 24,
    top: Platform.select({ ios: 16, android: 20 }),
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsContainer: {
    flex: 1,
    paddingHorizontal: 24,
    gap: Platform.select({ ios: 8, android: 12 }),
    paddingTop: 8,
  },
  detailRow: {
    borderRadius: Platform.select({ ios: 10, android: 12 }),
    borderWidth: Platform.select({ ios: 0.5, android: 1 }),
    padding: Platform.select({ ios: 14, android: 16 }),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 60,
  },
  detailLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0, // Allow text to truncate
  },
  detailLabel: {
    fontSize: Platform.select({ ios: 15, android: 14 }),
    fontWeight: Platform.select({ ios: '500', android: '500' }),
    flexShrink: 1,
  },
  detailValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: '50%', // Prevent overflow
    flexShrink: 0,
  },
  detailValue: {
    fontSize: Platform.select({ ios: 15, android: 14 }),
    fontWeight: Platform.select({ ios: '600', android: '600' }),
    textAlign: 'right',
    flexShrink: 1,
  },
  copyButton: {
    padding: 6,
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    flexShrink: 0,
  },
  statusValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  actionContainer: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: Platform.select({ 
      ios: 24, 
      android: 28 
    }),
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
    marginTop: 8,
  },
  copyAllButton: {
    minHeight: Platform.select({ ios: 48, android: 52 }),
  },
});