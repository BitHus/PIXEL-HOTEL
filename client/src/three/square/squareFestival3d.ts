// CS7 SQUARE EVENTS in 3D (docs/PLAN-CASTLE-SQUARE.md 5.6): the festival dressing of the castle square, from SquareView.festival (shared
// squareFestival.ts: the event calendar picks it; ?season=midwinter shows it any day). Looks only, no rules.
// NO BOARD AT THE FOUNTAIN (owner 26 Dec: 'that sign has to go'): the festival shows in its snow, pine, lamp cloths and its own stall.
// COST: the dressed pine and its bulbs and the snow caps are kit meshes added to the square's static TEMPLATE
// (squareWorld3d.ts), so they bake into its one solid + one glow mesh: 0 extra draw calls. Falling snow is the realm's Points object (realm/snowfall3d.ts): +1 call, only
// with Effects Full and motion not reduced. About 2k baked triangles while a festival is on (squareTris.test.ts keeps the whole square under budget).
// The square world is built by world.ts from the room alone, so square3d.ts sets the festival here BEFORE the room is shown.
import * as THREE from 'three';
import { fountainRect, SQUARE_BOARD_CELL, type FestivalStall, type PaletteName, type SquareFestival } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';
import { giftHut } from './stallModels3d.ts';
import { bakeHide } from './squareBake.ts';

let current: SquareFestival | null = null;

/** square3d.ts: the festival of the visit about to be shown (null = the plain square). */
export function setSquareFestival(f: SquareFestival | null): void {
  current = f;
}

/** squareWorld3d.ts / stalls3d.ts: the festival of the visit being built. */
export function squareFestival(): SquareFestival | null {
  return current;
}

/** A small dressed pine (three cones, bulbs, a star) standing in a flower bed at (x, z) cells. */
function pine(t: THREE.Object3D, f: SquareFestival, x: number, z: number): void {
  cyl(t, 0.07, 0.09, 0.3, 'walnut', x, 0.2, z, 6);
  const tiers: [number, number, number][] = [[0.62, 0.5, 0.42], [0.46, 0.45, 0.82], [0.3, 0.42, 1.18]];
  tiers.forEach(([r, h, y], k) => bakeHide(cyl(t, 0.02, r, h, k % 2 ? f.garland[1] : f.garland[0], x, y, z, 8), 'down'));
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4;
    const y = 0.5 + (k / 8) * 0.95;
    const r = 0.5 - (k / 8) * 0.34;
    bakeHide(box(t, 0.08, 0.08, 0.08, mat(f.bulbs[k % f.bulbs.length] as PaletteName, 1.6), x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0), 'down');
  }
  box(t, 0.16, 0.16, 0.06, mat('gold', 1.8), x, 1.6, z, 0);
}

/** Snow caps on the tops the camera sees: the wall walk, the lamp heads, the notice board roof, the fountain's rim. */
function snowCaps(t: THREE.Object3D, w: number, wallH: number, lamps: readonly { x: number; z: number }[]): void {
  // TM3: one cap per half of the wall, so each lies inside one quadrant mesh (squareQuadrants.ts).
  // MIDWINTER BUDGET 19 DEC: every cap lies on a top: its underside is never seen (and the top under it casts the shadow).
  for (const s of [-1, 1]) bakeHide(box(t, w / 2 + 3.1, 0.05, 1.0, 'white', w / 2 + s * (w / 4 + 1.55), wallH + 0.16, -0.52, 0), 'down');
  // Stall roofs: their snow bakes with the stall itself (stalls3d.ts, stallModels3d.ts: every roof has its own outline).
  for (const l of lamps) bakeHide(box(t, 0.36, 0.05, 0.36, 'white', l.x, 2.47, l.z, 0), 'down');
  bakeHide(box(t, 1.95, 0.05, 0.46, 'white', SQUARE_BOARD_CELL.col + 1, 2.0, SQUARE_BOARD_CELL.row + 0.75, 0), 'down');
  const fr = fountainRect();
  // SQ1: snow on the wide fountain's plinth (fountain3d.ts: 2.95 of a 6 x 6 footprint) and on its sit rim.
  if (fr) {
    const s = Math.min(fr.w, fr.h) / 6;
    bakeHide(cyl(t, 2.97 * s, 2.97 * s, 0.03, 'white', fr.c + fr.w / 2, 0.1, fr.r + fr.h / 2, 12), 'down');
    const rim = new THREE.Mesh(new THREE.RingGeometry(2.3 * s, 2.8 * s, 12, 1, Math.PI / 12).rotateX(-Math.PI / 2), mat('white'));
    rim.position.set(fr.c + fr.w / 2, 0.475, fr.r + fr.h / 2);
    t.add(rim);
  }
}

/**
 * BIG-ALL-6: the festival's own stall (FestivalStall: cells), baked into the square's static mesh with the rest of the dressing: 0 draw calls.
 * TOWN MARKET 27 DEC: the tiny fir-green hut with red gifts of the owner's plan (stallModels3d.ts giftHut); no words on it (owner 26 Dec).
 * The seller doll and the tap boxes are in stalls3d.ts.
 */
function eventStall(t: THREE.Object3D, f: SquareFestival, s: FestivalStall): void {
  const g = new THREE.Group();
  g.position.set(s.col, 0, s.row);
  giftHut(g, f.bulbs.map((b) => mat(b as PaletteName, 1.2)), f.snow);
  t.add(bakeHide(g, 'down'));
}

/** Adds the festival's dressing to the square's static template `t` (world units = cells). Baked with it by squareWorld3d.ts. */
export function dressSquare(t: THREE.Object3D, f: SquareFestival, w: number, wallH: number, lamps: readonly { x: number; z: number }[]): void {
  if (f.stallOnly) {
    if (f.stall) eventStall(t, f, f.stall); // the left-over week: the booth alone
    return;
  }
  if (f.tree) pine(t, f, f.tree.col + 0.5, f.tree.row + 0.5);
  if (f.snow) snowCaps(t, w, wallH, lamps);
  // BIG-ALL-6: the event's stall (square3d.ts drops it from the festival while the event stall is closed: festivalWithStall).
  if (f.stall) eventStall(t, f, f.stall);
}
