import { ImageFile } from '@/app/components/ImagePickerModal';
import { LoadingScreen } from '@/app/components/LoadingScreen';
import { EnhancedLoadingScreen } from '@/app/components/EnhancedLoadingScreen';
import { usePreloadHomeData } from '@/app/hooks/usePreloadHomeData';
import { useAuthStore } from '@/app/store/authStore';
import React, { createContext, useContext, useEffect, useState } from 'react';

type AuthContextType = {
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  register: (
    email: string,
    password: string,
    profile: {
      first_name: string;
      last_name: string;
      email: string;
      phone?: string;
      avatar_url?: string;
    },
    avatar?: ImageFile | null
  ) => Promise<boolean>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    isAuthenticated,
    isLoading,
    login,
    logout,
    register,
  } = useAuthStore();

  const { preloadHomeData } = usePreloadHomeData();
  const [isPreloading, setIsPreloading] = useState(false);
  const [preloadCompleted, setPreloadCompleted] = useState(false);
  const [currentProgress, setCurrentProgress] = useState({ progress: 0, message: 'Iniciando...' });

  // Preload data when user becomes authenticated - OPTIMIZED: No forced timeout
  useEffect(() => {
    const runPreload = async () => {
      if (isAuthenticated && !isLoading && !preloadCompleted) {
        console.log('🚀 AuthProvider: User authenticated, starting OPTIMIZED preload...');
        setIsPreloading(true);
        
        try {
          // OPTIMIZED: Let preload run at its natural speed (Supabase-first approach)
          // No artificial timeout - data loads from cache in <1 second typically
          const result = await preloadHomeData((progressData) => {
            setCurrentProgress(progressData);
          });
          
          if (result.success) {
            console.log('🚀 ✅ AuthProvider: OPTIMIZED preload completed successfully');
          } else {
            console.log('🚀 ⚠️ AuthProvider: Preload failed, continuing with fallback:', result.error);
          }
          setPreloadCompleted(true);
        } catch (error) {
          console.error('🚀 ❌ AuthProvider: Error during preload, continuing:', error);
          setPreloadCompleted(true);
        } finally {
          // Immediate transition for cached data, brief delay for fresh data
          setIsPreloading(false);
        }
      }
    };

    runPreload();
  }, [isAuthenticated, isLoading, preloadCompleted, preloadHomeData]);

  // Reset preload state when user logs out
  useEffect(() => {
    if (!isAuthenticated) {
      setIsPreloading(false);
      setPreloadCompleted(false);
      setCurrentProgress({ progress: 0, message: 'Iniciando...' });
    }
  }, [isAuthenticated]);

  // Show basic loading screen during initial auth check
  if (isLoading) {
    return (
      <EnhancedLoadingScreen
        loadingText="Verificando autenticación..."
        showProgress={false}
      />
    );
  }

  // Show enhanced loading with progress during preload
  if (isAuthenticated && isPreloading) {
    return (
      <EnhancedLoadingScreen
        loadingText="Preparando tu cuenta..."
        showProgress={true}
        progress={currentProgress.progress}
        progressText={currentProgress.message}
      />
    );
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading: isLoading || isPreloading,
        login,
        logout,
        register,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthProvider; 