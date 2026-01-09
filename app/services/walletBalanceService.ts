import { formatAmountDisplay, toFixedAmount } from '@/app/utils/formatters';
import { BridgeWalletWithBalance } from '../types/BridgeTypes';
import { bridgeService } from './bridgeService';
import { transactionSyncService } from './transactionSyncService';

export interface WalletBalanceData {
  totalUSDCBalance: number;
  formattedBalance: string;
  lastUpdated: Date;
  walletCount: number;
}

export interface TransactionDisplay {
  id: string;
  counterparty: string;
  amount: string;
  direction: 'incoming' | 'outgoing';
  timestamp: string;
  currency: string;
  flagIcon: string;
  positive: boolean;
  // New fields for enhanced display
  formattedDate: string;
  formattedTime: string;
  timeAgo: string;
  sourceChain?: string;
  destinationChain?: string;
  isCrossChain: boolean;
  status: string;
}

/**
 * Service for managing wallet balance calculations and transaction formatting
 */
export const walletBalanceService = {
  /**
   * Calculate total USDC balance from cached database data or Bridge API (optimized)
   */
  calculateTotalBalance: async (customerId: string): Promise<{
    success: boolean;
    data?: WalletBalanceData;
    error?: string;
  }> => {
    try {
      console.log('💰 [OPTIMIZED] Calculating total wallet balance for customer:', customerId);

      // First, try to get cached balance from database
      const cachedData = await walletBalanceService.getCachedTotalBalance(customerId);
      if (cachedData.success && cachedData.data) {
        console.log('✅ Using cached balance data from database');
        return cachedData;
      }

      // If no cached data or cache is stale, get fresh data from Bridge
      console.log('🔄 No cached data found, fetching from Bridge API...');
      
      // Get all customer wallets with balance information
      const walletsResponse = await bridgeService.getCustomerWallets(customerId);
      
      if (!walletsResponse.success || !walletsResponse.data) {
        return {
          success: false,
          error: walletsResponse.error || 'Failed to fetch customer wallets',
        };
      }

      const wallets = walletsResponse.data;
      console.log(`💳 Found ${wallets.length} wallets with embedded balance data`);

      // Extract balances directly from wallets response (no additional API calls!)
      let totalUSDCBalance = 0;
      let successfulWallets = 0;
      const walletBalances: Array<{id: string, balance: number, currency: string}> = [];

      for (const wallet of wallets) {
        try {
          let walletBalance = 0;
          let currency = 'USDC';

          // Handle different balance formats from Bridge API
          if (wallet.balances && Array.isArray(wallet.balances)) {
            // Multi-currency wallet - find USDC balance
            const usdcBalance = wallet.balances.find((b: any) => 
              b.currency.toLowerCase() === 'usdc'
            );
            if (usdcBalance) {
              walletBalance = parseFloat(usdcBalance.balance || '0');
              currency = usdcBalance.currency.toUpperCase();
            }
          } else if (wallet.balance) {
            // Single balance wallet - assume USDC if currency matches
            if (wallet.currency?.toLowerCase() === 'usdc' || !wallet.currency) {
              walletBalance = parseFloat(wallet.balance);
              currency = wallet.currency?.toUpperCase() || 'USDC';
            }
          }

          if (walletBalance > 0 || currency.toLowerCase() === 'usdc') {
            totalUSDCBalance += walletBalance;
            successfulWallets++;
            walletBalances.push({ id: wallet.id, balance: walletBalance, currency });
            console.log(`💳 Wallet ${wallet.id}: ${walletBalance} ${currency}`);
          }
        } catch (error) {
          console.warn(`⚠️ Error processing wallet ${wallet.id}:`, error);
          // Continue with other wallets
        }
      }

      const formattedBalance = formatCurrency(totalUSDCBalance);
      
      console.log(`✅ Total USDC balance calculated: ${formattedBalance} from ${successfulWallets}/${wallets.length} wallets (NO individual API calls)`);

      const balanceData = {
        totalUSDCBalance,
        formattedBalance,
        lastUpdated: new Date(),
        walletCount: wallets.length,
      };

      // Cache the result in the database for future use
      await walletBalanceService.cacheWalletBalances(customerId, walletBalances);

      return {
        success: true,
        data: balanceData,
      };
    } catch (error) {
      console.error('💥 Error calculating total balance:', error);
      return {
        success: false,
        error: `Balance calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },

  /**
   * Get cached total balance from database
   */
  getCachedTotalBalance: async (bridgeCustomerId: string): Promise<{
    success: boolean;
    data?: WalletBalanceData;
    error?: string;
  }> => {
    try {
      const { supabase } = await import('./supabaseClient');
      
      // Get profile ID from bridge customer ID first
      const { data: kycProfile, error: profileError } = await supabase
        .from('kyc_profiles')
        .select('profile_id')
        .eq('bridge_customer_id', bridgeCustomerId)
        .single();

      if (profileError || !kycProfile) {
        return { success: false, error: 'Profile not found' };
      }

      // Get all wallets for this profile from database
      const { data: wallets, error } = await supabase
        .from('wallets')
        .select(`
          cached_balance,
          cached_balance_currency,
          cached_balance_updated_at,
          balance_sync_status,
          bridge_wallet_id
        `)
        .eq('profile_id', kycProfile.profile_id)
        .eq('is_active', true);

      if (error) {
        console.warn('⚠️ Database error fetching cached balances:', error);
        return { success: false, error: error.message };
      }

      if (!wallets || wallets.length === 0) {
        return { success: false, error: 'No wallets found' };
      }

      // OPTIMIZED: Use longer cache validity during app startup for better UX
      // For initial loads, use 5-minute cache to avoid unnecessary Bridge API calls
      const cacheValidityMs = 5 * 60 * 1000; // 5 minutes for cached data
      const now = new Date();
      let hasRecentData = false;
      let totalBalance = 0;
      let walletCount = 0;

      for (const wallet of wallets) {
        if (wallet.cached_balance_updated_at) {
          const cacheAge = now.getTime() - new Date(wallet.cached_balance_updated_at).getTime();
          if (cacheAge < cacheValidityMs && wallet.balance_sync_status === 'synced') {
            hasRecentData = true;
            totalBalance += parseFloat(wallet.cached_balance.toString());
            walletCount++;
          }
        }
      }

      if (!hasRecentData || walletCount === 0) {
        return { success: false, error: 'Cache is stale or incomplete' };
      }

      console.log(`💾 Cache hit: ${walletCount} wallets with total ${totalBalance} USDC`);

      return {
        success: true,
        data: {
          totalUSDCBalance: totalBalance,
          formattedBalance: formatCurrency(totalBalance),
          lastUpdated: new Date(),
          walletCount: walletCount,
        },
      };
    } catch (error) {
      console.warn('⚠️ Error getting cached balance:', error);
      return { success: false, error: 'Failed to get cached data' };
    }
  },

  /**
   * Cache wallet balances in database
   */
  cacheWalletBalances: async (bridgeCustomerId: string, walletBalances: Array<{id: string, balance: number, currency: string}>): Promise<void> => {
    try {
      const { supabase } = await import('./supabaseClient');
      
      // Update each wallet's cached balance
      let successCount = 0;
      for (const walletBalance of walletBalances) {
        const { error } = await supabase
          .from('wallets')
          .update({
            cached_balance: walletBalance.balance,
            cached_balance_currency: walletBalance.currency,
            cached_balance_updated_at: new Date().toISOString(),
            balance_sync_status: 'synced'
          })
          .eq('bridge_wallet_id', walletBalance.id);

        if (error) {
          console.warn(`⚠️ Failed to cache balance for wallet ${walletBalance.id}:`, error);
        } else {
          successCount++;
        }
      }

      console.log(`💾 Successfully cached balances for ${successCount}/${walletBalances.length} wallets`);
    } catch (error) {
      console.warn('⚠️ Error caching wallet balances:', error);
    }
  },

  /**
   * Get recent transactions formatted for UI display
   * Now using database transactions that have been synced from Bridge
   */
  getRecentTransactions: async (customerId: string, limit: number = 5): Promise<{
    success: boolean;
    data?: TransactionDisplay[];
    error?: string;
  }> => {
    try {
      // console.log('📊 Fetching recent transactions from database for customer:', customerId);

      // Get transactions from database (already synced from Bridge)
      const transactionsResponse = await transactionSyncService.getRecentTransactions(customerId, limit);
      
      if (!transactionsResponse.success) {
        return {
          success: false,
          error: transactionsResponse.error || 'Failed to fetch transactions',
        };
      }

      const transactions = transactionsResponse.data || [];
      // console.log('💰 Database transactions:', transactions);
      console.log(`📋 Processing ${transactions.length} transactions for display`);

      // If no transactions, return empty array so UI can show proper empty state
      if (transactions.length === 0) {
        console.log('📋 No transactions found, returning empty array for UI empty state');
        return {
          success: true,
          data: [],
        };
      }

      const formattedTransactions: TransactionDisplay[] = transactions.map((tx: any, index: number) => {
        // Parse amount from database (stored as string)
        const amount = typeof tx.amount === 'string' ? parseFloat(tx.amount) : parseFloat(tx.amount || '0');
        
        // Determine transaction direction based on database fields
        // Check if this customer is the sender (outgoing) or recipient (incoming)
        const isOutgoing = tx.sender_wallet_id === tx.wallet_id;
        const direction: 'incoming' | 'outgoing' = isOutgoing ? 'outgoing' : 'incoming';
        
        // Determine counterparty from database fields
        let counterparty = 'Transferencia';
        
        // Use database payment rail fields
        if (tx.source_payment_rail && tx.destination_payment_rail) {
          const sourceChain = tx.source_payment_rail.charAt(0).toUpperCase() + tx.source_payment_rail.slice(1);
          const destChain = tx.destination_payment_rail.charAt(0).toUpperCase() + tx.destination_payment_rail.slice(1);
          
          if (sourceChain !== destChain) {
            // Cross-chain transfer
            counterparty = `Bridge ${sourceChain} → ${destChain}`;
          } else {
            // Same chain transfer
            counterparty = `Transferencia ${sourceChain}`;
          }
        } else if (tx.description) {
          // Use description if available
          counterparty = tx.description;
        }

        // Format amount with direction indicator using database currency
        const currency = tx.destination_currency || tx.source_currency || 'USDC';
        const formattedAmount = `${direction === 'incoming' ? '+' : '-'}${formatAmountDisplay(Math.abs(amount).toString(), currency)} ${currency.toUpperCase()}`;

        // Get flag icon based on database payment rails
        const flagIcon = getFlagForTransaction({
          source: { payment_rail: tx.source_payment_rail },
          destination: { payment_rail: tx.destination_payment_rail }
        });

        // Use database timestamps
        const timestamp = tx.bridge_created_at || tx.createdAt || new Date().toISOString();
        const transactionDate = new Date(timestamp);
        const formattedDate = formatDate(transactionDate);
        const formattedTime = formatTime(transactionDate);
        const timeAgo = getTimeAgo(transactionDate);

        // Determine if it's a cross-chain transaction from database fields
        const isCrossChain = tx.source_payment_rail && tx.destination_payment_rail && 
                            tx.source_payment_rail !== tx.destination_payment_rail;

        // Get transaction status from database status field or bridge_raw_data
        let status = 'Pendiente';
        if (tx.status) {
          // Map database status values
          switch(tx.status) {
            case 'completed':
              status = 'Confirmada';
              break;
            case 'in_review':
            case 'pending':
              status = 'Procesando';
              break;
            case 'failed':
              status = 'Fallida';
              break;
            default:
              // Check bridge_raw_data as fallback
              if (tx.bridge_raw_data?.state) {
                switch(tx.bridge_raw_data.state) {
                  case 'completed':
                    status = 'Confirmada';
                    break;
                  case 'in_review':
                    status = 'Procesando';
                    break;
                  case 'pending':
                    status = 'Pendiente';
                    break;
                  case 'failed':
                    status = 'Fallida';
                    break;
                }
              }
          }
        }

        // Use database ID as primary identifier
        const uniqueId = tx.id || tx.bridge_transaction_id || `tx_${index}`;

        return {
          id: uniqueId,
          counterparty,
          amount: formattedAmount,
          direction,
          timestamp,
          currency,
          flagIcon,
          positive: direction === 'incoming',
          formattedDate,
          formattedTime,
          timeAgo,
          sourceChain: tx.source_payment_rail,
          destinationChain: tx.destination_payment_rail,
          isCrossChain,
          status,
        };
      });

      console.log(`✅ Formatted ${formattedTransactions.length} transactions for display`);

      return {
        success: true,
        data: formattedTransactions,
      };
    } catch (error) {
      console.error('💥 Error fetching recent transactions:', error);
      return {
        success: false,
        error: `Transaction fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },

  /**
   * Background sync of wallet balances from Bridge API to database cache
   * This can be called periodically to keep cached balances fresh
   */
  syncBalancesInBackground: async (bridgeCustomerId: string): Promise<{
    success: boolean;
    syncedWallets?: number;
    error?: string;
  }> => {
    try {
      console.log('🔄 [BACKGROUND] Starting balance sync for customer:', bridgeCustomerId);
      
      // Get all customer wallets with balance information from Bridge
      const walletsResponse = await bridgeService.getCustomerWallets(bridgeCustomerId);
      
      if (!walletsResponse.success || !walletsResponse.data) {
        return {
          success: false,
          error: walletsResponse.error || 'Failed to fetch customer wallets',
        };
      }

      const wallets = walletsResponse.data;
      const walletBalances: Array<{id: string, balance: number, currency: string}> = [];

      // Extract balances from wallets response
      for (const wallet of wallets) {
        try {
          let walletBalance = 0;
          let currency = 'USDC';

          if (wallet.balances && Array.isArray(wallet.balances)) {
            const usdcBalance = wallet.balances.find((b: any) => 
              b.currency.toLowerCase() === 'usdc'
            );
            if (usdcBalance) {
              walletBalance = parseFloat(usdcBalance.balance || '0');
              currency = usdcBalance.currency.toUpperCase();
            }
          } else if (wallet.balance) {
            if (wallet.currency?.toLowerCase() === 'usdc' || !wallet.currency) {
              walletBalance = parseFloat(wallet.balance);
              currency = wallet.currency?.toUpperCase() || 'USDC';
            }
          }

          // Always include USDC wallets (even with 0 balance)
          if (currency.toLowerCase() === 'usdc') {
            walletBalances.push({ id: wallet.id, balance: walletBalance, currency });
          }
        } catch (error) {
          console.warn(`⚠️ Error processing wallet ${wallet.id} in background sync:`, error);
        }
      }

      // Cache the results in database
      await walletBalanceService.cacheWalletBalances(bridgeCustomerId, walletBalances);

      console.log(`✅ [BACKGROUND] Synced balances for ${walletBalances.length} wallets`);

      return {
        success: true,
        syncedWallets: walletBalances.length,
      };
    } catch (error) {
      console.error('💥 Error in background balance sync:', error);
      return {
        success: false,
        error: `Background sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },

  /**
   * Get empty state data when no transactions exist
   * Returns empty array to allow UI to show proper empty state
   */
  getEmptyTransactionState: (): TransactionDisplay[] => {
    return [];
  },

  /**
   * Get individual wallet balance from cached data (optimized - no API calls)
   */
  getIndividualWalletBalance: async (customerId: string, walletId: string): Promise<{
    success: boolean;
    data?: {
      walletId: string;
      balance: string;
      formattedBalance: string;
      currency: string;
      lastUpdated: Date;
    };
    error?: string;
  }> => {
    try {
      console.log('💰 [OPTIMIZED] Getting individual wallet balance for:', walletId);
      
      // First try to get from database cache
      const { supabase } = await import('./supabaseClient');
      
      const { data: walletData, error } = await supabase
        .from('wallets')
        .select(`
          id,
          bridgeWalletId,
          cached_balance,
          cached_balance_currency,
          cached_balance_updated_at,
          balance_sync_status
        `)
        .eq('bridgeWalletId', walletId)
        .single();

      if (!error && walletData && walletData.cached_balance !== null) {
        // OPTIMIZED: Use longer cache validity for individual wallets during startup
        const lastUpdated = new Date(walletData.cached_balance_updated_at);
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes cache
        
        if (lastUpdated > tenMinutesAgo) {
          console.log('✅ [OPTIMIZED] Using cached individual wallet balance from database');
          const balance = parseFloat(walletData.cached_balance.toString());
          const currency = walletData.cached_balance_currency || 'USDC';
          
          return {
            success: true,
            data: {
              walletId,
              balance: balance.toString(),
              formattedBalance: `${formatAmountDisplay(balance.toString(), currency)} ${currency}`,
              currency,
              lastUpdated,
            },
          };
        }
      }
      
      // If no cached data or stale, get fresh data from bulk API call
      console.log('🔄 [OPTIMIZED] Cached data not available/stale, getting from bulk API...');
      
      const walletsResponse = await bridgeService.getCustomerWallets(customerId);
      
      if (!walletsResponse.success || !walletsResponse.data) {
        return {
          success: false,
          error: walletsResponse.error || 'Failed to fetch customer wallets',
        };
      }

      const wallets = walletsResponse.data;
      const targetWallet = wallets.find(w => w.id === walletId);
      
      if (!targetWallet) {
        return {
          success: false,
          error: `Wallet ${walletId} not found`,
        };
      }

      // Extract balance from wallet data (same logic as in calculateTotalBalance)
      let walletBalance = 0;
      let currency = 'USDC';

      if (targetWallet.balances && Array.isArray(targetWallet.balances)) {
        // Multi-currency wallet - find USDC balance
        const usdcBalance = targetWallet.balances.find((b: any) => 
          b.currency.toLowerCase() === 'usdc'
        );
        if (usdcBalance) {
          walletBalance = parseFloat(usdcBalance.balance || '0');
          currency = usdcBalance.currency.toUpperCase();
        }
      } else if (targetWallet.balance) {
        // Single balance wallet
        if (targetWallet.currency?.toLowerCase() === 'usdc' || !targetWallet.currency) {
          walletBalance = parseFloat(targetWallet.balance);
          currency = targetWallet.currency?.toUpperCase() || 'USDC';
        }
      }

      const lastUpdated = new Date();

      // Cache this individual wallet balance
      const walletBalances = [{ id: walletId, balance: walletBalance, currency }];
      await walletBalanceService.cacheWalletBalances(customerId, walletBalances);

      console.log(`✅ [OPTIMIZED] Individual wallet balance retrieved: ${walletBalance} ${currency} (from bulk API, no individual call)`);
      
      return {
        success: true,
        data: {
          walletId,
          balance: walletBalance.toString(),
          formattedBalance: `${formatAmountDisplay(walletBalance.toString(), currency)} ${currency}`,
          currency,
          lastUpdated,
        },
      };
    } catch (error) {
      console.error('💥 Error getting individual wallet balance:', error);
      return {
        success: false,
        error: `Individual wallet balance failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};

/**
 * Format currency amount for display
 */
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount) + ' USDC';
}

/**
 * Format date for display (e.g., "1 Ago", "15 Dic")
 */
function formatDate(date: Date): string {
  const months = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
  ];
  const day = date.getDate();
  const month = months[date.getMonth()];
  return `${day} ${month}`;
}

/**
 * Format time for display (e.g., "15:48", "09:30")
 */
function formatTime(date: Date): string {
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

/**
 * Get relative time ago (e.g., "hace 2h", "hace 5m", "hace 1d")
 */
function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInMinutes < 1) {
    return 'ahora';
  } else if (diffInMinutes < 60) {
    return `hace ${diffInMinutes}m`;
  } else if (diffInHours < 24) {
    return `hace ${diffInHours}h`;
  } else if (diffInDays < 7) {
    return `hace ${diffInDays}d`;
  } else {
    return formatDate(date);
  }
}

/**
 * Get transaction status based on timestamps
 */
function getTransactionStatus(createdAt: string, updatedAt: string): string {
  const created = new Date(createdAt);
  const updated = new Date(updatedAt);
  const now = new Date();
  
  // If updated time is significantly after created time, it's confirmed
  const timeDiff = updated.getTime() - created.getTime();
  if (timeDiff > 60000) { // More than 1 minute difference
    return 'Confirmada';
  }
  
  // If transaction is recent (within last 5 minutes), it might be pending
  const recentDiff = now.getTime() - created.getTime();
  if (recentDiff < 300000) { // Less than 5 minutes
    return 'Procesando';
  }
  
  return 'Confirmada';
}

/**
 * Get flag icon for transaction based on available data
 */
function getFlagForTransaction(transaction: any): string {
  // Try to determine flag based on payment rails/chains from Bridge data
  if (transaction.source?.payment_rail || transaction.destination?.payment_rail) {
    const sourceRail = transaction.source?.payment_rail?.toLowerCase();
    const destRail = transaction.destination?.payment_rail?.toLowerCase();
    
    // Map payment rails to appropriate flags
    const railFlags: Record<string, string> = {
      'solana': '🔵', // Solana blue
      'polygon': '🟣', // Polygon purple
      'ethereum': '🔷', // Ethereum diamond
      'bitcoin': '🟡', // Bitcoin gold
      'arbitrum': '🔵', // Arbitrum blue
      'optimism': '🔴', // Optimism red
      'base': '🔵', // Base blue
      'avalanche': '🔴', // Avalanche red
      'bsc': '🟡', // BSC yellow
    };
    
    // Use destination rail if available, otherwise source rail
    const rail = destRail || sourceRail;
    if (rail && railFlags[rail]) {
      return railFlags[rail];
    }
  }
  
  // Try to determine country/region from transaction data
  if (transaction.metadata?.country) {
    const countryFlags: Record<string, string> = {
      'US': '🇺🇸',
      'MX': '🇲🇽',
      'BR': '🇧🇷',
      'EU': '🇪🇺',
      'GB': '🇬🇧',
      'CA': '🇨🇦',
    };
    return countryFlags[transaction.metadata.country] || '🌍';
  }

  // Default flags based on transaction type or random for variety
  const defaultFlags = ['🔵', '🟣', '🔷', '🟡', '🔴'];
  return defaultFlags[Math.floor(Math.random() * defaultFlags.length)];
} 