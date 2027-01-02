export type Role = "USER" | "ADMIN";

export type ApiSuccess<T> = { ok: true; data: T };

export type ApiError = {
  ok: false;
  error: string;
  code?: string;
  details?: unknown;
};

export type ApiResult<T> = ApiSuccess<T> | ApiError;

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export type CurrentUserDto = {
  id: string;
  email: string;
  username: string | null;
  role: Role;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = {
  email: string;
  password: string;
  username?: string;
};

export type LogoutResponse = {
  success: true;
};

export type ImportStatusResponse = {
  info: string;
};

export type ImportRunKind =
  | "LEGACY_PHASE1"
  | "LEGACY_PHASE1_25"
  | "LEGACY_PHASE1_5"
  | "LEGACY_PHASE3"
  | "LEGACY_TRIAL_MIRROR"
  | "LEGACY_PHASE5";

export type ImportRunStatus = "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";

export type ImportRunResponse = {
  id: string;
  kind: ImportRunKind;
  status: ImportRunStatus;
  dogsUpserted: number;
  ownersUpserted: number;
  ownershipsUpserted: number;
  trialResultsUpserted: number;
  showResultsUpserted: number;
  errorsCount: number;
  startedAt: string | null;
  finishedAt: string | null;
  errorSummary: string | null;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
  issuesCount: number;
};

export type ImportIssueSeverity = "INFO" | "WARNING" | "ERROR";

export type ImportRunIssueResponse = {
  id: string;
  importRunId: string;
  stage: string;
  severity: ImportIssueSeverity;
  code: string;
  message: string;
  registrationNo: string | null;
  sourceRowId: number | null;
  sourceTable: string | null;
  payloadJson: string | null;
  createdAt: string;
};

export type ImportRunIssuesResponse = {
  items: ImportRunIssueResponse[];
  nextCursor: string | null;
};

export type {
  BeagleNewestRequest,
  BeagleNewestResponse,
  DogColorDto,
  DogColorStatus,
  DogStatus,
  BeagleSearchMode,
  BeagleSearchRequest,
  BeagleSearchResponse,
  BeagleSearchRow,
  BeagleSearchSex,
  BeagleSearchSort,
  BeagleDogProfileDto,
  BeagleDogProfileLitterDto,
  BeagleDogProfileOffspringRowDto,
  BeagleDogProfileOffspringSummaryDto,
  BeagleDogProfileParentDto,
  BeagleDogProfilePedigreeCardDto,
  BeagleDogProfilePedigreeGenerationDto,
  BeagleDogProfileSex,
  BeagleDogProfileShowRowDto,
  BeagleDogProfileSiblingRowDto,
  BeagleDogProfileSiblingsSummaryDto,
  BeagleDogProfileTitleRowDto,
  BeagleDogProfileTrialEraDto,
  BeagleDogProfileTrialRowDto,
  BeagleDogTrialsEraStatsDto,
  BeagleDogTrialsSummaryDto,
  BeagleDogTrialsSummaryRowDto,
  BeagleDogTrialsDto,
  CalculatePublicVirtualPairingRequest,
  CalculatePublicVirtualPairingResponse,
  PublicVirtualPairingHealthDto,
  PublicVirtualPairingSummaryDto,
  VirtualPairingContributionDto,
  VirtualPairingContributionPosition,
  VirtualPairingDogOption,
  VirtualPairingHealthTextDto,
  VirtualPairingHealthTieredDto,
  VirtualPairingSearchDogRow,
  VirtualPairingSearchField,
  VirtualPairingSearchRequest,
  VirtualPairingSearchResponse,
} from "./dogs";
export type {
  BeagleShowDetailsEvent,
  BeagleShowDetailsRequest,
  BeagleShowDetailsResponse,
  BeagleShowDetailsRow,
  BeagleShowStructuredResultDto,
  BeagleShowSearchFilters,
  BeagleShowSearchMode,
  BeagleShowSearchRequest,
  BeagleShowSearchResponse,
  BeagleShowSearchRow,
  BeagleShowSearchSort,
} from "./shows";
export type {
  BeagleTrialDetailsEvent,
  BeagleTrialDetailsRequest,
  BeagleTrialDetailsResponse,
  BeagleTrialDetailsRow,
  BeagleTrialAwardSummary,
  BeagleTrialAwardSummaryRow,
  BeagleTrialAwardSummaryValue,
  BeagleTrialSearchFilters,
  BeagleTrialSearchMode,
  BeagleTrialSearchRequest,
  BeagleTrialSearchResponse,
  BeagleTrialSearchRow,
  BeagleTrialSearchWeatherSummary,
  BeagleTrialSearchSort,
  BeagleTrialSearchSummary,
  TrialDogPdfAjoajanPisteytys,
  TrialDogPdfAnsiopisteet,
  TrialDogPdfDataRequest,
  TrialDogPdfKokeenTiedot,
  TrialDogPdfKoiranTausta,
  TrialDogPdfKoiranTiedot,
  TrialDogPdfHuomautus,
  TrialDogPdfLisatiedot,
  TrialDogPdfLisatietoRow,
  TrialDogPdfPayload,
  TrialDogPdfPayloadWithTrialId,
  TrialDogPdfTappiopisteet,
  TrialDogPdfLoppupisteet,
  TrialDogSex,
  KoiratietokantaAjokUpsertRequest,
  KoiratietokantaAjokUpsertResponse,
  KoiratietokantaAjokValidationIssue,
  KoiratietokantaAjokWarning,
  KoiratietokantaAjokWarningCode,
} from "./trials";
export type {
  BestDriverQualifyingResult,
  BestDriverRankingRequest,
  BestDriverRankingResponse,
  BestDriverRankingRow,
  BestDriverTrialType,
} from "./competitions";

export type {
  AdminUserListItem,
  AdminUsersResponse,
  CreateAdminUserRequest,
  CreateAdminUserResponse,
  DeleteAdminUserRequest,
  DeleteAdminUserResponse,
  AdminUserStatus,
  SetAdminUserStatusRequest,
  SetAdminUserStatusResponse,
  SetAdminUserPasswordRequest,
  SetAdminUserPasswordResponse,
  AdminDogListItem,
  AdminDogListRequest,
  AdminDogListResponse,
  AdminDogListSex,
  AdminDogListSort,
  AdminDogParentPreview,
  AdminDogTitleInput,
  AdminDogTitleItem,
  AdminDogProfileBreederDto,
  AdminDogProfileDiseaseDto,
  AdminDogProfileDto,
  AdminDogProfileOwnerDto,
  AdminDogProfileParentDto,
  AdminDogProfileRequest,
  AdminDogProfileResponse,
  AdminDogProfileSex,
  CalculateAdminDogInbreedingRequest,
  CalculateAdminDogInbreedingResponse,
  CreateAdminDogRequest,
  CreateAdminDogResponse,
  UpdateAdminDogRequest,
  UpdateAdminDogResponse,
  AdminDogDeleteImpact,
  AdminDogDeleteImpactBreeder,
  AdminDogDeleteImpactOwner,
  DeleteAdminDogRequest,
  DeleteAdminDogResponse,
  GetAdminDogDeleteImpactRequest,
  GetAdminDogDeleteImpactResponse,
  AdminDogLookupRequest,
  AdminBreederLookupOption,
  AdminOwnerLookupOption,
  AdminDogParentLookupOption,
  AdminDogColorLookupOption,
  AdminBreederLookupResponse,
  AdminOwnerLookupResponse,
  AdminDogParentLookupResponse,
  AdminDogDiseaseBrowseFilterOption,
  AdminDogDiseaseBrowseItem,
  AdminDogDiseaseBrowseParentPreview,
  AdminDogDiseaseBrowseRequest,
  AdminDogDiseaseBrowseResponse,
  CreateAdminDogDiseaseEvidenceKind,
  CreateAdminDogDiseaseRequest,
  CreateAdminDogDiseaseResponse,
  DeleteAdminDogDiseaseRequest,
  DeleteAdminDogDiseaseResponse,
  AdminVirtualPairingContributionDto,
  AdminVirtualPairingDiagnosticsDto,
  CalculateAdminVirtualPairingRequest,
  CalculateAdminVirtualPairingResponse,
  AdminDogColorLookupResponse,
  AdminShowDetailsEvent,
  AdminShowDetailsRequest,
  AdminShowDetailsResponse,
  AdminShowEntry,
  AdminShowResultOption,
  AdminShowResultOptions,
  AdminShowEventSummary,
  AdminShowSearchRequest,
  AdminShowSearchResponse,
  AdminShowSearchSort,
  UpdateAdminShowEventRequest,
  UpdateAdminShowEventResponse,
  UpdateAdminShowEntryRequest,
  UpdateAdminShowEntryResponse,
  DeleteAdminShowEntryRequest,
  DeleteAdminShowEntryResponse,
  AdminShowWorkbookImportIssue,
  AdminShowWorkbookImportIssueSeverity,
  AdminShowWorkbookImportApplyResponse,
  AdminShowWorkbookImportPreviewEntry,
  AdminShowWorkbookImportPreviewEvent,
  AdminShowWorkbookImportPreviewItem,
  AdminShowWorkbookImportResolvedSchema,
  AdminShowWorkbookImportSchemaBlockedColumn,
  AdminShowWorkbookImportSchemaBlockedColumnReasonCode,
  AdminShowWorkbookImportSchemaCoverage,
  AdminShowWorkbookImportSchemaDefinitionColumn,
  AdminShowWorkbookImportSchemaIgnoredColumn,
  AdminShowWorkbookImportSchemaMissingField,
  AdminShowWorkbookImportSchemaStructuralColumn,
  AdminShowWorkbookImportPreviewResponse,
  AdminShowWorkbookSchemaDestinationKind,
  AdminShowWorkbookSchemaParseMode,
  AdminShowWorkbookSchemaRule,
  AdminShowWorkbookSchemaRuleDraft,
  AdminShowWorkbookSchemaRulePolicy,
  AdminShowWorkbookSchemaTargetField,
  AdminShowWorkbookSchemaValidationError,
  AdminShowWorkbookSchemaValueMap,
  ListAdminShowWorkbookSchemaResponse,
  UpdateAdminShowWorkbookSchemaRuleRequest,
  UpdateAdminShowWorkbookSchemaRuleResponse,
  ValidateAdminShowWorkbookSchemaRuleRequest,
  ValidateAdminShowWorkbookSchemaRuleResponse,
  AdminTrialEventDetails,
  AdminTrialEventDetailsRequest,
  AdminTrialEventDetailsResponse,
  AdminTrialEventEntry,
  AdminTrialEntryEraWrite,
  AdminTrialEntryLisatietoWriteRow,
  AdminTrialEntryWriteData,
  AdminTrialEntryWriteFields,
  CreateAdminTrialEventRequest,
  PrepareAdminTrialRequest,
  CreateAdminTrialWithEntryRequest,
  CreateAdminTrialEventResponse,
  CreateAdminTrialEntryRequest,
  CreateAdminTrialEntryResponse,
  AdminTrialEntryValidationIssue,
  DeleteAdminTrialEventRequest,
  DeleteAdminTrialEventResponse,
  DeleteAdminTrialEntryRequest,
  DeleteAdminTrialEntryResponse,
  UpdateAdminTrialEventRequest,
  UpdateAdminTrialEventResponse,
  UpdateAdminTrialEntryLisatietoRow,
  UpdateAdminTrialEntryRequest,
  UpdateAdminTrialEntryResponse,
  AdminTrialEventSearchFilters,
  AdminTrialEventSearchMode,
  AdminTrialEventSearchRequest,
  AdminTrialEventSearchResponse,
  AdminTrialEventSearchSort,
  AdminTrialEventSummary,
  AdminDogKennel,
  AdminDogKennelListResponse,
  CreateAdminDogKennelRequest,
  CreateAdminDogKennelResponse,
  DogImportField,
  DogImportIssue,
  DogImportIssueCode,
  DogImportIssueSeverity,
  DogImportIssueValue,
  DogImportPossibleDuplicate,
  DogImportResolution,
  AdminDogImportPreviewRow,
  AdminFinnishKennelClubImportPreviewResponse,
  AdminFinnishKennelClubImportApplyRequest,
  AdminFinnishKennelClubImportApplyResponse,
} from "./admin";
export { DOG_IMPORT_MAX_FILE_BYTES } from "./admin";
export type { HomeStatisticsResponse } from "./home";
export {
  isValidEmailAddress,
  normalizeAndValidateEmailAddress,
  normalizeEmailAddress,
  isValidPasswordLength,
  normalizeAndValidatePassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "./validation";
