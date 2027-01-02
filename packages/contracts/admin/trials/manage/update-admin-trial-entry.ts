import type { AdminTrialEntryWriteData } from "./admin-trial-entry-write";

export type UpdateAdminTrialEntryRequest = AdminTrialEntryWriteData & {
  trialEventId: string;
  trialEntryId: string;
  /** Allow a historical gap only if the stored era numbers still match. */
  preserveEraNumbers?: boolean;
};

/** @deprecated Use AdminTrialEntryLisatietoWriteRow. */
export type UpdateAdminTrialEntryLisatietoRow =
  AdminTrialEntryWriteData["lisatiedotRows"][number];

export type UpdateAdminTrialEntryResponse = {
  trialEventId: string;
  trialEntryId: string;
};
