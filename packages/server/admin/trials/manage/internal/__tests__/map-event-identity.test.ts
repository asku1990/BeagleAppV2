import { describe, expect, it } from "vitest";
import { mapEventIdentity } from "../map-event-identity";

describe("admin trial identity", () => {
  const entry = {
    koetyyppi: "KOKOKAUDENKOE" as const,
    registrationNo: "FI123",
  };

  it("exposes the grant and registration only for keyed events", () => {
    expect(
      mapEventIdentity({
        kokoKaudenKoeAvain: "key",
        kokoKaudenKoeSklId: 123,
        entries: [entry],
      }),
    ).toEqual({
      season: { grantId: 123, registrationNo: "FI123" },
      trialTypes: ["KOKOKAUDENKOE"],
    });
  });

  it("preserves mixed historical types without enabling joint deletion", () => {
    expect(
      mapEventIdentity({
        kokoKaudenKoeAvain: null,
        kokoKaudenKoeSklId: null,
        entries: [entry, { ...entry, koetyyppi: "PITKAKOE" }, entry],
      }),
    ).toEqual({ season: null, trialTypes: ["KOKOKAUDENKOE", "PITKAKOE"] });
  });
});
