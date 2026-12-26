// VEIN HEARTS, 3D side, pure (no three.js, tested): where the colour trail on the floor lies, the words when it breaks, and the
// order in which a vein crumbles. The rules are shared/src/dungeon/veinHeart.ts.
import { type DungeonRun, type MineBlockId, type RunEvent } from '@pixel-hotel/shared';
import { itemName } from '../../ui/itemLinks.ts';
import { cellHash } from './mineLayout.ts';

/** One mark of the trail (world units): a stain in the rock floor, or a crumb of the ore itself. */
export interface TrailMark {
  cell: number;
  kind: MineBlockId;
  crumb: boolean;
  x: number;
  z: number;
  size: number;
  yaw: number;
}

/** What an ore leaves on the rock round it, as in the field: rust by iron, green by copper, pink by cobalt, ochre by gold, soot by coal. */
export const STAIN: Readonly<Partial<Record<MineBlockId, string>>> = {
  coal: '#0f0c16',
  copper: '#2fa884',
  iron: '#7a3a24',
  silver: '#c9d3e2',
  gold_rock: '#d99a1e',
  cobalt: '#d8568f',
  mithril: '#3f9fd8',
};

/** The marks on one trail cell: `near` 0 (far end) to 1 (beside the heart). More and bigger toward the heart. */
function marksOn(cell: number, cols: number, kind: MineBlockId, near: number): TrailMark[] {
  const stains = 1 + Math.round(3 * near * near);
  const crumbs = Math.round(4 * near ** 1.5);
  return Array.from({ length: stains + crumbs }, (_, i): TrailMark => {
    const crumb = i >= stains;
    const h = (k: number): number => cellHash(cell, 400 + i * 7 + k);
    return {
      cell, kind, crumb,
      x: (cell % cols) + 0.5 + (h(0) - 0.5) * 0.84,
      z: Math.floor(cell / cols) + 0.5 + (h(1) - 0.5) * 0.84,
      size: crumb ? 0.55 + near * 0.35 + h(2) * 0.4 : (0.2 + near * 0.16) * (0.8 + h(2) * 0.5),
      yaw: h(3) * Math.PI * 2,
    };
  });
}

/** The marks of every heart that still stands (none for a taken one: the trail never leads to an empty spot). */
export function trailMarks(run: DungeonRun): TrailMark[] {
  return (run.dig?.hearts ?? []).flatMap((h) => h.trail.flatMap((cell, i) => marksOn(cell, run.map.cols, h.kind, (i + 1) / h.trail.length)));
}

/** The line when a heart broke. */
export function heartWords(e: Extract<RunEvent, { t: 'vein_heart' }>): string {
  const more = `+${e.qty} ${itemName(e.item)}`;
  const n = e.crumbled.length;
  return n === 0 ? `The whole vein is yours! Its heart gives ${more}.` : `The heart: ${more}. The other ${n === 1 ? 'node crumbles' : `${n} nodes crumble`} to stone.`;
}

/** The crumbling runs out from the heart: each node waits a beat per step (all at once with reduced motion). */
export const CRUMBLE_STEP_MS = 70;
export function crumbleOrder(cells: readonly number[], heart: number, cols: number, reduced: boolean): { cell: number; wait: number }[] {
  const steps = (c: number): number => Math.abs((c % cols) - (heart % cols)) + Math.abs(Math.floor(c / cols) - Math.floor(heart / cols));
  return [...cells].sort((a, b) => steps(a) - steps(b) || a - b).map((cell) => ({ cell, wait: reduced ? 0 : steps(cell) * CRUMBLE_STEP_MS }));
}
