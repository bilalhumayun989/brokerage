import type postgres from "postgres";
export async function records(
  db: postgres.Sql,
  owner: string,
  b: Record<string, string | number | null>,
) {
  const { action, id, name, commission, note, bags, rate, partyId } = b;
  const party = db`owner_id=${owner} and id=${id ?? null}`;
  const active = db`${party} and deleted_at is null`;
  const label = String(name ?? "").trim();
  switch (action) {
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
      await db`insert into entries(owner_id,id,party_id,bags,rate,commission_per_bag)
 select owner_id,${id},id,${bags},${rate},commission_per_bag from parties where owner_id=${owner} and id=${partyId} and deleted_at is null on conflict do nothing`;
      return (await db`select id from entries where ${active}`)[0];
    case "update":
      return db.begin(async (tx) => {
        const rows =
          await tx`update entries e set party_id=p.id,bags=${bags},rate=${rate},updated_at=now(),
 commission_per_bag=case when p.id=e.party_id then e.commission_per_bag else p.commission_per_bag end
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
  }
}
