import { AdminTrialEntryEditPageClient } from "@/components/admin/trials/admin-trial-entry-edit-page-client";

export default async function AdminTrialEntryEditPage({
  params,
}: {
  params: Promise<{ trialEventId: string; trialEntryId: string }>;
}) {
  const { trialEventId, trialEntryId } = await params;
  return (
    <AdminTrialEntryEditPageClient
      trialEventId={trialEventId}
      trialEntryId={trialEntryId}
    />
  );
}
