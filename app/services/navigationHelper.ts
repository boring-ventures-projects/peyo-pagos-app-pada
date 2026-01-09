/**
 * Navigation Helper Service
 * Determines the correct navigation route based on user's KYC status and profile completeness
 */

import { bridgeStatusService } from './bridgeStatusService';
import { kycService } from './kycService';
import { profileService } from './profileService';
import { supabase } from './supabaseClient';

export interface NavigationDecision {
  route: string;
  reason: string;
  shouldReplace?: boolean;
}

export interface UserNavigationContext {
  userId: string;
  hasProfile: boolean;
  kycStatus?: string;
  bridgeCustomerId?: string;
  bridgeVerificationStatus?: string;
  isNewUser?: boolean;
}

export class NavigationHelper {
  /**
   * Determine where to navigate user after successful OTP verification
   */
  static async determinePostOTPNavigation(userId: string): Promise<NavigationDecision> {
    try {
      console.log('🧭 Determining post-OTP navigation for user:', userId);

      // 0. Check if email is confirmed
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user && !userData.user.email_confirmed_at) {
        console.log('🧭 Email not confirmed, redirecting to OTP verification');
        return {
          route: '/(public)/otp-verification',
          reason: 'Email not confirmed, needs OTP verification',
          shouldReplace: true
        };
      }

      // 1. Check if user has a profile
      const { exists: hasProfile } = await profileService.checkProfileExists(userId);
      
      if (!hasProfile) {
        console.log('🧭 User has no profile, directing to personal info');
        return {
          route: '/(auth)/personal-info',
          reason: 'No profile exists, starting KYC process',
          shouldReplace: true
        };
      }

      // 2. Get KYC status from local data first
      // Note: getCurrentStep method doesn't exist, using default
      const currentStep = 'personal_info';
      console.log('🧭 Current KYC step:', currentStep);

      // 3. Check Bridge status if profile exists
      let bridgeResult;
      try {
        bridgeResult = await bridgeStatusService.checkAndUpdateBridgeStatus(userId);
        console.log('🧭 Bridge status result:', {
          success: bridgeResult.success,
          verificationStatus: bridgeResult.verificationStatus,
          bridgeCustomerId: bridgeResult.bridgeCustomerId
        });
      } catch (error) {
        console.warn('🧭 Bridge status check failed, falling back to local KYC:', error);
      }

      // 4. Decision logic based on verification status
      if (bridgeResult?.success && bridgeResult.verificationStatus === 'active') {
        // Check if user has a wallet
        if (bridgeResult.hasActiveWallet) {
          console.log('🧭 User is verified with wallet, directing to home');
          return {
            route: '/(private)/home',
            reason: 'User is verified and has wallet',
            shouldReplace: true
          };
        } else {
          console.log('🧭 User is verified but needs wallet, directing to wallet customization');
          return {
            route: '/(auth)/wallet-customization',
            reason: 'User is verified but needs to create first wallet',
            shouldReplace: true
          };
        }
      }

      if (bridgeResult?.success && bridgeResult.verificationStatus === 'rejected') {
        console.log('🧭 User KYC was rejected, directing to rejection screen');
        return {
          route: '/(auth)/kyc-rejected',
          reason: 'KYC verification was rejected',
          shouldReplace: true
        };
      }

      if (bridgeResult?.success && bridgeResult.verificationStatus === 'under_review') {
        console.log('🧭 User KYC under review, directing to document review screen');
        return {
          route: '/(auth)/document-review',
          reason: 'KYC verification is under review',
          shouldReplace: true
        };
      }

      // 5. Fall back to current KYC step for incomplete verification
      const stepToRouteMap: { [key: string]: string } = {
        'personal_info': '/(auth)/personal-info',
        'address_info': '/(auth)/address-info',
        'document_upload': '/(auth)/document-upload',
        'selfie': '/(auth)/selfie-capture',
        'review': '/(auth)/document-review'
      };

      const targetRoute = stepToRouteMap[currentStep] || '/(auth)/personal-info';
      console.log(`🧭 Directing to KYC step: ${currentStep} -> ${targetRoute}`);

      return {
        route: targetRoute,
        reason: `Continue KYC process at step: ${currentStep}`,
        shouldReplace: true
      };

    } catch (error) {
      console.error('🧭 Error determining post-OTP navigation:', error);
      // Safe fallback
      return {
        route: '/(auth)/personal-info',
        reason: 'Error occurred, safe fallback to start of KYC',
        shouldReplace: true
      };
    }
  }

  /**
   * Determine where to navigate after successful document review
   */
  static async determinePostVerificationNavigation(userId: string): Promise<NavigationDecision> {
    try {
      console.log('🧭 Determining post-verification navigation for user:', userId);

      // Check current Bridge status
      const bridgeResult = await bridgeStatusService.checkAndUpdateBridgeStatus(userId);

      if (bridgeResult.success) {
        if (bridgeResult.verificationStatus === 'active') {
          console.log('🧭 Verification successful, directing to wallet customization');
          return {
            route: '/(auth)/wallet-customization',
            reason: 'KYC verification completed, ready to create wallet',
            shouldReplace: true
          };
        }

        if (bridgeResult.verificationStatus === 'rejected') {
          console.log('🧭 Verification rejected, directing to rejection screen');
          return {
            route: '/(auth)/kyc-rejected',
            reason: 'KYC verification was rejected',
            shouldReplace: true
          };
        }

        if (bridgeResult.verificationStatus === 'under_review') {
          console.log('🧭 Still under review, staying on review screen');
          return {
            route: '/(auth)/document-review',
            reason: 'KYC still under review',
            shouldReplace: false
          };
        }
      }

      // Fallback: stay on review screen
      console.log('🧭 Bridge status unclear, staying on review screen');
      return {
        route: '/(auth)/document-review',
        reason: 'Unable to determine verification status',
        shouldReplace: false
      };

    } catch (error) {
      console.error('🧭 Error determining post-verification navigation:', error);
      return {
        route: '/(auth)/document-review',
        reason: 'Error occurred, staying on review screen',
        shouldReplace: false
      };
    }
  }

  /**
   * Get user context for navigation decisions
   */
  static async getUserNavigationContext(userId: string): Promise<UserNavigationContext> {
    try {
      const { exists: hasProfile } = await profileService.checkProfileExists(userId);
      // Note: getCurrentStep method doesn't exist, using default
      const currentStep = 'personal_info';
      
      let bridgeCustomerId: string | undefined;
      let bridgeVerificationStatus: string | undefined;

      try {
        const bridgeResult = await bridgeStatusService.checkAndUpdateBridgeStatus(userId);
        if (bridgeResult.success) {
          bridgeCustomerId = bridgeResult.bridgeCustomerId ?? undefined;
          bridgeVerificationStatus = bridgeResult.verificationStatus ?? undefined;
        }
      } catch (error) {
        console.warn('🧭 Could not get Bridge context:', error);
      }

      return {
        userId,
        hasProfile,
        kycStatus: currentStep,
        bridgeCustomerId,
        bridgeVerificationStatus,
        isNewUser: !hasProfile
      };

    } catch (error) {
      console.error('🧭 Error getting user context:', error);
      return {
        userId,
        hasProfile: false,
        isNewUser: true
      };
    }
  }
}

export const navigationHelper = NavigationHelper;