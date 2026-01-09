/**
 * @deprecated This service makes direct calls to Supabase for external account persistence.
 *
 * Use `backendExternalAccountService.ts` instead, which calls the backend API.
 * The backend handles both Bridge integration and database persistence in a single operation.
 *
 * Related files:
 * - app/services/backendExternalAccountService.ts (NEW - use this)
 * - app/store/withdrawalStore.ts (refactored to use backend)
 * - app/(private)/withdraw/add-bank-account.tsx (refactored to use backend)
 *
 * Migration completed: 2025-10-29
 */

import { supabase } from './supabaseClient';
import * as Crypto from 'expo-crypto';

export interface ExternalAccountRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  profile_id: string;
  customer_id: string;
  bridge_external_account_id: string;
  account_type: 'us' | 'iban' | 'sepa' | 'clabe' | 'swift';
  currency: string;
  bank_name?: string;
  account_owner_name?: string;
  account_owner_type?: 'individual' | 'business';
  first_name?: string;
  last_name?: string;
  business_name?: string;
  last_4?: string;
  routing_number?: string;
  checking_or_savings?: 'checking' | 'savings';
  iban?: string;
  bic?: string;
  iban_country?: string;
  clabe_number?: string;
  // SWIFT fields (if ever used)
  swift_account_number?: string;
  swift_bic?: string;
  swift_country?: string;
  street_line_1?: string;
  street_line_2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  active?: boolean;
  beneficiary_address_valid?: boolean;
  bridge_created_at?: string;
  bridge_updated_at?: string;
  bridge_raw_data?: any;
}

export const externalAccountPersistenceService = {
  saveExternalAccount: async (
    record: Omit<ExternalAccountRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<{ success: boolean; data?: ExternalAccountRecord; error?: string }> => {
    try {
      const now = new Date().toISOString();
      const generateUUID = () => {
        return Crypto.randomUUID();
      };
      const payload = {
        id: generateUUID(), // Generate UUID for primary key
        ...record,
        createdAt: now,
        updatedAt: now,
      };
      const { data, error } = await supabase
        .from('external_accounts')
        .insert([payload])
        .select()
        .single();
      if (error) return { success: false, error: error.message };
      return { success: true, data: data as ExternalAccountRecord };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
    }
  },

  listByProfile: async (profileId: string): Promise<{ success: boolean; data?: ExternalAccountRecord[]; error?: string }> => {
    try {
      const { data, error } = await supabase
        .from('external_accounts')
        .select('*')
        .eq('profile_id', profileId)
        .order('createdAt', { ascending: false });
      if (error) return { success: false, error: error.message };
      return { success: true, data: (data || []) as ExternalAccountRecord[] };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
    }
  },

  upsertExternalAccount: async (
    record: Omit<ExternalAccountRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<{ success: boolean; data?: ExternalAccountRecord; error?: string }> => {
    try {
      const now = new Date().toISOString();
      const payload = {
        ...record,
        updatedAt: now,
      } as any;
      // If the row doesn't exist, set createdAt as well
      if (!('createdAt' in payload)) {
        payload.createdAt = now;
      }

      const { data, error } = await supabase
        .from('external_accounts')
        .upsert(payload, { onConflict: 'bridge_external_account_id' })
        .select()
        .single();
      if (error) return { success: false, error: error.message };
      return { success: true, data: data as ExternalAccountRecord };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
    }
  },

  upsertMany: async (
    records: Array<Omit<ExternalAccountRecord, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<{ success: boolean; count?: number; error?: string }> => {
    try {
      if (!records.length) return { success: true, count: 0 };
      const now = new Date().toISOString();
      const generateUUID = () => {
        return Crypto.randomUUID();
      };
      const payload = records.map(r => ({
        id: generateUUID(), // Generate UUID for each record
        ...r,
        updatedAt: now,
        createdAt: now,
      }));
      const { data, error } = await supabase
        .from('external_accounts')
        .upsert(payload, { onConflict: 'bridge_external_account_id' })
        .select();
      if (error) return { success: false, error: error.message };
      return { success: true, count: Array.isArray(data) ? data.length : 0 };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
    }
  },
};

export default externalAccountPersistenceService;


