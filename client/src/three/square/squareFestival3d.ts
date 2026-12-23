// CS7 SQUARE EVENTS in 3D (docs/PLAN-CASTLE-SQUARE.md 5.6): the festival dressing of the castle square, from SquareView.festival (shared
// squareFestival.ts: the event calendar picks it; ?season=midwinter shows it any day). Looks only, no rules.
// COST: the garlands, bulbs, the dressed pine, the snow caps and the festival board are kit meshes added to the square's static TEMPLATE
// (squareWorld3d.ts), so they bake into its one solid + one glow mesh: 0 extra draw calls. The festival board's words are one more row of
// the stalls' sign atlas (stalls3d.ts): 0 extra calls. Falling snow is the realm's Points object (realm/snowfall3d.ts): +1 call, only
// with Effects Full and motion not reduced. About 2k baked triangles while a festival is on (squareTris.test.ts keeps the whole square under budget).
// The square world is built by world.ts from the room alone, so square3d.ts sets the festival here BEFORE the room is shown.
import * as THREE from 'three';
import { festivalSwags, fountainRect, SQUARE_BOARD_CELL, STALLS, stallOpen, STALL_D, STALL_W, type FestivalStall, type PaletteName, type SquareFestival, type StallDef } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';
import { AWNING_EDGE, AWNING_FRONT, awningSnow } from './stallAwning3d.ts';
import { booth, BOOTHS, PLAIN_BOOTH, COUNTER_BACK, COUNTER_H, type Booth } from './stallBooths3d.ts';
import { bakeHide } from './squareBake.ts';
import { roofLook, type RoofLook } from './stallRoofs3d.ts';

let current: SquareFestival | null = null;

/** square3d.ts: the festival of the visit about to be shown (null = the plain square). */
export function setSquareFestival(f: SquareFestival | null): void {
  current = f;
}

/** squareWorld3d.ts / stalls3d.ts: the festival of the visit being built. */
export function squareFestival(): SquareFestival | null {
  return current;
}

/** One pine swag with bulbs: pine pieces along a sagging curve, a bulb under every second piece (glow, baked into the glow mesh). */
function swag(t: THREE.Object3D, f: SquareFestival, x0: number, x1: number, z: number, y: number, sag: number, seed: number): void {
  const step = 0.5;
  const n = Math.max(2, Math.ceil((x1 - x0) / step));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = x0 + (x1 - x0) * u;
    const yy = y - Math.sin(u * Math.PI) * sag;
    // MIDWINTER BUDGET 19 DEC: the rope piece's underside and the bulb's top (flush under the rope) and underside are never seen.
    bakeHide(box(t, step + 0.04, 0.14, 0.14, i % 2 ? f.garland[0] : f.garland[1], x, yy - 0.065, z, 0), 'down');
    if (i % 2 === 0) {
      const bulb = f.bulbs[(i / 2 + seed) % f.bulbs.length] as PaletteName;
      bakeHide(box(t, 0.08, 0.1, 0.08, mat(bulb, 1.6), x, yy - 0.18, z + 0.03, 0), 'flat');
    }
  }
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

/** SQ1: how far north of its data row the festival board stands (its posts land on the middle of the wide fountain's sit rim). */
const SIGN_BACK = 0.6;

/** MW7: the board stood on the FRONT rim, right across the statue from the camera; it now stands on the BACK rim (the data row mirrored
 * through the fountain's middle), so the statue stands in front of it and the words show above its head. No fountain = the old place. */
function signZ(f: SquareFestival): number {
  const front = f.sign.row - SIGN_BACK;
  const fr = fountainRect();
  return fr ? 2 * (fr.r + fr.h / 2) - front : front;
}

/** The festival board on the fountain's front rim (TOWN MAP slice 1; it hung on the well's roof before): two tall posts standing on the rim,
 * a board (its words are the stalls' sign atlas row), pine ends. */
function board(t: THREE.Object3D, f: SquareFestival, x: number, z: number): void {
  // SQ1: the posts stand on the wide sit rim, wide apart so the two rim seats between them stay free.
  for (const sx of [-1.0, 1.0]) box(t, 0.07, 2.25, 0.07, 'walnut', x + sx, 0.46, z, 0);
  box(t, 2.1, 0.5, 0.05, 'walnut', x, 2.72, z - 0.03, 0);
  for (const sx of [-1.12, 1.12]) {
    box(t, 0.2, 0.2, 0.12, f.garland[0], x + sx, 2.86, z, 0);
    box(t, 0.07, 0.08, 0.07, mat(f.bulbs[0] as PaletteName, 1.6), x + sx, 2.8, z + 0.08, 0);
  }
}

