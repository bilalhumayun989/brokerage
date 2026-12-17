ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS reset_attempts integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF to_regclass('public.pending_registrations') IS NOT NULL THEN
    INSERT INTO app_users(email, password_hash, status)
    SELECT email, password_hash, 'pending'
    FROM pending_registrations
    ON CONFLICT (email) DO NOTHING;
  END IF;
END $$;

DROP TABLE IF EXISTS pending_registrations;
