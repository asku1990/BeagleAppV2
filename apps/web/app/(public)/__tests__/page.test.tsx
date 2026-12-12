import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Home, { metadata } from "../page";

vi.mock("@/components/home/main-header", () => ({ MainHeader: () => null }));
vi.mock("@/components/home/statistics-section", () => ({
  StatisticsSection: () => null,
}));

describe("homepage SEO", () => {
  it("identifies the Beagletietokanta homepage and its social preview", () => {
    expect(metadata).toMatchObject({
      title: "Beagletietokanta – Suomen Beaglejärjestö",
      description:
        "Suomen Beaglejärjestön tietokanta. Selaa beagleja, sukutauluja, jalostustietoja sekä koe- ja näyttelytuloksia.",
      openGraph: {
        type: "website",
        url: new URL("https://tietokanta.beaglejarjesto.fi/"),
        siteName: "Beagletietokanta",
        images: [
          {
            url: new URL(
              "https://tietokanta.beaglejarjesto.fi/dog_15997414.png",
            ),
          },
        ],
      },
    });
  });

  it("uses the same canonical homepage URL as the sitemap", () => {
    expect(renderToStaticMarkup(<Home />)).toContain(
      '<link rel="canonical" href="https://tietokanta.beaglejarjesto.fi/"/>',
    );
  });

  it("renders WebSite JSON-LD in the homepage HTML", () => {
    const html = renderToStaticMarkup(<Home />);
    const jsonLd = html.match(
      /<script type="application\/ld\+json">(.*?)<\/script>/,
    );

    expect(JSON.parse(jsonLd?.[1] ?? "null")).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Beagletietokanta",
      url: "https://tietokanta.beaglejarjesto.fi/",
    });
  });
});
