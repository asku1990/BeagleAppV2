import type { NextRequest } from "next/server";
import { listAdminDogKennels } from "@beagle/server";
import { toAdminUserContext } from "@/lib/server/admin-user-context";
import { jsonResponse, optionsResponse } from "@/lib/server/cors";
import { getSessionCurrentUser } from "@/lib/server/current-user";

export async function OPTIONS(request: NextRequest) {
  return optionsResponse("GET,OPTIONS", {
    origin: request.headers.get("origin"),
  });
}

export async function GET(request: NextRequest) {
  const cors = {
    methods: "GET,OPTIONS",
    origin: request.headers.get("origin"),
  };
  try {
    const currentUser = await getSessionCurrentUser();
    const result = await listAdminDogKennels(toAdminUserContext(currentUser));
    return jsonResponse(result.body, { ...cors, status: result.status });
  } catch {
    return jsonResponse(
      { ok: false, error: "Failed to load kennels.", code: "INTERNAL_ERROR" },
      { ...cors, status: 500 },
    );
  }
}
