import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
  useColorScheme
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { TransferDisplay } from '@/app/store/transferHistoryStore';

// Visa Logo Component
const VisaLogo = ({ size = 32, color = 'black' }: { size?: number; color?: string }) => {
  const scale = size / 188; // Original SVG width is 188
  const scaledHeight = 61 * scale; // Original SVG height is 61
  
  return (
    <Svg 
      width={size} 
      height={scaledHeight} 
      viewBox="0 0 188 61" 
      fill="none"
    >
      <Path 
        d="M15.6036 6.89819L29.6848 60.1463H45.7184L69.7392 1.35645H53.5873L38.5989 41.6672L31.7556 6.38543L15.6036 6.89819Z" 
        fill={color}
      />
      <Path 
        d="M0.339235 1.35645L0.0828552 2.52002C0.0828552 2.52002 25.4053 6.2671 37.041 33.4039L31.7359 6.52348C31.2231 3.54553 28.5016 1.47477 25.5236 1.47477H0.358957L0.339235 1.35645Z" 
        fill={color}
      />
      <Path 
        d="M91.0779 1.35645H75.9515L66.2485 60.2843H81.3749L91.0779 1.35645Z" 
        fill={color}
      />
      <Path 
        d="M175.723 1.35645H162.923C159.95 1.37596 157.267 3.14633 156.08 5.87267L133.321 60.1463H149.335L152.57 51.3505H172.074L173.889 60.1463H187.97L175.723 1.35645ZM156.968 39.3401L164.974 17.252L169.629 39.3598L156.968 39.3401Z" 
        fill={color}
      />
      <Path 
        d="M136.694 2.77644L134.623 15.4377C134.623 15.4377 122.987 9.61981 114.98 14.2741C114.98 14.2741 109.813 18.1592 116.4 21.9063C122.987 25.7915 134.879 29.7949 134.485 41.1545C134.091 52.5141 124.683 60.9352 108.255 60.9352C108.255 60.9352 97.4085 60.7971 90.9398 57.8389L93.0106 44.6649C93.0106 44.6649 102.181 49.832 111.233 48.5501C120.285 47.2682 118.353 41.5687 118.353 41.5687C118.353 41.5687 117.702 39.2415 113.837 37.3088C109.951 35.2381 99.8737 31.0965 97.8029 23.484C95.8702 15.8518 100.012 8.75206 103.759 6.16854C107.605 3.80196 116.006 -3.29779 136.694 2.77644Z" 
        fill={color}
      />
    </Svg>
  );
};

interface EnhancedTransferItemProps {
  transfer: TransferDisplay;
  onPress: (transfer: TransferDisplay) => void;
  showBorder?: boolean;
  style?: any;
}

