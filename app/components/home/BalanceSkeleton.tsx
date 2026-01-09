import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

export const BalanceSkeleton: React.FC = () => {
  const skeletonColor = useThemeColor({}, 'border');

  const Placeholder = ({ style }: { style?: any }) => (
    <View style={[styles.placeholder, { backgroundColor: skeletonColor }, style]} />
  );

  return (
    <View style={styles.container}>
      <Shimmer>
        <View style={styles.balanceContent}>
          <Placeholder style={styles.balanceTextPlaceholder} />
        </View>
        <Placeholder style={styles.lastUpdatedPlaceholder} />
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 5,
  },
  balanceContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balanceTextPlaceholder: {
    width: 180,
    height: 36,
    borderRadius: 8,
  },
  lastUpdatedPlaceholder: {
    width: 140,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
  },
  placeholder: {
    borderRadius: 4,
  },
});