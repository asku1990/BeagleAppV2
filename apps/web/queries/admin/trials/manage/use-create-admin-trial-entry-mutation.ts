"use client";

import type {
  CreateAdminTrialEntryRequest,
  CreateAdminTrialEntryResponse,
  CreateAdminTrialWithEntryRequest,
} from "@beagle/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createAdminTrialEntryAction,
  createAdminTrialWithEntryAction,
} from "@/app/actions/admin/trials/manage/create-admin-trial-entry";
import { AdminMutationError } from "@/queries/admin/mutation-error";
import { invalidateTrialQueries } from "./invalidate-trial-queries";

export function useCreateAdminTrialEntryMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    CreateAdminTrialEntryResponse,
    AdminMutationError,
    CreateAdminTrialEntryRequest | CreateAdminTrialWithEntryRequest
  >({
    mutationFn: async (input) => {
      const result =
        "firstEntry" in input
          ? await createAdminTrialWithEntryAction(input)
          : await createAdminTrialEntryAction(input);
      if (result.hasError || !result.data) {
        throw new AdminMutationError(
          result.message ?? "Failed to create trial entry.",
          result.errorCode,
          result.validationIssue,
        );
      }
      return result.data;
    },
    onSuccess: () => invalidateTrialQueries(queryClient, "all"),
  });
}
