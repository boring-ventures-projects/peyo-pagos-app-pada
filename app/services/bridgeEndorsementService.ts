/**
 * Bridge Endorsement Service
 *
 * Handles automatic endorsement management for Bridge customers
 */

import { supabase } from './supabaseClient';
import { getBridgeConfig } from '../lib/bridge-config';

// DEPRECATED: No longer using environment variables directly for API key
// Configuration is now fetched securely from backend via getBridgeConfig()

interface BridgeEndorsement {
  name: string;
  status: 'approved' | 'pending' | 'revoked';
  requirements?: {
    complete: string[];
    pending: string[];
    missing?: string[] | null;
    issues?: string[];
  };
}

interface BridgeCustomerResponse {
  id: string;
  endorsements: BridgeEndorsement[];
  [key: string]: any;
}

interface EndorsementUpdateResult {
  success: boolean;
  endorsements?: BridgeEndorsement[];
  error?: string;
}

/**
 * Updates customer endorsements in Bridge API
 */
export const updateBridgeEndorsements = async (
  customerId: string,
  endorsements: string[]
): Promise<EndorsementUpdateResult> => {
  try {
    // Get Bridge configuration from secure backend
    const bridgeConfig = await getBridgeConfig();

    if (!bridgeConfig.apiUrl || !bridgeConfig.apiKey) {
      throw new Error('Bridge API configuration missing');
    }

    console.log('🔧 Updating Bridge endorsements for customer:', customerId);
    console.log('🔧 Requested endorsements:', endorsements);

    const response = await fetch(`${bridgeConfig.apiUrl}/customers/${customerId}`, {
      method: 'PUT',
      headers: {
        'Api-Key': bridgeConfig.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        endorsements
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(`Bridge API error: ${response.status} - ${errorData?.message || response.statusText}`);
    }

    const data: BridgeCustomerResponse = await response.json();
    
    console.log('✅ Bridge endorsements updated successfully');
    console.log('✅ Current endorsements:', data.endorsements?.map(e => `${e.name}: ${e.status}`));

    return {
      success: true,
      endorsements: data.endorsements
    };

  } catch (error) {
    console.error('❌ Error updating Bridge endorsements:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Gets current endorsements for a customer from Bridge
 */
export const getBridgeEndorsements = async (customerId: string): Promise<BridgeEndorsement[]> => {
  try {
    // Get Bridge configuration from secure backend
    const bridgeConfig = await getBridgeConfig();

    if (!bridgeConfig.apiUrl || !bridgeConfig.apiKey) {
      throw new Error('Bridge API configuration missing');
    }

    const response = await fetch(`${bridgeConfig.apiUrl}/customers/${customerId}`, {
      method: 'GET',
      headers: {
        'Api-Key': bridgeConfig.apiKey,
      }
    });

    if (!response.ok) {
      throw new Error(`Bridge API error: ${response.status}`);
    }

    const data: BridgeCustomerResponse = await response.json();
    return data.endorsements || [];

  } catch (error) {
    console.error('❌ Error fetching Bridge endorsements:', error);
    return [];
  }
};

/**
 * Enables SPEI endorsement for a customer
 */
export const enableSPEIEndorsement = async (customerId: string): Promise<EndorsementUpdateResult> => {
  try {
    // Get current endorsements first
    const currentEndorsements = await getBridgeEndorsements(customerId);
    const currentEndorsementNames = currentEndorsements.map(e => e.name);
    
    // Add SPEI if not already present
    const updatedEndorsements = [...new Set([...currentEndorsementNames, 'spei'])];
    
    console.log('🔧 Current endorsements:', currentEndorsementNames);
    console.log('🔧 Updated endorsements:', updatedEndorsements);
    
    return await updateBridgeEndorsements(customerId, updatedEndorsements);
    
  } catch (error) {
    console.error('❌ Error enabling SPEI endorsement:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Updates endorsements in Supabase database
 */
export const updateSupabaseEndorsements = async (
  kycProfileId: string,
  bridgeEndorsements: BridgeEndorsement[]
): Promise<boolean> => {
  try {
    console.log('💾 Updating Supabase endorsements for KYC profile:', kycProfileId);
    
    // Get existing endorsements
    const { data: existingEndorsements } = await supabase
      .from('endorsements')
      .select('endorsement_type')
      .eq('kyc_profile_id', kycProfileId);

    const existingTypes = existingEndorsements?.map(e => e.endorsement_type) || [];
    
    // Insert new endorsements
    const newEndorsements = bridgeEndorsements
      .filter(e => !existingTypes.includes(e.name as any))
      .map(endorsement => ({
        id: crypto.randomUUID(), // Generate UUID for primary key
        kyc_profile_id: kycProfileId,
        endorsement_type: endorsement.name,
        status: endorsement.status === 'approved' ? 'approved' : 'incomplete',
        requirements: endorsement.requirements ? JSON.stringify(endorsement.requirements) : null,
        updatedAt: new Date().toISOString()
      }));

    if (newEndorsements.length > 0) {
      const { error } = await supabase
        .from('endorsements')
        .insert(newEndorsements);

      if (error) {
        throw error;
      }

      console.log('✅ Supabase endorsements updated:', newEndorsements.map(e => e.endorsement_type));
    } else {
      console.log('ℹ️ No new endorsements to insert');
    }

    // Update existing endorsements status if needed
    for (const bridgeEndorsement of bridgeEndorsements) {
      if (existingTypes.includes(bridgeEndorsement.name as any)) {
        await supabase
          .from('endorsements')
          .update({
            status: bridgeEndorsement.status === 'approved' ? 'approved' : 'incomplete',
            requirements: bridgeEndorsement.requirements ? JSON.stringify(bridgeEndorsement.requirements) : null,
            updatedAt: new Date().toISOString()
          })
          .eq('kyc_profile_id', kycProfileId)
          .eq('endorsement_type', bridgeEndorsement.name);
      }
    }

    return true;

  } catch (error) {
    console.error('❌ Error updating Supabase endorsements:', error);
    return false;
  }
};

/**
 * Gets KYC profile ID from profile ID
 */
export const getKycProfileId = async (profileId: string): Promise<string | null> => {
  try {
    const { data, error } = await supabase
      .from('kyc_profiles')
      .select('id')
      .eq('profile_id', profileId)
      .single();

    if (error) {
      throw error;
    }

    return data?.id || null;

  } catch (error) {
    console.error('❌ Error getting KYC profile ID:', error);
    return null;
  }
};

/**
 * Complete flow to enable SPEI endorsement for a customer
 */
export const handleSPEIEndorsementFlow = async (
  customerId: string,
  profileId: string
): Promise<{ success: boolean; message: string }> => {
  try {
    console.log('🚀 Starting SPEI endorsement flow for customer:', customerId);
    
    // 1. Enable SPEI in Bridge
    const bridgeResult = await enableSPEIEndorsement(customerId);
    
    if (!bridgeResult.success) {
      return {
        success: false,
        message: `Error habilitando SPEI en Bridge: ${bridgeResult.error}`
      };
    }

    // 2. Check if SPEI endorsement was successfully added (even if incomplete)
    const speiEndorsement = bridgeResult.endorsements?.find(e => e.name === 'spei');
    if (!speiEndorsement) {
      return {
        success: false,
        message: 'No se pudo agregar el endorsement SPEI'
      };
    }

    console.log('🔍 SPEI endorsement status:', speiEndorsement.status);

    // 3. Get KYC profile ID
    const kycProfileId = await getKycProfileId(profileId);
    if (!kycProfileId) {
      return {
        success: false,
        message: 'No se encontró el perfil KYC del usuario'
      };
    }

    // 4. Update Supabase endorsements
    const supabaseResult = await updateSupabaseEndorsements(
      kycProfileId,
      bridgeResult.endorsements || []
    );

    if (!supabaseResult) {
      console.warn('⚠️ Bridge updated but Supabase sync failed');
      // Still return success since Bridge is the source of truth
    }

    console.log('✅ SPEI endorsement flow completed successfully');
    
    // Return success even if endorsement is incomplete, as Bridge has been updated
    return {
      success: true,
      message: speiEndorsement.status === 'approved' 
        ? 'SPEI habilitado y aprobado correctamente.'
        : 'SPEI habilitado correctamente (pendiente de aprobación). Puedes intentar crear la cuenta nuevamente.'
    };

  } catch (error) {
    console.error('❌ Error in SPEI endorsement flow:', error);
    return {
      success: false,
      message: 'Error interno al habilitar SPEI. Contacta a soporte.'
    };
  }
};