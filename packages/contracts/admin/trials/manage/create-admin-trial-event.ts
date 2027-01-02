import type { CreateAdminTrialEntryRequest } from "./create-admin-trial-entry";

export type PrepareAdminTrialRequest = {
  koetyyppi: "NORMAL" | "KOKOKAUDENKOE";
  event: CreateAdminTrialEventRequest;
};

export type CreateAdminTrialWithEntryRequest = PrepareAdminTrialRequest & {
  expectedTrialRuleWindowId: string | null;
  firstEntry: Omit<CreateAdminTrialEntryRequest, "trialEventId" | "entry"> & {
    entry: Omit<CreateAdminTrialEntryRequest["entry"], "koetyyppi">;
  };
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

export type CreateAdminTrialEventResponse = {
  trialEventId: string;
};
