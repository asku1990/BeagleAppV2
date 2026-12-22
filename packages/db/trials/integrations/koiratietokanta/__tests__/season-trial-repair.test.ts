import { beforeEach, describe, expect, it, vi } from "vitest";
import { runSeasonTrialRepairDb } from "../season-trial-repair";

const tx = vi.hoisted(() => ({
  $executeRaw: vi.fn(),
  trialRuleWindow: { findMany: vi.fn() },
  trialEvent: { create: vi.fn(), update: vi.fn() },
  trialEntry: { findMany: vi.fn(), update: vi.fn() },
}));

vi.mock("@db/core/prisma", () => ({
  prisma: { $transaction: (run: (client: typeof tx) => unknown) => run(tx) },
}));

const range = { from: "2026-09-01", to: "2026-12-22" };

function change(entryId: string, keepEvent: boolean) {
  return {
    oldEventId: "original",
    entryId,
    keepEvent,
    data: {
      sklKoeId: null,
      kokoKaudenKoeSklId: 123,
      kokoKaudenKoeAvain: `KOKOKAUDENKOE:2026-10-30|REG:${entryId}`,
      koepaiva: new Date("2026-10-30"),
      koekunta: "Oulu",
      jarjestaja: null,
      kennelpiiri: null,
      kennelpiirinro: null,
      trialRuleWindowId: "rules",
      ylituomariNimi: null,
      ylituomariNumero: null,
      ytKertomus: null,
    },
  };
}

describe("runSeasonTrialRepairDb", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.trialEvent.create.mockResolvedValue({ id: "new" });
    tx.trialEvent.update.mockResolvedValue({ id: "original" });
  });

  it("locks before reading and checks constraints after the entire split", async () => {
    const retained = change("FI1/22", true);
    const moved = change("FI2/22", false);
    await runSeasonTrialRepairDb(range, async (repository) => {
      expect(tx.$executeRaw.mock.lastCall?.[0][0]).toContain(
        'LOCK TABLE "TrialEvent", "TrialEntry" IN SHARE ROW EXCLUSIVE MODE NOWAIT',
      );
      await repository.listRuleWindows();
      await repository.write([retained, moved]);
      expect(tx.$executeRaw.mock.lastCall?.[0][0]).toBe(
        "SET CONSTRAINTS ALL IMMEDIATE",
      );
    });

    expect(tx.trialRuleWindow.findMany).toHaveBeenCalledOnce();
    expect(tx.trialEvent.update).toHaveBeenCalledWith({
      where: { id: "original" },
      data: retained.data,
    });
    expect(tx.trialEvent.create).toHaveBeenCalledWith({ data: moved.data });
    expect(tx.trialEntry.update).toHaveBeenCalledTimes(2);
    for (const row of [retained, moved]) {
      expect(tx.trialEntry.update).toHaveBeenCalledWith({
        where: { id: row.entryId, trialEventId: "original" },
        data: {
          trialEventId: row.keepEvent ? "original" : "new",
          yksilointiAvain: row.data.kokoKaudenKoeAvain,
        },
      });
    }
    expect(tx.trialEntry.update.mock.invocationCallOrder.at(-1)).toBeLessThan(
      tx.$executeRaw.mock.invocationCallOrder.at(-1)!,
    );
  });

  it("checks keys across all events, including those outside the date range", async () => {
    const key = change("FI1/22", true).data.kokoKaudenKoeAvain;
    tx.trialEntry.findMany.mockResolvedValue([{ yksilointiAvain: key }]);
    const used = await runSeasonTrialRepairDb(range, (repository) =>
      repository.findUsedKeys([key]),
    );
    expect(used).toEqual(new Set([key]));
    expect(tx.trialEntry.findMany).toHaveBeenCalledWith({
      where: { yksilointiAvain: { in: [key] } },
      select: { yksilointiAvain: true },
    });
  });

  it("propagates deferred constraint failures to the transaction", async () => {
    await expect(
      runSeasonTrialRepairDb(range, async (repository) => {
        tx.$executeRaw.mockRejectedValueOnce(new Error("constraint"));
        await repository.write([change("FI1/22", true)]);
      }),
    ).rejects.toThrow("constraint");
  });
});
