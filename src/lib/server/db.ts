import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
type DbState = "ok" | "down";
const g = globalThis as unknown as { __tbaDb?: DB; __tbaDbState?: DbState };

/** Shared database connection, created on first use (so `next build` never needs a database). */
export function db(): DB {
  if (!g.__tbaDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it in Coolify → Environment Variables.");
    // Fail fast instead of hanging a page for 30 s when the database can't be reached.
    const client = postgres(url, { max: Number(process.env.DB_POOL_MAX) || 10, connect_timeout: 10 });
    g.__tbaDb = drizzle(client, { schema });
  }
  return g.__tbaDb;
}

/** Set by start-up: "down" while the database can't be reached or set up, "ok" once it is ready. */
export const setDbState = (s: DbState) => { g.__tbaDbState = s; };
/** False only when start-up has found the database unreachable; pages then show the read-only catalogue. */
export const dbUsable = () => !!process.env.DATABASE_URL && g.__tbaDbState !== "down";
