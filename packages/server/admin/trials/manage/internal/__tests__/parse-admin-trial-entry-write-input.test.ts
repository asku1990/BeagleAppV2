import { describe, expect, it } from "vitest";
import type { AdminTrialEntryWriteData } from "@beagle/contracts";
import { parseAdminTrialEntryWriteInput } from "../parse-admin-trial-entry-write-input";

function createInput(): AdminTrialEntryWriteData {
  return {
    entry: {
      koemaasto: " Forest ",
      koemuoto: " AJOK ",
      ke: null,
      lk: null,
      award: null,
      rank: null,
      points: null,
      koiriaLuokassa: null,
      hyvaksytytAjominuutit: null,
      ajoajanPisteet: null,
      haku: null,
      hauk: null,
      yva: null,
      hlo: null,
      alo: null,
      tja: null,
      pin: null,
      ansiopisteetYhteensa: null,
      tappiopisteetYhteensa: null,
      judge: null,
      huomautus: null,
      huomautusTeksti: null,
      ylituomariNumeroSnapshot: null,
      ryhmatuomariNimi: null,
      palkintotuomariNimi: null,
      omistajaSnapshot: null,
      omistajanKotikuntaSnapshot: null,
    },
    eras: [
      {
        era: 1,
        alkoi: null,
        hakumin: null,
        ajomin: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        tja: null,
        pin: null,
        huomautusTeksti: null,
      },
    ],
    lisatiedotRows: [
      {
        koodi: " 11 ",
        osa: " ",
        nimi: " Paljas maa ",
        jarjestys: 1,
        eraValues: [{ era: 1, arvo: " 1 " }],
      },
    ],
  };
}

