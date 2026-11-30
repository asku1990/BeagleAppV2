"use client";

import type { CreateAdminDogKennelRequest } from "@beagle/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createAdminDogKennelAction } from "@/app/actions/admin/dogs/kennels";
import { AdminMutationError } from "@/queries/admin/mutation-error";
import { adminDogKennelsQueryKey } from "./query-keys";

export function useCreateAdminDogKennelMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateAdminDogKennelRequest) => {
      const result = await createAdminDogKennelAction(input);
      if (result.hasError || !result.data) {
        throw new AdminMutationError(
          result.message ?? "Failed to create kennel.",
          result.errorCode,
        );
      }
      return result.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: adminDogKennelsQueryKey,
      });
    },
  });
}
