/** Next.js calls this once when the server starts. */
export async function register() {
  // Written as an `if` block (not an early return) so the edge build drops the Node-only import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.DATABASE_URL) {
      console.warn("[db] DATABASE_URL is not set: the shop can't load books or take orders.");
      return;
    }
    const { migrateAndSeed } = await import("./lib/server/migrate");
    await migrateAndSeed();
  }
}
