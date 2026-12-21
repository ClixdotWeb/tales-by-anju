/**
 * Cloudflare Turnstile ("are you human?") on sign-up, login, password reset, reviews and the contact form.
 * Off unless both NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set, so development, CI and the smoke test
 * work without it.
 */
type Env = Record<string, string | undefined>;
export const captchaEnabled = (env: Env = process.env) => !!(env.TURNSTILE_SECRET_KEY?.trim() && env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());

const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** True when the token is valid for this site (or Turnstile is off). Network trouble counts as a failure. */
export async function verifyCaptcha(token: unknown, ip: string | null, opts: { env?: Env; fetchFn?: typeof fetch; expectedAction?: string } = {}) {
  const env = opts.env ?? process.env;
  if (!captchaEnabled(env)) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!.trim(), response: token });
  if (ip && ip !== "local") body.set("remoteip", ip);
  try {
    const r = await (opts.fetchFn ?? fetch)(VERIFY, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    const j = (await r.json()) as { success?: boolean; action?: string };
    return j.success === true && (!opts.expectedAction || !j.action || j.action === opts.expectedAction);
  } catch {
    return false;
  }
}
