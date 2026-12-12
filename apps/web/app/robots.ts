import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { isIndexableHost, SITE_URL } from "@/lib/public/beagle/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host");

  return {
    // Let crawlers fetch the noindex directives on excluded pages.
    rules: { userAgent: "*", allow: "/" },
    sitemap: isIndexableHost(host)
      ? new URL("sitemap.xml", SITE_URL).href
      : undefined,
  };
}
