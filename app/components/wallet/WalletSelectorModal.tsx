import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect, useCallback } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import { Wallet } from '../../types/WalletTypes';
import { ThemedText } from '../ThemedText';
import { individualWalletService, IndividualWalletBalance } from '../../services/individualWalletService';
import { walletBalanceService } from '../../services/walletBalanceService';
import { useBridgeStore } from '../../store/bridgeStore';
import { formatAmountDisplay } from '@/app/utils/formatters';

interface WalletSelectorModalProps {
  visible: boolean;
  onClose: () => void;
  wallets: Wallet[];
  selectedWalletId?: string;
  onWalletSelect: (wallet: Wallet) => void;
  title?: string;
  subtitle?: string;
}

interface WalletWithBalance extends Wallet {
  balance?: IndividualWalletBalance;
  isLoadingBalance?: boolean;
}

export const WalletSelectorModal: React.FC<WalletSelectorModalProps> = ({
  visible,
  onClose,
  wallets,
  selectedWalletId,
  onWalletSelect,
  title = "Seleccionar Billetera",
  subtitle = "Elige la billetera que deseas mostrar"
}) => {
  const [walletsWithBalance, setWalletsWithBalance] = useState<WalletWithBalance[]>([]);
  const { bridgeCustomerId } = useBridgeStore();
  
  const backgroundColor = useThemeColor({}, "background");
  const cardColor = useThemeColor({}, "card");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const successColor = useThemeColor({}, "success");
  const warningColor = useThemeColor({}, "warning");

  const getWalletIcon = (chain: string) => {
    switch (chain.toLowerCase()) {
      case 'solana':
        return '🟣';
      case 'base':
        return '🔵';
      default:
        return '💳';
    }
  };

  const formatWalletAddress = (address: string) => {
    if (address.length <= 12) return address;
    return `${address.slice(0, 6)}...${address.slice(-6)}`;
  };

  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatBalance = (balance: number, currency?: string) => {
    return formatAmountDisplay(balance, currency);
  };

  const loadWalletBalance = useCallback(async (wallet: Wallet) => {
    if (!bridgeCustomerId) return;
    
    try {
      console.log('💳 [OPTIMIZED] Loading wallet balance from cache/bulk API for:', wallet.bridgeWalletId);
      const result = await walletBalanceService.getIndividualWalletBalance(bridgeCustomerId, wallet.bridgeWalletId);
      
      if (result.success && result.data) {
        // Convert to IndividualWalletBalance format for compatibility
        const individualBalanceData: IndividualWalletBalance = {
          walletId: result.data.walletId,
          balance: result.data.balance,
          formattedBalance: result.data.formattedBalance,
          currency: result.data.currency,
          lastUpdated: result.data.lastUpdated,
        };
        
        setWalletsWithBalance(prev => 
          prev.map(w => 
            w.id === wallet.id 
              ? { 
                  ...w, 
                  balance: individualBalanceData,
                  isLoadingBalance: false 
                }
              : w
          )
        );
        console.log('✅ [OPTIMIZED] Wallet balance loaded from cache/bulk API (no individual API call)');
      } else {
        console.warn('⚠️ Failed to load wallet balance:', result.error);
        setWalletsWithBalance(prev => 
          prev.map(w => 
            w.id === wallet.id 
              ? { ...w, isLoadingBalance: false }
              : w
          )
        );
      }
    } catch (error) {
      console.error('Error loading wallet balance:', error);
      setWalletsWithBalance(prev => 
        prev.map(w => 
          w.id === wallet.id 
            ? { ...w, isLoadingBalance: false }
            : w
        )
      );
    }
  }, [bridgeCustomerId]);

  // Initialize wallets with balance when modal opens or wallets change
  useEffect(() => {
    if (visible && wallets.length > 0) {
      // Initialize wallets with loading state
      const initialWallets: WalletWithBalance[] = wallets.map(wallet => ({
        ...wallet,
        isLoadingBalance: true
      }));
      
      setWalletsWithBalance(initialWallets);
      
      // Load balances for all wallets
      wallets.forEach(wallet => {
        loadWalletBalance(wallet);
      });
    }
  }, [visible, wallets, loadWalletBalance]);

  const getWalletBalanceDisplay = (wallet: WalletWithBalance) => {
    if (wallet.isLoadingBalance) {
      return 'Cargando...';
    }

    if (wallet.balance) {
      const balanceNum = parseFloat(wallet.balance.balance);
      return `${formatBalance(balanceNum, wallet.balance.currency)} ${wallet.balance.currency.toUpperCase()}`;
    }

    return 'Sin balance';
  };

  const getBalanceColor = (wallet: WalletWithBalance) => {
    if (wallet.isLoadingBalance) {
      return subtextColor;
    }
    
    if (wallet.balance) {
      const balanceNum = parseFloat(wallet.balance.balance);
      return balanceNum > 0 ? successColor : warningColor;
    }
    
    return warningColor;
  };

  const sortedWallets = walletsWithBalance.sort((a, b) => {
    // Sort by balance: wallets with balance first, then by balance amount
    const aBalance = a.balance ? parseFloat(a.balance.balance) : 0;
    const bBalance = b.balance ? parseFloat(b.balance.balance) : 0;
    
    if (aBalance > 0 && bBalance === 0) return -1;
    if (aBalance === 0 && bBalance > 0) return 1;
    if (aBalance > 0 && bBalance > 0) return bBalance - aBalance;
    
    return 0;
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: "rgba(0,0,0,0.6)" }]}>
        <View style={[styles.modal, { backgroundColor: backgroundColor || '#FFFFFF', borderColor }]}>
          <View style={styles.header}>
            <ThemedText style={styles.title}>
              {title}
            </ThemedText>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={subtextColor} />
            </TouchableOpacity>
          </View>

          {subtitle && (
            <View style={styles.subtitleContainer}>
              <ThemedText style={[styles.subtitle, { color: subtextColor }]}>
                {subtitle}
              </ThemedText>
            </View>
          )}

          <FlatList
            data={sortedWallets}
            keyExtractor={(wallet) => wallet.id}
            style={styles.content}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>💳</Text>
                <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                  No hay billeteras disponibles
                </ThemedText>
                <ThemedText style={[styles.emptySubtitle, { color: subtextColor }]}>
                  Crea una billetera para continuar
                </ThemedText>
              </View>
            }
            renderItem={({ item: wallet }) => (
              <TouchableOpacity
                style={[
                  styles.walletItem,
                  { 
                    backgroundColor: cardColor, 
                    borderColor: selectedWalletId === wallet.id ? successColor : borderColor,
                    borderWidth: selectedWalletId === wallet.id ? 2 : 1,
                  }
                ]}
                onPress={() => onWalletSelect(wallet)}
                activeOpacity={0.7}
              >
                <View style={styles.walletIconContainer}>
                  <Text style={styles.walletIcon}>
                    {getWalletIcon(wallet.chain)}
                  </Text>
                </View>

                <View style={styles.walletInfo}>
                  <View style={styles.walletHeader}>
                    <ThemedText style={styles.walletName} numberOfLines={1}>
                      {wallet.wallet_name || 'Billetera'}
                    </ThemedText>
                    {selectedWalletId === wallet.id && (
                      <Ionicons 
                        name="checkmark-circle" 
                        size={20} 
                        color={successColor} 
                      />
                    )}
                  </View>
                  
                  <ThemedText style={[styles.walletId, { color: subtextColor }]} numberOfLines={1}>
                    ID: {wallet.peyo_wallet_id || 'Cargando...'}
                  </ThemedText>
                  
                  <View style={styles.walletMeta}>
                    <ThemedText style={[styles.walletAddress, { color: subtextColor }]}>
                      {formatWalletAddress(wallet.address)}
                    </ThemedText>
                    <View style={styles.walletChain}>
                      <ThemedText style={[styles.chainText, { color: tintColor }]}>
                        {wallet.chain.toUpperCase()}
                      </ThemedText>
                    </View>
                  </View>
                  
                  <View style={styles.balanceContainer}>
                    <ThemedText style={[styles.balanceLabel, { color: subtextColor }]}>
                      Saldo:
                    </ThemedText>
                    <ThemedText style={[styles.balanceValue, { color: getBalanceColor(wallet) }]}>
                      {getWalletBalanceDisplay(wallet)}
                    </ThemedText>
                  </View>
                  
                  <ThemedText style={[styles.walletDate, { color: subtextColor }]}>
                    Creado: {formatDate(wallet.createdAt)}
                  </ThemedText>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  modal: {
    borderRadius: 20,
    width: '100%',
    maxHeight: '80%',
    minHeight: 300,
    paddingVertical: 10,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  subtitleContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  walletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  walletIconContainer: {
    marginRight: 12,
  },
  walletIcon: {
    fontSize: 28,
  },
  walletInfo: {
    flex: 1,
  },
  walletHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  walletName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  walletId: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  walletMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  walletAddress: {
    fontSize: 12,
    fontFamily: 'monospace',
    flex: 1,
  },
  walletChain: {
    backgroundColor: 'rgba(74, 144, 226, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  chainText: {
    fontSize: 10,
    fontWeight: '600',
  },
  balanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  balanceLabel: {
    fontSize: 12,
    marginRight: 6,
  },
  balanceValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  walletDate: {
    fontSize: 11,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
});