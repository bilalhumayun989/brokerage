import type postgres from "postgres";
export async function records(
  db: postgres.Sql,
  owner: string,
  b: Record<string, string | number | null>,
) {
  const { action, id, name, commission, note, bags, rate, partyId, buyer, qualityId, createdAt, remarks, amount, paidAt, discountAmount, discountPercent } = b;
  const party = db`owner_id=${owner} and id=${id ?? null}`;
  const active = db`${party} and deleted_at is null`;
  const label = String(name ?? "").trim();
  switch (action) {
    case "qualities":
      return db`select id,name from qualities where owner_id=${owner} order by lower(name),name`;
    case "addQuality": {
      const qualityName = String(name ?? "").trim();
      if (!qualityName || qualityName.length > 80) return undefined;
      const inserted = await db`insert into qualities(owner_id,name) values(${owner},${qualityName})
 on conflict do nothing returning id,name`;
      if (inserted.length) return inserted[0];
      return (await db`select id,name from qualities where owner_id=${owner} and lower(name)=lower(${qualityName})`)[0];
    }
    case "allParties":
      return db`select * from parties where owner_id=${owner} order by name`;
    case "active":
    case "archived":
      return db`select * from parties where owner_id=${owner} and (deleted_at is null)=${action === "active"} order by name`;
    case "add":
      return (
        await db`insert into parties(owner_id,name,commission_per_bag) values(${owner},${label},${commission}) returning *`
      )[0];
    case "edit":
      return (
        await db`update parties set name=${label},commission_per_bag=${commission},updated_at=now() where ${active} returning *`
      )[0];
    case "partyNote":
      return (
        await db`update parties set quality_note=${String(note).trim()},updated_at=now() where ${party} returning *`
      )[0];
    case "archive":
      return (
        await db`update parties set deleted_at=now(),updated_at=now() where ${active} returning id`
      )[0];
    case "restore":
      return (
        await db`update parties set deleted_at=null,updated_at=now() where ${party} returning id`
      )[0];
    case "purge":
      return (
        await db`delete from parties where ${party} and deleted_at is not null returning id`
      )[0];
    case "entryNote":
      return (
        await db`update entries set quality_note=${String(note).trim()},updated_at=now() where ${active} returning id`
      )[0];
    case "remove":
      return (
        await db`update entries set deleted_at=now(),updated_at=now() where ${active} returning id`
      )[0];
    case "create":
      await db`insert into entries(owner_id,id,party_id,bags,rate,commission_per_bag,buyer,quality_id,created_at,remarks)
 select p.owner_id,${id},p.id,${bags},${rate},coalesce(${commission ?? null}::numeric,p.commission_per_bag),
 ${String(buyer ?? "").trim()},${qualityId ?? null}::uuid,coalesce(${createdAt ?? null}::timestamptz,now()),${String(remarks ?? "").trim()}
 from parties p left join qualities q on q.owner_id=p.owner_id and q.id=${qualityId ?? null}::uuid
 where p.owner_id=${owner} and p.id=${partyId} and p.deleted_at is null
 and (${qualityId ?? null}::uuid is null or q.id is not null) on conflict do nothing`;
      return (await db`select id from entries where ${active}`)[0];
    case "update":
      return db.begin(async (tx) => {
        const rows =
          await tx`update entries e set party_id=p.id,bags=${bags},rate=${rate},updated_at=now(),
 commission_per_bag=e.commission_per_bag
 from parties p where e.owner_id=${owner} and e.id=${id} and e.deleted_at is null and p.owner_id=e.owner_id and p.id=${partyId} and (p.deleted_at is null or p.id=e.party_id) returning e.id`;
        if (rows.length)
          return (
            await tx`select * from active_entries_view where owner_id=${owner} and id=${id}`
          )[0];
      });
  }
  const filter = db`owner_id=${owner}
 ${partyId ? db`and party_id=${partyId}` : db``}
 ${b.start ? db`and created_at between ${b.start} and ${b.end}` : db``}
 ${b.search ? db`and strpos(lower(party_name),lower(${b.search}))>0` : db``}`;
  const totals = db`sum(bags) total_bags,sum(total_amount) total_amount,sum(total_brokery) total_brokery`;
  switch (action) {
    case "historyData": {
      const [items, summaries] = await Promise.all([
        db`select * from active_entries_view where ${filter}
 ${b.after ? db`and (created_at,id)<(${b.after},${b.last})` : db``}
 order by created_at desc,id desc limit ${Math.min(500, Number(b.limit) || 30)}`,
        db`select count(*) total_count,${totals} from active_entries_view where ${filter}`,
      ]);
      return { items, summary: summaries[0] };
    }
    case "history":
      return db`select * from active_entries_view where ${filter}
 ${b.after ? db`and (created_at,id)<(${b.after},${b.last})` : db``}
 order by created_at desc,id desc limit ${Math.min(500, Number(b.limit) || 30)}`;
    case "summary":
      return db`select count(*) total_count,${totals} from active_entries_view where ${filter}`;
    case "group":
      return db`select party_id,party_name,party_deleted,count(*) entry_count,${totals} from active_entries_view where ${filter} group by party_id,party_name,party_deleted order by party_name`;
    case "recoverySummary":
      return db`select p.id party_id,p.name party_name,p.deleted_at is not null party_deleted,
 coalesce(e.total_brokery,0) total_brokery,coalesce(r.total_paid,0) total_paid,
 coalesce(r.total_discount,0) total_discount,
 coalesce(e.total_brokery,0)-coalesce(r.total_paid,0)-coalesce(r.total_discount,0) balance
 from parties p
 left join (select party_id,sum(total_brokery) total_brokery from active_entries_view where owner_id=${owner} group by party_id) e on e.party_id=p.id
 left join (select party_id,sum(amount) total_paid,sum(discount_amount) total_discount from recoveries where owner_id=${owner} group by party_id) r on r.party_id=p.id
 where p.owner_id=${owner} order by lower(p.name),p.name`;
    case "recoveryHistory":
      return db`select id,party_id,amount,discount_amount,discount_percent,paid_at from recoveries where owner_id=${owner} and party_id=${partyId}
 order by paid_at desc,id desc limit 10000`;
    case "addRecovery": {
      if (!/^\d+(?:\.\d{1,2})?$/.test(String(amount ?? ""))) return undefined;
      const fixedDiscount = discountAmount == null || discountAmount === "" ? "0" : String(discountAmount);
      const percentageDiscount = discountPercent == null || discountPercent === "" ? null : String(discountPercent);
      if (!/^\d+(?:\.\d{1,2})?$/.test(fixedDiscount)) return undefined;
      if (percentageDiscount !== null && (!/^\d+(?:\.\d{1,2})?$/.test(percentageDiscount) || Number(percentageDiscount) > 100)) return undefined;
      if (percentageDiscount !== null && Number(fixedDiscount) !== 0) return undefined;
      const calculatedDiscount = percentageDiscount === null
        ? fixedDiscount
        : `round(${amount}::numeric * ${percentageDiscount}::numeric / 100,2)`;
      return db.begin(async (tx) => {
        const [selectedParty] = await tx`select id from parties
 where owner_id=${owner} and id=${partyId} for update`;
        if (!selectedParty) return undefined;
        const [recovery] = await tx`with totals as (
 select
  coalesce((select sum(total_brokery) from active_entries_view where owner_id=${owner} and party_id=${partyId}),0) total,
  coalesce((select sum(amount+discount_amount) from recoveries where owner_id=${owner} and party_id=${partyId}),0) paid
 )
 insert into recoveries(owner_id,party_id,amount,discount_amount,discount_percent,paid_at)
 select ${owner},${partyId},${amount}::numeric,
  ${calculatedDiscount}::numeric,
  ${percentageDiscount}::numeric,
  coalesce(${paidAt ?? null}::timestamptz,now())
 from totals where ${amount}::numeric>0 and
  ${amount}::numeric + ${calculatedDiscount}::numeric <= total-paid
 returning id,party_id,amount,discount_amount,discount_percent,paid_at`;
        return recovery;
      });
    }
  }
}
