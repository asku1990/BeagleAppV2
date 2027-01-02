"use client";

import React from "react";
import { useRouter } from "next/navigation";
import type {
  AdminTrialEventDetails,
  AdminTrialEventEntry,
} from "@beagle/contracts";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { toast } from "@/components/ui/sonner";
import { useUnsavedTrialEntryGuard } from "@/hooks/admin/trials/manage/use-unsaved-trial-entry-guard";
import { useI18n } from "@/hooks/i18n";
import { formatDateForFinland } from "@/lib/admin/core/date";
import {
  areAdminTrialEntryDraftsEqual,
  createAdminTrialEntryUpdateDraft,
  formatTrialEntryValidationError,
  getAdminTrialEventHref,
  getTrialEntryErrorCard,
  hasIncompleteEras,
  resolveResultCreateFieldSet,
  toUpdateAdminTrialEntryRequest,
  type TrialEntryCardId,
} from "@/lib/admin/trials";
import { AdminMutationError } from "@/queries/admin/mutation-error";
import {
  useAdminTrialEventQuery,
  useUpdateAdminTrialEntryMutation,
} from "@/queries/admin/trials";
import { AdminTrialEntryEditor } from "./admin-trial-entry-editor";

export function AdminTrialEntryEditPageClient({
  trialEventId,
  trialEntryId,
}: {
  trialEventId: string;
  trialEntryId: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const query = useAdminTrialEventQuery({ trialEventId });
  const event = query.data?.event;
  const entry = event?.entries.find((item) => item.trialId === trialEntryId);
  if (query.isLoading)
    return <p>{t("admin.trials.manage.resultCreate.loading")}</p>;
  if (!event || !entry) {
    return (
      <div className="space-y-4">
        <p role="alert">
          {t(
            query.isError
              ? "admin.trials.manage.resultCreate.loadError"
              : "admin.trials.manage.resultEdit.missing",
          )}
        </p>
        <Button
          onClick={() => router.replace(getAdminTrialEventHref(trialEventId))}
        >
          {t("admin.trials.manage.resultCreate.backToWorkspace")}
        </Button>
      </div>
    );
  }
  return <EditForm key={trialEntryId} event={event} entry={entry} />;
}

function EditForm({
  event,
  entry,
}: {
  event: AdminTrialEventDetails;
  entry: AdminTrialEventEntry;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const mutation = useUpdateAdminTrialEntryMutation();
  // Keep the comparison baseline stable across query refetches.
  const [stored] = React.useState(entry);
  const [fieldSet] = React.useState(() =>
    resolveResultCreateFieldSet(event.trialRuleWindowId),
  );
  const [initial] = React.useState(() =>
    createAdminTrialEntryUpdateDraft(stored, fieldSet),
  );
  const [draft, setDraft] = React.useState(initial);
  const [openCards, setOpenCards] = React.useState<
    ReadonlySet<TrialEntryCardId>
  >(new Set(["basic"]));
  const [error, setError] = React.useState<string | null>(null);
  const submitting = React.useRef(false);
  const dirty = !areAdminTrialEntryDraftsEqual(initial, draft);
  const guard = useUnsavedTrialEntryGuard(dirty);
  const back = () => router.replace(getAdminTrialEventHref(event.trialEventId));

  async function save() {
    if (submitting.current || !dirty) return;
    if (
      JSON.stringify(stored) !== JSON.stringify(entry) ||
      fieldSet !== resolveResultCreateFieldSet(event.trialRuleWindowId)
    ) {
      setError(t("admin.trials.manage.resultEdit.changed"));
      return;
    }
    const parsed = toUpdateAdminTrialEntryRequest(
      event.trialEventId,
      stored,
      draft,
    );
    if (!parsed.ok) {
      const card = getTrialEntryErrorCard(fieldSet, parsed);
      setOpenCards((current) => new Set([...current, card]));
      setError(formatTrialEntryValidationError(parsed, t));
      return;
    }
    submitting.current = true;
    setError(null);
    try {
      await mutation.mutateAsync(parsed.request);
      toast.success(t("admin.trials.manage.resultCreate.success"));
      back();
    } catch (cause) {
      submitting.current = false;
      setError(
        t(
          cause instanceof AdminMutationError &&
            cause.errorCode === "TRIAL_ENTRY_CHANGED"
            ? "admin.trials.manage.resultEdit.changed"
            : "admin.trials.manage.resultEdit.updateFailed",
        ),
      );
    }
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">
          {t("admin.trials.manage.resultEdit.title")}
        </h1>
        <p>
          {[
            stored.dogName,
            stored.registrationNo,
            t(`admin.trials.manage.resultEdit.${stored.koetyyppi}`),
          ]
            .filter(Boolean)
            .join(" • ")}
        </p>
        <p className="text-sm text-muted-foreground">
          {formatDateForFinland(event.eventDate)} • {event.eventPlace} •{" "}
          {t(fieldSet.rulePeriodMessageKey)}
        </p>
        {!fieldSet.verified && (
          <p role="alert" className="text-sm text-amber-700">
            {t("admin.trials.manage.resultCreate.ruleWindowWarning")}
          </p>
        )}
        {hasIncompleteEras(initial.eras) && (
          <p role="alert" className="text-sm text-amber-700">
            {t("admin.trials.manage.resultEdit.incomplete")}
          </p>
        )}
      </header>
      <AdminTrialEntryEditor
        editing
        draft={draft}
        setDraft={setDraft}
        fieldSet={fieldSet}
        openCards={openCards}
        setOpenCards={setOpenCards}
        isPending={mutation.isPending}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          disabled={!dirty || mutation.isPending}
          onClick={() => void save()}
        >
          {t("admin.trials.manage.eventModal.save")}
        </Button>
        <Button
          variant="outline"
          disabled={mutation.isPending}
          onClick={() => guard.requestLeave(back)}
        >
          {t("admin.trials.manage.resultCreate.cancel")}
        </Button>
      </div>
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
