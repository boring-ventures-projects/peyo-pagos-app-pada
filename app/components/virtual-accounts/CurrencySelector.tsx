import { ThemedText } from '@/app/components/ThemedText';
import { CurrencyConfig, getEnabledCurrencies } from '@/app/config/currencyConfig';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useVirtualAccountStore } from '@/app/store/virtualAccountStore';
import { BridgeVirtualAccountSourceCurrency } from '@/app/types/BridgeTypes';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
    Modal,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

interface CurrencySelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelectCurrency: (currency: BridgeVirtualAccountSourceCurrency) => void;
  title?: string;
  subtitle?: string;
}

export function CurrencySelector({
  visible,
  onClose,
  onSelectCurrency,
  title = "Seleccionar moneda",
  subtitle = "Elige la moneda para tu cuenta virtual"
}: CurrencySelectorProps) {
  const { canCreateAccountForCurrency, getAccountCountForCurrency } = useVirtualAccountStore();
  
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');

  const enabledCurrencies = getEnabledCurrencies();

  const handleSelectCurrency = (currency: BridgeVirtualAccountSourceCurrency) => {
    const canCreate = canCreateAccountForCurrency(currency);
    if (canCreate) {
      onSelectCurrency(currency);
      onClose();
    }
  };

  const renderCurrencyCard = (config: CurrencyConfig) => {
    const canCreate = canCreateAccountForCurrency(config.code);
    const accountCount = getAccountCountForCurrency(config.code);
    const isDisabled = !canCreate;

    return (
      <TouchableOpacity
        key={config.code}
        style={[
          styles.currencyCard,
          { 
            backgroundColor: cardColor, 
            borderColor: isDisabled ? borderColor : tintColor,
            opacity: isDisabled ? 0.6 : 1 
          }
        ]}
        onPress={() => handleSelectCurrency(config.code)}
        disabled={isDisabled}
        activeOpacity={0.7}
      >
        <View style={styles.currencyHeader}>
          <View style={styles.currencyInfo}>
            <Text style={styles.currencyFlag}>{config.flag}</Text>
            <View style={styles.currencyDetails}>
               <ThemedText style={[styles.currencyName, { color: textColor }]}> 
                 {config.code.toUpperCase()} • {config.region.toUpperCase()}
               </ThemedText>
               <ThemedText style={[styles.currencyCode, { color: subtextColor }]}> 
                 {config.name}
               </ThemedText>
            </View>
          </View>
          
          <View style={styles.currencyStatus}>
            {accountCount > 0 ? (
              <View style={[styles.statusBadge, { backgroundColor: successColor + '20' }]}>
                <ThemedText style={[styles.statusText, { color: successColor }]}>
                  {accountCount}/{config.limits.maxAccounts}
                </ThemedText>
              </View>
            ) : (
              <Ionicons 
                name="add-circle-outline" 
                size={24} 
                color={isDisabled ? subtextColor : tintColor} 
              />
            )}
          </View>
        </View>

         <ThemedText style={[styles.currencyDescription, { color: subtextColor }]}> 
           País: {config.region.toUpperCase()} • Moneda: {config.code.toUpperCase()}
         </ThemedText>

        <View style={styles.bankingInfo}>
          <View style={styles.bankingDetail}>
            <ThemedText style={[styles.bankingLabel, { color: subtextColor }]}>
              Tipo de cuenta:
            </ThemedText>
            <ThemedText style={[styles.bankingValue, { color: textColor }]}>
              {config.bankingTerms.accountLabel}
            </ThemedText>
          </View>
          
          <View style={styles.bankingDetail}>
            <ThemedText style={[styles.bankingLabel, { color: subtextColor }]}>
              Método de pago:
            </ThemedText>
            <ThemedText style={[styles.bankingValue, { color: textColor }]}>
              {config.paymentRail.toUpperCase()}
            </ThemedText>
          </View>
        </View>

        {isDisabled && (
          <View style={[styles.disabledOverlay, { backgroundColor: errorColor + '10' }]}>
            <ThemedText style={[styles.disabledText, { color: errorColor }]}>
              Máximo de cuentas alcanzado
            </ThemedText>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <View style={styles.headerContent}>
            <ThemedText style={[styles.title, { color: textColor }]}>
              {title}
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: subtextColor }]}>
              {subtitle}
            </ThemedText>
          </View>
          
          <TouchableOpacity
            style={[styles.closeButton, { borderColor }]}
            onPress={onClose}
          >
            <Ionicons name="close" size={24} color={textColor} />
          </TouchableOpacity>
        </View>

        <ScrollView 
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.currencyList}>
            {enabledCurrencies.map(renderCurrencyCard)}
          </View>

          <View style={styles.infoSection}>
            <ThemedText style={[styles.infoTitle, { color: textColor }]}>
              ¿Cómo funcionan las cuentas virtuales?
            </ThemedText>
            <ThemedText style={[styles.infoText, { color: subtextColor }]}>
              • Recibe transferencias bancarias en la moneda seleccionada{'\n'}
              • Los fondos se convierten automáticamente a criptomonedas{'\n'}
              • Aparecen en tu billetera en segundos{'\n'}
              • Sin comisiones ocultas, solo una tarifa del 0.1%
            </ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 16,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  currencyList: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 16,
  },
  currencyCard: {
    borderRadius: 16,
    borderWidth: 2,
    padding: 20,
    position: 'relative',
  },
  currencyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  currencyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  currencyFlag: {
    fontSize: 32,
    marginRight: 16,
  },
  currencyDetails: {
    flex: 1,
  },
  currencyName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  currencyCode: {
    fontSize: 14,
    fontWeight: '500',
  },
  currencyStatus: {
    alignItems: 'center',
  },
  statusBadge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  currencyDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  bankingInfo: {
    gap: 8,
  },
  bankingDetail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bankingLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  bankingValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  disabledOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledText: {
    fontSize: 14,
    fontWeight: '600',
  },
  infoSection: {
    margin: 20,
    padding: 20,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
});