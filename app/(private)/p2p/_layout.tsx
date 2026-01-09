import { useThemeColor } from '@/app/hooks/useThemeColor';
import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';

export default function P2PLayout() {
  const colorScheme = useColorScheme();
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const borderColor = useThemeColor({}, 'border');

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: {
          backgroundColor,
        },
        headerTintColor: textColor,
        headerTitleStyle: {
          fontWeight: '600',
          fontSize: 18,
        },
        headerShadowVisible: false,
        animation: 'slide_from_right',
        gestureEnabled: true,
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'P2P',
          headerLargeTitle: false,
        }}
      />
      
      {/* Advertisement screens */}
      <Stack.Screen
        name="advertisement/[adId]"
        options={{
          title: 'Detalles del anuncio',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      <Stack.Screen
        name="advertisement/create"
        options={{
          title: 'Crear anuncio',
          presentation: 'modal',
          animation: 'slide_from_bottom',
          gestureEnabled: true,
          gestureDirection: 'vertical',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      
      {/* Order screens */}
      <Stack.Screen
        name="order/[orderId]"
        options={{
          title: 'Detalle de la orden',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      <Stack.Screen
        name="order/[orderId]/chat"
        options={{
          title: 'Chat de la orden',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      <Stack.Screen
        name="order/[orderId]/success"
        options={{
          title: 'Orden completada',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      <Stack.Screen
        name="order/[orderId]/report"
        options={{
          title: 'Reportar problema',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      <Stack.Screen
        name="order/history"
        options={{
          title: 'Historial de órdenes',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
      
      {/* My Advertisements screen */}
      <Stack.Screen
        name="my-ads"
        options={{
          title: 'Mis anuncios',
          headerShown: true,
          headerBackTitle: 'Atrás',
        }}
      />
    </Stack>
  );
}