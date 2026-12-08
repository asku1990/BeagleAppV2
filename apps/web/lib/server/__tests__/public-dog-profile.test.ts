import { beforeEach, describe, expect, it, vi } from "vitest";

const { publicDogProfileExistsMock } = vi.hoisted(() => ({
  publicDogProfileExistsMock: vi.fn(),
}));

vi.mock("@beagle/server", () => ({
  publicDogProfileExists: publicDogProfileExistsMock,
}));

import { publicDogProfileExists } from "../public-dog-profile";

describe("publicDogProfileExists web server export", () => {
  beforeEach(() => {
    publicDogProfileExistsMock.mockReset();
  });

  it("re-exports the server use case", async () => {
    publicDogProfileExistsMock.mockResolvedValue(true);

    await expect(publicDogProfileExists("dog_1")).resolves.toBe(true);
    expect(publicDogProfileExistsMock).toHaveBeenCalledWith("dog_1");
  });
});
