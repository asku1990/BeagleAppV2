import { describe, expect, it } from "vitest";
import type { AdminTrialEventEntry } from "@beagle/contracts";
import {
  createAdminTrialEntryUpdateDraft,
  toUpdateAdminTrialEntryRequest,
} from "../entry-update-model";
import { resolveResultCreateFieldSet } from "../result-create-field-registry";
import { lisatietoDisplayCode } from "../lisatiedot-workspace-state";
import { getTrialEntryErrorCard } from "../entry-editor-presentation";

const stored: AdminTrialEventEntry = {
  trialId: "entry",
  dogId: "linked-dog",
  dogName: "Rex",
  registrationNo: null,
  entryKey: "legacy",
  koemuoto: "AJOK",
  koetyyppi: "PITKAKOE",
  rank: null,
  award: null,
  points: 50,
  judge: null,
  huomautusTeksti: "  ",
  tja: 4,
  pin: 0,
  eras: [1, 2].map((era) => ({
    era,
    alkoi: "09:00",
    hakumin: null,
    ajomin: 30,
    haku: null,
    hauk: null,
    yva: null,
    hlo: null,
    alo: null,
    tja: era,
    pin: 0,
    huomautusTeksti: "  Merkintä  ",
    lisatiedot: [
      { koodi: "11", osa: "", arvo: "0", nimi: null, jarjestys: era + 1 },
      { koodi: "25", osa: "b", arvo: "2", nimi: null, jarjestys: 25 },
      { koodi: "999", osa: "x", arvo: "old", nimi: null, jarjestys: 99 },
    ],
  })),
};

const current = resolveResultCreateFieldSet("trw_post_20230801");

