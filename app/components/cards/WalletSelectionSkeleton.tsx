import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

export const WalletSelectionSkeleton: React.FC = () => {
  const skeletonColor = useThemeColor({}, 'border');

  const Placeholder = ({ style }: { style?: any }) => (
    <View style={[styles.placeholder, { backgroundColor: skeletonColor }, style]} />
  );

  return (
    <View style={styles.container}>
      <Shimmer>
        {/* First wallet skeleton */}
        <View style={styles.skeletonWallet}>
          <Placeholder style={styles.skeletonWalletIcon} />
          <View style={styles.skeletonWalletInfo}>
            <Placeholder style={styles.skeletonWalletName} />
            <Placeholder style={styles.skeletonWalletBalance} />
            <Placeholder style={styles.skeletonWalletChain} />
          </View>
          <Placeholder style={styles.skeletonChevron} />
        </View>

        {/* Second wallet skeleton */}
        <View style={styles.skeletonWallet}>
          <Placeholder style={styles.skeletonWalletIcon} />
          <View style={styles.skeletonWalletInfo}>
            <Placeholder style={styles.skeletonWalletName} />
            <Placeholder style={styles.skeletonWalletBalance} />
            <Placeholder style={styles.skeletonWalletChain} />
          </View>
          <Placeholder style={styles.skeletonChevron} />
        </View>

        {/* Continue button skeleton */}
        <Placeholder style={styles.skeletonButton} />
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 20,
    paddingVertical: 20,
  },
  skeletonWallet: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
  },
  skeletonWalletIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: 12,
  },
  skeletonWalletInfo: {
    flex: 1,
    gap: 6,
  },
  skeletonWalletName: {
    height: 16,
    borderRadius: 4,
    width: '70%',
  },
  skeletonWalletBalance: {
    height: 14,
    borderRadius: 4,
    width: '60%',
  },
  skeletonWalletChain: {
    height: 12,
    borderRadius: 4,
    width: '40%',
  },
  skeletonChevron: {
    width: 20,
    height: 20,
    borderRadius: 4,
  },
  skeletonButton: {
    height: 48,
    borderRadius: 12,
    marginTop: 20,
  },
  placeholder: {
    borderRadius: 4,
  },
});