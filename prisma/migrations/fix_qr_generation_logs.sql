-- Migration to fix qr_generation_logs table relations and structure

-- 1. Add new columns to qr_generation_logs
ALTER TABLE qr_generation_logs 
  ADD COLUMN IF NOT EXISTS bridge_transfer_id TEXT,
  ALTER COLUMN transfer_id DROP NOT NULL; -- Make transfer_id optional

-- 2. Add index for bridge_transfer_id
CREATE INDEX IF NOT EXISTS qr_generation_logs_bridge_transfer_id_idx 
  ON qr_generation_logs USING btree (bridge_transfer_id);

-- 3. Add foreign key constraints to link with profiles and wallets
DO $$ 
BEGIN
  -- Add foreign key for profile_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'qr_generation_logs_profile_id_fkey'
  ) THEN
    ALTER TABLE qr_generation_logs 
      ADD CONSTRAINT qr_generation_logs_profile_id_fkey 
      FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;

  -- Add foreign key for wallet_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'qr_generation_logs_wallet_id_fkey'
  ) THEN
    ALTER TABLE qr_generation_logs 
      ADD CONSTRAINT qr_generation_logs_wallet_id_fkey 
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4. Update any existing records with empty transfer_id to NULL
UPDATE qr_generation_logs 
SET transfer_id = NULL 
WHERE transfer_id = '' OR transfer_id = 'PEY-' || to_char(created_at, 'YYYYMMDD-HH24MISS') || '-' || substring(id, 1, 5);

-- 5. Add trigger function to update updated_at automatically
CREATE OR REPLACE FUNCTION update_qr_generation_logs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 6. Create trigger if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.triggers 
    WHERE trigger_name = 'qr_generation_logs_updated_at'
  ) THEN
    CREATE TRIGGER qr_generation_logs_updated_at
      BEFORE UPDATE ON qr_generation_logs
      FOR EACH ROW
      EXECUTE FUNCTION update_qr_generation_logs_updated_at();
  END IF;
END $$;

-- 7. Ensure system_logs table exists for Edge Function logging
CREATE TABLE IF NOT EXISTS system_logs (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  event_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS system_logs_created_at_idx 
  ON system_logs USING btree (created_at);
CREATE INDEX IF NOT EXISTS system_logs_event_type_idx 
  ON system_logs USING btree (event_type);

-- 8. Ensure qr_system_config table exists with proper structure
CREATE TABLE IF NOT EXISTS qr_system_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Insert default Bridge configuration if not exists
INSERT INTO qr_system_config (key, value, description) VALUES 
  ('bridge_source_customer_id', 'REPLACE_WITH_YOUR_PEYO_CUSTOMER_ID', 'Bridge.xyz customer ID for Peyo Pagos source wallet')
ON CONFLICT (key) DO NOTHING;

INSERT INTO qr_system_config (key, value, description) VALUES 
  ('bridge_source_wallet_id', 'REPLACE_WITH_YOUR_PEYO_WALLET_ID', 'Bridge.xyz wallet ID for Peyo Pagos source wallet')
ON CONFLICT (key) DO NOTHING;

-- 10. Create analytics update function if it doesn't exist
CREATE OR REPLACE FUNCTION update_qr_analytics_on_status_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Update or insert daily analytics when QR status changes
  INSERT INTO qr_analytics (
    id, 
    date, 
    total_generated, 
    total_paid, 
    created_at, 
    updated_at
  ) VALUES (
    'analytics_' || to_char(CURRENT_DATE, 'YYYY_MM_DD'),
    CURRENT_DATE,
    CASE WHEN NEW.status = 'PENDING' THEN 1 ELSE 0 END,
    CASE WHEN NEW.status = 'PAID' THEN 1 ELSE 0 END,
    NOW(),
    NOW()
  )
  ON CONFLICT (date) DO UPDATE SET
    total_generated = qr_analytics.total_generated + CASE WHEN NEW.status = 'PENDING' AND OLD.status != 'PENDING' THEN 1 ELSE 0 END,
    total_paid = qr_analytics.total_paid + CASE WHEN NEW.status = 'PAID' AND OLD.status != 'PAID' THEN 1 ELSE 0 END,
    updated_at = NOW();
    
  RETURN NEW;
END;
$$ language 'plpgsql';

-- 11. Create analytics trigger if it doesn't exist  
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.triggers 
    WHERE trigger_name = 'qr_analytics_update_on_status_change'
  ) THEN
    CREATE TRIGGER qr_analytics_update_on_status_change
      AFTER UPDATE ON qr_generation_logs
      FOR EACH ROW
      WHEN (OLD.status IS DISTINCT FROM NEW.status)
      EXECUTE FUNCTION update_qr_analytics_on_status_change();
  END IF;
END $$;

COMMIT;