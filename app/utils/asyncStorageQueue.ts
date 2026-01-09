import AsyncStorage from '@react-native-async-storage/async-storage';
import performanceMonitor from './performanceMonitor';

/**
 * AsyncStorage Queue System
 * 
 * This utility prevents concurrent AsyncStorage operations that can cause
 * performance issues and race conditions by queuing all operations.
 */

interface QueuedOperation {
  id: string;
  operation: () => Promise<any>;
  resolve: (value: any) => void;
  reject: (reason: any) => void;
}

class AsyncStorageQueue {
  private queue: QueuedOperation[] = [];
  private isProcessing = false;
  private operationId = 0;

  /**
   * Add an operation to the queue
   */
  enqueue<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = `op_${++this.operationId}`;
      
      this.queue.push({
        id,
        operation,
        resolve,
        reject,
      });

      // Start processing if not already running
      if (!this.isProcessing) {
        this.processQueue();
      }
    });
  }

  /**
   * Process queued operations with batching support
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.isProcessing = true;

    while (this.queue.length > 0) {
      // Process operations in batches to reduce overhead
      const batchSize = Math.min(5, this.queue.length);
      const batch = this.queue.splice(0, batchSize);
      
      // Process batch concurrently
      await Promise.all(
        batch.map(async (operation) => {
          try {
            // Record the operation for performance monitoring
            performanceMonitor.recordAsyncStorageOperation();
            
            const result = await operation.operation();
            operation.resolve(result);
          } catch (error) {
            operation.reject(error);
          }
        })
      );

      // Small delay between batches to prevent overwhelming the main thread
      if (this.queue.length > 0) {
        await new Promise(resolve => setTimeout(resolve, 1));
      }
    }

    this.isProcessing = false;
  }

  /**
   * Get queue status for debugging
   */
  getStatus() {
    return {
      queueLength: this.queue.length,
      isProcessing: this.isProcessing,
    };
  }

  /**
   * Clear all pending operations (emergency use only)
   */
  clearQueue() {
    this.queue.forEach(op => {
      op.reject(new Error('Queue cleared'));
    });
    this.queue = [];
    this.isProcessing = false;
  }
}

// Create global instance
const asyncStorageQueue = new AsyncStorageQueue();

/**
 * Queued AsyncStorage operations
 * Use these instead of direct AsyncStorage calls to prevent performance issues
 */
export const queuedAsyncStorage = {
  getItem: (key: string): Promise<string | null> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.getItem(key));
  },

  setItem: (key: string, value: string): Promise<void> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.setItem(key, value));
  },

  removeItem: (key: string): Promise<void> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.removeItem(key));
  },

  multiGet: (keys: readonly string[]): Promise<readonly [string, string | null][]> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.multiGet(keys));
  },

  multiSet: (keyValuePairs: readonly [string, string][]): Promise<void> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.multiSet(keyValuePairs));
  },

  multiRemove: (keys: readonly string[]): Promise<void> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.multiRemove(keys));
  },

  clear: (): Promise<void> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.clear());
  },

  getAllKeys: (): Promise<readonly string[]> => {
    return asyncStorageQueue.enqueue(() => AsyncStorage.getAllKeys());
  },

  // Queue management
  getQueueStatus: () => asyncStorageQueue.getStatus(),
  clearQueue: () => asyncStorageQueue.clearQueue(),
};

export default queuedAsyncStorage;