/** SITE_NOINDEX=true (staging): robots.txt disallows everything, pages say noindex, the sitemap is empty. Read at runtime. */
export const siteNoindex = (env: Record<string, string | undefined> = process.env) => env.SITE_NOINDEX === "true";
