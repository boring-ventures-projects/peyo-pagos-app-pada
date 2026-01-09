import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useP2PStore } from '@/app/store/p2pStore';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function OrderSuccessScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { selectedOrder } = useP2PStore();
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  const order = selectedOrder && selectedOrder.id === orderId ? selectedOrder : null;

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB', minimumFractionDigits: 3 }).format(price);

  // Animations
  const scale = useRef(new Animated.Value(0.9)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const checkScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(scale, { toValue: 1, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      Animated.spring(checkScale, { toValue: 1, friction: 6, useNativeDriver: true }).start();
    });
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}> 
      <Animated.View style={[styles.animatedWrap, { transform: [{ scale }], opacity }]}> 
        <ThemedView style={[styles.card, { backgroundColor: cardColor, borderColor }]}> 
          <View style={[styles.badge, { borderColor: tintColor, backgroundColor: tintColor + '20' }]}> 
            <Animated.Text style={[styles.badgeIcon, { transform: [{ scale: checkScale }] }]}>✅</Animated.Text>
          </View>
          <ThemedText style={[styles.title, { color: textColor }]}>¡Orden completada!</ThemedText>
          {order && (
            <View style={styles.details}> 
              <ThemedText style={[styles.label, { color: subtextColor }]}>ID de orden</ThemedText>
              <ThemedText style={[styles.value, { color: textColor }]}>{order.id}</ThemedText>
              <ThemedText style={[styles.label, { color: subtextColor }]}>Cantidad</ThemedText>
              <ThemedText style={[styles.value, { color: textColor }]}>{order.cryptoAmount.toFixed(6)} USDT</ThemedText>
              <ThemedText style={[styles.label, { color: subtextColor }]}>Total</ThemedText>
              <ThemedText style={[styles.value, { color: textColor }]}>{formatPrice(order.fiatAmount)}</ThemedText>
            </View>
          )}
          <TouchableOpacity style={[styles.button, { backgroundColor: tintColor }]} onPress={() => router.back()}>
            <ThemedText style={styles.buttonText}>Volver</ThemedText>
          </TouchableOpacity>
        </ThemedView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 16 },
  animatedWrap: { alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 12, borderWidth: 1, padding: 20, width: '100%', maxWidth: 480 },
  badge: { width: 72, height: 72, borderRadius: 36, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 2, marginBottom: 8 },
  badgeIcon: { fontSize: 40 },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: 12 },
  details: { marginTop: 8, gap: 6 },
  label: { fontSize: 12, fontWeight: '500' },
  value: { fontSize: 16, fontWeight: '600' },
  button: { marginTop: 16, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});


