import type { Instrumentation } from "next";

/** Next.js calls this once when the server starts. */
export async function register() {
  // Written as an `if` block (not an early return) so the edge build drops the Node-only import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Error tracking first, so start-up problems are reported too (does nothing without SENTRY_DSN).
    await (await import("./lib/server/monitoring")).sentry();
    if (process.env.NODE_ENV === "production" && process.env.CHECKOUT_ENABLED === "true") {
      // Taking orders without working Stripe settings would create orders nobody can pay for: refuse to start.
      const { stripeConfigProblems } = await import("./lib/server/stripeConfig");
      const problems = stripeConfigProblems();
      if (problems.length) {
        for (const p of problems) console.error(`[stripe] ${p}`);
        console.error("[stripe] CHECKOUT_ENABLED=true needs working Stripe settings. Fix them or set CHECKOUT_ENABLED=false. Stopping.");
        process.exit(1);
      }
    }
    if (process.env.NODE_ENV === "production") {
      // Say loudly, in the Coolify log, about settings that would make a live shop quietly misbehave.
      const missing: string[] = [];
      if (!process.env.NEXT_PUBLIC_SITE_URL || /localhost|127\.0\.0\.1/.test(process.env.NEXT_PUBLIC_SITE_URL)) missing.push("NEXT_PUBLIC_SITE_URL (must be the real https address, and set at BUILD time)");
      if (!process.env.SHOP_EMAIL) missing.push("SHOP_EMAIL (new-order emails would go to the placeholder address)");
      if (!process.env.SMTP_HOST || !process.env.SMTP_PASS || !process.env.MAIL_FROM) missing.push("SMTP_HOST / SMTP_USER / SMTP_PASS / MAIL_FROM (customers get no emails)");
      if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 16) missing.push("CRON_SECRET (16+ characters): scheduled jobs (unpaid-order cleanup, review requests, cart reminders, low stock) refuse to run; see docs/SCHEDULED_JOBS.md");
      if (!process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME) missing.push("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME (images fall back to local files)");
      const fromDomain = /@([^>\s"]+)/.exec(process.env.MAIL_FROM ?? "")?.[1]?.toLowerCase();
      if (fromDomain && /^(gmail|googlemail|yahoo|outlook|hotmail|live|icloud|proton|protonmail)\./.test(fromDomain))
        missing.push(`MAIL_FROM uses ${fromDomain}: free mailboxes can't be verified in Brevo (no DKIM/SPF alignment), so mail will be rejected or land in spam. Use an address on your own domain and put the Gmail address in REPLY_TO / SHOP_EMAIL`);
      for (const m of missing) console.warn(`[config] Not set: ${m}`);
    }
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

/** Errors from rendering pages and route handlers (server actions report theirs in act()). Sentry only, when enabled. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SENTRY_DSN) {
    const S = await (await import("./lib/server/monitoring")).sentry();
    S?.captureRequestError(...args);
  }
};
