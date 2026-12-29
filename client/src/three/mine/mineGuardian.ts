// GP3-8 3D side of the cave guardian and the ore lodes (pure helpers; the rules are shared/src/dungeon/caveGuardian.ts + caveGen lodes).
import { DUNGEON_BLOCK, runLadderHint, type RunEvent, type DungeonRun, type PortalHint } from '@pixel-hotel/shared';

/** Size of the guardian (the giant toad, toadSkin.ts; its stand-in is a skeleton). */
export const GUARDIAN_SCALE = 1.6;
/** Phase tints (hex): 1 none, 2 amber, 3 angry red. */
export const GUARDIAN_TINTS: Readonly<Record<1 | 2 | 3, number | null>> = { 1: null, 2: 0xd9a441, 3: 0xc2362b };

/** The enemy id of the living guardian, or -1. */
export function guardianId(run: DungeonRun): number {
  const g = run.dig?.guardian;
  return g && !g.done ? g.id : -1;
}

/** The lode cells that still hold a node and were seen (drawn with a glow). */
export function lodeGlowCells(run: DungeonRun, seen: ReadonlySet<number>, max: number): number[] {
  const d = run.dig;
  if (!d?.lodes) return [];
  const out: number[] = [];
  for (const vein of d.lodes) {
    for (const c of vein) {
      if (out.length >= max) return out;
      if (d.kinds[c] && seen.has(c)) out.push(c);
    }
  }
  return out;
}

/** RT3 TODAY'S SEAM: the seam cells that still hold a node and were seen (they sparkle on top of the lode glow). */
export function seamGlintCells(run: DungeonRun, seen: ReadonlySet<number>, max: number): number[] {
  const d = run.dig;
  if (!d?.seam || max <= 0) return [];
  return d.seam.filter((c) => d.kinds[c] && seen.has(c)).slice(0, max);
}

/** The ladder hint, forced on once the guardian has fallen (the rule's hint may still be off). */
export function ladderHintAfterGuardian(run: DungeonRun): PortalHint | null {
  const h = runLadderHint(run);
  const d = run.dig;
  if (!h || h.showArrow || !d?.guardian?.done || d.ladder == null) return h;
  const radius = Math.hypot(run.map.cols, run.map.rows);
  const len = Math.hypot(h.dx, h.dy) > 0 ? Math.hypot((d.ladder % run.map.cols + 0.5) * DUNGEON_BLOCK - run.player.x, (Math.floor(d.ladder / run.map.cols) + 0.5) * DUNGEON_BLOCK - run.player.y) : 0;
  return { ...h, showArrow: true, near: Math.max(0, Math.min(1, 1 - len / DUNGEON_BLOCK / radius)) };
}

/** Toast + shake for a guardian event, or null for any other event. */
export function guardianFeedback(e: RunEvent): { toast: string; shake: number } | null {
  if (e.t === 'guardian_blocks') return { toast: 'The giant toad keeps the ladder shut. Defeat it first.', shake: 0.08 };
  if (e.t === 'guardian_phase') return { toast: e.phase === 2 ? 'The giant toad croaks and calls slimes!' : 'The giant toad is furious! More slimes!', shake: 0.2 };
  if (e.t === 'guardian_down') return { toast: 'The giant toad falls! The ladder is open.', shake: 0.25 };
  return null;
}
