/**
 * @deprecated This service makes direct calls to Bridge.xyz API.
 *
 * Use `backendExternalAccountService.ts` instead, which calls the backend API.
 * The backend handles Bridge integration, SPEI endorsement, and database persistence.
 *
 * Related files:
 * - app/services/backendExternalAccountService.ts (NEW - use this)
 * - app/store/withdrawalStore.ts (refactored to use backend)
 * - app/(private)/withdraw/add-bank-account.tsx (refactored to use backend)
 *
 * Migration completed: 2025-10-29
 */

import Constants from 'expo-constants';

interface BridgeExternalAccountUS {
  id: string;
  account_type: 'us';
  currency: 'usd' | 'eur' | 'mxn' | 'brl';
  customer_id: string;
  account_owner_name?: string;
  bank_name?: string;
  last_4?: string;
  active?: boolean;
  beneficiary_address_valid?: boolean;
  account?: {
    last_4?: string;
    routing_number?: string;
    checking_or_savings?: 'checking' | 'savings';
  };
  created_at?: string;
  updated_at?: string;
}

interface BridgeExternalAccountIBAN extends Omit<BridgeExternalAccountUS, 'account_type' | 'account'> {
  account_type: 'iban' | 'sepa';
  iban?: {
    account_number?: string; // IBAN
    bic?: string;
    country?: string; // ISO
  };
}

interface BridgeExternalAccountCLABE extends Omit<BridgeExternalAccountUS, 'account_type' | 'account'> {
  account_type: 'clabe';
  clabe?: {
    account_number?: string; // 18-digit CLABE number
  };
}

export type BridgeExternalAccount = BridgeExternalAccountUS | BridgeExternalAccountIBAN | BridgeExternalAccountCLABE;

type CreateUSParams = {
  customerId: string;
  currency: 'usd';
  bankName: string;
  accountOwnerName: string;
  accountNumber: string;
  routingNumber: string;
  checkingOrSavings: 'checking' | 'savings';
  accountName?: string;
  firstName?: string;
  lastName?: string;
  accountOwnerType?: 'individual' | 'business';
  businessName?: string;
  address?: {
    street_line_1?: string;
    street_line_2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
  };
};

type CreateEUParams = {
  customerId: string;
  currency: 'eur';
  bankName?: string;
  accountOwnerName: string;
  iban: string;
  bic?: string;
  country: string; // ISO 3166-1 alpha-3 country code (e.g., 'IRL', 'ESP', 'FRA')
  accountOwnerType: 'individual' | 'business';
  accountName?: string;
  firstName?: string;
  lastName?: string;
  businessName?: string;
  address?: {
    street_line_1?: string;
    street_line_2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
  };
};
type CreateMXParams = {
  customerId: string;
  currency: 'mxn';
  bankName: string;
  accountOwnerName: string;
  clabeAccountNumber: string; // 18-digit CLABE number
  accountOwnerType?: 'individual' | 'business';
  accountName?: string;
  firstName?: string;
  lastName?: string;
  businessName?: string;
  address?: {
    street_line_1?: string;
    street_line_2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
  };
};

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()
import { getBridgeConfig } from '../lib/bridge-config';

