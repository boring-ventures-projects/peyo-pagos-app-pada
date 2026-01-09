/**
 * Support Service
 *
 * API client for support system endpoints (FAQs, tickets, messages).
 * Follows the same pattern as backendApiService.ts with retry logic,
 * authentication, and comprehensive error handling.
 */

import { supabase } from './supabaseClient';
import type {
  BackendApiResponse,
  FAQsResponse,
  CreateTicketParams,
  SendMessageParams,
  SupportTicket,
  GetTicketsResponse,
  GetMessagesResponse,
  SupportMessage,
  FAQAnalyticsAction,
} from '../types/SupportTypes';

// ============================================================================
// Constants
// ============================================================================

const BACKEND_API_URL = process.env.EXPO_PUBLIC_BACKEND_API_URL || 'http://localhost:3000';
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

// ============================================================================
// Types
// ============================================================================

interface AuthHeaders {
  'Authorization': string;
  'Content-Type': string;
}

// ============================================================================
// Support Service Class
// ============================================================================

export class SupportService {
  /**
   * Get authentication headers for API requests
   * Uses Supabase session JWT or fallback to dev mode
   */
  private async getAuthHeaders(): Promise<AuthHeaders> {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.warn('⚠️ SupportService: Error getting session:', error.message);
      }

      if (!session) {
        console.log('🔓 SupportService: No session found, using dev mode auth');
        return {
          'Authorization': `Bearer dev-mode-no-auth`,
          'Content-Type': 'application/json',
        };
      }

      return {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      };
    } catch (error) {
      console.error('❌ SupportService: Failed to get auth headers:', error);
      return {
        'Authorization': `Bearer dev-mode-no-auth`,
        'Content-Type': 'application/json',
      };
    }
  }

  /**
   * Generic request method with retry logic and error handling
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<BackendApiResponse<T>> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const headers = await this.getAuthHeaders();
        const url = `${BACKEND_API_URL}${endpoint}`;

        console.log(`📡 SupportService [${attempt}/${MAX_RETRIES}]: ${options.method || 'GET'} ${endpoint}`);

        const response = await fetch(url, {
          ...options,
          headers: { ...headers, ...options.headers },
        });

        const data: BackendApiResponse<T> = await response.json();

        // Handle HTTP errors
        if (!response.ok) {
          console.warn(`⚠️ SupportService: HTTP ${response.status} - ${data.error?.message || 'Unknown error'}`);

          // Don't retry on 4xx errors (client errors)
          if (response.status >= 400 && response.status < 500) {
            if (response.status === 401) {
              console.warn('🔓 SupportService: Unauthorized (401) - continuing in dev mode');
            }

            // Don't retry client errors (except 401 in dev mode)
            if (response.status !== 401) {
              return {
                success: false,
                error: {
                  message: data.error?.message || `Request failed with status ${response.status}`,
                  code: `HTTP_${response.status}`,
                  details: data.error?.details,
                },
              };
            }
          }

          // Retry on 5xx errors (server errors)
          if (response.status >= 500 && attempt < MAX_RETRIES) {
            lastError = new Error(data.error?.message || 'Server error');
            const delay = INITIAL_RETRY_DELAY * Math.pow(2, attempt - 1);
            console.log(`⏳ SupportService: Retrying in ${delay}ms...`);
            await this.sleep(delay);
            continue;
          }

          return {
            success: false,
            error: {
              message: data.error?.message || `Request failed with status ${response.status}`,
              code: `HTTP_${response.status}`,
              details: data.error?.details,
            },
          };
        }

        // Success
        console.log(`✅ SupportService: ${options.method || 'GET'} ${endpoint} succeeded`);
        return data;

      } catch (error) {
        lastError = error as Error;
        console.error(`❌ SupportService [${attempt}/${MAX_RETRIES}]: Network error -`, lastError.message);

        // Retry on network errors
        if (error instanceof TypeError && attempt < MAX_RETRIES) {
          const delay = INITIAL_RETRY_DELAY * Math.pow(2, attempt - 1);
          console.log(`⏳ SupportService: Retrying in ${delay}ms...`);
          await this.sleep(delay);
          continue;
        }

        break;
      }
    }

    // All retries failed
    return {
      success: false,
      error: {
        message: lastError?.message || 'Request failed after retries',
        code: 'NETWORK_ERROR',
      },
    };
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ==========================================================================
  // FAQ Endpoints
  // ==========================================================================

  /**
   * Get all active FAQs grouped by category
   * GET /api/v1/support/faqs
   */
  async getFAQs(): Promise<BackendApiResponse<FAQsResponse>> {
    return this.request<FAQsResponse>('/api/v1/support/faqs', {
      method: 'GET',
    });
  }

  /**
   * Track FAQ analytics (view, helpful, not_helpful)
   * POST /api/v1/support/faqs/track
   *
   * Note: This endpoint might not exist yet in backend.
   * If 404, we can implement it later or track client-side only.
   */
  async trackFAQAnalytics(
    faqId: string,
    action: FAQAnalyticsAction,
    profileId?: string
  ): Promise<BackendApiResponse<any>> {
    return this.request<any>('/api/v1/support/faqs/track', {
      method: 'POST',
      body: JSON.stringify({ faq_id: faqId, action, profile_id: profileId }),
    });
  }

  // ==========================================================================
  // Support Ticket Endpoints
  // ==========================================================================

  /**
   * Get all tickets for a user
   * GET /api/v1/support/tickets?email={email}
   */
  async getTickets(email: string): Promise<BackendApiResponse<GetTicketsResponse>> {
    return this.request<GetTicketsResponse>(`/api/v1/support/tickets?email=${encodeURIComponent(email)}`, {
      method: 'GET',
    });
  }

  /**
   * Create a new support ticket
   * POST /api/v1/support/tickets
   */
  async createTicket(params: CreateTicketParams): Promise<BackendApiResponse<SupportTicket>> {
    return this.request<SupportTicket>('/api/v1/support/tickets', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * Get a specific ticket with details
   * GET /api/v1/support/tickets/[ticketId]?email={email}
   */
  async getTicket(ticketId: string, email: string): Promise<BackendApiResponse<SupportTicket>> {
    return this.request<SupportTicket>(
      `/api/v1/support/tickets/${ticketId}?email=${encodeURIComponent(email)}`,
      { method: 'GET' }
    );
  }

  // ==========================================================================
  // Support Message Endpoints
  // ==========================================================================

  /**
   * Get all messages for a ticket
   * GET /api/v1/support/tickets/[ticketId]/messages?email={email}
   */
  async getMessages(ticketId: string, email: string): Promise<BackendApiResponse<GetMessagesResponse>> {
    return this.request<GetMessagesResponse>(
      `/api/v1/support/tickets/${ticketId}/messages?email=${encodeURIComponent(email)}`,
      { method: 'GET' }
    );
  }

  /**
   * Send a message to a ticket
   * POST /api/v1/support/tickets/[ticketId]/messages
   */
  async sendMessage(
    ticketId: string,
    params: SendMessageParams
  ): Promise<BackendApiResponse<SupportMessage>> {
    return this.request<SupportMessage>(`/api/v1/support/tickets/${ticketId}/messages`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
}

// ============================================================================
// Export Singleton Instance
// ============================================================================

export const supportService = new SupportService();
