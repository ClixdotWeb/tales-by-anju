import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __tbaDb?: DB };

/** Shared database connection, created on first use (so `next build` never needs a database). */
export function db(): DB {
  if (!g.__tbaDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it in Coolify → Environment Variables.");
    const client = postgres(url, { max: Number(process.env.DB_POOL_MAX) || 10 });
    g.__tbaDb = drizzle(client, { schema });
  }
  return g.__tbaDb;
}
