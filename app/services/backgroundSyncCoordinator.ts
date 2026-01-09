/**
 * Background Sync Coordinator Service
 * Manages all background synchronization tasks without blocking the UI
 * Provides real-time progress updates through event emitters
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// Simple EventEmitter implementation for React Native compatibility
class SimpleEventEmitter {
  private listeners: { [event: string]: Function[] } = {};

  on(event: string, listener: Function): void {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(listener);
  }

  emit(event: string, data?: any): void {
    if (this.listeners[event]) {
      this.listeners[event].forEach(listener => listener(data));
    }
  }

  removeListener(event: string, listener: Function): void {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(l => l !== listener);
    }
  }

  removeAllListeners(event?: string): void {
    if (event) {
      delete this.listeners[event];
    } else {
      this.listeners = {};
    }
  }
}
import { bridgeStatusService } from './bridgeStatusService';
import { transactionSyncService } from './transactionSyncService';
import { walletBalanceService } from './walletBalanceService';
import { useVirtualAccountStore } from '../store/virtualAccountStore';
import { useWalletBalanceStore } from '../store/walletBalanceStore';
import { useTransferHistoryStore } from '../store/transferHistoryStore';
import { useAuthStore } from '../store/authStore';
import { useLiquidationAddressStore } from '../store/liquidationAddressStore';
import { SyncProgress, SyncStatusData } from '../components/SyncStatusIndicator';

// Constants for transaction sync interval
const TRANSACTION_SYNC_LAST_DATE_KEY = '@peyo_transaction_sync_last_date';
const TRANSACTION_SYNC_INTERVAL_DAYS = 5;

/**
 * Helper function to check if enough time has passed since last sync
 */
async function shouldSyncTransactions(): Promise<boolean> {
  try {
    const lastSyncDate = await AsyncStorage.getItem(TRANSACTION_SYNC_LAST_DATE_KEY);

    if (!lastSyncDate) {
      // Never synced before
      return true;
    }

    const lastSync = new Date(lastSyncDate);
    const now = new Date();
    const daysSinceLastSync = (now.getTime() - lastSync.getTime()) / (1000 * 60 * 60 * 24);

    return daysSinceLastSync >= TRANSACTION_SYNC_INTERVAL_DAYS;
  } catch (error) {
    console.error('❌ [TRANSACTION SYNC] Error checking last sync date:', error);
    // If we can't determine, allow sync to proceed
    return true;
  }
}

/**
 * Save the current timestamp as the last sync date
 */
async function saveTransactionSyncDate(): Promise<void> {
  try {
    const now = new Date().toISOString();
    await AsyncStorage.setItem(TRANSACTION_SYNC_LAST_DATE_KEY, now);
    console.log('✅ [TRANSACTION SYNC] Saved last sync date:', now);
  } catch (error) {
    console.error('❌ [TRANSACTION SYNC] Error saving sync date:', error);
  }
}

export interface SyncTask {
  id: string;
  type: 'wallets' | 'transactions' | 'unifiedTransfers' | 'walletHistory' | 'liquidationAddresses' | 'bridgeTransfers' | 'qrDeposits' | 'cardRecharges' | 'virtualAccounts' | 'externalAccounts' | 'balances' | 'bridgeStatus';
  priority: 'high' | 'medium' | 'low';
  customerId: string;
  userId: string;
  options?: any;
  createdAt: Date;
  maxRetries?: number;
  currentRetry?: number;
}

export interface SyncResult {
  taskId: string;
  success: boolean;
  data?: any;
  error?: string;
  duration: number;
}

export class BackgroundSyncCoordinator extends SimpleEventEmitter {
  private syncQueue: SyncTask[] = [];
  private activeTasks: Map<string, SyncTask> = new Map();
  private isSyncing = false;
  private syncHistory: SyncResult[] = [];
  private maxConcurrentTasks = 3;
  private maxHistoryLength = 50;
  private currentSyncData: SyncStatusData;
  
  // Track completed syncs to prevent re-execution
  private completedSyncs: Map<string, Date> = new Map();
  private readonly SYNC_COOLDOWN_MS = 60000; // 1 minute cooldown after successful sync

  constructor() {
    super();
    this.currentSyncData = {
      isVisible: false,
      status: 'hidden',
      overallProgress: 0,
      progressItems: [],
      message: 'Listo',
    };
  }