describe("trial entry update model", () => {
  it.each([
    ["20", "2.5.5", "decimal"],
    ["20", "2-3", "decimal"],
    ["19", "--", "integer"],
  ])("rejects malformed code %s value %s", (code, value, kind) => {
    const draft = createAdminTrialEntryUpdateDraft(stored, current);
    const row = draft.lisatiedotRows.find((item) => item.koodi === code)!;
    row.eraValues[2] = value;
    const result = toUpdateAdminTrialEntryRequest("event", stored, draft);
    expect(result).toEqual({
      ok: false,
      section: "additional",
      code,
      era: 2,
      kind,
    });
    expect(!result.ok && getTrialEntryErrorCard(current, result)).toBe(
      "additional",
    );
  });

  it("allows correcting one era alongside an unchanged nonnumeric value", () => {
    const entry = {
      ...stored,
      eras: stored.eras?.map((era) => ({
        ...era,
        lisatiedot: [
          { koodi: "20", osa: "", arvo: "old", nimi: null, jarjestys: 20 },
        ],
      })),
    };
    const draft = createAdminTrialEntryUpdateDraft(entry, current);
    const row = draft.lisatiedotRows.find((item) => item.koodi === "20")!;
    row.eraValues[2] = "2.5";
    expect(toUpdateAdminTrialEntryRequest("event", entry, draft)).toMatchObject(
      {
        ok: true,
        request: {
          lisatiedotRows: [
            { koodi: "20", eraValues: [{ era: 2, arvo: "2.5" }] },
          ],
        },
      },
    );
  });

  it("keeps judge snapshots on a score correction", () => {
    const entry = {
      ...stored,
      judge: "Judge Snapshot",
      ylituomariNumeroSnapshot: "123",
    };
    const draft = createAdminTrialEntryUpdateDraft(entry, current);
    draft.entry.points = "72";
    expect(toUpdateAdminTrialEntryRequest("event", entry, draft)).toMatchObject(
      {
        ok: true,
        request: {
          entry: {
            points: 72,
            judge: "Judge Snapshot",
            ylituomariNumeroSnapshot: "123",
          },
        },
      },
    );
  });

  it("locates invalid fields in the card containing the input", () => {
    const draft = createAdminTrialEntryUpdateDraft(stored, current);
    draft.entry.haku = "bad";
    draft.eras[1].hlo = "bad";
    const first = toUpdateAdminTrialEntryRequest("event", stored, draft);
    expect(!first.ok && getTrialEntryErrorCard(current, first)).toBe("merit");
    draft.entry.haku = "2";
    const next = toUpdateAdminTrialEntryRequest("event", stored, draft);
    expect(!next.ok && getTrialEntryErrorCard(current, next)).toBe("loss");
    expect(next).toMatchObject({ era: 2, field: "hlo" });
  });

  it("distinguishes stored parts and clears only the selected cell", () => {
    const draft = createAdminTrialEntryUpdateDraft(stored, current);
    const codes = (koodi: string) =>
      draft.lisatiedotRows
        .filter((row) => row.koodi === koodi)
        .map(lisatietoDisplayCode);
    expect(codes("25")).toEqual(["25:a", "25:b"]);
    expect(codes("27")).toEqual(["27"]);
    draft.lisatiedotRows.find(
      (row) => lisatietoDisplayCode(row) === "25:b",
    )!.eraValues[1] = "";
    expect(
      toUpdateAdminTrialEntryRequest("event", stored, draft),
    ).toMatchObject({
      ok: true,
      request: {
        lisatiedotRows: [
          { koodi: "25", osa: "b", eraValues: [{ era: 1, arvo: null }] },
        ],
      },
    });
  });
  it.each([current, resolveResultCreateFieldSet(null)])(
    "keeps stored scores, eras, type and identity for $id",
    (fields) => {
      const draft = createAdminTrialEntryUpdateDraft(stored, fields);
      draft.entry.points = "51,5";
      expect(draft.lisatiedotRows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            koodi: "999",
            eraValues: { 1: "old", 2: "old" },
          }),
          expect.objectContaining({
            koodi: "25",
            osa: "b",
            eraValues: { 1: "2", 2: "2" },
          }),
        ]),
      );
      const result = toUpdateAdminTrialEntryRequest("event", stored, draft);
      if (!result.ok) throw new Error(result.section);
      expect(result.request).toMatchObject({
        trialEntryId: "entry",
        entry: { points: 51.5, tja: 4, pin: 0, judge: null },
        eras: [
          { era: 1, tja: 1, pin: 0, ajomin: 30 },
          { era: 2, tja: 2, pin: 0, ajomin: 30 },
        ],
        lisatiedotRows: [],
      });
      expect(result.request.entry).not.toHaveProperty("koetyyppi");
      expect(result.request.entry.huomautusTeksti).toBe("  ");
      expect(result.request.eras[0].huomautusTeksti).toBe("  Merkintä  ");
      expect(result.request.entry).not.toHaveProperty("dogId");
      expect(result.request).not.toHaveProperty("registrationNo");
    },
  );

  it("uses the changed cell's own metadata and trims only edited notes", () => {
    const draft = createAdminTrialEntryUpdateDraft(stored, current);
    draft.entry.huomautusTeksti = " new ";
    draft.eras[0].huomautusTeksti = "";
    draft.lisatiedotRows.find((row) => row.koodi === "11")!.eraValues[1] = "1";
    const result = toUpdateAdminTrialEntryRequest("event", stored, draft);
    if (!result.ok) throw new Error(result.section);
    expect(result.request.entry.huomautusTeksti).toBe("new");
    expect(result.request.eras[0].huomautusTeksti).toBeNull();
    expect(result.request.lisatiedotRows[0].eraValues).toEqual([
      { era: 1, arvo: "1", metadata: { nimi: null, jarjestys: 2 } },
    ]);
  });

  it("preserves an explicit zero when editing a marker", () => {
    const entry = { ...stored, koetyyppi: "NORMAL" as const };
    const draft = createAdminTrialEntryUpdateDraft(entry, current);
    const marker = draft.lisatiedotRows.find((row) => row.koodi === "10")!;
    expect(marker.useSemanticControl).toBe(false);
    marker.eraValues[1] = "0";
    expect(toUpdateAdminTrialEntryRequest("event", entry, draft)).toMatchObject(
      {
        ok: true,
        request: {
          lisatiedotRows: [{ koodi: "10", eraValues: [{ era: 1, arvo: "0" }] }],
        },
      },
    );
  });

  it("clears one marker without converting the other era's stored zero", () => {
    const draft = createAdminTrialEntryUpdateDraft(stored, current);
    const marker = draft.lisatiedotRows.find((row) => row.koodi === "11")!;
    marker.eraValues[2] = "";
    expect(
      toUpdateAdminTrialEntryRequest("event", stored, draft),
    ).toMatchObject({
      ok: true,
      request: {
        lisatiedotRows: [{ koodi: "11", eraValues: [{ era: 2, arvo: null }] }],
      },
    });
  });

  it("does not invent a first era for an incomplete historical result", () => {
    const incomplete = { ...stored, eras: stored.eras?.slice(1) };
    const draft = createAdminTrialEntryUpdateDraft(incomplete, current);
    expect(draft.eras.map(({ era }) => era)).toEqual([2]);
    draft.entry.points = "72";
    expect(
      toUpdateAdminTrialEntryRequest("event", incomplete, draft),
    ).toMatchObject({
      ok: true,
      request: {
        preserveEraNumbers: true,
        entry: { points: 72 },
        eras: [{ era: 2 }],
        lisatiedotRows: [],
      },
    });
    draft.eras = [];
    expect(toUpdateAdminTrialEntryRequest("event", incomplete, draft)).toEqual({
      ok: false,
      section: "eras",
    });
  });

  it("allows score corrections without creating eras", () => {
    const entry = { ...stored, eras: [] };
    const draft = createAdminTrialEntryUpdateDraft(entry, current);
    draft.entry.points = "62";
    expect(toUpdateAdminTrialEntryRequest("event", entry, draft)).toMatchObject(
      {
        ok: true,
        request: { preserveEraNumbers: true, entry: { points: 62 }, eras: [] },
      },
    );
  });
});
