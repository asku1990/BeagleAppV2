import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRawMock = vi.hoisted(() => vi.fn());

vi.mock("../../../core/prisma", () => ({
  prisma: { $queryRaw: queryRawMock },
}));

import {
  loadDogPedigreeAncestryDb,
  loadDogPedigreeAncestryForParentsDb,
} from "../pedigree-ancestry";

describe("loadDogPedigreeAncestryDb", () => {
  beforeEach(() => {
    queryRawMock.mockReset();
  });

  it("loads the graph in one parameterized read and records its timing", async () => {
    queryRawMock.mockResolvedValue([
      { id: "root", sireId: "sire", damId: "dam" },
      { id: "sire", sireId: "sire-parent", damId: null },
      { id: "dam", sireId: null, damId: null },
      { id: "sire-parent", sireId: null, damId: null },
    ]);
    const timings = { queryCount: 0, readMs: 0 };

    const result = await loadDogPedigreeAncestryDb("root", 10, timings);

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(queryRawMock).toHaveBeenCalledWith(
      expect.objectContaining({ values: ["root", 10] }),
    );
    expect(timings.queryCount).toBe(1);
    expect(timings.readMs).toBeGreaterThanOrEqual(0);
    expect(result).toEqual({
      rootId: "root",
      nodes: {
        root: {
          id: "root",
          sireId: "sire",
          damId: "dam",
        },
        sire: {
          id: "sire",
          sireId: "sire-parent",
          damId: null,
        },
        dam: {
          id: "dam",
          sireId: null,
          damId: null,
        },
        "sire-parent": {
          id: "sire-parent",
          sireId: null,
          damId: null,
        },
      },
    });
  });

  it("loads both parent branches for virtual calculations", async () => {
    queryRawMock.mockResolvedValue([
      { id: "sire", sireId: "ancestor", damId: null },
      { id: "dam", sireId: "ancestor", damId: null },
      { id: "ancestor", sireId: null, damId: null },
    ]);

    const result = await loadDogPedigreeAncestryForParentsDb("sire", "dam", 9);

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(queryRawMock).toHaveBeenCalledWith(
      expect.objectContaining({ values: ["sire", "dam", 9] }),
    );
    expect(result.rootId).toBe("sire:dam");
    expect(result.nodes.sire?.sireId).toBe("ancestor");
    expect(result.nodes.dam?.sireId).toBe("ancestor");
    expect(result.nodes.ancestor).toEqual({
      id: "ancestor",
      sireId: null,
      damId: null,
    });
  });

  it("returns an empty graph for a missing root", async () => {
    queryRawMock.mockResolvedValue([]);

    await expect(loadDogPedigreeAncestryDb("missing", 0)).resolves.toEqual({
      rootId: "missing",
      nodes: {},
    });
    expect(queryRawMock).toHaveBeenCalledWith(
      expect.objectContaining({ values: ["missing", 0] }),
    );
  });

  it("skips the database when the depth excludes the root", async () => {
    await expect(loadDogPedigreeAncestryDb("root", -1)).resolves.toEqual({
      rootId: "root",
      nodes: {},
    });
    expect(queryRawMock).not.toHaveBeenCalled();
  });
});
