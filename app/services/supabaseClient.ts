import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import "react-native-url-polyfill/auto";

// En producción, las variables vienen solo de Constants.expoConfig.extra
// process.env NO funciona en builds de producción
const supabaseUrl = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Crear el cliente de Supabase con validación
let supabase: SupabaseClient;

if (!supabaseUrl || !supabaseAnonKey) {
  const errorMessage = `Supabase configuration missing! 
    URL: ${supabaseUrl ? 'Found' : 'MISSING'} 
    Key: ${supabaseAnonKey ? 'Found' : 'MISSING'}
    Config exists: ${Constants.expoConfig ? 'Yes' : 'No'}
    Extra exists: ${Constants.expoConfig?.extra ? 'Yes' : 'No'}`;
  
  console.error(errorMessage);
  
  // En lugar de continuar con valores vacíos, usar valores dummy para evitar crash
  // Esto permitirá que la app al menos arranque y muestre un error manejable
  const FALLBACK_URL = "https://placeholder.supabase.co";
  const FALLBACK_KEY = "placeholder.key";
  
  supabase = createClient(FALLBACK_URL, FALLBACK_KEY, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
} else {
  supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

export { supabase };
export default supabase;
