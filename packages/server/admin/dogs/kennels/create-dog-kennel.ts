import type {
  CreateAdminDogKennelResponse,
  CurrentUserDto,
} from "@beagle/contracts";
import { createAdminDogKennelDb, type AuditContextDb } from "@beagle/db";
import { requireAdmin } from "@server/admin/core/service";
import { toErrorLog, withLogContext } from "@server/core/logger";
import type { ServiceResult } from "@server/core/result";

export async function createAdminDogKennel(
  input: unknown,
  user: CurrentUserDto | null,
  auditContext: AuditContextDb,
): Promise<ServiceResult<CreateAdminDogKennelResponse>> {
  const auth = requireAdmin(user);
  if (!auth.body.ok) return { status: auth.status, body: auth.body };

  const name =
    input !== null &&
    typeof input === "object" &&
    !Array.isArray(input) &&
    "name" in input &&
    typeof input.name === "string"
      ? input.name.trim()
      : "";
  if (!name) {
    return {
      status: 400,
      body: {
        ok: false,
        code: "INVALID_KENNEL_NAME",
        error: "Enter a kennel name.",
      },
    };
  }

  try {
    const result = await createAdminDogKennelDb(name, {
      ...auditContext,
      intent: "CREATE_DOG_KENNEL",
    });
    if (result.kind === "duplicate") {
      return {
        status: 409,
        body: {
          ok: false,
          code: "KENNEL_ALREADY_EXISTS",
          error: "This kennel already exists.",
        },
      };
    }

    const { id, name: storedName } = result.row;
    return { status: 201, body: { ok: true, data: { id, name: storedName } } };
  } catch (error) {
    const log = withLogContext({
      layer: "service",
      useCase: "admin-dogs.createAdminDogKennel",
      ...(auditContext.actorUserId
        ? { actorUserId: auditContext.actorUserId }
        : {}),
    });
    log.error(toErrorLog(error), "admin dog kennel create failed");
    return {
      status: 500,
      body: {
        ok: false,
        code: "INTERNAL_ERROR",
        error: "Failed to create kennel.",
      },
    };
  }
}
