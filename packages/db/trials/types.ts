export type BeagleTrialSearchSortDb = "date-desc" | "date-asc";

export type BeagleTrialSearchWeatherSummaryDb =
  | { kind: "none" }
  | { kind: "single"; value: string }
  | { kind: "varied" };

export type BeagleTrialSearchRequestDb = {
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  pageSize?: number;
  sort?: BeagleTrialSearchSortDb;
};

export type BeagleTrialSearchRowDb = {
  trialEventId: string;
  trialRuleWindowId: string | null;
  trialEntryIds: string[];
  eventDate: Date;
  eventPlace: string;
  judge: string | null;
  dogCount: number;
  weather: BeagleTrialSearchWeatherSummaryDb;
  average: number | null;
};

export type BeagleTrialSearchResponseDb = {
  availableEventDates: Date[];
  total: number;
  totalPages: number;
  page: number;
  items: BeagleTrialSearchRowDb[];
};

export type BeagleTrialAwardSummaryRowDb = {
  trialType: "normal" | "long";
  first: number;
  second: number;
  third: number;
  noPrize: number;
  withdrew: number;
  excluded: number;
  total: number;
  firstDate: Date | null;
  lastDate: Date | null;
};

export type BeagleTrialSearchSummaryDb = {
  trialCount: number;
  entryCount: number;
  awarded: number;
  first: number;
  second: number;
  third: number;
  noPrize: number;
  withdrew: number;
  excluded: number;
};

export type BeagleTrialDetailsRequestDb = {
  trialEventId: string;
};

export type BeagleTrialDetailsRowDb = {
  id: string;
  trialRuleWindowId: string | null;
  dogId: string | null;
  registrationNo: string;
  name: string;
  sex: "U" | "N" | "-";
  weather: string | null;
  award: string | null;
  huomautus: "LUOPUI" | "SULJETTU" | "KESKEYTETTY" | null;
  classCode: string | null;
  koetyyppi: "NORMAL" | "KOKOKAUDENKOE" | "PITKAKOE";
  rank: string | null;
  points: number | null;
  judge: string | null;
  haku: number | null;
  hauk: number | null;
  yva: number | null;
  hlo: number | null;
  alo: number | null;
  tja: number | null;
  pin: number | null;
};

export type BeagleTrialDetailsResponseDb = {
  trialEventId: string;
  eventDate: Date;
  eventPlace: string;
  judge: string | null;
  dogCount: number;
  items: BeagleTrialDetailsRowDb[];
};

export type BeagleTrialDogRowDb = {
  id: string;
  trialEventId: string;
  trialRuleWindowId: string | null;
  place: string;
  date: Date;
  weather: string | null;
  koetyyppi: "NORMAL" | "KOKOKAUDENKOE" | "PITKAKOE";
  classCode: string | null;
  rank: string | null;
  koiriaLuokassa: number | null;
  points: number | null;
  award: string | null;
  huomautus: "LUOPUI" | "SULJETTU" | "KESKEYTETTY" | null;
  judge: string | null;
  haku: number | null;
  hauk: number | null;
  yva: number | null;
  hlo: number | null;
  alo: number | null;
  tja: number | null;
  pin: number | null;
  eras?: BeagleTrialDogEraRowDb[];
};

export type BeagleTrialDogEraRowDb = {
  era: number;
  alkoi: string | null;
  hakumin: number | null;
  ajomin: number | null;
  haku: number | null;
  hauk: number | null;
  yva: number | null;
  hlo: number | null;
  alo: number | null;
  tja: number | null;
  pin: number | null;
  huomautusTeksti: string | null;
};

export type BeagleTrialDogSummarySourceRowDb = {
  pa: string | null;
  huomautus: "LUOPUI" | "SULJETTU" | "KESKEYTETTY" | null;
  piste: number | null;
  haku: number | null;
  hauk: number | null;
  yva: number | null;
  hlo: number | null;
  alo: number | null;
  pin: number | null;
  trialRuleWindowId: string | null;
};

type TrialSummaryNote = NonNullable<
  BeagleTrialDogSummarySourceRowDb["huomautus"]
>;

export type BeagleTrialSummaryOutcomesDb = {
  withdrawalOrExclusionPrizeCodes: readonly [string, ...string[]];
  withdrawalOrExclusionNotes: readonly [
    TrialSummaryNote,
    ...TrialSummaryNote[],
  ];
  interruptedNote: TrialSummaryNote;
};

export type BeagleTrialDogSummaryGroupKeyDb =
  | "allTrials"
  | "drivenTrials"
  | "noPrize"
  | "prizePlacements"
  | "interrupted";

export type BeagleTrialDogSummaryAggregateDb = {
  groupKey: BeagleTrialDogSummaryGroupKeyDb;
  count: number;
  points: number | null;
  haku: number | null;
  hauk: number | null;
  yva: number | null;
  hlo: number | null;
  alo: number | null;
  mi: number | null;
  pmi: number | null;
};

export type BeagleTrialDogSummarySourceDb = {
  dogRows: BeagleTrialDogSummarySourceRowDb[];
  breedSummaries: BeagleTrialDogSummaryAggregateDb[];
};
