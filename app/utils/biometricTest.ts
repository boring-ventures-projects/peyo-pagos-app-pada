import * as LocalAuthentication from 'expo-local-authentication';

/**
 * Quick Face ID test utility - use this to test if Face ID works after rebuild
 */
export async function testFaceIDConfiguration() {
  try {
    console.log('🔐 Testing Face ID configuration...');
    
    // Check hardware availability
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    console.log('🔐 Has biometric hardware:', hasHardware);
    
    // Check enrollment
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    console.log('🔐 User enrolled:', isEnrolled);
    
    // Get supported types
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    console.log('🔐 Supported types:', types);
    
    if (!hasHardware || !isEnrolled) {
      return { success: false, error: 'No biometric available or enrolled' };
    }
    
    // Test authentication with minimal config
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Test Face ID Configuration',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false, // Allow fallback for testing
      requireConfirmation: false,
    });
    
    console.log('🔐 Test result:', result);
    return result;
    
  } catch (error) {
    console.error('🔐 Test error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Check if app needs rebuild for Face ID
 */
export async function checkIfRebuildNeeded() {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Permission Check',
      cancelLabel: 'Cancel',
      disableDeviceFallback: true,
      requireConfirmation: false,
    });
    
    // If we get missing_usage_description, rebuild is needed
    if (!result.success && result.error === 'missing_usage_description' as any) {
      console.warn('⚠️ App needs rebuild for Face ID permissions');
      return { needsRebuild: true, reason: 'missing_usage_description' };
    }
    
    return { needsRebuild: false, result };
    
  } catch (error) {
    console.error('Permission check error:', error);
    return { needsRebuild: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}