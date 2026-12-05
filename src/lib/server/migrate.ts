import path from "node:path";
import { count, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "./db";
import { books, categories, settings, users } from "./schema";
import { seedBooks, seedCategories } from "../seed";
import { DEFAULT_CONTENT, DEFAULT_COUPONS, DEFAULT_SHIPPING } from "../shop";
import { hashPassword } from "./password";

/** Runs on server start: applies migrations, fills an empty shop and makes sure an admin exists. */
export async function migrateAndSeed() {
  const d = db();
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
  const admins = await d.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  if (!admins.length) {
    if (!email || !password || password.length < 8) {
      console.warn("[db] No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) and restart.");
      return;
    }
    const existing = await d.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length) await d.update(users).set({ role: "admin" }).where(eq(users.id, existing[0].id));
    else await d.insert(users).values({ email, name: "Anju", passwordHash: await hashPassword(password), role: "admin" });
    console.log(`[db] admin account ready: ${email}`);
  }
}
