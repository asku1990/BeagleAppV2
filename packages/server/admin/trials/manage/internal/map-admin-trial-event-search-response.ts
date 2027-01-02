import { mapEventIdentity } from "./map-event-identity";
import {
  formatTrialDateOnly,
  toTrialDateOnlyYear,
} from "@server/trials/core/date-only";
import type {
  AdminTrialEventSearchFilters,
  AdminTrialEventSearchResponse,
} from "@beagle/contracts";
import type { ParsedAdminTrialEventSearchInput } from "./parse-admin-trial-event-search-input";
import type { ResolvedAdminTrialEventSearch } from "./resolve-admin-trial-event-defaults";

function resolveFilters(
  input: ParsedAdminTrialEventSearchInput,
  resolved: ResolvedAdminTrialEventSearch,
): AdminTrialEventSearchFilters {
  const mode = input.mode ?? resolved.mode;

  if (input.mode === "year") {
    return {
      mode,
      year: input.year,
      dateFrom: null,
      dateTo: null,
    };
  }

  if (input.mode === "range") {
    return {
      mode,
      year: null,
      dateFrom: input.dateFromIso,
      dateTo: input.dateToIso,
    };
  }

  return {
    mode,
    year: resolved.year,
    dateFrom: null,
    dateTo: null,
  };
}

export function mapAdminTrialEventSearchResponse(
  input: ParsedAdminTrialEventSearchInput,
  resolved: ResolvedAdminTrialEventSearch,
): AdminTrialEventSearchResponse {
  const result = resolved.result;
  const availableYears = Array.from(
    new Set(
      result.availableEventDates.map((value) => toTrialDateOnlyYear(value)),
    ),
  ).sort((left, right) => right - left);

  return {
    filters: resolveFilters(input, resolved),
    availableYears,
    total: result.total,
    totalPages: result.totalPages,
    page: result.page,
    items: result.items.map((item) => ({
      trialEventId: item.trialEventId,
      eventDate: formatTrialDateOnly(item.eventDate),
      eventPlace: item.eventPlace,
      eventName: item.eventName,
      jarjestaja: item.jarjestaja,
      ylituomari: item.ylituomari,
      ylituomariNumero: item.ylituomariNumero,
      ytKertomus: item.ytKertomus,
      kennelpiiri: item.kennelpiiri,
      kennelpiirinro: item.kennelpiirinro,
      sklKoeId: item.sklKoeId,
      ...mapEventIdentity(item),
      dogCount: item.dogCount,
    })),
  };
}
