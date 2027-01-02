import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { createAdminTrialEntryWriteDb } from "../create-trial-entry";
import { createAdminTrialWithEntryDb } from "../create-trial-with-entry";

const { prismaTransaction, tx } = vi.hoisted(() => {
  const transaction = {
    trialEvent: { findUnique: vi.fn(), create: vi.fn() },
    trialEntry: { findFirst: vi.fn(), create: vi.fn() },
    dogRegistration: { findUnique: vi.fn() },
    trialEra: { create: vi.fn() },
    trialEraLisatieto: { createMany: vi.fn() },
  };
  return {
    tx: transaction,
    prismaTransaction: vi.fn((callback) => callback(transaction)),
  };
});
vi.mock("@db/core/prisma", () => ({
  prisma: { $transaction: prismaTransaction },
}));

const entry = {
  koemaasto: null,
  koemuoto: "AJOK",
  koetyyppi: "NORMAL" as const,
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
};
const input = {
  trialEventId: "event-1",
  canonicalRegistrationNo: "FI12345/21",
  entry,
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
  lisatiedotByEra: [
    {
      era: 1,
      replaceKeys: [],
      items: [
        { koodi: "11", osa: "", arvo: "1", nimi: "Paljas maa", jarjestys: 1 },
      ],
    },
  ],
};

function uniqueConstraintError(target: string | string[]) {
  return new Prisma.PrismaClientKnownRequestError("duplicate", {
    code: "P2002",
    clientVersion: "test",
    meta: { target },
  });
}

