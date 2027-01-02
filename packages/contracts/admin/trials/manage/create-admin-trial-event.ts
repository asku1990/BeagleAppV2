import type { CreateAdminTrialEntryRequest } from "./create-admin-trial-entry";

export type PrepareAdminTrialRequest = {
  koetyyppi: "NORMAL" | "KOKOKAUDENKOE";
  event: CreateAdminTrialEventRequest;
};

export type CreateAdminTrialWithEntryRequest = PrepareAdminTrialRequest & {
  expectedTrialRuleWindowId: string | null;
  firstEntry: Omit<CreateAdminTrialEntryRequest, "trialEventId">;
};

export type CreateAdminTrialEventRequest = {
  eventDate: string;
  eventPlace: string;
  jarjestaja: string | null;
  ylituomari: string | null;
  ylituomariNumero: string | null;
  ytKertomus: string | null;
  kennelpiiri: string | null;
  kennelpiirinro: string | null;
  sklKoeId: number;
};
