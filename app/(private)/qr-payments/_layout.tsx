/**
 * QR Payments Layout
 * Navigation layout for QR payment flow screens
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function QRPaymentsLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: true,
          headerTintColor: '#007AFF',
          headerTitleStyle: {
            fontWeight: '600',
          },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: 'QR Payments',
            headerLargeTitle: true,
          }}
        />
        <Stack.Screen
          name="initiate-payment"
          options={{
            title: 'New QR Payment',
          }}
        />
        <Stack.Screen
          name="exchange-rate"
          options={{
            title: 'Exchange Rate',
          }}
        />
        <Stack.Screen
          name="generate-qr"
          options={{
            title: 'Generate QR',
          }}
        />
        <Stack.Screen
          name="payment-status"
          options={{
            title: 'Payment Status',
          }}
        />
        <Stack.Screen
          name="payment-history"
          options={{
            title: 'Payment History',
          }}
        />
      </Stack>
    </>
  );
}