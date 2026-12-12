import { expect, test } from "@playwright/test";

const canonicalHost = "tietokanta.beaglejarjesto.fi";
const canonicalUrl = "https://tietokanta.beaglejarjesto.fi/";
const disabledServer = "http://127.0.0.1:4311";
const enabledServer = "http://127.0.0.1:4312";

test("the built server allows indexing on the production host when enabled at runtime", async ({
  request,
}) => {
  const options = { headers: { host: canonicalHost }, maxRedirects: 0 };
  const [homepage, robots, sitemap] = await Promise.all([
    request.get(`${enabledServer}/`, options),
    request.get(`${enabledServer}/robots.txt`, options),
    request.get(`${enabledServer}/sitemap.xml`, options),
  ]);

  expect(homepage.status()).toBe(200);
  expect(homepage.headers()["x-robots-tag"]).toBeUndefined();
  expect(await homepage.text()).toContain(
    `<link rel="canonical" href="${canonicalUrl}"/>`,
  );

  expect(robots.status()).toBe(200);
  const rules = await robots.text();
  expect(rules).toContain("Allow: /");
  expect(rules).not.toContain("Disallow:");
  expect(rules).toContain(`Sitemap: ${canonicalUrl}sitemap.xml`);

  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("application/xml");
  const xml = await sitemap.text();
  expect(xml).toContain("<urlset");
  expect(xml.match(/<loc>[^<]+<\/loc>/g)).toEqual([
    `<loc>${canonicalUrl}</loc>`,
  ]);
});

for (const { reason, server, host } of [
  {
    reason: "indexing is disabled at runtime",
    server: disabledServer,
    host: canonicalHost,
  },
  {
    reason: "the hostname is not the production hostname",
    server: enabledServer,
    host: "develop.tietokanta.beaglejarjesto.fi",
  },
]) {
  test(`the built server excludes the site when ${reason}`, async ({
    request,
  }) => {
    const options = { headers: { host }, maxRedirects: 0 };
    const [homepage, robots, sitemap] = await Promise.all([
      request.get(`${server}/`, options),
      request.get(`${server}/robots.txt`, options),
      request.get(`${server}/sitemap.xml`, options),
    ]);

    expect(homepage.status()).toBe(200);
    expect(homepage.headers()["x-robots-tag"]).toBe("noindex");

    expect(robots.status()).toBe(200);
    const rules = await robots.text();
    expect(rules).toContain("Allow: /");
    expect(rules).not.toContain("Disallow:");
    expect(rules).not.toContain("Sitemap:");

    expect(sitemap.status()).toBe(404);
  });
}
