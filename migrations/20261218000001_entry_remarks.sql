BEGIN;

ALTER TABLE entries ADD COLUMN IF NOT EXISTS remarks text NOT NULL DEFAULT '';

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
