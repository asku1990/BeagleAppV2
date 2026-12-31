import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DogProfileTrialsCard } from "../dog-profile-trials-card";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", { href, ...props }, children),
}));

vi.mock("@/hooks/i18n", () => ({
  useI18n: () => ({
    locale: "fi",
    t: (key: string) => key,
  }),
}));

describe("DogProfileTrialsCard", () => {
  it("keeps source rank code unchanged", () => {
    const html = renderToStaticMarkup(
      React.createElement(DogProfileTrialsCard, {
        dogId: "dog_1",
        rows: [
          {
            id: "trial1",
            trialId: "trial-route-1",
            place: "Turku",
            date: "2024-02-01",
            weather: "P",
            koetyyppi: "NORMAL",
            koiriaLuokassa: null,
            rank: "S1",
            points: 85.5,
            award: null,
            judge: null,
            hasDogTrialPdf: true,
            trialEntryId: "trial-entry-1",
            trialRuleWindowId: "trw_post_20230801",
            haku: null,
            hauk: null,
            yva: null,
            hlo: null,
            alo: null,
            tja: null,
            pin: null,
          },
        ],
      }),
    );

    expect(html).toContain(">S1<");
    expect(html).toContain("dog.profile.trials.copy.button");
    expect(html).toContain("dog.profile.trials.openPdfStack");
    expect(html).toContain("dog.profile.trials.actions.pdf");
    expect(html).toContain('href="/beagle/trials/trial-route-1"');
    expect(html).toContain(
      'href="/beagle/trials/pdf?trialEntryId=trial-entry-1"',
    );
  });

  it.each([
    ["NORMAL", "8|12", "8|12"],
    ["KOKOKAUDENKOE", null, "KK"],
    ["KOKOKAUDENKOE", "0", "KK"],
  ] as const)("renders %s with rank %s as %s", (koetyyppi, rank, expected) => {
    const html = renderToStaticMarkup(
      React.createElement(DogProfileTrialsCard, {
        dogId: "dog_1",
        rows: [
          {
            id: "trial2",
            trialId: "trial-route-2",
            place: "Rovaniemi",
            date: "2024-02-01",
            weather: "P",
            koetyyppi,
            koiriaLuokassa: null,
            rank,
            points: 74.2,
            award: null,
            judge: null,
            hasDogTrialPdf: false,
            trialEntryId: "trial-entry-2",
            trialRuleWindowId: "trw_pre_20020801",
            haku: null,
            hauk: null,
            yva: null,
            hlo: null,
            alo: null,
            tja: null,
            pin: null,
          },
        ],
      }),
    );

    expect(html).toContain(`>${expected}<`);
    expect(html).not.toContain("trial-entry-2");
  });
});
