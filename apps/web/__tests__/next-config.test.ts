import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("Next.js redirects", () => {
  it("permanently redirects www hostnames to their canonical hostnames", async () => {
    expect(nextConfig.redirects).toBeTypeOf("function");

    const redirects = await nextConfig.redirects?.();

    expect(redirects).toEqual([
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "www.tietokanta.beaglejarjesto.fi",
          },
        ],
        destination: "https://tietokanta.beaglejarjesto.fi/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "www.develop.tietokanta.beaglejarjesto.fi",
          },
        ],
        destination: "https://develop.tietokanta.beaglejarjesto.fi/:path*",
        permanent: true,
      },
    ]);
  });

  it.each([
    "tietokanta.beaglejarjesto.fi",
    "develop.tietokanta.beaglejarjesto.fi",
  ])("returns a 308 preserving the path and query on www.%s", async (host) => {
    const path = "/privacy?source=test";
    const response = await unstable_getResponseFromNextConfig({
      url: `https://www.${host}${path}`,
      nextConfig,
      headers: { host: `www.${host}` },
    });

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`https://${host}${path}`);
  });
});
