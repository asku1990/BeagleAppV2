import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";
import { updateAdminTrialEntryWriteDb } from "../update-trial-entry";

const {
  prismaTransactionMock,
  findEntryMock,
  trialEntryUpdateManyMock,
  trialEraDeleteManyMock,
  trialEraUpsertMock,
  trialEraLisatietoDeleteManyMock,
  trialEraLisatietoCreateManyMock,
} = vi.hoisted(() => {
  const trialEntryUpdateMany = vi.fn();
  const trialEraDeleteMany = vi.fn();
  const trialEraUpsert = vi.fn();
  const trialEraLisatietoDeleteMany = vi.fn();
  const trialEraLisatietoCreateMany = vi.fn();
  const tx = {
    trialEntry: { updateMany: trialEntryUpdateMany, findFirst: vi.fn() },
    trialEra: {
      deleteMany: trialEraDeleteMany,
      upsert: trialEraUpsert,
    },
    trialEraLisatieto: {
      deleteMany: trialEraLisatietoDeleteMany,
      createMany: trialEraLisatietoCreateMany,
    },
  };

  return {
    prismaTransactionMock: vi.fn(async (callback) => callback(tx)),
    findEntryMock: tx.trialEntry.findFirst,
    trialEntryUpdateManyMock: trialEntryUpdateMany,
    trialEraDeleteManyMock: trialEraDeleteMany,
    trialEraUpsertMock: trialEraUpsert,
    trialEraLisatietoDeleteManyMock: trialEraLisatietoDeleteMany,
    trialEraLisatietoCreateManyMock: trialEraLisatietoCreateMany,
  };
});

vi.mock("@db/core/prisma", () => ({
  prisma: { $transaction: prismaTransactionMock },
}));

