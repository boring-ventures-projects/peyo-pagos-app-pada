import { Stack } from "expo-router";

export default function WithdrawLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="withdrawal-method" />
      <Stack.Screen name="add-bank-account" />
      <Stack.Screen name="withdrawal-amount" />
      <Stack.Screen name="withdrawal-confirmation" />
    </Stack>
  );
} 