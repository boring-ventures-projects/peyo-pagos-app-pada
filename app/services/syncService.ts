/**
 * Servicio de sincronización de transacciones
 *
 * Este servicio maneja la sincronización de todas las transacciones del usuario
 * desde las distintas fuentes de Bridge.xyz (customer transfers, wallet history, liquidation drains)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_SYNC_KEY = '@peyo_last_sync_timestamp';

export interface SyncProgress {
  stage: 'starting' | 'syncing_transfers' | 'syncing_wallets' | 'syncing_liquidations' | 'completing' | 'completed' | 'error';
  message: string;
  current?: number;
  total?: number;
  percentage?: number;
}

export interface SyncResult {
  success: boolean;
  stats?: {
    transfersProcessed: number;
    walletHistoryProcessed: number;
    liquidationDrainsProcessed: number;
    totalSynced: number;
    errors?: string[];
  };
  error?: string;
  duration_ms?: number;
}

type ProgressCallback = (progress: SyncProgress) => void;

class SyncService {
  private progressCallbacks: ProgressCallback[] = [];
  private lastSyncTimestamp: Date | null = null;
  private API_BASE_URL: string;

  constructor() {
    this.API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_API_URL || 'http://192.168.1.12:3000';
    // Cargar timestamp del storage al inicializar
    this.loadLastSyncTimestamp();
  }

  /**
   * Cargar timestamp de última sincronización desde AsyncStorage
   */
  private async loadLastSyncTimestamp(): Promise<void> {
    try {
      const timestamp = await AsyncStorage.getItem(LAST_SYNC_KEY);
      if (timestamp) {
        this.lastSyncTimestamp = new Date(timestamp);
        console.log('[SyncService] Última sincronización:', this.lastSyncTimestamp);
      }
    } catch (error) {
      console.error('[SyncService] Error loading last sync timestamp:', error);
    }
  }

  /**
   * Guardar timestamp de sincronización en AsyncStorage
   */
  private async saveLastSyncTimestamp(): Promise<void> {
    try {
      const timestamp = new Date();
      this.lastSyncTimestamp = timestamp;
      await AsyncStorage.setItem(LAST_SYNC_KEY, timestamp.toISOString());
      console.log('[SyncService] Timestamp guardado:', timestamp);
    } catch (error) {
      console.error('[SyncService] Error saving last sync timestamp:', error);
    }
  }

  /**
   * Registrar callback para recibir actualizaciones de progreso
   */
  onProgress(callback: ProgressCallback): () => void {
    this.progressCallbacks.push(callback);

    // Retornar función para cancelar suscripción
    return () => {
      const index = this.progressCallbacks.indexOf(callback);
      if (index > -1) {
        this.progressCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Notificar progreso a todos los callbacks registrados
   */
  private notifyProgress(progress: SyncProgress) {
    this.progressCallbacks.forEach(callback => {
      try {
        callback(progress);
      } catch (error) {
        console.error('[SyncService] Error in progress callback:', error);
      }
    });
  }

  /**
   * Verificar si es necesario sincronizar (basado en caché de 1 hora)
   */
  async shouldSync(force: boolean = false): Promise<boolean> {
    if (force) return true;

    // Asegurar que se ha cargado el timestamp
    if (!this.lastSyncTimestamp) {
      await this.loadLastSyncTimestamp();
    }

    if (!this.lastSyncTimestamp) return true;

    const now = new Date();
    const diffMs = now.getTime() - this.lastSyncTimestamp.getTime();
    const CACHE_VALIDITY_MS = 60 * 60 * 1000; // 1 hora

    return diffMs >= CACHE_VALIDITY_MS;
  }

  /**
   * Obtener timestamp de última sincronización
   */
  async getLastSyncTimestamp(): Promise<Date | null> {
    if (!this.lastSyncTimestamp) {
      await this.loadLastSyncTimestamp();
    }
    return this.lastSyncTimestamp;
  }

  /**
   * Sincronizar todas las transacciones del usuario
   *
   * @param profileId - ID del perfil del usuario
   * @param forceRefresh - Forzar sincronización aunque la caché sea válida
   * @returns Resultado de la sincronización con estadísticas
   */
  async syncAllTransactions(profileId: string, forceRefresh: boolean = false): Promise<SyncResult> {
    const startTime = Date.now();
    let progressSimulator: ReturnType<typeof setInterval> | null = null;

    try {
      // Verificar si es necesario sincronizar
      const needsSync = await this.shouldSync(forceRefresh);
      if (!needsSync) {
        console.log('[SyncService] Datos frescos, saltando sincronización');
        return {
          success: true,
          stats: {
            transfersProcessed: 0,
            walletHistoryProcessed: 0,
            liquidationDrainsProcessed: 0,
            totalSynced: 0,
          },
          duration_ms: Date.now() - startTime,
        };
      }

      console.log('[SyncService] Iniciando sincronización completa...');

      // STEP 1: Inicio (0%)
      this.notifyProgress({
        stage: 'starting',
        message: 'Iniciando sincronización...',
        percentage: 0,
      });

      await this.delay(300);

      // STEP 2: Preparando (15%)
      this.notifyProgress({
        stage: 'starting',
        message: 'Preparando sincronización...',
        percentage: 15,
      });

      await this.delay(200);

      // STEP 3: Sincronizando transferencias (25%)
      this.notifyProgress({
        stage: 'syncing_transfers',
        message: 'Sincronizando transferencias...',
        percentage: 25,
      });

      // Llamar al endpoint de sincronización del backend
      const url = `${this.API_BASE_URL}/api/v1/transactions/sync`;

      // Simular progreso durante la llamada al backend
      let currentProgress = 25;
      progressSimulator = setInterval(() => {
        if (currentProgress < 85) {
          currentProgress += 5;

          // Mensajes dinámicos según el progreso
          let message = 'Sincronizando transferencias...';
          let stage: SyncProgress['stage'] = 'syncing_transfers';

          if (currentProgress >= 40 && currentProgress < 60) {
            message = 'Procesando historial de billeteras...';
            stage = 'syncing_wallets';
          } else if (currentProgress >= 60 && currentProgress < 80) {
            message = 'Sincronizando depósitos...';
            stage = 'syncing_liquidations';
          } else if (currentProgress >= 80) {
            message = 'Finalizando sincronización...';
            stage = 'completing';
          }

          this.notifyProgress({
            stage,
            message,
            percentage: currentProgress,
          });
        }
      }, 400); // Actualizar cada 400ms

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          profile_id: profileId,
        }),
      });

      // Detener simulador de progreso
      if (progressSimulator) {
        clearInterval(progressSimulator);
        progressSimulator = null;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Sync failed');
      }

      // STEP 4: Completando (95%)
      this.notifyProgress({
        stage: 'completing',
        message: 'Procesando datos...',
        percentage: 95,
      });

      await this.delay(300);

      // Guardar timestamp de última sincronización
      await this.saveLastSyncTimestamp();

      // STEP 5: Completado (100%)
      this.notifyProgress({
        stage: 'completed',
        message: `${result.data.stats.totalSynced} transacciones actualizadas`,
        percentage: 100,
      });

      const duration = Date.now() - startTime;
      console.log(`[SyncService] Sincronización completada en ${duration}ms:`, result.data.stats);

      return {
        success: true,
        stats: result.data.stats,
        duration_ms: duration,
      };

    } catch (error: any) {
      console.error('[SyncService] Error durante sincronización:', error);

      // Detener simulador de progreso si está activo
      if (progressSimulator) {
        clearInterval(progressSimulator);
        progressSimulator = null;
      }

      this.notifyProgress({
        stage: 'error',
        message: `Error: ${error.message}`,
        percentage: 0,
      });

      return {
        success: false,
        error: error.message || 'Error desconocido',
        duration_ms: Date.now() - startTime,
      };
    }
  }

  /**
   * Helper para agregar delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Limpiar caché de sincronización (fuerza próxima sincronización)
   */
  clearCache() {
    this.lastSyncTimestamp = null;
    console.log('[SyncService] Caché limpiada');
  }
}

// Exportar instancia singleton
export const syncService = new SyncService();

// Exportar tipo para usar en otros módulos
export type { SyncService };
