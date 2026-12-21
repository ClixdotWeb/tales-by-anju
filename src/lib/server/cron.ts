import crypto from "node:crypto";

/**
 * Scheduled jobs are plain HTTP endpoints called by Coolify's scheduled tasks with
 *   Authorization: Bearer <CRON_SECRET>
 * Without a CRON_SECRET (16+ characters) every job endpoint refuses to run.
 */
export function cronAuthorized(req: Request, secret = process.env.CRON_SECRET): boolean {
  if (!secret || secret.length < 16) return false;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given), b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const cronDenied = () => Response.json({ error: "unauthorized" }, { status: 401 });
