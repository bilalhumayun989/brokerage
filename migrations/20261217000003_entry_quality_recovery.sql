BEGIN;

CREATE TABLE IF NOT EXISTS qualities (
 owner_id uuid NOT NULL REFERENCES app_users ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 name varchar(80) NOT NULL CHECK(trim(name)<>''),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS quality_names ON qualities(owner_id,lower(name));

ALTER TABLE entries ADD COLUMN IF NOT EXISTS buyer text NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS quality_id uuid;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_owner_quality_fkey') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_owner_quality_fkey
      FOREIGN KEY(owner_id,quality_id) REFERENCES qualities(owner_id,id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS recoveries (
 owner_id uuid NOT NULL REFERENCES app_users ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 party_id uuid NOT NULL,
 amount numeric(14,2) NOT NULL CHECK(amount > 0),
 paid_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,id),
 FOREIGN KEY(owner_id,party_id) REFERENCES parties(owner_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS recovery_party_date ON recoveries(owner_id,party_id,paid_at DESC);

DROP VIEW IF EXISTS active_entries_view;
CREATE VIEW active_entries_view AS
 SELECT e.owner_id,e.id,e.party_id,e.bags,e.rate,e.commission_per_bag,
 e.quality_note,e.created_at,e.updated_at,e.deleted_at,
 p.name party_name, p.deleted_at IS NOT NULL party_deleted,
 p.quality_note party_quality_note,
 e.bags*e.rate total_amount, e.bags*e.commission_per_bag total_brokery,
 e.buyer,e.quality_id,q.name quality_name
 FROM entries e JOIN parties p ON e.owner_id=p.owner_id AND e.party_id=p.id
 LEFT JOIN qualities q ON q.owner_id=e.owner_id AND q.id=e.quality_id
 WHERE e.deleted_at IS NULL;

COMMIT;
