// G3 GEM FIELD (vault Art direction 'Gem-uiterlijk en vlucht', owner 21 Dec 'GEM FLIGHT CLARIFIED'): pure numbers and the merge rule for
// gems lying in a scene (crypt, mine). Display only: the run rule keeps every piece as it is; a merged stone is just the sum of the
// pieces still lying there, re-split greedily (gemStacks) into at most MERGE_PIECES_MAX stones. No three.js, no clock: time comes in.
import { gemStacks } from '@pixel-hotel/shared';

export const GEM_FIELD = {
  /** Phase 1: the small arc a new gem makes onto its spot (s, world units). */
  arcS: 0.14,
  arcH: 0.22,
  /** Phase 1: the bounce after the touch (s): flat 0.85, tall 1.10, back to 1; one white flash at the touch (s). */
  bounceS: 0.12,
  flashS: 0.08,
  /** Phase 3: lying gems at least this long (s) within this distance (cells) merge. */
  settleS: 0.25,
  radius: 1.0,
  /** Phase 3: stones per merged group at most; pull to the middle (s) and the pop of the new stone (s). */
  piecesMax: 3,
  pullS: 0.14,
  popS: 0.16,
  /** Hard cap of lying stones per scene (low quality: lowCap): past it the nearest groups merge whatever the distance. */
  cap: 12,
  lowCap: 6,
  /** Phase 4: a crown stone (100 and up) flies this long (s; the others FLY_IN_S) and trails three copies instead of two. */
  crownFlyS: 0.36,
  /** Phase 4 trail: the copies' opacity, and how far behind each one flies (share of the flight). */
  trail: [0.5, 0.25] as readonly number[],
  crownTrail: [0.5, 0.33, 0.17] as readonly number[],
  trailGap: 0.07,
  /** Phase 5: the pickup ring around the avatar (s, from / to radius in cells). */
  ringS: 0.16,
  ringFrom: 0.2,
  ringTo: 0.5,
} as const;

/** Phase 1 bounce, k = 0..1 of GEM_FIELD.bounceS: the gem's height factor (0.85 flat at the touch, 1.10 tall, back to 1, ease-out). */
export function landSquash(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  if (c >= 1) return 1;
  if (c < 0.35) return 0.85 + (1.1 - 0.85) * (c / 0.35);
  const e = (c - 0.35) / 0.65;
  return 1.1 - 0.1 * (1 - (1 - e) ** 2);
}

/** Phase 1 arc, k = 0..1 of GEM_FIELD.arcS: the lift over the spot (0 at both ends). */
export const arcLift = (k: number): number => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * GEM_FIELD.arcH;

/** Phase 3 pop of the merged stone, k = 0..1 of GEM_FIELD.popS: 0.6 -> 1.15 -> 1 (overshoot), 1 after. */
export function mergePop(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  if (c >= 1) return 1;
  if (c < 0.6) return 0.6 + 0.55 * (1 - (1 - c / 0.6) ** 2);
  return 1.15 - 0.15 * ((c - 0.6) / 0.4);
}

/** Phase 5 ring, k = 0..1 of GEM_FIELD.ringS: its radius (ease-out) and its brightness (fades to 0). */
export function ringAt(k: number): { r: number; a: number } {
  const c = Math.min(1, Math.max(0, k));
  const e = 1 - (1 - c) ** 3;
  return { r: GEM_FIELD.ringFrom + (GEM_FIELD.ringTo - GEM_FIELD.ringFrom) * e, a: 1 - c };
}

/** The stones a merged group of worth `sum` shows (greedy, largest first, at most GEM_FIELD.piecesMax; the last carries the rest). */
export const mergedPieces = (sum: number): number[] => gemStacks(Math.floor(sum), GEM_FIELD.piecesMax).map((p) => p.value);

/** Stones a group draws: a lone gem 1, a merged group its greedy split. */
const piecesOf = (sum: number, members: number): number => (members <= 1 ? 1 : mergedPieces(sum).length);

/**
 * Phase 3 merge rule: the settled gems `pts` (x, z in cells, value) grouped by single link within `radius`; then, while the stones drawn
 * (these groups + `others` lying gems that cannot merge yet) pass `cap`, the two groups with the nearest middles merge whatever the
 * distance. Returns the groups as index lists into `pts` (every index exactly once).
 */
export function clusterGems(pts: readonly { x: number; z: number; value: number }[], radius: number, cap: number, others = 0): number[][] {
  const n = pts.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  const r2 = radius * radius;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = pts[i]!.x - pts[j]!.x;
      const dz = pts[i]!.z - pts[j]!.z;
      if (dx * dx + dz * dz <= r2) parent[find(i)] = find(j);
    }
  }
  const byRoot = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const g = byRoot.get(r);
    if (g) g.push(i);
    else byRoot.set(r, [i]);
  }
  const groups = [...byRoot.values()];
  const sumOf = (g: number[]): number => g.reduce((s, i) => s + pts[i]!.value, 0);
  const mid = (g: number[]): { x: number; z: number } => ({
    x: g.reduce((s, i) => s + pts[i]!.x, 0) / g.length,
    z: g.reduce((s, i) => s + pts[i]!.z, 0) / g.length,
  });
  const drawn = (): number => others + groups.reduce((s, g) => s + piecesOf(sumOf(g), g.length), 0);
  while (groups.length > 1 && drawn() > cap) {
    let best = [0, 1];
    let bestD = Infinity;
    const mids = groups.map(mid);
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const d = (mids[i]!.x - mids[j]!.x) ** 2 + (mids[i]!.z - mids[j]!.z) ** 2;
        if (d < bestD) {
          bestD = d;
          best = [i, j];
        }
      }
    }
    const [a, b] = best as [number, number];
    groups[a]!.push(...groups[b]!);
    groups.splice(b, 1);
  }
  return groups;
}
