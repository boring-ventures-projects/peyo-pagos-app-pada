export interface SettingsState {
  biometricEnabled: boolean;
  pinEnabled: boolean;
  notificationsEnabled: boolean;
  language: 'es' | 'en';
  securityPin: string | null;
  
  // App re-entry authentication preferences
  requireAuthOnReturn: boolean;
  sessionTimeoutMs: number;
  autoLockEnabled: boolean;
}

export interface SettingsActions {
  enableBiometric: (enabled: boolean) => void;
  enablePin: (enabled: boolean) => void;
  setPin: (pin: string) => Promise<void>;
  updateSettings: (settings: Partial<SettingsState>) => void;
  setLanguage: (language: 'es' | 'en') => void;
  
  // App re-entry authentication actions
  setRequireAuthOnReturn: (enabled: boolean) => void;
  setSessionTimeout: (timeoutMs: number) => void;
  setAutoLockEnabled: (enabled: boolean) => void;
} 