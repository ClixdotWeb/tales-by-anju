/**
 * Error tracking with Sentry, switched on only when SENTRY_DSN is set (server-side). Without it these do nothing,
 * so development, CI and a shop without a Sentry account behave exactly as before.
 * The SDK is loaded lazily so it costs nothing when it's off.
 */
type Sentry = typeof import("@sentry/nextjs");
let sdk: Promise<Sentry | null> | null = null;

/**
 * Database errors carry the query parameters in their message ("Failed query: … params: <values>"), and those values
 * are customer data (emails, addresses, order JSON). Everything sent to Sentry goes through this first.
 */
export function scrub(text: string): string {
  return text
    .replace(/\n?params:[\s\S]*$/i, "\nparams: [removed]")
    .replace(/[^\s@"'<>,;:()[\]{}]+@[^\s@"'<>,;:()[\]{}]+\.[a-z]{2,}/gi, "[email]");
}

export const sentryEnabled = (env: Record<string, string | undefined> = process.env) => !!env.SENTRY_DSN?.trim();

/** Loads and initialises the SDK once (server runtime only). */
export function sentry(): Promise<Sentry | null> {
  if (!sentryEnabled() || process.env.NEXT_RUNTIME !== "nodejs") return Promise.resolve(null);
  sdk ??= import("@sentry/nextjs")
    .then((S) => {
      S.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
        release: process.env.SENTRY_RELEASE || undefined,
        // Errors only by default; set SENTRY_TRACES_SAMPLE_RATE (0–1) to also send performance traces.
        tracesSampleRate: Math.min(1, Math.max(0, Number(process.env.SENTRY_TRACES_SAMPLE_RATE) || 0)),
        // Keep customer data out of Sentry: no user info, cookies, headers, bodies, query strings (reset/verify
        // links carry tokens there), SQL parameters or local variables (which could hold passwords).
        beforeSend(event) {
          if (event.message) event.message = scrub(event.message);
          for (const ex of event.exception?.values ?? []) if (ex.value) ex.value = scrub(ex.value);
          event.breadcrumbs = event.breadcrumbs?.map((b) => ({ ...b, message: b.message ? scrub(b.message) : b.message, data: undefined }));
          return event;
        },
        // Console output is already in the Coolify log and would repeat query parameters here.
        beforeBreadcrumb: (b) => (b.category === "console" ? null : b),
        dataCollection: {
          userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
          databaseQueryData: false, stackFrameVariables: false,
        },
      });
      console.log("[sentry] error tracking on");
      return S;
    })
    .catch((e) => {
      console.error("[sentry] could not start:", (e as Error).message);
      return null;
    });
  return sdk;
}

/** Reports an unexpected error (never a UserError, which is a message for the visitor). Never throws. */
export function captureError(error: unknown, tags?: Record<string, string>) {
  void sentry().then((S) => S?.captureException(error, tags ? { tags } : undefined)).catch(() => {});
}
