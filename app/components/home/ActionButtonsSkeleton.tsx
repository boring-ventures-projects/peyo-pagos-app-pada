import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

export const ActionButtonsSkeleton: React.FC = () => {
  const skeletonColor = useThemeColor({}, 'border');

  const Placeholder = ({ style }: { style?: any }) => (
    <View style={[styles.placeholder, { backgroundColor: skeletonColor }, style]} />
  );

  return (
    <View style={styles.container}>
      <Shimmer>
        <View style={styles.actionRow}>
          <Placeholder style={styles.actionButton} />
          <Placeholder style={styles.actionButton} />
        </View>
        <View style={styles.actionRow}>
          <Placeholder style={styles.actionButton} />
        </View>
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    height: 60,
    borderRadius: 16,
  },
  placeholder: {
    borderRadius: 4,
  },
});