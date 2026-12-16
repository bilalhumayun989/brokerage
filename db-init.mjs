import postgres from "postgres";
import { readFile } from "node:fs/promises";
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL in .env.local");
const db = postgres(process.env.DATABASE_URL);
try {
  await db.unsafe(
    await readFile(new URL("./schema.sql", import.meta.url), "utf8"),
  );
} finally {
  await db.end();
}