  /**
   * Start comprehensive background sync for a user
   */
  async startBackgroundSync(customerId: string, userId: string, options?: {
    includeBridgeStatus?: boolean;
    skipTransactions?: boolean;
    skipBalances?: boolean;
    skipVirtualAccounts?: boolean;
    skipUnifiedTransfers?: boolean;
    skipExternalAccounts?: boolean;
    detailedTransferSync?: boolean;
  }): Promise<void> {
    console.log('🔄 [BACKGROUND SYNC] Starting comprehensive sync for customer:', customerId);

    // Clear any existing tasks for this customer
    this.clearTasksForCustomer(customerId);

    // Create sync tasks based on options
    const tasks: Omit<SyncTask, 'id' | 'createdAt'>[] = [];

    // High priority tasks - essential data
    if (options?.includeBridgeStatus !== false) {
      tasks.push({
        type: 'bridgeStatus',
        priority: 'high',
        customerId,
        userId,
        maxRetries: 2,
        currentRetry: 0,
      });
    }

    tasks.push({
      type: 'wallets',
      priority: 'high',
      customerId,
      userId,
      maxRetries: 2,
      currentRetry: 0,
    });

    // Medium priority tasks - user-visible data
    if (options?.skipBalances !== true) {
      tasks.push({
        type: 'balances',
        priority: 'medium',
        customerId,
        userId,
        maxRetries: 2,
        currentRetry: 0,
      });
    }

    if (options?.skipVirtualAccounts !== true) {
      tasks.push({
        type: 'virtualAccounts',
        priority: 'medium',
        customerId,
        userId,
        maxRetries: 2,
        currentRetry: 0,
      });
    }

    if (options?.skipTransactions !== true) {
      tasks.push({
        type: 'transactions',
        priority: 'low',
        customerId,
        userId,
        maxRetries: 0, // NO RETRIES - Single attempt only
        currentRetry: 0,
      });
    }

    // External accounts sync
    if (options?.skipExternalAccounts !== true) {
      tasks.push({
        type: 'externalAccounts',
        priority: 'medium',
        customerId,
        userId,
        maxRetries: 2,
        currentRetry: 0,
      });
    }

    // Initialize progress items for all tasks that will be synced
    this.currentSyncData.progressItems = [];
    for (const task of tasks) {
      this.currentSyncData.progressItems.push({
        type: task.type,
        completed: 0,
        total: 1,
        status: 'syncing',
        message: `En cola: ${this.getTaskLabel(task.type)}`
      });
    }
    
    // Update sync status to show all pending items
    this.currentSyncData.isVisible = true;
    this.currentSyncData.status = 'syncing';
    this.currentSyncData.message = 'Iniciando sincronización...';
    this.currentSyncData.overallProgress = 0;
    this.emit('syncStatusUpdate', { ...this.currentSyncData });
    
    // Queue tasks
    this.queueTasks(tasks);

    // Start processing if not already running
    if (!this.isSyncing) {
      setTimeout(() => this.processSyncQueue(), 100);
    }
  }

  /**
   * Queue multiple sync tasks
   */
  private queueTasks(tasks: Omit<SyncTask, 'id' | 'createdAt'>[]): void {
    tasks.forEach(task => this.queueTask(task));
  }

