-- Function to increment address usage count and update last_used_at
CREATE OR REPLACE FUNCTION increment_address_usage(entry_id uuid, used_at timestamp with time zone)
RETURNS void AS $$
BEGIN
  UPDATE address_book 
  SET 
    usage_count = usage_count + 1,
    last_used_at = used_at,
    "updatedAt" = used_at
  WHERE id = entry_id;
END;
$$ LANGUAGE plpgsql;