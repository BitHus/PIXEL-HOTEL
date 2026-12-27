// THE WORKSTATIONS AT WORK, the pure curves (room/stationWork3d.ts draws them): time comes in, nothing is a rule, no Math.random.
// 'work' = a batch is on (stove, vat), the table prepares for a cooking stove, you pour (tap); 'poke' = you tapped the piece.

const clamp = (x: number): number => Math.min(1, Math.max(0, x));
export const ease = (x: number): number => { const c = clamp(x); return c * c * (3 - 2 * c); };

/** How long a tapped piece works (s). */
export const POKE_S: Readonly<Record<string, number>> = { sink: 2.6, anvil: 2.3, prep_table: 1.5, brick_oven: 4.5 };
/** The moments (s after the tap) at which the hammer or the cleaver lands, and the pump gives. */
export const POKE_HITS: Readonly<Record<string, readonly number[]>> = { anvil: [0.55, 1.05, 1.55], prep_table: [0.32, 0.64, 0.96], sink: [0.35, 1.05, 1.75] };

/** One step of something that opens (target 1) or shuts (0) in `s` seconds. */
export function toward(k: number, target: 0 | 1, dt: number, s: number, still: boolean): number {
  if (still) return target;
  if (target === k) return k; // arrived: it lies still (it used to step back and forth here, so an open lid trembled)
  return target > k ? Math.min(1, k + dt / s) : Math.max(0, k - dt / s);
}

/** The tool's height (0 = on the work, 1 = lifted) `age` s after the tap: a slow lift, a short fall, a small bounce. */
export function strike(age: number, hits: readonly number[]): number {
  let last = 0;
  for (const [i, h] of hits.entries()) {
    if (age < h) {
      const t = (age - last) / (h - last);
      return t < 0.74 ? ease(t / 0.74) : 1 - ((t - 0.74) / 0.26) ** 2;
    }
    last = h;
    if (i === hits.length - 1) return 0.12 * Math.max(0, Math.sin((age - h) * 16)) * Math.exp(-(age - h) * 7);
  }
  return 0;
}

/** The pump lever: 0 up, 1 pressed down (three full strokes). */
export function pumpStroke(age: number): number {
  const hits = POKE_HITS.sink!;
  if (age >= hits.at(-1)! + 0.35 || age < 0) return 0;
  const t = (age / 0.7) % 1;
  return t < 0.5 ? ease(t / 0.5) : 1 - ease((t - 0.5) / 0.5);
}

/** How much water runs from the pump (0 to 1): it starts at the first full stroke and dies away after the last. */
export function pumpFlow(age: number): number {
  return Math.min(ease((age - 0.25) / 0.12), 1 - ease((age - 2.15) / 0.4));
}

/** A bubble in the stew or the foam: it swells slowly and pops. `slot` staggers them. */
export function swell(t: number, slot: number, period: number): number {
  const p = ((t / period + slot * 0.37) % 1 + 1) % 1;
  return p < 0.8 ? ease(p / 0.8) : p < 0.88 ? 1 + (p - 0.8) * 1.6 : 0;
}

/** A drop under a tap: it grows (0 to 1 = `size`), lets go and has fallen `drop` units; null = nothing hangs there now. */
export function dripAt(t: number, period: number, fall: number): { size: number; drop: number } | null {
  const p = ((t % period) + period) % period;
  const hang = period * 0.6;
  if (p < hang) return { size: 0.25 + 0.75 * ease(p / hang), drop: 0 };
  const d = 4.6 * (p - hang) ** 2;
  return d < fall ? { size: 1, drop: d } : null;
}
