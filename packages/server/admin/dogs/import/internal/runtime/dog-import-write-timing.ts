import type { DogImportWritePhase } from "@beagle/db";

export type DogImportAttemptTiming = {
  attempt: number;
  lastPhase: DogImportWritePhase;
  phaseMs: Partial<Record<DogImportWritePhase, number>>;
};

// Keep one aggregate per phase, even when dog and registration writes alternate.
export function startDogImportWriteTiming(attempt: number) {
  let phase: DogImportWritePhase = "acquireTransaction";
  let started = performance.now();
  const elapsed = new Map<DogImportWritePhase, number>();

  function recordPhase() {
    const now = performance.now();
    elapsed.set(phase, (elapsed.get(phase) ?? 0) + (now - started));
    started = now;
  }

  return {
    enter(next: DogImportWritePhase) {
      recordPhase();
      phase = next;
    },
    finish(): DogImportAttemptTiming {
      recordPhase();
      return {
        attempt,
        lastPhase: phase,
        phaseMs: Object.fromEntries(
          Array.from(elapsed, ([name, ms]) => [name, Math.round(ms)]),
        ),
      };
    },
  };
}
