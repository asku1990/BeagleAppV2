import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { prepareFirstResult } from "@/lib/admin/trials";
import { AdminTrialEventCreatePageClient } from "../admin-trial-event-create-page-client";
import { ResultCreateForm } from "../admin-trial-entry-create-page-client";
import { AdminTrialEventFormFields } from "../admin-trial-event-form-fields";
import { createEmptyTrialEventDraft } from "../admin-trial-event-edit-dialog-helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/hooks/i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock("@/components/ui/sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/app/actions/admin/trials/manage", () => ({
  prepareAdminTrialAction: vi.fn(),
}));
vi.mock("@/queries/admin/trials", () => ({
  useCreateAdminTrialEntryMutation: () => ({ isPending: false }),
}));

describe("AdminTrialEventCreatePageClient", () => {
  it("starts with ordinary event details and no save action", () => {
    const html = renderToStaticMarkup(
      <AdminTrialEventCreatePageClient initialEventDate="2026-07-21" />,
    );
    expect(html).toContain("2026-07-21");
    expect(html).toMatch(/checked="" value="NORMAL"/);
    expect(html).toContain('value="KOKOKAUDENKOE"');
    expect(html).not.toContain("PITKAKOE");
    expect(html).toContain("admin.trials.manage.create.next");
    expect(html).not.toContain("admin.trials.manage.create.save");
  });

  it("labels the grant and performance date for season trials", () => {
    const html = renderToStaticMarkup(
      <AdminTrialEventFormFields
        season
        draft={createEmptyTrialEventDraft()}
        disabled={false}
        onChange={vi.fn()}
      />,
    );
    expect(html).toContain("admin.trials.manage.create.grant");
    expect(html).toContain("admin.trials.manage.create.performanceDate");
  });

  it.each(["NORMAL", "KOKOKAUDENKOE"] as const)(
    "offers the correct continuation for %s",
    (koetyyppi) => {
      const creation = prepareFirstResult(
        {
          koetyyppi,
          event: {
            eventDate: "2026-10-12",
            eventPlace: "Oulu",
            sklKoeId: 123,
            jarjestaja: null,
            ylituomari: null,
            ylituomariNumero: null,
            ytKertomus: null,
            kennelpiiri: null,
            kennelpiirinro: null,
          },
        },
        "trw_post_20230801",
        null,
      );
      const html = renderToStaticMarkup(
        <ResultCreateForm creation={creation} onBack={vi.fn()} />,
      );
      expect(html).toContain("Oulu");
      expect(html).toContain(`admin.trials.manage.resultEdit.${koetyyppi}`);
      expect(html).toContain("admin.trials.manage.create.back");
      expect(html).toContain("admin.trials.manage.create.save");
      expect(html.includes("admin.trials.manage.create.another")).toBe(
        koetyyppi === "NORMAL",
      );
      expect(html).not.toContain("Koetyyppi");
    },
  );
});
