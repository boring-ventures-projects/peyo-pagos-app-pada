import { walletBalanceService } from '@/app/services/walletBalanceService';
import { useAuthStore } from '@/app/store/authStore';
import { useBridgeStore } from '@/app/store/bridgeStore';
import { useQuery } from '@tanstack/react-query';

export function useTransactionsQuery(limit: number = 50) {
  const { bridgeCustomerId } = useBridgeStore();
  const { isAuthenticated, user } = useAuthStore();

  return useQuery({
    queryKey: ['transactions', bridgeCustomerId, limit],
    queryFn: async () => {
      if (!bridgeCustomerId) {
        throw new Error('No Bridge customer ID available');
      }
      
      if (!isAuthenticated || !user) {
        throw new Error('User not authenticated');
      }
      
      // console.log('🔄 Fetching transactions via TanStack Query...');
      const result = await walletBalanceService.getRecentTransactions(bridgeCustomerId, limit);
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch transactions');
      }
      
      console.log('✅ Transactions fetched successfully:', result.data?.length);
      return result.data || [];
    },
    enabled: !!bridgeCustomerId && isAuthenticated && !!user,
    refetchInterval: 60000, // 1 minuto
    staleTime: 45000, // 45 segundos
  });
} 