/** The canonical origin for email links, metadata, robots.txt, and sitemap.xml. */
export function getAppUrl(): URL {
  const configured = process.env.APP_URL?.trim();
  if (!configured) throw new Error("APP_URL must be configured for this deployment.");

  const url = new URL(configured);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("APP_URL must use HTTP or HTTPS.");
  }
  return url;
}
