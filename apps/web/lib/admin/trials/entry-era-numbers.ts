// Keep historical gaps intact; only complete sequences can be resized.
type NumberedEra = { era: number };

export function hasIncompleteEras(eras: readonly NumberedEra[]) {
  const numbers = eras.map(({ era }) => era).sort((a, b) => a - b);
  return !numbers.length || numbers.some((era, index) => era !== index + 1);
}
