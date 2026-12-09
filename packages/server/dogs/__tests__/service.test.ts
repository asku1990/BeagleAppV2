import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDogsService } from "@server/dogs";
import { getInbreedingAncestryLoadDepth } from "@server/dogs/core";
import { encodeShowId } from "@server/shows/internal/show-id";

const {
  searchBeagleDogsDbMock,
  getNewestBeagleDogsDbMock,
  getBeagleDogProfileDbMock,
  getBeagleShowsForDogDbMock,
  getBeagleTrialsForDogDbMock,
  loadDogPedigreeAncestryDbMock,
  calculateInbreedingCoefficientPctMock,
} = vi.hoisted(() => ({
  searchBeagleDogsDbMock: vi.fn(),
  getNewestBeagleDogsDbMock: vi.fn(),
  getBeagleDogProfileDbMock: vi.fn(),
  getBeagleShowsForDogDbMock: vi.fn(),
  getBeagleTrialsForDogDbMock: vi.fn(),
  loadDogPedigreeAncestryDbMock: vi.fn(),
  calculateInbreedingCoefficientPctMock: vi.fn(),
}));

vi.mock("@beagle/db", async () => {
  const actual = await vi.importActual<object>("@beagle/db");
  return {
    ...actual,
    searchBeagleDogsDb: searchBeagleDogsDbMock,
    getNewestBeagleDogsDb: getNewestBeagleDogsDbMock,
    getBeagleDogProfileDb: getBeagleDogProfileDbMock,
    getBeagleShowsForDogDb: getBeagleShowsForDogDbMock,
    getBeagleTrialsForDogDb: getBeagleTrialsForDogDbMock,
    loadDogPedigreeAncestryDb: loadDogPedigreeAncestryDbMock,
  };
});

vi.mock("@server/dogs/core/inbreeding-coefficient", () => ({
  calculateInbreedingCoefficientPct: calculateInbreedingCoefficientPctMock,
}));

vi.mock("@server/dogs/core", async () => {
  const actual =
    await vi.importActual<typeof import("@server/dogs/core")>(
      "@server/dogs/core",
    );
  return {
    ...actual,
    calculateInbreedingCoefficientPct: calculateInbreedingCoefficientPctMock,
  };
});

function withoutEventKey<T extends { eventKey: unknown }>(
  row: T,
): Omit<T, "eventKey"> {
  const { eventKey, ...rest } = row;
  void eventKey;
  return rest;
}

