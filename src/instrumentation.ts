/** Next.js calls this once when the server starts. */
export async function register() {
  // Written as an `if` block (not an early return) so the edge build drops the Node-only import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.DATABASE_URL) {
      console.warn("[db] DATABASE_URL is not set: the shop shows its starting catalogue and can't take orders.");
      return;
    }
    const { migrateAndSeed } = await import("./lib/server/migrate");
    const { setDbState } = await import("./lib/server/db");
    // Never let a database problem crash the server (that turns every page into "Internal Server Error").
    // Keep retrying in the background: in Coolify the app often starts before its database is ready.
    let delay = 5_000;
    const attempt = async () => {
      try {
        await migrateAndSeed();
        setDbState("ok");
        console.log("[db] database ready");
      } catch (e) {
        setDbState("down");
        const err = e as { message?: string; code?: string; cause?: { message?: string; code?: string } };
        const why = err.cause?.message || err.message || String(e);
        const code = err.cause?.code || err.code;
        console.error(`[db] Can't reach or set up the database${code ? ` (${code})` : ""}: ${why}`);
        console.error("[db] Check DATABASE_URL (in Coolify use the database's \"Postgres URL (internal)\"). Showing the read-only catalogue meanwhile; retrying in " + delay / 1000 + "s.");
        setTimeout(attempt, delay);
        delay = Math.min(delay * 2, 60_000);
      }
    };
    await attempt();
  }
}
