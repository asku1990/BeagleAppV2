import { beforeEach, describe, expect, it, vi } from "vitest";

const { notFoundMock, publicDogProfileExistsMock } = vi.hoisted(() => ({
  notFoundMock: vi.fn(),
  publicDogProfileExistsMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ notFound: notFoundMock }));
vi.mock("@/lib/server/public-dog-profile", () => ({
  publicDogProfileExists: publicDogProfileExistsMock,
}));
vi.mock("@/components/beagle-dog-profile", () => ({
  BeagleDogProfilePage: () => null,
}));

import DogProfileRoute from "../page";

const params = Promise.resolve({ dogId: "dog_1" });
const notFoundError = new Error("not found");

describe("public dog profile route", () => {
  beforeEach(() => {
    publicDogProfileExistsMock.mockReset();
    notFoundMock.mockReset().mockImplementation(() => {
      throw notFoundError;
    });
  });

  it("renders the profile for a public dog", async () => {
    publicDogProfileExistsMock.mockResolvedValue(true);

    const page = await DogProfileRoute({ params });

    expect(publicDogProfileExistsMock).toHaveBeenCalledWith("dog_1");
    expect(page.props).toEqual({ dogId: "dog_1" });
    expect(notFoundMock).not.toHaveBeenCalled();
  });

  it("returns not found when there is no public profile", async () => {
    publicDogProfileExistsMock.mockResolvedValue(false);

    await expect(DogProfileRoute({ params })).rejects.toBe(notFoundError);
  });

  it("does not turn a database failure into not found", async () => {
    const databaseError = new Error("database unavailable");
    publicDogProfileExistsMock.mockRejectedValue(databaseError);

    await expect(DogProfileRoute({ params })).rejects.toBe(databaseError);
    expect(notFoundMock).not.toHaveBeenCalled();
  });
});