describe("dogs service", () => {
  beforeEach(() => {
    searchBeagleDogsDbMock.mockReset();
    getNewestBeagleDogsDbMock.mockReset();
    getBeagleDogProfileDbMock.mockReset();
    getBeagleShowsForDogDbMock.mockReset();
    getBeagleTrialsForDogDbMock.mockReset();
    loadDogPedigreeAncestryDbMock.mockReset();
    calculateInbreedingCoefficientPctMock.mockReset();
    loadDogPedigreeAncestryDbMock.mockResolvedValue({
      rootId: "default",
      nodes: {},
    });
    calculateInbreedingCoefficientPctMock.mockReturnValue(null);
  });

  it("returns 400 for invalid sort and does not call DB", async () => {
    const service = createDogsService();
    const result = await service.searchBeagleDogs({ sort: "nope" as never });

    expect(result).toEqual({
      status: 400,
      body: {
        ok: false,
        error: "Invalid sort value.",
      },
    });
    expect(searchBeagleDogsDbMock).not.toHaveBeenCalled();
  });

  it("normalizes page/pageSize and passes through core+advanced fields", async () => {
    const createdAt = new Date("2026-02-01T10:00:00.000Z");
    const birthDate = new Date("2020-05-01T00:00:00.000Z");
    searchBeagleDogsDbMock.mockResolvedValue({
      mode: "combined",
      total: 25,
      totalPages: 3,
      page: 3,
      items: [
        {
          id: "d1",
          ekNo: 42,
          registrationNo: "FI-1/20",
          registrationNos: ["FI-1/20"],
          createdAt,
          sex: "U",
          name: "Alpha",
          birthDate,
          sire: "SIRE",
          dam: "DAM",
          trialCount: 2,
          showCount: 1,
        },
      ],
    });

    const service = createDogsService();
    const result = await service.searchBeagleDogs({
      ek: " 42 ",
      reg: "FI-",
      name: "Al",
      sex: "male",
      birthYearFrom: 2019.7,
      birthYearTo: 2021.9,
      ekOnly: true,
      multipleRegsOnly: true,
      page: -9,
      pageSize: 999,
      sort: "ek-asc",
    });

    expect(searchBeagleDogsDbMock).toHaveBeenCalledWith({
      ek: " 42 ",
      reg: "FI-",
      name: "Al",
      sex: "male",
      birthYearFrom: 2019.7,
      birthYearTo: 2021.9,
      ekOnly: true,
      multipleRegsOnly: true,
      page: 1,
      pageSize: 100,
      sort: "ek-asc",
    });

    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          mode: "combined",
          total: 25,
          totalPages: 3,
          page: 3,
          items: [
            {
              id: "d1",
              ekNo: 42,
              registrationNo: "FI-1/20",
              registrationNos: ["FI-1/20"],
              createdAt: "2026-02-01T10:00:00.000Z",
              sex: "U",
              name: "Alpha",
              birthDate: "2020-05-01",
              sire: "SIRE",
              dam: "DAM",
              trialCount: 2,
              showCount: 1,
            },
          ],
        },
      },
    });
  });

  it("returns 500 when search DB call throws", async () => {
    searchBeagleDogsDbMock.mockRejectedValue(new Error("db fail"));
    const service = createDogsService();
    const result = await service.searchBeagleDogs({ name: "x" });

    expect(result).toEqual({
      status: 500,
      body: {
        ok: false,
        error: "Failed to load beagle search results.",
      },
    });
  });

  it("maps newest dogs result and clamps limit", async () => {
    getNewestBeagleDogsDbMock.mockResolvedValue([
      {
        id: "d2",
        ekNo: null,
        registrationNo: "FI-2/20",
        registrationNos: ["FI-2/20"],
        createdAt: new Date("2026-02-02T10:00:00.000Z"),
        sex: "N",
        name: "Beta",
        birthDate: new Date("2020-01-01T00:00:00+02:00"),
        sire: "SIRE2",
        dam: "DAM2",
        trialCount: 0,
        showCount: 0,
      },
    ]);
    const service = createDogsService();
    const result = await service.getNewestBeagleDogs({ limit: 999 });

    expect(getNewestBeagleDogsDbMock).toHaveBeenCalledWith(20);
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          items: [
            {
              id: "d2",
              ekNo: null,
              registrationNo: "FI-2/20",
              registrationNos: ["FI-2/20"],
              createdAt: "2026-02-02T10:00:00.000Z",
              sex: "N",
              name: "Beta",
              birthDate: "2020-01-01",
              sire: "SIRE2",
              dam: "DAM2",
              trialCount: 0,
              showCount: 0,
            },
          ],
        },
      },
    });
  });

  it("uses default/min newest limits and maps null birthDate", async () => {
    getNewestBeagleDogsDbMock.mockResolvedValue([
      {
        id: "d3",
        ekNo: 7,
        registrationNo: "FI-3/20",
        registrationNos: ["FI-3/20"],
        createdAt: new Date("2026-02-03T10:00:00.000Z"),
        sex: "U",
        name: "Gamma",
        birthDate: null,
        sire: null,
        dam: null,
        trialCount: 1,
        showCount: 2,
      },
    ]);
    const service = createDogsService();

    await service.getNewestBeagleDogs();
    const clamped = await service.getNewestBeagleDogs({ limit: 0 });

    expect(getNewestBeagleDogsDbMock).toHaveBeenNthCalledWith(1, 5);
    expect(getNewestBeagleDogsDbMock).toHaveBeenNthCalledWith(2, 1);
    expect(clamped).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          items: [
            {
              id: "d3",
              ekNo: 7,
              registrationNo: "FI-3/20",
              registrationNos: ["FI-3/20"],
              createdAt: "2026-02-03T10:00:00.000Z",
              sex: "U",
              name: "Gamma",
              birthDate: null,
              sire: null,
              dam: null,
              trialCount: 1,
              showCount: 2,
            },
          ],
        },
      },
    });
  });

  it("returns 500 when newest dogs DB call throws", async () => {
    getNewestBeagleDogsDbMock.mockRejectedValue(new Error("db fail"));

    const service = createDogsService();
    const result = await service.getNewestBeagleDogs({ limit: 5 });

    expect(result).toEqual({
      status: 500,
      body: {
        ok: false,
        error: "Failed to load newest beagles.",
      },
    });
  });

  it("returns 200 and data when dog profile is found", async () => {
    const mockProfile = {
      id: "dog1",
      name: "Alpha",
      title: null,
      registrationNo: "FI-1/20",
      registrationNos: ["FI-1/20"],
      birthDate: new Date("2020-01-01T00:00:00.000Z"),
      sex: "U",
      color: null,
      ekNo: 42,
      sire: {
        id: "sire-1",
        name: "FI-2/18",
        registrationNo: "FI-2/18",
        status: "REFERENCE_ONLY",
      },
      dam: {
        id: "dam-1",
        name: "Dam",
        registrationNo: "FI-3/18",
        status: "NORMAL",
      },
      pedigree: [],
      offspringSummary: { litterCount: 1, puppyCount: 2 },
      litters: [
        {
          id: "litter-1",
          birthDate: new Date("2024-05-01T00:00:00.000Z"),
          otherParent: {
            id: "dam-1",
            name: "Dam",
            registrationNo: "FI-3/18",
            status: "NORMAL",
          },
          puppyCount: 2,
          puppies: [
            {
              id: "p1",
              dogId: "p1",
              name: "Puppy 1",
              registrationNo: "FI-10/24",
              sex: "U",
              ekNo: 11,
              trialCount: 4,
              showCount: 2,
              litterCount: 1,
            },
          ],
        },
      ],
      siblingsSummary: { siblingCount: 1 },
      siblings: [
        {
          id: "s1",
          dogId: "s1",
          name: "Sibling 1",
          registrationNo: "FI-11/20",
          sex: "N",
          ekNo: 12,
          trialCount: 1,
          showCount: 2,
          litterCount: 0,
        },
      ],
      titles: [
        {
          awardedOn: new Date("2019-07-22T00:00:00.000Z"),
          titleCode: "FI MVA",
          titleName: "Suomen Muotovalio",
        },
        {
          awardedOn: null,
          titleCode: "EE MVA",
          titleName: null,
        },
      ],
    };
    const mockAncestry = {
      rootId: "dog1",
      nodes: {
        dog1: {
          id: "dog1",
          sireId: "sire-1",
          damId: "dam-1",
        },
      },
    };
    const mockShows = [
      {
        id: "show1",
        eventKey: "show-event-1",
        eventCity: "Espoo",
        place: "City",
        date: new Date("2024-01-01T00:00:00.000Z"),
        showType: "Ryhmänäyttely",
        classCode: "JUN",
        qualityGrade: "ERI",
        classPlacement: 1,
        pupn: "PU1",
        awards: ["SA"],
        critiqueText: "Arvostelu",
        judge: "Judge",
        heightCm: 39,
      },
    ];
    const mockTrials = [
      {
        id: "trial1",
        trialEventId: "trial-1",
        trialRuleWindowId: "trw_post_20110801",
        place: "Town",
        date: new Date("2022-02-02T00:00:00.000Z"),
        weather: "P",
        koetyyppi: "NORMAL",
        koiriaLuokassa: 12,
        classCode: "A",
        rank: "1",
        points: 85.5,
        award: "1",
        huomautus: null,
        judge: "Judge Main",
        haku: 4.1,
        hauk: 4.2,
        yva: 4.3,
        hlo: 0.1,
        alo: 0.2,
        tja: 0.3,
        pin: 6,
      },
    ];
    getBeagleDogProfileDbMock.mockResolvedValue(mockProfile);
    loadDogPedigreeAncestryDbMock.mockResolvedValue(mockAncestry);
    calculateInbreedingCoefficientPctMock.mockReturnValue(12.5);
    getBeagleShowsForDogDbMock.mockResolvedValue(mockShows);
    getBeagleTrialsForDogDbMock.mockResolvedValue(mockTrials);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog1");

    expect(getBeagleDogProfileDbMock).toHaveBeenCalledWith(
      "dog1",
      expect.any(Object),
    );
    expect(loadDogPedigreeAncestryDbMock).toHaveBeenCalledWith(
      "dog1",
      getInbreedingAncestryLoadDepth(9),
      expect.any(Object),
    );
    expect(calculateInbreedingCoefficientPctMock).toHaveBeenCalledWith(
      "dog1",
      mockAncestry,
      9,
    );
    expect(getBeagleShowsForDogDbMock).toHaveBeenCalledWith("dog1");
    expect(getBeagleTrialsForDogDbMock).toHaveBeenCalledWith("dog1");
    const show1 = withoutEventKey(mockShows[0]);
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          ...mockProfile,
          inbreedingCoefficientPct: 12.5,
          birthDate: "2020-01-01",
          litters: [
            {
              ...mockProfile.litters[0],
              birthDate: "2024-05-01",
            },
          ],
          titles: [
            {
              awardedOn: "2019-07-22",
              titleCode: "FI MVA",
              titleName: "Suomen Muotovalio",
            },
            {
              awardedOn: null,
              titleCode: "EE MVA",
              titleName: null,
            },
          ],
          shows: [
            {
              ...show1,
              showId: encodeShowId("2024-01-01", "City", "show-event-1"),
              date: "2024-01-01",
            },
          ],
          trials: [
            {
              id: "trial1",
              trialEntryId: "trial1",
              trialId: "trial-1",
              trialRuleWindowId: "trw_post_20110801",
              hasDogTrialPdf: true,
              place: "Town",
              date: "2022-02-02",
              weather: "P",
              koetyyppi: "NORMAL",
              koiriaLuokassa: 12,
              rank: "1",
              points: 85.5,
              award: "Avo 1",
              judge: "Judge Main",
              haku: 4.1,
              hauk: 4.2,
              yva: 4.3,
              hlo: 0.1,
              alo: 0.2,
              tja: 0.3,
              pin: 6,
            },
          ],
        },
      },
    });
  });

  it("returns null inbreeding when the calculator returns null", async () => {
    const mockProfile = {
      id: "dog-null",
      name: "Null Dog",
      title: null,
      registrationNo: "FI-9/20",
      registrationNos: ["FI-9/20"],
      birthDate: null,
      sex: "N",
      color: null,
      ekNo: null,
      sire: {
        name: "Sire",
        registrationNo: "FI-2/18",
        status: "NORMAL",
      },
      dam: {
        name: "Dam",
        registrationNo: "FI-3/18",
        status: "NORMAL",
      },
      pedigree: [],
      offspringSummary: { litterCount: 0, puppyCount: 0 },
      litters: [],
      siblingsSummary: { siblingCount: 0 },
      siblings: [],
      titles: [],
    };
    const mockAncestry = {
      rootId: "dog-null",
      nodes: {
        "dog-null": {
          id: "dog-null",
          sireId: "sire-1",
          damId: "dam-1",
        },
      },
    };

    getBeagleDogProfileDbMock.mockResolvedValue(mockProfile);
    loadDogPedigreeAncestryDbMock.mockResolvedValue(mockAncestry);
    calculateInbreedingCoefficientPctMock.mockReturnValue(null);
    getBeagleShowsForDogDbMock.mockResolvedValue([]);
    getBeagleTrialsForDogDbMock.mockResolvedValue([]);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog-null");

    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          ...mockProfile,
          inbreedingCoefficientPct: null,
          shows: [],
          trials: [],
        },
      },
    });
  });

  it("skips deep ancestry loading for parentless public profiles", async () => {
    const mockProfile = {
      id: "dog-parentless",
      name: "Parentless Dog",
      title: null,
      registrationNo: "FI-99/20",
      registrationNos: ["FI-99/20"],
      birthDate: null,
      sex: "U",
      color: null,
      ekNo: null,
      sire: null,
      dam: null,
      pedigree: [],
      offspringSummary: { litterCount: 0, puppyCount: 0 },
      litters: [],
      siblingsSummary: { siblingCount: 0 },
      siblings: [],
      titles: [],
    };

    getBeagleDogProfileDbMock.mockResolvedValue(mockProfile);
    getBeagleShowsForDogDbMock.mockResolvedValue([]);
    getBeagleTrialsForDogDbMock.mockResolvedValue([]);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog-parentless");

    expect(loadDogPedigreeAncestryDbMock).not.toHaveBeenCalled();
    expect(calculateInbreedingCoefficientPctMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          ...mockProfile,
          inbreedingCoefficientPct: null,
          shows: [],
          trials: [],
        },
      },
    });
  });

  it("maps date-only profile fields in Helsinki timezone", async () => {
    const mockProfile = {
      id: "dog2",
      name: "Beta",
      title: null,
      registrationNo: "FI-2/20",
      registrationNos: ["FI-2/20"],
      birthDate: new Date("2020-01-01T00:00:00+02:00"),
      sex: "N",
      color: null,
      ekNo: null,
      sire: null,
      dam: null,
      pedigree: [],
      offspringSummary: { litterCount: 0, puppyCount: 0 },
      litters: [],
      siblingsSummary: { siblingCount: 0 },
      siblings: [],
      titles: [],
    };
    const mockShows = [
      {
        id: "show2",
        eventKey: "show-event-2",
        eventCity: null,
        place: "Helsinki",
        date: new Date("2022-03-15T00:00:00+02:00"),
        showType: null,
        classCode: null,
        qualityGrade: null,
        classPlacement: null,
        pupn: null,
        awards: [],
        critiqueText: null,
        judge: null,
        heightCm: null,
      },
    ];
    const mockTrials = [
      {
        id: "trial2",
        trialEventId: "trial-2",
        trialRuleWindowId: null,
        place: "Lahti",
        date: new Date("2022-04-16T00:00:00+03:00"),
        weather: null,
        koetyyppi: null,
        koiriaLuokassa: null,
        classCode: null,
        rank: null,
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
    ];
    getBeagleDogProfileDbMock.mockResolvedValue(mockProfile);
    getBeagleShowsForDogDbMock.mockResolvedValue(mockShows);
    getBeagleTrialsForDogDbMock.mockResolvedValue(mockTrials);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog2");

    const show2 = withoutEventKey(mockShows[0]);
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          ...mockProfile,
          inbreedingCoefficientPct: null,
          birthDate: "2020-01-01",
          shows: [
            {
              ...show2,
              showId: encodeShowId("2022-03-15", "Helsinki", "show-event-2"),
              date: "2022-03-15",
            },
          ],
          trials: [
            {
              id: "trial2",
              trialEntryId: "trial2",
              trialId: "trial-2",
              trialRuleWindowId: null,
              hasDogTrialPdf: false,
              place: "Lahti",
              date: "2022-04-16",
              weather: null,
              koetyyppi: null,
              koiriaLuokassa: null,
              rank: null,
              points: null,
              award: null,
              judge: null,
              haku: null,
              hauk: null,
              yva: null,
              hlo: null,
              alo: null,
              tja: null,
              pin: null,
            },
          ],
        },
      },
    });
  });

  it("passes structured show fields through dog profile mapping", async () => {
    const mockProfile = {
      id: "dog-casing",
      name: "Case Dog",
      title: null,
      registrationNo: "FI-7/21",
      registrationNos: ["FI-7/21"],
      birthDate: null,
      sex: "N",
      color: null,
      ekNo: null,
      sire: null,
      dam: null,
      pedigree: [],
      offspringSummary: { litterCount: 0, puppyCount: 0 },
      litters: [],
      siblingsSummary: { siblingCount: 0 },
      siblings: [],
      titles: [],
    };
    const mockShows = [
      {
        id: "show-case",
        eventKey: "show-event-case",
        eventCity: null,
        place: "City",
        date: new Date("2024-02-01T00:00:00.000Z"),
        showType: "Ryhmänäyttely",
        classCode: "JUN",
        qualityGrade: "ERI",
        classPlacement: 1,
        pupn: null,
        awards: ["specialNote"],
        critiqueText: "Special note",
        judge: null,
        heightCm: null,
      },
    ];
    getBeagleDogProfileDbMock.mockResolvedValue(mockProfile);
    getBeagleShowsForDogDbMock.mockResolvedValue(mockShows);
    getBeagleTrialsForDogDbMock.mockResolvedValue([]);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog-casing");

    const showCase = withoutEventKey(mockShows[0]);
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          ...mockProfile,
          inbreedingCoefficientPct: null,
          shows: [
            {
              ...showCase,
              showId: encodeShowId("2024-02-01", "City", "show-event-case"),
              date: "2024-02-01",
            },
          ],
          trials: [],
        },
      },
    });
  });

  it("keeps null structured show fields when no canonical result items exist", async () => {
    const mockProfile = {
      id: "dog-legacy",
      name: "Legacy Dog",
      title: null,
      registrationNo: "FI-8/90",
      registrationNos: ["FI-8/90"],
      birthDate: null,
      sex: "U",
      color: null,
      ekNo: null,
      sire: null,
      dam: null,
      pedigree: [],
      offspringSummary: { litterCount: 0, puppyCount: 0 },
      litters: [],
      siblingsSummary: { siblingCount: 0 },
      siblings: [],
      titles: [],
    };
    const mockShows = [
      {
        id: "show-legacy",
        eventKey: "show-event-legacy",
        eventCity: null,
        place: "Kajaani",
        date: new Date("1996-01-06T00:00:00.000Z"),
        showType: null,
        classCode: null,
        qualityGrade: null,
        classPlacement: null,
        pupn: null,
        awards: [],
        critiqueText: null,
        judge: null,
        heightCm: null,
      },
    ];
    getBeagleDogProfileDbMock.mockResolvedValue(mockProfile);
    getBeagleShowsForDogDbMock.mockResolvedValue(mockShows);
    getBeagleTrialsForDogDbMock.mockResolvedValue([]);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog-legacy");

    const showLegacy = withoutEventKey(mockShows[0]);
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        data: {
          ...mockProfile,
          inbreedingCoefficientPct: null,
          shows: [
            {
              ...showLegacy,
              showId: encodeShowId(
                "1996-01-06",
                "Kajaani",
                "show-event-legacy",
              ),
              date: "1996-01-06",
            },
          ],
          trials: [],
        },
      },
    });
  });

  it("returns 404 when dog profile is missing", async () => {
    getBeagleDogProfileDbMock.mockResolvedValue(null);

    const service = createDogsService();
    const result = await service.getBeagleDogProfile("missing");

    expect(getBeagleShowsForDogDbMock).not.toHaveBeenCalled();
    expect(getBeagleTrialsForDogDbMock).not.toHaveBeenCalled();
    expect(loadDogPedigreeAncestryDbMock).not.toHaveBeenCalled();
    expect(calculateInbreedingCoefficientPctMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      status: 404,
      body: { ok: false, error: "Dog profile not found." },
    });
  });

  it("returns 400 when dogId is empty", async () => {
    const service = createDogsService();
    const result = await service.getBeagleDogProfile("");

    expect(result).toEqual({
      status: 400,
      body: { ok: false, error: "Dog ID is required." },
    });
  });

  it("trims dogId before profile DB call", async () => {
    getBeagleDogProfileDbMock.mockResolvedValue({
      id: "dog-casing",
      name: "Case Dog",
      title: null,
      registrationNo: "FI-7/21",
      registrationNos: ["FI-7/21"],
      birthDate: null,
      sex: "N",
      color: null,
      ekNo: null,
      sire: null,
      dam: null,
      pedigree: [],
      offspringSummary: { litterCount: 0, puppyCount: 0 },
      litters: [],
      siblingsSummary: { siblingCount: 0 },
      siblings: [],
      titles: [],
    });
    getBeagleShowsForDogDbMock.mockResolvedValue([]);
    getBeagleTrialsForDogDbMock.mockResolvedValue([]);

    const service = createDogsService();
    await service.getBeagleDogProfile(" dog-casing ");

    expect(getBeagleDogProfileDbMock).toHaveBeenCalledWith(
      "dog-casing",
      expect.any(Object),
    );
    expect(getBeagleShowsForDogDbMock).toHaveBeenCalledWith("dog-casing");
    expect(getBeagleTrialsForDogDbMock).toHaveBeenCalledWith("dog-casing");
  });

  it("returns 500 when profile DB call throws", async () => {
    getBeagleDogProfileDbMock.mockRejectedValue(new Error("db fail"));
    const service = createDogsService();
    const result = await service.getBeagleDogProfile("dog1");

    expect(result).toEqual({
      status: 500,
      body: { ok: false, error: "Failed to load dog profile." },
    });
  });
});