describe("parseAdminTrialEntryWriteInput", () => {
  it("keeps per-era metadata including explicit nulls on update", () => {
    const input = createInput();
    input.eras.push({ ...input.eras[0], era: 2 });
    input.lisatiedotRows[0].eraValues = [
      { era: 1, arvo: "1", metadata: { nimi: null, jarjestys: 2 } },
      { era: 2, arvo: "0", metadata: { nimi: "Old", jarjestys: null } },
    ];
    expect(
      parseAdminTrialEntryWriteInput(input, { mode: "update" }),
    ).toMatchObject({
      ok: true,
      data: {
        lisatiedotByEra: [
          { items: [{ arvo: "1", nimi: null, jarjestys: 2 }] },
          { items: [{ arvo: "0", nimi: "Old", jarjestys: null }] },
        ],
      },
    });
  });

  it("only clears the explicitly submitted cell", () => {
    const input = createInput();
    input.eras.push({ ...input.eras[0], era: 2 });
    input.lisatiedotRows[0].eraValues = [{ era: 2, arvo: null }];
    expect(
      parseAdminTrialEntryWriteInput(input, { mode: "update" }),
    ).toMatchObject({
      ok: true,
      data: {
        lisatiedotByEra: [
          { era: 1, replaceKeys: [], items: [] },
          { era: 2, replaceKeys: [{ koodi: "11", osa: "" }], items: [] },
        ],
      },
    });
  });

  it("rejects a missing cell value instead of treating it as a clear", () => {
    const input = createInput();
    Reflect.deleteProperty(input.lisatiedotRows[0].eraValues[0], "arvo");
    expect(
      parseAdminTrialEntryWriteInput(input, { mode: "update" }),
    ).toMatchObject({
      ok: false,
      issue: { reason: "invalid_write_shape" },
    });
  });

  it("rejects a supplied type on both create and edit", () => {
    const input = createInput();
    Object.assign(input.entry, { koetyyppi: "PITKAKOE" });
    expect(parseAdminTrialEntryWriteInput(input, { mode: "create" })).toEqual({
      ok: false,
      issue: { area: "entry", reason: "invalid_koetyyppi" },
    });
    expect(parseAdminTrialEntryWriteInput(input, { mode: "update" }).ok).toBe(
      false,
    );
  });

  it.each([
    null,
    {},
    { entry: {}, eras: null, lisatiedotRows: [] },
    { entry: {}, eras: [], lisatiedotRows: [{}] },
  ])("rejects malformed write container %#", (input) => {
    expect(
      parseAdminTrialEntryWriteInput(
        input as unknown as AdminTrialEntryWriteData,
        { mode: "create" },
      ),
    ).toEqual({
      ok: false,
      issue: { area: "entry", reason: "invalid_write_shape" },
    });
  });

  it("normalizes the shared write shape", () => {
    const result = parseAdminTrialEntryWriteInput(createInput(), {
      mode: "create",
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        entry: { koemaasto: "Forest", koemuoto: "AJOK" },
        eras: [{ era: 1 }],
        lisatiedotByEra: [
          {
            era: 1,
            items: [
              {
                koodi: "11",
                osa: "",
                nimi: "Paljas maa",
                arvo: "1",
                jarjestys: 1,
              },
            ],
          },
        ],
      },
    });
  });

  it("returns detailed issue categories for service-specific mappings", () => {
    expect(
      parseAdminTrialEntryWriteInput(
        { ...createInput(), eras: [] },
        { mode: "create" },
      ),
    ).toEqual({
      ok: false,
      issue: { area: "eras", reason: "missing_eras" },
    });
  });

  it("rejects integers outside the PostgreSQL Int range", () => {
    const input = createInput();
    input.entry.koiriaLuokassa = 2_147_483_648;

    expect(parseAdminTrialEntryWriteInput(input, { mode: "create" })).toEqual({
      ok: false,
      issue: { area: "entry", reason: "invalid_entry_integer" },
    });
  });

  it("rejects numbers outside the Decimal(6,2) range", () => {
    const input = createInput();
    input.entry.points = 10_000;

    expect(parseAdminTrialEntryWriteInput(input, { mode: "create" })).toEqual({
      ok: false,
      issue: { area: "entry", reason: "invalid_entry_number" },
    });
  });

  it.each([
    { koodi: " 11 ", osa: " " },
    { koodi: "11", osa: "" },
  ])("rejects duplicate normalized lisatieto key %#", (duplicate) => {
    const input = createInput();
    input.lisatiedotRows.push({
      ...input.lisatiedotRows[0],
      ...duplicate,
    });

    expect(parseAdminTrialEntryWriteInput(input, { mode: "create" })).toEqual({
      ok: false,
      issue: {
        area: "additional_info",
        reason: "duplicate_lisatieto_key",
      },
    });
  });

  it("allows the same lisatieto code with different osa values", () => {
    const input = createInput();
    input.lisatiedotRows.push({
      ...input.lisatiedotRows[0],
      osa: "2",
    });

    expect(
      parseAdminTrialEntryWriteInput(input, { mode: "create" }),
    ).toMatchObject({ ok: true });
  });

  it("rejects duplicate era values within one lisatieto row", () => {
    const input = createInput();
    input.lisatiedotRows[0].eraValues.push({ era: 1, arvo: "2" });

    expect(parseAdminTrialEntryWriteInput(input, { mode: "create" })).toEqual({
      ok: false,
      issue: {
        area: "additional_info",
        reason: "duplicate_lisatieto_era_value",
        koodi: "11",
        osa: "",
      },
    });
  });

  it("preserves update compatibility for invalid lisatieto ordering", () => {
    const input = createInput();
    input.lisatiedotRows[0].jarjestys = 1.5;

    expect(parseAdminTrialEntryWriteInput(input, { mode: "create" })).toEqual({
      ok: false,
      issue: {
        area: "additional_info",
        reason: "invalid_lisatieto_order",
        koodi: "11",
        osa: "",
      },
    });
    expect(
      parseAdminTrialEntryWriteInput(input, { mode: "update" }),
    ).toMatchObject({
      ok: true,
      data: {
        lisatiedotByEra: [{ items: [{ jarjestys: null }] }],
      },
    });
  });

  it("normalizes out-of-range update ordering to null", () => {
    const input = createInput();
    input.lisatiedotRows[0].jarjestys = 2_147_483_648;

    expect(
      parseAdminTrialEntryWriteInput(input, { mode: "update" }),
    ).toMatchObject({
      ok: true,
      data: {
        lisatiedotByEra: [{ items: [{ jarjestys: null }] }],
      },
    });
  });
});
