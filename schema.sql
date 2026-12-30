BEGIN;
CREATE TABLE IF NOT EXISTS app_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE NOT NULL,
 name text NOT NULL DEFAULT '',
 password_hash text NOT NULL,
 role text NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at timestamptz DEFAULT now(),
 reset_hash text UNIQUE, reset_until timestamptz,
 reset_attempts integer NOT NULL DEFAULT 0
);
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '';
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS reset_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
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
CREATE TABLE IF NOT EXISTS qualities (
 owner_id uuid NOT NULL REFERENCES app_users ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 name varchar(80) NOT NULL CHECK(trim(name)<>''),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS quality_names ON qualities(owner_id,lower(name));
CREATE TABLE IF NOT EXISTS entries (
 owner_id uuid, id uuid, PRIMARY KEY(owner_id,id),
 party_id uuid NOT NULL, FOREIGN KEY(owner_id,party_id) REFERENCES parties ON DELETE CASCADE,
 bags integer NOT NULL CHECK(bags BETWEEN 1 AND 1000000),
 rate numeric(12,2) NOT NULL CHECK(rate BETWEEN 0 AND 100000000),
 commission_per_bag numeric(10,2) NOT NULL,
 buyer text NOT NULL DEFAULT '', quality_id uuid,
 CONSTRAINT entries_owner_quality_fkey FOREIGN KEY(owner_id,quality_id) REFERENCES qualities(owner_id,id),
 quality_note text, remarks text NOT NULL DEFAULT '', created_at timestamptz(3) DEFAULT now(),
 updated_at timestamptz(3) DEFAULT now(), deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS history_page ON entries(owner_id,created_at DESC,id DESC) WHERE deleted_at IS NULL;
CREATE TABLE IF NOT EXISTS recoveries (
 owner_id uuid NOT NULL REFERENCES app_users ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 party_id uuid NOT NULL,
 amount numeric(14,2) NOT NULL CHECK(amount > 0),
 discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK(discount_amount >= 0),
 discount_percent numeric(5,2) CHECK(discount_percent IS NULL OR discount_percent BETWEEN 0 AND 100),
 paid_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,id),
 FOREIGN KEY(owner_id,party_id) REFERENCES parties(owner_id,id) ON DELETE CASCADE
);
ALTER TABLE recoveries ADD COLUMN IF NOT EXISTS discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK(discount_amount >= 0);
ALTER TABLE recoveries ADD COLUMN IF NOT EXISTS discount_percent numeric(5,2) CHECK(discount_percent IS NULL OR discount_percent BETWEEN 0 AND 100);
CREATE INDEX IF NOT EXISTS recovery_party_date ON recoveries(owner_id,party_id,paid_at DESC);
ALTER TABLE entries ADD COLUMN IF NOT EXISTS buyer text NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS quality_id uuid;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS remarks text NOT NULL DEFAULT '';
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='entries_owner_quality_fkey') THEN
  ALTER TABLE entries ADD CONSTRAINT entries_owner_quality_fkey
   FOREIGN KEY(owner_id,quality_id) REFERENCES qualities(owner_id,id);
 END IF;
END $$;
DROP VIEW IF EXISTS active_entries_view;
CREATE VIEW active_entries_view AS
 SELECT e.owner_id,e.id,e.party_id,e.bags,e.rate,e.commission_per_bag,
 e.quality_note,e.remarks,e.created_at,e.updated_at,e.deleted_at,
 p.name party_name, p.deleted_at IS NOT NULL party_deleted,
 p.quality_note party_quality_note, e.bags*e.rate total_amount,
 e.bags*e.commission_per_bag total_brokery,
 e.buyer,e.quality_id,q.name quality_name
 FROM entries e JOIN parties p ON e.owner_id=p.owner_id AND e.party_id=p.id
 LEFT JOIN qualities q ON q.owner_id=e.owner_id AND q.id=e.quality_id
 WHERE e.deleted_at IS NULL;
COMMIT;
