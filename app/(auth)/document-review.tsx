import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { BridgeToSWebView } from '@/app/components/bridge/BridgeToSWebView';
import { VerificationIllustration } from '@/app/components/verification/VerificationIllustration';
import { VerificationStep, VerificationTimeline } from '@/app/components/verification/VerificationTimeline';
import { convertDatabaseProfileToBridge, kycService } from '@/app/services/kycService';
import { navigationHelper } from '@/app/services/navigationHelper';
import { profileService } from '@/app/services/profileService';
import { useBridgeStore } from '@/app/store';
import { useAuthStore } from '@/app/store/authStore';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, ScrollView, StyleSheet, TouchableOpacity, useColorScheme, View } from 'react-native';

interface ProcessingState {
  phase: 'processing' | 'awaiting_terms' | 'finalizing' | 'completed' | 'checking';
  currentStep: VerificationStep;
  message: string;
  description: string;
  progress: number;
  showProgress: boolean;
}

export default function VerificationSuccessScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const cardBg = colorScheme === 'dark' ? '#1A2B42' : '#FFFFFF';

  const [processingState, setProcessingState] = useState<ProcessingState>({
    phase: 'processing',
    currentStep: 'documents_submitted',
    message: 'Iniciando Verificación',
    description: 'Preparando tu información para la verificación',
    progress: 10,
    showProgress: true
  });
  const [showToSWebView, setShowToSWebView] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [statusCheckInterval, setStatusCheckInterval] = useState<ReturnType<typeof setInterval> | null>(null);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [canCloseAndNotify, setCanCloseAndNotify] = useState(false);
  const [hasCompletedInitialSetup, setHasCompletedInitialSetup] = useState(false);

  // Animation values
  const progressAnim = useRef(new Animated.Value(10)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Timer effect - tracks elapsed time
  useEffect(() => {
    const timerInterval = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);

    return () => {
      clearInterval(timerInterval);
    };
  }, []);

  // Enable close option after 2 minutes AND after initial setup is complete
  useEffect(() => {
    if (!hasCompletedInitialSetup) return;

    const closeTimer = setTimeout(() => {
      setCanCloseAndNotify(true);
    }, 120000); // 2 minutes after setup completes

    return () => {
      clearTimeout(closeTimer);
    };
  }, [hasCompletedInitialSetup]);

  // Fade in animation on mount
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);

  // Animate progress bar when progress changes
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: processingState.progress,
      duration: 800,
      easing: Easing.bezier(0.4, 0.0, 0.2, 1),
      useNativeDriver: false,
    }).start();
  }, [processingState.progress]);

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (statusCheckInterval) {
        clearInterval(statusCheckInterval);
      }
    };
  }, [statusCheckInterval]);

  // Helper function to format elapsed time
  const formatElapsedTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // Helper function to get time-based reassurance message
  const getReassuranceMessage = (elapsed: number): string | null => {
    if (elapsed >= 900) { // 15 minutes
      return '🕐 El proceso está casi completo. Gracias por tu paciencia.';
    } else if (elapsed >= 600) { // 10 minutes
      return '⏱️ Estamos en la etapa final. Unos minutos más...';
    } else if (elapsed >= 300) { // 5 minutes
      return '✓ Todo va bien. Continuamos verificando tu información.';
    }
    return null;
  };

  // Automatic status checking function
  const checkAccountStatus = async () => {
    try {
      console.log('🔄 Checking account status...');
      
      const { bridgeStatusService } = await import('@/app/services/bridgeStatusService');
      const { useAuthStore } = await import('@/app/store/authStore');
      
      const { user } = useAuthStore.getState();
      if (!user) {
        console.error('❌ No user authenticated');
        return;
      }

      const result = await bridgeStatusService.checkAndUpdateBridgeStatus(user.id);
      
      if (result.success) {
        console.log('✅ Bridge status updated:', result);

        if (result.verificationStatus === 'active') {
          setProcessingState({
            phase: 'completed',
            currentStep: 'finalization',
            message: '¡Cuenta Verificada Exitosamente!',
            description: 'Tu identidad ha sido confirmada y tu cuenta está lista',
            progress: 100,
            showProgress: true
          });

          // Clear interval
          if (statusCheckInterval) {
            clearInterval(statusCheckInterval);
          }

          // CRITICAL: Update KYC status in authStore immediately
          console.log('✅ Updating KYC status to completed in authStore');
          const { useAuthStore } = await import('@/app/store/authStore');
          useAuthStore.getState().updateKycStatus('completed');

          // Navigate to wallet customization screen
          setTimeout(async () => {
            try {
              setProcessingState({
                phase: 'completed',
                currentStep: 'finalization',
                message: '¡Todo Listo!',
                description: 'Redirigiendo a personalización de billetera...',
                progress: 100,
                showProgress: false
              });

              const navigationDecision = await navigationHelper.determinePostVerificationNavigation(user.id);
              console.log('🧭 Post-verification navigation decision:', navigationDecision);
              router.replace(navigationDecision.route as any);

            } catch (error) {
              console.error('❌ Error in post-verification navigation, fallback to wallet customization:', error);
              router.replace('/(auth)/wallet-customization');
            }
          }, 2000);

        } else if (result.verificationStatus === 'rejected') {
          if (statusCheckInterval) {
            clearInterval(statusCheckInterval);
          }

          setProcessingState({
            phase: 'checking',
            currentStep: 'identity_verification',
            message: 'Verificación Rechazada',
            description: 'Necesitamos revisar tu información',
            progress: 40,
            showProgress: false
          });

          // Use navigation helper for rejection flow
          setTimeout(async () => {
            try {
              const navigationDecision = await navigationHelper.determinePostVerificationNavigation(user.id);
              console.log('🧭 Rejection navigation decision:', navigationDecision);
              router.replace(navigationDecision.route as any);
            } catch (error) {
              console.error('❌ Error determining navigation, fallback to rejection screen:', error);
              router.replace('/(auth)/kyc-rejected');
            }
          }, 1000);

        } else {
          // Still processing - update progress based on time elapsed
          const progressValue = Math.min(30 + Math.floor(timeElapsed / 30), 75);

          // Switch to services_setup when progress is high (indicating near completion)
          const currentStep = progressValue >= 70 ? 'services_setup' : 'identity_verification';
          const message = progressValue >= 70 ? 'Configurando Cuenta' : 'Verificando tu Identidad';
          const description = progressValue >= 70
            ? 'Casi listo, verificando y preparando tus servicios'
            : 'Nuestro sistema está revisando tus documentos de forma segura. Este proceso puede tomar entre 2 a 15 minutos.';

          setProcessingState({
            phase: 'checking',
            currentStep,
            message,
            description,
            progress: progressValue,
            showProgress: true
          });
        }
      } else {
        console.warn('⚠️ Bridge status check failed:', result.error);
        setProcessingState(prev => ({
          ...prev,
          message: 'Verificando Estado...',
          description: 'Consultando el estado de tu verificación',
        }));
      }
    } catch (error) {
      console.error('💥 Error checking status:', error);
    }
  };

  // Auto-start the process when component mounts
  useEffect(() => {
    if (!hasStarted) {
      setHasStarted(true);
      console.log('🚀 Starting account setup process...');
      
      handleAccountSetup();
    }
  }, [hasStarted]);

  // Start automatic status polling
  const startStatusPolling = () => {
    // Initial check
    checkAccountStatus();
    
    // Set up interval for periodic checks (every 10 seconds)
    const interval = setInterval(checkAccountStatus, 10000);
    setStatusCheckInterval(interval);
  };

  // Main account setup handler
  const handleAccountSetup = async () => {
    try {
      setProcessingState({
        phase: 'processing',
        currentStep: 'documents_submitted',
        message: 'Iniciando Verificación',
        description: 'Preparando tu información para la verificación',
        progress: 15,
        showProgress: true
      });

      const { user } = useAuthStore.getState();
      if (!user?.id) {
        console.error('❌ No user authenticated');
        return;
      }

      // Check if profile exists
      const { exists: profileExists } = await profileService.checkProfileExists(user.id);

      if (!profileExists) {
        // Complete KYC and create profile
        console.log('🔄 Completing KYC process...');
        setProcessingState(prev => ({
          ...prev,
          message: 'Procesando Documentos',
          description: 'Guardando tu información de forma segura',
          progress: 20,
        }));

        const kycResult = await kycService.advanceToNextStep('selfie');

        if (!kycResult.success) {
          throw new Error(kycResult.error || 'Error completing verification');
        }

        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      // Check Bridge state
      const bridgeState = useBridgeStore.getState();

      if (!bridgeState.isInitialized || !bridgeState.bridgeCustomerId) {
        setProcessingState({
          phase: 'processing',
          currentStep: 'documents_submitted',
          message: 'Preparando Verificación',
          description: 'Enviando tu información de forma segura para verificación',
          progress: 25,
          showProgress: true
        });

        await new Promise(resolve => setTimeout(resolve, 2000));

        const bridgeResult = await kycService.initializeBridgeIntegration();

        if (!bridgeResult.success) {
          throw new Error(bridgeResult.error || 'Error en la verificación');
        }
      }

      // Check if ToS acceptance is needed
      const { isPendingTosAcceptance, tosUrl } = useBridgeStore.getState();

      if (isPendingTosAcceptance && tosUrl) {
        setProcessingState({
          phase: 'awaiting_terms',
          currentStep: 'documents_submitted',
          message: 'Términos de Servicio',
          description: 'Necesitamos que aceptes los términos para continuar',
          progress: 28,
          showProgress: false
        });
        setShowToSWebView(true);
        return;
      }

      // Start automatic status checking
      setProcessingState({
        phase: 'finalizing',
        currentStep: 'identity_verification',
        message: 'Verificando tu Identidad',
        description: 'Nuestro sistema está revisando tus documentos de forma segura. Este proceso puede tomar entre 2 a 15 minutos.',
        progress: 30,
        showProgress: true
      });

      // Mark initial setup as complete - now user can close app after 2 minutes
      setHasCompletedInitialSetup(true);

      startStatusPolling();

    } catch (error) {
      console.error('💥 Error in account setup:', error);
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      
      Alert.alert(
        'Error de Configuración',
        `${errorMessage}\n\n¿Deseas reintentar?`,
        [
          { text: 'Reintentar', onPress: () => handleAccountSetup() },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
    }
  };

  // Handler for closing and receiving notification
  const handleCloseAndNotify = () => {
    Alert.alert(
      'Proceso en Segundo Plano',
      'El proceso de verificación continuará. Te notificaremos cuando esté completo.',
      [
        {
          text: 'Quedarse',
          style: 'cancel'
        },
        {
          text: 'Cerrar',
          onPress: () => {
            if (statusCheckInterval) {
              clearInterval(statusCheckInterval);
            }
            router.back();
          }
        }
      ]
    );
  };

  // ToS WebView handlers
  const handleTosAccept = async (signedAgreementId: string) => {
    console.log('🔐 ToS accepted, finalizing setup...', signedAgreementId);
    setShowToSWebView(false);

    setProcessingState({
      phase: 'finalizing',
      currentStep: 'documents_submitted',
      message: 'Completando Envío',
      description: 'Finalizando el envío de tu información',
      progress: 28,
      showProgress: true
    });

    try {
      const { createBridgeCustomer } = useBridgeStore.getState();
      const { user } = useAuthStore.getState();
      
      if (!user?.id) {
        throw new Error('No user found');
      }

      const profileData = await profileService.getProfileForBridge(user.id);
      if (!profileData) {
        throw new Error('No profile data available');
      }

      const bridgeProfile = convertDatabaseProfileToBridge(profileData);
      if (!bridgeProfile) {
        throw new Error('Failed to convert profile data');
      }

      const customerResult = await createBridgeCustomer(bridgeProfile, signedAgreementId);

      if (customerResult.success) {
        console.log('✅ Bridge customer created successfully');

        // Mark initial setup as complete - now user can close app after 2 minutes
        setHasCompletedInitialSetup(true);

        startStatusPolling();
      } else {
        throw new Error(customerResult.error || 'Failed to create customer');
      }
    } catch (error) {
      console.error('❌ Error after ToS acceptance:', error);
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      
      Alert.alert(
        'Error de Configuración',
        `${errorMessage}\n\n¿Deseas reintentar?`,
        [
          { text: 'Reintentar', onPress: () => handleAccountSetup() },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
    }
  };

  const handleTosCancel = () => {
    console.log('❌ ToS cancelled by user');
    setShowToSWebView(false);
    
    Alert.alert(
      'Términos Requeridos',
      'Los términos de servicio son necesarios para completar la configuración de tu cuenta.',
      [{ text: 'Entendido', style: 'default' }]
    );
  };

  const handleTosError = (error: string) => {
    console.error('❌ ToS WebView error:', error);
    setShowToSWebView(false);
    
    Alert.alert(
      'Error en Términos',
      `Error al procesar términos de servicio: ${error}`,
      [{ text: 'Reintentar', onPress: () => setShowToSWebView(true) }]
    );
  };

  return (
    <ThemedView style={styles.container}>
      {/* Bridge ToS WebView */}
      {showToSWebView && (
        <BridgeToSWebView
          visible={showToSWebView}
          tosUrl={useBridgeStore.getState().tosUrl || ''}
          onAccept={handleTosAccept}
          onClose={handleTosCancel}
          onError={handleTosError}
        />
      )}

      <View style={styles.cardSheetWrapper}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <Animated.View style={[styles.cardSheet, { backgroundColor: cardBg, opacity: fadeAnim }]}>
            {/* Animated Illustration */}
            <View style={styles.illustrationContainer}>
              {processingState.phase === 'completed' ? (
                <View style={styles.successIconContainer}>
                  <Ionicons name="checkmark-circle" size={120} color="#4ADE80" />
                </View>
              ) : (
                <VerificationIllustration
                  isActive={processingState.phase !== 'awaiting_terms'}
                  size={200}
                />
              )}
            </View>

            {/* Title and Description */}
            <ThemedText type="title" style={styles.title}>
              {processingState.message}
            </ThemedText>
            <ThemedText style={styles.description}>
              {processingState.description}
            </ThemedText>

            {/* Progress Bar with Percentage */}
            {processingState.showProgress && (
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <ThemedText style={styles.progressLabel}>Progreso</ThemedText>
                  <ThemedText style={styles.progressPercentage}>
                    {Math.round(processingState.progress)}%
                  </ThemedText>
                </View>
                <View style={styles.progressBar}>
                  <Animated.View
                    style={[
                      styles.progressFill,
                      {
                        width: progressAnim.interpolate({
                          inputRange: [0, 100],
                          outputRange: ['0%', '100%'],
                        }),
                      },
                    ]}
                  />
                </View>
              </View>
            )}

            {/* Time Display */}
            <View style={styles.timeContainer}>
              <Ionicons name="time-outline" size={16} color="#94A3B8" />
              <ThemedText style={styles.timeText}>
                Tiempo transcurrido: {formatElapsedTime(timeElapsed)} • 5-15 min aprox.
              </ThemedText>
            </View>

            {/* Reassurance Message */}
            {getReassuranceMessage(timeElapsed) && (
              <View style={styles.reassuranceContainer}>
                <ThemedText style={styles.reassuranceText}>
                  {getReassuranceMessage(timeElapsed)}
                </ThemedText>
              </View>
            )}

            {/* Verification Timeline */}
            <View style={styles.timelineContainer}>
              <ThemedText style={styles.timelineTitle}>Pasos del Proceso</ThemedText>
              <VerificationTimeline currentStep={processingState.currentStep} />
            </View>

            {/* Important Notice */}
            {processingState.phase !== 'completed' && hasCompletedInitialSetup && (
              <View style={styles.noticeContainer}>
                <Ionicons name="information-circle" size={20} color="#F59E0B" />
                <ThemedText style={styles.noticeText}>
                  El proceso es automático y puede tardar varios minutos.
                </ThemedText>
              </View>
            )}

            {/* Close and Notify Button */}
            {canCloseAndNotify && processingState.phase !== 'completed' && (
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleCloseAndNotify}
              >
                <Ionicons name="exit-outline" size={20} color="#3B82F6" />
                <ThemedText style={styles.closeButtonText}>
                  Cerrar y Recibir Notificación
                </ThemedText>
              </TouchableOpacity>
            )}
          </Animated.View>
        </ScrollView>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  cardSheetWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 10,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingBottom: 24,
  },
  cardSheet: {
    width: '100%',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  illustrationContainer: {
    width: 250,
    height: 250,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  successIconContainer: {
    width: 250,
    height: 250,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    textAlign: 'center',
    opacity: 0.8,
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  progressSection: {
    width: '100%',
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.7,
  },
  progressPercentage: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 4,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(148, 163, 184, 0.1)',
    borderRadius: 8,
  },
  timeText: {
    marginLeft: 8,
    fontSize: 13,
    opacity: 0.8,
  },
  reassuranceContainer: {
    width: '100%',
    padding: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 8,
    marginBottom: 20,
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
  },
  reassuranceText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#3B82F6',
    fontWeight: '500',
  },
  timelineContainer: {
    width: '100%',
    marginTop: 8,
    marginBottom: 24,
  },
  timelineTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  noticeContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderColor: '#FED7AA',
    borderWidth: 1,
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    width: '100%',
  },
  noticeText: {
    marginLeft: 10,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#92400E',
  },
  closeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    marginTop: 8,
    width: '100%',
  },
  closeButtonText: {
    marginLeft: 8,
    fontSize: 15,
    fontWeight: '600',
    color: '#3B82F6',
  },
}); 