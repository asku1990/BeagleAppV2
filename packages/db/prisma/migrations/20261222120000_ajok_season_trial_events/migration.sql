BEGIN;

ALTER TABLE "TrialEvent"
  ADD COLUMN "kokoKaudenKoeSklId" INTEGER,
  ADD COLUMN "kokoKaudenKoeAvain" TEXT,
  ADD CONSTRAINT "TrialEvent_kokoKaudenKoe_fields" CHECK (
    ("kokoKaudenKoeAvain" IS NULL AND "kokoKaudenKoeSklId" IS NULL)
    OR ("kokoKaudenKoeAvain" IS NOT NULL AND "kokoKaudenKoeSklId" IS NOT NULL
        AND "kokoKaudenKoeSklId" > 0 AND "sklKoeId" IS NULL AND "legacyEventKey" IS NULL)
  );

CREATE UNIQUE INDEX "TrialEvent_kokoKaudenKoeAvain_key" ON "TrialEvent" ("kokoKaudenKoeAvain");
CREATE INDEX "TrialEvent_kokoKaudenKoeSklId_idx" ON "TrialEvent" ("kokoKaudenKoeSklId");

-- Check the final state of both parents when an entry moves. Existing unconverted
-- events (including legacy projections) do not have a season-long event key.
CREATE FUNCTION check_kokokaudenkoe_entries() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  event_ids text[];
  parent record;
  valid boolean;
BEGIN
  IF TG_TABLE_NAME = 'TrialEvent' THEN
    event_ids := ARRAY[NEW.id];
  ELSIF TG_OP = 'INSERT' THEN
    event_ids := ARRAY[NEW."trialEventId"];
  ELSIF TG_OP = 'DELETE' THEN
    event_ids := ARRAY[OLD."trialEventId"];
  ELSE
    event_ids := ARRAY[OLD."trialEventId", NEW."trialEventId"];
  END IF;

  FOR parent IN
    SELECT id, koepaiva, "kokoKaudenKoeAvain" AS identity_key
    FROM "TrialEvent" WHERE id = ANY(event_ids)
    ORDER BY id FOR NO KEY UPDATE
  LOOP
    CONTINUE WHEN parent.identity_key IS NULL;
    SELECT count(*) = 1 AND bool_and(
      koetyyppi = 'KOKOKAUDENKOE'
      AND "yksilointiAvain" = parent.identity_key
      AND parent.identity_key = 'KOKOKAUDENKOE:' || to_char(parent.koepaiva, 'YYYY-MM-DD')
                                || '|REG:' || "rekisterinumeroSnapshot"
    ) INTO valid
    FROM "TrialEntry" WHERE "trialEventId" = parent.id;
    IF valid IS NOT TRUE THEN
      RAISE EXCEPTION 'A season-long trial must have exactly one matching entry'
        USING ERRCODE = '23514', CONSTRAINT = 'TrialEvent_kokoKaudenKoe_entry';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "TrialEvent_check_kokokaudenkoe"
AFTER INSERT OR UPDATE OF "kokoKaudenKoeAvain", koepaiva ON "TrialEvent"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
WHEN (NEW."kokoKaudenKoeAvain" IS NOT NULL)
EXECUTE FUNCTION check_kokokaudenkoe_entries();

CREATE CONSTRAINT TRIGGER "TrialEntry_check_kokokaudenkoe"
AFTER INSERT OR DELETE OR UPDATE OF "trialEventId", "yksilointiAvain",
  "rekisterinumeroSnapshot", koetyyppi ON "TrialEntry"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION check_kokokaudenkoe_entries();

COMMIT;
