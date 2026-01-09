/**
 * Moon Invoice Service
 * Handles Moon payment invoices for funding Moon Reserve
 */

import Constants from 'expo-constants';

export interface MoonInvoice {
  id: string;
  address: string;
  usdAmountOwed: string;
  cryptoAmountOwed: string;
  exchangeRateLockExpiration: number;
  blockchain: string;
  currency: string;
}

export interface MoonInvoiceStatus {
  id: string;
  user_sub: string;
  card_id: string | null;
  payment_status: 'PAID' | 'PENDING' | 'UNDERFUNDED' | 'OVERPAID';
  invoiced_amount: string;
  address: string;
  blockchain: string;
  created_at: string;
}

export interface CreateInvoiceRequest {
  creditPurchaseAmount: number;
  currency: 'USDC' | 'USDT';
  blockchain: 'POLYGON' | 'ETHEREUM';
}

export interface CreateInvoiceResponse {
  success: boolean;
  invoice?: MoonInvoice;
  error?: string;
}

export interface GetInvoicesResponse {
  success: boolean;
  invoices?: MoonInvoiceStatus[];
  pagination?: {
    currentPage: number;
    from: number;
    lastPage: number;
    perPage: number;
    total: number;
  };
  error?: string;
}

export interface CheckInvoiceStatusResponse {
  success: boolean;
  status?: 'PAID' | 'PENDING' | 'UNDERFUNDED' | 'OVERPAID';
  invoice?: MoonInvoiceStatus;
  error?: string;
}

class MoonInvoiceService {
  private baseUrl: string;
  private apiKey: string;

  constructor() {
    // Use staging environment for now
    this.baseUrl = Constants.expoConfig?.extra?.EXPO_PUBLIC_MOON_API_BASE_URL || 
                   process.env.EXPO_PUBLIC_MOON_API_BASE_URL || 
                   'https://stagingapi.paywithmoon.com';
    
    this.apiKey = Constants.expoConfig?.extra?.EXPO_PUBLIC_MOON_API_KEY || 
                  process.env.EXPO_PUBLIC_MOON_API_KEY || 
                  '2067a0e5ca19c95bf304';
  }

  /**
   * Create an invoice for funding Moon Reserve
   */
  async createInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse> {
    try {
      console.log('🌙 Creating Moon invoice:', request);

      const response = await fetch(`${this.baseUrl}/v1/api-gateway/onchain/invoice`, {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Moon invoice creation failed:', response.status, errorText);
        return {
          success: false,
          error: `Failed to create invoice: ${response.status}`,
        };
      }

      const data = await response.json();
      console.log('✅ Moon invoice created:', data.invoice);

      return {
        success: true,
        invoice: data.invoice,
      };
    } catch (error) {
      console.error('❌ Moon invoice creation error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create invoice',
      };
    }
  }

  /**
   * Get list of invoices with their payment status
   */
  async getInvoices(page: number = 1, limit: number = 15, silent: boolean = false): Promise<GetInvoicesResponse> {
    try {
      if (!silent) {
        console.log('🌙 Getting Moon invoices, page:', page);
      }

      const url = new URL(`${this.baseUrl}/v1/api-gateway/onchain/invoice`);
      url.searchParams.append('page', page.toString());
      url.searchParams.append('limit', limit.toString());

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'x-api-key': this.apiKey,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Failed to get invoices:', response.status, errorText);
        return {
          success: false,
          error: `Failed to get invoices: ${response.status}`,
        };
      }

      const data = await response.json();
      if (!silent) {
        console.log(`✅ Retrieved ${data.invoices.length} invoices`);
      }

      return {
        success: true,
        invoices: data.invoices,
        pagination: data.pagination,
      };
    } catch (error) {
      console.error('❌ Get invoices error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get invoices',
      };
    }
  }

  /**
   * Check payment status of a specific invoice
   */
  async checkInvoiceStatus(invoiceId: string): Promise<CheckInvoiceStatusResponse> {
    try {
      console.log('🔍 Checking invoice status for ID:', invoiceId);

      // Search through multiple pages if needed to find the invoice
      let page = 1;
      let maxPages = 5; // Check up to 5 pages
      let foundInvoice: MoonInvoiceStatus | undefined;
      
      while (page <= maxPages && !foundInvoice) {
        console.log(`📄 Searching page ${page} for invoice ${invoiceId}`);
        const result = await this.getInvoices(page, 30, true); // Increase limit to 30 per page, silent mode
        
        if (!result.success || !result.invoices) {
          return {
            success: false,
            error: result.error || 'Failed to get invoices',
          };
        }

        // Log invoice IDs on this page for debugging
        console.log(`📋 Page ${page} invoice IDs:`, result.invoices.map(inv => inv.id));
        
        foundInvoice = result.invoices.find(inv => inv.id === invoiceId) as MoonInvoiceStatus | undefined;
        
        if (!foundInvoice && result.pagination) {
          // Check if there are more pages
          const totalPages = Math.ceil(result.pagination.total / result.pagination.perPage);
          if (page >= totalPages) {
            console.log(`📄 Reached last page (${page}/${totalPages})`);
            break; // No more pages to check
          }
        }
        
        page++;
      }
      
      if (!foundInvoice) {
        console.log('⚠️ Invoice not found after checking multiple pages:', invoiceId);
        return {
          success: false,
          error: 'Invoice not found',
        };
      }

      console.log(`✅ Found invoice ${invoiceId} with status: ${foundInvoice.payment_status}`);

      return {
        success: true,
        status: foundInvoice.payment_status,
        invoice: foundInvoice,
      };
    } catch (error) {
      console.error('❌ Check invoice status error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to check invoice status',
      };
    }
  }

  /**
   * Poll invoice status until paid or timeout
   */
  async waitForPayment(
    invoiceId: string, 
    timeoutMs: number = 300000, // 5 minutes default
    pollIntervalMs: number = 5000 // Check every 5 seconds
  ): Promise<CheckInvoiceStatusResponse> {
    const startTime = Date.now();
    
    console.log('⏳ Waiting for invoice payment:', invoiceId);

    while (Date.now() - startTime < timeoutMs) {
      const result = await this.checkInvoiceStatus(invoiceId);
      
      if (result.success && result.status === 'PAID') {
        console.log('💰 Invoice paid successfully!');
        return result;
      }

      if (result.success && result.status === 'OVERPAID') {
        console.log('💰 Invoice overpaid!');
        return result;
      }

      // Wait before next check
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    }

    console.log('⏱️ Payment wait timeout');
    return {
      success: false,
      error: 'Payment timeout - invoice not paid within time limit',
    };
  }

  /**
   * Get payment address for manual payment display
   */
  formatPaymentInstructions(invoice: MoonInvoice): {
    address: string;
    amount: string;
    currency: string;
    blockchain: string;
    expiresAt: Date;
  } {
    return {
      address: invoice.address,
      amount: invoice.cryptoAmountOwed,
      currency: invoice.currency,
      blockchain: invoice.blockchain,
      expiresAt: new Date(invoice.exchangeRateLockExpiration),
    };
  }

  /**
   * Check if invoice is expired
   */
  isInvoiceExpired(invoice: MoonInvoice): boolean {
    return Date.now() > invoice.exchangeRateLockExpiration;
  }
}

// Export singleton instance
export const moonInvoiceService = new MoonInvoiceService();