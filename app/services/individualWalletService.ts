import { formatAmountDisplay, toFixedAmount } from '@/app/utils/formatters';
import { bridgeService } from './bridgeService';
import { BridgeWalletWithBalance } from '../types/BridgeTypes';

export interface IndividualWalletBalance {
  walletId: string;
  balance: string;
  formattedBalance: string;
  currency: string;
  lastUpdated: Date;
}

export interface WalletTransaction {
  id: string;
  counterparty: string;
  amount: string;
  direction: 'incoming' | 'outgoing';
  timestamp: string;
  currency: string;
  flagIcon: string;
  positive: boolean;
  formattedDate: string;
  formattedTime: string;
  timeAgo: string;
  sourceChain?: string;
  destinationChain?: string;
  isCrossChain: boolean;
  status: string;
  walletId: string;
}

/**
 * Service for managing individual wallet balance and transaction data
 */
export const individualWalletService = {
  /**
   * Get balance for a specific wallet
   */
  getWalletBalance: async (customerId: string, walletId: string): Promise<{
    success: boolean;
    data?: IndividualWalletBalance;
    error?: string;
  }> => {
    try {
      console.log('💰 Getting balance for wallet:', walletId);

      const walletDetailsResponse = await bridgeService.getWalletDetails(customerId, walletId);
      
      if (!walletDetailsResponse.success || !walletDetailsResponse.data) {
        return {
          success: false,
          error: walletDetailsResponse.error || 'Failed to fetch wallet details',
        };
      }

      const walletDetails = walletDetailsResponse.data as BridgeWalletWithBalance;
      let balance = '0';
      let currency = 'USDC';

      // Handle different balance formats from Bridge API
      if (walletDetails.balances && Array.isArray(walletDetails.balances)) {
        // Multi-currency wallet - find USDC balance
        const usdcBalance = walletDetails.balances.find(b => 
          b.currency.toLowerCase() === 'usdc'
        );
        if (usdcBalance) {
          balance = usdcBalance.balance || '0';
          currency = usdcBalance.currency.toUpperCase();
        }
      } else if (walletDetails.balance) {
        // Single balance wallet
        balance = walletDetails.balance;
        // Use currency from wallet details if available
        if ((walletDetails as any).currency) {
          currency = (walletDetails as any).currency.toUpperCase();
        }
      }

      const numericBalance = parseFloat(balance);
      const formattedBalance = formatCurrency(numericBalance, currency);

      console.log(`✅ Wallet ${walletId} balance: ${formattedBalance}`);

      return {
        success: true,
        data: {
          walletId,
          balance,
          formattedBalance,
          currency,
          lastUpdated: new Date(),
        },
      };
    } catch (error) {
      console.error('💥 Error getting wallet balance:', error);
      return {
        success: false,
        error: `Wallet balance fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },

  /**
   * Get transaction history for a specific wallet
   */
  getWalletTransactions: async (customerId: string, walletId: string, limit: number = 10): Promise<{
    success: boolean;
    data?: WalletTransaction[];
    error?: string;
  }> => {
    try {
      console.log('📊 Getting transactions for wallet:', walletId, 'limit:', limit);

      const transactionsResponse = await bridgeService.getWalletTransactions(walletId, { limit });
      
      if (!transactionsResponse.success || !transactionsResponse.data) {
        return {
          success: false,
          error: transactionsResponse.error || 'Failed to fetch wallet transactions',
        };
      }

      const transactions = Array.isArray(transactionsResponse.data) 
        ? transactionsResponse.data 
        : ((transactionsResponse.data as any)?.transactions || []);
      console.log(`📋 Processing ${transactions.length} transactions for wallet ${walletId}`);

      if (transactions.length === 0) {
        return {
          success: true,
          data: [],
        };
      }

      const formattedTransactions: WalletTransaction[] = transactions.map((tx: any, index: number) => {
        // Parse amount
        const amount = parseFloat(tx.amount || '0');
        
        // Determine transaction direction based on wallet ID
        // This is a simplified approach - in reality, you'd need more context
        const direction: 'incoming' | 'outgoing' = tx.direction || 'incoming';
        
        // Determine counterparty
        let counterparty = 'Transferencia';
        if (tx.counterparty) {
          counterparty = tx.counterparty;
        } else if (tx.source?.payment_rail && tx.destination?.payment_rail) {
          const sourceChain = tx.source.payment_rail.charAt(0).toUpperCase() + tx.source.payment_rail.slice(1);
          const destChain = tx.destination.payment_rail.charAt(0).toUpperCase() + tx.destination.payment_rail.slice(1);
          
          if (sourceChain !== destChain) {
            counterparty = `Bridge ${sourceChain} → ${destChain}`;
          } else {
            counterparty = `Transferencia ${sourceChain}`;
          }
        }

        // Format amount with direction indicator
        const currency = tx.currency || 'USDC';
        const formattedAmount = `${direction === 'incoming' ? '+' : '-'}${formatAmountDisplay(Math.abs(amount).toString(), currency)} ${currency.toUpperCase()}`;

        // Get flag icon
        const flagIcon = getFlagForTransaction(tx);

        // Format timestamps
        const timestamp = tx.created_at || new Date().toISOString();
        const transactionDate = new Date(timestamp);
        const formattedDate = formatDate(transactionDate);
        const formattedTime = formatTime(transactionDate);
        const timeAgo = getTimeAgo(transactionDate);

        // Determine if it's a cross-chain transaction
        const isCrossChain = tx.source?.payment_rail && tx.destination?.payment_rail && 
                            tx.source.payment_rail !== tx.destination.payment_rail;

        // Get transaction status
        let status = 'Pendiente';
        if (tx.state) {
          switch(tx.state) {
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
          }
        }

        return {
          id: tx.id || `tx_${index}`,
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
          sourceChain: tx.source?.payment_rail,
          destinationChain: tx.destination?.payment_rail,
          isCrossChain,
          status,
          walletId,
        };
      });

      console.log(`✅ Formatted ${formattedTransactions.length} transactions for wallet ${walletId}`);

      return {
        success: true,
        data: formattedTransactions,
      };
    } catch (error) {
      console.error('💥 Error fetching wallet transactions:', error);
      return {
        success: false,
        error: `Wallet transactions fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};

/**
 * Format currency amount for display
 */
function formatCurrency(amount: number, currency: string = 'USDC'): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount) + ` ${currency}`;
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
  
  // Default flags based on transaction type or random for variety
  const defaultFlags = ['🔵', '🟣', '🔷', '🟡', '🔴'];
  return defaultFlags[Math.floor(Math.random() * defaultFlags.length)];
}