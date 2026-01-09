import { ThemedText } from '@/app/components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

export type VerificationStep =
  | 'documents_submitted'
  | 'identity_verification'
  | 'services_setup'
  | 'finalization';

export type StepStatus = 'completed' | 'in_progress' | 'pending';

interface Step {
  id: VerificationStep;
  title: string;
  description: string;
  estimatedTime: string;
  icon: keyof typeof Ionicons.glyphMap;
}

interface VerificationTimelineProps {
  currentStep: VerificationStep;
  steps?: Step[];
}

const defaultSteps: Step[] = [
  {
    id: 'documents_submitted',
    title: 'Documentos Enviados',
    description: 'Tus documentos han sido recibidos exitosamente',
    estimatedTime: 'Completado',
    icon: 'checkmark-circle',
  },
  {
    id: 'identity_verification',
    title: 'Verificación de Identidad',
    description: 'Revisando tus documentos de forma segura',
    estimatedTime: '2-15 minutos',
    icon: 'shield-checkmark',
  },
  {
    id: 'services_setup',
    title: 'Configuración de Cuenta',
    description: 'Verificando y preparando tus servicios',
    estimatedTime: '30-60 segundos',
    icon: 'settings',
  },
  {
    id: 'finalization',
    title: 'Finalización',
    description: 'Últimos detalles de tu cuenta',
    estimatedTime: '30 segundos',
    icon: 'rocket',
  },
];

function getStepStatus(stepId: VerificationStep, currentStep: VerificationStep): StepStatus {
  const stepOrder: VerificationStep[] = [
    'documents_submitted',
    'identity_verification',
    'services_setup',
    'finalization',
  ];

  const currentIndex = stepOrder.indexOf(currentStep);
  const stepIndex = stepOrder.indexOf(stepId);

  if (stepIndex < currentIndex) return 'completed';
  if (stepIndex === currentIndex) return 'in_progress';
  return 'pending';
}

function TimelineStep({
  step,
  status,
  isLast
}: {
  step: Step;
  status: StepStatus;
  isLast: boolean;
}) {
  const spinValue = useRef(new Animated.Value(0)).current;
  const pulseValue = useRef(new Animated.Value(1)).current;
  const scaleValue = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (status === 'in_progress') {
      // Spinning animation for in-progress
      Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 2000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();

      // Pulse animation for icon
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseValue, {
            toValue: 1.1,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseValue, {
            toValue: 1,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else if (status === 'completed') {
      // Scale in animation for completed
      Animated.spring(scaleValue, {
        toValue: 1,
        friction: 4,
        tension: 50,
        useNativeDriver: true,
      }).start();
    }
  }, [status]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const getIconColor = () => {
    switch (status) {
      case 'completed':
        return '#4ADE80'; // Green
      case 'in_progress':
        return '#3B82F6'; // Blue
      default:
        return '#94A3B8'; // Gray
    }
  };

  const getIconBackgroundColor = () => {
    switch (status) {
      case 'completed':
        return 'rgba(74, 222, 128, 0.1)';
      case 'in_progress':
        return 'rgba(59, 130, 246, 0.1)';
      default:
        return 'rgba(148, 163, 184, 0.1)';
    }
  };

  return (
    <View style={styles.stepContainer}>
      <View style={styles.stepContent}>
        {/* Icon and Connector Line */}
        <View style={styles.iconColumn}>
          <Animated.View
            style={[
              styles.iconContainer,
              {
                backgroundColor: getIconBackgroundColor(),
                transform: [
                  {
                    scale: status === 'in_progress' ? pulseValue : scaleValue
                  },
                ],
              },
            ]}
          >
            {status === 'in_progress' ? (
              <Animated.View style={{ transform: [{ rotate: spin }] }}>
                <Ionicons name="sync" size={24} color={getIconColor()} />
              </Animated.View>
            ) : (
              <Ionicons name={step.icon} size={24} color={getIconColor()} />
            )}
          </Animated.View>

          {!isLast && (
            <View
              style={[
                styles.connector,
                {
                  backgroundColor:
                    status === 'completed' ? '#4ADE80' : '#E2E8F0',
                },
              ]}
            />
          )}
        </View>

        {/* Step Info */}
        <View style={styles.stepInfo}>
          <ThemedText
            style={[
              styles.stepTitle,
              status !== 'pending' && styles.stepTitleActive,
            ]}
          >
            {step.title}
          </ThemedText>
          <ThemedText style={styles.stepDescription}>
            {step.description}
          </ThemedText>
          <ThemedText
            style={[
              styles.stepTime,
              status === 'in_progress' && styles.stepTimeActive,
            ]}
          >
            {status === 'in_progress' ? `⏱️ ${step.estimatedTime}` : step.estimatedTime}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

export function VerificationTimeline({
  currentStep,
  steps = defaultSteps,
}: VerificationTimelineProps) {
  return (
    <View style={styles.container}>
      {steps.map((step, index) => (
        <TimelineStep
          key={step.id}
          step={step}
          status={getStepStatus(step.id, currentStep)}
          isLast={index === steps.length - 1}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  stepContainer: {
    marginBottom: 8,
  },
  stepContent: {
    flexDirection: 'row',
  },
  iconColumn: {
    alignItems: 'center',
    marginRight: 16,
    width: 48,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  connector: {
    width: 2,
    flex: 1,
    minHeight: 40,
  },
  stepInfo: {
    flex: 1,
    paddingBottom: 24,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
    color: '#94A3B8',
  },
  stepTitleActive: {
    color: '#1E293B',
  },
  stepDescription: {
    fontSize: 14,
    marginBottom: 4,
    opacity: 0.7,
  },
  stepTime: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  stepTimeActive: {
    color: '#3B82F6',
    fontWeight: '600',
  },
});
