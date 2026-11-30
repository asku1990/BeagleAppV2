"use client";

import { useMemo, useState, type SubmitEvent } from "react";
import { ListingSectionShell } from "@/components/listing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useI18n } from "@/hooks/i18n";
import {
  getKennelCreateError,
  getKennelListErrorKey,
} from "@/lib/admin/dogs/kennels";
import {
  useAdminDogKennelsQuery,
  useCreateAdminDogKennelMutation,
} from "@/queries/admin/dogs/kennels";

export function AdminDogKennelsPageClient() {
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const list = useAdminDogKennelsQuery();
  const create = useCreateAdminDogKennelMutation();
  const createError = create.isError
    ? getKennelCreateError(create.error)
    : null;
  const hasNameError = createError?.kind === "field";
  const items = list.data?.items;
  const sortedItems = useMemo(() => {
    const collator = new Intl.Collator(locale === "sv" ? "sv-SE" : "fi-FI");
    return [...(items ?? [])].sort((a, b) =>
      collator.compare(a.name.trim(), b.name.trim()),
    );
  }, [items, locale]);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (list.isPending || create.isPending) return;
    create.mutate(
      { name },
      {
        onSuccess: () => {
          setName("");
          toast.success(t("admin.dogs.kennels.create.success"));
        },
        onError: (error) => toast.error(t(getKennelCreateError(error).key)),
      },
    );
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
          aria-invalid={hasNameError}
          aria-describedby={hasNameError ? "kennel-name-error" : undefined}
        />
        {createError ? (
          <p
            id={hasNameError ? "kennel-name-error" : undefined}
            role="alert"
            className="text-sm text-destructive"
          >
            {t(createError.key)}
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
            {t(getKennelListErrorKey(list.error))}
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
