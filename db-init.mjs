import postgres from "postgres";
import { readFile } from "node:fs/promises";
if (!process.env.DATABASE_URL) {
  throw Error("DATABASE_URL is required. Set it in the environment, or use npm run db:init:local for .env.local.");
}
const db = postgres(process.env.DATABASE_URL);
try {
  await db.unsafe(
    await readFile(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  console.log("Database schema initialized successfully.");
} finally {
  await db.end();
}
