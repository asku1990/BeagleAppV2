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

const captureRemove = vi.hoisted(() => vi.fn());
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    onClick,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => {
    if (children === "Poista erä") captureRemove(onClick);
    return <button onClick={onClick}>{children}</button>;
  },
}));

function renderEditor(
  windowId: string | null,
  cards: TrialEntryCardId[],
  storedEras?: number[],
  setDraft = vi.fn(),
) {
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
  if (storedEras)
    draft.eras = storedEras.map((era) => ({ ...draft.eras[0], era }));
  return renderToStaticMarkup(
    <AdminTrialEntryEditor
      editing={storedEras !== undefined}
      draft={draft}
      setDraft={setDraft}
      fieldSet={fieldSet}
      openCards={new Set(cards)}
      setOpenCards={vi.fn()}
      isPending={false}
      workspaceResetKey={0}
    />,
  );
}

describe("AdminTrialEntryEditor", () => {
  it("locks identity and shows only existing eras for an incomplete result", () => {
    const html = renderEditor(null, ["basic", "time"], [2]);
    expect(html).toMatch(/<input[^>]*readonly=""[^>]*value="FI12345\/22"/i);
    expect(html).not.toContain("Koetyyppi");
    expect(html).toContain("Erä 2");
    expect(html).not.toContain("Erä 1");
    expect(html).not.toContain("Lisää erä");
    expect(html).not.toContain("Poista erä");
  });

  it("only offers to remove the last era from a complete result", () => {
    const html = renderEditor(null, ["time"], [1, 2, 3]);
    expect(html.match(/Poista erä/g)).toHaveLength(1);
  });

  it("keeps the stored era until removal is confirmed", () => {
    const confirm = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const setDraft = vi.fn();
    vi.stubGlobal("window", { confirm });
    try {
      captureRemove.mockClear();
      renderEditor(null, ["time"], [1, 2], setDraft);
      const remove = captureRemove.mock.calls[0][0];
      remove();
      expect(confirm).toHaveBeenCalledWith(
        "admin.trials.manage.resultEdit.removeEra",
      );
      expect(setDraft).not.toHaveBeenCalled();
      remove();
      expect(setDraft).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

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
