import { beforeEach, describe, expect, it, vi } from "vitest";
import { planSeasonTrialRepair } from "../internal/plan-season-trial-repair";
import { repairSeasonTrials } from "../repair-season-trials";

const logError = vi.hoisted(() => vi.fn());
vi.mock("@server/core/logger", () => ({
  withLogContext: () => ({ error: logError }),
}));

const db = vi.hoisted(() => ({
  rollback: vi.fn(),
  commit: vi.fn(),
  repository: {
    loadEvents: vi.fn(),
    listRuleWindows: vi.fn(),
    findUsedKeys: vi.fn(),
    readSnapshot: vi.fn(),
    write: vi.fn(),
  },
}));

vi.mock("@beagle/db", () => ({
  TrialEntryKoetyyppi: { KOKOKAUDENKOE: "KOKOKAUDENKOE", NORMAL: "NORMAL" },
  TrialEntryHuomautus: {},
  DogSex: { MALE: "MALE", FEMALE: "FEMALE", UNKNOWN: "UNKNOWN" },
  buildTrialEntryIdentity: (id: number, reg: string) => `SKL:${id}|REG:${reg}`,
  runSeasonTrialRepairDb: async (
    _range: unknown,
    run: (repository: typeof db.repository) => Promise<unknown>,
  ) => {
    try {
      const result = await run(db.repository);
      db.commit();
      return result;
    } catch (error) {
      db.rollback();
      throw error;
    }
  },
}));

const range = { from: "2026-09-01", to: "2026-12-22" };
const windows = [{ id: "rules", fromYmd: 20260901, toYmd: null }];

function entry(reg: string, day: string, place: string, skl = 123) {
  return {
    id: `entry-${skl}-${reg}`,
    lahde: "KOIRATIETOKANTA_API",
    koetyyppi: "KOKOKAUDENKOE",
    rekisterinumeroSnapshot: reg,
    yksilointiAvain: `SKL:${skl}|REG:${reg}`,
    raakadataJson: JSON.stringify({
      SKLid: String(skl),
      REKISTERINUMERO: ` ${reg.toLowerCase()} `,
      Koepvm: `${day} 00:00:00`,
      Koepvm2: "2027-02-28 00:00:00",
      koekaudenkoe: "1",
      pitkakoe: "0",
      KOEPAIKKA: place,
      YTkertomus: `Report: ${place}`,
    }),
  };
}

function event(skl = 123) {
  return {
    id: `event-${skl}`,
    sklKoeId: skl,
    legacyEventKey: null,
    koepaiva: new Date("2026-12-02"),
    koekunta: "Oulu",
    jarjestaja: null,
    kennelpiiri: null,
    kennelpiirinro: null,
    ylituomariNimi: null,
    ylituomariNumero: null,
    ytKertomus: "Report: Oulu",
    trialRuleWindowId: "rules",
    entries: [
      entry("FI1/22", "2026-10-30", "Kajaani", skl),
      entry("FI2/22", "2026-10-30", "Kajaani", skl),
      entry("FI3/22", "2026-12-02", "Oulu", skl),
    ],
  };
}

describe("season-long trial repair plan", () => {
  it("keeps the only matching event and separates two performances on the same day", () => {
    const { changes, issues } = planSeasonTrialRepair(
      [event()],
      windows,
      range,
    );
    expect(issues).toEqual([]);
    expect(changes.map((c) => c.keepEvent)).toEqual([false, false, true]);
    expect(changes.map((c) => c.data.kokoKaudenKoeAvain)).toEqual([
      "KOKOKAUDENKOE:2026-10-30|REG:FI1/22",
      "KOKOKAUDENKOE:2026-10-30|REG:FI2/22",
      "KOKOKAUDENKOE:2026-12-02|REG:FI3/22",
    ]);
    expect(changes[0]?.data).toMatchObject({
      sklKoeId: null,
      kokoKaudenKoeSklId: 123,
      koepaiva: new Date("2026-10-30"),
      koekunta: "Kajaani",
      ytKertomus: "Report: Kajaani",
      trialRuleWindowId: "rules",
    });
  });

  it("blocks duplicates across SKLids", () => {
    const result = planSeasonTrialRepair([event(), event(456)], windows, range);
    expect(result.changes).toEqual([]);
    expect(result.issues[0]?.reason).toBe("duplicate_key");
  });

  it("preserves a single existing event and resolves the rule window from Koepvm", () => {
    const source = event();
    source.entries = source.entries.slice(2);
    source.trialRuleWindowId = "outdated";
    const { changes } = planSeasonTrialRepair([source], windows, range);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      keepEvent: true,
      oldEventId: source.id,
      data: { trialRuleWindowId: "rules" },
    });
  });

  it.each([
    ["non_api_entry", { lahde: "MANUAL_ADMIN" }],
    ["mixed_trial_types", { koetyyppi: "NORMAL" }],
    ["missing_or_invalid_json", { raakadataJson: "broken" }],
    ["invalid_payload", { raakadataJson: "{}" }],
    ["registration_mismatch", { rekisterinumeroSnapshot: "OTHER" }],
    ["entry_key_mismatch", { yksilointiAvain: "OTHER" }],
    [
      "entry_key_mismatch",
      { yksilointiAvain: "KOKOKAUDENKOE:2026-10-30|REG:FI1/22" },
    ],
    ["event_identity_mismatch", entry("FI1/22", "2026-10-30", "Kajaani", 456)],
    ["event_spans_date_range", entry("FI1/22", "2026-08-31", "Kajaani")],
  ] as const)("returns no writes on %s", (reason, patch) => {
    const source = event();
    Object.assign(source.entries[0]!, patch);
    const result = planSeasonTrialRepair([source], windows, range);
    expect(result.changes).toEqual([]);
    expect(result.issues[0]?.reason).toBe(reason);
  });

  it("does not guess which result keeps an ambiguous event ID", () => {
    const source = event();
    source.entries.push(entry("FI4/22", "2026-12-02", "Oulu"));
    expect(planSeasonTrialRepair([source], windows, range).issues).toEqual([
      { eventId: source.id, reason: "no_unique_metadata_match" },
    ]);
  });
});

