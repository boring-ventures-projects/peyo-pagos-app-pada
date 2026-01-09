import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '../../hooks/useThemeColor';
import Shimmer from '../shared/Shimmer';

export const VirtualAccountsSkeleton: React.FC = () => {
  const skeletonColor = useThemeColor({}, 'border');
  const lightSkeletonColor = `${skeletonColor}40`; // Add transparency for layered effect

  const Placeholder = ({ style, gradient = false }: { style?: any; gradient?: boolean }) => (
    <View 
      style={[
        styles.placeholder, 
        { backgroundColor: gradient ? lightSkeletonColor : skeletonColor }, 
        style,
        gradient && styles.gradientPlaceholder
      ]} 
    />
  );

  return (
    <View style={styles.container}>
      <Shimmer duration={1800}>
        <View style={styles.sectionHeaderRow}>
          <Placeholder style={styles.sectionTitle} />
          <Placeholder style={styles.seeAllText} />
        </View>
        <View style={styles.accountsGrid}>
          {/* Enhanced account card skeletons with gradient effect */}
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.accountCardContainer}>
              <Placeholder style={[styles.accountCard, { opacity: 1 - (index * 0.1) }]} gradient />
              {/* Flag placeholder */}
              <View style={styles.cardContentOverlay}>
                <Placeholder style={styles.flagPlaceholder} />
                <Placeholder style={styles.currencyTextPlaceholder} />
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
    marginBottom: 16,
  },
  sectionTitle: {
    width: 140,
    height: 20,
    borderRadius: 8,
  },
  seeAllText: {
    width: 80,
    height: 16,
    borderRadius: 8,
  },
  accountsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  accountCardContainer: {
    position: 'relative',
  },
  accountCard: {
    width: 100,
    height: 80,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  gradientPlaceholder: {
    // Add a subtle gradient effect for premium feel
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  cardContentOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  flagPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginBottom: 8,
  },
  currencyTextPlaceholder: {
    width: 50,
    height: 12,
    borderRadius: 6,
  },
  placeholder: {
    borderRadius: 6,
  },
});