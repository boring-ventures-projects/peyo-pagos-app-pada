import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import * as Sharing from "expo-sharing";
import React, { useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { captureRef } from "react-native-view-shot";

import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { TransferDisplay } from "@/app/store/transferHistoryStore";
import {
  generateAddressUrl,
  generateTransactionUrl,
  getExplorerName,
  inferChainFromPaymentRail,
  isChainSupported,
} from "@/app/utils/blockchainExplorer";
import { useColorScheme } from "react-native";

// Visa Logo Component
const VisaLogo = ({
  size = 64,
  color = "black",
}: {
  size?: number;
  color?: string;
}) => {
  const scale = size / 188;
  const scaledHeight = 61 * scale;

  return (
    <Svg width={size} height={scaledHeight} viewBox="0 0 188 61" fill="none">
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

// QR Bolivia Logo Component
const QRBoliviaLogo = () => {
  return (
    <View
      style={{
        width: 64,
        height: 64,
        backgroundColor: "#DC2626",
        borderRadius: 32,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 12,
      }}
    >
      <View style={{ alignItems: "center" }}>
        <ThemedText style={{ fontSize: 20, marginBottom: 2 }}>🇧🇴</ThemedText>
        <ThemedText
          style={{
            fontSize: 12,
            fontWeight: "bold",
            color: "white",
            letterSpacing: 0.5,
          }}
        >
          QR
        </ThemedText>
      </View>
    </View>
  );
};

interface TransactionDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  transfer: TransferDisplay | null;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export const TransactionDetailsModal: React.FC<
  TransactionDetailsModalProps
> = ({ visible, onClose, transfer }) => {
  const [isGeneratingReceipt, setIsGeneratingReceipt] = useState(false);
  const receiptRef = useRef<View>(null);
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const cardColor = useThemeColor({}, "card");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");

  if (!transfer) return null;

  // Helper to get blockchain logo
  const getBlockchainLogo = (paymentRail?: string) => {
    if (!paymentRail) return null;

    const chain = paymentRail.toLowerCase();
    switch (chain) {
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

  // Helper to get flag emoji for fiat rails
  const getFlagEmoji = () => {
    const rail = transfer.direction === 'outgoing'
      ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail)
      : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail);

    if (!rail) return null;

    const railLower = rail.toLowerCase();
    if (railLower === 'ach' || railLower === 'wire') return '🇺🇸';
    if (railLower === 'sepa') return '🇪🇺';
    if (railLower === 'spei' || railLower === 'mxn_spei') return '🇲🇽';
    return null;
  };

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

  // Get the appropriate logo based on transfer type and theme
  const getLogoSource = () => {
    // ✅ NEW: Check if this is a P2P transfer FIRST
    // P2P transfers ALWAYS show Peyo logo
    if (isP2PTransfer()) {
      return colorScheme === 'dark'
        ? require('../../../assets/images/icon-dark.png')
        : require('../../../assets/images/icon-light.png');
    }

    // For wallet transactions/transfers - check if it's external
    if ((transfer.source === 'wallet_transaction' || transfer.source === 'wallet_transfer')) {
      // For outgoing: show destination blockchain logo if external
      if (transfer.direction === 'outgoing') {
        const destRail = transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail;
        // Show blockchain logo for external transfers
        if (destRail && !destRail.includes('bridge') && !destRail.includes('wallet')) {
          const logo = getBlockchainLogo(destRail);
          if (logo) return logo;
        }
      }

      // For incoming: show source blockchain logo if external
      if (transfer.direction === 'incoming') {
        const sourceRail = transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail;
        const hasSourceWalletId = transfer.raw_data?.source?.bridge_wallet_id;
        // If NO source wallet ID, it's external - show blockchain logo
        if (!hasSourceWalletId && sourceRail && !sourceRail.includes('bridge') && !sourceRail.includes('wallet')) {
          const logo = getBlockchainLogo(sourceRail);
          if (logo) return logo;
        }
      }
    }

    // For bridge transfers - also check P2P vs external
    if (transfer.source === 'bridge_transfer') {
      const hasSourceWallet = transfer.raw_data?.source?.bridge_wallet_id;
      const hasDestWallet = transfer.raw_data?.destination?.bridge_wallet_id;

      // P2P transfer (both are Peyo wallets)
      if (hasSourceWallet && hasDestWallet) {
        return colorScheme === 'dark'
          ? require('../../../assets/images/icon-dark.png')
          : require('../../../assets/images/icon-light.png');
      }

      // External blockchain transfer
      if (transfer.direction === 'outgoing') {
        const destRail = transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail;
        if (destRail && !destRail.includes('bridge') && !destRail.includes('wallet') &&
            !destRail.includes('ach') && !destRail.includes('wire') &&
            !destRail.includes('sepa') && !destRail.includes('spei')) {
          const logo = getBlockchainLogo(destRail);
          if (logo) return logo;
        }
      }

      if (transfer.direction === 'incoming') {
        const sourceRail = transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail;
        if (sourceRail && !sourceRail.includes('bridge') && !sourceRail.includes('wallet') &&
            !sourceRail.includes('ach') && !sourceRail.includes('wire') &&
            !sourceRail.includes('sepa') && !sourceRail.includes('spei')) {
          const logo = getBlockchainLogo(sourceRail);
          if (logo) return logo;
        }
      }
    }

    // For liquidation drains, show blockchain logo
    if (transfer.source === 'liquidation_drain' && transfer.raw_data?.source_payment_rail) {
      const logo = getBlockchainLogo(transfer.raw_data.source_payment_rail);
      if (logo) return logo;
    }

    // Check for fiat payment rails (return null to show flag emoji instead)
    const rail = transfer.direction === 'outgoing'
      ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail)
      : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail);

    if (rail) {
      const railLower = rail.toLowerCase();
      if (railLower === 'ach' || railLower === 'wire' || railLower === 'sepa' ||
          railLower === 'spei' || railLower === 'mxn_spei') {
        return null; // Will show flag emoji
      }
    }

    // Default cases
    switch (transfer.logoSource) {
      case "peyo":
        return colorScheme === "dark"
          ? require("../../../assets/images/icon-dark.png")
          : require("../../../assets/images/icon-light.png");
      case "card_recharge" as any:
        return null; // Will be handled by VisaLogo component
      case "qr_bolivia":
        return null; // Will be handled by custom rendering
      case "deposit":
      case "withdrawal":
      case "bridge":
      default:
        return require("../../../assets/main-icon.png");
    }
  };

  // Custom logo component for QR Bolivia
  const QRBoliviaLogo = () => (
    <View
      style={[
        styles.qrBoliviaLogo,
        { backgroundColor: "#FF6B6B" + "20", borderColor: "#FF6B6B" },
      ]}
    >
      <ThemedText style={[styles.qrBoliviaFlag, { fontSize: 32 }]}>
        🇧🇴
      </ThemedText>
      <ThemedText
        style={[
          styles.qrBoliviaText,
          { color: "#FF6B6B", fontSize: 8, fontWeight: "bold" },
        ]}
      >
        QR
      </ThemedText>
    </View>
  );

  const getTransferTypeTitle = () => {
    console.log('transfer TransactionDetailsModal: ', transfer);

    // For wallet transactions/transfers, check if P2P or external
    if (transfer.source === 'wallet_transaction' || transfer.source === 'wallet_transfer') {
      const hasSourceWallet = transfer.raw_data?.source?.bridge_wallet_id;
      const hasDestWallet = transfer.raw_data?.destination?.bridge_wallet_id;

      // P2P transfer
      if (hasSourceWallet && hasDestWallet && transfer.direction === 'internal') {
        return "Transferencia Peyo";
      }

      // External blockchain transfer
      if (transfer.direction === 'outgoing') {
        const destRail = transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail;
        if (destRail && !destRail.includes('bridge') && !destRail.includes('wallet')) {
          const chainName = destRail.charAt(0).toUpperCase() + destRail.slice(1);
          return `Retiro · ${chainName}`;
        }
      }

      if (transfer.direction === 'incoming') {
        const sourceRail = transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail;
        if (sourceRail && !sourceRail.includes('bridge') && !sourceRail.includes('wallet')) {
          const chainName = sourceRail.charAt(0).toUpperCase() + sourceRail.slice(1);
          return `Depósito · ${chainName}`;
        }
      }
    }

    // For bridge transfers
    if (transfer.source === 'bridge_transfer') {
      const hasSourceWallet = transfer.raw_data?.source?.bridge_wallet_id;
      const hasDestWallet = transfer.raw_data?.destination?.bridge_wallet_id;

      // P2P transfer
      if (hasSourceWallet && hasDestWallet) {
        return "Transferencia Peyo";
      }

      // External transfer with fiat rails
      const rail = transfer.direction === 'outgoing'
        ? (transfer.metadata?.destinationPaymentRail || transfer.raw_data?.destination?.payment_rail)
        : (transfer.metadata?.sourcePaymentRail || transfer.raw_data?.source?.payment_rail);

      if (rail) {
        const railLower = rail.toLowerCase();
        if (railLower === 'ach' || railLower === 'wire') {
          return transfer.direction === 'incoming' ? 'Depósito · USA' : 'Retiro · USA';
        }
        if (railLower === 'sepa') {
          return transfer.direction === 'incoming' ? 'Depósito · Europa' : 'Retiro · Europa';
        }
        if (railLower === 'spei' || railLower === 'mxn_spei') {
          return transfer.direction === 'incoming' ? 'Depósito · México' : 'Retiro · México';
        }

        // Blockchain rails
        if (!railLower.includes('bridge') && !railLower.includes('wallet')) {
          const chainName = rail.charAt(0).toUpperCase() + rail.slice(1);
          return transfer.direction === 'incoming' ? `Depósito · ${chainName}` : `Retiro · ${chainName}`;
        }
      }

      // Default for bridge transfers
      return transfer.direction === 'incoming' ? 'Depósito' : 'Retiro';
    }

    // For liquidation drains
    if (transfer.source === 'liquidation_drain') {
      if (transfer.raw_data?.source_payment_rail) {
        const chainName = transfer.raw_data.source_payment_rail.charAt(0).toUpperCase() +
                         transfer.raw_data.source_payment_rail.slice(1);
        return `Depósito · ${chainName}`;
      }
      return "Depósito Externo";
    }

    // Other sources
    switch (transfer.source) {
      case "qr_deposit":
        return "Depósito · QR Bolivia";
      case "card_recharge" as any:
        return "Recarga de Tarjeta";
      default:
        return "Transacción";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed":
      case "completada":
        return successColor;
      case "failed":
      case "fallida":
        return errorColor;
      case "pending":
      case "pendiente":
      case "processing":
      case "procesando":
        return "#F59E0B";
      default:
        return subtextColor;
    }
  };

  const handleCopyTransactionId = async () => {
    await Clipboard.setStringAsync(transfer.id);
    Alert.alert("Copiado", "ID de transacción copiado al portapapeles");
  };

  const handleCopyText = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    Alert.alert("Copiado", `${label} copiado al portapapeles`);
  };

  const handleOpenExternalLink = async (url: string, linkType: string) => {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Error", `No se puede abrir el enlace ${linkType}`);
      }
    } catch (error) {
      console.error(`Error opening ${linkType} link:`, error);
      Alert.alert("Error", `Error al abrir el enlace ${linkType}`);
    }
  };

  const generateReceipt = async () => {
    if (!receiptRef.current) return;

    setIsGeneratingReceipt(true);
    try {
      const uri = await captureRef(receiptRef, {
        format: "png",
        quality: 1,
        result: "tmpfile",
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Compartir recibo de transacción",
        });
      } else {
        Alert.alert("Error", "No se puede compartir en este dispositivo");
      }
    } catch (error) {
      console.error("Error generating receipt:", error);
      Alert.alert("Error", "No se pudo generar el recibo");
    } finally {
      setIsGeneratingReceipt(false);
    }
  };

  const renderDetailRow = (
    label: string,
    value: string,
    copyable?: boolean,
    linkUrl?: string,
    linkType?: string
  ) => (
    <View style={styles.detailRow}>
      <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
        {label}
      </ThemedText>
      <View style={styles.detailValueContainer}>
        <ThemedText
          style={[styles.detailValue, { color: textColor }]}
          numberOfLines={2}
        >
          {value}
        </ThemedText>
        <View style={styles.actionIcons}>
          {linkUrl && (
            <TouchableOpacity
              onPress={() => handleOpenExternalLink(linkUrl, linkType || label)}
              style={styles.actionIcon}
            >
              <Ionicons name="open-outline" size={16} color={tintColor} />
            </TouchableOpacity>
          )}
          {copyable && (
            <TouchableOpacity
              onPress={() => handleCopyText(value, label)}
              style={styles.actionIcon}
            >
              <Ionicons name="copy-outline" size={16} color={subtextColor} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );

  const renderLinkButton = (
    label: string,
    url: string,
    iconName: string,
    linkType: string
  ) => (
    <TouchableOpacity
      style={[
        styles.linkButton,
        { backgroundColor: tintColor + "20", borderColor: tintColor },
      ]}
      onPress={() => handleOpenExternalLink(url, linkType)}
    >
      <Ionicons name={iconName as any} size={20} color={tintColor} />
      <ThemedText style={[styles.linkButtonText, { color: tintColor }]}>
        {label}
      </ThemedText>
    </TouchableOpacity>
  );

  // Extract additional transaction data for enhanced display
  const getEnhancedTransactionData = () => {
    const rawData = transfer.raw_data || {};
    const receiptData = rawData.receipt || rawData.receipt_data || {};

    // Generate external links based on transaction type and data
    const links: Array<{
      label: string;
      url: string;
      iconName: string;
      type: string;
    }> = [];

    // Receipt links - use the actual URL from API response
    if (transfer.source === "bridge_transfer" && receiptData.url) {
      links.push({
        label: "Ver recibo",
        url: receiptData.url,
        iconName: "receipt-outline",
        type: "Recibo Peyo",
      });
    }

    // Liquidation dashboard links - use the actual URL from API response if available
    if (transfer.source === "liquidation_drain" && receiptData.url) {
      links.push({
        label: "Ver liquidación",
        url: receiptData.url,
        iconName: "flash-outline",
        type: "Liquidación Peyo",
      });
    }

    // Blockchain explorer links
    const chain =
      rawData.chain ||
      inferChainFromPaymentRail(
        rawData.source_payment_rail,
        rawData.destination_payment_rail
      );

    // Transaction hash links
    if (rawData.deposit_tx_hash && chain && isChainSupported(chain)) {
      const txUrl = generateTransactionUrl(chain, rawData.deposit_tx_hash);
      if (txUrl) {
        links.push({
          label: `Ver depósito en ${getExplorerName(chain)}`,
          url: txUrl,
          iconName: "link-outline",
          type: "Blockchain Explorer",
        });
      }
    }

    if (rawData.destination_tx_hash && chain && isChainSupported(chain)) {
      const txUrl = generateTransactionUrl(chain, rawData.destination_tx_hash);
      if (txUrl) {
        links.push({
          label: `Ver retiro en ${getExplorerName(chain)}`,
          url: txUrl,
          iconName: "link-outline",
          type: "Blockchain Explorer",
        });
      }
    }

    // Address links
    if (rawData.from_address && chain && isChainSupported(chain)) {
      const addressUrl = generateAddressUrl(chain, rawData.from_address);
      if (addressUrl) {
        links.push({
          label: `Ver dirección origen en ${getExplorerName(chain)}`,
          url: addressUrl,
          iconName: "location-outline",
          type: "Blockchain Explorer",
        });
      }
    }

    if (rawData.to_address && chain && isChainSupported(chain)) {
      const addressUrl = generateAddressUrl(chain, rawData.to_address);
      if (addressUrl) {
        links.push({
          label: `Ver dirección destino en ${getExplorerName(chain)}`,
          url: addressUrl,
          iconName: "location-outline",
          type: "Blockchain Explorer",
        });
      }
    }

    // Get bank/account information from external_account in raw data
    const externalAccount = rawData.external_account || {};
    const bankInfo = {
      bankName: externalAccount.bank_name,
      accountOwner:
        externalAccount.account_owner_name ||
        externalAccount.account_holder_name,
      accountType: externalAccount.account_type,
      accountEndingIn: externalAccount.account_number_ending,
      routingNumber: externalAccount.routing_number,
      accountSubtype: externalAccount.account_subtype,
      country: externalAccount.country,
    };

    // Format transfer type based on payment rails and direction
    const formatTransferType = () => {
      const sourceRail = rawData.source_payment_rail || transfer.sourceCurrency;
      const destRail =
        rawData.destination_payment_rail || transfer.destinationCurrency;
      const direction = transfer.direction;

      if (direction === "incoming") {
        return `On-ramp • ${destRail} → ${sourceRail}`;
      } else if (direction === "outgoing") {
        return `Off-ramp • ${sourceRail} → ${destRail}`;
      } else {
        return `Transfer • ${sourceRail} → ${destRail}`;
      }
    };

    return {
      receiptData,
      chain,
      links,
      bankInfo,
      transferType: formatTransferType(),
      // Enhanced transaction fields
      bridgeTransactionId: rawData.bridge_transaction_id || rawData.id,
      clientReferenceId: rawData.client_reference_id,
      onBehalfOf: rawData.on_behalf_of,
      externalAccountId: rawData.external_account_id,
      traceNumber: rawData.trace_number,
      depositTxHash: rawData.deposit_tx_hash,
      destinationTxHash: rawData.destination_tx_hash,
      liquidationAddressId: rawData.liquidation_address_id,
      liquidationAddress: rawData.liquidation_address,
      sourceWalletAddress: rawData.source?.from_address || rawData.from_address,
      destinationAddress: rawData.destination?.to_address || rawData.to_address,
      // Fee information with better formatting
      initialAmount: receiptData.initial_amount || rawData.initial_amount,
      subtotalAmount: receiptData.subtotal_amount || rawData.subtotal_amount,
      finalAmount: receiptData.final_amount,
      exchangeRate: receiptData.exchange_rate,
      gasFee: receiptData.gas_fee,
      exchangeFee: receiptData.exchange_fee,
      developerFee: rawData.developer_fee,
    };
  };

  const enhancedData = getEnhancedTransactionData();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <ThemedView
        style={[
          styles.container,
          { backgroundColor, paddingTop: Platform.OS === "ios" ? insets.top : 0 },
        ]}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor }} edges={["top"]}>
          {/* Header */}
          <View
            style={[
              styles.header,
              { borderBottomColor: borderColor, backgroundColor },
            ]}
          >
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
            <ThemedText style={styles.headerTitle}>
              Detalles de transacción
            </ThemedText>
            <TouchableOpacity
              style={[styles.shareButton, { backgroundColor: tintColor }]}
              onPress={generateReceipt}
              disabled={isGeneratingReceipt}
            >
              <Ionicons
                name={isGeneratingReceipt ? "hourglass" : "share-outline"}
                size={20}
                color="white"
              />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
          >
            {/* Receipt Container */}
            <View
              ref={receiptRef}
              style={[styles.receiptContainer, { backgroundColor: cardColor }]}
            >
              {/* Logo and Header */}
              <View style={styles.receiptHeader}>
                {transfer.logoSource === "qr_bolivia" ? (
                  <QRBoliviaLogo />
                ) : (transfer.logoSource as string) === "card_recharge" ? (
                  <VisaLogo
                    size={64}
                    color={colorScheme === "dark" ? "white" : "black"}
                  />
                ) : getFlagEmoji() ? (
                  <ThemedText style={{ fontSize: 64, marginBottom: 12 }}>
                    {getFlagEmoji()}
                  </ThemedText>
                ) : (
                  <Image
                    source={getLogoSource()}
                    style={styles.logo}
                    resizeMode="contain"
                  />
                )}
                <ThemedText style={[styles.receiptTitle, { color: textColor }]}>
                  {transfer.source === "qr_deposit"
                    ? "Peyo Pagos • Bolivia"
                    : "Peyo Pagos"}
                </ThemedText>
                <ThemedText
                  style={[styles.receiptSubtitle, { color: subtextColor }]}
                >
                  {(transfer.source as string) === "qr_deposit"
                    ? "Recibo de depósito QR"
                    : (transfer.source as string) === "card_recharge"
                    ? "Recibo de recarga de tarjeta"
                    : "Recibo de transacción"}
                </ThemedText>
              </View>

              {/* Amount and Status */}
              <View
                style={[styles.amountSection, { borderColor: borderColor }]}
              >
                <ThemedText
                  style={[styles.transferType, { color: subtextColor }]}
                >
                  {getTransferTypeTitle()}
                </ThemedText>
                <ThemedText
                  style={[
                    styles.amount,
                    { color: transfer.positive ? successColor : errorColor },
                  ]}
                >
                  {transfer.formattedAmount}
                </ThemedText>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(transfer.status) + "20" },
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.statusText,
                      { color: getStatusColor(transfer.status) },
                    ]}
                  >
                    {transfer.statusText}
                  </ThemedText>
                </View>
              </View>

              {/* Transaction Details */}
              <View
                style={[styles.detailsSection, { borderColor: borderColor }]}
              >
                <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                  Información General
                </ThemedText>

                {renderDetailRow(
                  "Monto",
                  `${transfer.amount} ${transfer.currency?.toUpperCase()}`
                )}
                {renderDetailRow("Estado", transfer.statusText)}
                {transfer.counterparty &&
                  renderDetailRow("Beneficiario", transfer.counterparty)}
                {enhancedData.transferType &&
                  renderDetailRow(
                    "Tipo de transferencia",
                    enhancedData.transferType
                  )}
                {renderDetailRow(
                  "Fecha y hora",
                  `${transfer.formattedDate} ${transfer.formattedTime}`
                )}

                {/* QR-specific information */}
                {transfer.source === "qr_deposit" && (
                  <>
                    {transfer.raw_data?.qr_alias &&
                      renderDetailRow(
                        "Código QR",
                        transfer.raw_data.qr_alias,
                        true
                      )}
                    {transfer.raw_data?.amount_bob &&
                      !isNaN(Number(transfer.raw_data.amount_bob)) &&
                      renderDetailRow(
                        "Monto pagado (BOB)",
                        `${Number(transfer.raw_data.amount_bob).toFixed(3)} BOB`
                      )}
                    {transfer.raw_data?.exchange_rate &&
                      !isNaN(Number(transfer.raw_data.exchange_rate)) &&
                      renderDetailRow(
                        "Tasa de cambio",
                        `1 USD = ${Number(
                          transfer.raw_data.exchange_rate
                        ).toFixed(4)} BOB`
                      )}
                  </>
                )}

                {/* Transaction ID - More prominent */}
                {enhancedData.bridgeTransactionId && (
                  <>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Detalles de Seguimiento
                    </ThemedText>
                    {renderDetailRow(
                      "ID de transacción",
                      enhancedData.bridgeTransactionId,
                      true
                    )}
                  </>
                )}

                {/* Enhanced QR Transaction Details */}
                {transfer.source === "qr_deposit" && (
                  <>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Detalles del Depósito QR
                    </ThemedText>
                    {transfer.raw_data?.qr_alias &&
                      renderDetailRow(
                        "Alias del QR",
                        transfer.raw_data.qr_alias,
                        true
                      )}
                    {transfer.raw_data?.amount_bob &&
                      !isNaN(Number(transfer.raw_data.amount_bob)) &&
                      renderDetailRow(
                        "Monto en Bolivianos",
                        `${Number(transfer.raw_data.amount_bob).toFixed(3)} BOB`
                      )}
                    {transfer.raw_data?.exchange_rate &&
                      !isNaN(Number(transfer.raw_data.exchange_rate)) &&
                      renderDetailRow(
                        "Tasa de cambio utilizada",
                        `1 USD = ${Number(
                          transfer.raw_data.exchange_rate
                        ).toFixed(4)} BOB`
                      )}
                    {transfer.raw_data?.bridge_transfer_id &&
                      renderDetailRow(
                        "ID de transferencia",
                        transfer.raw_data.bridge_transfer_id,
                        true
                      )}

                    {/* Financial breakdown for QR */}
                    {(transfer.raw_data?.developer_fee ||
                      transfer.raw_data?.gas_fee ||
                      transfer.raw_data?.exchange_fee) && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Desglose de Comisiones
                        </ThemedText>
                        {transfer.raw_data?.developer_fee &&
                          renderDetailRow(
                            "Comisión Peyo",
                            `$${transfer.raw_data.developer_fee}`
                          )}
                        {transfer.raw_data?.gas_fee &&
                          renderDetailRow(
                            "Comisión de red",
                            `$${transfer.raw_data.gas_fee}`
                          )}
                        {transfer.raw_data?.exchange_fee &&
                          renderDetailRow(
                            "Comisión de cambio",
                            `$${transfer.raw_data.exchange_fee}`
                          )}
                        {transfer.raw_data?.subtotal_amount &&
                          renderDetailRow(
                            "Monto neto recibido",
                            `$${transfer.raw_data.subtotal_amount}`
                          )}
                      </>
                    )}

                    {/* Bank/Payment info for QR */}
                    {transfer.raw_data?.receipt_data && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Información del Pago
                        </ThemedText>
                        <View
                          style={[
                            styles.qrPaymentInfo,
                            {
                              backgroundColor: "#E6F3FF",
                              borderColor: "#3B82F6",
                              borderRadius: 8,
                              padding: 12,
                              marginBottom: 12,
                            },
                          ]}
                        >
                          <View style={styles.qrPaymentHeader}>
                            <ThemedText
                              style={[
                                styles.qrPaymentTitle,
                                {
                                  color: "#1E40AF",
                                  fontWeight: "600",
                                  fontSize: 14,
                                },
                              ]}
                            >
                              🇧🇴 Pago procesado desde Bolivia
                            </ThemedText>
                          </View>
                          <ThemedText
                            style={[
                              styles.qrPaymentDescription,
                              { color: "#374151", fontSize: 12, marginTop: 4 },
                            ]}
                          >
                            Tu pago fue procesado exitosamente a través del
                            sistema bancario boliviano y convertido
                            automáticamente a dólares americanos.
                          </ThemedText>
                        </View>
                        {transfer.raw_data?.receipt_data.banco &&
                          renderDetailRow(
                            "Banco",
                            transfer.raw_data.receipt_data.banco
                          )}
                        {transfer.raw_data?.receipt_data.referencia &&
                          renderDetailRow(
                            "Referencia bancaria",
                            transfer.raw_data.receipt_data.referencia,
                            true
                          )}
                        {transfer.raw_data?.receipt_data.fecha_pago &&
                          renderDetailRow(
                            "Fecha de pago",
                            (() => {
                              const dateStr =
                                transfer.raw_data.receipt_data.fecha_pago.includes(
                                  "Z"
                                )
                                  ? transfer.raw_data.receipt_data.fecha_pago
                                  : transfer.raw_data.receipt_data.fecha_pago +
                                    "Z";
                              const date = new Date(dateStr);
                              return date.toLocaleString("es-BO", {
                                year: "numeric",
                                month: "2-digit",
                                day: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                                timeZone: "America/La_Paz",
                              });
                            })()
                          )}
                      </>
                    )}
                  </>
                )}

                {/* Enhanced QR Transaction Details */}
                {transfer.source === "qr_deposit" && (
                  <>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Detalles del Depósito QR
                    </ThemedText>

                    {/* QR Alias */}
                    {transfer.raw_data?.qr_alias &&
                      renderDetailRow(
                        "Alias del QR",
                        transfer.raw_data.qr_alias,
                        true
                      )}

                    {/* BOB Amount */}
                    {transfer.raw_data?.amount_bob &&
                      renderDetailRow(
                        "Monto en Bolivianos",
                        `${transfer.raw_data.amount_bob} BOB`
                      )}

                    {/* Exchange Rate */}
                    {transfer.raw_data?.exchange_rate &&
                      renderDetailRow(
                        "Tasa de cambio utilizada",
                        `1 USD = ${transfer.raw_data.exchange_rate} BOB`
                      )}

                    {/* Transfer ID if completed */}
                    {transfer.raw_data?.bridge_transfer_id &&
                      renderDetailRow(
                        "ID de transferencia",
                        transfer.raw_data.bridge_transfer_id,
                        true
                      )}

                    {/* Fee Breakdown */}
                    {(transfer.raw_data?.developer_fee ||
                      transfer.raw_data?.gas_fee ||
                      transfer.raw_data?.exchange_fee) && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Desglose de Comisiones
                        </ThemedText>
                        {transfer.raw_data?.developer_fee &&
                          renderDetailRow(
                            "Developer fee",
                            `$${transfer.raw_data.developer_fee}`
                          )}
                        {transfer.raw_data?.gas_fee &&
                          renderDetailRow(
                            "Gas fee",
                            `$${transfer.raw_data.gas_fee}`
                          )}
                        {transfer.raw_data?.exchange_fee &&
                          renderDetailRow(
                            "Exchange fee",
                            `$${transfer.raw_data.exchange_fee}`
                          )}
                        {transfer.raw_data?.subtotal_amount &&
                          renderDetailRow(
                            "Subtotal amount",
                            `$${transfer.raw_data.subtotal_amount}`
                          )}
                      </>
                    )}

                    {/* Payment Method Info */}
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Información del Pago
                    </ThemedText>
                    {renderDetailRow("Método de pago", "QR Bancario Bolivia")}
                    {renderDetailRow("País de origen", "🇧🇴 Bolivia")}
                    {renderDetailRow("Moneda de origen", "BOB (Boliviano)")}
                    {renderDetailRow("Moneda de destino", "USDC")}
                  </>
                )}

                {/* Enhanced Transaction Details */}
                {transfer.source === "bridge_transfer" && (
                  <>
                    {/* Show simple info for regular users, hide technical details */}
                    {transfer.direction === "outgoing" && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Información del Retiro
                        </ThemedText>
                        {transfer.raw_data?.destination_payment_rail &&
                          renderDetailRow(
                            "Hacia",
                            transfer.raw_data.destination_payment_rail.toUpperCase()
                          )}
                        {transfer.destinationCurrency &&
                          renderDetailRow(
                            "Moneda de destino",
                            transfer.destinationCurrency.toUpperCase()
                          )}

                        {/* Bank Information - only if present */}
                        {enhancedData.bankInfo.bankName && (
                          <>
                            <ThemedText
                              style={[
                                styles.sectionTitle,
                                {
                                  color: textColor,
                                  marginTop: 16,
                                  marginBottom: 8,
                                  fontSize: 14,
                                },
                              ]}
                            >
                              Cuenta de Destino
                            </ThemedText>
                            {renderDetailRow("Banco", enhancedData.bankInfo.bankName)}
                            {enhancedData.bankInfo.accountOwner &&
                              renderDetailRow("Titular", enhancedData.bankInfo.accountOwner)}
                            {enhancedData.bankInfo.accountEndingIn &&
                              renderDetailRow(
                                "Cuenta terminada en",
                                `****${enhancedData.bankInfo.accountEndingIn}`
                              )}
                          </>
                        )}
                      </>
                    )}

                    {transfer.direction === "incoming" && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Información del Depósito
                        </ThemedText>
                        {transfer.raw_data?.source_payment_rail &&
                          renderDetailRow(
                            "Desde",
                            transfer.raw_data.source_payment_rail.toUpperCase()
                          )}
                        {transfer.sourceCurrency &&
                          renderDetailRow(
                            "Moneda de origen",
                            transfer.sourceCurrency.toUpperCase()
                          )}
                      </>
                    )}

                    {/* Financial Breakdown - simplified */}
                    {(enhancedData.gasFee || enhancedData.exchangeFee || enhancedData.developerFee) && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Comisiones
                        </ThemedText>
                        {enhancedData.developerFee &&
                          renderDetailRow(
                            "Comisión Peyo",
                            `$${enhancedData.developerFee}`
                          )}
                        {enhancedData.gasFee &&
                          renderDetailRow("Comisión de red", `$${enhancedData.gasFee}`)}
                        {enhancedData.exchangeFee &&
                          renderDetailRow(
                            "Comisión de cambio",
                            `$${enhancedData.exchangeFee}`
                          )}
                      </>
                    )}

                    {/* Transaction Hashes - simplified labels */}
                    {(enhancedData.depositTxHash || enhancedData.destinationTxHash) && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Comprobantes
                        </ThemedText>
                        {enhancedData.depositTxHash &&
                          renderDetailRow(
                            "Comprobante de depósito",
                            `${enhancedData.depositTxHash.slice(0, 8)}...${enhancedData.depositTxHash.slice(-6)}`,
                            true,
                            enhancedData.chain
                              ? generateTransactionUrl(
                                  enhancedData.chain,
                                  enhancedData.depositTxHash
                                ) || undefined
                              : undefined,
                            "Blockchain Explorer"
                          )}
                        {enhancedData.destinationTxHash &&
                          renderDetailRow(
                            "Comprobante de retiro",
                            `${enhancedData.destinationTxHash.slice(0, 8)}...${enhancedData.destinationTxHash.slice(-6)}`,
                            true,
                            enhancedData.chain
                              ? generateTransactionUrl(
                                  enhancedData.chain,
                                  enhancedData.destinationTxHash
                                ) || undefined
                              : undefined,
                            "Blockchain Explorer"
                          )}
                      </>
                    )}
                  </>
                )}

                {/* Enhanced Card Recharge Details */}
                {(transfer.source as string) === "card_recharge" && (
                  <>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Detalles de la Recarga
                    </ThemedText>

                    {/* Card and Wallet Information */}
                    {transfer.raw_data?.card_id &&
                      renderDetailRow(
                        "ID de tarjeta",
                        transfer.raw_data.card_id,
                        true
                      )}
                    {transfer.raw_data?.wallet_id &&
                      renderDetailRow(
                        "Wallet origen",
                        transfer.raw_data.wallet_id,
                        true
                      )}

                    {/* Payment Information */}
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Información del Pago
                    </ThemedText>

                    {transfer.raw_data?.polygon_address &&
                      renderDetailRow(
                        "Dirección de recarga",
                        transfer.raw_data.polygon_address,
                        true,
                        `https://polygonscan.com/address/${transfer.raw_data.polygon_address}`,
                        "Blockchain Explorer"
                      )}

                    {transfer.raw_data?.crypto_amount_owed &&
                      renderDetailRow(
                        "Monto requerido",
                        `${transfer.raw_data.crypto_amount_owed} ${transfer.currency}`
                      )}

                    {transfer.raw_data?.crypto_amount_paid &&
                      renderDetailRow(
                        "Monto pagado",
                        `${transfer.raw_data.crypto_amount_paid} ${transfer.currency}`
                      )}

                    {/* Transaction Status Information */}
                    {transfer.raw_data?.bridge_transaction_id && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Seguimiento de Transferencia
                        </ThemedText>
                        {renderDetailRow(
                          "ID de transferencia",
                          transfer.raw_data.bridge_transaction_id,
                          true
                        )}
                      </>
                    )}

                    {/* Payment Method Info */}
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Método de Pago
                    </ThemedText>
                    {renderDetailRow("Blockchain", "Polygon")}
                    {renderDetailRow("Red de pago", "Cryptocurrency")}
                    {renderDetailRow("Moneda", transfer.currency || "USDC")}

                    {/* Instructions for pending payments */}
                    {transfer.status === "pending_payment" && (
                      <View
                        style={[
                          styles.qrPaymentInfo,
                          {
                            backgroundColor: "#FEF3C7",
                            borderColor: "#F59E0B",
                            borderRadius: 8,
                            padding: 12,
                            marginTop: 16,
                          },
                        ]}
                      >
                        <View style={styles.qrPaymentHeader}>
                          <ThemedText
                            style={[
                              styles.qrPaymentTitle,
                              {
                                color: "#92400E",
                                fontWeight: "600",
                                fontSize: 14,
                              },
                            ]}
                          >
                            ⏳ Pago pendiente
                          </ThemedText>
                        </View>
                        <ThemedText
                          style={[
                            styles.qrPaymentDescription,
                            { color: "#78350F", fontSize: 12, marginTop: 4 },
                          ]}
                        >
                          Envía $
                          {transfer.raw_data?.crypto_amount_owed ||
                            transfer.amount}{" "}
                          {transfer.currency} a la dirección de recarga para
                          completar la transacción.
                        </ThemedText>
                      </View>
                    )}

                    {/* Success info for completed payments */}
                    {transfer.status === "completed" && (
                      <View
                        style={[
                          styles.qrPaymentInfo,
                          {
                            backgroundColor: "#D1FAE5",
                            borderColor: "#10B981",
                            borderRadius: 8,
                            padding: 12,
                            marginTop: 16,
                          },
                        ]}
                      >
                        <View style={styles.qrPaymentHeader}>
                          <ThemedText
                            style={[
                              styles.qrPaymentTitle,
                              {
                                color: "#065F46",
                                fontWeight: "600",
                                fontSize: 14,
                              },
                            ]}
                          >
                            ✅ Recarga completada
                          </ThemedText>
                        </View>
                        <ThemedText
                          style={[
                            styles.qrPaymentDescription,
                            { color: "#047857", fontSize: 12, marginTop: 4 },
                          ]}
                        >
                          La recarga de tu tarjeta se ha procesado exitosamente.
                          Los fondos ya están disponibles en tu tarjeta.
                        </ThemedText>
                      </View>
                    )}
                  </>
                )}

                {/* Enhanced Wallet Transaction Details */}
                {transfer.source === "wallet_transaction" && (
                  <>
                    {/* Only show simple relevant info */}
                    {transfer.direction === "outgoing" && transfer.raw_data?.destination_payment_rail && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Información del Retiro
                        </ThemedText>
                        {renderDetailRow(
                          "Blockchain",
                          transfer.raw_data.destination_payment_rail.toUpperCase()
                        )}
                      </>
                    )}

                    {transfer.direction === "incoming" && transfer.raw_data?.source_payment_rail && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Información del Depósito
                        </ThemedText>
                        {renderDetailRow(
                          "Blockchain",
                          transfer.raw_data.source_payment_rail.toUpperCase()
                        )}
                      </>
                    )}

                    {/* Show fees if present */}
                    {enhancedData.developerFee && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Comisiones
                        </ThemedText>
                        {renderDetailRow("Comisión Peyo", `$${enhancedData.developerFee}`)}
                      </>
                    )}
                  </>
                )}

                {/* Enhanced Liquidation Details */}
                {transfer.source === "liquidation_drain" && (
                  <>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        {
                          color: textColor,
                          marginTop: 16,
                          marginBottom: 8,
                          fontSize: 14,
                        },
                      ]}
                    >
                      Información del Depósito
                    </ThemedText>
                    {enhancedData.chain &&
                      renderDetailRow("Blockchain", enhancedData.chain.toUpperCase())}

                    {/* Transaction Hash - simplified */}
                    {enhancedData.depositTxHash && (
                      <>
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            {
                              color: textColor,
                              marginTop: 16,
                              marginBottom: 8,
                              fontSize: 14,
                            },
                          ]}
                        >
                          Comprobante
                        </ThemedText>
                        {renderDetailRow(
                          "Comprobante de depósito",
                          `${enhancedData.depositTxHash.slice(0, 8)}...${enhancedData.depositTxHash.slice(-6)}`,
                          true,
                          enhancedData.chain
                            ? generateTransactionUrl(
                                enhancedData.chain,
                                enhancedData.depositTxHash
                              ) || undefined
                            : undefined,
                          "Blockchain Explorer"
                        )}
                      </>
                    )}
                  </>
                )}

                {/* Cross-chain indicator */}
                {transfer.isCrossChain && (
                  <View
                    style={[
                      styles.crossChainBadge,
                      {
                        backgroundColor: tintColor + "20",
                        borderColor: tintColor,
                      },
                    ]}
                  >
                    <Ionicons
                      name="swap-horizontal"
                      size={16}
                      color={tintColor}
                    />
                    <ThemedText
                      style={[styles.crossChainText, { color: tintColor }]}
                    >
                      Transacción entre cadenas
                    </ThemedText>
                  </View>
                )}
              </View>

              {/* External Links Section */}
              {enhancedData.links.length > 0 && (
                <View
                  style={[styles.linksSection, { borderColor: borderColor }]}
                >
                  <ThemedText
                    style={[styles.sectionTitle, { color: textColor }]}
                  >
                    Enlaces externos
                  </ThemedText>
                  <View style={styles.linksGrid}>
                    {enhancedData.links.map((link, index) => (
                      <View key={`${link.type}-${index}`}>
                        {renderLinkButton(
                          link.label,
                          link.url,
                          link.iconName,
                          link.type
                        )}
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Footer */}
              <View
                style={[styles.receiptFooter, { borderColor: borderColor }]}
              >
                <ThemedText
                  style={[styles.footerText, { color: subtextColor }]}
                >
                  Generado el{" "}
                  {new Date().toLocaleDateString("es-BO", {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    timeZone: "America/La_Paz",
                  })}{" "}
                  a las{" "}
                  {new Date().toLocaleTimeString("es-BO", {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                    timeZone: "America/La_Paz",
                  })}
                </ThemedText>
                <ThemedText
                  style={[styles.footerText, { color: subtextColor }]}
                >
                  © {new Date().getFullYear()} Peyo Pagos - Todos los derechos
                  reservados
                </ThemedText>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <ThemedButton
                title="Copiar ID de transacción"
                type="outline"
                onPress={handleCopyTransactionId}
                style={styles.actionButton}
              />
              <ThemedButton
                title={
                  isGeneratingReceipt
                    ? "Generando recibo..."
                    : "Compartir recibo"
                }
                onPress={generateReceipt}
                disabled={isGeneratingReceipt}
                style={styles.actionButton}
              />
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 20,
  },
  shareButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
  },
  receiptContainer: {
    margin: 20,
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  receiptHeader: {
    alignItems: "center",
    marginBottom: 24,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: 12,
  },
  receiptTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 4,
  },
  receiptSubtitle: {
    fontSize: 16,
    fontWeight: "500",
  },
  amountSection: {
    alignItems: "center",
    paddingVertical: 24,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginBottom: 24,
  },
  transferType: {
    fontSize: 14,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  amount: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 12,
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 14,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  detailsSection: {
    paddingBottom: 24,
    borderBottomWidth: 1,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
    paddingRight: 12,
  },
  detailValueContainer: {
    flex: 1,
    justifyContent: "flex-end",
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "right",
    marginBottom: 4,
  },
  actionIcons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  actionIcon: {
    padding: 2,
  },
  linkButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 8,
  },
  linkButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  linksSection: {
    paddingBottom: 24,
    borderBottomWidth: 1,
    marginBottom: 24,
  },
  linksGrid: {
    gap: 8,
  },
  crossChainBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 16,
  },
  crossChainText: {
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 6,
  },
  receiptFooter: {
    alignItems: "center",
    paddingTop: 16,
    borderTopWidth: 1,
  },
  footerText: {
    fontSize: 11,
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 4,
  },
  actionButtons: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  actionButton: {
    marginBottom: 0,
  },
  qrPaymentInfo: {
    borderWidth: 1,
    marginBottom: 12,
  },
  qrPaymentHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  qrPaymentTitle: {
    fontWeight: "600",
    fontSize: 14,
  },
  qrPaymentDescription: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  qrBoliviaLogo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    marginBottom: 12,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  qrBoliviaFlag: {
    fontSize: 32,
  },
  qrBoliviaText: {
    position: "absolute",
    bottom: -2,
    right: -2,
    fontSize: 8,
    fontWeight: "bold",
    backgroundColor: "white",
    paddingHorizontal: 2,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
});
