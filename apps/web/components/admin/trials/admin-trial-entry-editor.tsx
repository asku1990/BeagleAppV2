import React from "react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/hooks/i18n";
import {
  createEmptyEraDraft,
  formatTrialEntrySummary,
  getNextEraNumber,
  getTrialEntryFieldGroups,
  hasIncompleteEras,
  type AdminTrialEntryDraft,
  type ResultCreateFieldSet,
  type TrialEntryCardId,
} from "@/lib/admin/trials";
import { EntryMetaSection } from "./internal/entry-meta-section";
import { EraSection } from "./internal/era-section";
import { LisatiedotWorkspace } from "./internal/lisatiedot-workspace";
import { ResultCreateCard } from "./internal/result-create-card";

type Props = {
  draft: AdminTrialEntryDraft;
  setDraft: React.Dispatch<React.SetStateAction<AdminTrialEntryDraft>>;
  fieldSet: ResultCreateFieldSet;
  openCards: ReadonlySet<TrialEntryCardId>;
  setOpenCards: React.Dispatch<
    React.SetStateAction<ReadonlySet<TrialEntryCardId>>
  >;
  isPending: boolean;
  workspaceResetKey?: number;
  editing?: boolean;
};

export function AdminTrialEntryEditor({
  draft,
  setDraft,
  fieldSet,
  openCards,
  setOpenCards,
  isPending,
  workspaceResetKey,
  editing = false,
}: Props) {
  const { t } = useI18n();

  function addEra() {
    const era = getNextEraNumber(draft.eras);
    setDraft((current) => ({
      ...current,
      eras: [...current.eras, createEmptyEraDraft(era)],
      lisatiedotRows: current.lisatiedotRows.map((row) => ({
        ...row,
        eraValues: { ...row.eraValues, [era]: "" },
      })),
    }));
  }

  function removeEra(era: number) {
    if (era === 1) return;
    if (
      editing &&
      !window.confirm(t("admin.trials.manage.resultEdit.removeEra"))
    )
      return;
    setDraft((current) => ({
      ...current,
      eras: current.eras.filter((item) => item.era !== era),
      lisatiedotRows: current.lisatiedotRows.map((row) => {
        const values = { ...row.eraValues };
        delete values[era];
        return { ...row, eraValues: values };
      }),
    }));
  }

  function toggleCard(id: TrialEntryCardId) {
    setOpenCards((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const displaySummary = (...values: string[]) =>
    formatTrialEntrySummary(values) ||
    t("admin.trials.manage.resultCreate.summary.empty");
  const { entryGroups, eraGroups } = getTrialEntryFieldGroups(
    fieldSet,
    editing,
  );
  const entryProps = {
    entryDraft: draft.entry,
    isPending,
    showHeadings: false,
    onChange: (update: (current: typeof draft.entry) => typeof draft.entry) =>
      setDraft((current) => ({
        ...current,
        entry: update(current.entry),
      })),
  };
  const eraProps = {
    eras: draft.eras,
    isPending,
    onAddEra: addEra,
    onRemoveEra: removeEra,
    onChangeEraField: (
      era: number,
      field: Exclude<keyof (typeof draft.eras)[number], "era">,
      value: string,
    ) =>
      setDraft((current) => ({
        ...current,
        eras: current.eras.map((item) =>
          item.era === era ? { ...item, [field]: value } : item,
        ),
      })),
  };

  return (
    <>
      <ResultCreateCard
        id="result-create-basic"
        title={t("admin.trials.manage.resultCreate.card.basic")}
        summary={displaySummary(
          draft.registrationNo,
          draft.entry.koemaasto,
          draft.entry.omistajaSnapshot,
        )}
        open={openCards.has("basic")}
        onToggle={() => toggleCard("basic")}
      >
        <div className="space-y-5">
          <label className="block space-y-1 text-sm">
            <span>{t("admin.trials.manage.resultCreate.registration")}</span>
            <Input
              value={draft.registrationNo}
              readOnly={editing}
              disabled={isPending}
              onChange={(e) => {
                const registrationNo = e.target.value;
                setDraft((current) => ({ ...current, registrationNo }));
              }}
            />
          </label>
          <EntryMetaSection
            {...entryProps}
            visibleFields={entryGroups.basic}
            yvaLabel={fieldSet.yvaLabels?.entry}
            groups={["basic"]}
          />
        </div>
      </ResultCreateCard>
      <ResultCreateCard
        id="result-create-time"
        title={t("admin.trials.manage.resultCreate.card.time")}
        summary={displaySummary(
          draft.entry.hyvaksytytAjominuutit,
          draft.entry.ajoajanPisteet,
          `${draft.eras.length} ${t("admin.trials.manage.resultCreate.summary.eras")}`,
        )}
        open={openCards.has("time")}
        onToggle={() => toggleCard("time")}
      >
        <div className="space-y-5">
          <EraSection
            {...eraProps}
            showControls={!editing || !hasIncompleteEras(draft.eras)}
            visibleFields={eraGroups.time}
            yvaLabel={fieldSet.yvaLabels?.era}
          />
          <EntryMetaSection
            {...entryProps}
            visibleFields={entryGroups.time}
            yvaLabel={fieldSet.yvaLabels?.entry}
            groups={["merit"]}
          />
        </div>
      </ResultCreateCard>
      <ResultCreateCard
        id="result-create-merit"
        title={t("admin.trials.manage.resultCreate.card.merit")}
        summary={displaySummary(
          draft.entry.haku,
          draft.entry.hauk,
          draft.entry.ansiopisteetYhteensa,
        )}
        open={openCards.has("merit")}
        onToggle={() => toggleCard("merit")}
      >
        <div className="space-y-5">
          <EraSection
            {...eraProps}
            visibleFields={eraGroups.merit}
            yvaLabel={fieldSet.yvaLabels?.era}
            showControls={false}
          />
          <EntryMetaSection
            {...entryProps}
            visibleFields={entryGroups.merit}
            yvaLabel={fieldSet.yvaLabels?.entry}
            groups={["merit", "other"]}
          />
        </div>
      </ResultCreateCard>
      <ResultCreateCard
        id="result-create-loss"
        title={t("admin.trials.manage.resultCreate.card.loss")}
        summary={displaySummary(
          draft.entry.hlo,
          draft.entry.alo,
          draft.entry.tappiopisteetYhteensa,
        )}
        open={openCards.has("loss")}
        onToggle={() => toggleCard("loss")}
      >
        <div className="space-y-5">
          <EraSection
            {...eraProps}
            visibleFields={eraGroups.loss}
            showControls={false}
          />
          <EntryMetaSection
            {...entryProps}
            visibleFields={entryGroups.loss}
            groups={["other"]}
          />
        </div>
      </ResultCreateCard>
      <ResultCreateCard
        id="result-create-result"
        title={t("admin.trials.manage.resultCreate.card.result")}
        summary={displaySummary(
          draft.entry.award,
          draft.entry.points,
          draft.entry.rank,
        )}
        open={openCards.has("result")}
        onToggle={() => toggleCard("result")}
      >
        <div className="space-y-5">
          <EntryMetaSection
            {...entryProps}
            visibleFields={entryGroups.result}
            groups={["result"]}
          />
          {eraGroups.result.size ? (
            <EraSection
              {...eraProps}
              visibleFields={eraGroups.result}
              showControls={false}
            />
          ) : null}
        </div>
      </ResultCreateCard>
      <ResultCreateCard
        id="result-create-judges"
        title={t("admin.trials.manage.resultCreate.card.judges")}
        summary={displaySummary(
          draft.entry.ryhmatuomariNimi,
          draft.entry.palkintotuomariNimi,
          draft.entry.judge,
        )}
        open={openCards.has("judges")}
        onToggle={() => toggleCard("judges")}
      >
        <EntryMetaSection
          {...entryProps}
          visibleFields={entryGroups.judges}
          groups={["judges"]}
        />
      </ResultCreateCard>
      <ResultCreateCard
        id="result-create-additional"
        title={t("admin.trials.manage.resultCreate.card.additional")}
        open={openCards.has("additional")}
        onToggle={() => toggleCard("additional")}
      >
        <LisatiedotWorkspace
          key={workspaceResetKey}
          eras={draft.eras}
          rows={draft.lisatiedotRows}
          isPending={isPending}
          onChangeCell={(koodi, osa, era, value) =>
            setDraft((current) => ({
              ...current,
              lisatiedotRows: current.lisatiedotRows.map((row) =>
                row.koodi === koodi && row.osa === osa
                  ? { ...row, eraValues: { ...row.eraValues, [era]: value } }
                  : row,
              ),
            }))
          }
          onRemoveRow={(koodi, osa) =>
            setDraft((current) => ({
              ...current,
              lisatiedotRows: current.lisatiedotRows.map((row) =>
                row.koodi === koodi && row.osa === osa
                  ? {
                      ...row,
                      eraValues: Object.fromEntries(
                        Object.keys(row.eraValues).map((era) => [era, ""]),
                      ),
                    }
                  : row,
              ),
            }))
          }
        />
      </ResultCreateCard>
    </>
  );
}