describe("createAdminTrialEntryWriteDb", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaTransaction.mockImplementation((callback) => callback(tx));
    tx.trialEvent.findUnique.mockResolvedValue({
      id: "event-1",
      sklKoeId: 123,
    });
    tx.trialEntry.findFirst.mockResolvedValue(null);
    tx.dogRegistration.findUnique.mockResolvedValue({ dogId: "dog-1" });
    tx.trialEntry.create.mockResolvedValue({ id: "entry-1" });
    tx.trialEra.create.mockResolvedValue({ id: "era-1", era: 1 });
  });

  describe("createAdminTrialWithEntryDb", () => {
    const event = {
      eventDate: new Date("2026-09-01"),
      eventPlace: "Oulu",
      sklKoeId: 123,
      jarjestaja: null,
      ylituomari: null,
      ylituomariNumero: null,
      ytKertomus: null,
      kennelpiiri: null,
      kennelpiirinro: null,
      trialRuleWindowId: "window",
    };
    const key = "KOKOKAUDENKOE:2026-09-01|REG:FI12345/21";
    function save(seasonKey: string | null) {
      return createAdminTrialWithEntryDb({
        event,
        seasonKey,
        firstEntry: {
          ...input,
          entry: {
            ...entry,
            koetyyppi: seasonKey ? "KOKOKAUDENKOE" : "NORMAL",
          },
        },
      });
    }
    beforeEach(() => {
      tx.trialEvent.create.mockResolvedValue({ id: "new" });
    });

    it.each([null, key])(
      "writes event and linked result in one transaction (%s)",
      async (seasonKey) => {
        await expect(save(seasonKey)).resolves.toEqual({
          status: "created",
          trialEventId: "new",
          trialEntryId: "entry-1",
        });
        expect(prismaTransaction).toHaveBeenCalledOnce();
        expect(tx.trialEvent.create.mock.calls[0]?.[0].data).toMatchObject({
          sklKoeId: seasonKey ? null : 123,
          kokoKaudenKoeSklId: seasonKey ? 123 : null,
          kokoKaudenKoeAvain: seasonKey,
          trialRuleWindowId: "window",
        });
        expect(tx.trialEntry.create.mock.calls[0]?.[0].data).toMatchObject({
          trialEventId: "new",
          dogId: "dog-1",
          lahde: "MANUAL_ADMIN",
          yksilointiAvain: seasonKey ?? "SKL:123|REG:FI12345/21",
          koetyyppi: seasonKey ? "KOKOKAUDENKOE" : "NORMAL",
        });
        expect(tx.trialEra.create).toHaveBeenCalledOnce();
        expect(tx.trialEraLisatieto.createMany).toHaveBeenCalledOnce();
      },
    );

    it.each([
      [null, "sklKoeId", "skl_conflict"],
      [key, "kokoKaudenKoeAvain", "season_conflict"],
    ] as const)(
      "maps event uniqueness failures (%s)",
      async (seasonKey, field, status) => {
        tx.trialEvent.create.mockRejectedValueOnce(
          uniqueConstraintError([field]),
        );
        await expect(save(seasonKey)).resolves.toEqual({ status });
        expect(tx.trialEntry.create).not.toHaveBeenCalled();
      },
    );

    it.each([
      ["sklKoeId", "skl_conflict"],
      ["kokoKaudenKoeAvain", "season_conflict"],
      ["yksilointiAvain", "season_conflict"],
    ])("recognizes adapter-pg constraint %s", async (field, status) => {
      prismaTransaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("duplicate", {
          code: "P2002",
          clientVersion: "test",
          meta: {
            driverAdapterError: { cause: { constraint: { fields: [field] } } },
          },
        }),
      );
      await expect(save(field === "sklKoeId" ? null : key)).resolves.toEqual({
        status,
      });
    });

    it("lets a child conflict reject the transaction before translating it", async () => {
      const error = uniqueConstraintError(["yksilointiAvain"]);
      tx.trialEntry.create.mockRejectedValueOnce(error);
      await expect(save(key)).resolves.toEqual({ status: "season_conflict" });
      await expect(prismaTransaction.mock.results[0]?.value).rejects.toBe(
        error,
      );
    });

    it("propagates era failures to roll back the parent", async () => {
      tx.trialEra.create.mockRejectedValueOnce(new Error("era failed"));
      await expect(save(null)).rejects.toThrow("era failed");
      expect(tx.trialEraLisatieto.createMany).not.toHaveBeenCalled();
    });
  });

  it("creates a linked manual entry with canonical identity and nested rows", async () => {
    await expect(createAdminTrialEntryWriteDb(input)).resolves.toEqual({
      status: "created",
      trialEventId: "event-1",
      trialEntryId: "entry-1",
    });
    expect(tx.dogRegistration.findUnique).toHaveBeenCalledWith({
      where: { registrationNo: "FI12345/21" },
      select: { dogId: true },
    });
    expect(tx.trialEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dogId: "dog-1",
          rekisterinumeroSnapshot: "FI12345/21",
          yksilointiAvain: "SKL:123|REG:FI12345/21",
          lahde: "MANUAL_ADMIN",
        }),
      }),
    );
    expect(tx.trialEraLisatieto.createMany).toHaveBeenCalledOnce();
  });

  it("permits an unlinked result", async () => {
    tx.dogRegistration.findUnique.mockResolvedValue(null);
    await createAdminTrialEntryWriteDb(input);
    expect(tx.trialEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ dogId: null }),
      }),
    );
  });

  it("returns typed event and duplicate outcomes before writing", async () => {
    tx.trialEvent.findUnique.mockResolvedValueOnce(null);
    await expect(createAdminTrialEntryWriteDb(input)).resolves.toEqual({
      status: "event_not_found",
    });
    tx.trialEvent.findUnique.mockResolvedValueOnce({
      id: "event-1",
      sklKoeId: null,
    });
    await expect(createAdminTrialEntryWriteDb(input)).resolves.toEqual({
      status: "event_missing_skl_id",
    });
    tx.trialEntry.findFirst.mockResolvedValueOnce({ id: "existing" });
    await expect(createAdminTrialEntryWriteDb(input)).resolves.toEqual({
      status: "registration_conflict",
    });
  });

  it.each([
    [["yksilointiAvain"]],
    [["trialEventId", "rekisterinumeroSnapshot"]],
    ["TrialEntry_yksilointiAvain_key"],
    ["TrialEntry_trialEventId_rekisterinumeroSnapshot_key"],
  ])(
    "maps identity constraint target %j to registration conflict",
    async (target) => {
      prismaTransaction.mockRejectedValueOnce(uniqueConstraintError(target));
      await expect(createAdminTrialEntryWriteDb(input)).resolves.toEqual({
        status: "registration_conflict",
      });
    },
  );

  it.each([
    [["trialEntryId", "era"]],
    [["trialEraId", "koodi", "osa"]],
    [["trialEventId", "futureIdentityField"]],
    [["futureIdentityField", "rekisterinumeroSnapshot"]],
    ["TrialEntry_trialEventId_futureIdentityField_key"],
  ])(
    "does not map unrelated constraint target %j to registration conflict",
    async (target) => {
      const error = uniqueConstraintError(target);
      prismaTransaction.mockRejectedValueOnce(error);
      await expect(createAdminTrialEntryWriteDb(input)).rejects.toBe(error);
    },
  );
});
