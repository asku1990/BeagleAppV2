import { expect, test } from "@playwright/test";

test("home page loads", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Beagletietokanta" }),
  ).toBeVisible();
  await expect(
    page.getByText("Suomen Beaglejärjestö - Finska Beagleklubben r.y.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://tietokanta.beaglejarjesto.fi/",
  );
  await expect(page.getByTestId("sidebar-title")).toBeVisible();
});

test("the local site exposes noindex but does not publish a sitemap", async ({
  request,
}) => {
  const homepage = await request.get("/");
  expect(homepage.ok()).toBe(true);
  expect(homepage.headers()["x-robots-tag"]).toBe("noindex");

  const privacy = await request.get("/privacy");
  expect(privacy.ok()).toBe(true);
  expect(await privacy.text()).toContain(
    '<meta name="robots" content="noindex"/>',
  );

  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  const rules = await robots.text();
  expect(rules).toContain("Allow: /");
  expect(rules).not.toContain("Sitemap:");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(404);
});
