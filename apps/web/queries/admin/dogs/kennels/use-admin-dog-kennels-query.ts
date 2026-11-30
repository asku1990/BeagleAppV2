"use client";

import { createAdminDogsApiClient } from "@beagle/api-client";
import { useQuery } from "@tanstack/react-query";
import { adminDogKennelsQueryKey } from "./query-keys";

const adminDogsApiClient = createAdminDogsApiClient();

export function useAdminDogKennelsQuery() {
  return useQuery({
    queryKey: adminDogKennelsQueryKey,
    queryFn: async () => {
      const result = await adminDogsApiClient.listAdminDogKennels();
      if (!result.ok) {
        throw Object.assign(new Error(result.error), {
          errorCode: result.code,
        });
      }
      return result.data;
    },
    staleTime: 30_000,
    retry: false,
  });
}
