import { supabase } from './supabaseClient';

// UUID generator for React Native
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export type AddressBookNetwork = 
  | 'stellar'
  | 'polygon'
  | 'ethereum'
  | 'arbitrum'
  | 'base';

export type AddressBookAddressType = 'external' | 'internal' | 'exchange' | 'contract';

export interface AddressBookEntry {
  id: string;
  createdAt: string;
  updatedAt: string;
  profile_id: string;
  name: string;
  address: string;
  network: AddressBookNetwork;
  memo?: string;
  tag?: string;
  description?: string;
  is_favorite: boolean;
  usage_count: number;
  last_used_at?: string;
  verified_at?: string;
  is_verified: boolean;
  address_type: AddressBookAddressType;
  metadata?: Record<string, any>;
}

export interface CreateAddressBookEntryInput {
  name: string;
  address: string;
  network: AddressBookNetwork;
  memo?: string;
  tag?: string;
  description?: string;
  is_favorite?: boolean;
  address_type?: AddressBookAddressType;
  metadata?: Record<string, any>;
}

export interface UpdateAddressBookEntryInput {
  name?: string;
  memo?: string;
  tag?: string;
  description?: string;
  is_favorite?: boolean;
  address_type?: AddressBookAddressType;
  metadata?: Record<string, any>;
}

export interface AddressBookFilters {
  network?: AddressBookNetwork;
  is_favorite?: boolean;
  address_type?: AddressBookAddressType;
  search?: string;
}

interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// Network detection patterns
const NETWORK_PATTERNS: Record<AddressBookNetwork, RegExp[]> = {
  stellar: [/^G[A-Z2-7]{55}$/],
  polygon: [/^0x[a-fA-F0-9]{40}$/],
  ethereum: [/^0x[a-fA-F0-9]{40}$/],
  arbitrum: [/^0x[a-fA-F0-9]{40}$/],
  base: [/^0x[a-fA-F0-9]{40}$/],
};

export const detectAddressNetwork = (address: string): AddressBookNetwork | null => {
  for (const [network, patterns] of Object.entries(NETWORK_PATTERNS)) {
    if (patterns.some(pattern => pattern.test(address))) {
      return network as AddressBookNetwork;
    }
  }
  return null;
};

export const validateAddress = (address: string, network: AddressBookNetwork): boolean => {
  const patterns = NETWORK_PATTERNS[network];
  return patterns ? patterns.some(pattern => pattern.test(address)) : false;
};

class AddressBookService {
  /**
   * Get all address book entries for a profile
   */
  async getAddressBook(
    profileId: string,
    filters?: AddressBookFilters
  ): Promise<ServiceResponse<AddressBookEntry[]>> {
    try {
      let query = supabase
        .from('address_book')
        .select('*')
        .eq('profile_id', profileId)
        .order('is_favorite', { ascending: false })
        .order('last_used_at', { ascending: false })
        .order('createdAt', { ascending: false });

      // Apply filters
      if (filters?.network) {
        query = query.eq('network', filters.network);
      }

      if (filters?.is_favorite !== undefined) {
        query = query.eq('is_favorite', filters.is_favorite);
      }

      if (filters?.address_type) {
        query = query.eq('address_type', filters.address_type);
      }

      if (filters?.search) {
        query = query.or(`name.ilike.%${filters.search}%,address.ilike.%${filters.search}%,tag.ilike.%${filters.search}%`);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching address book:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data: data || [] };
    } catch (error) {
      console.error('Error in getAddressBook:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Create a new address book entry
   */
  async createAddressBookEntry(
    profileId: string,
    input: CreateAddressBookEntryInput
  ): Promise<ServiceResponse<AddressBookEntry>> {
    try {
      // Validate address format
      if (!validateAddress(input.address, input.network)) {
        return {
          success: false,
          error: `Dirección inválida para la red ${input.network}`
        };
      }

      // Check if address already exists for this profile and network
      const { data: existing } = await supabase
        .from('address_book')
        .select('id')
        .eq('profile_id', profileId)
        .eq('address', input.address)
        .eq('network', input.network)
        .single();

      if (existing) {
        return {
          success: false,
          error: 'Esta dirección ya existe en tu libro de direcciones'
        };
      }

      const now = new Date().toISOString();
      const entryData = {
        id: generateUUID(),
        profile_id: profileId,
        createdAt: now,
        updatedAt: now,
        usage_count: 0,
        is_verified: false,
        address_type: input.address_type || 'external',
        is_favorite: input.is_favorite || false,
        ...input,
      };

      const { data, error } = await supabase
        .from('address_book')
        .insert(entryData)
        .select()
        .single();

      if (error) {
        console.error('Error creating address book entry:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (error) {
      console.error('Error in createAddressBookEntry:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Update an address book entry
   */
  async updateAddressBookEntry(
    entryId: string,
    input: UpdateAddressBookEntryInput
  ): Promise<ServiceResponse<AddressBookEntry>> {
    try {
      const { data, error } = await supabase
        .from('address_book')
        .update({
          ...input,
          updatedAt: new Date().toISOString(),
        })
        .eq('id', entryId)
        .select()
        .single();

      if (error) {
        console.error('Error updating address book entry:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (error) {
      console.error('Error in updateAddressBookEntry:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Delete an address book entry
   */
  async deleteAddressBookEntry(entryId: string): Promise<ServiceResponse<boolean>> {
    try {
      const { error } = await supabase
        .from('address_book')
        .delete()
        .eq('id', entryId);

      if (error) {
        console.error('Error deleting address book entry:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data: true };
    } catch (error) {
      console.error('Error in deleteAddressBookEntry:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Toggle favorite status
   */
  async toggleFavorite(entryId: string, isFavorite: boolean): Promise<ServiceResponse<AddressBookEntry>> {
    return this.updateAddressBookEntry(entryId, { is_favorite: isFavorite });
  }

  /**
   * Increment usage count when an address is used
   */
  async incrementUsage(entryId: string): Promise<ServiceResponse<boolean>> {
    try {
      const { error } = await supabase.rpc('increment_address_usage', {
        entry_id: entryId,
        used_at: new Date().toISOString()
      });

      if (error) {
        console.error('Error incrementing usage:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data: true };
    } catch (error) {
      console.error('Error in incrementUsage:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get frequently used addresses
   */
  async getFrequentAddresses(profileId: string, limit: number = 5): Promise<ServiceResponse<AddressBookEntry[]>> {
    try {
      const { data, error } = await supabase
        .from('address_book')
        .select('*')
        .eq('profile_id', profileId)
        .gt('usage_count', 0)
        .order('usage_count', { ascending: false })
        .order('last_used_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Error fetching frequent addresses:', error);
        return { success: false, error: error.message };
      }

      return { success: true, data: data || [] };
    } catch (error) {
      console.error('Error in getFrequentAddresses:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get network statistics
   */
  async getNetworkStats(profileId: string): Promise<ServiceResponse<Partial<Record<AddressBookNetwork, number>>>> {
    try {
      const { data, error } = await supabase
        .from('address_book')
        .select('network')
        .eq('profile_id', profileId);

      if (error) {
        console.error('Error fetching network stats:', error);
        return { success: false, error: error.message };
      }

      const stats = (data || []).reduce((acc: Partial<Record<AddressBookNetwork, number>>, entry: { network: AddressBookNetwork }) => {
        acc[entry.network] = (acc[entry.network] || 0) + 1;
        return acc;
      }, {} as Partial<Record<AddressBookNetwork, number>>);

      return { success: true, data: stats };
    } catch (error) {
      console.error('Error in getNetworkStats:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

export const addressBookService = new AddressBookService();
export default addressBookService;