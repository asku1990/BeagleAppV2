import type { AdminDogKennelListResponse } from "@beagle/contracts";
import type { RequestFn } from "@api-client/core/request";

export function listAdminDogKennels(request: RequestFn) {
  return request<AdminDogKennelListResponse>("/api/admin/dogs/kennels", {
    method: "GET",
  });
}
