import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "../proxy";

const production = "https://tietokanta.beaglejarjesto.fi";

function request(url: string) {
  expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
  return new NextRequest(url, { headers: { host: new URL(url).host } });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("indexing policy", () => {
  it("allows indexing of the canonical homepage after production opts in", () => {
    vi.stubEnv("SEO_ALLOW_INDEXING", "true");

    expect(proxy(request(`${production}/`)).headers.has("x-robots-tag")).toBe(
      false,
    );
  });

  it.each([undefined, "false", "1"])(
    "keeps the homepage out of the index when the opt-in is %s",
    (optIn) => {
      vi.stubEnv("SEO_ALLOW_INDEXING", optIn);

      expect(proxy(request(`${production}/`)).headers.get("x-robots-tag")).toBe(
        "noindex",
      );
    },
  );

  it.each([
    "https://develop.tietokanta.beaglejarjesto.fi/",
    "https://beagle-preview.vercel.app/",
    "https://beagle-app-prod.azurewebsites.net/",
    `${production}/privacy`,
    `${production}/beagle/dogs/FI123`,
    `${production}/beagle/dogs/FI123/kokeet-laaja`,
    `${production}/beagle/search?name=beagle`,
    `${production}/beagle/trials/42`,
    `${production}/beagle/shows/42`,
    `${production}/api/trials/42/pdf`,
    `${production}/templates/ajok-poytakirja-2023.pdf`,
  ])("returns noindex for %s even with the opt-in", (url) => {
    vi.stubEnv("SEO_ALLOW_INDEXING", "true");

    expect(proxy(request(url)).headers.get("x-robots-tag")).toBe("noindex");
  });

  it.each([
    "/robots.txt",
    "/sitemap.xml",
    "/_next/static/main.js",
    "/_next/image",
  ])("leaves %s to Next.js without applying page indexing rules", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
  });
});
