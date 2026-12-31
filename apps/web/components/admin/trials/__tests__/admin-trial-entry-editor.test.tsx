import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  createAdminTrialEntryCreateDraft,
  resolveResultCreateFieldSet,
  type TrialEntryCardId,
} from "@/lib/admin/trials";
import { AdminTrialEntryEditor } from "../admin-trial-entry-editor";

vi.mock("@/hooks/i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

function renderEditor(windowId: string | null, cards: TrialEntryCardId[]) {
  const fieldSet = resolveResultCreateFieldSet(windowId);
  const draft = createAdminTrialEntryCreateDraft(
    {
      trialEventId: "event-1",
      trialRuleWindowId: windowId,
      eventDate: "2026-10-12",
      eventPlace: "Oulu",
      eventName: null,
      jarjestaja: null,
      ylituomari: "Judge",
      ylituomariNumero: "123",
      ytKertomus: null,
      kennelpiiri: null,
      kennelpiirinro: null,
      sklKoeId: 456,
      dogCount: 0,
      entries: [],
    },
    fieldSet,
  );
  draft.registrationNo = "FI12345/22";
  return renderToStaticMarkup(
    <AdminTrialEntryEditor
      draft={draft}
      setDraft={vi.fn()}
      fieldSet={fieldSet}
      openCards={new Set(cards)}
      setOpenCards={vi.fn()}
      isPending={false}
      workspaceResetKey={0}
    />,
  );
}

describe("AdminTrialEntryEditor", () => {
  it("renders seven cards with independent open states and draft summaries", () => {
    const html = renderEditor("trw_post_20230801", ["basic", "time"]);
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(2);
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(5);
    expect(html).toContain('value="FI12345/22"');
    expect(html).toContain("Lisää erä");
    expect(html).toContain("Judge");
  });

  it("uses the supplied rule window for score fields", () => {
    const current = renderEditor("trw_post_20230801", ["merit", "loss"]);
    const fallback = renderEditor(null, ["merit", "loss"]);
    for (const label of ["Tie ja estetyöskentely", "Metsästysinto"]) {
      expect(current).not.toContain(label);
      expect(fallback).toContain(label);
    }
  });
});