/** Snow caps on the tops the camera sees: the wall walk, the lamp heads, the notice board roof, the fountain's rim. */
function snowCaps(t: THREE.Object3D, w: number, wallH: number, lamps: readonly { x: number; z: number }[]): void {
  // TM3: one cap per half of the wall, so each lies inside one quadrant mesh (squareQuadrants.ts).
  // MIDWINTER BUDGET 19 DEC: every cap lies on a top: its underside is never seen (and the top under it casts the shadow).
  for (const s of [-1, 1]) bakeHide(box(t, w / 2 + 3.1, 0.05, 1.0, 'white', w / 2 + s * (w / 4 + 1.55), wallH + 0.16, -0.52, 0), 'down');
  // Stall roofs: their snow bakes with the stall itself (stalls3d.ts, stallRoofs3d.ts: every roof has its own outline).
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

/** BIG-ALL-6 THE EVENT STALL's build: a cloth counter under a gable awning with a lantern string (the stall booth kit, stallBooths3d.ts). */
const EVENT_BOOTH: Booth = { counter: 'cloth', roof: 'awning', wood: 'walnut', mark: 'lanternstring' };
/** The event stall's awning shape (snow lies on it in a snowy festival). */
const EVENT_AWNING = 'gable' as const;

/**
 * BIG-ALL-6: the festival's own stall (FestivalStall: cells, awning colour), in the stall's frame like stalls3d.ts (x 0..3 along the
 * counter, z 0 = the back), baked into the square's static mesh with the rest of the dressing: 0 draw calls. On the counter: little
 * lanterns (glow), pine boughs and wrapped parcels; a pine swag on the canopy's front edge; snow on the canopy in a snowy festival.
 * The seller doll, the sign word and the tap box are in stalls3d.ts. Code-built from the kit, no new art asset. About 1.2k triangles.
 */
function eventStall(t: THREE.Object3D, f: SquareFestival, s: FestivalStall): void {
  const g = new THREE.Group();
  g.position.set(s.col, 0, s.row);
  booth(g, EVENT_BOOTH, s.awning, false, EVENT_AWNING, 'stripe');
  if (f.snow) {
    const snow = new THREE.Group();
    awningSnow(snow, STALL_W, EVENT_AWNING);
    g.add(bakeHide(snow, 'down'));
  }
  const top = COUNTER_H + 0.06;
  const z = (COUNTER_BACK + STALL_D - 0.18) / 2;
  // Three little lanterns (a glowing glass in a dark frame), pine boughs between them, two wrapped parcels with a ribbon.
  for (const x of [0.55, 1.5, 2.45]) {
    box(g, 0.2, 0.04, 0.2, 'outline', x, top, z, 0);
    box(g, 0.14, 0.2, 0.14, mat(f.bulbs[0] as PaletteName, 1.6), x, top + 0.04, z, 0);
    box(g, 0.2, 0.04, 0.2, 'outline', x, top + 0.24, z, 0);
  }
  for (const x of [1.0, 2.0]) {
    box(g, 0.34, 0.08, 0.14, f.garland[0], x, top, z - 0.12, 0);
    box(g, 0.22, 0.06, 0.1, f.garland[1], x, top + 0.06, z - 0.12, 0);
  }
  for (const [x, c] of [[1.0, f.bulbs[1] ?? 'crimson'], [2.0, f.bulbs[3] ?? 'sky']] as const) {
    box(g, 0.2, 0.16, 0.18, c as PaletteName, x, top, z + 0.16, 0);
    box(g, 0.04, 0.17, 0.19, 'gold', x, top, z + 0.16, 0);
  }
  t.add(g);
  swag(t, f, s.col + 0.12, s.col + STALL_W - 0.12, s.row + AWNING_EDGE + 0.1, Math.min(2.2, AWNING_FRONT + 0.1), 0.15, 1);
}

/** The roof a stall shows (a stall still setting up has the plain awning). */
const stallLook = (s: StallDef): RoofLook => roofLook((stallOpen(s) ? (BOOTHS[s.id] ?? PLAIN_BOOTH) : PLAIN_BOOTH).roof, s.dress?.awning ?? 'lean');

/** Adds the festival's dressing to the square's static template `t` (world units = cells). Baked with it by squareWorld3d.ts. */
export function dressSquare(t: THREE.Object3D, f: SquareFestival, w: number, wallH: number, lamps: readonly { x: number; z: number }[]): void {
  if (f.stallOnly) {
    if (f.stall) eventStall(t, f, f.stall); // the left-over week: the booth alone
    return;
  }
  const swags = festivalSwags();
  // The last swags are the stalls', in their own order: a roof that is not a straight eave says where its garland hangs (stallRoofs3d.ts).
  const first = swags.length - STALLS.length;
  swags.forEach((s, i) => {
    const stall = STALLS[i - first];
    const own = stall ? stallLook(stall).swag : undefined;
    if (stall && own) swag(t, f, stall.cell.c + own.x0, stall.cell.c + own.x1, stall.cell.r + own.z, own.y, own.sag, i);
    else swag(t, f, s.x0, s.x1, s.z, s.y, s.sag, i);
  });
  if (f.tree) pine(t, f, f.tree.col + 0.5, f.tree.row + 0.5);
  board(t, f, f.sign.col, signZ(f));
  if (f.snow) snowCaps(t, w, wallH, lamps);
  // BIG-ALL-6: the event's stall (square3d.ts drops it from the festival while the event stall is closed: festivalWithStall).
  if (f.stall) eventStall(t, f, f.stall);
}

/** The festival board's plane: where the stalls' sign atlas row is drawn (stalls3d.ts). World units. */
export function festivalSignPose(f: SquareFestival): { x: number; y: number; z: number; w: number; h: number } {
  return { x: f.sign.col, y: 2.97, z: signZ(f) + 0.01, w: 1.5, h: 0.4 };
}
