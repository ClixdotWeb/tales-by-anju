/** Demo data is allowed outside production, or in production only when SEED_DEMO=true is set on purpose. */
export const seedDemoAllowed = (env: Record<string, string | undefined> = process.env) => env.NODE_ENV !== "production" || env.SEED_DEMO === "true";
