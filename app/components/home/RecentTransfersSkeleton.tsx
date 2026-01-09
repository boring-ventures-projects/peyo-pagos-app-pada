import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

interface RecentTransfersSkeletonProps {
  itemCount?: number;
}

export const RecentTransfersSkeleton: React.FC<RecentTransfersSkeletonProps> = ({ 
  itemCount = 3 
}) => {
  const skeletonColor = useThemeColor({}, 'border');
  const lightSkeletonColor = `${skeletonColor}60`; // Lighter version for variety
  const borderColor = useThemeColor({}, 'border');

  const Placeholder = ({ style, variant = 'default' }: { style?: any; variant?: 'default' | 'light' | 'rounded' }) => {
    const backgroundColor = variant === 'light' ? lightSkeletonColor : skeletonColor;
    const borderRadius = variant === 'rounded' ? 12 : 6;
    
    return (
      <View style={[
        styles.placeholder, 
        { backgroundColor, borderRadius }, 
        style
      ]} />
    );
  };

  return (
    <View style={styles.container}>
      <Shimmer>
        <View style={styles.sectionHeaderRow}>
          <Placeholder style={styles.sectionTitle} />
          <Placeholder style={styles.seeAllText} />
        </View>
        <View style={styles.transfersList}>
          {Array.from({ length: itemCount }).map((_, index) => (
            <View key={index} style={[styles.transferItem, { 
              borderBottomColor: borderColor + '30',
              opacity: 1 - (index * 0.15), // Fade effect for depth
            }]}>
              <View style={styles.transferLeftSection}>
                <Placeholder style={styles.transferFlag} variant="rounded" />
                <View style={styles.transferDetails}>
                  <Placeholder style={[styles.transferName, {
                    width: 120 - (index * 10), // Varied widths for realistic effect
                  }]} />
                  <View style={styles.transferMeta}>
                    <Placeholder style={styles.transferTime} variant="light" />
                    <Placeholder style={[styles.currencyPair, {
                      width: 80 + (index * 5), // Slight variation
                    }]} variant="light" />
                  </View>
                </View>
              </View>
              <View style={styles.transferRightSection}>
                <Placeholder style={[styles.transferAmount, {
                  width: 80 + (index * 8), // Varied amount widths
                }]} />
                <Placeholder style={styles.transferDate} variant="light" />
              </View>
            </View>
          ))}
        </View>
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    marginBottom: 0,
    paddingHorizontal: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    width: 160,
    height: 18,
    borderRadius: 6,
  },
  seeAllText: {
    width: 70,
    height: 14,
    borderRadius: 6,
  },
  transfersList: {
    marginTop: 0,
  },
  transferItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#E1E8EA',
  },
  transferLeftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  transferFlag: {
    width: 24,
    height: 24,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  transferDetails: {
    marginLeft: 10,
  },
  transferName: {
    width: 120,
    height: 16,
    borderRadius: 4,
    marginBottom: 4,
  },
  transferMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  transferTime: {
    width: 60,
    height: 12,
    borderRadius: 4,
  },
  currencyPair: {
    width: 80,
    height: 12,
    borderRadius: 4,
  },
  transferRightSection: {
    alignItems: 'flex-end',
  },
  transferAmount: {
    width: 80,
    height: 16,
    borderRadius: 4,
    marginBottom: 4,
  },
  transferDate: {
    width: 100,
    height: 11,
    borderRadius: 4,
  },
  placeholder: {
    borderRadius: 4,
  },
});