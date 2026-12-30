// C5 SHOWCASE PIECES (docs/PLAN-WAVE-C.md C5): the Curio Shelf and the Catch Wall, two wall pieces (+ RB4 the Jewel Plinth, floor) in the chunky language of
// models/chunky*.ts and shopCraft.ts (fat rounded parts, warm woods, brass, light from the top-left, no black). The THINGS they show are not
// part of the model: room/showcase3d.ts draws them at SHOWCASE_SPOTS (model space), so the merged room batch never has to change.
// Footprints and heights match shared/data/furniture.json (curio_shelf 64 x 8 px, 40 high; best_catch_plaque 48 x 6 px, 34 high).
import * as THREE from 'three';
import { FISH_TROPHY_TYPES, type Rank } from '@pixel-hotel/shared';
import { brass, cy, glass, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { Craft, type Tone } from './craft.ts';
import { curioShelf } from './racks.ts';

// ---- CURIO SHELF (wall, 64 px): three cubbies under an arched crown (racks.ts, 24 Dec) ----
const SHELF_LEDGE = 0.2;
const SHELF_X = [-0.6, 0, 0.6] as const;
/** The middle of the catch wall's brass plate. */
export const PLATE_Y = 0.285;

// ---- CATCH WALL (wall, 48 px; the id stays best_catch_plaque), 25 Dec after the owner's sheet vangstwand.png ----
// A wide shield with a thick round rim, a sunk water panel, two brass studs and a blank plate, hung by a rope over ONE nail.
// Bent shapes that are the same all along (a rim, a rope) are Craft tubes: no .glb needed, and it stays in the room's wood batch.
// ROOM SAFE: 1.5 wide = the old footprint, and from foot to nail exactly as high as the old plaque (0.07 to 1.15), so every spot that held
// one still does, and room/wallLift.ts still lifts it above the same furniture (catchWall.test.ts).
const CATCH_Y = 0.07;
export const RIM = 0.055;
/** The front of the water panel and the middle of the rim (z). */
export const PANEL_Z = 0.035;
export const RIM_Z = 0.02;
/** The right half of the shield, from the peak down to the tip: [x, height above CATCH_Y]. */
const SHIELD: readonly P2[] = [[0, 0.88], [0.11, 0.852], [0.23, 0.802], [0.42, 0.785], [0.6, 0.765], [0.705, 0.69], [0.75, 0.555], [0.728, 0.415], [0.635, 0.26], [0.49, 0.145], [0.3, 0.085], [0.13, 0.045], [0, 0]];
type P2 = readonly [number, number];

/** The whole outline as `n` even points, moved `inset` inward. */
function shield(n: number, inset: number): [number, number][] {
  const half = SHIELD.map(([x, y]) => new THREE.Vector3(x, y, 0));
  const all = [...half, ...half.slice(1, -1).reverse().map((p) => new THREE.Vector3(-p.x, p.y, 0))];
  const curve = new THREE.CatmullRomCurve3(all, true, 'centripetal');
  return Array.from({ length: n }, (_, i) => {
    const p = curve.getPointAt(i / n);
    const t = curve.getTangentAt(i / n); // clockwise, so inward is to its right
    return [p.x + t.y * inset, p.y - t.x * inset] as [number, number];
  });
}

/** A rope of two strands laid round each other, from a to b (z = depth). */
function rope(c: Craft, a: readonly [number, number, number], b: readonly [number, number, number], turns: number): void {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const along = vb.clone().sub(va).normalize();
  const side = new THREE.Vector3(-along.y, along.x, 0).normalize();
  const n = turns * 4;
  for (const s of [0, Math.PI]) {
    c.tube(Array.from({ length: n + 1 }, (_, i) => {
      const w = (i / n) * turns * Math.PI * 2 + s;
      const p = va.clone().lerp(vb, i / n).addScaledVector(side, Math.cos(w) * 0.013);
      return [p.x, p.y, p.z + Math.sin(w) * 0.013] as const;
    }), 0.018, s ? 'sack' : 'pale', 4);
  }
}

/** THE WALL TROPHY (30 Dec, shared fishTrophy.ts): the same board, so it hangs wherever a catch wall hangs, but nobody takes it for one: a dark back, a gold
 *  rim with a second gold line inside it, gold studs, and the water in the colour of the fish's rank. Long kinds hang on a board a third bigger. */
export const TROPHY_BIG_K = 4 / 3;
const TROPHY_WATER: Readonly<Record<Rank, { panel: Tone; lit: Tone }>> = {
  common: { panel: 'leaf', lit: 'leafPale' }, rare: { panel: 'woad', lit: 'woadLit' }, ultra_rare: { panel: 'beet', lit: 'turnipTop' }, legendary: { panel: 'oxblood', lit: 'russetLit' },
};

function catchWall(g: THREE.Group, won: Rank | null = null, k = 1): void {
  const c = new Craft(0);
  const water = won ? TROPHY_WATER[won] : { panel: 'tarn', lit: 'tarnLit' } as const;
  c.at([0, CATCH_Y * k, 0], [0, 0, 0], k, () => {
    c.sawn(shield(36, 0.012), 0.085, won ? 'lordOakDark' : 'walnut', 0, 0, -0.0375, { grain: 'x', edge: 0.02 });
    c.sawn(shield(28, RIM), 0.05, water.panel, 0, 0, PANEL_Z - 0.025, { grain: 'x', edge: 0 });
    c.tube(shield(40, RIM).map(([x, y]) => [x, y, RIM_Z] as const), RIM, won ? 'gold' : 'chestnut', 8, true);
    if (won) c.tube(shield(36, RIM * 2 + 0.03).map(([x, y]) => [x, y, PANEL_Z] as const), 0.012, 'goldLit', 5, true);
    // Waves cut in the water: three calm lines, the middle one behind the fish.
    for (const [y, k, at] of [[0.665, 0.5, 0], [0.5, 0.6, 1.4], [0.35, 0.52, 2.6]] as const)
      c.tube(Array.from({ length: 9 }, (_, i) => [((i / 8) * 2 - 1) * k, y + Math.sin(i * 1.5 + at) * 0.016, PANEL_Z] as const), 0.008, water.lit, 4);
    // The brass plate stays blank here: room/showcase3d.ts writes the record on it.
    c.board(0.5, 0.14, 0.03, 'plate', 0, PLATE_Y - 0.07 - CATCH_Y, PANEL_Z + 0.013, { edge: 0.01 });
    for (const s of [-1, 1]) c.turn([[0, 0], [0.034, 0], [0.036, 0.014], [0.022, 0.032], [0, 0.038]], 8, won ? 'goldLit' : 'brass', s * 0.345, 0.225, PANEL_Z - 0.004, { rot: [Math.PI / 2, 0, 0] });
    for (const s of [-1, 1]) {
      // The loop goes round the rim, through the board.
      c.tube(Array.from({ length: 8 }, (_, i) => {
        const w = (i / 8) * Math.PI * 2;
        return [s * (0.565 + Math.cos(w) * 0.02), 0.715 + Math.cos(w) * 0.082, RIM_Z - 0.004 + Math.sin(w) * 0.078] as const;
      }), 0.024, 'sack', 5, true);
      rope(c, [s * 0.565, 0.785, 0.02], [0, 1.045, 0.02], 4);
    }
    // One iron nail, its round head in front of the rope.
    c.turn([[0.016, 0], [0.016, 0.11], [0.04, 0.115], [0.036, 0.14], [0, 0.152]], 8, 'iron', 0, 1.036, -0.075, { rot: [Math.PI / 2, 0, 0] });
  });
  c.finish(g);
}

// ---- RB4 JEWEL PLINTH (floor, 32 px, 44 high): a pale stone foot, a fluted column, a gilt-rimmed cap with a crimson cushion ----
// The jewel itself floats above the cushion and turns slowly (room/showcase3d.ts, the block's own gem look).
const PLINTH_TOP = 0.98;

function jewelPlinth(g: THREE.Group, w: number): void {
  const W = w * 0.8;
  // Stepped foot (two stone slabs), a fluted column (a round shaft + four pale ribs), the cap slab with a gold rim.
  rb(g, W, 0.12, W, 'silver', 0, 0, 0, 0.03);
  rb(g, W * 0.82, 0.1, W * 0.82, 'cream', 0, 0.12, 0, 0.03);
  cy(g, W * 0.24, W * 0.28, 0.56, 'cream', 0, 0.22, 0, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rb(g, 0.06, 0.52, 0.06, 'silver', Math.cos(a) * W * 0.26, 0.24, Math.sin(a) * W * 0.26, 0.02);
  }
  rb(g, W * 0.78, 0.1, W * 0.78, 'cream', 0, 0.78, 0, 0.03);
  rb(g, W * 0.86, 0.04, W * 0.86, brass(), 0, 0.88, 0, 0.015);
  // A small crimson cushion the jewel hovers over, gold buttons at its corners.
  rb(g, W * 0.5, 0.08, W * 0.5, 'crimson', 0, 0.9, 0, 0.035);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) sph(g, 0.03, brass(), x * W * 0.22, PLINTH_TOP, z * W * 0.22);
}

