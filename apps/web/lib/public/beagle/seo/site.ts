// Only the primary production host can opt into indexing.
export const SITE_URL = new URL("https://tietokanta.beaglejarjesto.fi/");

export function isIndexableHost(host: string | null): boolean {
  // Read the opt-in at request time so the build can be reused across deployments.
  return (
    process.env.SEO_ALLOW_INDEXING === "true" &&
    host?.toLowerCase() === SITE_URL.host
  );
}
