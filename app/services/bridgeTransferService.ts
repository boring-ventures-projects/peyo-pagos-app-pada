import { getBridgeConfig } from '../lib/bridge-config';
import { formatAmountDisplay } from '@/app/utils/formatters';

interface BridgeTransferRequest {
  on_behalf_of: string; // Customer ID
  source: {
    payment_rail: 'bridge_wallet';
    currency: 'usdc';
    bridge_wallet_id: string;
  };
  destination: {
    payment_rail: 'ach' | 'iban' | 'clabe';
    currency: 'usd' | 'eur' | 'mxn';
    external_account_id: string;
  };
  amount: string;
}

interface BridgeTransferResponse {
  id: string;
  state: 'pending' | 'processing' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
  on_behalf_of: string;
  source: any;
  destination: any;
  amount: string;
  fees?: {
    amount: string;
    currency: string;
  }[];
}

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()

const generateIdempotencyKey = () => {
  return `transfer-${Date.now()}-${Math.random().toString(36).substring(7)}`;
};

const request = async <T>(endpoint: string, init?: RequestInit): Promise<{ success: boolean; data?: T; error?: string }> => {
  try {
    // Get Bridge configuration from secure backend
    const bridgeConfig = await getBridgeConfig();

    console.log('🌉 Bridge API Request:', {
      endpoint: `${bridgeConfig.apiUrl}${endpoint}`,
      method: init?.method || 'GET',
      headers: init?.headers,
      body: init?.body ? JSON.stringify(JSON.parse(init.body as string), null, 2) : undefined
    });

    const res = await fetch(`${bridgeConfig.apiUrl}${endpoint}`, {
      ...init,
      headers: {
        'Api-Key': bridgeConfig.apiKey,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });

    const body = await res.json().catch(() => ({}));

    console.log('🌉 Bridge API Response:', {
      status: res.status,
      statusText: res.statusText,
      body: JSON.stringify(body, null, 2)
    });

    if (!res.ok) {
      console.error('🚨 Bridge API Error Details:', {
        status: res.status,
        statusText: res.statusText,
        errorCode: body?.code,
        errorMessage: body?.message,
        errorDetails: JSON.stringify(body, null, 2)
      });
      return { success: false, error: body?.message || `HTTP ${res.status}: ${res.statusText}` };
    }
    return { success: true, data: body as T };
  } catch (e) {
    const error = e instanceof Error ? e.message : 'Network error';
    console.error('💥 Bridge API Error:', error);
    return { success: false, error };
  }
};

export const bridgeTransferService = {
  /**
   * Create a transfer from Bridge wallet to external account
   * Used for bank withdrawals (ACH, IBAN, CLABE)
   */
  createTransfer: async (params: {
    customerId: string;
    sourceWalletId: string;
    externalAccountId: string;
    amount: number;
    destinationType: 'us' | 'eu' | 'mx';
  }): Promise<{ success: boolean; data?: BridgeTransferResponse; error?: string }> => {
    try {
      // Map destination types to payment rails and currencies
      const destinationMap = {
        'us': { payment_rail: 'ach' as const, currency: 'usd' as const },
        'eu': { payment_rail: 'iban' as const, currency: 'eur' as const },
        'mx': { payment_rail: 'clabe' as const, currency: 'mxn' as const }
      };

      const destination = destinationMap[params.destinationType];
      if (!destination) {
        return { success: false, error: `Unsupported destination type: ${params.destinationType}` };
      }

      const transferRequest: BridgeTransferRequest = {
        on_behalf_of: params.customerId,
        source: {
          payment_rail: 'bridge_wallet',
          currency: 'usdc',
          bridge_wallet_id: params.sourceWalletId
        },
        destination: {
          payment_rail: destination.payment_rail,
          currency: destination.currency,
          external_account_id: params.externalAccountId
        },
        amount: formatAmountDisplay(params.amount.toString(), destination.currency)
      };

      console.log('🚀 Creating Bridge transfer:', transferRequest);

      const result = await request<BridgeTransferResponse>('/transfers', {
        method: 'POST',
        body: JSON.stringify(transferRequest),
        headers: {
          'Idempotency-Key': generateIdempotencyKey()
        }
      });

      if (result.success) {
        console.log('✅ Transfer created successfully:', result.data?.id);
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('💥 Error creating transfer:', errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  /**
   * Get transfer by ID
   */
  getTransfer: async (transferId: string): Promise<{ success: boolean; data?: BridgeTransferResponse; error?: string }> => {
    return await request<BridgeTransferResponse>(`/transfers/${transferId}`);
  },

  /**
   * List transfers for a customer
   */
  listTransfers: async (customerId: string): Promise<{ success: boolean; data?: BridgeTransferResponse[]; error?: string }> => {
    const result = await request<{ data: BridgeTransferResponse[] }>(`/transfers?on_behalf_of=${customerId}`);
    if (result.success && result.data) {
      return { success: true, data: (result.data as any).data || [] };
    }
    return { success: false, error: result.error };
  }
};

export type { BridgeTransferRequest, BridgeTransferResponse };
export default bridgeTransferService;