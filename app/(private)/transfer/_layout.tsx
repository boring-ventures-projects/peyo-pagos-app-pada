import { useThemeColor } from '@/app/hooks/useThemeColor';
import { Stack } from 'expo-router';
import React from 'react';

export default function TransferLayout() {
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor,
        },
        headerShown: true,
        headerTintColor: textColor,
      }}
    >
      <Stack.Screen
        name="recipient-selection"
        options={{
          title: 'Seleccionar destinatario',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="recipients"
        options={{
          title: 'Destinatarios',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="transfer-amount"
        options={{
          title: 'Cantidad a transferir',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="transfer-confirmation"
        options={{
          title: 'Confirmar transferencia',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="history"
        options={{
          title: 'Historial de transferencias',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="transfer-success"
        options={{
          title: 'Transferencia exitosa',
          headerShown: true,
          headerLeft: () => null, // Prevent going back
          gestureEnabled: false, // Disable swipe back
        }}
      />
    </Stack>
  );
}