import type { CurrentUserDto } from "@beagle/contracts";
import { createAdminDogKennelDb, listAdminDogKennelsDb } from "@beagle/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminDogKennel } from "../create-dog-kennel";
import { listAdminDogKennels } from "../list-dog-kennels";

vi.mock("@beagle/db", () => ({
  createAdminDogKennelDb: vi.fn(),
  listAdminDogKennelsDb: vi.fn(),
}));

const admin: CurrentUserDto = {
  id: "admin-1",
  email: "admin@example.com",
  username: null,
  role: "ADMIN",
};
const auditContext = {
  actorUserId: admin.id,
  actorSessionId: "session-1",
  source: "WEB",
} as const;

beforeEach(() => {
  vi.resetAllMocks();
});

it.each([
  { user: null, status: 401, code: "UNAUTHENTICATED" },
  { user: { ...admin, role: "USER" as const }, status: 403, code: "FORBIDDEN" },
])("denies both operations: $code", async ({ user, status, code }) => {
  await expect(listAdminDogKennels(user)).resolves.toMatchObject({
    status,
    body: { ok: false, code },
  });
  await expect(
    createAdminDogKennel({ name: "Mäntylä" }, user, auditContext),
  ).resolves.toMatchObject({ status, body: { ok: false, code } });
  expect(listAdminDogKennelsDb).not.toHaveBeenCalled();
  expect(createAdminDogKennelDb).not.toHaveBeenCalled();
});

describe("listAdminDogKennels", () => {
  it("returns all kennel IDs and names", async () => {
    const rows = [
      { id: "kennel-1", name: "Mäntylä", ownerName: "Private" },
      { id: "kennel-2", name: "Aamukasteen" },
    ];
    vi.mocked(listAdminDogKennelsDb).mockResolvedValue(rows);

    await expect(listAdminDogKennels(admin)).resolves.toEqual({
      status: 200,
      body: {
        ok: true,
        data: { items: rows.map(({ id, name }) => ({ id, name })) },
      },
    });
    expect(listAdminDogKennelsDb).toHaveBeenCalledExactlyOnceWith();
  });
});

describe("createAdminDogKennel", () => {
  const invalidInputs = [
    null,
    "Mäntylä",
    [],
    {},
    { name: 123 },
    { name: "" },
    { name: " \t " },
  ];

  it.each(invalidInputs.map((input) => ({ input })))(
    "rejects invalid or blank input: $input",
    async ({ input }) => {
      await expect(
        createAdminDogKennel(input, admin, auditContext),
      ).resolves.toMatchObject({
        status: 400,
        body: { ok: false, code: "INVALID_KENNEL_NAME" },
      });
      expect(createAdminDogKennelDb).not.toHaveBeenCalled();
    },
  );

  it("reports the repository's duplicate result as a conflict", async () => {
    vi.mocked(createAdminDogKennelDb).mockResolvedValue({ kind: "duplicate" });

    await expect(
      createAdminDogKennel({ name: "MÄNTYLÄ" }, admin, auditContext),
    ).resolves.toMatchObject({
      status: 409,
      body: { ok: false, code: "KENNEL_ALREADY_EXISTS" },
    });
  });

  it("creates the trimmed name with audit context", async () => {
    const row = { id: "kennel-1", name: "Mäntylä" };
    vi.mocked(createAdminDogKennelDb).mockResolvedValue({
      kind: "created",
      row,
    });

    await expect(
      createAdminDogKennel({ name: "  Mäntylä  " }, admin, auditContext),
    ).resolves.toEqual({ status: 201, body: { ok: true, data: row } });
    expect(createAdminDogKennelDb).toHaveBeenCalledExactlyOnceWith("Mäntylä", {
      ...auditContext,
      intent: "CREATE_DOG_KENNEL",
    });
  });
});
