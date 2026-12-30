import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import postgres from "postgres";

let pool: postgres.Sql | undefined;

export function database() {
  const url = process.env.DATABASE_URL;
  if (!url || url.includes("YOUR_PASSWORD")) return null;
  return (pool ??= postgres(url, { max: 8, connect_timeout: 5 }));
}

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export async function sessionUser(db: postgres.Sql, hash: string) {
  const [user] = await db<{ id: string; email: string; name: string; role: string; status: string }[]>`
    SELECT id, email, name, role, status FROM sessions JOIN app_users ON id = user_id
    WHERE digest = ${hash} AND expires > now() AND deleted_at IS NULL`;
  return user;
}

export async function currentUser() {
  const token = (await cookies()).get("brokery")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const db = database();
  if (!db) return null;
  try {
    return await sessionUser(db, digest(token));
  } catch {
    console.error("Unable to verify the PostgreSQL session.");
    return null;
  }
}
