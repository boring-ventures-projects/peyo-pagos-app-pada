import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import performanceMonitor from '../utils/performanceMonitor';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: string | null;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackComponent?: React.ComponentType<{
    error: Error | null;
    onRetry: () => void;
  }>;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('🚨 Error Boundary caught an error:', error);
    console.error('🚨 Error Info:', errorInfo);
    
    // Record memory warning if it's a memory-related error
    if (error.message.includes('memory') || error.message.includes('heap')) {
      performanceMonitor.recordMemoryWarning();
    }

    this.setState({
      errorInfo: errorInfo.componentStack ?? null,
    });

    // Log error to analytics service if available
    this.logErrorToAnalytics(error, errorInfo);
  }

  private async logErrorToAnalytics(error: Error, errorInfo: React.ErrorInfo) {
    try {
      // Get performance metrics for context
      const metrics = performanceMonitor.getMetrics();
      
      console.log('🔍 Error context:', {
        error: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack,
        performanceMetrics: metrics,
      });
      
      // Here you could send to your analytics service
      // await analyticsService.trackError(error, errorInfo, metrics);
    } catch (analyticsError) {
      console.error('Failed to log error to analytics:', analyticsError);
    }
  }

  private handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  private handleShowDetails = () => {
    const { error, errorInfo } = this.state;
    const metrics = performanceMonitor.getSummary();
    
    const details = `
Error: ${error?.message || 'Unknown error'}

Stack Trace:
${error?.stack || 'No stack trace available'}

Component Stack:
${errorInfo || 'No component stack available'}

Performance Metrics:
- AsyncStorage Operations: ${metrics.metrics.asyncStorageOperations}
- API Calls: ${metrics.metrics.apiCalls}
- Render Count: ${metrics.metrics.renderCount}
- Memory Warnings: ${metrics.metrics.memoryWarnings}
- Performance Healthy: ${metrics.isHealthy ? 'Yes' : 'No'}
    `;

    Alert.alert(
      'Error Details',
      details,
      [
        { text: 'Copy to Clipboard', onPress: () => {
          // You could implement clipboard copying here
          console.log('Error details:', details);
        }},
        { text: 'Close', style: 'cancel' },
      ]
    );
  };

  render() {
    if (this.state.hasError) {
      // If a custom fallback component is provided, use it
      if (this.props.fallbackComponent) {
        const FallbackComponent = this.props.fallbackComponent;
        return (
          <FallbackComponent
            error={this.state.error}
            onRetry={this.handleRetry}
          />
        );
      }

      // Default error boundary UI
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.content}>
            <Text style={styles.title}>¡Oops! Algo salió mal</Text>
            <Text style={styles.message}>
              La aplicación encontró un error inesperado. Por favor, intenta de nuevo.
            </Text>
            
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={this.handleRetry}
              >
                <Text style={styles.primaryButtonText}>Intentar de Nuevo</Text>
              </TouchableOpacity>
              
              {(typeof __DEV__ !== 'undefined' && __DEV__) && (
                <TouchableOpacity
                  style={[styles.button, styles.secondaryButton]}
                  onPress={this.handleShowDetails}
                >
                  <Text style={styles.secondaryButtonText}>Ver Detalles (Dev)</Text>
                </TouchableOpacity>
              )}
            </View>
            
            {(typeof __DEV__ !== 'undefined' && __DEV__) && this.state.error && (
              <View style={styles.devInfo}>
                <Text style={styles.devTitle}>Error Details (Dev Mode)</Text>
                <Text style={styles.devText} numberOfLines={5}>
                  {this.state.error.message}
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
  primaryButton: {
    backgroundColor: '#007bff',
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#6c757d',
  },
  secondaryButtonText: {
    color: '#6c757d',
    fontSize: 16,
    fontWeight: '500',
  },
  devInfo: {
    marginTop: 32,
    padding: 16,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffeaa7',
    width: '100%',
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

export default ErrorBoundary;