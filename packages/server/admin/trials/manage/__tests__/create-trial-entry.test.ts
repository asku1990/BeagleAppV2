import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CreateAdminTrialEntryRequest,
  CurrentUserDto,
} from "@beagle/contracts";
import { createAdminTrialEntry } from "../create-trial-entry";
import { createAdminTrialWithEntry } from "../create-trial-with-entry";
import { prepareAdminTrial } from "../prepare-trial";

const { writeMock } = vi.hoisted(() => ({ writeMock: vi.fn() }));
const { combined, windows } = vi.hoisted(() => ({
  combined: vi.fn(),
  windows: vi.fn(),
}));
const findEvent = vi.hoisted(() => vi.fn());
vi.mock("@beagle/db", () => ({
  findAdminTrialBySklIdDb: findEvent,
  createAdminTrialEntryWriteDb: writeMock,
  createAdminTrialWithEntryDb: combined,
  listActiveTrialRuleWindowsDb: windows,
}));

const admin: CurrentUserDto = {
  id: "u1",
  email: "a@example.com",
  username: null,
  role: "ADMIN",
};
const input: CreateAdminTrialEntryRequest = {
  trialEventId: "event-1",
  registrationNo: " fi12345/21 ",
  entry: {
    koemaasto: null,
    koemuoto: "AJOK",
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
  lisatiedotRows: [],
};

describe("createAdminTrialWithEntry", () => {
  const { entry } = input;
  const request = {
    koetyyppi: "NORMAL" as const,
    event: {
      eventDate: "2026-09-01",
      eventPlace: " Oulu ",
      sklKoeId: 123,
      jarjestaja: null,
      ylituomari: null,
      ylituomariNumero: null,
      ytKertomus: null,
      kennelpiiri: null,
      kennelpiirinro: null,
    },
    firstEntry: {
      registrationNo: input.registrationNo,
      entry,
      eras: input.eras,
      lisatiedotRows: [],
    },
    expectedTrialRuleWindowId: "current",
  };
  beforeEach(() => {
    findEvent.mockReset().mockResolvedValue(null);
    combined.mockReset().mockResolvedValue({
      status: "created",
      trialEventId: "event",
      trialEntryId: "entry",
    });
    windows
      .mockReset()
      .mockResolvedValue([{ id: "current", fromYmd: 20260901, toYmd: null }]);
  });

  it("denies direct calls before looking up rules or writing", async () => {
    await expect(prepareAdminTrial(request, null)).resolves.toMatchObject({
      status: 401,
    });
    await expect(
      createAdminTrialWithEntry(request, { ...admin, role: "USER" }),
    ).resolves.toMatchObject({ status: 403 });
    expect(windows).not.toHaveBeenCalled();
    expect(combined).not.toHaveBeenCalled();
  });

  it.each(["NORMAL", "KOKOKAUDENKOE"] as const)(
    "assigns %s and derives identity from canonical registration",
    async (type) => {
      await expect(
        createAdminTrialWithEntry({ ...request, koetyyppi: type }, admin),
      ).resolves.toEqual({
        status: 201,
        body: {
          ok: true,
          data: { trialEventId: "event", trialEntryId: "entry" },
        },
      });
      expect(combined.mock.calls[0]?.[0]).toMatchObject({
        event: {
          eventPlace: "Oulu",
          trialRuleWindowId: "current",
          sklKoeId: 123,
        },
        firstEntry: {
          canonicalRegistrationNo: "FI12345/21",
          entry: { koetyyppi: type },
        },
        seasonKey:
          type === "NORMAL" ? null : "KOKOKAUDENKOE:2026-09-01|REG:FI12345/21",
      });
    },
  );

  it("links to an existing ordinary event and permits reuse as a season grant", async () => {
    findEvent.mockResolvedValue({ id: "existing" });
    await expect(prepareAdminTrial(request, admin)).resolves.toMatchObject({
      body: { data: { existingTrialEventId: "existing" } },
    });
    await expect(
      createAdminTrialWithEntry(request, admin),
    ).resolves.toMatchObject({
      status: 409,
      body: { code: "SKL_KOE_ID_CONFLICT" },
    });
    expect(combined).not.toHaveBeenCalled();
    await expect(
      createAdminTrialWithEntry(
        { ...request, koetyyppi: "KOKOKAUDENKOE" },
        admin,
      ),
    ).resolves.toMatchObject({ status: 201 });
  });

  it("rechecks the preview window on save, including a change to null", async () => {
    await expect(prepareAdminTrial(request, admin)).resolves.toMatchObject({
      body: { data: { event: { trialRuleWindowId: "current" } } },
    });
    windows.mockResolvedValue([]);
    await expect(
      createAdminTrialWithEntry(request, admin),
    ).resolves.toMatchObject({
      status: 409,
      body: { code: "TRIAL_RULE_WINDOW_CHANGED" },
    });
    expect(combined).not.toHaveBeenCalled();
    await expect(
      createAdminTrialWithEntry(
        { ...request, expectedTrialRuleWindowId: null },
        admin,
      ),
    ).resolves.toMatchObject({ status: 201 });
  });

  it.each([
    { firstEntry: undefined },
    { expectedTrialRuleWindowId: undefined },
    { expectedTrialRuleWindowId: 123 },
    {
      firstEntry: {
        ...request.firstEntry,
        entry: { ...entry, ylituomariNumeroSnapshot: 123 },
      },
    },
    { koetyyppi: "PITKAKOE" },
    { event: { ...request.event, sklKoeId: 0 } },
    { event: { ...request.event, eventDate: "bad" } },
    {
      firstEntry: {
        ...request.firstEntry,
        entry: { ...entry, koetyyppi: "KOKOKAUDENKOE" },
      },
    },
    { firstEntry: { ...request.firstEntry, registrationNo: "" } },
    { firstEntry: { ...request.firstEntry, eras: [] } },
    { firstEntry: { ...request.firstEntry, lisatiedotRows: [null] } },
  ])("rejects invalid submission %# before persistence", async (override) => {
    await expect(
      createAdminTrialWithEntry(
        { ...request, ...override } as typeof request,
        admin,
      ),
    ).resolves.toMatchObject({ status: 400 });
    expect(combined).not.toHaveBeenCalled();
  });

  it.each([
    ["skl_conflict", "SKL_KOE_ID_CONFLICT"],
    ["season_conflict", "SEASON_TRIAL_CONFLICT"],
    ["registration_conflict", "TRIAL_ENTRY_REGISTRATION_CONFLICT"],
  ])("reports %s separately", async (status, code) => {
    combined.mockResolvedValueOnce({ status });
    await expect(
      createAdminTrialWithEntry(request, admin),
    ).resolves.toMatchObject({ status: 409, body: { code } });
  });
});

describe("createAdminTrialEntry", () => {
  it("rejects a forged result type for an additional dog", async () => {
    const forged = {
      ...input,
      entry: { ...input.entry, koetyyppi: "KOKOKAUDENKOE" },
    };
    await expect(createAdminTrialEntry(forged, admin)).resolves.toMatchObject({
      status: 400,
    });
    expect(writeMock).not.toHaveBeenCalled();
  });
  beforeEach(() => writeMock.mockReset());

  it("requires admin authorization", async () => {
    await expect(createAdminTrialEntry(input, null)).resolves.toMatchObject({
      status: 401,
      body: { ok: false, code: "UNAUTHENTICATED" },
    });
    expect(writeMock).not.toHaveBeenCalled();
  });

  it("normalizes registration before persistence", async () => {
    writeMock.mockResolvedValue({
      status: "created",
      trialEventId: "event-1",
      trialEntryId: "entry-1",
    });
    await expect(createAdminTrialEntry(input, admin)).resolves.toMatchObject({
      status: 201,
      body: { ok: true },
    });
    expect(writeMock).toHaveBeenCalledWith(
      expect.objectContaining({ canonicalRegistrationNo: "FI12345/21" }),
    );
  });

  it.each([
    ["event_not_found", 404, "TRIAL_EVENT_NOT_FOUND"],
    ["event_missing_skl_id", 409, "TRIAL_EVENT_MISSING_SKL_ID"],
    ["registration_conflict", 409, "TRIAL_ENTRY_REGISTRATION_CONFLICT"],
  ] as const)("maps %s", async (status, expectedStatus, code) => {
    writeMock.mockResolvedValue({ status });
    await expect(createAdminTrialEntry(input, admin)).resolves.toMatchObject({
      status: expectedStatus,
      body: { ok: false, code },
    });
  });

  it("uses stable validation categories", async () => {
    await expect(
      createAdminTrialEntry({ ...input, eras: [] }, admin),
    ).resolves.toMatchObject({
      status: 400,
      body: { ok: false, code: "INVALID_TRIAL_ERAS" },
    });
    await expect(
      createAdminTrialEntry({ ...input, registrationNo: "bad value" }, admin),
    ).resolves.toMatchObject({
      status: 400,
      body: { ok: false, code: "INVALID_REGISTRATION_NUMBER" },
    });
  });

  it("maps malformed runtime input to a stable validation error", async () => {
    await expect(
      createAdminTrialEntry(
        {
          ...input,
          entry: null,
        } as unknown as CreateAdminTrialEntryRequest,
        admin,
      ),
    ).resolves.toMatchObject({
      status: 400,
      body: { ok: false, code: "INVALID_TRIAL_ENTRY" },
    });
    expect(writeMock).not.toHaveBeenCalled();
  });

  it("rejects duplicate normalized lisatieto keys before persistence", async () => {
    const row = {
      koodi: "11",
      osa: "",
      nimi: null,
      jarjestys: 1,
      eraValues: [{ era: 1, arvo: "1" }],
    };

    await expect(
      createAdminTrialEntry(
        {
          ...input,
          lisatiedotRows: [row, { ...row, koodi: " 11 ", osa: " " }],
        },
        admin,
      ),
    ).resolves.toMatchObject({
      status: 400,
      body: { ok: false, code: "INVALID_TRIAL_ADDITIONAL_INFO" },
    });
    expect(writeMock).not.toHaveBeenCalled();
  });

  it("rejects duplicate lisatieto era values before persistence", async () => {
    await expect(
      createAdminTrialEntry(
        {
          ...input,
          lisatiedotRows: [
            {
              koodi: "11",
              osa: "",
              nimi: null,
              jarjestys: 1,
              eraValues: [
                { era: 1, arvo: "1" },
                { era: 1, arvo: "2" },
              ],
            },
          ],
        },
        admin,
      ),
    ).resolves.toMatchObject({
      status: 400,
      body: { ok: false, code: "INVALID_TRIAL_ADDITIONAL_INFO" },
    });
    expect(writeMock).not.toHaveBeenCalled();
  });

  it("returns safe row context for invalid lisatieto ordering", async () => {
    await expect(
      createAdminTrialEntry(
        {
          ...input,
          lisatiedotRows: [
            {
              koodi: "25",
              osa: "b",
              nimi: null,
              jarjestys: 25.1,
              eraValues: [{ era: 1, arvo: "1" }],
            },
          ],
        },
        admin,
      ),
    ).resolves.toMatchObject({
      status: 400,
      body: {
        code: "INVALID_TRIAL_ADDITIONAL_INFO",
        details: {
          area: "additional_info",
          reason: "invalid_lisatieto_order",
          koodi: "25",
          osa: "b",
        },
      },
    });
  });
});
