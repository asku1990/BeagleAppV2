import { headers } from "next/headers";
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../robots";
import sitemap from "../sitemap";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

function setHost(host: string) {
  vi.mocked(headers).mockResolvedValue(new Headers({ host }));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("SEO metadata routes", () => {
  it("publishes only the canonical homepage and advertises the sitemap", async () => {
    vi.stubEnv("SEO_ALLOW_INDEXING", "true");
    setHost("tietokanta.beaglejarjesto.fi");

    await expect(sitemap()).resolves.toEqual([
      { url: "https://tietokanta.beaglejarjesto.fi/" },
    ]);
    await expect(robots()).resolves.toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://tietokanta.beaglejarjesto.fi/sitemap.xml",
    });
  });

  it.each([
    ["tietokanta.beaglejarjesto.fi", undefined],
    ["develop.tietokanta.beaglejarjesto.fi", "true"],
    ["beagle-preview.vercel.app", "true"],
    ["beagle-app-prod.azurewebsites.net", "true"],
  ])("has no sitemap at %s with opt-in %s", async (host, optIn) => {
    vi.stubEnv("SEO_ALLOW_INDEXING", optIn);
    setHost(host);

    await expect(sitemap()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(robots()).resolves.toEqual({
      rules: { userAgent: "*", allow: "/" },
    });
  });
});
