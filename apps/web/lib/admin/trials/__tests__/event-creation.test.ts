import { describe, expect, it } from "vitest";
import { parseTrialEventDraft, prepareFirstResult } from "../event-creation";
import { toCreateAdminTrialEntryRequest } from "../entry-create-model";

const draft = {
  eventDate: "2026-10-12",
  eventPlace: " Oulu ",
  sklKoeId: " 123 ",
  jarjestaja: " ",
  ylituomari: " Judge ",
  ylituomariNumero: "42",
  kennelpiiri: "",
  kennelpiirinro: "",
  ytKertomus: "",
};
const event = parseTrialEventDraft(draft).event!;
const request = { event, koetyyppi: "NORMAL" as const };
const current = "trw_post_20230801";

describe("two-step trial creation", () => {
  it.each([
    { eventDate: " " },
    { eventPlace: "" },
    { sklKoeId: "0" },
    { sklKoeId: "2147483648" },
    { sklKoeId: "1.5" },
  ])("rejects invalid metadata %#", (override) => {
    expect(parseTrialEventDraft({ ...draft, ...override }).error).toBeTruthy();
  });

  it.each(["NORMAL", "KOKOKAUDENKOE"] as const)(
    "sends one %s request with no client result type",
    (koetyyppi) => {
      const prepared = prepareFirstResult({ event, koetyyppi }, current, null);
      const result = toCreateAdminTrialEntryRequest(prepared, {
        ...prepared.draft,
        registrationNo: " FI1/21 ",
      });
      expect(result).toMatchObject({
        ok: true,
        request: {
          koetyyppi,
          expectedTrialRuleWindowId: current,
          event: { eventPlace: "Oulu", sklKoeId: 123, jarjestaja: null },
          firstEntry: {
            registrationNo: "FI1/21",
            entry: { judge: "Judge", ylituomariNumeroSnapshot: "42" },
          },
        },
      });
      expect(result).not.toHaveProperty("request.firstEntry.entry.koetyyppi");
      expect(result).not.toHaveProperty("request.firstEntry.trialEventId");
      expect(result).not.toHaveProperty("request.draft");
    },
  );

  it("keeps the result and overrides, refreshing untouched judge defaults", () => {
    const previous = prepareFirstResult(request, current, null);
    previous.draft.registrationNo = "FI1/21";
    previous.draft.entry.judge = "Other";
    previous.draft.eras[0].ajomin = "31";
    const next = prepareFirstResult(
      {
        ...request,
        event: { ...event, ylituomari: "New", ylituomariNumero: "99" },
      },
      current,
      previous,
    );
    expect(next.draft).toMatchObject({
      registrationNo: "FI1/21",
      entry: { judge: "Other", ylituomariNumeroSnapshot: "99" },
      eras: [{ ajomin: "31" }],
    });
  });

  it.each([
    [null, current, "19", "pehmeä"],
    [current, null, "23", "1,5"],
  ] as const)(
    "requires correction when moving from %s to %s for %s",
    (from, to, code, value) => {
      const previous = prepareFirstResult(request, from, null);
      previous.draft.registrationNo = "FI1/21";
      previous.draft.lisatiedotRows.find(
        (r) => r.koodi === code,
      )!.eraValues[1] = value;
      const next = prepareFirstResult(request, to, previous);
      expect(toCreateAdminTrialEntryRequest(next, next.draft)).toMatchObject({
        ok: false,
        section: "additional",
        code,
        kind: "integer",
        era: 1,
      });
      const row = next.draft.lisatiedotRows.find((r) => r.koodi === code)!;
      expect(row.eraValues[1]).toBe(value);
      row.eraValues[1] = "2";
      expect(toCreateAdminTrialEntryRequest(next, next.draft).ok).toBe(true);
    },
  );

  it.each(["40", "41", "42"])("retains code %s across periods", (code) => {
    const previous = prepareFirstResult(request, null, null);
    previous.draft.registrationNo = "FI1/21";
    previous.draft.lisatiedotRows.find((r) => r.koodi === code)!.eraValues[1] =
      "1";
    const next = prepareFirstResult(request, current, previous);
    expect(toCreateAdminTrialEntryRequest(next, next.draft)).toMatchObject({
      ok: true,
      request: {
        firstEntry: {
          lisatiedotRows: [{ koodi: code, eraValues: [{ arvo: "1" }] }],
        },
      },
    });
  });

  it("keeps the original draft intact until a rule change is confirmed", () => {
    const previous = prepareFirstResult(request, null, null);
    previous.draft.registrationNo = "FI1/21";
    previous.draft.entry.tja = "3";
    previous.draft.eras[0].pin = "4";
    previous.draft.lisatiedotRows.find(
      (r) => r.koodi === "25" && r.osa === "b",
    )!.eraValues[1] = "5";
    previous.draft.lisatiedotRows.find((r) => r.koodi === "11")!.eraValues[1] =
      "0";
    const next = prepareFirstResult(request, current, previous);
    expect(previous.draft.entry.tja).toBe("3");
    expect(previous.draft.eras[0].pin).toBe("4");
    expect(toCreateAdminTrialEntryRequest(next, next.draft)).toMatchObject({
      ok: true,
      request: {
        firstEntry: {
          entry: { tja: null },
          eras: [{ pin: null }],
          lisatiedotRows: [{ koodi: "11", eraValues: [{ arvo: "0" }] }],
        },
      },
    });
  });
});
