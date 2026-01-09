/**
 * Account Deletion Service (Mobile)
 *
 * Handles account deletion requests from the mobile app
 * Communicates with backend API endpoints
 */

import Constants from "expo-constants";

const API_BASE_URL =
  Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_API_URL ||
  process.env.EXPO_PUBLIC_BACKEND_API_URL ||
  "http://localhost:3000";

console.log("[Account Deletion Service] Initialized");
console.log(`  Base URL: ${API_BASE_URL}`);

export interface ValidationCheckResult {
  passed: boolean;
  totalBalance?: number;
  walletCount?: number;
  details?: Array<{
    walletId: string;
    walletName: string;
    balance: number;
    currency: string;
  }>;
  recentTransactionCount?: number;
  lastTransactionDate?: string | null;
  daysRemaining?: number;
  lastRequestDate?: string | null;
  cooldownEndsAt?: string | null;
}

export interface CreateDeletionRequestParams {
  email: string;
  password: string;
  reason?: string;
  confirmText?: string;
}

export interface CreateDeletionRequestResponse {
  success: boolean;
  canProceed: boolean;
  requestCreated?: boolean;
  deletionRequest?: {
    id: string;
    status: string;
    requested_at: string;
  };
  ticket?: {
    id: string;
    status: string;
    priority: string;
  };
  validationResults: {
    balanceCheck: ValidationCheckResult;
    transferCheck: ValidationCheckResult;
    cooldownCheck: ValidationCheckResult;
  };
  errors?: {
    balanceError?: string;
    transferError?: string;
    cooldownError?: string;
  };
  message?: string;
}

export interface DeletionStatus {
  hasActiveRequest: boolean;
  deletionRequest?: {
    id: string;
    status: string;
    requested_at: string;
    reason?: string;
    balance_at_request: number;
    days_since_request: number;
    approved_at?: string;
    approved_by?: string;
    rejected_at?: string;
    rejected_by?: string;
    rejection_reason?: string;
    deleted_at?: string;
    deleted_by?: string;
  };
  ticket?: {
    id: string;
    status: string;
    priority: string;
    last_message_at?: string;
  };
  message?: string;
  canCancel?: boolean;
}

export interface CancelDeletionRequestParams {
  email: string;
  requestId: string;
  reason?: string;
}

class AccountDeletionService {
  /**
   * Create a new account deletion request
   */
  async createDeletionRequest(
    params: CreateDeletionRequestParams
  ): Promise<CreateDeletionRequestResponse> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/account/deletion/request`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: params.email,
            password: params.password,
            reason: params.reason,
            confirmText: params.confirmText || "ELIMINAR MI CUENTA",
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error?.message || result.message || "Failed to create deletion request"
        );
      }

      // Backend wraps response in { success: true, data: {...} }
      // Unwrap and return the actual data
      return {
        success: result.success,
        ...result.data,
      };
    } catch (error) {
      console.error(
        "[AccountDeletionService] Error creating deletion request:",
        error
      );
      throw error;
    }
  }

  /**
   * Get the status of the user's deletion request
   */
  async getDeletionStatus(email: string): Promise<DeletionStatus> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/account/deletion/status?email=${encodeURIComponent(
          email
        )}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error?.message || result.message || "Failed to fetch deletion status"
        );
      }

      // Backend wraps response in { success: true, data: {...} }
      // Unwrap and return the actual data
      return result.data;
    } catch (error) {
      console.error(
        "[AccountDeletionService] Error fetching deletion status:",
        error
      );
      throw error;
    }
  }

  /**
   * Cancel a pending deletion request
   */
  async cancelDeletionRequest(
    params: CancelDeletionRequestParams
  ): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/account/deletion/cancel`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: params.email,
            requestId: params.requestId,
            reason: params.reason,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error?.message || result.message || "Failed to cancel deletion request"
        );
      }

      // Backend wraps response in { success: true, data: {...} }
      // Unwrap and return the actual data
      return result.data;
    } catch (error) {
      console.error(
        "[AccountDeletionService] Error cancelling deletion request:",
        error
      );
      throw error;
    }
  }

  /**
   * Check eligibility for account deletion (validation only, doesn't create request)
   */
  async checkEligibility(
    email: string
  ): Promise<{
    canProceed: boolean;
    validationResults: {
      balanceCheck: ValidationCheckResult;
      transferCheck: ValidationCheckResult;
      cooldownCheck: ValidationCheckResult;
    };
    errors?: {
      balanceError?: string;
      transferError?: string;
      cooldownError?: string;
    };
  }> {
    try {
      // We can use the create endpoint with just email to check eligibility
      // The backend will run validations and return results without password
      // For now, we'll use the status endpoint as a proxy
      const status = await this.getDeletionStatus(email);

      // If there's an active request, they can't create a new one
      if (status.hasActiveRequest) {
        return {
          canProceed: false,
          validationResults: {
            balanceCheck: { passed: false },
            transferCheck: { passed: false },
            cooldownCheck: { passed: false, daysRemaining: 15 },
          },
          errors: {
            cooldownError: status.message || "Ya tienes una solicitud activa",
          },
        };
      }

      // If no active request, they can proceed
      return {
        canProceed: true,
        validationResults: {
          balanceCheck: { passed: true },
          transferCheck: { passed: true },
          cooldownCheck: { passed: true },
        },
      };
    } catch (error) {
      console.error(
        "[AccountDeletionService] Error checking eligibility:",
        error
      );
      throw error;
    }
  }
}

// Export singleton instance
export const accountDeletionService = new AccountDeletionService();
