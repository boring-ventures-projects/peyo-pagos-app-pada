import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { SettingsActions, SettingsState } from "../types/SettingsTypes";
import { queuedAsyncStorage } from "../utils/asyncStorageQueue";

type SettingsStore = SettingsState & SettingsActions;

const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      biometricEnabled: false,
      pinEnabled: false,
      notificationsEnabled: true,
      language: "es",
      securityPin: null,

      // App re-entry authentication defaults
      requireAuthOnReturn: true,
      sessionTimeoutMs: 15 * 60 * 1000, // 15 minutes
      autoLockEnabled: true,

      enableBiometric: (enabled: boolean) => set({ biometricEnabled: enabled }),
      enablePin: (enabled: boolean) => {
        if (!enabled) {
          SecureStore.deleteItemAsync("user_pin");
        }
        set({
          pinEnabled: enabled,
          securityPin: enabled ? get().securityPin : null,
        });
      },
      setPin: async (pin: string) => {
        await SecureStore.setItemAsync("user_pin", pin);
        set({ securityPin: pin, pinEnabled: true });
      },
      updateSettings: (settings: Partial<SettingsState>) => set(settings),
      setLanguage: (language: "es" | "en") => set({ language }),

      // App re-entry authentication actions
      setRequireAuthOnReturn: (enabled: boolean) =>
        set({ requireAuthOnReturn: enabled }),
      setSessionTimeout: (timeoutMs: number) =>
        set({ sessionTimeoutMs: timeoutMs }),
      setAutoLockEnabled: (enabled: boolean) =>
        set({ autoLockEnabled: enabled }),
    }),
    {
      name: "settings-storage",
      storage: createJSONStorage(() => queuedAsyncStorage),
      partialize: (state) => ({
        biometricEnabled: state.biometricEnabled,
        pinEnabled: state.pinEnabled,
        notificationsEnabled: state.notificationsEnabled,
        language: state.language,
        securityPin: state.securityPin,
        requireAuthOnReturn: state.requireAuthOnReturn,
        sessionTimeoutMs: state.sessionTimeoutMs,
        autoLockEnabled: state.autoLockEnabled,
      }),
    }
  )
);

// Mock loading the pin from secure store on startup - with web compatibility
const loadSecurePin = async () => {
  try {
    // Check if SecureStore is available (not available on web)
    if (SecureStore.getItemAsync) {
      const pin = await SecureStore.getItemAsync("user_pin");
      if (pin) {
        useSettingsStore.setState({ securityPin: pin, pinEnabled: true });
      }
    }
  } catch (error) {
    console.log('SecureStore not available (likely web environment):', error);
    // On web, you might want to use localStorage or another storage method
  }
};

loadSecurePin();

export default useSettingsStore;
