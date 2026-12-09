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
  DogProfileTrialsLaajaPageContainer: () => null,
}));

import DogTrialsLaajaRoute from "../page";

const params = Promise.resolve({ dogId: "dog_1" });
const notFoundError = new Error("not found");

describe("public dog detailed trials route", () => {
  beforeEach(() => {
    publicDogProfileExistsMock.mockReset();
    notFoundMock.mockReset().mockImplementation(() => {
      throw notFoundError;
    });
  });

  it("renders detailed trials for a public dog", async () => {
    publicDogProfileExistsMock.mockResolvedValue(true);

    const page = await DogTrialsLaajaRoute({ params });

    expect(publicDogProfileExistsMock).toHaveBeenCalledWith("dog_1");
    expect(page.props).toEqual({ dogId: "dog_1" });
    expect(notFoundMock).not.toHaveBeenCalled();
  });

  it("returns not found before rendering when there is no public profile", async () => {
    publicDogProfileExistsMock.mockResolvedValue(false);

    await expect(DogTrialsLaajaRoute({ params })).rejects.toBe(notFoundError);
  });
});
