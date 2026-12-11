import path from "node:path";
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { books, categories, sessions, settings, users } from "./schema";
import { seedBooks, seedCategories } from "../seed";
import { DEFAULT_CONTENT, DEFAULT_COUPONS, DEFAULT_SHIPPING } from "../shop";
import { hashPassword } from "./password";

/** Runs on server start: applies migrations, fills an empty shop and makes sure an admin exists. */
export async function migrateAndSeed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  // One dedicated connection holds a Postgres advisory lock for the whole set-up, so two containers starting
  // together (a rolling deploy) take turns instead of migrating and seeding at the same time.
  const client = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
  try {
    await client`select pg_advisory_lock(727401)`;
    await run(drizzle(client, { schema }));
  } finally {
    await client`select pg_advisory_unlock(727401)`.catch(() => {});
    await client.end({ timeout: 5 });
  }
}

async function run(d: ReturnType<typeof drizzle<typeof schema>>) {
  await migrate(d, { migrationsFolder: path.join(process.cwd(), "drizzle") });

  const [{ n: bookCount }] = await d.select({ n: count() }).from(books);
  if (bookCount === 0) {
    await d.insert(books).values(seedBooks.map((b, i) => ({ id: b.id, slug: b.slug, data: b, position: i })));
    console.log(`[db] seeded ${seedBooks.length} books`);
  }
  const [{ n: catCount }] = await d.select({ n: count() }).from(categories);
  if (catCount === 0) {
    await d.insert(categories).values(seedCategories.map((c, i) => ({ slug: c.slug, data: c, position: i })));
    console.log(`[db] seeded ${seedCategories.length} categories`);
  }
  await d
    .insert(settings)
    .values([
      { key: "coupons", value: DEFAULT_COUPONS },
      { key: "shipping", value: DEFAULT_SHIPPING },
      { key: "content", value: DEFAULT_CONTENT },
    ])
    .onConflictDoNothing();

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  // One-off recovery: ADMIN_RESET_PASSWORD=true sets ADMIN_EMAIL's password to ADMIN_PASSWORD (creating or
  // promoting the account if needed) and logs out its other sessions. Remove the variable again afterwards.
  if (process.env.ADMIN_RESET_PASSWORD === "true") {
    if (!email || !password || password.length < 8) {
      console.warn("[db] ADMIN_RESET_PASSWORD is set but ADMIN_EMAIL / ADMIN_PASSWORD (8+ characters) are missing; nothing changed.");
    } else {
      const passwordHash = await hashPassword(password);
      const [u] = await d.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (u) {
        await d.update(users).set({ role: "admin", passwordHash, emailVerifiedAt: new Date() }).where(eq(users.id, u.id));
        await d.delete(sessions).where(eq(sessions.userId, u.id));
      } else {
        await d.insert(users).values({ email, name: "Anju", passwordHash, role: "admin", emailVerifiedAt: new Date() });
      }
      console.warn(`[db] admin password reset for ${email}. Remove ADMIN_RESET_PASSWORD from the environment now.`);
    }
    return;
  }

  const admins = await d.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  if (!admins.length) {
    if (!email || !password || password.length < 8) {
      console.warn("[db] No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) and restart.");
      return;
    }
    const existing = await d.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length) await d.update(users).set({ role: "admin", emailVerifiedAt: new Date() }).where(eq(users.id, existing[0].id));
    else await d.insert(users).values({ email, name: "Anju", passwordHash: await hashPassword(password), role: "admin", emailVerifiedAt: new Date() });
    console.log(`[db] admin account ready: ${email}`);
  }
}
