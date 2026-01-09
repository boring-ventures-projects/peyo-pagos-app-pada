import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function OrderReportScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [reason, setReason] = useState('');
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');

  const submit = () => {
    Alert.alert('Reporte enviado', 'Nuestro equipo revisará tu caso.');
    router.back();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}> 
      <View style={styles.content}> 
        <ThemedText style={[styles.title, { color: textColor }]}>Reportar problema</ThemedText>
        <ThemedText style={{ color: subtextColor, marginBottom: 8 }}>Orden: {orderId}</ThemedText>
        <TextInput
          style={[styles.input, { borderColor, color: textColor }]}
          placeholder="Describe el problema..."
          placeholderTextColor={subtextColor}
          value={reason}
          onChangeText={setReason}
          multiline
        />
        <TouchableOpacity style={[styles.button, { backgroundColor: tintColor }]} onPress={submit} disabled={!reason.trim()}>
          <ThemedText style={styles.buttonText}>Enviar reporte</ThemedText>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 120, textAlignVertical: 'top', marginBottom: 12 },
  button: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});







