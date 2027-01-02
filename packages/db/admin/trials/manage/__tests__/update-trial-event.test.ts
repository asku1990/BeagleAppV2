import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";
import { updateAdminTrialEventWriteDb } from "../update-trial-event";

const {
  prismaTransactionMock,
  trialEventUpdateManyMock,
  trialEntryUpdateManyMock,
  findEvent,
} = vi.hoisted(() => {
  const updateMany = vi.fn();
  const trialEntryUpdateMany = vi.fn();
  const tx = {
    trialEvent: {
      findUnique: vi.fn(),
      updateMany,
    },
    trialEntry: {
      updateMany: trialEntryUpdateMany,
    },
  };

  return {
    prismaTransactionMock: vi.fn(async (callback) => callback(tx)),
    trialEventUpdateManyMock: updateMany,
    trialEntryUpdateManyMock: trialEntryUpdateMany,
    findEvent: tx.trialEvent.findUnique,
  };
});

vi.mock("@db/core/prisma", () => ({
  prisma: {
    $transaction: prismaTransactionMock,
  },
}));

describe("updateAdminTrialEventWriteDb", () => {
  beforeEach(() => {
    prismaTransactionMock.mockClear();
    trialEventUpdateManyMock.mockReset();
    trialEntryUpdateManyMock.mockReset();
    findEvent
      .mockReset()
      .mockResolvedValue({ ylituomariNimi: "Judge", ylituomariNumero: "100" });
  });

  it("returns not_found when event row does not exist", async () => {
    findEvent.mockResolvedValueOnce(null);
    trialEventUpdateManyMock.mockResolvedValue({ count: 0 });

    await expect(
      updateAdminTrialEventWriteDb({
        trialEventId: "event-1",
        eventDate: new Date("2026-04-14T00:00:00.000Z"),
        eventPlace: "Helsinki",
        jarjestaja: "Kerho",
        ylituomari: "Judge",
        ylituomariNumero: "100",
        ytKertomus: "Kertomus",
        kennelpiiri: "Etela",
        kennelpiirinro: "01",
        sklKoeId: 123,
      }),
    ).resolves.toEqual({ status: "not_found" });
  });

  it("updates trial event metadata and returns updated id", async () => {
    trialEventUpdateManyMock.mockResolvedValue({ count: 1 });
    trialEntryUpdateManyMock.mockResolvedValue({ count: 3 });

    await expect(
      updateAdminTrialEventWriteDb({
        trialEventId: "event-1",
        eventDate: new Date("2026-04-14T00:00:00.000Z"),
        eventPlace: "Helsinki",
        jarjestaja: "Kerho",
        ylituomari: "Judge",
        ylituomariNumero: "123",
        ytKertomus: null,
        kennelpiiri: null,
        kennelpiirinro: null,
        sklKoeId: null,
      }),
    ).resolves.toEqual({
      status: "updated",
      trialEventId: "event-1",
    });

    expect(trialEventUpdateManyMock).toHaveBeenCalledWith({
      where: {
        id: "event-1",
        koepaiva: new Date("2026-04-14T00:00:00.000Z"),
        sklKoeId: null,
      },
      data: {
        koekunta: "Helsinki",
        jarjestaja: "Kerho",
        ylituomariNimi: "Judge",
        ylituomariNumero: "123",
        ytKertomus: null,
        kennelpiiri: null,
        kennelpiirinro: null,
      },
    });
    expect(trialEntryUpdateManyMock).toHaveBeenCalledWith({
      where: { trialEventId: "event-1" },
      data: {
        tuom1: "Judge",
        ylituomariNumeroSnapshot: "123",
      },
    });
  });

  it("rejects a stale date or SKL ID even on an empty event", async () => {
    trialEventUpdateManyMock.mockResolvedValue({ count: 0 });
    const eventDate = new Date("2026-04-14");
    const result = await updateAdminTrialEventWriteDb({
      trialEventId: "event-1",
      eventDate,
      sklKoeId: 321,
      eventPlace: "Oulu",
      jarjestaja: null,
      ylituomari: null,
      ylituomariNumero: null,
      ytKertomus: null,
      kennelpiiri: null,
      kennelpiirinro: null,
    });
    expect(result.status).toBe("identity_changed");
    expect(trialEventUpdateManyMock.mock.calls[0][0].where).toEqual({
      id: "event-1",
      koepaiva: eventDate,
      sklKoeId: 321,
    });
    expect(trialEntryUpdateManyMock).not.toHaveBeenCalled();
  });

  it("preserves individual judges when editing other metadata", async () => {
    trialEventUpdateManyMock.mockResolvedValue({ count: 1 });

    await updateAdminTrialEventWriteDb({
      trialEventId: "event-1",
      eventDate: new Date("2026-04-14T00:00:00.000Z"),
      eventPlace: "Helsinki",
      jarjestaja: "Kerho",
      ytKertomus: "Kertomus",
      kennelpiiri: "Etela",
      kennelpiirinro: "01",
      sklKoeId: 123,
    });

    expect(trialEventUpdateManyMock.mock.calls[0][0].data).not.toHaveProperty(
      "ylituomariNimi",
    );
    expect(trialEventUpdateManyMock.mock.calls[0][0].data).not.toHaveProperty(
      "ylituomariNumero",
    );
    expect(trialEntryUpdateManyMock).not.toHaveBeenCalled();
    expect(prismaTransactionMock).toHaveBeenCalledWith(
      expect.any(Function),
      ADMIN_WRITE_TX_CONFIG,
    );
  });
});