describe("updateAdminTrialEntryWriteDb", () => {
  beforeEach(() => {
    prismaTransactionMock.mockReset();
    findEntryMock.mockReset().mockResolvedValue({ eras: [{ era: 1 }] });
    trialEntryUpdateManyMock.mockReset();
    trialEraDeleteManyMock.mockReset();
    trialEraUpsertMock.mockReset();
    trialEraLisatietoDeleteManyMock.mockReset();
    trialEraLisatietoCreateManyMock.mockReset();
  });

  function emptyInput(): Parameters<typeof updateAdminTrialEntryWriteDb>[0] {
    return {
      trialEventId: "event-1",
      trialEntryId: "entry-1",
      entry: {
        koemaasto: null,
        koemuoto: null,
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
      eras: [],
      lisatiedotByEra: [],
    };
  }

  it("returns not_found when target entry is missing", async () => {
    findEntryMock.mockResolvedValueOnce(null);
    await expect(updateAdminTrialEntryWriteDb(emptyInput())).resolves.toEqual({
      status: "not_found",
    });
    expect(trialEntryUpdateManyMock).not.toHaveBeenCalled();
  });

  function emptyEra(era: number) {
    return {
      era,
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
    };
  }

  it.each([
    { numbers: [], flag: undefined },
    { numbers: [2], flag: undefined },
    { numbers: [1, 3], flag: false },
    { numbers: [1, 2], flag: true },
  ])(
    "rejects replacing $numbers with era 1 (flag: $flag)",
    async ({ numbers, flag }) => {
      findEntryMock.mockResolvedValueOnce({ eras: numbers.map(emptyEra) });
      await expect(
        updateAdminTrialEntryWriteDb({
          ...emptyInput(),
          preserveEraNumbers: flag,
          eras: [emptyEra(1)],
        }),
      ).resolves.toEqual({ status: "changed" });
      expect(trialEntryUpdateManyMock).not.toHaveBeenCalled();
      expect(trialEraDeleteManyMock).not.toHaveBeenCalled();
      expect(trialEraUpsertMock).not.toHaveBeenCalled();
    },
  );

  it.each([{ numbers: [] }, { numbers: [0] }, { numbers: [2] }])(
    "retains historical eras $numbers on a score correction",
    async ({ numbers }) => {
      const input = emptyInput();
      input.entry.points = 72;
      input.eras = numbers.map(emptyEra);
      findEntryMock.mockResolvedValueOnce({ eras: input.eras });
      trialEntryUpdateManyMock.mockResolvedValueOnce({ count: 1 });
      trialEraUpsertMock.mockResolvedValue({
        id: "stored-era",
        era: numbers[0],
      });
      await expect(updateAdminTrialEntryWriteDb(input)).resolves.toMatchObject({
        status: "updated",
      });
      expect(trialEntryUpdateManyMock.mock.calls[0][0].data).not.toHaveProperty(
        "koetyyppi",
      );
      expect(trialEraDeleteManyMock).not.toHaveBeenCalled();
      expect(trialEraUpsertMock).toHaveBeenCalledTimes(numbers.length);
    },
  );

  it("updates a historical entry without changing its type and syncs eras and lisatiedot", async () => {
    findEntryMock.mockResolvedValueOnce({
      koetyyppi: "PITKAKOE",
      eras: [{ era: 1 }],
    });
    trialEntryUpdateManyMock.mockResolvedValue({ count: 1 });
    trialEraUpsertMock
      .mockResolvedValueOnce({ id: "era-1", era: 1 })
      .mockResolvedValueOnce({ id: "era-2", era: 2 });

    await expect(
      updateAdminTrialEntryWriteDb({
        trialEventId: "event-1",
        trialEntryId: "entry-1",
        entry: {
          koemaasto: "Metsa",
          koemuoto: "AJOK",
          ke: null,
          lk: null,
          award: null,
          rank: null,
          points: 98.5,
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
          judge: "Judge",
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
          {
            era: 2,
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
            replaceKeys: [{ koodi: "11", osa: "" }],
            items: [
              { koodi: "11", osa: "", arvo: "1", nimi: null, jarjestys: null },
            ],
          },
          { era: 2, replaceKeys: [], items: [] },
        ],
      }),
    ).resolves.toEqual({
      status: "updated",
      trialEventId: "event-1",
      trialEntryId: "entry-1",
    });

    expect(trialEntryUpdateManyMock.mock.calls[0]?.[0]).toMatchObject({
      where: { koetyyppi: "PITKAKOE" },
    });
    expect(trialEntryUpdateManyMock.mock.calls[0][0].data).not.toHaveProperty(
      "koetyyppi",
    );
    expect(prismaTransactionMock).toHaveBeenCalledWith(
      expect.any(Function),
      ADMIN_WRITE_TX_CONFIG,
    );
    expect(trialEraLisatietoCreateManyMock).toHaveBeenCalledTimes(1);
    expect(trialEraLisatietoDeleteManyMock).toHaveBeenCalledWith({
      where: {
        trialEraId: "era-1",
        OR: [{ koodi: "11", osa: "" }],
      },
    });
    expect(trialEraLisatietoDeleteManyMock).not.toHaveBeenCalledWith({
      where: { trialEraId: "era-2" },
    });
  });

  it("preserves existing lisatiedot that were not submitted for replacement", async () => {
    trialEntryUpdateManyMock.mockResolvedValue({ count: 1 });
    trialEraUpsertMock.mockResolvedValue({ id: "era-1", era: 1 });

    await updateAdminTrialEntryWriteDb({
      trialEventId: "event-1",
      trialEntryId: "entry-1",
      entry: {
        koemaasto: "Metsa",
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
      lisatiedotByEra: [
        {
          era: 1,
          replaceKeys: [{ koodi: "11", osa: "" }],
          items: [],
        },
      ],
    });

    expect(trialEraLisatietoDeleteManyMock).toHaveBeenCalledWith({
      where: {
        trialEraId: "era-1",
        OR: [{ koodi: "11", osa: "" }],
      },
    });
  });
});
