import { StateStorage } from 'zustand/middleware';
import { queuedAsyncStorage } from './asyncStorageQueue';

/**
 * Debounced storage adapter for Zustand persist middleware
 * Reduces the frequency of AsyncStorage writes to prevent performance issues
 */
class DebouncedStorage implements StateStorage {
  private writeTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private writeDebounceMs: number;

  constructor(debounceMs: number = 500) {
    this.writeDebounceMs = debounceMs;
  }

  getItem = async (name: string): Promise<string | null> => {
    try {
      return await queuedAsyncStorage.getItem(name);
    } catch (error) {
      console.error(`Error reading ${name} from storage:`, error);
      return null;
    }
  };

  setItem = (name: string, value: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      // Clear existing timer for this key
      const existingTimer = this.writeTimers.get(name);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      // Set new debounced write
      const timer = setTimeout(async () => {
        try {
          await queuedAsyncStorage.setItem(name, value);
          this.writeTimers.delete(name);
          resolve();
        } catch (error) {
          this.writeTimers.delete(name);
          reject(error);
        }
      }, this.writeDebounceMs);

      this.writeTimers.set(name, timer);
      
      // Resolve immediately to not block Zustand
      resolve();
    });
  };

  removeItem = async (name: string): Promise<void> => {
    // Clear any pending writes for this key
    const existingTimer = this.writeTimers.get(name);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.writeTimers.delete(name);
    }

    try {
      await queuedAsyncStorage.removeItem(name);
    } catch (error) {
      console.error(`Error removing ${name} from storage:`, error);
    }
  };
}

// Export a singleton instance with default 500ms debounce
export const debouncedStorage = new DebouncedStorage(500);

// Export a factory function for custom debounce times
export const createDebouncedStorage = (debounceMs: number) => new DebouncedStorage(debounceMs);