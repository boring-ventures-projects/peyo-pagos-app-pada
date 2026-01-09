import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { getCurrencyConfig } from '../../config/currencyConfig';
import { canReactivateVirtualAccount } from '../../config/paymentRailsConfig';
import { useThemeColor } from '../../hooks/useThemeColor';
import { VirtualAccount } from '../../types/BridgeTypes';

interface VirtualAccountCardProps {
  account: VirtualAccount;
  onPress?: () => void;
  onViewDetails?: () => void;
  onViewActivities?: () => void;
  onDeactivate?: () => void;
  onReactivate?: () => void;
  showActions?: boolean;
}

export const VirtualAccountCard: React.FC<VirtualAccountCardProps> = ({
  account,
  onPress,
  onViewDetails,
  onViewActivities,
  onDeactivate,
  onReactivate,
  showActions = true,
}) => {
  const backgroundColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const warningColor = useThemeColor({}, 'warning');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return successColor;
      case 'inactive':
        return subtextColor;
      case 'suspended':
        return warningColor;
      case 'closed':
        return errorColor;
      default:
        return subtextColor;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active':
        return 'Activa';
      case 'inactive':
        return 'Inactiva';
      case 'suspended':
        return 'Suspendida';
      case 'closed':
        return 'Cerrada';
      default:
        return status;
    }
  };

  const getAccountTypeText = (type: string) => {
    switch (type) {
      case 'iban':
        return 'IBAN';
      case 'account_number':
        return 'Número de Cuenta';
      case 'routing_number':
        return 'Routing Number';
      default:
        return type;
    }
  };


  const getCountryDisplay = (): string => {
    const cfg = getCurrencyConfig((account.currency || 'usd') as any);
    const region = cfg.region;
    const map: Record<string, string> = { us: 'Estados Unidos', eu: 'Europa', mx: 'México' };
    return map[region] || 'Internacional';
  };

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor, borderColor }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Header simplificado */}
      <View style={styles.header}>
        <View style={styles.accountInfo}>
          <View style={styles.countryRow}>
            <Text style={styles.flag}>{getCurrencyConfig((account.currency || 'usd') as any).flag}</Text>
            <Text style={[styles.countryText, { color: textColor }]}>Cuenta en {getCountryDisplay()}</Text>
          </View>
          <Text style={[styles.paymentRail, { color: subtextColor }]}>Cuenta virtual {getAccountTypeText(account.accountType)}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(account.status) }]}>
          <Text style={[styles.statusText, { color: 'white' }]}>{getStatusText(account.status)}</Text>
        </View>
      </View>


      {/* Acción principal: Ver detalles */}
      {showActions && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.primaryButton, { borderColor }]}
            onPress={onViewDetails}
            activeOpacity={0.8}
          >
            <Text style={[styles.actionButtonText, { color: textColor }]}>Ver detalles</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: subtextColor }]}>Creada: {new Date(account.bridgeCreatedAt).toLocaleDateString('es-ES')}</Text>
        {account.lastActivityAt && (
          <Text style={[styles.footerText, { color: subtextColor }]}>Última actividad: {new Date(account.lastActivityAt).toLocaleDateString('es-ES')}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  accountInfo: { flex: 1 },
  paymentRail: { fontSize: 14 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '500' },
  countryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  flag: { fontSize: 20 },
  countryText: { fontSize: 16, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  primaryButton: { flex: 1, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  actionButtonText: { fontSize: 14, fontWeight: '500' },
  footer: { paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.1)' },
  footerText: { fontSize: 12, marginBottom: 2 },
}); 