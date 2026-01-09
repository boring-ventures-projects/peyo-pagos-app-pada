import { supabase } from '@/app/services/supabaseClient';

interface RecipientWalletData {
  id: string;
  peyo_wallet_id: string;
  wallet_name: string;
  wallet_color?: string;
  wallet_icon?: string;
  owner_first_name: string;
  owner_last_name: string;
  bridge_customer_id: string;
  bridge_wallet_id: string;
  chain?: string;
  address?: string;
}

export const transferQrService = {
  getSenderWalletForUser: async (userId: string) => {
    // 1) Get profile.id by auth userId
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('userId', userId)
      .single();

    if (profileError || !profile) {
      return { success: false, error: profileError?.message || 'Profile not found' };
    }

    // 2) Get first active wallet ordered by createdAt
    const { data: wallet, error: walletError } = await supabase
      .from('wallets')
      .select('*')
      .eq('profile_id', profile.id)
      .eq('is_active', true)
      .order('createdAt', { ascending: true })
      .limit(1)
      .single();

    if (walletError || !wallet) {
      return { success: false, error: walletError?.message || 'Sender wallet not found' };
    }

    return { success: true, data: wallet };
  },

  getRecipientWalletByPeyoId: async (peyoWalletId: string) => {
    // 1) Get wallet by Peyo Wallet ID
    const { data: wallet, error: walletError } = await supabase
      .from('wallets')
      .select('*')
      .eq('peyo_wallet_id', peyoWalletId)
      .eq('is_active', true)
      .single();

    if (walletError || !wallet) {
      return { success: false, error: walletError?.message || 'Recipient wallet not found' };
    }

    // 2) Get owner profile basic info
    const { data: profile, error: profError } = await supabase
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', wallet.profile_id)
      .single();

    if (profError || !profile) {
      return { success: false, error: profError?.message || 'Owner profile not found' };
    }

    // 3) Get bridge_customer_id from kyc_profiles
    const { data: kyc, error: kycError } = await supabase
      .from('kyc_profiles')
      .select('bridge_customer_id')
      .eq('profile_id', wallet.profile_id)
      .single();

    const bridgeCustomer = kyc?.bridge_customer_id || null;
    if (!bridgeCustomer) {
      return { success: false, error: 'Owner without bridge_customer_id' };
    }

    const recipient: RecipientWalletData = {
      id: wallet.id,
      peyo_wallet_id: wallet.peyo_wallet_id || '',
      wallet_name: wallet.wallet_name || 'Wallet Principal',
      wallet_color: wallet.wallet_color,
      wallet_icon: wallet.wallet_icon,
      owner_first_name: profile.first_name,
      owner_last_name: profile.last_name,
      bridge_customer_id: bridgeCustomer,
      bridge_wallet_id: wallet.bridge_wallet_id,
      chain: (wallet as any)?.chain,
      address: (wallet as any)?.address,
    };

    return { success: true, data: recipient };
  },

  getMyBridgeCustomerIdByUserId: async (userId: string) => {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('userId', userId)
      .single();

    if (profileError || !profile) {
      return { success: false, error: profileError?.message || 'Profile not found' };
    }

    const { data: kyc, error: kycError } = await supabase
      .from('kyc_profiles')
      .select('bridge_customer_id')
      .eq('profile_id', profile.id)
      .single();

    if (kycError || !kyc?.bridge_customer_id) {
      return { success: false, error: kycError?.message || 'Bridge customer not found' };
    }

    return { success: true, data: kyc.bridge_customer_id as string };
  },
};