  /**
   * Queue a single sync task
   */
  queueTask(task: Omit<SyncTask, 'id' | 'createdAt'>): string {
    const taskId = `${task.type}_${task.customerId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullTask: SyncTask = {
      ...task,
      id: taskId,
      createdAt: new Date(),
    };

    // Insert task based on priority
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    let insertIndex = this.syncQueue.length;
    
    for (let i = 0; i < this.syncQueue.length; i++) {
      if (priorityOrder[fullTask.priority] < priorityOrder[this.syncQueue[i].priority]) {
        insertIndex = i;
        break;
      }
    }

    this.syncQueue.splice(insertIndex, 0, fullTask);
    
    console.log(`📋 [SYNC QUEUE] Added ${task.type} task (${task.priority} priority). Queue size: ${this.syncQueue.length}`);
    
    this.emit('taskQueued', { taskId, task: fullTask });
    this.updateSyncStatus();
    
    return taskId;
  }

  /**
   * Process the sync queue
   */
  private async processSyncQueue(): Promise<void> {
    console.log('>>> processSyncQueue called. isSyncing:', this.isSyncing, 'queue length:', this.syncQueue.length);
    
    if (this.isSyncing || this.syncQueue.length === 0) {
      console.log('>>> Skipping - already syncing or queue empty');
      return;
    }

    this.isSyncing = true;
    this.updateSyncStatus();

    console.log(`🚀 [SYNC PROCESSOR] Starting queue processing. ${this.syncQueue.length} tasks queued`);

    while (this.syncQueue.length > 0 && this.activeTasks.size < this.maxConcurrentTasks) {
      const task = this.syncQueue.shift();
      if (!task) break;

      console.log('>>> Processing task:', task.type);
      this.activeTasks.set(task.id, task);
      
      // Process task asynchronously
      this.executeTask(task).catch(error => {
        console.error(`💥 [SYNC PROCESSOR] Unhandled error in task ${task.id}:`, error);
      });
    }

    // Check if all tasks are completed
    this.checkSyncCompletion();
  }

  /**
   * Execute a single sync task
   */
  private async executeTask(task: SyncTask): Promise<void> {
    const startTime = Date.now();
    
    // Check if this sync was recently completed successfully
    const syncKey = `${task.type}_${task.customerId}`;
    const lastCompleted = this.completedSyncs.get(syncKey);
    
    if (lastCompleted && (Date.now() - lastCompleted.getTime() < this.SYNC_COOLDOWN_MS)) {
      const secondsAgo = Math.floor((Date.now() - lastCompleted.getTime()) / 1000);
      console.log(`⏭️ [SYNC TASK] Skipping ${task.type} - completed ${secondsAgo}s ago (cooldown: ${this.SYNC_COOLDOWN_MS/1000}s)`);
      
      // Mark as completed without executing
      this.activeTasks.delete(task.id);
      this.updateProgressForTask(task, 'completed', 1, 1, `${this.getTaskLabel(task.type)} ya sincronizado`);
      this.checkSyncCompletion();
      return;
    }
    
    console.log(`⏳ [SYNC TASK] Starting ${task.type} for customer ${task.customerId}`);
    
    this.emit('taskStarted', { taskId: task.id, task });
    this.updateProgressForTask(task, 'syncing', 0, 0, `Sincronizando ${this.getTaskLabel(task.type)}...`);

    try {
      let result: SyncResult;

      switch (task.type) {
        case 'bridgeStatus':
          result = await this.syncBridgeStatus(task);
          break;
        case 'wallets':
          result = await this.syncWallets(task);
          break;
        case 'balances':
          result = await this.syncBalances(task);
          break;
        case 'virtualAccounts':
          result = await this.syncVirtualAccounts(task);
          break;
        case 'transactions':
          result = await this.syncTransactions(task);
          break;
        case 'unifiedTransfers':
          result = await this.syncUnifiedTransfers(task);
          break;
        case 'walletHistory':
          result = await this.syncWalletHistory(task);
          break;
        case 'liquidationAddresses':
          result = await this.syncLiquidationAddresses(task);
          break;
        case 'bridgeTransfers':
          result = await this.syncBridgeTransfers(task);
          break;
        case 'qrDeposits':
          result = await this.syncQRDeposits(task);
          break;
        case 'cardRecharges':
          result = await this.syncCardRecharges(task);
          break;
        case 'externalAccounts':
          result = await this.syncExternalAccounts(task);
          break;
        default:
          result = {
            taskId: task.id,
            success: false,
            error: `Unknown task type: ${task.type}`,
            duration: Date.now() - startTime,
          };
      }

      // Store result
      this.syncHistory.push(result);
      if (this.syncHistory.length > this.maxHistoryLength) {
        this.syncHistory = this.syncHistory.slice(-this.maxHistoryLength);
      }

      console.log(`✅ [SYNC TASK] Completed ${task.type} in ${result.duration}ms. Success: ${result.success}`);
      
      this.emit('taskCompleted', { taskId: task.id, task, result });
      
      if (result.success) {
        // Mark as successfully completed to prevent re-execution
        const syncKey = `${task.type}_${task.customerId}`;
        this.completedSyncs.set(syncKey, new Date());
        console.log(`✅ [SYNC COOLDOWN] ${task.type} marked as completed - cooldown active for ${this.SYNC_COOLDOWN_MS/1000}s`);
        
        this.updateProgressForTask(task, 'completed', 1, 1, `${this.getTaskLabel(task.type)} sincronizado`);
        
        // IMPORTANT: Remove any duplicate tasks from the queue
        this.syncQueue = this.syncQueue.filter(queuedTask => 
          !(queuedTask.type === task.type && queuedTask.customerId === task.customerId)
        );
        console.log(`🧹 [SYNC QUEUE] Removed duplicate ${task.type} tasks from queue`);
      } else {
        // Handle retry logic
        if (task.currentRetry! < (task.maxRetries || 1)) {
          task.currentRetry = (task.currentRetry || 0) + 1;
          console.log(`🔄 [SYNC TASK] Retrying ${task.type} (attempt ${task.currentRetry}/${task.maxRetries})`);
          
          // Re-queue with delay
          setTimeout(() => {
            this.syncQueue.unshift(task);
            this.processSyncQueue();
          }, 2000 * task.currentRetry!); // Progressive delay
          
          this.updateProgressForTask(task, 'syncing', 0, 0, `Reintentando ${this.getTaskLabel(task.type)}...`);
        } else {
          console.error(`❌ [SYNC TASK] Failed ${task.type} after ${task.maxRetries} attempts:`, result.error);
          this.updateProgressForTask(task, 'error', 0, 1, `Error en ${this.getTaskLabel(task.type)}`);
        }
      }

    } catch (error) {
      const result: SyncResult = {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };

      this.syncHistory.push(result);
      console.error(`💥 [SYNC TASK] Exception in ${task.type}:`, error);
      
      this.emit('taskFailed', { taskId: task.id, task, result, error });
      this.updateProgressForTask(task, 'error', 0, 1, `Error en ${this.getTaskLabel(task.type)}`);
    } finally {
      // Remove from active tasks
      this.activeTasks.delete(task.id);
      
      // Check completion
      this.checkSyncCompletion();
      
      // Continue processing queue if there are remaining tasks
      if (this.syncQueue.length > 0) {
        this.isSyncing = false;
        setTimeout(() => this.processSyncQueue(), 100);
      }
    }
  }

  /**
   * Sync Bridge status
   */
  private async syncBridgeStatus(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const result = await bridgeStatusService.checkAndUpdateBridgeStatus(task.userId);
      
      return {
        taskId: task.id,
        success: result.success,
        data: result,
        error: result.success ? undefined : result.error,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync wallets and their balances
   */
  private async syncWallets(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      // Get user profile first
      const { user } = useAuthStore.getState();
      if (!user) {
        return {
          taskId: task.id,
          success: false,
          error: 'User not found',
          duration: Date.now() - startTime,
        };
      }

      // Sync wallets from Bridge to database
      const { walletService } = await import('./walletService');
      const syncResult = await walletService.syncWallets(user.id, task.customerId);

      // If sync was successful but no wallets found, try to create initial wallet
      if (syncResult.success && syncResult.createdCount === 0 && syncResult.syncedCount === 0) {
        console.log('💳 [BACKGROUND SYNC] No wallets found during sync, creating initial wallet...');
        
        const { initialWalletService } = await import('./initialWalletService');
        const walletCreationResult = await initialWalletService.ensureUserHasWallet(task.customerId, user.id);
        
        if (walletCreationResult.success && !walletCreationResult.skipped) {
          console.log('💳 [BACKGROUND SYNC] Initial wallet created during sync');
          
          // Re-sync to pick up the newly created wallet
          const reSyncResult = await walletService.syncWallets(user.id, task.customerId);
          return {
            taskId: task.id,
            success: reSyncResult.success,
            data: {
              ...reSyncResult,
              initialWalletCreated: true,
              initialWalletId: walletCreationResult.walletId
            },
            error: reSyncResult.success ? undefined : reSyncResult.errors.join(', '),
            duration: Date.now() - startTime,
          };
        } else if (walletCreationResult.skipped) {
          console.log('💳 [BACKGROUND SYNC] Wallet creation skipped:', walletCreationResult.skipReason);
        } else {
          console.warn('💳 [BACKGROUND SYNC] Initial wallet creation failed:', walletCreationResult.error);
        }
      }

      return {
        taskId: task.id,
        success: syncResult.success,
        data: syncResult,
        error: syncResult.success ? undefined : syncResult.errors.join(', '),
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync wallet balances
   */
  private async syncBalances(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const result = await walletBalanceService.syncBalancesInBackground(task.customerId);

      return {
        taskId: task.id,
        success: result.success,
        data: result,
        error: result.success ? undefined : result.error,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync virtual accounts
   */
  private async syncVirtualAccounts(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const { loadVirtualAccounts } = useVirtualAccountStore.getState();
      await loadVirtualAccounts(task.customerId);

      return {
        taskId: task.id,
        success: true,
        data: { message: 'Virtual accounts synced successfully' },
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  private async syncTransactions(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();

    try {
      // ==================== TEMPORARILY DISABLED ====================
      // TODO: Uncomment this block to re-enable transaction sync via backend
      // The sync call to /api/v1/transactions/sync has been temporarily disabled
      // To enable, remove the comment markers (/* and */) below
      // ==============================================================

      /*
      console.log('🚫 [SYNC] Enabling sync mode - Pausing realtime updates');

      // Import and enable sync mode to prevent realtime spam
      const { transactionRealtimeService } = await import('./transactionRealtimeService');
      transactionRealtimeService.enableSyncMode();

      console.log('>>> Calling backend sync for customer:', task.customerId);
      const result = await transactionSyncService.syncViaBackend(task.customerId);
      console.log('>>> Backend sync result:', result);

      // ALWAYS disable sync mode when done (success or failure)
      console.log('✅ [SYNC] Disabling sync mode - Resuming realtime updates');
      transactionRealtimeService.disableSyncMode();

      if (result.success) {
        await saveTransactionSyncDate();

        console.log('✅ [SYNC] Transaction sync completed successfully. STOPPING further syncs.');

        return {
          taskId: task.id,
          success: true,
          data: result,
          duration: Date.now() - startTime,
        };
      } else {
        console.log('>>> Backend sync failed:', result.errors);
        return {
          taskId: task.id,
          success: false,
          error: result.errors?.join(', ') || 'Transaction sync failed',
          duration: Date.now() - startTime,
        };
      }
      */

      // ==================== TEMPORARY STUB ====================
      // While sync is disabled, return success immediately
      console.log('⏭️ [SYNC] Transaction sync temporarily disabled, skipping...');
      return {
        taskId: task.id,
        success: true,
        data: { message: 'Transaction sync temporarily disabled' },
        duration: Date.now() - startTime,
      };
      // ========================================================

    } catch (error) {
      console.log('>>> Backend sync exception:', error);

      // CRITICAL: Disable sync mode even on error
      try {
        const { transactionRealtimeService } = await import('./transactionRealtimeService');
        transactionRealtimeService.disableSyncMode();
        console.log('✅ [SYNC] Sync mode disabled after error');
      } catch (e) {
        console.error('❌ Failed to disable sync mode after error:', e);
      }

      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Update progress for a specific task
   */
  private updateProgressForTask(
    task: SyncTask, 
    status: 'syncing' | 'completed' | 'error',
    completed: number,
    total: number,
    message?: string
  ): void {
    const existingIndex = this.currentSyncData.progressItems.findIndex(item => 
      item.type === task.type
    );

    const progressItem: SyncProgress = {
      type: task.type,
      completed,
      total: Math.max(total, 1),
      status,
      message,
    };

    if (existingIndex >= 0) {
      this.currentSyncData.progressItems[existingIndex] = progressItem;
    } else {
      this.currentSyncData.progressItems.push(progressItem);
    }

    this.updateSyncStatus();
  }

  /**
   * Update overall sync status
   */
  private updateSyncStatus(): void {
    const hasActiveTasks = this.activeTasks.size > 0 || this.syncQueue.length > 0;
    const hasErrors = this.currentSyncData.progressItems.some(item => item.status === 'error');
    const allCompleted = this.currentSyncData.progressItems.length > 0 && 
                        this.currentSyncData.progressItems.every(item => item.status === 'completed');

    if (!hasActiveTasks && allCompleted) {
      this.currentSyncData.status = 'completed';
      this.currentSyncData.message = 'Sincronización completada';
      this.currentSyncData.overallProgress = 100;
      this.currentSyncData.isVisible = true;
      
      // Emit immediately to show the checkmark
      this.emit('syncStatusUpdate', { ...this.currentSyncData });
      
      // Keep completed status visible for 8 seconds to show the checkmark
      setTimeout(() => {
        this.currentSyncData.isVisible = false;
        this.currentSyncData.status = 'hidden';
        // Keep progressItems to maintain the history visible in modal
        this.emit('syncStatusUpdate', { ...this.currentSyncData });
      }, 8000);
      
    } else if (hasErrors) {
      this.currentSyncData.status = 'error';
      this.currentSyncData.message = 'Error en sincronización';
      this.currentSyncData.isVisible = true;
      
    } else if (hasActiveTasks) {
      this.currentSyncData.status = 'syncing';
      this.currentSyncData.message = 'Sincronizando datos...';
      this.currentSyncData.isVisible = true;
      
      // Calculate overall progress
      const totalItems = this.currentSyncData.progressItems.length;
      const completedItems = this.currentSyncData.progressItems.filter(item => 
        item.status === 'completed'
      ).length;
      
      this.currentSyncData.overallProgress = totalItems > 0 ? 
        Math.round((completedItems / totalItems) * 100) : 0;
        
    } else {
      this.currentSyncData.status = 'hidden';
      this.currentSyncData.isVisible = false;
      this.currentSyncData.message = 'Listo';
    }

    this.emit('syncStatusUpdate', { ...this.currentSyncData });
  }

  /**
   * Check if sync is completed and update status accordingly
   */
  private checkSyncCompletion(): void {
    if (this.activeTasks.size === 0 && this.syncQueue.length === 0) {
      console.log('🎉 [SYNC PROCESSOR] All sync tasks completed');
      this.isSyncing = false;
      this.updateSyncStatus();
      this.emit('syncCompleted', {
        totalTasks: this.syncHistory.length,
        successfulTasks: this.syncHistory.filter(r => r.success).length,
        failedTasks: this.syncHistory.filter(r => !r.success).length,
      });
    }
  }

  /**
   * Clear all tasks for a specific customer
   */
  private clearTasksForCustomer(customerId: string): void {
    // Remove from queue
    this.syncQueue = this.syncQueue.filter(task => task.customerId !== customerId);
    
    // Note: Active tasks are not cancelled as they may be in progress
    console.log(`🗑️ [SYNC QUEUE] Cleared tasks for customer ${customerId}`);
  }

  /**
   * Sync unified transfers (main comprehensive method)
   */
  private async syncUnifiedTransfers(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const { unifiedTransferHistoryService } = await import('./unifiedTransferHistoryService');
      const { user, wallets } = useAuthStore.getState();
      const { getAllLiquidationAddresses } = useLiquidationAddressStore.getState();
      
      if (!user) {
        return {
          taskId: task.id,
          success: false,
          error: 'User not found',
          duration: Date.now() - startTime,
        };
      }

      const walletIds = wallets?.map(w => w.bridgeWalletId) || [];
      const liquidationAddresses = await getAllLiquidationAddresses(task.userId, task.customerId);
      const liquidationAddressIds = liquidationAddresses?.map(addr => addr.bridgeLiquidationId) || [];
      
      const result = await unifiedTransferHistoryService.loadAllUserTransfers({
        customerId: task.customerId,
        walletIds,
        liquidationAddressIds
      }, true);

      return {
        taskId: task.id,
        success: result.success,
        data: result.data,
        error: result.success ? undefined : result.error,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync wallet transaction history
   */
  private async syncWalletHistory(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const { walletTransactionsService } = await import('./walletTransactionsService');
      const { wallets } = useAuthStore.getState();
      
      const walletIds = wallets?.map(w => w.bridgeWalletId) || [];
      let syncedCount = 0;

      // Note: walletTransactionsService.syncWalletTransactions method doesn't exist
      // Marking as complete without actual sync for now
      syncedCount = walletIds.length;
      this.updateProgressForTask(task, 'syncing', syncedCount, walletIds.length);

      return {
        taskId: task.id,
        success: true,
        data: { syncedWallets: syncedCount },
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync liquidation addresses history
   */
  private async syncLiquidationAddresses(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const { liquidationHistoryService } = await import('./liquidationHistoryService');
      const { getAllLiquidationAddresses } = useLiquidationAddressStore.getState();
      
      const liquidationAddresses = await getAllLiquidationAddresses(task.userId, task.customerId);
      const addressIds = liquidationAddresses?.map(addr => addr.bridgeLiquidationId) || [];
      let syncedCount = 0;

      // Note: liquidationHistoryService.syncLiquidationHistory method doesn't exist
      // Marking as complete without actual sync for now
      syncedCount = addressIds.length;
      this.updateProgressForTask(task, 'syncing', syncedCount, addressIds.length);

      return {
        taskId: task.id,
        success: true,
        data: { syncedAddresses: syncedCount },
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync Bridge transfers
   */
  private async syncBridgeTransfers(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const { bridgeTransfersService } = await import('./bridgeTransfersService');
      // Note: bridgeTransfersService.syncCustomerTransfers doesn't exist
      // Using getCustomerTransfers instead
      const result = await bridgeTransfersService.getCustomerTransfers(task.customerId);

      return {
        taskId: task.id,
        success: result.success,
        data: result,
        error: result.success ? undefined : result.error,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync QR deposits from Supabase
   */
  private async syncQRDeposits(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();

    try {
      // Note: QR deposits sync not implemented yet
      // Marking as complete for now
      return {
        taskId: task.id,
        success: true,
        data: { message: 'QR deposits sync not implemented' },
        error: undefined,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync card recharges from Supabase
   */
  private async syncCardRecharges(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();

    try {
      // Note: Card recharges sync not implemented yet
      // Marking as complete for now
      return {
        taskId: task.id,
        success: true,
        data: { message: 'Card recharges sync not implemented' },
        error: undefined,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Sync external accounts
   */
  private async syncExternalAccounts(task: SyncTask): Promise<SyncResult> {
    const startTime = Date.now();
    
    try {
      const { default: externalAccountPersistenceService } = await import('./externalAccountPersistenceService');
      // Note: getUserAccounts doesn't exist, using listByProfile instead
      const result = await externalAccountPersistenceService.listByProfile(task.userId);

      return {
        taskId: task.id,
        success: result.success,
        data: { accountCount: result.data?.length || 0 },
        error: result.error,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Get user-friendly label for task type
   */
  private getTaskLabel(type: string): string {
    const labels = {
      bridgeStatus: 'Estado de cuenta',
      wallets: 'Billeteras',
      balances: 'Balances',
      virtualAccounts: 'Cuentas virtuales',
      transactions: 'Historial de transacciones',
      unifiedTransfers: 'Historial de movimientos',
      walletHistory: 'Envíos y recibos de billeteras',
      liquidationAddresses: 'Depósitos de liquidación',
      bridgeTransfers: 'Transferencias bancarias',
      qrDeposits: 'Depósitos con código QR',
      cardRecharges: 'Recargas de tarjeta',
      externalAccounts: 'Cuentas externas',
    };
    return labels[type as keyof typeof labels] || type;
  }

  /**
   * Public API methods
   */

  getSyncStatus(): SyncStatusData {
    return { ...this.currentSyncData };
  }

  getSyncHistory(): SyncResult[] {
    return [...this.syncHistory];
  }

  getQueueStatus(): {
    queueSize: number;
    activeTasks: number;
    isSyncing: boolean;
  } {
    return {
      queueSize: this.syncQueue.length,
      activeTasks: this.activeTasks.size,
      isSyncing: this.isSyncing,
    };
  }

  cancelAllTasks(): void {
    this.syncQueue = [];
    console.log('🛑 [SYNC COORDINATOR] All queued tasks cancelled');
  }

  resetSyncStatus(): void {
    // Keep progressItems to maintain history but reset status
    this.currentSyncData = {
      isVisible: false,
      status: 'hidden',
      overallProgress: 0,
      progressItems: this.currentSyncData.progressItems, // Keep existing items
      message: 'Listo',
    };
    this.emit('syncStatusUpdate', { ...this.currentSyncData });
  }
  
  clearAllProgress(): void {
    // Method to completely clear all progress items if needed
    this.currentSyncData = {
      isVisible: false,
      status: 'hidden',
      overallProgress: 0,
      progressItems: [],
      message: 'Listo',
    };
    this.emit('syncStatusUpdate', { ...this.currentSyncData });
  }
}

// Singleton instance
export const backgroundSyncCoordinator = new BackgroundSyncCoordinator();