describe("season-long trial repair transaction", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.repository.loadEvents
      .mockResolvedValueOnce([event()])
      .mockResolvedValue([]);
    db.repository.readSnapshot.mockResolvedValue(
      event().entries.map(({ id }) => ({
        id,
        dogId: null,
        eras: [{ id: `era-${id}`, lisatiedot: [] }],
      })),
    );
    db.repository.listRuleWindows.mockResolvedValue(windows);
    db.repository.findUsedKeys.mockResolvedValue(new Set());
  });

  it("verifies the complete split before rolling back a dry run", async () => {
    const report = await repairSeasonTrials(range, "dry-run");
    expect(report.verified).toEqual({
      retainedEvents: 1,
      newEvents: 2,
      eras: 3,
      details: 0,
    });
    expect(db.repository.write).toHaveBeenCalledWith([
      expect.objectContaining({
        entryId: "entry-123-FI1/22",
        keepEvent: false,
      }),
      expect.objectContaining({
        entryId: "entry-123-FI2/22",
        keepEvent: false,
      }),
      expect.objectContaining({ entryId: "entry-123-FI3/22", keepEvent: true }),
    ]);
    expect(db.repository.readSnapshot).toHaveBeenCalledTimes(2);
    expect(db.rollback).toHaveBeenCalledOnce();
    expect(db.commit).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
  });

  it("aborts before writing if a target key is already in use", async () => {
    db.repository.findUsedKeys.mockResolvedValue(
      new Set(["KOKOKAUDENKOE:2026-10-30|REG:FI2/22"]),
    );
    const report = await repairSeasonTrials(range, "apply");
    expect(report.issues[0]?.reason).toBe("target_key_in_use");
    expect(db.repository.write).not.toHaveBeenCalled();
  });

  it("propagates constraint failures instead of reporting dry-run success", async () => {
    db.repository.write.mockRejectedValueOnce(
      Object.assign(new Error("constraint: private row"), { code: "23514" }),
    );
    await expect(repairSeasonTrials(range, "dry-run")).rejects.toThrow(
      "constraint",
    );
    expect(logError).toHaveBeenCalledOnce();
    expect(logError.mock.calls[0]?.[0]).toMatchObject({
      mode: "dry-run",
      phase: "write",
      code: "23514",
    });
    expect(JSON.stringify(logError.mock.calls)).not.toContain("private row");
    expect(db.rollback).toHaveBeenCalledOnce();
  });

  it("rolls back even in apply mode if a dog link or child row changes", async () => {
    db.repository.readSnapshot.mockResolvedValueOnce(
      event().entries.map(({ id }) => ({ id, dogId: "linked", eras: [] })),
    );
    await expect(repairSeasonTrials(range, "apply")).rejects.toThrow(
      "verification failed",
    );
    expect(logError.mock.calls[0]?.[0]).toMatchObject({
      mode: "apply",
      phase: "verification",
    });
    expect(db.rollback).toHaveBeenCalledOnce();
  });

  it("commits only in apply mode and skips converted events on a rerun", async () => {
    const result = await repairSeasonTrials(range, "apply");
    expect(result.verified?.newEvents).toBe(2);
    expect(db.commit).toHaveBeenCalledOnce();
    const rerun = await repairSeasonTrials(range, "dry-run");
    expect(rerun.results).toBe(0);
    expect(db.repository.write).toHaveBeenCalledOnce();
  });
});
