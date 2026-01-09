import Shimmer from '@/app/components/shared/Shimmer';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import React from 'react';
import { StyleSheet, View } from 'react-native';

export const TransferQrSkeleton: React.FC = () => {
  const cardBg = useThemeColor({}, 'card');
  const skeleton = useThemeColor({}, 'border');

  const Placeholder = ({ style }: { style?: any }) => (
    <View style={[styles.placeholder, { backgroundColor: skeleton }, style]} />
  );

  return (
    <View style={styles.container}>
      <Shimmer>
        {/* Header */}
        <View style={styles.header}>
          <Placeholder style={{ width: 24, height: 24, borderRadius: 12 }} />
          <Placeholder style={{ width: 140, height: 20, borderRadius: 6 }} />
          <View style={{ width: 24 }} />
        </View>

        {/* Recipient Card */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>          
          <View style={styles.row}>
            <Placeholder style={{ width: 50, height: 50, borderRadius: 12, marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Placeholder style={{ width: '60%', height: 18, marginBottom: 6 }} />
              <Placeholder style={{ width: '40%', height: 14, marginBottom: 4 }} />
              <Placeholder style={{ width: '50%', height: 12 }} />
            </View>
          </View>
        </View>

        {/* Amount Section */}
        <View style={styles.section}>          
          <Placeholder style={{ width: 80, height: 14, marginBottom: 8 }} />
          <View style={[styles.amountInput, { backgroundColor: cardBg }]}>
            <Placeholder style={{ width: '70%', height: 28 }} />
          </View>
          <Placeholder style={{ width: '50%', height: 12 }} />
        </View>

        {/* Note Section */}
        <View style={styles.section}>          
          <Placeholder style={{ width: 120, height: 14, marginBottom: 8 }} />
          <View style={[styles.noteInput, { backgroundColor: cardBg }]}>
            <Placeholder style={{ width: '90%', height: 60 }} />
          </View>
        </View>

        {/* Button */}
        <View style={[styles.button, { backgroundColor: skeleton }]} />
      </Shimmer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  card: {
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  section: {
    marginBottom: 20,
  },
  amountInput: {
    borderRadius: 15,
    padding: 16,
    marginBottom: 8,
  },
  noteInput: {
    borderRadius: 15,
    padding: 16,
  },
  button: {
    height: 48,
    borderRadius: 15,
  },
  placeholder: {
    borderRadius: 6,
  },
});

export default TransferQrSkeleton;


