import { formatAmountDisplay, toFixedAmount } from '@/app/utils/formatters';
import { bridgeService } from './bridgeService';

export interface BridgeWalletTransaction {
  amount: string;
  developer_fee: string;
  created_at: string;
  updated_at: string;
  customer_id: string;
  source: {
    currency: string;
    payment_rail: string;
    bridge_wallet_id?: string;
  };
  destination: {
    currency: string;
    payment_rail: string;
    bridge_wallet_id?: string;
  };
  state?: string;
  id?: string;
  on_behalf_of?: string;
}

export interface WalletHistoryTransaction {
  id: string;
  amount: string;
  formattedAmount: string;
  developerFee: string;
  createdAt: string;
  updatedAt: string;
  customerId: string;
  sourceCurrency: string;
  sourcePaymentRail: string;
  destinationCurrency: string;
  destinationPaymentRail: string;
  state: string;
  statusText: string;
  isCrossChain: boolean;
  direction: 'incoming' | 'outgoing' | 'conversion';
  flagIcon: string;
  formattedDate: string;
  formattedTime: string;
  timeAgo: string;
  description: string;
}

/**
 * Service for managing wallet transaction history using Bridge API data
 */
export const walletHistoryService = {
  /**
   * Get wallet transaction history with proper Bridge API format
   */
  getWalletHistory: async (walletId: string, limit: number = 20, offset: number = 0): Promise<{
    success: boolean;
    data?: WalletHistoryTransaction[];
    error?: string;
    hasMore?: boolean;
    total?: number;
  }> => {
    try {
      console.log('📊 Getting wallet history for:', walletId, 'limit:', limit, 'offset:', offset);

      const historyResponse = await bridgeService.getWalletTransactions(walletId, { 
        limit, 
        offset 
      });
      
      if (!historyResponse.success || !historyResponse.data) {
        return {
          success: false,
          error: historyResponse.error || 'Failed to fetch wallet history',
        };
      }

      const transactions = Array.isArray(historyResponse.data) 
        ? historyResponse.data 
        : ((historyResponse.data as any)?.transactions || []);

      console.log(`📋 Processing ${transactions.length} wallet history transactions`);

      if (transactions.length === 0) {
        return {
          success: true,
          data: [],
          hasMore: false,
          total: 0,
        };
      }

      const formattedTransactions: WalletHistoryTransaction[] = transactions.map((tx: BridgeWalletTransaction, index: number) => {
        // Parse amounts
        const amount = parseFloat(tx.amount || '0');
        const developerFee = parseFloat(tx.developer_fee || '0');

        // Determine transaction direction and type
        const { direction, description } = determineTransactionDirection(tx);
        
        // Format amount with proper sign
        const formattedAmount = formatTransactionAmount(amount, direction, tx.destination.currency);

        // Get transaction status
        const { statusText, state } = getTransactionStatus(tx);

        // Determine if it's cross-chain
        const isCrossChain = tx.source.payment_rail !== tx.destination.payment_rail;

        // Get flag icon
        const flagIcon = getFlagForWalletTransaction(tx);

        // Format dates
        const createdDate = new Date(tx.created_at);
        const formattedDate = formatDate(createdDate);
        const formattedTime = formatTime(createdDate);
        const timeAgo = getTimeAgo(createdDate);

        return {
          id: tx.id || `tx_${index}_${tx.created_at}`,
          amount: tx.amount,
          formattedAmount,
          developerFee: tx.developer_fee,
          createdAt: tx.created_at,
          updatedAt: tx.updated_at,
          customerId: tx.customer_id,
          sourceCurrency: tx.source.currency.toUpperCase(),
          sourcePaymentRail: tx.source.payment_rail,
          destinationCurrency: tx.destination.currency.toUpperCase(),
          destinationPaymentRail: tx.destination.payment_rail,
          state,
          statusText,
          isCrossChain,
          direction,
          flagIcon,
          formattedDate,
          formattedTime,
          timeAgo,
          description,
        };
      });

      console.log(`✅ Formatted ${formattedTransactions.length} wallet history transactions`);

      return {
        success: true,
        data: formattedTransactions,
        hasMore: transactions.length === limit,
        total: transactions.length,
      };
    } catch (error) {
      console.error('💥 Error fetching wallet history:', error);
      return {
        success: false,
        error: `Wallet history fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
};

/**
 * Determine transaction direction and description based on Bridge data
 *
 * Updated to handle Peyo-to-Peyo (P2P) transfers correctly.
 * P2P transfers have bridge_wallet_id in destination but payment_rail is the chain (e.g., "solana").
 */
function determineTransactionDirection(tx: BridgeWalletTransaction): {
  direction: 'incoming' | 'outgoing' | 'conversion';
  description: string;
} {
  const sourceRail = tx.source.payment_rail;
  const destRail = tx.destination.payment_rail;
  const sourceCurrency = tx.source.currency.toUpperCase();
  const destCurrency = tx.destination.currency.toUpperCase();

  // Check if this is a Peyo-to-Peyo (P2P) transfer
  // P2P transfers have bridge_wallet_id in destination (not to_address)
  const isP2P = tx.destination.bridge_wallet_id !== undefined;
  const hasOnBehalfOf = tx.on_behalf_of !== undefined;

  // Handle P2P transfers (Peyo to Peyo)
  if (isP2P) {
    // For P2P transfers, direction depends on on_behalf_of
    // Since we're showing wallet history for a specific user,
    // we need to check if this transfer was created by them or for them

    // If source is bridge_wallet, it means user is sending
    if (sourceRail === 'bridge_wallet') {
      return {
        direction: 'outgoing',
        description: 'Envío a usuario Peyo'
      };
    } else {
      // If destination is bridge_wallet (with bridge_wallet_id), user is receiving
      return {
        direction: 'incoming',
        description: 'Recibido de usuario Peyo'
      };
    }
  }

  // Handle external transfers (non-P2P)
  if (sourceRail === 'bridge_wallet' && destRail !== 'bridge_wallet') {
    // Outgoing from bridge wallet to external rail (blockchain or bank)
    return {
      direction: 'outgoing',
      description: `Retiro · ${formatPaymentRail(destRail)}`
    };
  } else if (sourceRail !== 'bridge_wallet' && destRail === 'bridge_wallet') {
    // Incoming to bridge wallet from external rail
    return {
      direction: 'incoming',
      description: `Depósito · ${formatPaymentRail(sourceRail)}`
    };
  } else if (sourceRail !== destRail) {
    // Cross-chain conversion
    return {
      direction: 'conversion',
      description: `Conversión ${formatPaymentRail(sourceRail)} → ${formatPaymentRail(destRail)}`
    };
  } else {
    // Same rail transfer
    return {
      direction: 'conversion',
      description: `Transferencia ${sourceCurrency} → ${destCurrency}`
    };
  }
}

/**
 * Format payment rail name for display
 */
function formatPaymentRail(rail: string): string {
  const railNames: Record<string, string> = {
    'bridge_wallet': 'Wallet',
    'solana': 'Solana',
    'polygon': 'Polygon',
    'ethereum': 'Ethereum',
    'bitcoin': 'Bitcoin',
    'arbitrum': 'Arbitrum',
    'optimism': 'Optimism',
    'base': 'Base',
    'avalanche': 'Avalanche',
    'bsc': 'BSC',
  };
  
  return railNames[rail] || rail.charAt(0).toUpperCase() + rail.slice(1);
}

/**
 * Format transaction amount with sign and currency
 */
function formatTransactionAmount(amount: number, direction: 'incoming' | 'outgoing' | 'conversion', currency: string): string {
  const sign = direction === 'incoming' ? '+' : '-';
  const formattedNumber = formatAmountDisplay(Math.abs(amount).toString(), currency);
  return `${sign}${formattedNumber} ${currency.toUpperCase()}`;
}

/**
 * Get transaction status information
 */
function getTransactionStatus(tx: BridgeWalletTransaction): {
  statusText: string;
  state: string;
} {
  const state = tx.state || 'unknown';
  
  switch (state.toLowerCase()) {
    case 'completed':
      return { statusText: 'Completada', state };
    case 'pending':
      return { statusText: 'Pendiente', state };
    case 'in_review':
      return { statusText: 'En revisión', state };
    case 'failed':
      return { statusText: 'Fallida', state };
    case 'cancelled':
      return { statusText: 'Cancelada', state };
    default:
      // Try to infer from timestamps
      const created = new Date(tx.created_at);
      const updated = new Date(tx.updated_at);
      const timeDiff = updated.getTime() - created.getTime();
      
      if (timeDiff > 60000) { // More than 1 minute difference
        return { statusText: 'Completada', state: 'completed' };
      } else {
        return { statusText: 'Procesando', state: 'pending' };
      }
  }
}

/**
 * Get flag icon for wallet transaction
 */
function getFlagForWalletTransaction(tx: BridgeWalletTransaction): string {
  const sourceRail = tx.source.payment_rail?.toLowerCase();
  const destRail = tx.destination.payment_rail?.toLowerCase();
  
  // Map payment rails to flags
  const railFlags: Record<string, string> = {
    'solana': '🟣',
    'polygon': '🟣',
    'ethereum': '🔷',
    'bitcoin': '🟡',
    'arbitrum': '🔵',
    'optimism': '🔴',
    'base': '🔵',
    'avalanche': '🔴',
    'bsc': '🟡',
    'bridge_wallet': '🌉',
  };
  
  // Use destination rail if available, otherwise source rail
  const rail = destRail || sourceRail;
  if (rail && railFlags[rail]) {
    return railFlags[rail];
  }
  
  // Default crypto flag
  return '💎';
}

/**
 * Format date for display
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
 * Format time for display
 */
function formatTime(date: Date): string {
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

/**
 * Get relative time ago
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