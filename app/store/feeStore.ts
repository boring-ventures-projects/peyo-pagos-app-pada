/**
 * Fee Store
 *
 * Manages fee configurations fetched from the backend API.
 * Stores fee configs in AsyncStorage with 24-hour cache expiry.
 *
 * @see Backend API: dashboard-peyo-pagos/src/app/api/fee-config/
 * @see Database Schema: fee_configs table in Prisma schema
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/app/services/supabaseClient';
import { formatAmountDisplay } from '@/app/utils/formatters';

const BACKEND_API_URL = process.env.EXPO_PUBLIC_BACKEND_API_URL || 'http://localhost:3000';
const CACHE_DURATION_HOURS = 24;

export type FeeType = 'DEVELOPER_FEE' | 'CREDIT_CARD_EMISSION_FEE' | 'TRANSACTION_FEE' | 'WITHDRAWAL_FEE' | 'DEPOSIT_FEE';
export type FeeStructure = 'percentage' | 'fixed';

export interface FeeConfig {
  id: string;
  fee_type: FeeType;
  name: string;
  description?: string;
  amount: number;  // Decimal value: 0.005 = 0.5% (percentage fee)
  fixed_amount?: number;  // Fixed fee amount (e.g., 1.00 for $1 USD)
  currency: string;
  fee_structure: FeeStructure;
  min_amount?: number;
  max_amount?: number;
  is_active: boolean;
  applies_to: string[];  // Chains/currencies: ['solana', 'base', 'ethereum']
  excluded_from: string[];
  category?: string;
  tags: string[];
}

export interface UserFeeOverride {
  id: string;
  profile_id: string;
  fee_config_id?: string;
  fee_type: FeeType;
  name: string;
  amount: number;
  fixed_amount?: number;  // Fixed fee amount for user overrides
  currency: string;
  fee_structure: FeeStructure;
  priority: number;  // Lower number = higher priority
  is_active: boolean;
  applies_to: string[];
  category?: string;
}

interface FeeStore {
  // State
  feeConfigs: FeeConfig[];
  userOverrides: UserFeeOverride[];
  lastSyncedAt: Date | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  initializeFees: () => Promise<void>;
  refreshFees: () => Promise<void>;
  getFeeForType: (type: FeeType, chain?: string) => FeeConfig | null;
  calculateFee: (amount: number, type: FeeType, chain?: string) => { feeAmount: number; percentage: number };
  clearCache: () => void;
}

/**
 * Get authentication headers with Supabase JWT token
 */
const getAuthHeaders = async (): Promise<Record<string, string>> => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();

    // Development mode: Allow requests without authentication
    if (error || !session) {
      console.warn('⚠️ [Dev Mode] No authentication session - proceeding without JWT');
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
    console.error('❌ Error getting auth headers:', error);
    return {
      'Authorization': `Bearer dev-mode-no-auth`,
      'Content-Type': 'application/json',
    };
  }
};

