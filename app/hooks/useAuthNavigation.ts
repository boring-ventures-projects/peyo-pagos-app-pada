import { create } from 'zustand';

/**
 * 🔐 Auth Navigation Store
 *
 * Este store se utiliza para manejar la navegación a pantallas de autenticación
 * desde servicios que no tienen acceso directo al router de Expo.
 *
 * **Problema que resuelve:**
 * - Expo Router solo funciona en componentes React
 * - Los servicios (appAuthenticationService, biometricService) son singletons
 * - No pueden usar `router.push()` directamente
 *
 * **Solución:**
 * - Servicios disparan eventos a través de este store
 * - Componentes React escuchan y ejecutan la navegación
 */

interface AuthNavigationState {
  /**
   * Indica si se debe navegar a la pantalla de PIN
   */
  shouldNavigateToPin: boolean;

  /**
   * Razón por la que se requiere autenticación (para logs/debugging)
   */
  navigationReason: string;

  /**
   * Trigger navegación a PIN desde un servicio
   * @param reason - Descripción de por qué se requiere el PIN
   */
  triggerPinNavigation: (reason: string) => void;

  /**
   * Limpiar el estado de navegación después de navegar
   */
  clearPinNavigation: () => void;
}

export const useAuthNavigationStore = create<AuthNavigationState>((set) => ({
  shouldNavigateToPin: false,
  navigationReason: '',

  triggerPinNavigation: (reason: string) => {
    console.log('🔐 [AuthNavigationStore] Triggering PIN navigation:', reason);
    set({ shouldNavigateToPin: true, navigationReason: reason });
  },

  clearPinNavigation: () => {
    console.log('🔐 [AuthNavigationStore] Clearing PIN navigation state');
    set({ shouldNavigateToPin: false, navigationReason: '' });
  },
}));
