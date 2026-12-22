import { beforeEach, describe, expect, it, vi } from "vitest";
import { DogSex, DogStatus } from "@prisma/client";

const {
  trialEventFindManyMock,
  trialEventFindUniqueMock,
  trialEntryFindManyMock,
  queryRawMock,
  prismaMock,
} = vi.hoisted(() => {
  const trialEventFindMany = vi.fn();
  const trialEventFindUnique = vi.fn();
  const trialEntryFindMany = vi.fn();
  const queryRaw = vi.fn();

  return {
    trialEventFindManyMock: trialEventFindMany,
    trialEventFindUniqueMock: trialEventFindUnique,
    trialEntryFindManyMock: trialEntryFindMany,
    queryRawMock: queryRaw,
    prismaMock: {
      $queryRaw: queryRaw,
      trialEvent: {
        findMany: trialEventFindMany,
        findUnique: trialEventFindUnique,
      },
      trialEntry: {
        findMany: trialEntryFindMany,
      },
    },
  };
});

vi.mock("../../core/prisma", () => ({
  prisma: prismaMock,
}));

import {
  getBeagleTrialDetailsDb,
  getBeagleTrialAwardSummaryDb,
  getBeagleTrialSearchSummaryDb,
  getBeagleTrialSummarySourceForDogDb,
  getBeagleTrialsForDogDb,
  searchBeagleTrialsDb,
} from "../index";

describe("getBeagleTrialSearchSummaryDb", () => {
  beforeEach(() => {
    queryRawMock.mockReset();
  });

  it("aggregates all entries in the requested date range", async () => {
    queryRawMock.mockResolvedValue([
      {
        trialCount: 4,
        entryCount: 10,
        awarded: 6,
        first: 2,
        second: 1,
        third: 3,
        noPrize: 2,
        withdrew: 1,
        excluded: 1,
      },
    ]);

    await expect(
      getBeagleTrialSearchSummaryDb({
        dateFrom: new Date("2026-01-01T00:00:00.000Z"),
        dateTo: new Date("2027-01-01T00:00:00.000Z"),
      }),
    ).resolves.toEqual({
      trialCount: 4,
      entryCount: 10,
      awarded: 6,
      first: 2,
      second: 1,
      third: 3,
      noPrize: 2,
      withdrew: 1,
      excluded: 1,
    });

    const query = queryRawMock.mock.calls[0]?.[0] as {
      strings: string[];
      values: unknown[];
    };
    expect(query.strings.join("?")).toContain('COUNT(DISTINCT event."id")');
    expect(query.strings.join("?")).toContain("entry.\"huomautus\" = 'LUOPUI'");
    expect(query.values).toEqual([
      new Date("2026-01-01T00:00:00.000Z"),
      new Date("2027-01-01T00:00:00.000Z"),
    ]);
  });
});

