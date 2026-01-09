import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { emergencyLogout } from '../store/authStore';

interface LogoutErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  isLoggingOut: boolean;
}

interface LogoutErrorBoundaryProps {
  children: React.ReactNode;
}

/**
 * Specialized error boundary for handling logout-related crashes
 * Provides emergency logout capabilities when the normal logout flow fails
 */
export class LogoutErrorBoundary extends React.Component<
  LogoutErrorBoundaryProps,
  LogoutErrorBoundaryState
> {
  private router: any;

  constructor(props: LogoutErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      isLoggingOut: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<LogoutErrorBoundaryState> {
    // Check if this is a logout-related error
    const isLogoutError = 
      error.message.includes('logout') ||
      error.message.includes('signOut') ||
      error.message.includes('navigation') ||
      error.stack?.includes('profile.tsx') ||
      error.stack?.includes('authStore.ts');

    return {
      hasError: true,
      error,
      isLoggingOut: isLogoutError,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('🚨 Logout Error Boundary caught an error:', error);
    console.error('🚨 Error Info:', errorInfo);

    // If this appears to be a logout-related crash, trigger emergency logout
    if (this.state.isLoggingOut) {
      console.log('🚨 Logout-related crash detected, triggering emergency logout...');
      this.performEmergencyLogout();
    }
  }

  private performEmergencyLogout = async () => {
    try {
      console.log('🚨 LogoutErrorBoundary: Performing emergency logout...');
      
      // Clear auth state immediately
      emergencyLogout();
      
      // Clear additional storage
      try {
        const { authService } = await import('../services/authService');
        await authService.signOut();
      } catch (serviceError) {
        console.warn('⚠️ AuthService signout failed during emergency:', serviceError);
      }
      
      console.log('✅ Emergency logout completed');
      
    } catch (emergencyError) {
      console.error('💥 Emergency logout in error boundary failed:', emergencyError);
    }
  };

  private handleEmergencyLogout = async () => {
    this.setState({ isLoggingOut: true });
    
    Alert.alert(
      'Logout de Emergencia',
      'Se está realizando un logout de emergencia por un error en la aplicación...',
      [],
      { cancelable: false }
    );

    await this.performEmergencyLogout();
    
    // Try to navigate to get-started screen
    setTimeout(() => {
      try {
        // We need to use the router hook here, but since this is a class component,
        // we'll use a different approach
        const router = require('expo-router').router;
        router.replace('/(public)/get-started');
      } catch (navError) {
        console.error('💥 Navigation failed in emergency logout:', navError);
        Alert.alert(
          'Error Crítico',
          'No se pudo redirigir a la pantalla de inicio. Por favor reinicia la aplicación.',
          [{ text: 'OK' }]
        );
      }
    }, 1000);
  };

  private handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      isLoggingOut: false,
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.content}>
            <Text style={styles.title}>
              {this.state.isLoggingOut 
                ? 'Error Durante Logout' 
                : 'Error de Aplicación'
              }
            </Text>
            
            <Text style={styles.message}>
              {this.state.isLoggingOut
                ? 'Hubo un error al cerrar tu sesión. Podemos realizar un logout de emergencia.'
                : 'La aplicación encontró un error inesperado.'
              }
            </Text>

            <View style={styles.buttonContainer}>
              {this.state.isLoggingOut ? (
                <>
                  <TouchableOpacity
                    style={[styles.button, styles.emergencyButton]}
                    onPress={this.handleEmergencyLogout}
                  >
                    <Text style={styles.emergencyButtonText}>
                      Logout de Emergencia
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[styles.button, styles.retryButton]}
                    onPress={this.handleRetry}
                  >
                    <Text style={styles.retryButtonText}>Intentar de Nuevo</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.button, styles.retryButton]}
                  onPress={this.handleRetry}
                >
                  <Text style={styles.retryButtonText}>Intentar de Nuevo</Text>
                </TouchableOpacity>
              )}
            </View>

            {__DEV__ && this.state.error && (
              <View style={styles.devInfo}>
                <Text style={styles.devTitle}>Error Details (Dev)</Text>
                <Text style={styles.devText} numberOfLines={8}>
                  {this.state.error.message}
                  {this.state.error.stack && `\n\n${this.state.error.stack}`}
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
    marginBottom: 16,
    textAlign: 'center',
  },
  message: {
    fontSize: 16,
    color: '#6c757d',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  buttonContainer: {
    gap: 12,
    width: '100%',
    maxWidth: 280,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  emergencyButton: {
    backgroundColor: '#dc3545',
  },
  emergencyButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: '#007bff',
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  devInfo: {
    marginTop: 32,
    padding: 16,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffeaa7',
    width: '100%',
    maxHeight: 200,
  },
  devTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#856404',
    marginBottom: 8,
  },
  devText: {
    fontSize: 12,
    color: '#856404',
    fontFamily: 'monospace',
  },
});

export default LogoutErrorBoundary;