import type { QueryClient } from "@tanstack/react-query";
import { beagleDogsQueryKeyRoot } from "@/queries/public/beagle/dogs/profile/query-keys";
import { beagleTrialsQueryKeyRoot } from "@/queries/public/beagle/trials/query-keys";
import { homeStatisticsQueryKey } from "@/queries/public/home/statistics/query-keys";
import {
  adminTrialEventQueryKeyRoot,
  adminTrialEventsQueryKeyRoot,
} from "./query-keys";

export async function invalidateTrialQueries(
  client: QueryClient,
  mode?: "all" | "event-deleted",
) {
  const roots = [
    adminTrialEventsQueryKeyRoot,
    adminTrialEventQueryKeyRoot,
    beagleTrialsQueryKeyRoot,
    beagleDogsQueryKeyRoot,
    homeStatisticsQueryKey,
  ];
  await Promise.all(
    roots.map((queryKey) => {
      // The deleted workspace is still mounted until the mutation resolves.
      if (
        mode === "event-deleted" &&
        queryKey === adminTrialEventQueryKeyRoot
      ) {
        return client.invalidateQueries({ queryKey, refetchType: "none" });
      }
      return client.invalidateQueries(
        mode === "all" ? { queryKey, refetchType: "all" } : { queryKey },
      );
    }),
  );
}
