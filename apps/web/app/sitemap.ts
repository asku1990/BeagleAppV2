import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isIndexableHost, SITE_URL } from "@/lib/public/beagle/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isIndexableHost((await headers()).get("host"))) {
    notFound();
  }

  // Keep the sitemap independent of the database and list only approved URLs.
  return [{ url: SITE_URL.href }];
}