const request = async <T>(endpoint: string, init?: RequestInit): Promise<{ success: boolean; data?: T; error?: string; fullErrorResponse?: any }> => {
  try {
    const bridgeConfig = await getBridgeConfig();
    const res = await fetch(`${bridgeConfig.apiUrl}${endpoint}`, {
      ...init,
      headers: {
        'Api-Key': bridgeConfig.apiKey,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      // Log the full error response for debugging
      console.error('🚨 Bridge API Full Error Response:', {
        status: res.status,
        statusText: res.statusText,
        body: body,
        endpoint: endpoint
      });
      
      return { 
        success: false, 
        error: body?.message || `HTTP ${res.status}`,
        fullErrorResponse: body  // Include full error response for detailed error handling
      };
    }
    return { success: true, data: body as T };
  } catch (e) {
    console.error('🚨 Bridge API Network Error:', e);
    return { success: false, error: e instanceof Error ? e.message : 'Network error' };
  }
};

export const externalAccountService = {
  // GET /customers/{customerID}/external_accounts
  listExternalAccounts: async (customerId: string): Promise<{ success: boolean; data?: BridgeExternalAccount[]; error?: string; fullErrorResponse?: any }> => {
    const res = await request<{ data: BridgeExternalAccount[] }>(`/customers/${customerId}/external_accounts`, { method: 'GET' });
    if (!res.success) return { success: false, error: res.error, fullErrorResponse: res.fullErrorResponse };
    const data = Array.isArray((res.data as any)?.data) ? (res.data as any).data : ([] as BridgeExternalAccount[]);
    return { success: true, data };
  },

  // POST /customers/{customerID}/external_accounts (US)
  createUSExternalAccount: async (params: CreateUSParams): Promise<{ success: boolean; data?: BridgeExternalAccount; error?: string; fullErrorResponse?: any }> => {
    const body = {
      type: 'raw',
      currency: params.currency,
      account_type: 'us',
      bank_name: params.bankName,
      account_owner_name: params.accountOwnerName,
      active: true,
      ...(params.accountName && { account_name: params.accountName }),
      ...(params.firstName && { first_name: params.firstName }),
      ...(params.lastName && { last_name: params.lastName }),
      account: {
        account_number: params.accountNumber,
        routing_number: params.routingNumber,
        checking_or_savings: params.checkingOrSavings,
      },
      ...(params.address && { address: params.address }),
    };
    const res = await request<BridgeExternalAccount>(`/customers/${params.customerId}/external_accounts`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': `ea-us-${params.customerId}-${Date.now()}` },
    });
    if (!res.success) return { success: false, error: res.error, fullErrorResponse: res.fullErrorResponse };
    return { success: true, data: res.data };
  },

  // POST /customers/{customerID}/external_accounts (EU/IBAN)
  createEUExternalAccount: async (params: CreateEUParams): Promise<{ success: boolean; data?: BridgeExternalAccount; error?: string; fullErrorResponse?: any }> => {
    const body = {
      account_type: 'iban',
      currency: params.currency,
      bank_name: params.bankName || '',
      account_owner_name: params.accountOwnerName,
      account_owner_type: params.accountOwnerType,
      first_name: params.firstName || '',
      last_name: params.lastName || '',
      ...(params.accountOwnerType === 'business' && { business_name: params.businessName }),
      iban: {
        account_number: params.iban,
        bic: params.bic || '',
        country: params.country,
      },
      ...(params.address && { address: params.address }),
    };
    const res = await request<BridgeExternalAccount>(`/customers/${params.customerId}/external_accounts`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': `ea-eu-${params.customerId}-${Date.now()}` },
    });
    if (!res.success) return { success: false, error: res.error, fullErrorResponse: res.fullErrorResponse };
    return { success: true, data: res.data };
  },

  // POST /customers/{customerID}/external_accounts (MX/CLABE)
  createMXExternalAccount: async (params: CreateMXParams): Promise<{ success: boolean; data?: BridgeExternalAccount; error?: string; fullErrorResponse?: any }> => {
    const body = {
      account_type: 'clabe',
      currency: params.currency,
      bank_name: params.bankName,
      account_owner_name: params.accountOwnerName,
      ...(params.accountOwnerType && { account_owner_type: params.accountOwnerType }),
      ...(params.firstName && { first_name: params.firstName }),
      ...(params.lastName && { last_name: params.lastName }),
      ...(params.accountOwnerType === 'business' && params.businessName && { business_name: params.businessName }),
      clabe: {
        account_number: params.clabeAccountNumber,
      },
      ...(params.address && { address: params.address }),
    };
    const res = await request<BridgeExternalAccount>(`/customers/${params.customerId}/external_accounts`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': `ea-mx-${params.customerId}-${Date.now()}` },
    });
    if (!res.success) return { success: false, error: res.error, fullErrorResponse: res.fullErrorResponse };
    return { success: true, data: res.data };
  },
  
  // Sync all external accounts from Bridge to Supabase for a given customer/profile
  syncExternalAccounts: async (
    customerId: string,
    profileId: string
  ): Promise<{ success: boolean; count?: number; error?: string }> => {
    try {
      const { default: externalAccountPersistenceService } = await import('./externalAccountPersistenceService');
      const list = await externalAccountService.listExternalAccounts(customerId);
      if (!list.success || !list.data) {
        return { success: false, error: list.error || 'Failed to list external accounts' };
      }
      const records = list.data.map((ea: any) => ({
        profile_id: profileId,
        customer_id: customerId,
        bridge_external_account_id: ea.id,
        account_type: ea.account_type,
        currency: ea.currency,
        bank_name: ea.bank_name,
        account_owner_name: ea.account_owner_name,
        account_owner_type: ea.account_owner_type,
        first_name: ea.first_name,
        last_name: ea.last_name,
        business_name: ea.business_name,
        last_4: ea.last_4 || ea.account?.last_4 || ea.iban?.last_4,
        routing_number: ea.account?.routing_number,
        checking_or_savings: ea.account?.checking_or_savings,
        iban: ea.iban?.account_number,
        bic: ea.iban?.bic,
        iban_country: ea.iban?.country,
        clabe_number: ea.clabe?.account_number || (ea.account_type === 'clabe' ? ea.account?.account_number : undefined),
        // SWIFT fields if present (not typical for US/EU basic flows)
        swift_account_number: ea.swift?.account?.account_number,
        swift_bic: ea.swift?.account?.bic,
        swift_country: ea.swift?.account?.country,
        // Address (beneficiary)
        street_line_1: ea.address?.street_line_1,
        street_line_2: ea.address?.street_line_2,
        city: ea.address?.city,
        state: ea.address?.state,
        postal_code: ea.address?.postal_code,
        country: ea.address?.country,
        active: ea.active ?? true,
        beneficiary_address_valid: ea.beneficiary_address_valid ?? null,
        bridge_created_at: ea.created_at,
        bridge_updated_at: ea.updated_at,
        bridge_raw_data: ea,
      }));
      const res = await externalAccountPersistenceService.upsertMany(records as any);
      if (!res.success) {
        return { success: false, error: res.error };
      }
      return { success: true, count: res.count };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
    }
  },
};

export type { CreateUSParams, CreateEUParams, CreateMXParams };
export default externalAccountService;


