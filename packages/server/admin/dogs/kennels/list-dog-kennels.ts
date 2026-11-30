import type {
  AdminDogKennelListResponse,
  CurrentUserDto,
} from "@beagle/contracts";
import { listAdminDogKennelsDb } from "@beagle/db";
import { requireAdmin } from "@server/admin/core/service";
import { toErrorLog, withLogContext } from "@server/core/logger";
import type { ServiceResult } from "@server/core/result";

export async function listAdminDogKennels(
  user: CurrentUserDto | null,
): Promise<ServiceResult<AdminDogKennelListResponse>> {
  const auth = requireAdmin(user);
  if (!auth.body.ok) return { status: auth.status, body: auth.body };

  try {
    const rows = await listAdminDogKennelsDb();
    const items = rows.map(({ id, name }) => ({ id, name }));
    return { status: 200, body: { ok: true, data: { items } } };
  } catch (error) {
    const log = withLogContext({
      layer: "service",
      useCase: "admin-dogs.listAdminDogKennels",
    });
    log.error(toErrorLog(error), "admin dog kennels list failed");
    return {
      status: 500,
      body: {
        ok: false,
        code: "INTERNAL_ERROR",
        error: "Failed to load kennels.",
      },
    };
  }
}
