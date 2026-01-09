-- SQL para Sistema de Recarga Automática de Tarjetas
-- Ejecutar en Supabase SQL Editor
-- NOTA: Las tablas se crean en Prisma Schema, este archivo solo contiene funciones, triggers y cron jobs

-- 1. Crear trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_card_recharge_transactions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_card_recharge_transactions_updated_at
    BEFORE UPDATE ON card_recharge_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_card_recharge_transactions_updated_at();

-- 2. Crear función para limpiar transacciones antiguas (opcional)
CREATE OR REPLACE FUNCTION cleanup_old_card_recharge_transactions()
RETURNS void AS $$
BEGIN
    -- Eliminar transacciones completadas de más de 30 días
    DELETE FROM card_recharge_transactions 
    WHERE status = 'completed' 
    AND completed_at < NOW() - INTERVAL '30 days';
    
    -- Eliminar transacciones fallidas de más de 7 días
    DELETE FROM card_recharge_transactions 
    WHERE status IN ('failed', 'expired', 'cancelled') 
    AND updated_at < NOW() - INTERVAL '7 days';
    
    RAISE NOTICE 'Cleaned up old card recharge transactions';
END;
$$ LANGUAGE plpgsql;

-- 3. Configurar pg_cron para procesar recargas cada 2 minutos
-- IMPORTANTE: Este comando debe ejecutarse con permisos de superusuario en Supabase
-- Normalmente se hace desde el dashboard de Supabase en Database > Cron Jobs

SELECT cron.schedule(
    'process-card-recharges',                    -- Nombre del job
    '*/2 * * * *',                              -- Cada 2 minutos
    $$
    SELECT net.http_post(
        url := 'https://jfnsyavlagdhfmooedgu.supabase.co/functions/v1/process-card-recharges',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key')
        ),
        body := '{}'::jsonb
    );
    $$
);

-- 4. Crear función para obtener estadísticas de recargas (opcional)
CREATE OR REPLACE FUNCTION get_card_recharge_stats(profile_id_param TEXT)
RETURNS TABLE (
    total_recharges BIGINT,
    completed_recharges BIGINT,
    pending_recharges BIGINT,
    failed_recharges BIGINT,
    total_amount DECIMAL(10, 2),
    completed_amount DECIMAL(10, 2)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::BIGINT as total_recharges,
        COUNT(CASE WHEN status = 'completed' THEN 1 END)::BIGINT as completed_recharges,
        COUNT(CASE WHEN status = 'pending_payment' THEN 1 END)::BIGINT as pending_recharges,
        COUNT(CASE WHEN status IN ('failed', 'expired') THEN 1 END)::BIGINT as failed_recharges,
        COALESCE(SUM(amount), 0) as total_amount,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN amount END), 0) as completed_amount
    FROM card_recharge_transactions 
    WHERE profile_id = profile_id_param;
END;
$$ LANGUAGE plpgsql;

-- 5. Políticas RLS (Row Level Security) para seguridad
ALTER TABLE card_recharge_transactions ENABLE ROW LEVEL SECURITY;

-- Los usuarios solo pueden ver sus propias transacciones de recarga
CREATE POLICY "Users can view own card recharge transactions" ON card_recharge_transactions
    FOR SELECT
    USING (
        profile_id IN (
            SELECT p.id FROM profiles p 
            WHERE p."userId" = auth.uid()::text
        )
    );

-- Solo el sistema (service role) puede insertar transacciones
CREATE POLICY "Service role can insert card recharge transactions" ON card_recharge_transactions
    FOR INSERT
    WITH CHECK (auth.role() = 'service_role');

-- Solo el sistema puede actualizar transacciones
CREATE POLICY "Service role can update card recharge transactions" ON card_recharge_transactions
    FOR UPDATE
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

-- 6. Comentarios para documentación
COMMENT ON TABLE card_recharge_transactions IS 'Tabla para manejar recargas automáticas de saldo en tarjetas Moon mediante Bridge';
COMMENT ON COLUMN card_recharge_transactions.moon_invoice_id IS 'ID del invoice generado en Moon Reserve para el pago';
COMMENT ON COLUMN card_recharge_transactions.bridge_wallet_id IS 'ID de la wallet en Bridge desde la cual se realizará la transferencia';
COMMENT ON COLUMN card_recharge_transactions.polygon_address IS 'Dirección de Polygon generada por Moon para recibir el pago';
COMMENT ON COLUMN card_recharge_transactions.status IS 'Estado de la transacción: pending_payment, processing, completed, failed, expired, cancelled';

-- 7. Función para cancelar una recarga pendiente
CREATE OR REPLACE FUNCTION cancel_card_recharge(recharge_id TEXT)
RETURNS boolean AS $$
DECLARE
    recharge_exists boolean;
BEGIN
    -- Verificar que la recarga existe y está pendiente
    SELECT EXISTS(
        SELECT 1 FROM card_recharge_transactions 
        WHERE id = recharge_id 
        AND status = 'pending_payment'
    ) INTO recharge_exists;
    
    IF NOT recharge_exists THEN
        RETURN FALSE;
    END IF;
    
    -- Actualizar estado a cancelado
    UPDATE card_recharge_transactions 
    SET 
        status = 'cancelled',
        updated_at = NOW()
    WHERE id = recharge_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- 8. Vista para consultas optimizadas de recargas activas
CREATE VIEW active_card_recharges AS
SELECT 
    crt.*,
    c.moon_card_id,
    w.address as wallet_address,
    w.chain as wallet_chain,
    p."userId"
FROM card_recharge_transactions crt
JOIN cards c ON crt.card_id = c.id
JOIN wallets w ON crt.wallet_id = w.id
JOIN profiles p ON crt.profile_id = p.id
WHERE crt.status IN ('pending_payment', 'processing')
AND crt.created_at > NOW() - INTERVAL '24 hours'; -- Solo últimas 24 horas

COMMENT ON VIEW active_card_recharges IS 'Vista optimizada para consultar recargas de tarjeta activas con información relacionada';