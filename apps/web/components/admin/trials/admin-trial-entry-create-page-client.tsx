"use client";

import React from "react";
import type { AdminTrialEntryValidationIssue } from "@beagle/contracts";
import { useRouter } from "next/navigation";
import { AdminMutationError } from "@/queries/admin/mutation-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { toast } from "@/components/ui/sonner";
import { useI18n } from "@/hooks/i18n";
import { useUnsavedTrialEntryGuard } from "@/hooks/admin/trials/manage/use-unsaved-trial-entry-guard";
import { formatDateForFinland } from "@/lib/admin/core/date";
import {
  areAdminTrialEntryCreateDraftsEqual,
  createAdminTrialEntryCreateDraft,
  getAdminTrialEventHref,
  getAdminTrialsHref,
  resolveResultCreateFieldSet,
  toCreateAdminTrialEntryRequest,
  type TrialEntryCardId,
} from "@/lib/admin/trials";
import {
  useAdminTrialEventQuery,
  useCreateAdminTrialEntryMutation,
} from "@/queries/admin/trials";
import { AdminTrialEntryEditor } from "./admin-trial-entry-editor";

type SaveIntent = "another" | "finish";

export function AdminTrialEntryCreatePageClient({
  trialEventId,
}: {
  trialEventId: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const eventQuery = useAdminTrialEventQuery({ trialEventId });
  const event = eventQuery.data?.event;

  if (eventQuery.isLoading)
    return <p>{t("admin.trials.manage.resultCreate.loading")}</p>;
  if (eventQuery.isError || !event) {
    const missing = eventQuery.error?.errorCode === "TRIAL_EVENT_NOT_FOUND";
    return (
      <StateCard
        message={t(
          missing
            ? "admin.trials.manage.resultCreate.eventNotFound"
            : "admin.trials.manage.resultCreate.loadError",
        )}
        action={
          missing
            ? () => router.replace(getAdminTrialsHref())
            : () => void eventQuery.refetch()
        }
        actionLabel={t(
          missing
            ? "admin.trials.manage.resultCreate.backToList"
            : "admin.trials.manage.workspace.retry",
        )}
      />
    );
  }
  if (event.sklKoeId === null) {
    return (
      <StateCard
        message={t("admin.trials.manage.resultCreate.missingSklId")}
        action={() => router.replace(getAdminTrialEventHref(trialEventId))}
        actionLabel={t("admin.trials.manage.resultCreate.backToWorkspace")}
      />
    );
  }
  return (
    <ResultCreateForm
      key={`${event.trialEventId}:${event.ylituomari ?? ""}:${event.ylituomariNumero ?? ""}`}
      event={event}
    />
  );
}

function StateCard({
  message,
  action,
  actionLabel,
}: {
  message: string;
  action: () => void;
  actionLabel: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <p className="text-sm text-muted-foreground">{message}</p>
        <Button variant="outline" onClick={action}>
          {actionLabel}
        </Button>
      </CardContent>
    </Card>
  );
}

function ResultCreateForm({
  event,
}: {
  event: NonNullable<
    ReturnType<typeof useAdminTrialEventQuery>["data"]
  >["event"];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const mutation = useCreateAdminTrialEntryMutation();
  const fieldSet = React.useMemo(
    () => resolveResultCreateFieldSet(event.trialRuleWindowId),
    [event.trialRuleWindowId],
  );
  const initial = React.useMemo(
    () => createAdminTrialEntryCreateDraft(event, fieldSet),
    [event, fieldSet],
  );
  const [draft, setDraft] = React.useState(initial);
  const [openCards, setOpenCards] = React.useState<
    ReadonlySet<TrialEntryCardId>
  >(new Set(["basic"]));
  const [workspaceResetKey, setWorkspaceResetKey] = React.useState(0);
  const [errorText, setErrorText] = React.useState<string | null>(null);
  const submittingRef = React.useRef(false);
  const dirty = !areAdminTrialEntryCreateDraftsEqual(initial, draft);
  const guard = useUnsavedTrialEntryGuard(dirty);
  const workspaceHref = getAdminTrialEventHref(event.trialEventId);

  async function submit(intent: SaveIntent) {
    if (submittingRef.current || mutation.isPending) return;
    setErrorText(null);
    const parsed = toCreateAdminTrialEntryRequest(event.trialEventId, draft);
    if (!parsed.ok) {
      setOpenCards(
        (current) =>
          new Set([
            ...current,
            parsed.section === "registration"
              ? "basic"
              : parsed.section === "eras"
                ? "time"
                : "result",
          ]),
      );
      setErrorText(
        t(
          `admin.trials.manage.resultCreate.validation.${parsed.section}` as never,
        ),
      );
      return;
    }
    submittingRef.current = true;
    try {
      await mutation.mutateAsync(parsed.request);
      toast.success(t("admin.trials.manage.resultCreate.success"));
      if (intent === "another") {
        setDraft(createAdminTrialEntryCreateDraft(event, fieldSet));
        setOpenCards(new Set(["basic"]));
        setWorkspaceResetKey((current) => current + 1);
      } else router.replace(workspaceHref);
    } catch (error) {
      const code =
        error instanceof AdminMutationError ? error.errorCode : undefined;
      if (code === "UNAUTHENTICATED" || code === "FORBIDDEN") {
        router.refresh();
        return;
      }
      const map: Record<string, string> = {
        INVALID_REGISTRATION_NUMBER: "registration",
        TRIAL_ENTRY_REGISTRATION_CONFLICT: "conflict",
        INVALID_TRIAL_ENTRY: "entry",
        INVALID_TRIAL_ERAS: "eras",
        INVALID_TRIAL_ADDITIONAL_INFO: "additionalInfo",
        TRIAL_EVENT_NOT_FOUND: "eventNotFound",
        TRIAL_EVENT_MISSING_SKL_ID: "missingSklId",
      };
      const issue =
        error instanceof AdminMutationError
          ? (error.details as AdminTrialEntryValidationIssue | undefined)
          : undefined;
      if (issue?.area === "additional_info" && issue.koodi) {
        setOpenCards((current) => new Set([...current, "additional"]));
        const row = `${issue.koodi}${issue.osa ? issue.osa : ""}`;
        const issueKey =
          issue.reason === "invalid_lisatieto_order"
            ? "admin.trials.manage.resultCreate.error.additionalInfoOrder"
            : "admin.trials.manage.resultCreate.error.additionalInfoRow";
        setErrorText(`${t(issueKey)}: ${row}.`);
      } else {
        const errorCard: Partial<Record<string, TrialEntryCardId>> = {
          INVALID_REGISTRATION_NUMBER: "basic",
          TRIAL_ENTRY_REGISTRATION_CONFLICT: "basic",
          INVALID_TRIAL_ENTRY: "result",
          INVALID_TRIAL_ERAS: "time",
          INVALID_TRIAL_ADDITIONAL_INFO: "additional",
        };
        const card = code && errorCard[code];
        if (card) setOpenCards((current) => new Set([...current, card]));
        setErrorText(
          t(
            `admin.trials.manage.resultCreate.error.${map[code ?? ""] ?? "generic"}` as never,
          ),
        );
      }
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">
          {t("admin.trials.manage.resultCreate.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {formatDateForFinland(event.eventDate)} • {event.eventPlace} • SKL{" "}
          {event.sklKoeId}
        </p>
        <p className="text-sm text-muted-foreground">
          {t(fieldSet.rulePeriodMessageKey)}
        </p>
        {!fieldSet.verified ? (
          <p className="text-sm text-amber-700" role="alert">
            {t("admin.trials.manage.resultCreate.ruleWindowWarning")}
          </p>
        ) : null}
      </div>
      {errorText ? (
        <p
          className="text-sm text-destructive"
          role="alert"
          aria-live="assertive"
        >
          {errorText}
        </p>
      ) : null}
      <AdminTrialEntryEditor
        workspaceResetKey={workspaceResetKey}
        draft={draft}
        setDraft={setDraft}
        fieldSet={fieldSet}
        openCards={openCards}
        setOpenCards={setOpenCards}
        isPending={mutation.isPending}
      />
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={mutation.isPending}
              onClick={() => void submit("another")}
            >
              {t("admin.trials.manage.resultCreate.saveAnother")}
            </Button>
            <Button
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => void submit("finish")}
            >
              {t("admin.trials.manage.resultCreate.saveFinish")}
            </Button>
            <Button
              variant="ghost"
              disabled={mutation.isPending}
              onClick={() =>
                guard.requestLeave(() => router.replace(workspaceHref))
              }
            >
              {t("admin.trials.manage.resultCreate.cancel")}
            </Button>
          </div>
        </CardContent>
      </Card>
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