export const useFeeStore = create<FeeStore>()(
  persist(
    (set, get) => ({
      // Initial state
      feeConfigs: [],
      userOverrides: [],
      lastSyncedAt: null,
      isLoading: false,
      error: null,

      /**
       * Initialize fees - fetches from backend if cache is expired
       * Automatically called on app startup
       */
      initializeFees: async () => {
        const { lastSyncedAt, feeConfigs } = get();

        // Check if cache is still valid (24 hours)
        if (lastSyncedAt && feeConfigs.length > 0) {
          const hoursSinceSync = (Date.now() - new Date(lastSyncedAt).getTime()) / (1000 * 60 * 60);
          if (hoursSinceSync < CACHE_DURATION_HOURS) {
            console.log(`✅ Fee configs cached (${feeConfigs.length} configs), valid for ${formatAmountDisplay((CACHE_DURATION_HOURS - hoursSinceSync).toString())} more hours`);
            return;
          }
          console.log('⏰ Fee cache expired, refreshing...');
        }

        set({ isLoading: true, error: null });

        try {
          const headers = await getAuthHeaders();
          const response = await fetch(`${BACKEND_API_URL}/api/fee-config`, {
            headers,
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          const apiResponse = await response.json();

          // Backend uses standard API response format: { success, data, meta }
          if (!apiResponse.success || !apiResponse.data) {
            throw new Error('Invalid response format from fee config API');
          }

          const { data } = apiResponse;

          if (!data.fees || !Array.isArray(data.fees)) {
            throw new Error('Fee array not found in API response');
          }

          set({
            feeConfigs: data.fees,
            lastSyncedAt: new Date(),
            isLoading: false,
            error: null,
          });

          console.log(`✅ Fee configs loaded: ${data.fees.length} configs`);
          console.log(`📊 Fee types: ${[...new Set(data.fees.map((f: FeeConfig) => f.fee_type))].join(', ')}`);
          console.log(`📂 Categories: ${[...new Set(data.fees.map((f: FeeConfig) => f.category).filter(Boolean))].join(', ')}`);

          // Log fees with fixed amounts
          const feesWithFixed = data.fees.filter((f: FeeConfig) => f.fixed_amount);
          console.log(`💵 Fees with fixed amounts: ${feesWithFixed.length}`);
          feesWithFixed.forEach((f: FeeConfig) => {
            console.log(`  - ${f.name}: ${f.amount}% + ${f.fixed_amount} ${f.currency} (category: ${f.category})`);
          });
        } catch (error: any) {
          console.error('❌ Error loading fees:', error.message);

          // If we have cached fees, continue using them
          const { feeConfigs } = get();
          if (feeConfigs.length > 0) {
            console.warn(`⚠️ Using cached fees (${feeConfigs.length} configs) due to network error`);
            set({ isLoading: false, error: error.message });
          } else {
            set({ error: error.message, isLoading: false });
          }
        }
      },

      /**
       * Force refresh fees from backend
       */
      refreshFees: async () => {
        console.log('🔄 Force refreshing fee configs...');
        set({ lastSyncedAt: null });
        await get().initializeFees();
      },

      /**
       * Get fee configuration for a specific fee type and chain
       * @param type - Fee type (TRANSACTION_FEE, WITHDRAWAL_FEE, etc.)
       * @param chain - Optional chain (solana, base, ethereum, etc.)
       * @returns Fee configuration or null if not found
       */
      getFeeForType: (type: FeeType, chain?: string) => {
        const { feeConfigs, userOverrides } = get();

        // 1. Check user-specific overrides first (sorted by priority)
        if (userOverrides.length > 0) {
          const sortedOverrides = [...userOverrides].sort((a, b) => a.priority - b.priority);

          for (const override of sortedOverrides) {
            if (
              override.fee_type === type &&
              override.is_active &&
              (!chain || override.applies_to.includes(chain))
            ) {
              console.log(`🎯 Using user fee override: ${override.name} (priority ${override.priority})`);
              return {
                ...override,
                id: override.id,
                description: `User override - ${override.name}`,
                min_amount: undefined,
                max_amount: undefined,
                excluded_from: [],
                tags: [],
              } as FeeConfig;
            }
          }
        }

        // 2. Find global fee config that applies to this chain
        const applicableFee = feeConfigs.find(fee =>
          fee.fee_type === type &&
          fee.is_active &&
          (!chain || fee.applies_to.length === 0 || fee.applies_to.includes(chain)) &&
          (!chain || !fee.excluded_from.includes(chain))
        );

        if (applicableFee) {
          console.log(`✅ Found fee config: ${applicableFee.name} (${applicableFee.fee_structure})`);
          console.log(`📊 Fee details:`, {
            name: applicableFee.name,
            amount: applicableFee.amount,
            fixed_amount: applicableFee.fixed_amount,
            currency: applicableFee.currency,
            category: applicableFee.category,
          });
        } else {
          console.warn(`⚠️ No fee config found for type: ${type}, chain: ${chain || 'any'}`);
        }

        return applicableFee || null;
      },

      /**
       * Calculate fee amount for a transaction
       * @param amount - Transaction amount
       * @param type - Fee type
       * @param chain - Optional chain
       * @returns Fee amount and percentage
       */
      calculateFee: (amount: number, type: FeeType, chain?: string) => {
        const fee = get().getFeeForType(type, chain);

        if (!fee) {
          console.log(`⚠️ No fee found for calculateFee`);
          return { feeAmount: 0, percentage: 0 };
        }

        let feeAmount = 0;
        let percentageFeeAmount = 0;

        if (fee.fee_structure === 'percentage') {
          // Calculate percentage fee
          // Fee amount is stored as percentage (e.g., 2.5 = 2.5%)
          // Convert to decimal for calculation: 2.5% = 2.5 / 100 = 0.025
          const percentageRate = typeof fee.amount === 'number' ? fee.amount : parseFloat(fee.amount as any);
          percentageFeeAmount = amount * (percentageRate / 100);  // e.g., 100 * (2.5 / 100) = 2.5
          feeAmount = percentageFeeAmount;

          console.log(`📊 Percentage fee: ${amount} * ${percentageRate}% = ${percentageFeeAmount}`);

          // Add fixed fee if configured (e.g., ACH = 2.5% + $1 USD)
          if (fee.fixed_amount) {
            // Convert fixed_amount to number to avoid string concatenation
            const fixedFeeAmount = typeof fee.fixed_amount === 'number' ? fee.fixed_amount : parseFloat(fee.fixed_amount as any);
            feeAmount += fixedFeeAmount;
            console.log(`➕ Fixed fee: ${fixedFeeAmount} ${fee.currency}`);
            console.log(`📊 Total fee: ${formatAmountDisplay(percentageFeeAmount.toString())} + ${fixedFeeAmount} = ${feeAmount}`);
          }

          // Apply min/max limits if specified
          if (fee.min_amount && feeAmount < fee.min_amount) {
            console.log(`⬆️ Applying min fee: ${fee.min_amount}`);
            feeAmount = fee.min_amount;
          }
          if (fee.max_amount && feeAmount > fee.max_amount) {
            console.log(`⬇️ Applying max fee: ${fee.max_amount}`);
            feeAmount = fee.max_amount;
          }
        } else {
          // Fixed fee only (no percentage)
          feeAmount = fee.amount;
          console.log(`💵 Fixed fee only: ${feeAmount}`);
        }

        const percentage = fee.fee_structure === 'percentage' ? fee.amount : 0;

        console.log(`💰 Final fee calculation: ${feeAmount} total (${percentage}% rate, fixed: ${fee.fixed_amount || 0})`);

        return { feeAmount, percentage };
      },

      /**
       * Clear all cached fees
       */
      clearCache: () => {
        console.log('🗑️ Clearing fee cache');
        set({
          feeConfigs: [],
          userOverrides: [],
          lastSyncedAt: null,
          error: null,
        });
      },
    }),
    {
      name: 'fee-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist fee configs and sync time, not loading/error states
      partialize: (state) => ({
        feeConfigs: state.feeConfigs,
        userOverrides: state.userOverrides,
        lastSyncedAt: state.lastSyncedAt,
      }),
    }
  )
);

export default useFeeStore;