export const EnhancedTransferItem: React.FC<EnhancedTransferItemProps> = ({
  transfer,
  onPress,
  showBorder = true,
  style
}) => {
  const colorScheme = useColorScheme();
  
  // Theme colors
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');

  // Helper to detect if transfer is Peyo-to-Peyo (P2P)
  const isP2PTransfer = () => {
    // P2P transfers have bridge_wallet_id in destination (not just to_address)
    const hasDestWallet = transfer.raw_data?.destination?.bridge_wallet_id;

    // Also check if description indicates P2P
    const descriptionIndicatesP2P =
      transfer.description?.includes('usuario Peyo') ||
      transfer.counterparty?.includes('Transferencia Peyo');

    return hasDestWallet !== undefined || descriptionIndicatesP2P;
  };

  // Get the appropriate logo source
  const getLogoSource = () => {
    // Helper function to get blockchain logo
    const getBlockchainLogo = (chain: string) => {
      const chainLower = chain.toLowerCase();
      switch (chainLower) {
        case 'solana':
          return require('../../../assets/blockchain-logos/solana-logo.png');
        case 'polygon':
          return require('../../../assets/blockchain-logos/polygon-logo.png');
        case 'base':
          return require('../../../assets/blockchain-logos/base-logo.png');
        case 'ethereum':
          return require('../../../assets/blockchain-logos/ethereum-logo.png');
        case 'arbitrum':
          return require('../../../assets/blockchain-logos/arbitrum-logo.png');
        case 'avalanche':
        case 'avalanche_c_chain':
          return require('../../../assets/blockchain-logos/avalanche-logo.png');
        case 'optimism':
          return require('../../../assets/blockchain-logos/optimism-logo.png');
        case 'stellar':
          return require('../../../assets/blockchain-logos/stellar-logo.png');
        default:
          return null;
      }
    };

    // ✅ NEW: Check if this is a P2P transfer FIRST
    // P2P transfers ALWAYS show Peyo logo
    if (isP2PTransfer()) {
      return colorScheme === 'dark'
        ? require('../../../assets/images/icon-dark.png')
        : require('../../../assets/images/icon-light.png');
    }

    // For liquidation drains, show blockchain logo based on source_payment_rail
    if (transfer.source === 'liquidation_drain' && transfer.raw_data?.source_payment_rail) {
      const logo = getBlockchainLogo(transfer.raw_data.source_payment_rail);
      if (logo) return logo;
    }

    // For wallet transactions/transfers - show blockchain logo for external transfers
    if ((transfer.source === 'wallet_transaction' || transfer.source === 'wallet_transfer')) {
      // For outgoing: show destination blockchain logo if external
      if (transfer.direction === 'outgoing') {
        const destRail = transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail;
        // Show blockchain logo for external transfers
        if (destRail && !destRail.includes('bridge') && !destRail.includes('wallet') && !destRail.includes('ach') && !destRail.includes('wire') && !destRail.includes('sepa') && !destRail.includes('spei')) {
          const logo = getBlockchainLogo(destRail);
          if (logo) return logo;
        }
      }

      // For incoming: show source blockchain logo if external
      if (transfer.direction === 'incoming') {
        const sourceRail = transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail;
        // Show blockchain logo for external transfers
        if (sourceRail && !sourceRail.includes('bridge') && !sourceRail.includes('wallet') && !sourceRail.includes('ach') && !sourceRail.includes('wire') && !sourceRail.includes('sepa') && !sourceRail.includes('spei')) {
          const logo = getBlockchainLogo(sourceRail);
          if (logo) return logo;
        }
      }
    }

    // For bridge transfers - show blockchain logo for external transfers
    if (transfer.source === 'bridge_transfer') {
      // For outgoing: show destination logo
      if (transfer.direction === 'outgoing') {
        const destRail = transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail;
        // Show blockchain logo for external transfers
        if (destRail && !destRail.includes('bridge') && !destRail.includes('wallet') && !destRail.includes('ach') && !destRail.includes('wire') && !destRail.includes('sepa') && !destRail.includes('spei')) {
          const logo = getBlockchainLogo(destRail);
          if (logo) return logo;
        }
      }

      // For incoming: show source logo
      if (transfer.direction === 'incoming') {
        const sourceRail = transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail;
        // Show blockchain logo for external transfers
        if (sourceRail && !sourceRail.includes('bridge') && !sourceRail.includes('wallet') && !sourceRail.includes('ach') && !sourceRail.includes('wire') && !sourceRail.includes('sepa') && !sourceRail.includes('spei')) {
          const logo = getBlockchainLogo(sourceRail);
          if (logo) return logo;
        }
      }
    }

    // Check for fiat payment rails (ACH, SEPA, SPEI, etc.)
    const rail = transfer.direction === 'outgoing'
      ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail)
      : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail);

    // For fiat rails, we'll return null and use Text emoji in the component render
    if (rail) {
      const railLower = rail.toLowerCase();
      if (railLower === 'ach' || railLower === 'wire') {
        // USA flag will be shown as Text emoji
        return null;
      }
      if (railLower === 'sepa') {
        // EU flag will be shown as Text emoji
        return null;
      }
      if (railLower === 'spei' || railLower === 'mxn_spei') {
        // Mexico flag will be shown as Text emoji
        return null;
      }
    }

    // Fallback to logoSource
    switch (transfer.logoSource) {
      case 'peyo':
        return colorScheme === 'dark'
          ? require('../../../assets/images/icon-dark.png')
          : require('../../../assets/images/icon-light.png');
      case 'card_recharge':
        return require('../../../assets/images/onboarding/card.png');
      case 'qr_bolivia':
        // Use the main icon for QR Bolivia for now - could be replaced with specific QR logo
        return require('../../../assets/main-icon.png');
      case 'deposit':
      case 'withdrawal':
      case 'bridge':
      default:
        return require('../../../assets/main-icon.png');
    }
  };

  // Helper to get flag emoji for fiat payment rails
  const getFlagEmoji = () => {
    const rail = transfer.direction === 'outgoing'
      ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail)
      : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail);

    if (!rail) return null;

    const railLower = rail.toLowerCase();
    if (railLower === 'ach' || railLower === 'wire') {
      return '🇺🇸'; // USA flag
    }
    if (railLower === 'sepa') {
      return '🇪🇺'; // EU flag
    }
    if (railLower === 'spei' || railLower === 'mxn_spei') {
      return '🇲🇽'; // Mexico flag
    }

    return null;
  };

  // Get source color
  const getSourceColor = () => {
    // Helper function to get blockchain color
    const getBlockchainColor = (chain: string): string | null => {
      const chainLower = chain.toLowerCase();
      switch (chainLower) {
        case 'solana':
          return '#14F195'; // Solana green
        case 'polygon':
          return '#8247E5'; // Polygon purple
        case 'base':
          return '#0052FF'; // Base blue
        case 'ethereum':
          return '#627EEA'; // Ethereum blue
        case 'arbitrum':
          return '#28A0F0'; // Arbitrum blue
        case 'avalanche':
        case 'avalanche_c_chain':
          return '#E84142'; // Avalanche red
        case 'optimism':
          return '#FF0420'; // Optimism red
        case 'stellar':
          return '#000000'; // Stellar black
        default:
          return null;
      }
    };

    // For liquidation drains, use blockchain-specific colors
    if (transfer.source === 'liquidation_drain' && transfer.raw_data?.source_payment_rail) {
      const color = getBlockchainColor(transfer.raw_data.source_payment_rail);
      if (color) return color;
    }

    // For wallet transactions, use blockchain color if available
    if (transfer.source === 'wallet_transaction') {
      const rail = transfer.direction === 'outgoing'
        ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination_payment_rail)
        : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source_payment_rail);

      if (rail && !rail.includes('bridge') && !rail.includes('wallet')) {
        const color = getBlockchainColor(rail);
        if (color) return color;
      }
    }

    // For bridge transfers, use blockchain color if available
    if (transfer.source === 'bridge_transfer') {
      const rail = transfer.direction === 'outgoing'
        ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination_payment_rail)
        : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source_payment_rail);

      if (rail && !rail.includes('bridge') && !rail.includes('wallet')) {
        const color = getBlockchainColor(rail);
        if (color) return color;
      }
    }

    // Fallback to source-based colors
    switch (transfer.source) {
      case 'wallet_transaction':
        return tintColor; // Peyo brand color
      case 'bridge_transfer':
        return tintColor; // Use Peyo brand color for bridge transfers too
      case 'liquidation_drain':
        return '#10B981'; // Green for external deposits
      case 'card_recharge':
        return '#6366F1'; // Indigo for card recharges
      case 'qr_deposit':
        return '#10B981'; // Green for QR deposits
      default:
        return tintColor;
    }
  };

  // Get source label - Enhanced for wallet transfers and liquidation drains
  const getSourceLabel = () => {
    // Helper function to capitalize blockchain names and payment rails
    const capitalizePaymentRail = (name: string): string => {
      const railNames: { [key: string]: string } = {
        // Blockchains
        'solana': 'Solana',
        'ethereum': 'Ethereum',
        'polygon': 'Polygon',
        'base': 'Base',
        'arbitrum': 'Arbitrum',
        'optimism': 'Optimism',
        'avalanche': 'Avalanche',
        'avalanche_c_chain': 'Avalanche',
        'stellar': 'Stellar',
        'bitcoin': 'Bitcoin',
        // Traditional payment rails
        'ach': 'USA',
        'sepa': 'Europa',
        'wire': 'Internacional',
        'mxn_spei': 'México',
        'spei': 'México',
      };
      return railNames[name.toLowerCase()] || name.charAt(0).toUpperCase() + name.slice(1);
    };

    // For liquidation drains, show blockchain name from source_payment_rail
    if (transfer.source === 'liquidation_drain' && transfer.raw_data?.source_payment_rail) {
      return capitalizePaymentRail(transfer.raw_data.source_payment_rail);
    }

    // For wallet transactions, show blockchain name if not internal
    if (transfer.source === 'wallet_transaction') {
      const rail = transfer.direction === 'outgoing'
        ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination_payment_rail)
        : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source_payment_rail);

      if (rail && !rail.includes('bridge') && !rail.includes('wallet')) {
        return capitalizePaymentRail(rail);
      }
      return 'Peyo Wallet';
    }

    // For bridge transfers, show blockchain name if external
    if (transfer.source === 'bridge_transfer') {
      const rail = transfer.direction === 'outgoing'
        ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination_payment_rail)
        : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source_payment_rail);

      if (rail && !rail.includes('bridge') && !rail.includes('wallet')) {
        return capitalizePaymentRail(rail);
      }
      return 'Peyo';
    }

    switch (transfer.source) {
      case 'liquidation_drain':
        return 'Depósito Externo';
      case 'card_recharge':
        return 'Recarga de Tarjeta';
      case 'qr_deposit':
        return 'QR Bolivia';
      default:
        return 'Peyo';
    }
  };

  // Get status color
  const getStatusColor = () => {
    switch (transfer.status.toLowerCase()) {
      case 'completed':
      case 'completada':
        return successColor;
      case 'failed':
      case 'fallida':
        return errorColor;
      case 'pending':
      case 'pendiente':
      case 'pending_payment':
      case 'processing':
      case 'procesando':
        return '#F59E0B';
      default:
        return subtextColor;
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: cardColor,
          borderColor: showBorder ? borderColor + '20' : 'transparent',
        },
        style
      ]}
      onPress={() => onPress(transfer)}
      activeOpacity={0.8}
    >
      {/* Left section with logo and details */}
      <View style={styles.leftSection}>
        {/* Logo container */}
        <View style={[styles.logoContainer, { backgroundColor: backgroundColor }]}>
          {transfer.logoSource === 'card_recharge' ? (
            <VisaLogo size={32} color={colorScheme === 'dark' ? 'white' : 'black'} />
          ) : getFlagEmoji() ? (
            <ThemedText style={{ fontSize: 32 }}>{getFlagEmoji()}</ThemedText>
          ) : (
            <Image source={getLogoSource()} style={styles.logo} resizeMode="contain" />
          )}
          
          {/* Direction indicator */}
          <View style={[styles.directionIndicator, { backgroundColor: getSourceColor() }]}>
            <Ionicons 
              name={
                transfer.direction === 'incoming' ? 'arrow-down' :
                transfer.direction === 'outgoing' ? 'arrow-up' : 'swap-horizontal'
              } 
              size={10} 
              color="white" 
            />
          </View>
        </View>

        {/* Transfer details */}
        <View style={styles.transferDetails}>
          <ThemedText style={[styles.transferTitle, { color: textColor }]} numberOfLines={1}>
            {transfer.counterparty}
          </ThemedText>
          
          <View style={styles.metaRow}>
            {/* Time badge */}
            <View style={[styles.timeBadge, { backgroundColor: backgroundColor }]}>
              <ThemedText style={[styles.timeText, { color: subtextColor }]}>
                {transfer.timeAgo}
              </ThemedText>
            </View>

            {/* Enhanced Source badge for wallet transfers */}
            <View style={[styles.sourceBadge, { backgroundColor: getSourceColor() + '20' }]}>
              <ThemedText style={[styles.sourceText, { color: getSourceColor() }]}>
                {getSourceLabel()}
              </ThemedText>
            </View>

            {/* Status badge if not completed */}
            {transfer.status !== 'completed' && (
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor() + '20' }]}>
                <ThemedText style={[styles.statusText, { color: getStatusColor() }]}>
                  {transfer.statusText}
                </ThemedText>
              </View>
            )}
          </View>

          {/* Cross-chain indicator only (removed currency pair) */}
          {transfer.isCrossChain && (
            <View style={styles.crossChainContainer}>
              <View style={[styles.crossChainBadge, { backgroundColor: tintColor + '15' }]}>
                <Ionicons name="swap-horizontal" size={12} color={tintColor} />
                <ThemedText style={[styles.crossChainText, { color: tintColor }]}>
                  Cross-chain
                </ThemedText>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Right section with amount and date */}
      <View style={styles.rightSection}>
        <ThemedText
          style={[
            styles.amount,
            { color: transfer.positive ? successColor : errorColor }
          ]}
        >
          {transfer.formattedAmount || '0,00 USDC'}
        </ThemedText>
        
        <ThemedText style={[styles.dateTime, { color: subtextColor }]}>
          {transfer.formattedDate}
        </ThemedText>
        
        <ThemedText style={[styles.dateTime, { color: subtextColor, fontSize: 10 }]}>
          {transfer.formattedTime}
        </ThemedText>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  logo: {
    width: 32,
    height: 32,
  },
  directionIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  transferDetails: {
    flex: 1,
    marginRight: 8,
  },
  transferTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 6,
    gap: 6,
  },
  timeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  sourceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  sourceText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  crossChainContainer: {
    marginTop: 2,
  },
  crossChainBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  crossChainText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
    marginLeft: 4,
  },
  rightSection: {
    alignItems: 'flex-end',
    minWidth: 100,
    flexShrink: 0,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  dateTime: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
    opacity: 0.8,
  },
  flagContainer: {
    marginTop: 4,
  },
  flagIcon: {
    fontSize: 16,
  },
});