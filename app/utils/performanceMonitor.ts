/**
 * Performance Monitor Utility
 * 
 * Monitors app performance and helps identify potential issues
 * before they cause UI freezing or memory problems.
 */

interface PerformanceMetrics {
  asyncStorageOperations: number;
  apiCalls: number;
  renderCount: number;
  memoryWarnings: number;
  lastUpdate: number;
}

interface PerformanceThresholds {
  maxAsyncStorageOpsPerSecond: number;
  maxApiCallsPerSecond: number;
  maxRendersPerSecond: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics = {
    asyncStorageOperations: 0,
    apiCalls: 0,
    renderCount: 0,
    memoryWarnings: 0,
    lastUpdate: Date.now(),
  };

  private thresholds: PerformanceThresholds = {
    maxAsyncStorageOpsPerSecond: 50, // Max 50 AsyncStorage ops per second
    maxApiCallsPerSecond: 10, // Max 10 API calls per second
    maxRendersPerSecond: 60, // Max 60 renders per second
  };

  private resetInterval: ReturnType<typeof setInterval> | null = null;
  private warningCallbacks: Array<(warning: string, metrics: PerformanceMetrics) => void> = [];

  constructor() {
    this.startMonitoring();
  }

  /**
   * Start performance monitoring
   */
  private startMonitoring() {
    // Reset metrics every second
    this.resetInterval = setInterval(() => {
      this.checkThresholds();
      this.resetMetrics();
    }, 1000);
  }

  /**
   * Stop performance monitoring
   */
  stopMonitoring() {
    if (this.resetInterval) {
      clearInterval(this.resetInterval);
      this.resetInterval = null;
    }
  }

  /**
   * Record an AsyncStorage operation
   */
  recordAsyncStorageOperation() {
    this.metrics.asyncStorageOperations++;
  }

  /**
   * Record an API call
   */
  recordApiCall() {
    this.metrics.apiCalls++;
  }

  /**
   * Record a component render
   */
  recordRender() {
    this.metrics.renderCount++;
  }

  /**
   * Record a memory warning
   */
  recordMemoryWarning() {
    this.metrics.memoryWarnings++;
  }

  /**
   * Check if current metrics exceed thresholds
   */
  private checkThresholds() {
    if (this.metrics.asyncStorageOperations > this.thresholds.maxAsyncStorageOpsPerSecond) {
      this.triggerWarning(
        `High AsyncStorage usage detected: ${this.metrics.asyncStorageOperations} operations/second`
      );
    }

    if (this.metrics.apiCalls > this.thresholds.maxApiCallsPerSecond) {
      this.triggerWarning(
        `High API call rate detected: ${this.metrics.apiCalls} calls/second`
      );
    }

    if (this.metrics.renderCount > this.thresholds.maxRendersPerSecond) {
      this.triggerWarning(
        `High render rate detected: ${this.metrics.renderCount} renders/second`
      );
    }
  }

  /**
   * Trigger a performance warning
   */
  private triggerWarning(message: string) {
    console.warn(`🚨 Performance Warning: ${message}`);
    
    this.warningCallbacks.forEach(callback => {
      try {
        callback(message, { ...this.metrics });
      } catch (error) {
        console.error('Error in performance warning callback:', error);
      }
    });
  }

  /**
   * Reset metrics for next monitoring period
   */
  private resetMetrics() {
    this.metrics = {
      asyncStorageOperations: 0,
      apiCalls: 0,
      renderCount: 0,
      memoryWarnings: this.metrics.memoryWarnings, // Keep memory warnings cumulative
      lastUpdate: Date.now(),
    };
  }

  /**
   * Add callback for performance warnings
   */
  onPerformanceWarning(callback: (warning: string, metrics: PerformanceMetrics) => void) {
    this.warningCallbacks.push(callback);
  }

  /**
   * Remove warning callback
   */
  offPerformanceWarning(callback: (warning: string, metrics: PerformanceMetrics) => void) {
    const index = this.warningCallbacks.indexOf(callback);
    if (index > -1) {
      this.warningCallbacks.splice(index, 1);
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Get performance summary
   */
  getSummary() {
    return {
      metrics: this.getMetrics(),
      thresholds: { ...this.thresholds },
      isHealthy: this.isPerformanceHealthy(),
    };
  }

  /**
   * Check if performance is within healthy limits
   */
  isPerformanceHealthy(): boolean {
    return (
      this.metrics.asyncStorageOperations <= this.thresholds.maxAsyncStorageOpsPerSecond &&
      this.metrics.apiCalls <= this.thresholds.maxApiCallsPerSecond &&
      this.metrics.renderCount <= this.thresholds.maxRendersPerSecond
    );
  }

  /**
   * Update thresholds
   */
  updateThresholds(newThresholds: Partial<PerformanceThresholds>) {
    this.thresholds = {
      ...this.thresholds,
      ...newThresholds,
    };
  }
}

// Create global instance
export const performanceMonitor = new PerformanceMonitor();

// Export for debugging - check if __DEV__ exists first
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  (global as any).performanceMonitor = performanceMonitor;
}

export default performanceMonitor;