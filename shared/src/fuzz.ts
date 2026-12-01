// Deterministic fuzzing (docs/REVIEW-CODE-HEALTH.md section 4): every fast-check run uses ONE fixed seed, so a failure
// reproduces on every machine. Set FUZZ_RUNS=300 (or more) to search wider by hand; the default is small and fast.
export const FUZZ_SEED = 20261201;

/** Parameters for fc.assert: the fixed seed and numRuns (default `runs`, override with the FUZZ_RUNS env variable). */
export function fuzzParams(runs: number): { seed: number; numRuns: number } {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  const env = Number(g.process?.env?.FUZZ_RUNS);
  return { seed: FUZZ_SEED, numRuns: Number.isFinite(env) && env > 0 ? Math.floor(env) : runs };
}
