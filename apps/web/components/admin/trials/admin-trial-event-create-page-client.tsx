"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { prepareAdminTrialAction } from "@/app/actions/admin/trials/manage";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { useUnsavedTrialEntryGuard } from "@/hooks/admin/trials/manage/use-unsaved-trial-entry-guard";
import { useI18n } from "@/hooks/i18n";
import {
  getAdminTrialEventHref,
  getAdminTrialsHref,
  parseTrialEventDraft,
  prepareFirstResult,
  resolveResultCreateFieldSet,
  type PreparedTrial,
} from "@/lib/admin/trials";
import { ResultCreateForm } from "./admin-trial-entry-create-page-client";
import { createEmptyTrialEventDraft } from "./admin-trial-event-edit-dialog-helpers";
import { AdminTrialEventFormFields } from "./admin-trial-event-form-fields";

export function AdminTrialEventCreatePageClient({
  initialEventDate,
}: {
  initialEventDate: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const initial = {
    ...createEmptyTrialEventDraft(),
    eventDate: initialEventDate,
  };
  const [draft, setDraft] = useState(initial);
  const [koetyyppi, setType] = useState<PreparedTrial["koetyyppi"]>("NORMAL");
  const [previous, setPrevious] = useState<PreparedTrial | null>(null);
  const [result, setResult] = useState<PreparedTrial | null>(null);
  const [change, setChange] = useState<PreparedTrial | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const checking = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const season = koetyyppi === "KOKOKAUDENKOE";
  const guard = useUnsavedTrialEntryGuard(
    !result &&
      (!!previous ||
        season ||
        JSON.stringify(draft) !== JSON.stringify(initial)),
  );
  useEffect(() => {
    errorRef.current?.focus();
  }, [error]);

  function clearError() {
    setError(null);
    setExistingId(null);
  }

  async function next() {
    if (checking.current) return;
    clearError();
    const parsed = parseTrialEventDraft(draft);
    if (parsed.error) return setError(t(parsed.error));
    const request = { koetyyppi, event: parsed.event };
    checking.current = true;
    setPending(true);
    try {
      const response = await prepareAdminTrialAction(request);
      if (!response.data) {
        const { errorCode } = response;
        if (errorCode === "UNAUTHENTICATED" || errorCode === "FORBIDDEN")
          return router.refresh();
        return setError(
          t(
            errorCode === "INVALID_EVENT_DATE"
              ? "admin.trials.manage.eventModal.validation.invalidDate"
              : "admin.trials.manage.create.error",
          ),
        );
      }
      const { data } = response;
      if (data.existingTrialEventId) {
        setExistingId(data.existingTrialEventId);
        return setError(t("admin.trials.manage.create.conflict"));
      }
      const prepared = prepareFirstResult(
        request,
        data.trialRuleWindowId,
        previous,
      );
      if (
        previous &&
        resolveResultCreateFieldSet(previous.trialRuleWindowId).id !==
          resolveResultCreateFieldSet(data.trialRuleWindowId).id
      )
        setChange(prepared);
      else setResult(prepared);
    } catch {
      setError(t("admin.trials.manage.create.error"));
    } finally {
      checking.current = false;
      setPending(false);
    }
  }

  if (result)
    return (
      <ResultCreateForm
        creation={result}
        onBack={(draft, code) => {
          setPrevious({ ...result, draft });
          setResult(null);
          if (code === "TRIAL_RULE_WINDOW_CHANGED") {
            setError(t("admin.trials.manage.create.rulesChanged"));
          } else if (code === "SKL_KOE_ID_CONFLICT") {
            setError(t("admin.trials.manage.create.conflict"));
            setPending(true);
            void prepareAdminTrialAction({ koetyyppi, event: result.event })
              .then(({ data }) =>
                setExistingId(data?.existingTrialEventId ?? null),
              )
              .catch(() => setExistingId(null))
              .finally(() => setPending(false));
          }
        }}
      />
    );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("admin.trials.manage.create.title")}
      </h1>
      <Card>
        <CardContent className="p-5">
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void next();
            }}
          >
            <h2 className="text-lg font-semibold">
              {t("admin.trials.manage.create.description")}
            </h2>
            {error && (
              <div
                role="alert"
                ref={errorRef}
                tabIndex={-1}
                className="text-sm text-destructive"
              >
                {error}{" "}
                {existingId && (
                  <Link
                    className="underline"
                    href={getAdminTrialEventHref(existingId)}
                  >
                    {t("admin.trials.manage.create.open")}
                  </Link>
                )}
              </div>
            )}
            <fieldset disabled={pending} className="space-y-2">
              <legend className="text-sm font-medium">
                {t("admin.trials.manage.create.type")}
              </legend>
              <div className="flex flex-wrap gap-4">
                {(["NORMAL", "KOKOKAUDENKOE"] as const).map((type) => (
                  <label key={type} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="koetyyppi"
                      value={type}
                      checked={type === koetyyppi}
                      onChange={() => {
                        setType(type);
                        clearError();
                      }}
                    />
                    {t(`admin.trials.manage.resultEdit.${type}`)}
                  </label>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                {t(
                  season
                    ? "admin.trials.manage.create.seasonHelp"
                    : "admin.trials.manage.create.normalHelp",
                )}
              </p>
            </fieldset>
            <AdminTrialEventFormFields
              draft={draft}
              disabled={pending}
              season={season}
              onChange={(value) => {
                setDraft(value);
                clearError();
              }}
              requireSklKoeId
            />
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  guard.requestLeave(() => router.replace(getAdminTrialsHref()))
                }
              >
                {t("admin.trials.manage.create.cancel")}
              </Button>
              <Button type="submit" disabled={pending}>
                {pending
                  ? t("admin.trials.manage.create.saving")
                  : t("admin.trials.manage.create.next")}{" "}
                →
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      {change && (
        <ConfirmModal
          open
          title={t("admin.trials.manage.create.switch")}
          description={t(
            resolveResultCreateFieldSet(change.trialRuleWindowId).verified
              ? "admin.trials.manage.create.switchCurrent"
              : "admin.trials.manage.create.switchLegacy",
          )}
          confirmLabel={t("admin.trials.manage.create.next")}
          cancelLabel={t("admin.trials.manage.create.cancel")}
          onConfirm={() => {
            setResult(change);
            setChange(null);
          }}
          onCancel={() => {
            if (previous)
              setDraft({ ...draft, eventDate: previous.event.eventDate });
            setChange(null);
          }}
        />
      )}
      <ConfirmModal
        open={guard.isConfirmingLeave}
        title={t("admin.trials.manage.resultCreate.unsaved.title")}
        description={t("admin.trials.manage.resultCreate.unsaved.body")}
        confirmLabel={t("admin.trials.manage.resultCreate.unsaved.confirm")}
        cancelLabel={t("admin.trials.manage.resultCreate.unsaved.cancel")}
        confirmVariant="default"
        onConfirm={guard.confirmLeave}
        onCancel={guard.cancelLeave}
      />
    </div>
  );
}