// ---- THE BUG JAR (29 Dec; 20 px, 30 high): a glass jar on an oak foot, moss and a twig inside, a cork lid under a tied cloth ----
const JAR_FLOOR = 0.13;

function bugJar(g: THREE.Group): void {
  cy(g, 0.27, 0.29, 0.07, 'oak', 0, 0, 0, 14);
  cy(g, 0.235, 0.235, 0.045, 'forest', 0, 0.07, 0, 12);
  for (const [x, z, r] of [[-0.12, 0.09, 0.055], [0.13, -0.08, 0.065], [0.03, -0.15, 0.05]] as const) sph(g, r, 'green', x, 0.115, z).scale.y = 0.55;
  const twig = cy(g, 0.012, 0.018, 0.34, 'walnut', 0.12, 0.1, -0.1, 5);
  twig.rotation.z = 0.32;
  cy(g, 0.255, 0.255, 0.48, glass('silver', 0.2), 0, 0.07, 0, 16);
  cy(g, 0.2, 0.255, 0.07, glass('silver', 0.3), 0, 0.55, 0, 16);
  // One long light on the glass.
  rb(g, 0.022, 0.26, 0.012, 'white', -0.13, 0.22, 0.222, 0.006);
  cy(g, 0.215, 0.225, 0.05, 'cream', 0, 0.62, 0, 14);
  cy(g, 0.222, 0.222, 0.022, 'crimson', 0, 0.61, 0, 14);
  cy(g, 0.15, 0.16, 0.05, 'tan', 0, 0.67, 0, 12);
}

