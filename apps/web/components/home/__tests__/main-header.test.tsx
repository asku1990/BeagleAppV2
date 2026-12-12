import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import { MainHeader } from "../main-header";

vi.mock("next/image", () => ({
  default: (props: React.ComponentProps<"img">) =>
    React.createElement("img", props),
}));

describe("MainHeader", () => {
  it.each([
    ["fi", "Beagletietokanta", "Suomessa rekisteröidyt"],
    ["sv", "Beagledatabasen", "beaglar registrerade i Finland"],
  ] as const)(
    "renders the %s homepage heading and the association's full name",
    (locale, title, description) => {
      const html = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <MainHeader />
        </I18nProvider>,
      );

      expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
      expect(html).toContain(
        "Suomen Beaglejärjestö - Finska Beagleklubben r.y.",
      );
      expect(html).toContain(description);
    },
  );
});
