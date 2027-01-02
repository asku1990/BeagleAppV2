import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminTrialEntryEditPageClient } from "../admin-trial-entry-edit-page-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/hooks/i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock("@/components/ui/confirm-modal", () => ({ ConfirmModal: () => null }));
vi.mock("@/components/ui/sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/queries/admin/trials", () => ({
  useAdminTrialEventQuery: () => ({
    data: {
      event: {
        trialEventId: "event",
        eventDate: "2001-01-01",
        eventPlace: "Oulu",
        trialRuleWindowId: null,
        entries: [
          {
            trialId: "entry",
            dogName: "Rex",
            registrationNo: "FI12345/00",
            koetyyppi: "PITKAKOE",
            eras: [],
          },
        ],
      },
    },
  }),
  useUpdateAdminTrialEntryMutation: () => ({ isPending: false }),
}));

describe("AdminTrialEntryEditPageClient", () => {
  it("warns about missing historical eras and offers no next dog", () => {
    const html = renderToStaticMarkup(
      <AdminTrialEntryEditPageClient
        trialEventId="event"
        trialEntryId="entry"
      />,
    );
    expect(html).toContain("Rex");
    expect(html).toContain("FI12345/00");
    expect(html).toContain("Oulu");
    expect(html).toContain("admin.trials.manage.resultEdit.PITKAKOE");
    expect(html).toContain("admin.trials.manage.resultEdit.incomplete");
    expect(html).toContain(
      "admin.trials.manage.resultCreate.ruleWindowWarning",
    );
    expect(html).not.toContain("admin.trials.manage.resultCreate.saveAnother");
  });

  it("never substitutes another entry for a missing ID", () => {
    const html = renderToStaticMarkup(
      <AdminTrialEntryEditPageClient
        trialEventId="event"
        trialEntryId="other"
      />,
    );
    expect(html).toContain("admin.trials.manage.resultEdit.missing");
    expect(html).not.toContain("Rex");
  });
});
