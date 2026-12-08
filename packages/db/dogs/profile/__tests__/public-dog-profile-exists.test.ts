import { beforeEach, describe, expect, it, vi } from "vitest";
import { DogStatus } from "@prisma/client";

const { dogFindUniqueMock, prismaMock } = vi.hoisted(() => {
  const dogFindUnique = vi.fn();

  return {
    dogFindUniqueMock: dogFindUnique,
    prismaMock: {
      dog: {
        findUnique: dogFindUnique,
      },
    },
  };
});

vi.mock("../../../core/prisma", () => ({
  prisma: prismaMock,
}));

import { publicDogProfileExistsDb } from "../public-dog-profile-exists";

describe("publicDogProfileExistsDb", () => {
  beforeEach(() => {
    dogFindUniqueMock.mockReset();
  });

  it("returns false when the dog does not have a public profile", async () => {
    dogFindUniqueMock.mockResolvedValue(null);

    await expect(publicDogProfileExistsDb("missing-id")).resolves.toBe(false);
    expect(dogFindUniqueMock).toHaveBeenCalledWith({
      where: { id: "missing-id", status: DogStatus.NORMAL },
      select: { id: true },
    });
  });

  it("returns true when the dog has a public profile", async () => {
    dogFindUniqueMock.mockResolvedValue({ id: "dog-1" });

    await expect(publicDogProfileExistsDb("dog-1")).resolves.toBe(true);
  });
});
