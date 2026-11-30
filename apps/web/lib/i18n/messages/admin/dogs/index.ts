import { fiAdminDogsCommonMessages, svAdminDogsCommonMessages } from "./common";
import { fiAdminDogsTableMessages, svAdminDogsTableMessages } from "./table";
import { fiAdminDogsFormMessages, svAdminDogsFormMessages } from "./form";
import { fiAdminDogsModalMessages, svAdminDogsModalMessages } from "./modals";
import {
  fiAdminDogsVirtualPairingMessages,
  svAdminDogsVirtualPairingMessages,
} from "./virtual-pairing";
import {
  fiAdminDogsDiseasesMessages,
  svAdminDogsDiseasesMessages,
} from "./diseases";
import { fiAdminDogsImportMessages, svAdminDogsImportMessages } from "./import";
import {
  fiAdminDogsKennelsMessages,
  svAdminDogsKennelsMessages,
} from "./kennels";

export const fiAdminDogsMessages = {
  ...fiAdminDogsCommonMessages,
  ...fiAdminDogsTableMessages,
  ...fiAdminDogsFormMessages,
  ...fiAdminDogsModalMessages,
  ...fiAdminDogsVirtualPairingMessages,
  ...fiAdminDogsDiseasesMessages,
  ...fiAdminDogsImportMessages,
  ...fiAdminDogsKennelsMessages,
} as const;

export const svAdminDogsMessages = {
  ...svAdminDogsCommonMessages,
  ...svAdminDogsTableMessages,
  ...svAdminDogsFormMessages,
  ...svAdminDogsModalMessages,
  ...svAdminDogsVirtualPairingMessages,
  ...svAdminDogsDiseasesMessages,
  ...svAdminDogsImportMessages,
  ...svAdminDogsKennelsMessages,
} as const;