/** C5: where a showcase piece's things go, in model space (x, y = bottom of the thing, z = in front of the wall). */
export const SHOWCASE_SPOTS: Record<string, readonly { x: number; y: number; z: number }[]> = {
  curio_shelf: SHELF_X.map((x) => ({ x, y: SHELF_LEDGE + 0.03, z: 0.07 })),
  jewel_plinth: [{ x: 0, y: PLINTH_TOP + 0.12, z: 0 }],
  bug_jar: [{ x: 0, y: JAR_FLOOR, z: 0 }],
};
/** The catch wall's brass plate (model space) for the record text. */
export const PLAQUE_TEXT_SPOT = { x: 0, y: PLATE_Y, z: PANEL_Z + 0.031, w: 0.47, h: 0.11 };

/** C5 showcase pieces by furniture type id. */
export const SHOWCASE_MODELS: Record<string, Build> = {
  curio_shelf: (g, w) => curioShelf(g, w, SHELF_LEDGE, SHELF_X),
  best_catch_plaque: (g) => catchWall(g),
  jewel_plinth: (g, w) => jewelPlinth(g, w),
  bug_jar: (g) => bugJar(g),
  ...Object.fromEntries(FISH_TROPHY_TYPES.map((t): [string, Build] => [t.id, (g) => catchWall(g, t.rank, t.w > 48 ? TROPHY_BIG_K : 1)])),
};
