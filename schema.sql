BEGIN;
CREATE TABLE IF NOT EXISTS app_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE NOT NULL,
 password_hash text NOT NULL,
 role text NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at timestamptz DEFAULT now(),
 reset_hash text UNIQUE, reset_until timestamptz,
 reset_attempts integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS pending_registrations (
 email text PRIMARY KEY,
 password_hash text NOT NULL,
 verification_hash text UNIQUE NOT NULL,
 expires timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0
);
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS reset_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE pending_registrations ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS sessions (
 digest text PRIMARY KEY, user_id uuid NOT NULL REFERENCES app_users ON DELETE CASCADE,
 expires timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE TABLE IF NOT EXISTS parties (
 owner_id uuid REFERENCES app_users ON DELETE CASCADE,
 id uuid DEFAULT gen_random_uuid(), PRIMARY KEY(owner_id,id),
 name varchar(100) NOT NULL CHECK(trim(name)<>''),
 commission_per_bag numeric(10,2) NOT NULL CHECK(commission_per_bag BETWEEN 0 AND 1000000),
 quality_note text, created_at timestamptz(3) DEFAULT now(),
 updated_at timestamptz(3) DEFAULT now(), deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS party_names ON parties(owner_id,lower(name)) WHERE deleted_at IS NULL;
CREATE TABLE IF NOT EXISTS entries (
 owner_id uuid, id uuid, PRIMARY KEY(owner_id,id),
 party_id uuid NOT NULL, FOREIGN KEY(owner_id,party_id) REFERENCES parties ON DELETE CASCADE,
 bags integer NOT NULL CHECK(bags BETWEEN 1 AND 1000000),
 rate numeric(12,2) NOT NULL CHECK(rate BETWEEN 0 AND 100000000),
 commission_per_bag numeric(10,2) NOT NULL,
 quality_note text, created_at timestamptz(3) DEFAULT now(),
 updated_at timestamptz(3) DEFAULT now(), deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS history_page ON entries(owner_id,created_at DESC,id DESC) WHERE deleted_at IS NULL;
CREATE OR REPLACE VIEW active_entries_view AS
 SELECT e.*, p.name party_name, p.deleted_at IS NOT NULL party_deleted,
 p.quality_note party_quality_note, e.bags*e.rate total_amount,
 e.bags*e.commission_per_bag total_brokery
 FROM entries e JOIN parties p ON e.owner_id=p.owner_id AND e.party_id=p.id
 WHERE e.deleted_at IS NULL;
COMMIT;
