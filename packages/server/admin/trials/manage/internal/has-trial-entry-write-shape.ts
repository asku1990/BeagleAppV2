// Check containers before parsing. A missing value must never act as a clear.
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isOptionalText(value: unknown) {
  return value == null || typeof value === "string";
}

export function hasWriteContainerShape(input: unknown): boolean {
  if (!isRecord(input) || !isRecord(input.entry)) return false;
  const entry = input.entry;
  if (
    ![
      entry.koemaasto,
      entry.koemuoto,
      entry.ke,
      entry.lk,
      entry.award,
      entry.rank,
      entry.judge,
      entry.huomautusTeksti,
      entry.ylituomariNumeroSnapshot,
      entry.ryhmatuomariNimi,
      entry.palkintotuomariNimi,
      entry.omistajaSnapshot,
      entry.omistajanKotikuntaSnapshot,
    ].every(isOptionalText)
  )
    return false;
  if (
    !Array.isArray(input.eras) ||
    !input.eras.every(
      (era) =>
        isRecord(era) &&
        isOptionalText(era.alkoi) &&
        isOptionalText(era.huomautusTeksti),
    )
  )
    return false;
  return (
    Array.isArray(input.lisatiedotRows) &&
    input.lisatiedotRows.every(
      (row) =>
        isRecord(row) &&
        typeof row.koodi === "string" &&
        isOptionalText(row.osa) &&
        isOptionalText(row.nimi) &&
        Array.isArray(row.eraValues) &&
        row.eraValues.every(
          (cell: unknown) =>
            isRecord(cell) &&
            (cell.arvo === null || typeof cell.arvo === "string") &&
            (cell.metadata === undefined ||
              (isRecord(cell.metadata) &&
                (cell.metadata.nimi === null ||
                  typeof cell.metadata.nimi === "string") &&
                (cell.metadata.jarjestys === null ||
                  typeof cell.metadata.jarjestys === "number"))),
        ),
    )
  );
}
