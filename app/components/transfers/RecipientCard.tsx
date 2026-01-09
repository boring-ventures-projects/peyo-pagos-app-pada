import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '../ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { TransferRecipient } from '@/app/types/TransferTypes';

interface RecipientCardProps {
  recipient: TransferRecipient;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
  compact?: boolean;
  selected?: boolean;
}

export const RecipientCard: React.FC<RecipientCardProps> = ({
  recipient,
  onPress,
  onEdit,
  onDelete,
  showActions = false,
  compact = false,
  selected = false,
}) => {
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  const errorColor = useThemeColor({}, 'error');
  const backgroundColor = useThemeColor({}, 'background');

  // Get recipient type configuration
  const getTypeConfig = () => {
    switch (recipient.type) {
      case 'internal_user':
        return {
          icon: 'person',
          iconColor: tintColor,
          typeText: 'Usuario Peyo Pagos',
          subtitle: 'Transferencia instantánea',
        };
      case 'external_address':
        return {
          icon: 'wallet',
          iconColor: '#FF9500',
          typeText: 'Wallet Externa',
          subtitle: recipient.paymentRail ? `Red ${recipient.paymentRail}` : 'Blockchain',
        };
      case 'saved_address':
        return {
          icon: 'bookmark',
          iconColor: '#34C759',
          typeText: 'Dirección Guardada',
          subtitle: recipient.paymentRail ? `Red ${recipient.paymentRail}` : 'Blockchain',
        };
      default:
        return {
          icon: 'help-circle',
          iconColor: subtextColor,
          typeText: 'Desconocido',
          subtitle: '',
        };
    }
  };

  const typeConfig = getTypeConfig();

  // Format address for display
  const formatAddress = (address: string) => {
    if (address.length <= 20) return address;
    return `${address.slice(0, 8)}...${address.slice(-6)}`;
  };

  // Format last used date
  const formatLastUsed = (dateString?: string) => {
    if (!dateString) return null;
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 60) {
      return `Hace ${diffMins} min`;
    } else if (diffHours < 24) {
      return `Hace ${diffHours}h`;
    } else if (diffDays < 7) {
      return `Hace ${diffDays}d`;
    } else {
      return date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
    }
  };

  // Compact view for inline display
  if (compact) {
    return (
      <TouchableOpacity
        style={[
          styles.compactContainer,
          { 
            backgroundColor: selected ? tintColor + '20' : cardColor,
            borderColor: selected ? tintColor : borderColor,
          }
        ]}
        onPress={onPress}
        disabled={!onPress}
        activeOpacity={0.7}
      >
        <View style={styles.compactContent}>
          <View style={[styles.compactIcon, { backgroundColor: typeConfig.iconColor + '20' }]}>
            <Ionicons name={typeConfig.icon as any} size={16} color={typeConfig.iconColor} />
          </View>
          <ThemedText style={styles.compactName} numberOfLines={1}>
            {recipient.name}
          </ThemedText>
          {recipient.isVerified && (
            <Ionicons name="checkmark-circle" size={14} color={successColor} />
          )}
        </View>
      </TouchableOpacity>
    );
  }

  // Full card view
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      style={[
        styles.container,
        {
          backgroundColor: selected ? tintColor + '10' : cardColor,
          borderColor: selected ? tintColor : borderColor,
        }
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.mainContent}>
        {/* Icon */}
        <View style={[styles.iconContainer, { backgroundColor: typeConfig.iconColor + '20' }]}>
          <Ionicons name={typeConfig.icon as any} size={24} color={typeConfig.iconColor} />
        </View>

        {/* Recipient Info */}
        <View style={styles.recipientInfo}>
          <View style={styles.nameRow}>
            <ThemedText style={styles.recipientName} numberOfLines={1}>
              {recipient.name}
            </ThemedText>
            {recipient.isVerified && (
              <Ionicons name="checkmark-circle" size={16} color={successColor} />
            )}
          </View>

          <ThemedText style={[styles.recipientType, { color: subtextColor }]} numberOfLines={1}>
            {typeConfig.typeText}
          </ThemedText>

          {recipient.address && (
            <ThemedText style={[styles.recipientAddress, { color: subtextColor }]} numberOfLines={1}>
              {formatAddress(recipient.address)}
            </ThemedText>
          )}

          {typeConfig.subtitle && (
            <ThemedText style={[styles.recipientSubtitle, { color: subtextColor }]} numberOfLines={1}>
              {typeConfig.subtitle}
            </ThemedText>
          )}
        </View>

        {/* Last Used / Actions */}
        <View style={styles.rightSection}>
          {!showActions && recipient.lastUsed && (
            <ThemedText style={[styles.lastUsed, { color: subtextColor }]}>
              {formatLastUsed(recipient.lastUsed)}
            </ThemedText>
          )}

          {showActions && (
            <View style={styles.actionsContainer}>
              {onEdit && (
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: backgroundColor }]}
                  onPress={onEdit}
                  hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                >
                  <Ionicons name="create-outline" size={16} color={tintColor} />
                </TouchableOpacity>
              )}
              {onDelete && (
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: backgroundColor }]}
                  onPress={onDelete}
                  hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                >
                  <Ionicons name="trash-outline" size={16} color={errorColor} />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>

      {/* Additional Details */}
      {recipient.memo && (
        <View style={styles.memoContainer}>
          <Ionicons name="document-text-outline" size={14} color={subtextColor} />
          <ThemedText style={[styles.memoText, { color: subtextColor }]} numberOfLines={2}>
            Memo: {recipient.memo}
          </ThemedText>
        </View>
      )}
    </Container>
  );
};

const styles = StyleSheet.create({
  compactContainer: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginVertical: 2,
  },
  compactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactName: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  container: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginVertical: 4,
  },
  mainContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  recipientInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  recipientName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  recipientType: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 1,
  },
  recipientAddress: {
    fontSize: 13,
    fontFamily: 'monospace',
    marginBottom: 1,
  },
  recipientSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  rightSection: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  lastUsed: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'right',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  memoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  memoText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
});

export default RecipientCard;