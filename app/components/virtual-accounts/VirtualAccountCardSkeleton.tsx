import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

export const VirtualAccountCardSkeleton: React.FC = () => {
  const cardBg = useThemeColor({}, 'card');
  const skeletonColor = useThemeColor({}, 'border');

  const Placeholder = ({ style }: { style?: any }) => (
    <View style={[styles.placeholder, { backgroundColor: skeletonColor }, style]} />
  );

  return (
    <View style={[styles.container, { backgroundColor: cardBg }]}>
      <Shimmer>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.accountInfo}>
            <Placeholder style={{ width: '60%', height: 18, marginBottom: 4 }} />
            <Placeholder style={{ width: '40%', height: 14 }} />
          </View>
          <Placeholder style={{ width: 60, height: 24, borderRadius: 12 }} />
        </View>

        {/* Account Details */}
        <View style={styles.details}>
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 60, height: 14 }} />
            <Placeholder style={{ width: 80, height: 14 }} />
          </View>
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 60, height: 14 }} />
            <Placeholder style={{ width: 80, height: 14 }} />
          </View>
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 50, height: 14 }} />
            <Placeholder style={{ width: 100, height: 14 }} />
          </View>
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 40, height: 14 }} />
            <Placeholder style={{ width: 60, height: 14 }} />
          </View>
        </View>

        {/* Balance Section */}
        <View style={styles.balanceSection}>
          <Placeholder style={{ width: '70%', height: 14, marginBottom: 8 }} />
          <Placeholder style={{ width: '50%', height: 24, marginBottom: 4 }} />
          <Placeholder style={{ width: '40%', height: 12 }} />
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <Placeholder style={{ flex: 1, height: 36, borderRadius: 8 }} />
          <Placeholder style={{ flex: 1, height: 36, borderRadius: 8, marginLeft: 8 }} />
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Placeholder style={{ width: '60%', height: 12, marginBottom: 4 }} />
          <Placeholder style={{ width: '70%', height: 12 }} />
        </View>
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  accountInfo: {
    flex: 1,
  },
  details: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  balanceSection: {
    marginBottom: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  actions: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  footer: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  placeholder: {
    borderRadius: 4,
  },
}); 