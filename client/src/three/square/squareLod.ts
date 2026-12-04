// SQ3 BUDGET ROOM (docs/PLAN-SQUARE-POLISH.md): the pure picks of the castle square's level of detail. Dolls (sellers, townsfolk, later
// other players) and stall goods FAR from you draw cheaper; the switch has a band (hysteresis) so a doll on the edge never pops back and
// forth. Distances are in cells (world units) on the ground. No three.js, no rules.

/** Beyond this many cells a doll draws its cheap far figure and a stall its capped goods. */
export const FAR_CELLS = 14;
/** Back to the full look only once it is this much nearer again (no popping at the edge). */
export const FAR_HYST = 1.5;
/** A far stall keeps at most this many of its goods (the biggest ones). */
export const FAR_GOODS_CAP = 6;

/** Is a thing far now, given whether it was far a moment ago and its distance (cells)? */
export function farNext(wasFar: boolean, dist: number, far = FAR_CELLS, hyst = FAR_HYST): boolean {
  if (!Number.isFinite(dist)) return true;
  return wasFar ? dist > far - hyst : dist > far;
}

/** Ground distance (cells) between two points. */
export const groundDist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Which goods a far stall keeps: the `cap` biggest by size (a volume or a triangle count), ties by order; the indices come back in
 * their first order. Every piece when there are no more than `cap`. */
export function capGoods(sizes: readonly number[], cap = FAR_GOODS_CAP): number[] {
  const n = Math.max(0, Math.floor(cap));
  if (sizes.length <= n) return sizes.map((_s, i) => i);
  return sizes
    .map((s, i) => ({ s: Number.isFinite(s) ? s : 0, i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, n)
    .map((x) => x.i)
    .sort((a, b) => a - b);
}

/** The ground footprint a caster's shadow can reach, for the tight box cull: the sun stands at offset (-14, +24, +10) from its target
 * (core/stage.ts SUN_OFFSET), so a thing `h` high throws its shadow h * 14 / 24 toward +x and h * 10 / 24 toward -z. A little slack. */
export function shadowReach(h: number): { x: number; z: number } {
  const top = Math.max(0, h);
  return { x: (top * 14) / 24 + 0.5, z: (top * 10) / 24 + 0.5 };
}
