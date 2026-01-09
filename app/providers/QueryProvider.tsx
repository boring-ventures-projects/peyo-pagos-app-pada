import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { ReactNode } from 'react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Refetch automático cada minuto - but only when authenticated
      refetchInterval: (query) => {
        // Check authentication status before setting up automatic refetch
        try {
          const authModule = require('../store/authStore');
          const { isAuthenticated } = authModule.useAuthStore?.getState() || {};
          return isAuthenticated ? 60000 : false;
        } catch (error) {
          // Fallback if auth store not available
          return false;
        }
      },
      refetchIntervalInBackground: true,
      refetchOnWindowFocus: (query) => {
        // Only refetch on window focus if authenticated
        try {
          const authModule = require('../store/authStore');
          const { isAuthenticated } = authModule.useAuthStore?.getState() || {};
          return isAuthenticated;
        } catch (error) {
          return false;
        }
      },
      refetchOnReconnect: (query) => {
        // Only refetch on reconnect if authenticated
        try {
          const authModule = require('../store/authStore');
          const { isAuthenticated } = authModule.useAuthStore?.getState() || {};
          return isAuthenticated;
        } catch (error) {
          return false;
        }
      },
      // Cache por 2 minutos
      staleTime: 2 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      // Retry policy with authentication awareness
      retry: (failureCount, error) => {
        // Don't retry on authentication errors
        if ((error as any)?.message?.includes('not authenticated') || 
            (error as any)?.message?.includes('User not authenticated')) {
          console.log('🚫 Query retry cancelled: Authentication error detected');
          return false;
        }
        return failureCount < 3;
      },
      retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: 1,
    },
  },
});

interface QueryProviderProps {
  children: ReactNode;
}

export function QueryProvider({ children }: QueryProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

export { queryClient };
