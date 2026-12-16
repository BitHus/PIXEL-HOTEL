export const ROOF_WIDTHS = [2, 4, 6, 8] as const;

/** End view of a full gable on Your Land. Each column runs the whole length, including overhang. */
export function roofPlan(width: typeof ROOF_WIDTHS[number], length: number, held: number) {
  const needed = width * length;
  const profile = Array.from({ length: width }, (_, x) => Math.min(x, width - 1 - x));
  return { needed, held, missing: Math.max(0, needed - held), profile };
}
