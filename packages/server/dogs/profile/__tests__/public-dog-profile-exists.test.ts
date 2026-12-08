import { beforeEach, describe, expect, it, vi } from "vitest";

const { publicDogProfileExistsDbMock } = vi.hoisted(() => ({
  publicDogProfileExistsDbMock: vi.fn(),
}));

vi.mock("@beagle/db", () => ({
  publicDogProfileExistsDb: publicDogProfileExistsDbMock,
}));

import { publicDogProfileExists } from "../public-dog-profile-exists";

describe("publicDogProfileExists", () => {
  beforeEach(() => {
    publicDogProfileExistsDbMock.mockReset();
  });

  it("returns false without querying the database for an empty dog ID", async () => {
    await expect(publicDogProfileExists("   ")).resolves.toBe(false);
    expect(publicDogProfileExistsDbMock).not.toHaveBeenCalled();
  });

  it("trims a valid dog ID and checks whether its public profile exists", async () => {
    publicDogProfileExistsDbMock.mockResolvedValue(true);

    await expect(publicDogProfileExists(" dog_1 ")).resolves.toBe(true);
    expect(publicDogProfileExistsDbMock).toHaveBeenCalledWith("dog_1");
  });

  it("returns false when the database has no public profile for the dog", async () => {
    publicDogProfileExistsDbMock.mockResolvedValue(false);

    await expect(publicDogProfileExists("dog_1")).resolves.toBe(false);
  });
});
