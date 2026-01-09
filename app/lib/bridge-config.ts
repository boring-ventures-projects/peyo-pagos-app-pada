import Constants from "expo-constants";

/**
 * Bridge Configuration Interface
 */
export interface BridgeConfig {
  apiUrl: string;
  apiKey: string;
}

/**
 * Cache for Bridge configuration
 * This prevents making repeated calls to the edge function
 */
let bridgeConfigCache: BridgeConfig | null = null;
let configFetchPromise: Promise<BridgeConfig> | null = null;

/**
 * Gets Bridge API configuration from Supabase Edge Function
 *
 * This function securely retrieves the Bridge API key from the backend
 * instead of exposing it in the mobile app's environment variables.
 *
 * @returns Promise<BridgeConfig> - Bridge API URL and key
 * @throws Error if authentication fails or config cannot be retrieved
 */
export async function getBridgeConfig(): Promise<BridgeConfig> {
  // Return cached config if available
  if (bridgeConfigCache) {
    return bridgeConfigCache;
  }

  // If a fetch is already in progress, wait for it
  if (configFetchPromise) {
    return configFetchPromise;
  }

  // Start new fetch
  configFetchPromise = (async () => {
    try {
      // Get Supabase URL and service role key
      const supabaseUrl = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL;
      const supabaseServiceRoleKey = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl) {
        throw new Error("Supabase URL not configured");
      }

      if (!supabaseServiceRoleKey) {
        throw new Error("Supabase service role key not configured");
      }

      // Call edge function with service role key
      const response = await fetch(
        `${supabaseUrl}/functions/v1/get-bridge-config`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseServiceRoleKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Failed to get Bridge configuration:", errorText);
        throw new Error(`Failed to get Bridge configuration: ${response.status} ${response.statusText}`);
      }

      const config = await response.json() as BridgeConfig;

      // Validate config
      if (!config.apiUrl || !config.apiKey) {
        throw new Error("Invalid Bridge configuration received");
      }

      // Cache the config
      bridgeConfigCache = config;

      console.log("✅ Bridge configuration loaded successfully");

      return config;
    } catch (error) {
      console.error("Error getting Bridge config:", error);

      // Clear the promise so it can be retried
      configFetchPromise = null;

      throw error;
    }
  })();

  return configFetchPromise;
}

/**
 * Clears the cached Bridge configuration
 * Use this when you need to force a refresh (e.g., after logout)
 */
export function clearBridgeConfig(): void {
  bridgeConfigCache = null;
  configFetchPromise = null;
  console.log("🔄 Bridge configuration cache cleared");
}

/**
 * Gets the Bridge API URL synchronously from cache
 * @returns string | null - Cached API URL or null if not loaded
 */
export function getBridgeApiUrlSync(): string | null {
  return bridgeConfigCache?.apiUrl || null;
}

/**
 * Gets the Bridge API key synchronously from cache
 * @returns string | null - Cached API key or null if not loaded
 */
export function getBridgeApiKeySync(): string | null {
  return bridgeConfigCache?.apiKey || null;
}

/**
 * Checks if Bridge config is loaded in cache
 */
export function isBridgeConfigLoaded(): boolean {
  return bridgeConfigCache !== null;
}
