import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useTransferNavigation } from '@/app/hooks/useTransferNavigation';
import { cryptoTransferService } from '@/app/services/cryptoTransferService';
import { useTransferStore } from '@/app/store/transferStore';
import { Transfer } from '@/app/types/TransferTypes';
import {
  generateAddressUrl,
  generateTransactionUrl,
  getExplorerName,
  inferChainFromPaymentRail,
  isChainSupported
} from '@/app/utils/blockchainExplorer';
import { Ionicons } from '@expo/vector-icons';
import * as ExpoClipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatAmountDisplay } from '@/app/utils/formatters';

export default function TransferSuccessScreen() {
  const params = useLocalSearchParams();
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [isLoadingTransfer, setIsLoadingTransfer] = useState(true);

  const transferId = params.transferId as string;

  const { navigateToHome, navigateToTransferHistory } = useTransferNavigation();
  const { transfers, setSelectedTransfer } = useTransferStore();

  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');

  // Load transfer details
  useEffect(() => {
    const loadTransferDetails = async () => {
      try {
        if (!transferId) {
          console.error('No transfer ID provided');
          return;
        }

        // First try to find transfer in local store
        const localTransfer = transfers.find(t => 
          t.bridgeTransferId === transferId || t.id === transferId
        );

        if (localTransfer) {
          setTransfer(localTransfer);
          setSelectedTransfer(localTransfer);
          setIsLoadingTransfer(false);
          return;
        }

        // If not found locally, fetch from Bridge API
        const result = await cryptoTransferService.getTransfer(transferId);
        
        if (result.success && result.data) {
          // Convert to local format  
          const { useAuthStore } = await import('@/app/store/authStore');
          const { user } = useAuthStore.getState();
          const profileId = user?.id || 'unknown-profile';
          const localFormat = cryptoTransferService.convertToLocalFormat(
            result.data,
            profileId
          );
          setTransfer(localFormat);
          setSelectedTransfer(localFormat);
        } else {
          console.error('Failed to load transfer:', result.error);
          Alert.alert('Error', 'No se pudo cargar la información de la transferencia');
        }
      } catch (error) {
        console.error('Error loading transfer details:', error);
        Alert.alert('Error', 'Error cargando detalles de la transferencia');
      } finally {
        setIsLoadingTransfer(false);
      }
    };

    loadTransferDetails();
  }, [transferId, transfers, setSelectedTransfer]);

  // Format amount for display - removed, using centralized formatter

  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Copy text to clipboard
  const copyToClipboard = useCallback(async (text: string, message: string) => {
    await ExpoClipboard.setStringAsync(text);
    Alert.alert('Copiado', message);
  }, []);

  // Copy transaction ID to clipboard
  const copyTransactionId = useCallback(async () => {
    if (transfer?.blockchainTxId) {
      await copyToClipboard(transfer.blockchainTxId, 'ID de transacción copiado al portapapeles');
    } else if (transfer?.bridgeTransferId) {
      await copyToClipboard(transfer.bridgeTransferId, 'ID de transferencia copiado al portapapeles');
    }
  }, [transfer, copyToClipboard]);

  // Render detail row helper
  const renderDetailRow = (label: string, value: string, copyable?: boolean, linkUrl?: string) => (
    <View key={label} style={styles.detailRow}>
      <ThemedText style={[styles.detailLabel, { color: subtextColor }]}>
        {label}
      </ThemedText>
      <View style={styles.detailValueContainer}>
        {copyable ? (
          <TouchableOpacity 
            onPress={() => copyToClipboard(value, `${label} copiado`)}
            style={styles.clickableText}
            activeOpacity={0.7}
          >
            <ThemedText style={[styles.detailValue, styles.copyableText, { color: tintColor }]} numberOfLines={2}>
              {value}
            </ThemedText>
            <Ionicons name="copy-outline" size={16} color={tintColor} style={styles.copyIcon} />
          </TouchableOpacity>
        ) : linkUrl ? (
          <TouchableOpacity 
            onPress={() => openExternalLink(linkUrl)}
            style={styles.clickableText}
            activeOpacity={0.7}
          >
            <ThemedText style={[styles.detailValue, styles.linkableText, { color: tintColor }]} numberOfLines={2}>
              {value}
            </ThemedText>
            <Ionicons name="open-outline" size={16} color={tintColor} style={styles.linkIcon} />
          </TouchableOpacity>
        ) : (
          <ThemedText style={[styles.detailValue, { color: textColor }]} numberOfLines={2}>
            {value}
          </ThemedText>
        )}
      </View>
    </View>
  );

  // Open external link
  const openExternalLink = useCallback(async (url: string, fallbackMessage?: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', fallbackMessage || 'No se puede abrir este enlace');
      }
    } catch (error) {
      console.error('Error opening link:', error);
      Alert.alert('Error', 'Error al abrir el enlace');
    }
  }, []);

  // Get enhanced transaction data and links
  const getEnhancedTransactionData = useCallback(() => {
    if (!transfer) return {
      explorerUrl: null, 
      explorerName: 'Explorer', 
      receiptUrl: null,
      links: [],
      enhancedData: {}
    };

    const rawData = transfer.bridgeRawData || {};
    const receiptData = (rawData as any)?.receipt || (rawData as any)?.receipt_data || {};
    
    // Generate external links based on transaction type and data
    const links: { label: string; url: string; iconName: string; type: string }[] = [];
    
    // Bridge dashboard receipt links - use the actual URL from API response
    if (receiptData.url) {
      links.push({
        label: 'Ver recibo',
        url: receiptData.url,
        iconName: 'receipt-outline',
        type: 'Bridge Receipt'
      });
    }
    
    // Blockchain explorer links
    const chain = inferChainFromPaymentRail(transfer.paymentRail, (rawData as any)?.destination_payment_rail);
    let explorerUrl = null;
    let explorerName = 'Blockchain Explorer';
    
    if (chain && transfer.blockchainTxId) {
      explorerUrl = generateTransactionUrl(chain, transfer.blockchainTxId);
      explorerName = getExplorerName(chain);
      
      if (explorerUrl) {
        links.push({
          label: `Ver en ${explorerName}`,
          url: explorerUrl,
          iconName: 'globe-outline',
          type: 'Blockchain Explorer'
        });
      }
    }

    // Transaction hash links from raw data
    if ((rawData as any)?.deposit_tx_hash && chain && isChainSupported(chain)) {
      const txUrl = generateTransactionUrl(chain, (rawData as any).deposit_tx_hash);
      if (txUrl) {
        links.push({
          label: `Ver depósito en ${getExplorerName(chain)}`,
          url: txUrl,
          iconName: 'link-outline',
          type: 'Blockchain Explorer'
        });
      }
    }
    
    if ((rawData as any)?.destination_tx_hash && chain && isChainSupported(chain)) {
      const txUrl = generateTransactionUrl(chain, (rawData as any).destination_tx_hash);
      if (txUrl) {
        links.push({
          label: `Ver retiro en ${getExplorerName(chain)}`,
          url: txUrl,
          iconName: 'link-outline',
          type: 'Blockchain Explorer'
        });
      }
    }

    // Enhanced transaction data
    const enhancedData = {
      receiptData,
      chain,
      bridgeTransactionId: (rawData as any)?.id || transfer.bridgeTransferId,
      clientReferenceId: (rawData as any)?.client_reference_id,
      onBehalfOf: (rawData as any)?.on_behalf_of,
      sourcePaymentRail: (rawData as any)?.source?.payment_rail,
      destinationPaymentRail: (rawData as any)?.destination?.payment_rail,
      sourceCurrency: (rawData as any)?.source?.currency,
      destinationCurrency: (rawData as any)?.destination?.currency,
      fromAddress: (rawData as any)?.source?.from_address,
      toAddress: (rawData as any)?.source_deposit_instructions?.to_address || (rawData as any)?.destination?.to_address,
      externalAccountId: (rawData as any)?.destination?.external_account_id,
      depositTxHash: (rawData as any)?.deposit_tx_hash,
      destinationTxHash: (rawData as any)?.destination_tx_hash,
      // Financial breakdown
      initialAmount: receiptData.initial_amount || (rawData as any)?.initial_amount,
      subtotalAmount: receiptData.subtotal_amount || (rawData as any)?.subtotal_amount,
      finalAmount: receiptData.final_amount,
      exchangeRate: receiptData.exchange_rate,
      gasFee: receiptData.gas_fee,
      exchangeFee: receiptData.exchange_fee,
      developerFee: (rawData as any)?.developer_fee,
      // Bank information
      externalAccount: (rawData as any)?.external_account || {}
    };
    
    return { 
      explorerUrl, 
      explorerName, 
      receiptUrl: receiptData.url,
      links,
      enhancedData
    };
  }, [transfer]);

  const { receiptUrl, links, enhancedData } = getEnhancedTransactionData();

  // Get status info
  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'completed':
        return {
          icon: 'checkmark-circle',
          color: successColor,
          text: 'Completada',
          description: 'La transferencia se ha completado exitosamente',
        };
      case 'in_review':
        return {
          icon: 'help-circle',
          color: warningColor,
          text: 'En revisión',
          description: 'La transferencia está en revisión. Te notificaremos cuando avance.',
        };
      case 'processing':
        return {
          icon: 'time',
          color: warningColor,
          text: 'Procesando',
          description: 'La transferencia está siendo procesada',
        };
      case 'pending':
        return {
          icon: 'hourglass',
          color: warningColor,
          text: 'Pendiente',
          description: 'La transferencia está pendiente de confirmación',
        };
      case 'failed':
        return {
          icon: 'close-circle',
          color: 'red',
          text: 'Fallida',
          description: 'La transferencia no se pudo completar',
        };
      default:
        return {
          icon: 'information-circle',
          color: tintColor,
          text: status,
          description: 'Estado de la transferencia',
        };
    }
  };

  // Loading state
  if (isLoadingTransfer) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
            <ThemedText style={[styles.loadingText, { color: subtextColor }]}>
              Cargando detalles de la transferencia...
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // Error state
  if (!transfer) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={64} color={subtextColor} />
            <ThemedText style={[styles.errorTitle, { color: subtextColor }]}>
              Transferencia no encontrada
            </ThemedText>
            <ThemedText style={[styles.errorSubtitle, { color: subtextColor }]}>
              No se pudo encontrar la información de esta transferencia
            </ThemedText>
            <ThemedButton
              title="Volver al inicio"
              onPress={navigateToHome}
              style={styles.errorButton}
            />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const statusInfo = getStatusInfo(transfer.status);
  const isExternal = transfer.type === 'external_wallet';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Success Header */}
          <View style={styles.successHeader}>
            <View style={[styles.statusIconContainer, { backgroundColor: statusInfo.color + '20' }]}>
              <Ionicons name={statusInfo.icon as any} size={48} color={statusInfo.color} />
            </View>
            <ThemedText style={styles.successTitle}>
              {statusInfo.text}
            </ThemedText>
            <ThemedText style={[styles.successSubtitle, { color: subtextColor }]}>
              {statusInfo.description}
            </ThemedText>
          </View>

          {/* Transfer Amount */}
          <View style={[styles.amountCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={[styles.amountValue, { color: tintColor }]}>
              {formatAmountDisplay(parseFloat(transfer.amount), transfer.currency)} {transfer.currency.toUpperCase()}
            </ThemedText>
            <ThemedText style={[styles.amountLabel, { color: subtextColor }]}>
              Cantidad transferida
            </ThemedText>
          </View>

          {/* Transfer Details */}
          <View style={[styles.detailsCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.cardTitle}>Detalles de la transferencia</ThemedText>
            
            {/* Transfer type indicator */}
            {isExternal && (
              <View style={[styles.typeIndicator, { backgroundColor: tintColor + '15', borderColor: tintColor }]}>
                <Ionicons name="swap-horizontal-outline" size={16} color={tintColor} />
                <ThemedText style={[styles.typeIndicatorText, { color: tintColor }]}>
                  Transferencia externa
                </ThemedText>
              </View>
            )}
            
            <View style={styles.detailsList}>
              {/* Basic Information */}
              {renderDetailRow('Fecha y hora', formatDate(transfer.bridgeCreatedAt))}
              {renderDetailRow('Tipo de transferencia', isExternal ? 'Externa' : 'Interna')}
              
              {transfer.toAddress && renderDetailRow(
                isExternal ? 'Dirección de destino' : 'Destinatario',
                isExternal 
                  ? `${transfer.toAddress.slice(0, 12)}...${transfer.toAddress.slice(-6)}`
                  : transfer.toAddress,
                true,
                (enhancedData as any)?.chain && isExternal ? generateAddressUrl((enhancedData as any).chain, transfer.toAddress) || undefined : undefined
              )}

              {/* Bridge Transaction Details */}
              {(enhancedData as any)?.bridgeTransactionId && renderDetailRow('Bridge Transaction ID', (enhancedData as any).bridgeTransactionId, true)}
              
              {/* Payment Rails */}
              {(enhancedData as any)?.sourcePaymentRail && renderDetailRow('Red de origen', (enhancedData as any).sourcePaymentRail)}
              {(enhancedData as any)?.destinationPaymentRail && renderDetailRow('Red de destino', (enhancedData as any).destinationPaymentRail)}
              
              {/* Addresses */}
              {(enhancedData as any)?.fromAddress && renderDetailRow(
                'Dirección de origen',
                `${(enhancedData as any).fromAddress.slice(0, 12)}...${(enhancedData as any).fromAddress.slice(-6)}`,
                true,
                (enhancedData as any)?.chain ? generateAddressUrl((enhancedData as any).chain, (enhancedData as any).fromAddress) || undefined : undefined
              )}
              
              {(enhancedData as any)?.toAddress && renderDetailRow(
                'Dirección de depósito',
                `${(enhancedData as any).toAddress.slice(0, 12)}...${(enhancedData as any).toAddress.slice(-6)}`,
                true,
                (enhancedData as any)?.chain ? generateAddressUrl((enhancedData as any).chain, (enhancedData as any).toAddress) || undefined : undefined
              )}

              {/* Currencies */}
              {(enhancedData as any)?.sourceCurrency && (enhancedData as any).sourceCurrency !== transfer.currency && 
                renderDetailRow('Moneda de origen', (enhancedData as any).sourceCurrency.toUpperCase())}
              
              {(enhancedData as any)?.destinationCurrency && (enhancedData as any).destinationCurrency !== transfer.currency && 
                renderDetailRow('Moneda de destino', (enhancedData as any).destinationCurrency.toUpperCase())}

              {/* Fee Information */}
              {transfer.fee && renderDetailRow('Comisión pagada', `${formatAmountDisplay(parseFloat(transfer.fee), transfer.currency)} ${transfer.currency.toUpperCase()}`)}
              {(enhancedData as any)?.gasFee && renderDetailRow('Comisión de gas', `$${(enhancedData as any).gasFee}`)}
              {(enhancedData as any)?.exchangeFee && renderDetailRow('Comisión de cambio', `$${(enhancedData as any).exchangeFee}`)}
              {(enhancedData as any)?.developerFee && renderDetailRow('Developer fee', `$${(enhancedData as any).developerFee}`)}

              {/* Exchange Information */}
              {(enhancedData as any)?.exchangeRate && renderDetailRow('Tasa de cambio', `@ ${(enhancedData as any).exchangeRate}`)}

              {/* Additional Information */}
              {(enhancedData as any)?.clientReferenceId && renderDetailRow('Client Reference ID', (enhancedData as any).clientReferenceId, true)}
              {(enhancedData as any)?.onBehalfOf && renderDetailRow('On behalf of', (enhancedData as any).onBehalfOf)}
              {(enhancedData as any)?.externalAccountId && renderDetailRow('External Account ID', (enhancedData as any).externalAccountId)}
              
              {/* Description and Memo */}
              {transfer.description && renderDetailRow('Descripción', transfer.description)}
              {transfer.memo && renderDetailRow('Memo', transfer.memo)}

              {/* Transaction Hashes */}
              {(enhancedData as any)?.depositTxHash && renderDetailRow(
                'Deposit Transaction Hash',
                (enhancedData as any).depositTxHash,
                true,
                (enhancedData as any)?.chain ? generateTransactionUrl((enhancedData as any).chain, (enhancedData as any).depositTxHash) || undefined : undefined
              )}
              
              {(enhancedData as any)?.destinationTxHash && renderDetailRow(
                'Destination Transaction Hash',
                (enhancedData as any).destinationTxHash,
                true,
                (enhancedData as any)?.chain ? generateTransactionUrl((enhancedData as any).chain, (enhancedData as any).destinationTxHash) || undefined : undefined
              )}
            </View>
          </View>

          {/* Financial Breakdown */}
          {((enhancedData as any)?.initialAmount || (enhancedData as any)?.subtotalAmount || (enhancedData as any)?.finalAmount || (enhancedData as any)?.gasFee || (enhancedData as any)?.exchangeFee) && (
            <View style={[styles.detailsCard, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.cardTitle}>Breakdown Financiero</ThemedText>
              <View style={styles.detailsList}>
                {(enhancedData as any)?.initialAmount && renderDetailRow(
                  'Fondos iniciales',
                  `$${(enhancedData as any).initialAmount} ${(enhancedData as any)?.sourceCurrency || transfer.currency.toUpperCase()}`
                )}
                {(enhancedData as any)?.subtotalAmount && renderDetailRow(
                  'Disponible para conversión',
                  `$${(enhancedData as any).subtotalAmount} ${(enhancedData as any)?.sourceCurrency || transfer.currency.toUpperCase()}`
                )}
                {(enhancedData as any)?.gasFee && renderDetailRow('Comisión de gas', `$${(enhancedData as any).gasFee}`)}
                {(enhancedData as any)?.exchangeFee && renderDetailRow('Comisión de cambio', `$${(enhancedData as any).exchangeFee}`)}
                {(enhancedData as any)?.developerFee && renderDetailRow('Developer fee', `$${(enhancedData as any).developerFee}`)}
                {(enhancedData as any)?.finalAmount && renderDetailRow(
                  'Fondos finales',
                  `$${(enhancedData as any).finalAmount} ${(enhancedData as any)?.destinationCurrency || transfer.currency.toUpperCase()}`
                )}
              </View>
            </View>
          )}

          {/* External Account Information */}
          {(enhancedData as any)?.externalAccount && Object.keys((enhancedData as any).externalAccount).length > 0 && (
            <View style={[styles.detailsCard, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText style={styles.cardTitle}>Información de Cuenta Externa</ThemedText>
              <View style={styles.detailsList}>
                {(enhancedData as any)?.externalAccount.bank_name && renderDetailRow('Banco', (enhancedData as any).externalAccount.bank_name)}
                {(enhancedData as any)?.externalAccount.account_owner_name && renderDetailRow('Titular de cuenta', (enhancedData as any).externalAccount.account_owner_name)}
                {(enhancedData as any)?.externalAccount.account_type && renderDetailRow('Tipo de cuenta', (enhancedData as any).externalAccount.account_type)}
                {(enhancedData as any)?.externalAccount.account_number_ending && renderDetailRow('Cuenta terminada en', `****${(enhancedData as any).externalAccount.account_number_ending}`)}
                {(enhancedData as any)?.externalAccount.routing_number && renderDetailRow('Routing number', (enhancedData as any).externalAccount.routing_number)}
                {(enhancedData as any)?.externalAccount.account_subtype && renderDetailRow('Subtipo de cuenta', (enhancedData as any).externalAccount.account_subtype)}
                {(enhancedData as any)?.externalAccount.country && renderDetailRow('País', (enhancedData as any).externalAccount.country)}
              </View>
            </View>
          )}

          {/* Action Links Section */}
          <View style={[styles.actionLinksCard, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText style={styles.cardTitle}>Acciones</ThemedText>
            
            {/* Transaction ID - Copyable */}
            <TouchableOpacity 
              onPress={copyTransactionId}
              style={[styles.actionButton, styles.copyTransactionButton, { backgroundColor: tintColor + '10', borderColor: tintColor }]}
              activeOpacity={0.7}
            >
              <View style={styles.actionButtonContent}>
                <View style={styles.actionButtonLeft}>
                  <Ionicons name="copy-outline" size={24} color={tintColor} />
                  <View style={styles.actionButtonText}>
                    <ThemedText style={[styles.actionButtonTitle, { color: tintColor }]}>
                      Copiar ID de Transacción
                    </ThemedText>
                    <ThemedText style={[styles.actionButtonSubtitle, { color: subtextColor }]} numberOfLines={1}>
                      {transfer.blockchainTxId || transfer.bridgeTransferId}
                    </ThemedText>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={tintColor} />
              </View>
            </TouchableOpacity>

            {/* Bridge Receipt Link */}
            {receiptUrl && (
              <TouchableOpacity 
                onPress={() => openExternalLink(receiptUrl, 'No se puede abrir el recibo de Bridge')}
                style={[styles.actionButton, styles.receiptButton, { backgroundColor: '#6366f1' + '10', borderColor: '#6366f1' }]}
                activeOpacity={0.7}
              >
                <View style={styles.actionButtonContent}>
                  <View style={styles.actionButtonLeft}>
                    <Ionicons name="receipt-outline" size={24} color="#6366f1" />
                    <View style={styles.actionButtonText}>
                      <ThemedText style={[styles.actionButtonTitle, { color: '#6366f1' }]}>
                        Ver Recibo
                      </ThemedText>
                      <ThemedText style={[styles.actionButtonSubtitle, { color: subtextColor }]}>
                        Detalles completos
                      </ThemedText>
                    </View>
                  </View>
                  <Ionicons name="open-outline" size={20} color="#6366f1" />
                </View>
              </TouchableOpacity>
            )}

            {/* Blockchain Explorer Link */}
            {(() => {
              const blockchainLink = links.find(link => link.type === 'Blockchain Explorer');
              return blockchainLink && (
                <TouchableOpacity 
                  onPress={() => openExternalLink(blockchainLink.url, `No se puede abrir ${blockchainLink.label}`)}
                  style={[styles.actionButton, styles.explorerButton, { backgroundColor: successColor + '10', borderColor: successColor }]}
                  activeOpacity={0.7}
                >
                  <View style={styles.actionButtonContent}>
                    <View style={styles.actionButtonLeft}>
                      <Ionicons name="globe-outline" size={24} color={successColor} />
                      <View style={styles.actionButtonText}>
                        <ThemedText style={[styles.actionButtonTitle, { color: successColor }]}>
                          Ver en Blockchain
                        </ThemedText>
                        <ThemedText style={[styles.actionButtonSubtitle, { color: subtextColor }]}>
                          {blockchainLink.label}
                        </ThemedText>
                      </View>
                    </View>
                    <Ionicons name="open-outline" size={20} color={successColor} />
                  </View>
                </TouchableOpacity>
              );
            })()}

            {/* Additional Blockchain Links */}
            {links.filter(link => link.type === 'Blockchain Explorer' && !link.label.includes('Ver en')).map((link, index) => (
              <TouchableOpacity 
                key={`blockchain-${index}`}
                onPress={() => openExternalLink(link.url, `No se puede abrir ${link.label}`)}
                style={[styles.actionButton, styles.additionalExplorerButton, { backgroundColor: '#10b981' + '10', borderColor: '#10b981' }]}
                activeOpacity={0.7}
              >
                <View style={styles.actionButtonContent}>
                  <View style={styles.actionButtonLeft}>
                    <Ionicons name={link.iconName as any} size={24} color="#10b981" />
                    <View style={styles.actionButtonText}>
                      <ThemedText style={[styles.actionButtonTitle, { color: '#10b981' }]}>
                        {link.label}
                      </ThemedText>
                      <ThemedText style={[styles.actionButtonSubtitle, { color: subtextColor }]}>
                        Ver detalles en blockchain
                      </ThemedText>
                    </View>
                  </View>
                  <Ionicons name="open-outline" size={20} color="#10b981" />
                </View>
              </TouchableOpacity>
            ))}

            {transfer.blockchainTxId && transfer.confirmationCount !== undefined && (
              <View style={styles.confirmationInfo}>
                <ThemedText style={[styles.confirmationText, { color: subtextColor }]}>
                  {transfer.confirmationCount} de {transfer.requiredConfirmations} confirmaciones
                </ThemedText>
                {transfer.confirmationCount < transfer.requiredConfirmations && (
                  <View style={styles.confirmationProgress}>
                    <View 
                      style={[
                        styles.confirmationBar,
                        { 
                          backgroundColor: borderColor,
                          width: '100%',
                        }
                      ]}
                    />
                    <View 
                      style={[
                        styles.confirmationBarFill,
                        { 
                          backgroundColor: successColor,
                          width: `${(transfer.confirmationCount / transfer.requiredConfirmations) * 100}%`,
                        }
                      ]}
                    />
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Status Info */}
          {transfer.status !== 'completed' && (
            <View style={[styles.statusCard, { backgroundColor: warningColor + '10', borderColor: warningColor }]}>
              <Ionicons name="information-circle" size={20} color={warningColor} />
              <View style={styles.statusContent}>
                <ThemedText style={[styles.statusTitle, { color: warningColor }]}>
                  {transfer.status === 'processing' ? 'Procesando' : 'Pendiente'}
                </ThemedText>
                <ThemedText style={[styles.statusText, { color: subtextColor }]}>
                  {transfer.status === 'processing' 
                    ? 'Tu transferencia está siendo procesada. Esto puede tomar unos minutos.'
                    : 'Tu transferencia está pendiente de confirmación en la blockchain.'
                  }
                </ThemedText>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <View style={styles.buttonRow}>
            {/* <ThemedButton
              title="Ver historial"
              type="outline"
              onPress={navigateToTransferHistory}
              style={[styles.button, styles.historyButton]}
            /> */}
            <ThemedButton
              title="Volver al inicio"
              onPress={navigateToHome}
              style={[styles.button, styles.homeButton]}
            />
          </View>
        </View>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingBottom: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  errorSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  errorButton: {
    minWidth: 160,
  },
  successHeader: {
    alignItems: 'center',
    paddingBottom: 32,
  },
  statusIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  amountCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  amountValue: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 4,
  },
  amountLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  detailsCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  detailsList: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 14,
    flex: 1,
    marginRight: 12,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
    flex: 1,
  },
  detailValueContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  clickableText: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flex: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  copyableText: {
    fontFamily: 'monospace',
    textDecorationLine: 'underline',
    flex: 1,
  },
  linkableText: {
    textDecorationLine: 'underline',
    flex: 1,
  },
  copyIcon: {
    marginLeft: 8,
  },
  linkIcon: {
    marginLeft: 8,
  },
  addressValue: {
    textDecorationLine: 'underline',
  },
  actionLinksCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  actionButton: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  actionButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionButtonText: {
    flex: 1,
    marginLeft: 12,
  },
  actionButtonTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  actionButtonSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  copyTransactionButton: {
    // Specific styles for copy transaction button
  },
  receiptButton: {
    // Specific styles for receipt button
  },
  explorerButton: {
    // Specific styles for explorer button
  },
  additionalExplorerButton: {
    // Specific styles for additional explorer buttons
  },
  transactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  copyText: {
    fontSize: 14,
    fontWeight: '500',
  },
  transactionId: {
    fontSize: 12,
    fontFamily: 'monospace',
    textDecorationLine: 'underline',
    marginBottom: 12,
  },
  externalLinks: {
    gap: 8,
    marginTop: 8,
  },
  linksSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  linkButtonText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
    marginLeft: 8,
    marginRight: 4,
  },
  typeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  typeIndicatorText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  confirmationInfo: {
    marginTop: 8,
  },
  confirmationText: {
    fontSize: 12,
    marginBottom: 8,
  },
  confirmationProgress: {
    position: 'relative',
    height: 4,
    borderRadius: 2,
  },
  confirmationBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: '100%',
    borderRadius: 2,
  },
  confirmationBarFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: '100%',
    borderRadius: 2,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  statusContent: {
    flex: 1,
    marginLeft: 12,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  statusText: {
    fontSize: 13,
    lineHeight: 18,
  },
  buttonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  button: {
    flex: 1,
  },
  historyButton: {
    flex: 0.45,
  },
  homeButton: {
    flex: 0.55,
  },
});