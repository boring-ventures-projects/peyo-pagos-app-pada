import React, { useEffect, useState } from 'react';
import { 
  View, 
  StyleSheet, 
  Animated, 
  TouchableOpacity, 
  Modal, 
  ScrollView,
  Dimensions 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './ThemedText';
import { ThemedView } from './ThemedView';
import { useThemeColor } from '../hooks/useThemeColor';

const { width: screenWidth } = Dimensions.get('window');

export interface SyncProgress {
  type: 'wallets' | 'transactions' | 'unifiedTransfers' | 'walletHistory' | 'liquidationAddresses' | 'bridgeTransfers' | 'qrDeposits' | 'cardRecharges' | 'virtualAccounts' | 'externalAccounts' | 'balances' | 'bridgeStatus';
  completed: number;
  total: number;
  status: 'syncing' | 'completed' | 'error';
  message?: string;
}

export interface SyncStatusData {
  isVisible: boolean;
  status: 'syncing' | 'completed' | 'error' | 'hidden';
  overallProgress: number;
  progressItems: SyncProgress[];
  message: string;
}

interface SyncStatusIndicatorProps {
  syncData: SyncStatusData;
  onPress?: () => void;
  forceShowModal?: boolean; // Allow external control of modal visibility
  onModalClose?: () => void; // Callback when modal closes
}

export const SyncStatusIndicator: React.FC<SyncStatusIndicatorProps> = ({
  syncData,
  onPress,
  forceShowModal = false,
  onModalClose
}) => {
  const [showModal, setShowModal] = useState(false);

  // Sync external modal control with internal state
  useEffect(() => {
    if (forceShowModal !== showModal) {
      setShowModal(forceShowModal);
    }
  }, [forceShowModal]);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.8));
  const [rotateAnim] = useState(new Animated.Value(0));
  const [autoHideTimer, setAutoHideTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const backgroundColor = useThemeColor({}, 'background');

  // Auto-hide logic based on user feedback
  useEffect(() => {
    // Clear any existing timer
    if (autoHideTimer) {
      clearTimeout(autoHideTimer);
      setAutoHideTimer(null);
    }

    // Only show briefly and auto-hide if syncing or completed
    if (syncData.isVisible && (syncData.status === 'syncing' || syncData.status === 'completed')) {
      let hideDelay: number;

      if (syncData.status === 'syncing') {
        // Show for 3 seconds when syncing starts
        hideDelay = 3000;
      } else if (syncData.status === 'completed') {
        // Show for 2 seconds when completed
        hideDelay = 2000;
      } else {
        return;
      }

      const timer = setTimeout(() => {
        // Fade out the indicator
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 0.8,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start();
      }, hideDelay);

      setAutoHideTimer(timer);
    }

    // Cleanup on unmount
    return () => {
      if (autoHideTimer) {
        clearTimeout(autoHideTimer);
      }
    };
  }, [syncData.status, syncData.isVisible]);

  // Show/hide animations
  useEffect(() => {
    if (syncData.isVisible && syncData.status !== 'hidden') {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [syncData.isVisible, syncData.status]);

  // Rotation animation for syncing status
  useEffect(() => {
    if (syncData.status === 'syncing') {
      const rotationAnimation = Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      );
      rotationAnimation.start();
      
      return () => rotationAnimation.stop();
    }
  }, [syncData.status]);

  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const getIconName = () => {
    switch (syncData.status) {
      case 'syncing':
        return 'sync-outline';
      case 'completed':
        return 'checkmark-circle';
      case 'error':
        return 'alert-circle';
      default:
        return 'sync-outline';
    }
  };

  const getIconColor = () => {
    switch (syncData.status) {
      case 'syncing':
        return tintColor;
      case 'completed':
        return successColor;
      case 'error':
        return errorColor;
      default:
        return tintColor;
    }
  };

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      setShowModal(true);
    }
  };

  const getProgressPercentage = (item: SyncProgress): number => {
    return item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0;
  };

  const getProgressLabel = (type: string): string => {
    switch (type) {
      case 'wallets':
        return 'Billeteras';
      case 'transactions':
        return 'Transacciones';
      case 'unifiedTransfers':
        return 'Historial de Movimientos';
      case 'walletHistory':
        return 'Envíos y Recibos de Billeteras';
      case 'liquidationAddresses':
        return 'Depósitos de Liquidación';
      case 'bridgeTransfers':
        return 'Transferencias Bancarias';
      case 'qrDeposits':
        return 'Depósitos con Código QR';
      case 'cardRecharges':
        return 'Recargas de Tarjeta';
      case 'virtualAccounts':
        return 'Cuentas Virtuales';
      case 'externalAccounts':
        return 'Cuentas Externas';
      case 'balances':
        return 'Balances';
      case 'bridgeStatus':
        return 'Estado de cuenta';
      default:
        return type;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'syncing':
        return 'sync-outline';
      case 'completed':
        return 'checkmark-circle';
      case 'error':
        return 'close-circle';
      default:
        return 'sync-outline';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'syncing':
        return tintColor;
      case 'completed':
        return successColor;
      case 'error':
        return errorColor;
      default:
        return subtextColor;
    }
  };

  return (
    <>
      {/* Floating Sync Indicator */}
      <Animated.View
        style={[
          styles.floatingIndicator,
          {
            backgroundColor: cardColor,
            borderColor: tintColor + '20',
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.indicatorButton}
          onPress={handlePress}
          activeOpacity={0.8}
        >
          <Animated.View
            style={[
              styles.iconContainer,
              syncData.status === 'syncing' && {
                transform: [{ rotate: rotateInterpolate }],
              },
            ]}
          >
            <Ionicons 
              name={getIconName()} 
              size={20} 
              color={getIconColor()} 
            />
          </Animated.View>
          
          {syncData.status === 'syncing' && syncData.overallProgress > 0 && (
            <View style={styles.progressRing}>
              <View 
                style={[
                  styles.progressFill, 
                  { 
                    transform: [{ 
                      rotate: `${(syncData.overallProgress / 100) * 360}deg` 
                    }],
                    borderColor: tintColor,
                  }
                ]} 
              />
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>

      {/* Detailed Sync Modal */}
      <Modal
        visible={showModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <ThemedView style={[styles.modalContainer, { backgroundColor: cardColor }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons 
                  name={getIconName()} 
                  size={24} 
                  color={getIconColor()} 
                />
                <ThemedText style={[styles.modalTitle, { color: textColor }]}>
                  Estado de Sincronización
                </ThemedText>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setShowModal(false);
                  onModalClose?.();
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={subtextColor} />
              </TouchableOpacity>
            </View>

            {/* Overall Status */}
            <View style={[styles.overallStatusCard, { borderColor: tintColor + '20' }]}>
              <ThemedText style={[styles.overallStatusText, { color: textColor }]}>
                {syncData.message}
              </ThemedText>
              
              {syncData.status === 'syncing' && (
                <View style={styles.overallProgressContainer}>
                  <View style={[styles.overallProgressTrack, { backgroundColor: tintColor + '20' }]}>
                    <View 
                      style={[
                        styles.overallProgressFill, 
                        { 
                          backgroundColor: tintColor,
                          width: `${syncData.overallProgress}%` 
                        }
                      ]} 
                    />
                  </View>
                  <ThemedText style={[styles.overallProgressText, { color: subtextColor }]}>
                    {syncData.overallProgress}%
                  </ThemedText>
                </View>
              )}
            </View>

            {/* Individual Progress Items - Only show transactions */}
            <ScrollView 
              style={styles.progressList}
              showsVerticalScrollIndicator={false}
            >
              {syncData.progressItems
                .filter(item => item.type === 'transactions')
                .map((item, index) => (
                <View key={index} style={[styles.progressItem, { borderColor: tintColor + '10' }]}>
                  <View style={styles.progressItemHeader}>
                    <View style={styles.progressItemLeft}>
                      <Ionicons 
                        name={getStatusIcon(item.status)} 
                        size={18} 
                        color={getStatusColor(item.status)} 
                      />
                      <ThemedText style={[styles.progressItemTitle, { color: textColor }]}>
                        {getProgressLabel(item.type)}
                      </ThemedText>
                    </View>
                    <ThemedText style={[styles.progressItemCount, { color: subtextColor }]}>
                      {item.completed}/{item.total}
                    </ThemedText>
                  </View>

                  {item.status === 'syncing' && item.total > 0 && (
                    <View style={styles.progressItemBarContainer}>
                      <View style={[styles.progressItemTrack, { backgroundColor: tintColor + '20' }]}>
                        <View 
                          style={[
                            styles.progressItemFill, 
                            { 
                              backgroundColor: getStatusColor(item.status),
                              width: `${getProgressPercentage(item)}%` 
                            }
                          ]} 
                        />
                      </View>
                      <ThemedText style={[styles.progressItemPercentage, { color: subtextColor }]}>
                        {getProgressPercentage(item)}%
                      </ThemedText>
                    </View>
                  )}

                  {item.message && (
                    <ThemedText style={[styles.progressItemMessage, { color: subtextColor }]}>
                      {item.message}
                    </ThemedText>
                  )}
                </View>
              ))}
            </ScrollView>

            {/* Info Text */}
            <View style={styles.infoContainer}>
              <Ionicons name="information-circle-outline" size={16} color={subtextColor} />
              <ThemedText style={[styles.infoText, { color: subtextColor }]}>
                Puedes usar la app mientras se completa la sincronización
              </ThemedText>
            </View>

            {/* Action Button */}
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: tintColor }]}
              onPress={() => {
                setShowModal(false);
                onModalClose?.();
              }}
              activeOpacity={0.8}
            >
              <ThemedText style={[styles.actionButtonText, { color: 'white' }]}>
                Entendido
              </ThemedText>
            </TouchableOpacity>
          </ThemedView>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  // Floating indicator styles
  floatingIndicator: {
    position: 'absolute',
    bottom: 80,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 1000,
  },
  indicatorButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  progressFill: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'transparent',
    borderTopColor: '#007AFF',
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    borderRadius: 20,
    padding: 24,
    maxHeight: '80%',
    width: screenWidth - 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Overall status styles
  overallStatusCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  overallStatusText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  overallProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  overallProgressTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  overallProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  overallProgressText: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'right',
  },

  // Progress list styles
  progressList: {
    maxHeight: 300,
  },
  progressItem: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  progressItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressItemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressItemCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  progressItemBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  progressItemTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressItemFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressItemPercentage: {
    fontSize: 10,
    fontWeight: '500',
    minWidth: 32,
    textAlign: 'right',
  },
  progressItemMessage: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 4,
  },

  // Info and action styles
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 20,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 122, 255, 0.05)',
  },
  infoText: {
    fontSize: 12,
    flex: 1,
    lineHeight: 16,
  },
  actionButton: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});