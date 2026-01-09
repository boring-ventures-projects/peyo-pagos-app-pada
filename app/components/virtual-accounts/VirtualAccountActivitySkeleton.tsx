import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

export const VirtualAccountActivitySkeleton: React.FC = () => {
  const cardBg = useThemeColor({}, 'card');
  const skeletonColor = useThemeColor({}, 'border');

  const Placeholder = ({ style }: { style?: any }) => (
    <View style={[styles.placeholder, { backgroundColor: skeletonColor }, style]} />
  );

  return (
    <View style={[styles.activityCard, { backgroundColor: cardBg }]}>
      <Shimmer>
        {/* Header */}
        <View style={styles.activityHeader}>
          <View style={styles.activityTypeContainer}>
            <Placeholder style={{ width: 80, height: 16, marginBottom: 4 }} />
            <Placeholder style={{ width: 60, height: 20, borderRadius: 10 }} />
          </View>
          <Placeholder style={{ width: 100, height: 18 }} />
        </View>

        {/* Details */}
        <View style={styles.activityDetails}>
          <Placeholder style={{ width: '90%', height: 14, marginBottom: 12 }} />
          
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 70, height: 14 }} />
            <Placeholder style={{ width: 120, height: 14 }} />
          </View>
          
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 50, height: 14 }} />
            <Placeholder style={{ width: 100, height: 14 }} />
          </View>
          
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 60, height: 14 }} />
            <Placeholder style={{ width: 110, height: 14 }} />
          </View>
          
          <View style={styles.detailRow}>
            <Placeholder style={{ width: 60, height: 14 }} />
            <Placeholder style={{ width: 80, height: 14 }} />
          </View>
        </View>

        {/* Balance Impact */}
        <View style={styles.balanceSection}>
          <View style={styles.balanceRow}>
            <Placeholder style={{ width: 80, height: 14 }} />
            <Placeholder style={{ width: 100, height: 14 }} />
          </View>
          <View style={styles.balanceRow}>
            <Placeholder style={{ width: 90, height: 14 }} />
            <Placeholder style={{ width: 100, height: 14 }} />
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Placeholder style={{ width: '60%', height: 12 }} />
        </View>
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  activityCard: {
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
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  activityTypeContainer: {
    flex: 1,
  },
  activityDetails: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  balanceSection: {
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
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