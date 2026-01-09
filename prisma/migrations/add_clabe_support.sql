-- Migration to add CLABE support
-- Add clabe to ExternalAccountType enum
ALTER TYPE "ExternalAccountType" ADD VALUE IF NOT EXISTS 'clabe';

-- Add clabe_number column to external_accounts table  
ALTER TABLE "external_accounts" ADD COLUMN IF NOT EXISTS "clabe_number" TEXT;
