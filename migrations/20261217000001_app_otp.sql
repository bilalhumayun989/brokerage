ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS reset_attempts integer NOT NULL DEFAULT 0;

ALTER TABLE pending_registrations
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
