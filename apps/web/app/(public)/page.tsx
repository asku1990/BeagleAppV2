import type { Metadata } from "next";
import { MainHeader } from "@/components/home/main-header";
import { StatisticsSection } from "@/components/home/statistics-section";
import { SITE_URL } from "@/lib/public/beagle/seo";

const siteName = "Beagletietokanta";
const title = "Beagletietokanta – Suomen Beaglejärjestö";
const description =
  "Suomen Beaglejärjestön tietokanta. Selaa beagleja, sukutauluja, jalostustietoja sekä koe- ja näyttelytuloksia.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: "website",
    url: SITE_URL,
    title,
    description,
    siteName,
    locale: "fi_FI",
    images: [
      {
        url: new URL("dog_15997414.png", SITE_URL),
        alt: "Piirros beaglesta",
      },
    ],
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteName,
  url: SITE_URL.href,
};

export default function Home() {
  return (
    <>
      {/* Next.js normalizes the root URL in alternates; preserve the sitemap URL verbatim. */}
      <link rel="canonical" href={SITE_URL.href} />
      {/* Keep WebSite data available in the server-rendered HTML. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <MainHeader />
      <StatisticsSection />
    </>
  );
}
