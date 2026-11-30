import { createAdminDogKennel } from "@beagle/server";
import { beforeEach, expect, it, vi } from "vitest";
import { requireAdminLayoutAccess } from "@/lib/server/admin-guard";
import { getSessionCurrentUser } from "@/lib/server/current-user";
import { createAdminDogKennelAction } from "../create-admin-dog-kennel";

vi.mock("@beagle/server", () => ({ createAdminDogKennel: vi.fn() }));
vi.mock("@/lib/server/admin-guard", () => ({
  requireAdminLayoutAccess: vi.fn(),
}));
vi.mock("@/lib/server/current-user", () => ({
  getSessionCurrentUser: vi.fn(),
}));

const input = { name: "Mäntylä" };

beforeEach(() => {
  vi.resetAllMocks();
});

it.each([
  [401, "UNAUTHENTICATED"],
  [403, "FORBIDDEN"],
] as const)(
  "rejects requests denied by the guard: %s",
  async (status, code) => {
    vi.mocked(requireAdminLayoutAccess).mockResolvedValue({
      ok: false,
      status,
      returnTo: "/admin/dogs/kennels",
    });
    await expect(createAdminDogKennelAction(input)).resolves.toMatchObject({
      data: null,
      hasError: true,
      errorCode: code,
    });
    expect(createAdminDogKennel).not.toHaveBeenCalled();
  },
);

it("takes the audit actor from the session and forwards the duplicate error", async () => {
  vi.mocked(requireAdminLayoutAccess).mockResolvedValue({ ok: true });
  vi.mocked(getSessionCurrentUser).mockResolvedValue({
    id: "admin-1",
    email: "admin@example.test",
    name: "Admin",
    role: "ADMIN",
    createdAt: null,
    sessionId: "session-1",
  });
  vi.mocked(createAdminDogKennel).mockResolvedValue({
    status: 409,
    body: {
      ok: false,
      code: "KENNEL_ALREADY_EXISTS",
      error: "This kennel already exists.",
    },
  });
  await expect(createAdminDogKennelAction(input)).resolves.toEqual({
    data: null,
    hasError: true,
    errorCode: "KENNEL_ALREADY_EXISTS",
    message: "This kennel already exists.",
  });
  expect(createAdminDogKennel).toHaveBeenCalledExactlyOnceWith(
    input,
    {
      id: "admin-1",
      email: "admin@example.test",
      username: "Admin",
      role: "ADMIN",
    },
    { actorUserId: "admin-1", actorSessionId: "session-1", source: "WEB" },
  );
});
