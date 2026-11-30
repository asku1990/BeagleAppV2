import { listAdminDogKennels } from "@beagle/server";
import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { getSessionCurrentUser } from "@/lib/server/current-user";
import { GET, OPTIONS } from "../route";

vi.mock("@beagle/server", () => ({ listAdminDogKennels: vi.fn() }));
vi.mock("@/lib/server/current-user", () => ({
  getSessionCurrentUser: vi.fn(),
}));

const request = new NextRequest("http://localhost/api/admin/dogs/kennels");

it("supports GET preflight", async () => {
  const response = await OPTIONS(request);
  expect(response.status).toBe(204);
  const methods = response.headers.get("access-control-allow-methods");
  expect(methods).toBe("GET,OPTIONS");
});

it("forwards the use case's authorization result", async () => {
  vi.mocked(getSessionCurrentUser).mockResolvedValue(null);
  const body = {
    ok: false,
    code: "UNAUTHENTICATED",
    error: "Not authenticated.",
  } as const;
  vi.mocked(listAdminDogKennels).mockResolvedValue({ status: 401, body });

  const response = await GET(request);
  expect(listAdminDogKennels).toHaveBeenCalledWith(null);
  expect(response.status).toBe(401);
  await expect(response.json()).resolves.toEqual(body);
});

it("returns a generic error when session resolution fails", async () => {
  vi.mocked(getSessionCurrentUser).mockRejectedValueOnce(
    new Error("session lookup failed"),
  );
  const response = await GET(request);
  expect(response.status).toBe(500);
  await expect(response.json()).resolves.toMatchObject({
    ok: false,
    code: "INTERNAL_ERROR",
  });
});
