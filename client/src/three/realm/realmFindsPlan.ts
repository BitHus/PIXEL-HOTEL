// LW3 DAILY WILD FINDS, the PURE part of the 3D look (docs/PLAN-LIVELY-WORLDS-4DEC.md LW3; rule: shared/src/realm/dailyFinds.ts). Each find
// kind is a handful of box PARTS (one unit box geometry, instanced: ONE draw call for every find on the land), plus one floating SPARKLE
// above it so it reads from 9 blocks away. Also: the gentle motion (bob, twinkle; reduced motion = none), the tap pick on screen, the found
// line and when to ask the API again. No THREE here (tested in realmFindsPlan.test.ts); realmFinds3d.ts draws.
import type { FindKind, PaletteName } from '@pixel-hotel/shared';

/** One box of a find model: palette colour, bottom-centre offset from the block top's middle (blocks), size, turn about y / z (rad). */
export interface FindPart {
  pal: PaletteName;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
  rz: number;
  /** The sparkle: twinkles (scale) and spins; drawn brighter. */
  spark?: boolean;
}

const part = (pal: PaletteName, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rz = 0, spark = false): FindPart => ({
  pal, x, y, z, sx, sy, sz, ry, rz, ...(spark ? { spark: true } : {}),
});

/** Height of the floating sparkle over the block top (blocks). */
export const SPARK_Y = 0.72;
/** The two crossed bars of the sparkle (same for every kind: one look for "something to find here"). */
const SPARKLE: FindPart[] = [part('butter', 0, SPARK_Y, 0, 0.3, 0.06, 0.06, Math.PI / 4, 0, true), part('white', 0, SPARK_Y - 0.12, 0, 0.06, 0.3, 0.06, Math.PI / 4, 0, true)];

/** The models: chunky boxes in the realm's family look (warm woods, Endesga only). */
export const FIND_MODELS: Record<FindKind, readonly FindPart[]> = {
  // A freshly dug spot with something glinting in it.
  glint: [
    part('walnut', 0, 0, 0, 0.56, 0.07, 0.48, 0.2),
    part('oak', -0.04, 0.07, 0.02, 0.34, 0.06, 0.28, 0.5),
    part('gold', 0.06, 0.1, -0.02, 0.13, 0.13, 0.13, Math.PI / 4, 0.4),
    ...SPARKLE,
  ],
  // A small crate washed up, tilted in the sand, a strand of weed on it.
  crate: [
    part('oak', 0, 0, 0, 0.46, 0.36, 0.4, 0.35, 0.12),
    part('walnut', 0, 0.06, 0, 0.48, 0.06, 0.42, 0.35, 0.12),
    part('walnut', 0, 0.26, 0, 0.48, 0.06, 0.42, 0.35, 0.12),
    part('sand', 0, 0.36, 0, 0.4, 0.04, 0.34, 0.35, 0.12),
    part('green', 0.18, 0.2, 0.1, 0.06, 0.22, 0.06, 0.35, -0.3),
    ...SPARKLE,
  ],
  // A twig nest with eggs.
  nest: [
    part('oak', 0, 0, 0, 0.3, 0.04, 0.3),
    part('walnut', 0, 0, -0.16, 0.42, 0.1, 0.1),
    part('walnut', 0, 0, 0.16, 0.42, 0.1, 0.1),
    part('walnut', -0.16, 0, 0, 0.1, 0.1, 0.42),
    part('walnut', 0.16, 0, 0, 0.1, 0.1, 0.42),
    part('cream', -0.05, 0.04, 0.02, 0.1, 0.13, 0.1, 0.3),
    part('sky', 0.06, 0.04, -0.03, 0.1, 0.12, 0.1, 0.8),
    ...SPARKLE,
  ],
};

/** The most parts any model has (the instance buffer is sized by it). */
export const FIND_PARTS_MAX = Math.max(...Object.values(FIND_MODELS).map((m) => m.length));
/** Triangles of the unit box every part uses. */
export const BOX_TRIS = 12;
/** LW3's share of the +6 calls / +2,500 tris life layer: ONE instanced mesh, at most 6 finds drawn. */
export const FINDS_BUDGET = { calls: 1, tris: 700, finds: 6 } as const;
export const findsTris = (n: number): number => Math.min(n, FINDS_BUDGET.finds) * FIND_PARTS_MAX * BOX_TRIS;

/** The motion at clock t (s): the model bobs a hair, the sparkle twinkles and turns. `still` (reduced motion) = all rest. */
export function findPose(t: number, phase: number, still: boolean): { bob: number; spark: number; spin: number } {
  if (still) return { bob: 0, spark: 1, spin: 0 };
  const s = Math.sin(t * 2.2 + phase);
  return { bob: 0.025 * (0.5 + 0.5 * Math.sin(t * 1.3 + phase)), spark: 0.75 + 0.35 * Math.max(0, s), spin: t * 1.4 + phase };
}

/** A stable phase per spot id (finds next to each other never twinkle in step). */
export function findPhase(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return (h % 1000) / 1000 * Math.PI * 2;
}

/** A press within this many CSS px of a find's middle on screen takes it (the finger rule is 28; the model is small). */
export const FIND_TAP_PX = 34;

/** The nearest shown find to the press within `radius` px, or -1 (hidden ones: shown false). */
export function pickFindOnScreen(points: readonly { x: number; y: number; shown: boolean }[], at: { x: number; y: number }, radius = FIND_TAP_PX): number {
  let best = -1;
  let bestD = radius;
  points.forEach((p, i) => {
    if (!p.shown) return;
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** The toast after a dig: "Washed-up crate: +2 Wood, +1 Cloth." and, on a decor find, "... and a Lantern to show!". */
export function foundLine(name: string, items: Readonly<Record<string, number | undefined>>, itemName: (id: string) => string, decorName: string | null): string {
  const parts = Object.entries(items)
    .filter(([, q]) => (q ?? 0) > 0)
    .map(([id, q]) => `+${q} ${itemName(id)}`);
  const haul = parts.length > 0 ? `${name}: ${parts.join(', ')}` : name;
  return decorName ? `${haul}, and a ${decorName} to show!` : `${haul}.`;
}

/** How often the shown finds are asked for again while in the realm (the API answers fast; the day change is caught too). */
export const FINDS_POLL_MS = 60_000;

/** True when the finds must be asked for again: the poll time passed, or the UTC day (API clock) changed since the last ask. */
export function findsDue(lastPollMs: number, nowMs: number, lastDay: number, day: number): boolean {
  return day !== lastDay || nowMs - lastPollMs >= FINDS_POLL_MS;
}

/** The words for a refused dig (null = say nothing). */
export function findRefusal(problem: string): string | null {
  if (problem === 'reach') return 'Walk up to it to dig it up.';
  if (problem === 'no_plant') return 'Nothing left to dig here today.';
  return null;
}
