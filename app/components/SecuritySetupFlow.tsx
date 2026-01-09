import React, { useState, useEffect } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from './ThemedView';
import { ThemedText } from './ThemedText';
import { ThemedButton } from './ThemedButton';
import { NumericKeypad } from './NumericKeypad';
import { OTPInput } from './OTPInput';
import { useThemeColor } from '../hooks/useThemeColor';
import { biometricService, BiometricType } from '../services/biometricService';
import { appAuthenticationService, AppAuthenticationService } from '../services/appAuthenticationService';
import useSettingsStore from '../store/settingsStore';

export interface SecuritySetupFlowProps {
  onComplete: (setupData: SecuritySetupResult) => void;
  onSkip?: () => void;
  showSkipOption?: boolean;
  title?: string;
  subtitle?: string;
  mode?: 'onboarding' | 'settings';
}

export interface SecuritySetupResult {
  biometricEnabled: boolean;
  pinEnabled: boolean;
  pinSet: boolean;
  biometricType: BiometricType;
  requireAuthOnReturn: boolean;
  sessionTimeout: number;
}

type SetupStep = 'intro' | 'biometric' | 'pin-setup' | 'pin-confirm' | 'preferences' | 'complete';

const PIN_LENGTH = 4;

export function SecuritySetupFlow({
  onComplete,
  onSkip,
  showSkipOption = true,
  title = 'Configurar Seguridad',
  subtitle = 'Protege tu cuenta con autenticación biométrica y PIN de seguridad',
  mode = 'onboarding'
}: SecuritySetupFlowProps) {
  const tintColor = useThemeColor({}, 'tint');
  const { enableBiometric, enablePin } = useSettingsStore();
  
  // Setup flow state
  const [currentStep, setCurrentStep] = useState<SetupStep>('intro');
  const [isLoading, setIsLoading] = useState(false);
  
  // Biometric state
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  const [biometricType, setBiometricType] = useState<BiometricType>('none');
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  
  // PIN state
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinEnabled, setPinEnabled] = useState(false);
  
  // Preferences state
  const [requireAuthOnReturn, setRequireAuthOnReturn] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState(15 * 60 * 1000); // 15 minutes

  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      const supported = await biometricService.isBiometricAvailable();
      const type = await biometricService.getBiometricType();
      
      setIsBiometricSupported(supported);
      setBiometricType(type);
      
      console.log('🔐 SecuritySetupFlow: Biometric check', { supported, type });
    } catch (error) {
      console.error('❌ Error checking biometric availability:', error);
      setIsBiometricSupported(false);
      setBiometricType('none');
    }
  };

  const handleNext = () => {
    switch (currentStep) {
      case 'intro':
        if (isBiometricSupported) {
          setCurrentStep('biometric');
        } else {
          setCurrentStep('pin-setup');
        }
        break;
      case 'biometric':
        setCurrentStep('pin-setup');
        break;
      case 'pin-setup':
        if (pin.length === PIN_LENGTH) {
          setCurrentStep('pin-confirm');
        }
        break;
      case 'pin-confirm':
        if (mode === 'onboarding') {
          setCurrentStep('preferences');
        } else {
          handleComplete();
        }
        break;
      case 'preferences':
        handleComplete();
        break;
    }
  };

  const handleEnableBiometric = async () => {
    if (!isBiometricSupported) {
      Alert.alert('Biometría no disponible', 'Tu dispositivo no soporta autenticación biométrica.');
      return;
    }

    setIsLoading(true);
    
    try {
      const content = getBiometricContent();
      const result = await biometricService.authenticateWithBiometrics(content.confirmMessage);
      
      if (result) {
        setBiometricEnabled(true);
        enableBiometric(true);
        await biometricService.setBiometricEnabled(true);
        
        Alert.alert('¡Perfecto!', `${content.title.replace('Activar ', '')} ha sido activado exitosamente.`);
        handleNext();
      } else {
        Alert.alert('Error', `No se pudo activar ${content.title.replace('Activar ', '').toLowerCase()}.`);
      }
    } catch (error) {
      console.error('❌ Error enabling biometric:', error);
      Alert.alert('Error', 'No se pudo configurar la autenticación biométrica.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkipBiometric = () => {
    setBiometricEnabled(false);
    enableBiometric(false);
    handleNext();
  };

  const handlePinSetup = async () => {
    if (pin.length !== PIN_LENGTH) return;
    
    setIsLoading(true);
    
    try {
      await biometricService.savePin(pin);
      setPinEnabled(true);
      enablePin(true);
      
      console.log('✅ PIN saved successfully');
      handleNext();
    } catch (error) {
      console.error('❌ Error saving PIN:', error);
      Alert.alert('Error', 'No se pudo guardar el PIN. Intenta de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePinConfirm = async () => {
    if (confirmPin.length !== PIN_LENGTH) return;
    
    if (pin !== confirmPin) {
      Alert.alert('Error', 'Los PINs no coinciden. Intenta de nuevo.');
      setConfirmPin('');
      return;
    }
    
    await handlePinSetup();
  };

  const handleComplete = async () => {
    setIsLoading(true);
    
    try {
      // Update app authentication service with preferences
      if (mode === 'onboarding') {
        await appAuthenticationService.updateRequireAuthOnReturn(requireAuthOnReturn);
        await appAuthenticationService.updateSessionTimeout(sessionTimeout);
      }
      
      const result: SecuritySetupResult = {
        biometricEnabled,
        pinEnabled,
        pinSet: pinEnabled,
        biometricType,
        requireAuthOnReturn,
        sessionTimeout,
      };
      
      console.log('✅ Security setup completed:', result);
      onComplete(result);
    } catch (error) {
      console.error('❌ Error completing security setup:', error);
      Alert.alert('Error', 'No se pudo completar la configuración de seguridad.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkipAll = () => {
    if (onSkip) {
      onSkip();
    }
  };

  const handleKeyPress = (key: string) => {
    if (currentStep === 'pin-setup') {
      if (pin.length < PIN_LENGTH) {
        setPin(prev => prev + key);
      }
    } else if (currentStep === 'pin-confirm') {
      if (confirmPin.length < PIN_LENGTH) {
        setConfirmPin(prev => prev + key);
      }
    }
  };

  const handleDelete = () => {
    if (currentStep === 'pin-setup') {
      setPin(prev => prev.slice(0, -1));
    } else if (currentStep === 'pin-confirm') {
      setConfirmPin(prev => prev.slice(0, -1));
    }
  };

  const getBiometricContent = () => {
    switch (biometricType) {
      case 'facial':
        return {
          icon: 'scan' as const,
          title: 'Activar Face ID',
          subtitle: 'Usa tu rostro para desbloquear la aplicación de forma segura.',
          buttonText: 'Activar Face ID',
          confirmMessage: 'Confirma tu identidad con Face ID para activar esta función',
        };
      case 'fingerprint':
        return {
          icon: 'finger-print' as const,
          title: 'Activar Touch ID',
          subtitle: 'Usa tu huella digital para desbloquear la aplicación de forma segura.',
          buttonText: 'Activar Touch ID',
          confirmMessage: 'Confirma tu identidad con tu huella digital para activar esta función',
        };
      case 'iris':
        return {
          icon: 'eye' as const,
          title: 'Activar Reconocimiento de Iris',
          subtitle: 'Usa el escaneo de iris para desbloquear la aplicación de forma segura.',
          buttonText: 'Activar Iris',
          confirmMessage: 'Confirma tu identidad con el escaneo de iris para activar esta función',
        };
      default:
        return {
          icon: 'lock-closed' as const,
          title: 'Biometría no Disponible',
          subtitle: 'Tu dispositivo no tiene biometría configurada.',
          buttonText: 'Continuar sin Biometría',
          confirmMessage: '',
        };
    }
  };

  const renderIntroStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.iconContainer}>
        <Ionicons name="shield-checkmark" size={80} color={tintColor} />
      </View>
      
      <ThemedText type="title" style={styles.title}>{title}</ThemedText>
      <ThemedText style={styles.subtitle}>{subtitle}</ThemedText>
      
      <View style={styles.featuresList}>
        <View style={styles.featureItem}>
          <Ionicons name="finger-print" size={24} color={tintColor} />
          <ThemedText style={styles.featureText}>
            Autenticación biométrica para acceso rápido
          </ThemedText>
        </View>
        
        <View style={styles.featureItem}>
          <Ionicons name="lock-closed" size={24} color={tintColor} />
          <ThemedText style={styles.featureText}>
            PIN de seguridad como respaldo
          </ThemedText>
        </View>
        
        {mode === 'onboarding' && (
          <View style={styles.featureItem}>
            <Ionicons name="time" size={24} color={tintColor} />
            <ThemedText style={styles.featureText}>
              Control de tiempo de sesión personalizable
            </ThemedText>
          </View>
        )}
      </View>
      
      <View style={styles.buttonContainer}>
        <ThemedButton
          title="Configurar Seguridad"
          onPress={handleNext}
          type="primary"
          style={styles.primaryButton}
        />
        
        {showSkipOption && (
          <ThemedButton
            title="Lo haré después"
            onPress={handleSkipAll}
            type="secondary"
            style={styles.secondaryButton}
          />
        )}
      </View>
    </View>
  );

  const renderBiometricStep = () => {
    const content = getBiometricContent();
    
    return (
      <View style={styles.stepContent}>
        <View style={styles.iconContainer}>
          <Ionicons name={content.icon} size={80} color={tintColor} />
        </View>
        
        <ThemedText type="title" style={styles.title}>{content.title}</ThemedText>
        <ThemedText style={styles.subtitle}>{content.subtitle}</ThemedText>
        
        {biometricType === 'none' && (
          <View style={styles.infoContainer}>
            <ThemedText style={styles.infoText}>
              💡 Tip: Para mayor seguridad, configura biometría en la configuración de tu dispositivo.
            </ThemedText>
          </View>
        )}
        
        <View style={styles.buttonContainer}>
          <ThemedButton
            title={content.buttonText}
            onPress={content.buttonText === 'Continuar sin Biometría' ? handleSkipBiometric : handleEnableBiometric}
            type={biometricType === 'none' ? 'secondary' : 'primary'}
            loading={isLoading}
            style={styles.primaryButton}
          />
          
          {biometricType !== 'none' && (
            <ThemedButton
              title="Omitir por ahora"
              onPress={handleSkipBiometric}
              type="secondary"
              style={styles.secondaryButton}
            />
          )}
        </View>
      </View>
    );
  };

  const renderPinStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.iconContainer}>
        <Ionicons name="keypad" size={80} color={tintColor} />
      </View>
      
      <ThemedText type="title" style={styles.title}>
        {currentStep === 'pin-setup' ? 'Crear PIN de Seguridad' : 'Confirmar PIN'}
      </ThemedText>
      <ThemedText style={styles.subtitle}>
        {currentStep === 'pin-setup' 
          ? 'Crea un PIN de 4 dígitos para proteger tu cuenta'
          : 'Confirma tu PIN ingresándolo nuevamente'
        }
      </ThemedText>
      
      <View style={styles.pinInputContainer}>
        <OTPInput 
          value={currentStep === 'pin-setup' ? pin.replace(/./g, '•') : confirmPin.replace(/./g, '•')} 
          length={PIN_LENGTH}
        />
      </View>
      
      <View style={styles.keypadContainer}>
        <NumericKeypad 
          onKeyPress={handleKeyPress} 
          onDelete={handleDelete}
        />
        
        <ThemedButton
          title={currentStep === 'pin-setup' ? 'Continuar' : 'Confirmar PIN'}
          onPress={currentStep === 'pin-setup' ? handleNext : handlePinConfirm}
          type="primary"
          loading={isLoading}
          disabled={
            (currentStep === 'pin-setup' && pin.length !== PIN_LENGTH) ||
            (currentStep === 'pin-confirm' && confirmPin.length !== PIN_LENGTH) ||
            isLoading
          }
          style={styles.primaryButton}
        />
      </View>
    </View>
  );

  const renderPreferencesStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.iconContainer}>
        <Ionicons name="settings" size={80} color={tintColor} />
      </View>
      
      <ThemedText type="title" style={styles.title}>Configuración de Seguridad</ThemedText>
      <ThemedText style={styles.subtitle}>
        Personaliza cuándo se solicita autenticación
      </ThemedText>
      
      <View style={styles.preferencesContainer}>
        <View style={styles.preferenceItem}>
          <ThemedText style={styles.preferenceLabel}>
            Requerir autenticación al volver a la app
          </ThemedText>
          <ThemedButton
            title={requireAuthOnReturn ? 'Activado' : 'Desactivado'}
            onPress={() => setRequireAuthOnReturn(!requireAuthOnReturn)}
            type={requireAuthOnReturn ? 'primary' : 'secondary'}
            style={styles.toggleButton}
          />
        </View>
        
        <View style={styles.preferenceItem}>
          <ThemedText style={styles.preferenceLabel}>Tiempo de sesión</ThemedText>
          <View style={styles.timeoutOptions}>
            {AppAuthenticationService.getTimeoutOptions().slice(2, 5).map((option: { label: string; value: number }) => (
              <ThemedButton
                key={option.value}
                title={option.label}
                onPress={() => setSessionTimeout(option.value)}
                type={sessionTimeout === option.value ? 'primary' : 'secondary'}
                style={styles.timeoutButton}
              />
            ))}
          </View>
        </View>
      </View>
      
      <View style={styles.buttonContainer}>
        <ThemedButton
          title="Completar Configuración"
          onPress={handleComplete}
          type="primary"
          loading={isLoading}
          style={styles.primaryButton}
        />
      </View>
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      {currentStep === 'intro' && renderIntroStep()}
      {currentStep === 'biometric' && renderBiometricStep()}
      {(currentStep === 'pin-setup' || currentStep === 'pin-confirm') && renderPinStep()}
      {currentStep === 'preferences' && renderPreferencesStep()}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
  },
  stepContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconContainer: {
    marginTop: 40,
    marginBottom: 32,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: '90%',
    opacity: 0.8,
    marginBottom: 32,
  },
  featuresList: {
    width: '100%',
    marginBottom: 48,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  featureText: {
    marginLeft: 16,
    fontSize: 16,
    lineHeight: 22,
    flex: 1,
  },
  infoContainer: {
    marginVertical: 24,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    maxWidth: '90%',
  },
  infoText: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.8,
    lineHeight: 20,
  },
  pinInputContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  keypadContainer: {
    width: '100%',
  },
  preferencesContainer: {
    width: '100%',
    marginBottom: 48,
  },
  preferenceItem: {
    marginBottom: 24,
  },
  preferenceLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  toggleButton: {
    alignSelf: 'flex-start',
    minWidth: 100,
  },
  timeoutOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeoutButton: {
    minWidth: 80,
  },
  buttonContainer: {
    width: '100%',
    paddingBottom: 16,
  },
  primaryButton: {
    marginBottom: 16,
  },
  secondaryButton: {
    // Optional additional styling
  },
});