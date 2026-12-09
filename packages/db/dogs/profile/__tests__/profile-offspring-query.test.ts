import { DogSex, DogStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildLitters } from "../internal/offspring-litters";
import {
  withProfileBaseDbTimings,
  type ProfileBaseDbTimings,
} from "@db/core/profile-base-db-timings";
import { getProfileOffspring } from "../internal/profile-offspring-query";

const findMany = vi.hoisted(() => vi.fn());

vi.mock("@db/core/prisma", () => ({
  prisma: { dog: { findMany } },
}));

describe("getProfileOffspring", () => {
  beforeEach(() => {
    findMany.mockReset();
  });

  it("uses only the scalar public offspring lookup when there are no puppies", async () => {
    const diagnostics: ProfileBaseDbTimings = {
      queryMs: [5],
      newConnectionAcquireMs: [20],
      reusedConnectionAcquireMs: [],
      phases: {},
    };
    findMany.mockImplementationOnce(async () => {
      diagnostics.queryMs.push(4);
      diagnostics.newConnectionAcquireMs.push(15);
      return [];
    });

    await expect(
      withProfileBaseDbTimings(diagnostics, () =>
        getProfileOffspring("profile"),
      ),
    ).resolves.toEqual({ whelpedPuppies: [], siredPuppies: [] });
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        status: DogStatus.NORMAL,
        OR: [{ damId: "profile" }, { sireId: "profile" }],
      },
      select: { id: true },
      take: 1,
    });
    expect(diagnostics.phases).toEqual({
      offspringProbe: {
        durationMs: expect.any(Number),
        queryCount: 1,
        newConnectionCount: 1,
      },
    });
  });

  it("uses the current puppy and its descendants after an import replaces the probe result", async () => {
    const replacement = {
      id: "replacement",
      name: "Replacement puppy",
      birthDate: null,
      sex: DogSex.FEMALE,
      ekNo: null,
      color: null,
      registrations: [],
      damId: "profile",
      sireId: null,
      _count: { showEntries: 0, trialEntries: 0 },
    };
    findMany
      .mockResolvedValueOnce([{ id: "old-puppy" }])
      .mockImplementationOnce(async ({ where }) =>
        where.id ? [] : [replacement],
      )
      .mockResolvedValueOnce([
        {
          id: "grandchild",
          birthDate: null,
          damId: "replacement",
          sireId: null,
        },
      ]);

    const offspring = await getProfileOffspring("profile");

    expect(offspring).toMatchObject({
      whelpedPuppies: [
        { id: "replacement", whelpedPuppies: [{ id: "grandchild" }] },
      ],
      siredPuppies: [],
    });
    expect(findMany).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        where: {
          status: DogStatus.NORMAL,
          OR: [
            { damId: { in: ["replacement"] } },
            { sireId: { in: ["replacement"] } },
          ],
        },
      }),
    );
  });

  it("batches both roles and keeps co-parent visibility and descendant litter counts", async () => {
    const birthDate = new Date("2024-01-01");
    const grandchildBirthDate = new Date("2025-01-01");
    const puppyDetails = {
      birthDate,
      sex: DogSex.FEMALE,
      ekNo: null,
      color: null,
      registrations: [],
      _count: { showEntries: 2, trialEntries: 3 },
    };
    const referenceParent = {
      id: "reference",
      status: DogStatus.REFERENCE_ONLY,
      name: "Reference parent",
      ekNo: null,
      registrations: [
        { registrationNo: "SECOND", createdAt: new Date("2024-02-01") },
        { registrationNo: "FIRST", createdAt: birthDate },
      ],
    };
    findMany
      .mockResolvedValueOnce([{ id: "a" }])
      .mockResolvedValueOnce([
        {
          ...puppyDetails,
          id: "a",
          name: "Puppy A",
          damId: "profile",
          sireId: "reference",
        },
        {
          ...puppyDetails,
          id: "b",
          name: "Puppy B",
          damId: null,
          sireId: "profile",
        },
      ])
      .mockResolvedValueOnce([
        { id: "g1", birthDate: grandchildBirthDate, damId: "a", sireId: "b" },
        { id: "g2", birthDate: grandchildBirthDate, damId: "a", sireId: "b" },
        { id: "g3", birthDate: null, damId: null, sireId: "a" },
      ])
      .mockResolvedValueOnce([
        referenceParent,
        { ...puppyDetails, id: "a", name: "Puppy A", status: DogStatus.NORMAL },
        { ...puppyDetails, id: "b", name: "Puppy B", status: DogStatus.NORMAL },
      ]);

    const offspring = await getProfileOffspring("profile");

    expect(findMany).toHaveBeenCalledTimes(4);
    expect(findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          status: DogStatus.NORMAL,
          OR: [{ damId: "profile" }, { sireId: "profile" }],
        },
      }),
    );
    expect(findMany).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        where: {
          status: DogStatus.NORMAL,
          OR: [{ damId: { in: ["a", "b"] } }, { sireId: { in: ["a", "b"] } }],
        },
      }),
    );
    const coParentIds = findMany.mock.calls[3]?.[0].where.id.in;
    expect(coParentIds).toHaveLength(3);
    expect(new Set(coParentIds)).toEqual(new Set(["reference", "b", "a"]));
    const litters = buildLitters(
      "profile",
      "N",
      offspring.whelpedPuppies,
      offspring.siredPuppies,
    );
    expect(litters).toMatchObject([
      {
        otherParent: {
          id: "reference",
          status: DogStatus.REFERENCE_ONLY,
          registrationNo: "FIRST",
        },
        puppies: [{ id: "a", litterCount: 2, showCount: 2, trialCount: 3 }],
      },
      { otherParent: null, puppies: [{ id: "b", litterCount: 1 }] },
    ]);
  });
});
