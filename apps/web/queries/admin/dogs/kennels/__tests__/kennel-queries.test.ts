import type { CreateAdminDogKennelRequest } from "@beagle/contracts";
import { createAdminDogKennelAction } from "@/app/actions/admin/dogs/kennels";
import { beforeEach, expect, it, vi } from "vitest";
import { adminDogBreederOptionsQueryKeyRoot } from "@/queries/admin/dogs/manage/query-keys";
import { useAdminDogKennelsQuery, useCreateAdminDogKennelMutation } from "..";
import { adminDogKennelsQueryKey } from "../query-keys";

type QueryOptions = {
  queryKey: readonly string[];
  queryFn: () => Promise<unknown>;
};

type MutationOptions = {
  mutationFn: (input: CreateAdminDogKennelRequest) => Promise<unknown>;
  onSuccess: () => Promise<void>;
};

const mocks = vi.hoisted(() => ({
  useQuery: vi.fn<(options: QueryOptions) => void>(),
  useMutation: vi.fn<(options: MutationOptions) => void>(),
  listKennels: vi.fn(),
  invalidateQueries: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: mocks.useQuery,
  useMutation: mocks.useMutation,
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));
vi.mock("@beagle/api-client", () => ({
  createAdminDogsApiClient: () => ({ listAdminDogKennels: mocks.listKennels }),
}));
vi.mock("@/app/actions/admin/dogs/kennels", () => ({
  createAdminDogKennelAction: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

const row = { id: "kennel-1", name: "Mäntylä" };

it("loads the kennel list and preserves API error codes", async () => {
  const data = { items: [row] };
  mocks.listKennels
    .mockResolvedValueOnce({ ok: true, data })
    .mockResolvedValueOnce({
      ok: false,
      error: "Forbidden",
      code: "FORBIDDEN",
    });

  useAdminDogKennelsQuery();
  const [{ queryKey, queryFn }] = mocks.useQuery.mock.calls[0]!;
  expect(queryKey).toEqual(adminDogKennelsQueryKey);
  await expect(queryFn()).resolves.toEqual(data);
  await expect(queryFn()).rejects.toMatchObject({ errorCode: "FORBIDDEN" });
});

it("invalidates the kennel list and breeder searches on success", async () => {
  const input = { name: "  Mäntylä  " };
  vi.mocked(createAdminDogKennelAction).mockResolvedValueOnce({
    data: row,
    hasError: false,
  });
  useCreateAdminDogKennelMutation();
  const [{ mutationFn, onSuccess }] = mocks.useMutation.mock.calls[0]!;

  await expect(mutationFn(input)).resolves.toEqual(row);
  expect(createAdminDogKennelAction).toHaveBeenCalledWith(input);
  await onSuccess();
  expect(mocks.invalidateQueries).toHaveBeenCalledTimes(2);
  expect(mocks.invalidateQueries).toHaveBeenCalledWith({
    queryKey: adminDogKennelsQueryKey,
  });
  expect(mocks.invalidateQueries).toHaveBeenCalledWith({
    queryKey: adminDogBreederOptionsQueryKeyRoot,
  });
});

it("preserves the action's duplicate error code", async () => {
  vi.mocked(createAdminDogKennelAction).mockResolvedValueOnce({
    data: null,
    hasError: true,
    errorCode: "KENNEL_ALREADY_EXISTS",
  });
  useCreateAdminDogKennelMutation();
  const [{ mutationFn }] = mocks.useMutation.mock.calls[0]!;
  await expect(mutationFn({ name: row.name })).rejects.toMatchObject({
    errorCode: "KENNEL_ALREADY_EXISTS",
  });
});
