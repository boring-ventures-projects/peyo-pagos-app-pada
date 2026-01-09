import { LoadingScreen } from '@/app/components/LoadingScreen';
import { EnhancedLoadingScreen } from '@/app/components/EnhancedLoadingScreen';
import { useAuthStore } from '@/app/store/authStore';
import { usePreloadHomeData } from '@/app/hooks/usePreloadHomeData';
import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';

export default function AuthLoadingScreen() {
  const { isAuthenticated, isLoading, restoreSession } = useAuthStore();
  const { preloadHomeData, progress } = usePreloadHomeData();
  const [isPreloading, setIsPreloading] = useState(false);
  const [preloadCompleted, setPreloadCompleted] = useState(false);
  const [currentProgress, setCurrentProgress] = useState({ progress: 0, message: 'Iniciando...' });

  useEffect(() => {
    const bootstrapAsync = async () => {
      console.log('🚀 Starting bootstrap process...');
      
      // FASE 1: Restaurar sesión
      await restoreSession();
      
      // FASE 2: Cargar user tag
      const { isAuthenticated, userTag, loadUserTag } = useAuthStore.getState();
      if (isAuthenticated && !userTag) {
        console.log('🏷️ Loading user tag after session restoration...');
        try {
          await loadUserTag();
        } catch (error) {
          console.error('❌ Error loading user tag during restoration:', error);
        }
      }

      // FASE 3: Pre-cargar datos del home si está autenticado
      if (isAuthenticated) {
        console.log('🚀 User authenticated, starting home data preload...');
        setIsPreloading(true);
        
        try {
          const preloadResult = await preloadHomeData((progressData) => {
            setCurrentProgress(progressData);
          });
          if (preloadResult.success) {
            console.log('🚀 ✅ Home data preload completed successfully');
            setPreloadCompleted(true);
          } else {
            console.log('🚀 ⚠️ Home data preload failed:', preloadResult.error);
            // Continuar anyway - home.tsx manejará la carga normal
            setPreloadCompleted(true);
          }
        } catch (error) {
          console.error('🚀 ❌ Error during home data preload:', error);
          setPreloadCompleted(true);
        } finally {
          setIsPreloading(false);
        }
      }
    };

    bootstrapAsync();
  }, [restoreSession, preloadHomeData]);

  // Mostrar loading mientras carga la sesión
  if (isLoading) {
    return (
      <EnhancedLoadingScreen
        loadingText="Verificando autenticación..."
        showProgress={false}
      />
    );
  }

  // Mostrar enhanced loading con progreso durante pre-carga
  if (isPreloading) {
    return (
      <EnhancedLoadingScreen
        loadingText="Preparando tu cuenta..."
        showProgress={true}
        progress={currentProgress.progress}
        progressText={currentProgress.message}
      />
    );
  }

  if (isAuthenticated && preloadCompleted) {
    const { kycStatus, user, profile } = useAuthStore.getState();
    
    console.log('🚀 Loading screen decision point:', {
      isAuthenticated,
      preloadCompleted,
      kycStatus,
      userId: user?.id,
      hasProfile: !!profile,
      profileEmail: profile?.email
    });
    
    // Force KYC flow for users without profile (newly registered users)
    if (!profile || !profile.email) {
      console.log('🚀 No profile found in database, forcing KYC flow for newly registered user');
      return <Redirect href={'/(auth)/personal-info' as any} />;
    }
    
    // Check KYC status before deciding where to navigate
    if (kycStatus === 'pending' || kycStatus === 'in_progress') {
      console.log('🚀 User authenticated but KYC not completed, navigating to KYC flow');
      return <Redirect href={'/(auth)/personal-info' as any} />;
    } else {
      // Datos pre-cargados y KYC completo, navegar a home
      console.log('🚀 Navigating to home with preloaded data and completed KYC');
      return <Redirect href={'/(private)/home' as any} />;
    }
  }

  if (isAuthenticated && !preloadCompleted) {
    // Todavía esperando la pre-carga
    return <LoadingScreen />;
  }

  // Si no está autenticado, redirigir al onboarding
  return <Redirect href={'/(public)/onboarding/welcome' as any} />;
} 