describe("getBeagleTrialAwardSummaryDb", () => {
  beforeEach(() => {
    queryRawMock.mockReset();
  });

  it("returns award counts grouped by canonical trial type", async () => {
    queryRawMock.mockResolvedValue([
      {
        trialType: "normal",
        first: 3,
        second: 2,
        third: 1,
        noPrize: 4,
        withdrew: 1,
        excluded: 1,
        total: 13,
        firstDate: new Date("2005-08-20T00:00:00.000Z"),
        lastDate: new Date("2026-02-28T00:00:00.000Z"),
      },
      {
        trialType: "long",
        first: 2,
        second: 1,
        third: 0,
        noPrize: 1,
        withdrew: 0,
        excluded: 0,
        total: 4,
        firstDate: new Date("2006-01-01T00:00:00.000Z"),
        lastDate: new Date("2025-12-01T00:00:00.000Z"),
      },
    ]);

    await expect(getBeagleTrialAwardSummaryDb()).resolves.toEqual([
      {
        trialType: "normal",
        first: 3,
        second: 2,
        third: 1,
        noPrize: 4,
        withdrew: 1,
        excluded: 1,
        total: 13,
        firstDate: new Date("2005-08-20T00:00:00.000Z"),
        lastDate: new Date("2026-02-28T00:00:00.000Z"),
      },
      {
        trialType: "long",
        first: 2,
        second: 1,
        third: 0,
        noPrize: 1,
        withdrew: 0,
        excluded: 0,
        total: 4,
        firstDate: new Date("2006-01-01T00:00:00.000Z"),
        lastDate: new Date("2025-12-01T00:00:00.000Z"),
      },
    ]);

    const query = queryRawMock.mock.calls[0]?.[0] as {
      strings: string[];
      values: unknown[];
    };
    const sql = query.strings.join("?");
    expect(sql).toContain(`entry."lahde" = 'LEGACY_AKOEALL'`);
    expect(sql).toContain(
      `UPPER(LEFT(entry."raakadataJson"::jsonb ->> 'SIJA', 2)) = 'PK'`,
    );
    expect(sql).toContain(`entry."koetyyppi" = 'PITKAKOE'`);
    expect(sql).toContain(`entries."pa" = '1'`);
    expect(sql).toContain(`entries."huomautus" = 'SULJETTU'`);
    expect(sql).toContain(`event."koepaiva" >= DATE '2005-08-20'`);
    expect(query.values).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// searchBeagleTrialsDb
// ---------------------------------------------------------------------------

describe("searchBeagleTrialsDb", () => {
  beforeEach(() => {
    trialEventFindManyMock.mockReset();
    trialEntryFindManyMock.mockReset();
    trialEntryFindManyMock.mockResolvedValue([]);
  });

  it("returns one row per TrialEvent and available dates", async () => {
    trialEventFindManyMock
      .mockResolvedValueOnce([
        { koepaiva: new Date("2025-08-01T00:00:00.000Z") },
        { koepaiva: new Date("2024-07-01T00:00:00.000Z") },
      ])
      .mockResolvedValueOnce([
        {
          id: "event-2",
          trialRuleWindowId: "trw_post_20230801",
          koepaiva: new Date("2025-06-01T00:00:00.000Z"),
          koekunta: "Helsinki",
          ylituomariNimi: "Judge A",
          _count: { entries: 7 },
          entries: [
            { ke: "L", piste: 80 },
            { ke: "L", piste: null },
            { ke: "L", piste: 82 },
          ],
        },
        {
          id: "event-1",
          trialRuleWindowId: "trw_post_20230801",
          koepaiva: new Date("2025-09-01T00:00:00.000Z"),
          koekunta: "Turku",
          ylituomariNimi: "Judge B",
          _count: { entries: 4 },
          entries: [{ ke: "P", piste: 75 }],
        },
      ]);
    trialEntryFindManyMock.mockResolvedValueOnce([
      { id: "entry-1", trialEventId: "event-1", ke: "P", piste: 75 },
      { id: "entry-2", trialEventId: "event-2", ke: "L", piste: 80 },
      { id: "entry-3", trialEventId: "event-2", ke: "L", piste: null },
      { id: "entry-4", trialEventId: "event-2", ke: "L", piste: 82 },
      { id: "entry-5", trialEventId: "event-2", ke: " ", piste: null },
    ]);

    const result = await searchBeagleTrialsDb({
      dateFrom: new Date("2024-12-31T22:00:00.000Z"),
      dateTo: new Date("2025-12-31T22:00:00.000Z"),
      sort: "date-desc",
      page: 1,
      pageSize: 10,
    });

    expect(result.availableEventDates.map((d) => d.toISOString())).toEqual([
      "2025-08-01T00:00:00.000Z",
      "2024-07-01T00:00:00.000Z",
    ]);
    expect(result.items.map((r) => r.trialEventId)).toEqual([
      "event-1",
      "event-2",
    ]);
    expect(result.items.map((r) => r.eventPlace)).toEqual([
      "Turku",
      "Helsinki",
    ]);
    expect(result.items[0]?.dogCount).toBe(4);
    expect(result.items[0]?.judge).toBe("Judge B");
    expect(result.items[0]?.weather).toEqual({ kind: "single", value: "P" });
    expect(result.items[0]?.average).toBe(75);
    expect(result.items[0]?.trialEntryIds).toEqual(["entry-1"]);
    expect(result.items[1]?.trialEntryIds).toEqual([
      "entry-2",
      "entry-3",
      "entry-4",
      "entry-5",
    ]);
    expect(result.items[1]?.weather).toEqual({ kind: "single", value: "L" });
    expect(result.items[1]?.average).toBe(81);
    expect(result.total).toBe(2);
    expect(result.totalPages).toBe(1);

    const eventRowsCall = trialEventFindManyMock.mock.calls[1]?.[0] as {
      where: { koepaiva: { gte: Date; lt: Date } };
    };
    expect(eventRowsCall.where.koepaiva.gte.toISOString()).toBe(
      "2024-12-31T22:00:00.000Z",
    );
    expect(eventRowsCall.where.koepaiva.lt.toISOString()).toBe(
      "2025-12-31T22:00:00.000Z",
    );
  });

  it("keeps same-date same-place TrialEvent rows separate", async () => {
    trialEventFindManyMock
      .mockResolvedValueOnce([
        { koepaiva: new Date("2025-06-01T00:00:00.000Z") },
      ])
      .mockResolvedValueOnce([
        {
          id: "event-a",
          koepaiva: new Date("2025-06-01T00:00:00.000Z"),
          koekunta: "Helsinki",
          ylituomariNimi: "Judge A",
          _count: { entries: 5 },
          entries: [{ ke: "L", piste: 80 }],
        },
        {
          id: "event-b",
          koepaiva: new Date("2025-06-01T00:00:00.000Z"),
          koekunta: "Helsinki",
          ylituomariNimi: "Judge A",
          _count: { entries: 3 },
          entries: [{ ke: "L", piste: null }],
        },
      ]);
    trialEntryFindManyMock.mockResolvedValueOnce([
      { trialEventId: "event-a", ke: "L", piste: 80 },
      { trialEventId: "event-b", ke: "L", piste: null },
    ]);

    const result = await searchBeagleTrialsDb({
      dateFrom: new Date("2024-12-31T22:00:00.000Z"),
      dateTo: new Date("2025-12-31T22:00:00.000Z"),
      sort: "date-desc",
      page: 1,
      pageSize: 10,
    });

    expect(result.total).toBe(2);
    expect(result.items.map((row) => row.trialEventId)).toEqual([
      "event-a",
      "event-b",
    ]);
    expect(result.items.map((row) => row.dogCount)).toEqual([5, 3]);
    expect(result.items[0]?.average).toBe(80);
    expect(result.items[1]?.average).toBeNull();
    expect(trialEntryFindManyMock).toHaveBeenCalledWith({
      where: { trialEventId: { in: ["event-a", "event-b"] } },
      select: { id: true, trialEventId: true, ke: true, piste: true },
      orderBy: { id: "asc" },
    });
  });

  it("summarizes distinct non-null event weather values", async () => {
    trialEventFindManyMock.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: "event-varied",
        koepaiva: new Date("2025-06-01T00:00:00.000Z"),
        koekunta: "Helsinki",
        ylituomariNimi: null,
        _count: { entries: 3 },
      },
    ]);
    trialEntryFindManyMock.mockResolvedValueOnce([
      { trialEventId: "event-varied", ke: "L", piste: 80 },
      { trialEventId: "event-varied", ke: "P", piste: 82 },
      { trialEventId: "event-varied", ke: null, piste: null },
    ]);

    const result = await searchBeagleTrialsDb({ page: 1, pageSize: 10 });

    expect(result.items[0]?.weather).toEqual({ kind: "varied" });
    expect(result.items[0]?.average).toBe(81);
  });

  it("applies entries:{ some:{} } filter to both available-dates and event-rows queries", async () => {
    trialEventFindManyMock
      .mockResolvedValueOnce([
        { koepaiva: new Date("2025-06-01T00:00:00.000Z") },
      ])
      .mockResolvedValueOnce([]);

    await searchBeagleTrialsDb({
      dateFrom: new Date("2024-12-31T22:00:00.000Z"),
      dateTo: new Date("2025-12-31T22:00:00.000Z"),
      sort: "date-desc",
      page: 1,
      pageSize: 10,
    });

    const availableDatesArgs = trialEventFindManyMock.mock.calls[0]?.[0] as {
      where?: { entries?: unknown };
    };
    expect(availableDatesArgs.where).toMatchObject({ entries: { some: {} } });

    const eventRowsArgs = trialEventFindManyMock.mock.calls[1]?.[0] as {
      where: { entries?: unknown };
    };
    expect(eventRowsArgs.where).toMatchObject({ entries: { some: {} } });
  });

  it("applies range filter and clamps out-of-range pagination page", async () => {
    trialEventFindManyMock
      .mockResolvedValueOnce([{ koepaiva: new Date("2025-02-01T00:00:00Z") }])
      .mockResolvedValueOnce([
        {
          id: "event-b",
          koepaiva: new Date("2025-03-01T00:00:00.000Z"),
          koekunta: "Akaa",
          ylituomariNimi: "Judge A",
          _count: { entries: 1 },
          entries: [{ ke: "P", piste: 70 }],
        },
        {
          id: "event-a",
          koepaiva: new Date("2025-04-01T00:00:00.000Z"),
          koekunta: "Borga",
          ylituomariNimi: "Judge B",
          _count: { entries: 1 },
          entries: [{ ke: "P", piste: 75 }],
        },
      ]);

    const result = await searchBeagleTrialsDb({
      dateFrom: new Date("2025-01-01T00:00:00.000Z"),
      dateTo: new Date("2026-01-01T00:00:00.000Z"),
      sort: "date-asc",
      page: 9,
      pageSize: 1,
    });

    expect(result.page).toBe(2);
    expect(result.totalPages).toBe(2);
    expect(result.items[0]?.eventPlace).toBe("Borga");
    expect(result.items[0]?.trialEventId).toBe("event-a");
  });
});

// ---------------------------------------------------------------------------
// getBeagleTrialDetailsDb
// ---------------------------------------------------------------------------

describe("getBeagleTrialDetailsDb", () => {
  beforeEach(() => {
    trialEventFindUniqueMock.mockReset();
  });

  it("returns null when no TrialEvent is found", async () => {
    trialEventFindUniqueMock.mockResolvedValue(null);

    const result = await getBeagleTrialDetailsDb({
      trialEventId: "event-missing",
    });

    expect(result).toBeNull();
  });

  it("returns null when TrialEvent exists but has no entries", async () => {
    trialEventFindUniqueMock.mockResolvedValue({
      id: "event-1",
      koepaiva: new Date("2025-06-01T00:00:00.000Z"),
      koekunta: "Helsinki",
      ylituomariNimi: "Judge Main",
      trialRuleWindowId: "trw1",
      entries: [],
    });

    const result = await getBeagleTrialDetailsDb({
      trialEventId: "event-1",
    });

    expect(result).toBeNull();
  });

  it("maps TrialEntry fields, resolves judges, and sorts by points desc", async () => {
    trialEventFindUniqueMock.mockResolvedValue({
      id: "event-1",
      koepaiva: new Date("2025-06-01T12:34:00.000Z"),
      koekunta: "Helsinki",
      ylituomariNimi: "Judge Main",
      trialRuleWindowId: "trw1",
      entries: [
        {
          id: "r3",
          dogId: null,
          rekisterinumeroSnapshot: "FI-300/25",
          ke: null,
          pa: null,
          huomautus: null,
          lk: null,
          sija: null,
          piste: null,
          tuom1: null,
          haku: null,
          hauk: null,
          yva: null,
          hlo: null,
          alo: null,
          tja: null,
          pin: null,
          dog: null,
        },
        {
          id: "r2",
          dogId: "d2",
          rekisterinumeroSnapshot: "FI-200/25",
          ke: "P",
          pa: "2",
          huomautus: "KESKEYTETTY",
          lk: "A",
          sija: "2",
          piste: { toNumber: () => 72.5 },
          tuom1: null,
          haku: { toNumber: () => 4.1 },
          hauk: { toNumber: () => 4.2 },
          yva: { toNumber: () => 4.3 },
          hlo: { toNumber: () => 4.4 },
          alo: { toNumber: () => 4.5 },
          tja: { toNumber: () => 4.6 },
          pin: { toNumber: () => 4.7 },
          dog: {
            name: "Bella",
            sex: DogSex.FEMALE,
            status: DogStatus.NORMAL,
          },
        },
        {
          id: "r1",
          dogId: "d1",
          rekisterinumeroSnapshot: "FI-100/25",
          ke: "L",
          pa: "1",
          huomautus: null,
          lk: "V",
          sija: "1",
          piste: { toNumber: () => 88.25 },
          tuom1: "Judge Group",
          haku: { toNumber: () => 5.1 },
          hauk: { toNumber: () => 5.2 },
          yva: { toNumber: () => 5.3 },
          hlo: { toNumber: () => 5.4 },
          alo: { toNumber: () => 5.5 },
          tja: { toNumber: () => 5.6 },
          pin: { toNumber: () => 5.7 },
          dog: {
            name: "Aatu",
            sex: DogSex.MALE,
            status: DogStatus.NORMAL,
          },
        },
      ],
    });

    const result = await getBeagleTrialDetailsDb({
      trialEventId: "event-1",
    });

    expect(result).not.toBeNull();
    expect(result?.trialEventId).toBe("event-1");
    expect(result?.dogCount).toBe(3);
    expect(result?.judge).toBe("Judge Main");
    expect(result?.items.map((item) => item.id)).toEqual(["r1", "r2", "r3"]);

    expect(result?.items[0]).toMatchObject({
      dogId: "d1",
      sex: "U",
      registrationNo: "FI-100/25",
      name: "Aatu",
      weather: "L",
      award: "1",
      huomautus: null,
      classCode: "V",
      rank: "1",
      points: 88.25,
      judge: "Judge Group",
    });

    expect(result?.items[1]).toMatchObject({
      dogId: "d2",
      sex: "N",
      weather: "P",
      award: "2",
      huomautus: "KESKEYTETTY",
      points: 72.5,
      judge: "Judge Main",
    });

    expect(result?.items[2]).toMatchObject({
      dogId: null,
      sex: "-",
      registrationNo: "FI-300/25",
      name: "FI-300/25",
      weather: null,
      points: null,
      judge: "Judge Main",
    });
  });

  it("keeps reference-only entries visible without a profile link id", async () => {
    trialEventFindUniqueMock.mockResolvedValue({
      id: "event-reference",
      koepaiva: new Date("2025-06-01T12:34:00.000Z"),
      koekunta: "Helsinki",
      ylituomariNimi: "Judge Main",
      trialRuleWindowId: "trw1",
      entries: [
        {
          id: "reference-entry",
          dogId: "reference-dog",
          rekisterinumeroSnapshot: "FI-400/25",
          ke: null,
          pa: null,
          lk: null,
          sija: null,
          piste: null,
          tuom1: null,
          haku: null,
          hauk: null,
          yva: null,
          hlo: null,
          alo: null,
          tja: null,
          pin: null,
          dog: {
            name: "FI-400/25",
            sex: DogSex.MALE,
            status: DogStatus.REFERENCE_ONLY,
          },
        },
      ],
    });

    const result = await getBeagleTrialDetailsDb({
      trialEventId: "event-reference",
    });

    expect(result?.dogCount).toBe(1);
    expect(result?.items[0]).toMatchObject({
      id: "reference-entry",
      dogId: null,
      registrationNo: "FI-400/25",
      name: "FI-400/25",
    });
  });

  it("keeps separate TrialEvent ids isolated", async () => {
    trialEventFindUniqueMock.mockResolvedValue({
      id: "event-1",
      koepaiva: new Date("2025-06-01T00:00:00.000Z"),
      koekunta: "Helsinki",
      ylituomariNimi: "Judge A",
      trialRuleWindowId: "trw1",
      entries: [
        {
          id: "r1",
          dogId: "d1",
          rekisterinumeroSnapshot: "FI-100/25",
          ke: null,
          pa: null,
          lk: null,
          koetyyppi: "KOKOKAUDENKOE",
          sija: "0",
          piste: { toNumber: () => 80 },
          tuom1: null,
          haku: null,
          hauk: null,
          yva: null,
          hlo: null,
          alo: null,
          tja: null,
          pin: null,
          dog: { name: "Aatu", sex: DogSex.MALE },
        },
      ],
    });

    const result = await getBeagleTrialDetailsDb({
      trialEventId: "event-1",
    });

    expect(result?.trialEventId).toBe("event-1");
    expect(result?.dogCount).toBe(1);
    expect(result?.items.map((item) => item.id)).toEqual(["r1"]);
    expect(result?.items[0]).toMatchObject({
      koetyyppi: "KOKOKAUDENKOE",
      rank: "0",
    });
  });
});

// ---------------------------------------------------------------------------
// getBeagleTrialsForDogDb
// ---------------------------------------------------------------------------

describe("getBeagleTrialsForDogDb", () => {
  beforeEach(() => {
    trialEntryFindManyMock.mockReset();
  });

  it("maps dog trial rows from TrialEntry+TrialEvent in date-desc order", async () => {
    trialEntryFindManyMock.mockResolvedValue([
      {
        id: "t2",
        ke: "L",
        koetyyppi: "NORMAL",
        lk: "V",
        sija: "1",
        koiriaLuokassa: 12,
        piste: { toNumber: () => 88.25 },
        pa: "1",
        huomautus: "KESKEYTETTY",
        tuom1: "Judge A",
        haku: { toNumber: () => 4.1 },
        hauk: { toNumber: () => 4.2 },
        yva: { toNumber: () => 4.3 },
        hlo: { toNumber: () => 0.1 },
        alo: { toNumber: () => 0.2 },
        tja: { toNumber: () => 0.3 },
        pin: { toNumber: () => 5.6 },
        trialEvent: {
          id: "event-2",
          trialRuleWindowId: "trw_post_20230801",
          koekunta: "Lahti",
          koepaiva: new Date("2025-06-02T00:00:00.000Z"),
          ylituomariNimi: "Chief Judge",
        },
      },
      {
        id: "t1",
        ke: null,
        koetyyppi: "NORMAL",
        lk: null,
        sija: null,
        koiriaLuokassa: null,
        piste: null,
        pa: null,
        huomautus: null,
        tuom1: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        tja: null,
        pin: null,
        trialEvent: {
          id: "event-1",
          trialRuleWindowId: "trw_pre_20020801",
          koekunta: "Helsinki",
          koepaiva: new Date("2025-06-01T00:00:00.000Z"),
          ylituomariNimi: null,
        },
      },
    ]);

    const result = await getBeagleTrialsForDogDb("dog-1");

    expect(trialEntryFindManyMock).toHaveBeenCalledWith({
      where: { dogId: "dog-1" },
      select: {
        id: true,
        ke: true,
        koetyyppi: true,
        lk: true,
        sija: true,
        koiriaLuokassa: true,
        piste: true,
        pa: true,
        huomautus: true,
        tuom1: true,
        haku: true,
        hauk: true,
        yva: true,
        hlo: true,
        alo: true,
        tja: true,
        pin: true,
        trialEvent: {
          select: {
            id: true,
            koekunta: true,
            koepaiva: true,
            trialRuleWindowId: true,
            ylituomariNimi: true,
          },
        },
      },
      orderBy: [
        { trialEvent: { koepaiva: "desc" } },
        { trialEvent: { koekunta: "asc" } },
        { id: "asc" },
      ],
    });

    expect(result).toEqual([
      {
        id: "t2",
        trialEventId: "event-2",
        trialRuleWindowId: "trw_post_20230801",
        place: "Lahti",
        date: new Date("2025-06-02T00:00:00.000Z"),
        weather: "L",
        koetyyppi: "NORMAL",
        classCode: "V",
        rank: "1",
        koiriaLuokassa: 12,
        points: 88.25,
        award: "1",
        huomautus: "KESKEYTETTY",
        judge: "Judge A",
        haku: 4.1,
        hauk: 4.2,
        yva: 4.3,
        hlo: 0.1,
        alo: 0.2,
        tja: 0.3,
        pin: 5.6,
      },
      {
        id: "t1",
        trialEventId: "event-1",
        trialRuleWindowId: "trw_pre_20020801",
        place: "Helsinki",
        date: new Date("2025-06-01T00:00:00.000Z"),
        weather: null,
        koetyyppi: "NORMAL",
        classCode: null,
        rank: null,
        koiriaLuokassa: null,
        points: null,
        award: null,
        huomautus: null,
        judge: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        tja: null,
        pin: null,
      },
    ]);
  });

  it("prefers entry-level judge, then event judge", async () => {
    trialEntryFindManyMock.mockResolvedValue([
      {
        id: "t1",
        ke: null,
        lk: null,
        sija: null,
        piste: null,
        pa: null,
        tuom1: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        tja: null,
        pin: null,
        trialEvent: {
          id: "event-1",
          koekunta: "Helsinki",
          koepaiva: new Date("2025-06-01T00:00:00.000Z"),
          ylituomariNimi: "Chief",
        },
      },
      {
        id: "t2",
        ke: null,
        lk: null,
        sija: null,
        piste: null,
        pa: null,
        tuom1: "Entry Chief",
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        tja: null,
        pin: null,
        trialEvent: {
          id: "event-2",
          koekunta: "Turku",
          koepaiva: new Date("2025-06-02T00:00:00.000Z"),
          ylituomariNimi: "Chief",
        },
      },
    ]);

    const result = await getBeagleTrialsForDogDb("dog-1");

    expect(result[0]?.judge).toBe("Chief");
    expect(result[1]?.judge).toBe("Entry Chief");
  });

  it("loads compact era recap rows only when requested", async () => {
    trialEntryFindManyMock.mockResolvedValue([
      {
        id: "t1",
        ke: null,
        koetyyppi: "NORMAL",
        lk: null,
        sija: null,
        koiriaLuokassa: null,
        piste: null,
        pa: null,
        tuom1: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        tja: null,
        pin: null,
        eras: [
          {
            era: 1,
            alkoi: "08:15",
            hakumin: 35,
            ajomin: 120,
            haku: { toNumber: () => 4.1 },
            hauk: { toNumber: () => 4.2 },
            yva: { toNumber: () => 4.3 },
            hlo: { toNumber: () => 0.1 },
            alo: { toNumber: () => 0.2 },
            tja: { toNumber: () => 0.3 },
            pin: { toNumber: () => 5.6 },
            huomautusTeksti: "Ensimmäisen erän huomautus",
          },
        ],
        trialEvent: {
          id: "event-1",
          trialRuleWindowId: "trw_post_20230801",
          koekunta: "Helsinki",
          koepaiva: new Date("2025-06-01T00:00:00.000Z"),
          ylituomariNimi: "Chief",
        },
      },
    ]);

    const result = await getBeagleTrialsForDogDb("dog-1", {
      includeEras: true,
    });

    const select = trialEntryFindManyMock.mock.calls[0]?.[0].select;
    expect(select.eras).toEqual({
      orderBy: { era: "asc" },
      select: {
        era: true,
        alkoi: true,
        hakumin: true,
        ajomin: true,
        haku: true,
        hauk: true,
        yva: true,
        hlo: true,
        alo: true,
        tja: true,
        pin: true,
        huomautusTeksti: true,
      },
    });
    expect(select.eras.select.lisatiedot).toBeUndefined();
    expect(result[0]?.eras).toEqual([
      {
        era: 1,
        alkoi: "08:15",
        hakumin: 35,
        ajomin: 120,
        haku: 4.1,
        hauk: 4.2,
        yva: 4.3,
        hlo: 0.1,
        alo: 0.2,
        tja: 0.3,
        pin: 5.6,
        huomautusTeksti: "Ensimmäisen erän huomautus",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// getBeagleTrialSummarySourceForDogDb
// ---------------------------------------------------------------------------

describe("getBeagleTrialSummarySourceForDogDb", () => {
  beforeEach(() => {
    trialEntryFindManyMock.mockReset();
    queryRawMock.mockReset();
  });

  it("loads dog source rows and aggregates grouped whole-breed summaries in the database", async () => {
    const decimal = (value: number) => ({ toNumber: () => value });

    trialEntryFindManyMock.mockResolvedValueOnce([
      {
        pa: "1",
        huomautus: null,
        piste: decimal(80),
        haku: decimal(8),
        hauk: decimal(6),
        yva: decimal(5),
        hlo: decimal(0),
        alo: decimal(0),
        pin: decimal(4),
        trialEvent: {
          trialRuleWindowId: "trw_range_2005_2011",
        },
      },
    ]);
    queryRawMock.mockResolvedValueOnce([
      {
        groupKey: "allTrials",
        count: 2,
        points: decimal(35),
        haku: decimal(5),
        hauk: decimal(6),
        yva: decimal(4),
        hlo: decimal(2),
        alo: decimal(1),
        mi: decimal(5),
        pmi: decimal(3),
      },
      {
        groupKey: "drivenTrials",
        count: 1,
        points: decimal(80),
        haku: decimal(8),
        hauk: decimal(6),
        yva: decimal(5),
        hlo: decimal(0),
        alo: decimal(0),
        mi: decimal(5),
        pmi: null,
      },
      {
        groupKey: "noPrize",
        count: 0,
        points: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        mi: null,
        pmi: null,
      },
      {
        groupKey: "prizePlacements",
        count: 1,
        points: decimal(80),
        haku: decimal(8),
        hauk: decimal(6),
        yva: decimal(5),
        hlo: decimal(0),
        alo: decimal(0),
        mi: decimal(5),
        pmi: null,
      },
      {
        groupKey: "interrupted",
        count: 0,
        points: null,
        haku: null,
        hauk: null,
        yva: null,
        hlo: null,
        alo: null,
        mi: null,
        pmi: null,
      },
    ]);

    const result = await getBeagleTrialSummarySourceForDogDb("dog-1", {
      withdrawalOrExclusionPrizeCodes: ["L", "S"],
      withdrawalOrExclusionNotes: ["LUOPUI", "SULJETTU"],
      interruptedNote: "KESKEYTETTY",
    });

    expect(trialEntryFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { dogId: "dog-1" },
        select: expect.objectContaining({ pa: true, huomautus: true }),
      }),
    );
    expect(trialEntryFindManyMock).toHaveBeenCalledTimes(1);
    expect(queryRawMock).toHaveBeenCalledTimes(1);
    const query = queryRawMock.mock.calls[0]?.[0] as {
      strings: string[];
      values: unknown[];
    };
    const summaryGroups = query.strings
      .join("?")
      .replace(/\s+/g, " ")
      .split(" UNION ALL ");
    const prizeEligibility =
      `AND (entry."huomautus" IS NULL OR entry."huomautus" NOT IN ` +
      `(?::"TrialEntryHuomautus",?::"TrialEntryHuomautus"))`;
    expect(
      summaryGroups.find((sql) => sql.includes("SELECT 'noPrize'")),
    ).toContain(prizeEligibility);
    expect(
      summaryGroups.find((sql) => sql.includes("SELECT 'prizePlacements'")),
    ).toContain(prizeEligibility);
    expect(
      summaryGroups.find((sql) => sql.includes("SELECT 'interrupted'")),
    ).toContain(
      `WHERE entry."pa" IN (?,?) OR entry."huomautus" IN ` +
        `( ?::"TrialEntryHuomautus",?::"TrialEntryHuomautus", ?::"TrialEntryHuomautus" )`,
    );
    expect(query.values).toEqual([
      // No prize
      "LUOPUI",
      "SULJETTU",
      // Prize placements
      "LUOPUI",
      "SULJETTU",
      // Interrupted
      "L",
      "S",
      "LUOPUI",
      "SULJETTU",
      "KESKEYTETTY",
    ]);
    expect(result).toEqual({
      dogRows: [
        {
          pa: "1",
          huomautus: null,
          piste: 80,
          haku: 8,
          hauk: 6,
          yva: 5,
          hlo: 0,
          alo: 0,
          pin: 4,
          trialRuleWindowId: "trw_range_2005_2011",
        },
      ],
      breedSummaries: [
        {
          groupKey: "allTrials",
          count: 2,
          points: 35,
          haku: 5,
          hauk: 6,
          yva: 4,
          hlo: 2,
          alo: 1,
          mi: 5,
          pmi: 3,
        },
        {
          groupKey: "drivenTrials",
          count: 1,
          points: 80,
          haku: 8,
          hauk: 6,
          yva: 5,
          hlo: 0,
          alo: 0,
          mi: 5,
          pmi: null,
        },
        {
          groupKey: "noPrize",
          count: 0,
          points: null,
          haku: null,
          hauk: null,
          yva: null,
          hlo: null,
          alo: null,
          mi: null,
          pmi: null,
        },
        {
          groupKey: "prizePlacements",
          count: 1,
          points: 80,
          haku: 8,
          hauk: 6,
          yva: 5,
          hlo: 0,
          alo: 0,
          mi: 5,
          pmi: null,
        },
        {
          groupKey: "interrupted",
          count: 0,
          points: null,
          haku: null,
          hauk: null,
          yva: null,
          hlo: null,
          alo: null,
          mi: null,
          pmi: null,
        },
      ],
    });
  });
});
