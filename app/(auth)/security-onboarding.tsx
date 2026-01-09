import React from 'react';
import { Alert, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SecuritySetupFlow, SecuritySetupResult } from '@/app/components/SecuritySetupFlow';
import { ThemedView } from '@/app/components/ThemedView';
import { appAuthenticationService } from '@/app/services/appAuthenticationService';
import { useAuthStore } from '@/app/store/authStore';

export default function SecurityOnboardingScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const handleSecuritySetupComplete = async (result: SecuritySetupResult) => {
    console.log('🔐 Security onboarding completed:', result);

    try {
      // Initialize the app authentication service with the user's preferences
      await appAuthenticationService.initialize({
        sessionTimeoutMs: result.sessionTimeout,
        requireAuthOnReturn: result.requireAuthOnReturn,
      });

      // Show success message
      const features = [];
      if (result.biometricEnabled) {
        const biometricName = result.biometricType === 'facial' ? 'Face ID' : 
                             result.biometricType === 'fingerprint' ? 'Touch ID' : 
                             'Biometría';
        features.push(biometricName);
      }
      if (result.pinEnabled) {
        features.push('PIN de seguridad');
      }

      if (features.length > 0) {
        Alert.alert(
          '¡Configuración Completa!',
          `Tu cuenta está ahora protegida con: ${features.join(' y ')}.`,
          [{ text: 'Perfecto', style: 'default' }]
        );
      }

      // Navigate to the main app
      console.log('✅ Navigating to main app after security setup');
      router.replace('/(private)/home');

    } catch (error) {
      console.error('❌ Error completing security onboarding:', error);
      
      Alert.alert(
        'Error de Configuración',
        'Hubo un problema al finalizar la configuración de seguridad. Puedes configurarla más tarde en Ajustes.',
        [
          { 
            text: 'Continuar', 
            onPress: () => router.replace('/(private)/home')
          }
        ]
      );
    }
  };

  const handleSkipSetup = () => {
    console.log('🔐 User skipped security onboarding');
    
    Alert.alert(
      'Omitir Configuración de Seguridad',
      'Podrás configurar la seguridad de tu cuenta en cualquier momento desde la sección de Ajustes.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Omitir', 
          style: 'default',
          onPress: () => {
            // Initialize with default settings
            appAuthenticationService.initialize({
              requireAuthOnReturn: false, // Don't require auth if user skipped
              sessionTimeoutMs: 15 * 60 * 1000, // 15 minutes default
            });
            
            router.replace('/(private)/home');
          }
        }
      ]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SecuritySetupFlow
        title="Protege tu Cuenta"
        subtitle="Tu verificación está completa. Ahora configuremos la seguridad de tu cuenta para proteger tu información financiera."
        mode="onboarding"
        showSkipOption={true}
        onComplete={handleSecuritySetupComplete}
        onSkip={handleSkipSetup}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});