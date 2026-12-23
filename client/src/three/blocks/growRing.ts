// FV1 GROW RING (farm revival, 4 Dec): the tavern's round no-number station timer over every plant that grows near the avatar. The ring
// fills clockwise over the plant's whole growth time; a ripe plant shows the gold tick (the family's one pulse = the chime-ready cue).
// Pure (no THREE, no DOM): which plants get a mark now and how it looks. The LOOK is the world mark family's (core/worldMarks.ts), drawn
// by core/worldMarks3d.ts through blocks/plantMarks3d.ts. No game rule: it only reads plantState (plantedAt / readyAt on the API clock).
import type { Plant } from '@pixel-hotel/shared';
import type { WorldMark } from '../core/worldMarks.ts';
import { plantState, stageScale } from './plantLooks.ts';

/** Plants farther than this (build cells, horizontal) from the avatar show no mark: the far field stays clean. */
export const GROW_RING_REACH_CELLS = 6;
/** At most this many marks at once (the nearest ones), so a big field never fills the screen. */
export const GROW_RING_MAX = 14;
/** Where the mark floats: above the plant's base, by the size of its growth stage (world units). */
export const GROW_RING_LIFT = 0.28;
export const GROW_RING_HEIGHT = 0.8;
/** A ripe plant's tick floats above the ripe count tag (ripeTag.ts RIPE_TAG_Y 1.15), so the two never overlap. */
export const GROW_RING_RIPE_Y = 1.45;
/** The calm tick floats right over the plant: there is no count tag under it. */
export const GROW_RING_CALM_Y = 0.85;

/** One plant that may get a mark: its key (unique in the view), the base of its model in world units and the plant. */
export interface GrowSpot {
  key: string;
  x: number;
  y: number;
  z: number;
  plant: Plant;
}

/** A mark with the point it floats over (world units) and the avatar's distance in world px (for the family's far fade). */
export interface GrowMark {
  mark: WorldMark;
  top: { x: number; y: number; z: number };
  distPx: number;
}

/** The mark of one plant: a filling ring while it grows, the ready tick when ripe. Not tappable: a tap on a plant is a tap on the plant. */
export function growMark(key: string, plant: Plant, now: number): WorldMark {
  const s = plantState(plant, now);
  const thing = `plant:${key}`;
  if (s.ripe) return { thing, tier: 'ready', look: 'tick', tappable: false, label: 'Ripe: punch it' };
  return { thing, tier: 'busy', look: 'ring', fill: s.grow, tappable: false, label: 'Growing' };
}

/**
 * The marks to draw now: plants within GROW_RING_REACH_CELLS of the avatar (`me`, world units), the GROW_RING_MAX nearest, each with
 * the top of its model as the anchor. `cellPx` converts the distance to world px for the family's far fade.
 * `calm` (R22-KITCHEN-2, the cellar's beds): only a ripe plant shows a mark, one tick low over it; nothing while it grows.
 */
export function growMarks(spots: readonly GrowSpot[], me: { x: number; z: number }, now: number, cellPx = 32, calm = false): GrowMark[] {
  const near: { s: GrowSpot; d: number }[] = [];
  for (const s of spots) {
    if (calm && !plantState(s.plant, now).ripe) continue;
    const d = Math.hypot(s.x - me.x, s.z - me.z);
    if (d <= GROW_RING_REACH_CELLS) near.push({ s, d });
  }
  near.sort((a, b) => a.d - b.d || (a.s.key < b.s.key ? -1 : 1));
  return near.slice(0, GROW_RING_MAX).map(({ s, d }) => {
    const st = plantState(s.plant, now);
    return {
      mark: growMark(s.key, s.plant, now),
      top: { x: s.x, y: s.y + (st.ripe ? (calm ? GROW_RING_CALM_Y : GROW_RING_RIPE_Y) : GROW_RING_LIFT + GROW_RING_HEIGHT * stageScale(st.stage)), z: s.z },
      distPx: d * cellPx,
    };
  });
}

/**
 * FV18: the plants that turned ripe since the last frame while shown (their key was a growing ring before). `growing` is the set of
 * growing keys of the last frame; the caller keeps the returned `growing` for the next call. A plant that merely walked into view
 * ripe, or that left and came back, makes no chime.
 */
export function ripened(growing: ReadonlySet<string>, marks: readonly GrowMark[]): { ripe: string[]; growing: Set<string> } {
  const ripe: string[] = [];
  const next = new Set<string>();
  for (const { mark } of marks) {
    const key = mark.thing.slice('plant:'.length);
    if (mark.tier === 'ready') {
      if (growing.has(key)) ripe.push(key);
    } else next.add(key);
  }
  return { ripe, growing: next };
}
