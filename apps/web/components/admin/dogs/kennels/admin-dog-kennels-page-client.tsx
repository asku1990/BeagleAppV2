"use client";

import { useMemo, useState, type SubmitEvent } from "react";
import { ListingSectionShell } from "@/components/listing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/hooks/i18n";
import type { MessageKey } from "@/lib/i18n/messages";
import {
  useAdminDogKennelsQuery,
  useCreateAdminDogKennelMutation,
} from "@/queries/admin/dogs/kennels";

const accessErrorKeys: Record<string, MessageKey | undefined> = {
  UNAUTHENTICATED: "admin.dogs.kennels.error.signIn",
  FORBIDDEN: "admin.dogs.kennels.error.forbidden",
};

const createErrorKeys: Record<string, MessageKey | undefined> = {
  ...accessErrorKeys,
  INVALID_KENNEL_NAME: "admin.dogs.kennels.error.name",
  KENNEL_ALREADY_EXISTS: "admin.dogs.kennels.error.duplicate",
};

function getErrorCode(error: unknown): string {
  return error instanceof Error &&
    "errorCode" in error &&
    typeof error.errorCode === "string"
    ? error.errorCode
    : "";
}

export function AdminDogKennelsPageClient() {
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const list = useAdminDogKennelsQuery();
  const create = useCreateAdminDogKennelMutation();
  const items = list.data?.items;
  const sortedItems = useMemo(() => {
    const collator = new Intl.Collator(locale === "sv" ? "sv-SE" : "fi-FI");
    return [...(items ?? [])].sort((a, b) =>
      collator.compare(a.name.trim(), b.name.trim()),
    );
  }, [items, locale]);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorKey(null);
    try {
      await create.mutateAsync({ name });
      setName("");
    } catch (error) {
      setErrorKey(
        createErrorKeys[getErrorCode(error)] ??
          "admin.dogs.kennels.error.create",
      );
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("admin.dogs.kennels.title")}
      </h1>
      <form className="max-w-sm space-y-2" onSubmit={handleSubmit}>
        <label htmlFor="kennel-name" className="block text-sm font-medium">
          {t("admin.dogs.kennels.name")}
        </label>
        <Input
          id="kennel-name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={create.isPending}
          aria-invalid={errorKey !== null}
          aria-describedby={errorKey ? "kennel-name-error" : undefined}
        />
        {errorKey ? (
          <p
            id="kennel-name-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {t(errorKey)}
          </p>
        ) : null}
        <Button type="submit" disabled={list.isPending || create.isPending}>
          {t("admin.dogs.kennels.add")}
        </Button>
      </form>

      <ListingSectionShell title={t("admin.dogs.kennels.list")}>
        {list.isPending ? <p>{t("admin.dogs.kennels.loading")}</p> : null}
        {list.isError ? (
          <p role="alert" className="text-destructive">
            {t(
              accessErrorKeys[getErrorCode(list.error)] ??
                "admin.dogs.kennels.error.list",
            )}
          </p>
        ) : null}
        {list.isSuccess && sortedItems.length === 0 ? (
          <p>{t("admin.dogs.kennels.empty")}</p>
        ) : null}
        {list.isSuccess && sortedItems.length > 0 ? (
          <ul className="divide-y">
            {sortedItems.map(({ id, name }) => (
              <li key={id} className="py-2">
                {name}
              </li>
            ))}
          </ul>
        ) : null}
      </ListingSectionShell>
    </div>
  );
}
