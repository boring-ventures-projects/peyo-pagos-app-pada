/**
 * Database Schema Types
 * 
 * This file provides TypeScript types for the Supabase database schema.
 * Use these types throughout the application for consistent data modeling.
 * 
 * Note: These are manual type definitions for use with Supabase client.
 * Prisma is only used for schema management and migrations, not runtime imports.
 */

// Manual type definitions based on database schema
export type Profile = {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  role: 'USER' | 'SUPERADMIN' | 'ADMIN';
  email?: string;
  first_name?: string;
  last_name?: string;
  status: 'active' | 'disabled' | 'deleted';
  user_tag?: string;
};

export type KycProfile = {
  id: string;
  profile_id: string;
  createdAt: string;
  updatedAt: string;
  bridge_customer_id?: string;
  customer_type: 'individual' | 'business';
  middle_name?: string;
  kyc_status: 'active' | 'awaiting_questionnaire' | 'awaiting_ubo' | 'incomplete' | 'not_started' | 'offboarded' | 'paused' | 'rejected' | 'under_review';
  kyc_submitted_at?: string;
  kyc_approved_at?: string;
  kyc_rejected_at?: string;
  kyc_rejection_reason?: string;
  birth_date?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  nationality?: string;
  phone?: string;
};

export type Wallet = {
  id: string;
  createdAt: string;
  updatedAt: string;
  profile_id: string;
  wallet_tag: 'general_use' | 'p2p';
  is_active: boolean;
  bridge_wallet_id: string;
  chain: 'solana' | 'base';
  address: string;
  bridge_tags: string[];
  bridge_created_at?: string;
  bridge_updated_at?: string;
  peyo_wallet_id?: string;
  wallet_color: string;
  wallet_icon: string;
  wallet_name: string;
  display_order: number;
  is_default: boolean;
  last_selected_at?: string;
};

export type VirtualAccount = {
  id: string;
  createdAt: string;
  updatedAt: string;
  bridge_virtual_account_id: string;
  profile_id: string;
  customer_id: string;
  account_type: 'iban' | 'account_number' | 'routing_number';
  account_number: string;
  routing_number?: string;
  bank_name: string;
  bank_code?: string;
  country: string;
  currency: string;
  status: 'active' | 'inactive' | 'suspended' | 'closed';
  is_active: boolean;
  current_balance: number;
  available_balance: number;
  pending_balance: number;
  description?: string;
  tags: string[];
  metadata?: any;
  bridge_created_at: string;
  bridge_updated_at: string;
  last_activity_at?: string;
  bridge_raw_data?: any;
};

export type Transaction = {
  id: string;
  createdAt: string;
  updatedAt: string;
  bridge_transaction_id: string;
  wallet_id: string;
  amount: string;
  developer_fee?: string;
  customer_id: string;
  source_payment_rail?: string;
  source_currency?: string;
  destination_payment_rail?: string;
  destination_currency?: string;
  bridge_created_at: string;
  bridge_updated_at: string;
  bridge_raw_data?: any;
  recipient_wallet_id?: string;
  sender_wallet_id?: string;
  display_category?: string;
  is_favorite: boolean;
  user_notes?: string;
};

// Enum types
export type UserRole = 'USER' | 'SUPERADMIN' | 'ADMIN';
export type UserStatus = 'active' | 'disabled' | 'deleted';
export type KYCStatus = 'active' | 'awaiting_questionnaire' | 'awaiting_ubo' | 'incomplete' | 'not_started' | 'offboarded' | 'paused' | 'rejected' | 'under_review';
export type WalletChain = 'solana' | 'base';
export type WalletTag = 'general_use' | 'p2p';
export type VirtualAccountStatus = 'active' | 'inactive' | 'suspended' | 'closed';
export type VirtualAccountType = 'iban' | 'account_number' | 'routing_number';