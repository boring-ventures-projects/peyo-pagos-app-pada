import { OnboardingIllustration } from '@/app/components/OnboardingIllustration';
import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { Strings } from '@/app/constants/Strings';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView, StyleSheet, TouchableOpacity, View } from 'react-native';

export default function WelcomeScreen() {
  const router = useRouter();
  const borderColor = useThemeColor({}, 'border');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');

  const handleGetStarted = () => {
    router.push('/(public)/onboarding/carousel' as any);
  };

  const handleLogin = () => {
    router.push('/(public)/login' as any);
  };

  const handleRegister = () => {
    router.push('/(public)/register' as any);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Content */}
        <View style={styles.content}>
          {/* Logo/Illustration */}
          <View style={styles.logoContainer}>
            <OnboardingIllustration type="welcome" size={350} />
          </View>
          
          {/* Text Content */}
          <View style={styles.textContainer}>
            <ThemedText type="title" style={styles.title}>
              {Strings.welcome.title}
            </ThemedText>
            
            <ThemedText style={styles.subtitle}>
              {Strings.welcome.subtitle}
            </ThemedText>
          </View>
        </View>
        
        {/* Bottom Actions */}
        <View style={styles.actionsContainer}>
          <ThemedButton
            title="Empezar"
            size="large"
            onPress={handleGetStarted}
            style={styles.primaryButton}
          />

          {/* Auth Buttons with Outline Style */}
          <View style={styles.authButtonsContainer}>
            <TouchableOpacity
              style={[styles.outlineButton, { borderColor }]}
              onPress={handleRegister}
              activeOpacity={0.7}
            >
              <ThemedText style={[styles.outlineButtonText, { color: textColor }]}>
                Crear cuenta
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.outlineButton, { borderColor }]}
              onPress={handleLogin}
              activeOpacity={0.7}
            >
              <ThemedText style={[styles.outlineButtonText, { color: textColor }]}>
                Iniciar Sesión
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 32,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  logoContainer: {
    marginBottom: 40,
  },
  textContainer: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 38,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    opacity: 0.8,
    maxWidth: 300,
  },
  actionsContainer: {
    paddingBottom: 32,
    paddingHorizontal: 16,
    gap: 16,
  },
  primaryButton: {
    width: '100%',
  },
  authButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  outlineButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineButtonText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
}); 