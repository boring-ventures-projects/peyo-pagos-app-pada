import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Alert } from 'react-native';
import Constants from 'expo-constants';

interface SafeInitializerProps {
  children: React.ReactNode;
}

export const SafeInitializer: React.FC<SafeInitializerProps> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initialize = async () => {
      try {
        // Verificar que las variables críticas existan
        const requiredVars = [
          'EXPO_PUBLIC_SUPABASE_URL',
          'EXPO_PUBLIC_SUPABASE_ANON_KEY',
        ];

        const missingVars: string[] = [];
        
        requiredVars.forEach(varName => {
          const value = Constants.expoConfig?.extra?.[varName];
          if (!value) {
            missingVars.push(varName);
          }
        });

        if (missingVars.length > 0) {
          const errorMsg = `Missing critical configuration: ${missingVars.join(', ')}`;
          console.error(errorMsg);
          
          // En producción, mostrar un error amigable
          if (typeof __DEV__ === 'undefined' || !__DEV__) {
            Alert.alert(
              'Error de Configuración',
              'La aplicación no está configurada correctamente. Por favor, contacta al soporte.',
              [{ text: 'OK' }]
            );
          }
          
          setError(errorMsg);
          // Aún así, permitir que la app continúe para evitar crash total
          setTimeout(() => setIsInitialized(true), 1000);
        } else {
          // Todo OK, continuar
          setIsInitialized(true);
        }
      } catch (err) {
        console.error('Error during initialization:', err);
        setError((err as Error)?.message || 'Unknown error');
        // Permitir que continúe después de un delay
        setTimeout(() => setIsInitialized(true), 1000);
      }
    };

    initialize();
  }, []);

  if (!isInitialized) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007bff" />
        <Text style={styles.text}>Inicializando...</Text>
        {error && (typeof __DEV__ !== 'undefined' && __DEV__) && (
          <Text style={styles.errorText}>{error}</Text>
        )}
      </View>
    );
  }

  return <>{children}</>;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  text: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    color: 'red',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});