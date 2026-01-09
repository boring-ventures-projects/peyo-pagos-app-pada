import { supabase } from './supabaseClient';
import { useAuthStore } from '../store/authStore';
import useBridgeStore from '../store/bridgeStore';
import { useGeoStore } from '../store/geoStore';

interface UserProfileData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  address?: {
    streetLine1: string;
    streetLine2?: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  bridgeCustomerId?: string;
}

/**
 * Service to retrieve user profile data for auto-populating bank account forms
 */
export const userDataService = {
  /**
   * Get user profile data from KYC profiles for auto-population
   */
  getUserProfileData: async (): Promise<{ success: boolean; data?: UserProfileData; error?: string }> => {
    try {
      const { user } = useAuthStore.getState();
      if (!user) {
        return { success: false, error: 'User not authenticated' };
      }

      // Get profile and kyc data from database
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select(`
          id,
          first_name,
          last_name,
          email,
          kyc_profiles!inner (
            first_name,
            last_name,
            email,
            phone,
            birth_date,
            bridge_customer_id,
            addresses (
              street_line_1,
              street_line_2,
              city,
              subdivision,
              postal_code,
              country
            )
          )
        `)
        .eq('userId', user.id)
        .single();

      if (profileError) {
        console.error('❌ Error fetching profile data:', profileError);
        return { success: false, error: 'Failed to fetch profile data' };
      }

      if (!profileData || !profileData.kyc_profiles || profileData.kyc_profiles.length === 0) {
        return { success: false, error: 'No KYC profile found' };
      }

      const kycProfile = profileData.kyc_profiles[0];
      const address = kycProfile.addresses[0];

      // Map country codes from database format to form format
      const mapCountryToDestination = (country: string): string => {
        const countryMap: Record<string, string> = {
          'BOL': 'bo',
          'USA': 'us', 
          'US': 'us',
          'ESP': 'eu',
          'DEU': 'eu',
          'FRA': 'eu',
          'ITA': 'eu',
          'NLD': 'eu',
          'MEX': 'mx',
          'MX': 'mx'
        };
        return countryMap[country.toUpperCase()] || country.toLowerCase();
      };

      // Get geo data for country detection
      const { geo } = useGeoStore.getState();
      
      const userData: UserProfileData = {
        firstName: kycProfile.first_name || profileData.first_name || '',
        lastName: kycProfile.last_name || profileData.last_name || '',
        email: kycProfile.email || profileData.email || user.email || '',
        phone: kycProfile.phone || '',
        birthDate: kycProfile.birth_date || '',
        bridgeCustomerId: kycProfile.bridge_customer_id || '',
        address: address ? {
          streetLine1: address.street_line_1 || '',
          streetLine2: address.street_line_2 || undefined,
          city: address.city || '',
          state: address.subdivision || '',
          postalCode: address.postal_code || '',
          country: address.country || geo?.countryCode || 'BO'
        } : undefined
      };

      return { success: true, data: userData };
    } catch (error) {
      console.error('❌ Error in getUserProfileData:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  },

  /**
   * Get Bridge customer ID from store or database
   */
  getBridgeCustomerId: async (): Promise<string | null> => {
    // Try to get from store first
    const bridgeState = useBridgeStore.getState();
    if (bridgeState.bridgeCustomerId) {
      return bridgeState.bridgeCustomerId;
    }

    // Fallback to database
    try {
      const { user } = useAuthStore.getState();
      if (!user) return null;

      const { data } = await supabase
        .from('profiles')
        .select(`
          kyc_profiles (
            bridge_customer_id
          )
        `)
        .eq('userId', user.id)
        .single();

      return data?.kyc_profiles?.[0]?.bridge_customer_id || null;
    } catch (error) {
      console.error('❌ Error getting bridge customer ID:', error);
      return null;
    }
  },

  /**
   * Map user data to form initial values based on destination country
   */
  mapUserDataToFormValues: (userData: UserProfileData, destination: string) => {
    const isUS = destination.toLowerCase() === 'us';
    const isMX = destination.toLowerCase() === 'mx';
    const isEU = !isUS && !isMX;

    // Base form values
    const baseValues = {
      // Legacy fields (hidden but kept for compatibility)
      nombres: userData.firstName || '',
      apellidos: userData.lastName || '',
      banco: '',
      numeroCuenta: '',
    };

    // US-specific fields
    if (isUS) {
      return {
        ...baseValues,
        routingNumber: '',
        accountType: 'checking' as const,
        accountOwnerTypeUS: 'individual' as const,
        firstNameUS: userData.firstName || '',
        lastNameUS: userData.lastName || '',
        businessNameUS: '',
        // Address fields
        street_line_1: userData.address?.streetLine1 || '',
        street_line_2: userData.address?.streetLine2 || '',
        city: userData.address?.city || '',
        state: userData.address?.state || '',
        postal_code: userData.address?.postalCode || '',
        // Unused fields
        clabeNumber: '',
        firstNameMX: '',
        lastNameMX: '',
        iban: '',
        bic: '',
        accountOwnerType: 'individual' as const,
        firstName: '',
        lastName: '',
        businessName: '',
      };
    }

    // Mexico-specific fields
    if (isMX) {
      return {
        ...baseValues,
        clabeNumber: '',
        firstNameMX: userData.firstName || '',
        lastNameMX: userData.lastName || '',
        // Unused fields
        routingNumber: '',
        accountType: 'checking' as const,
        accountOwnerTypeUS: 'individual' as const,
        firstNameUS: '',
        lastNameUS: '',
        businessNameUS: '',
        street_line_1: '',
        street_line_2: '',
        city: '',
        state: '',
        postal_code: '',
        iban: '',
        bic: '',
        accountOwnerType: 'individual' as const,
        firstName: '',
        lastName: '',
        businessName: '',
      };
    }

    // EU/IBAN-specific fields
    return {
      ...baseValues,
      iban: '',
      bic: '',
      accountOwnerType: 'individual' as const,
      firstName: userData.firstName || '',
      lastName: userData.lastName || '',
      businessName: '',
      // Unused fields
      routingNumber: '',
      accountType: 'checking' as const,
      accountOwnerTypeUS: 'individual' as const,
      firstNameUS: '',
      lastNameUS: '',
      businessNameUS: '',
      street_line_1: '',
      street_line_2: '',
      city: '',
      state: '',
      postal_code: '',
      clabeNumber: '',
      firstNameMX: '',
      lastNameMX: '',
    };
  }
};

export type { UserProfileData };