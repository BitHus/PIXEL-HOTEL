// GEN 2 LAYOUT (docs/PLAN-WORLD-GAMEPLAY.md 1.2 steps 1 + 5): the seed picks 1 of the authored templates (shared/data/worldLayouts.json)
// and a left-right mirror; the HOMESTEAD stamp is authored here, the same for every world (mirrored only, so the tavern always stands north
// of its door and its front faces south: client/src/three/realm/tavernFrontPlan.ts). Canonical coordinates are columns relative to the
// door, x east, z south. Pure data + integer maths.
import layoutData from '../../../data/worldLayouts.json';
import { REALM_ISLAND_H, REALM_ISLAND_W, REALM_POND_PLOT, REALM_TAVERN_PLOT } from '../../config/realm.ts';
import type { RealmPlot } from '../plots.ts';
import { ihash } from './imath.ts';

export interface Circle {
  x: number;
  z: number;
  r: number;
}
export interface HillBlob extends Circle {
  h: number;
  step: number;
}
export interface LayoutTemplate {
  id: string;
  lake: Circle[];
  spring: { x: number; z: number };
  river: [number, number][];
  hills: HillBlob[];
  gate: { x: number; z: number };
  shaft: { x: number; z: number };
  regions: [number, number][];
  groves: [number, number, number][];
  cove?: Circle;
}

export const LAYOUT_TEMPLATES: readonly LayoutTemplate[] = (layoutData as unknown as { templates: LayoutTemplate[] }).templates;

/** A canonical rectangle (door-relative, x0/z0 = its west/north column). */
export interface CRect {
  x0: number;
  z0: number;
  w: number;
  d: number;
}

const halfW = Math.floor(REALM_TAVERN_PLOT.w / 2);

/** THE HOMESTEAD STAMP (canonical). The pad holds all of it, flat at ground level, blended into the land over REALM_PAD_BLEND. */
export const HOMESTEAD = {
  pad: { x0: -10, z0: -6, w: 21, d: 17 } as CRect,
  tavern: { x0: -halfW, z0: -REALM_TAVERN_PLOT.d, w: REALM_TAVERN_PLOT.w, d: REALM_TAVERN_PLOT.d } as CRect,
  /** The porch apron in front of the door (cobble); the road starts here. */
  porch: { x0: -1, z0: 0, w: 3, d: 2 } as CRect,
  /** The fenced field (8 x 6): fence on its edge, a 2-cell gate in the west side, one 6 x 2 soil bed (the farm's start patch). */
  field: { x0: 3, z0: 2, w: 8, d: 6 } as CRect,
  fieldGate: [
    [3, 4],
    [3, 5],
  ] as [number, number][],
  bed: { x0: 4, z0: 4, w: 6, d: 2 } as CRect,
  /** Where a path to the field ends (just outside its gate). */
  fieldDoor: [2, 4] as [number, number],
  pond: { x0: -9, z0: 1, w: REALM_POND_PLOT, d: REALM_POND_PLOT } as CRect,
  /** A bank cell east of the pond rim the path leads to (the fishing spot). */
  pondDoor: [-4, 2] as [number, number],
  well: { x0: -4, z0: 7, w: 3, d: 3 } as CRect,
  wellDoor: [-1, 8] as [number, number],
  signpost: [2, 10] as [number, number],
  /** Pieces for the client (no blocks): lantern posts, the woodpile, reeds in the pond. */
  pieces: [
    { kind: 'lantern_post', x: -2, z: 0 },
    { kind: 'lantern_post', x: 2, z: 0 },
    { kind: 'woodpile', x: 6, z: -1 },
    { kind: 'reeds', x: -9, z: 1 },
    { kind: 'reeds', x: -6, z: 4 },
  ],
  /** The three framing trees (tree spots; trees are entities: shared/src/realm/trees.ts). */
  trees: [
    [-6, -3],
    [6, -3],
    [-7, -6],
  ] as [number, number][],
} as const;

/** The door column of a gen 2 island (the footprint's centre; the spawn). */
export const DOOR = { x: Math.floor(REALM_ISLAND_W / 2), z: Math.floor(REALM_ISLAND_H / 2) } as const;

/** The template and mirror of a seed (pure). */
export function pickLayout(seed: number): { template: LayoutTemplate; mirror: 1 | -1 } {
  const template = LAYOUT_TEMPLATES[ihash(seed, 0, 0x7e1) % LAYOUT_TEMPLATES.length]!;
  return { template, mirror: (ihash(seed, 1, 0x31) & 1) === 1 ? -1 : 1 };
}

/** Canonical column -> absolute column. */
export const absX = (m: 1 | -1, cx: number): number => DOOR.x + m * cx;
export const absZ = (cz: number): number => DOOR.z + cz;

/** Canonical rectangle -> absolute plot. */
export function absRect(m: 1 | -1, r: CRect): RealmPlot {
  return { x0: m === 1 ? DOOR.x + r.x0 : DOOR.x - (r.x0 + r.w - 1), z0: DOOR.z + r.z0, w: r.w, d: r.d };
}
