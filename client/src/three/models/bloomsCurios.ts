// MI-13 PRESSED BLOOMS AND WILD CURIOS (docs/PLAN-MORE-ITEMS-10DEC.md): ONE frame model with a picture per crop (19 wall frames) and the 8
// wild curios, each its own chunky model (fat rounded parts, few tones, light from the top-left, no black surfaces).
// Built facing +z ('down'), centred on the footprint, floor (or surface top) at y = 0; wall pieces hang on the wall plane (WALL).
// PRESSED BLOOMS: a cream paper card under glass in a frame, the pressed plant on it in the crop's own two icon colours, its form by the
// crop's icon shape (root, pumpkin, mushroom, leaf, orb). Frame by rank: common walnut, rare oak with a sky inner edge, ultra rare GILT with
// a slow shimmer crossing the glass (live glint; a rarer, fainter one on the rare frames).
// WILD CURIOS: common = plain (bird nest, feather jar, spiral shell, pebble stack, lucky horseshoe); rare = a sky trim + a small motion
// (the acorn garland sways, the amber drop and the fox skull catch a glint).
// Budget per piece (bloomsCurios.test.ts): <= 10 calls, <= 2,400 triangles.
import * as THREE from 'three';
import { CROP_TYPES, type PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { brass, bx, cy, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';
import { rb, sph } from './chunky.ts';
import { disc, dot, ex } from './chunky2.ts';
import type { LiveRecipe } from './rareFinds.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)

/** A live group at (x, y, z) with its motion recipe (room/rareFindLife3d.ts). */
function live(p: THREE.Object3D, x: number, y: number, z: number, r: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...r } satisfies LiveRecipe;
  p.add(l);
  return l;
}

/** A flat leaf (pointed oval) in the x-y plane facing +z, base at (0, 0), length L. */
const leafPts = (L: number, W: number): [number, number][] => [[0, 0], [W * 0.5, L * 0.35], [W * 0.35, L * 0.75], [0, L], [-W * 0.35, L * 0.75], [-W * 0.5, L * 0.35]];

// ---------- PRESSED BLOOMS ----------

type CropShape = 'root' | 'pumpkin' | 'mushroom' | 'leaf' | 'orb';

/** The pressed plant on the card (z = the card face): stem and leaves in `leaf`, the crop part in `main`, a detail in `second`. */
function pressedPlant(p: THREE.Object3D, shape: CropShape, main: PaletteName, second: PaletteName, z: number): void {
  const T = 0.012; // pressed flat
  const leaf: PaletteName = second === 'green' || second === 'forest' ? second : 'green';
  if (shape === 'root') {
    // A root hanging below its leaves: a teardrop, a thin tail, three leaves up.
    ex(p, [[0, 0.1], [0.09, 0.04], [0.07, -0.08], [0, -0.18], [-0.07, -0.08], [-0.09, 0.04]], T, main, 0, 0.4, z, 0.005);
    bx(p, 0.008, 0.08, T, main, 0, 0.18, z, 0);
    for (const [a, L] of [[-0.45, 0.2], [0, 0.24], [0.45, 0.2]] as const) {
      const l = ex(p, leafPts(L, 0.07), T, leaf, 0, 0.5, z + 0.003, 0.004);
      l.rotation.z = a;
    }
    if (second !== leaf) bx(p, 0.1, 0.02, T, second, 0, 0.46, z + 0.006, 0); // a band at the shoulder
  } else if (shape === 'pumpkin') {
    // A round squash with ribs, a curled stem and one broad leaf.
    for (const [dx, s] of [[-0.06, 0.8], [0.06, 0.8], [0, 1]] as const) disc(p, 0.12 * s, T, main, dx, 0.36, z, 14);
    for (const dx of [-0.04, 0.04]) bx(p, 0.008, 0.18, T, second === leaf ? 'walnut' : second, dx, 0.27, z + 0.01, 0);
    bx(p, 0.02, 0.08, T, 'walnut', 0, 0.47, z + 0.006, 0);
    const l = ex(p, leafPts(0.2, 0.16), T, leaf, 0.04, 0.5, z + 0.003, 0.004);
    l.rotation.z = -0.9;
    bx(p, 0.006, 0.22, T, leaf, -0.08, 0.5, z + 0.003, 0).rotation.z = 0.8; // a curling vine
  } else if (shape === 'mushroom') {
    // A cap and stem, a second little one beside it, gills in the second colour.
    ex(p, [[-0.15, 0], [0.15, 0], [0.12, 0.08], [0, 0.13], [-0.12, 0.08]], T, main, 0, 0.5, z, 0.006);
    bx(p, 0.26, 0.02, T, second, 0, 0.49, z + 0.004, 0);
    bx(p, 0.06, 0.24, T, 'cream', 0, 0.25, z, 0.01);
    ex(p, [[-0.07, 0], [0.07, 0], [0.05, 0.05], [-0.05, 0.05]], T, main, 0.15, 0.34, z, 0.004);
    bx(p, 0.03, 0.12, T, 'cream', 0.15, 0.22, z, 0);
    for (const dx of [-0.08, 0.06]) dot(p, 0.02, 'cream', dx, 0.57, z + 0.01).scale.set(1, 1, 0.3);
  } else if (shape === 'leaf') {
    // A tall stalk: long blades and (barley) a grain head in the main colour.
    for (const [a, x] of [[-0.18, -0.05], [0.0, 0], [0.2, 0.05]] as const) {
      const l = ex(p, leafPts(0.5, 0.06), T, main, x, 0.18, z + (x === 0 ? 0.004 : 0), 0.004);
      l.rotation.z = a;
    }
    for (let i = 0; i < 4; i++) dot(p, 0.025, second, (i % 2 ? 0.025 : -0.025), 0.22 + i * 0.04, z + 0.01).scale.set(1, 1.3, 0.3);
  } else {
    // Berries / plums / a cabbage head: three round fruit on a forked stem with leaves.
    bx(p, 0.008, 0.26, T, leaf, 0, 0.36, z, 0);
    for (const [x, y] of [[-0.08, 0.3], [0.08, 0.32], [0, 0.22]] as const) {
      disc(p, 0.065, T, main, x, y, z + 0.004, 12);
      dot(p, 0.015, second === leaf ? 'white' : second, x - 0.02, y + 0.02, z + 0.012).scale.set(1, 1, 0.3);
    }
    for (const a of [-0.6, 0.6]) {
      const l = ex(p, leafPts(0.16, 0.09), T, leaf, 0, 0.56, z + 0.002, 0.004);
      l.rotation.z = a;
    }
  }
}

/** One pressed bloom: a frame (rank material), cream card, the pressed plant, a glass pane; an ultra rare frame shimmers (live glint). */
function pressedBloom(cropId: string): Build {
  const crop = CROP_TYPES.find((c) => c.id === cropId)!;
  const shape = crop.icon.shape as CropShape;
  const main = crop.icon.colors[0] as PaletteName;
  const second = (crop.icon.colors[1] ?? 'green') as PaletteName;
  return (g) => {
    const W = 0.6;
    const H = 0.76;
    const y0 = 0.12;
    const frame: C = crop.rank === 'ultra_rare' ? brass() : crop.rank === 'rare' ? 'oak' : 'walnut';
    bx(g, W - 0.06, H - 0.06, 0.03, 'cream', 0, y0 + 0.03, WALL + 0.02, 0.005); // the card (its back just off the wall: no z-fight)
    for (const s of [-1, 1]) {
      bx(g, 0.07, H, 0.07, frame, s * (W / 2 - 0.035), y0, WALL + 0.035, 0.015);
      bx(g, W, 0.07, 0.07, frame, 0, s < 0 ? y0 : y0 + H - 0.07, WALL + 0.035, 0.015);
    }
    if (crop.rank === 'rare') {
      for (const s of [-1, 1]) bx(g, 0.015, H - 0.14, 0.015, 'sky', s * (W / 2 - 0.075), y0 + 0.07, WALL + 0.04, 0);
    }
    const P = new THREE.Group();
    P.position.set(0, y0 + 0.02, 0);
    g.add(P);
    pressedPlant(P, shape, main, second, WALL + 0.035);
    // A little name tag under the plant.
    bx(g, 0.18, 0.04, 0.01, 'tan', 0, y0 + 0.09, WALL + 0.035, 0);
    bx(g, W - 0.1, H - 0.1, 0.012, glass('white', 0.18), 0, y0 + 0.05, WALL + 0.065, 0); // the glass
    if (crop.rank === 'ultra_rare') dot(g, 0.025, glow('butter', 1.8), 0, y0 + H - 0.035, WALL + 0.075); // a gilt boss
    if (crop.rank !== 'common') {
      // A light crossing the glass: a slow shimmer on the gilt frames, a rarer, fainter one on the rare oak frames.
      const ultra = crop.rank === 'ultra_rare';
      const G = live(g, 0, y0 + H / 2, WALL + 0.08, { glint: [0.2, ultra ? 4.8 : 7.5] });
      // A soft slanted sheen on the glass (see-through, never a hard white bar).
      bx(G, 0.05, H - 0.24, 0.006, glass('white', ultra ? 0.45 : 0.3), 0, -(H - 0.24) / 2, 0, 0).rotation.z = 0.45;
    }
  };
}

// ---------- WILD CURIOS ----------

// ---- BIRD NEST (common, surface): a ring of woven oak and walnut twigs, a soft lining, three sky-blue speckled eggs. ----
const birdNest: Build = (g) => {
  cy(g, 0.26, 0.18, 0.1, 'walnut', 0, 0, 0, 12);
  ring(g, 0.25, 0.07, 'oak', 0, 0.12, 0, 14);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const t = bx(g, 0.2, 0.02, 0.02, i % 2 ? 'walnut' : 'tan', Math.cos(a) * 0.27, 0.15, Math.sin(a) * 0.27, 0);
    t.rotation.y = -a + Math.PI / 2 + 0.4;
  }
  cy(g, 0.2, 0.2, 0.02, 'tan', 0, 0.1, 0, 12); // the lining
  for (const [x, z, r] of [[-0.07, 0.03, 0.4], [0.07, 0.05, -0.3], [0.0, -0.07, 0.1]] as const) {
    const e = sph(g, 0.065, 'sky', x, 0.17, z);
    e.scale.set(0.85, 1.15, 0.85);
    e.rotation.z = r;
    dot(g, 0.012, 'navy', x + 0.02, 0.2, z + 0.05);
  }
};

// ---- FEATHER JAR (common, surface): a short glass jar with a cord at the neck and three feathers (white, rust, sky) standing in it. ----
const featherJar: Build = (g) => {
  cy(g, 0.13, 0.15, 0.3, glass('pine', 0.5), 0, 0, 0, 12);
  ring(g, 0.12, 0.02, 'tan', 0, 0.26, 0, 12);
  bx(g, 0.014, 0.075, 0.012, 'cream', -0.07, 0.14, 0.12, 0);
  cy(g, 0.11, 0.13, 0.04, 'dusk', 0, 0.3, 0, 12);
  for (const [a, c, x, z] of [[-0.25, 'white', -0.04, -0.03], [0.05, 'rust', 0.0, 0.0], [0.3, 'sky', 0.04, 0.03]] as const) {
    const F = new THREE.Group();
    F.position.set(x, 0.06, z);
    F.rotation.z = a;
    g.add(F);
    bx(F, 0.012, 0.62, 0.012, 'cream', 0, 0, 0, 0); // the quill
    const v = ex(F, leafPts(0.42, 0.1), 0.012, c, 0, 0.3, 0.008, 0.004);
    v.rotation.y = 0;
  }
};

// ---- SPIRAL SHELL (common, surface): a fat sand conch with rose spiral bands and a cream open mouth. ----
const spiralShell: Build = (g) => {
  const S = new THREE.Group();
  S.position.set(0, 0.165, 0);
  S.rotation.z = Math.PI / 2 - 0.2;
  g.add(S);
  cy(S, 0.0, 0.16, 0.36, 'sand', 0, -0.02, 0, 12);
  for (let i = 0; i < 3; i++) ring(S, 0.13 - i * 0.04, 0.02, 'rose', 0, 0.04 + i * 0.09, 0, 12);
  sph(g, 0.1, 'cream', -0.12, 0.155, 0.06).scale.set(0.6, 1, 1);
  dot(g, 0.06, 'rose', -0.14, 0.155, 0.08).scale.set(0.5, 1, 1);
};

// ---- PEBBLE STACK (common, floor): a balanced cairn of five flat stones, largest at the bottom, a tuft of moss at the foot. ----
const pebbleStack: Build = (g) => {
  const stones: [number, number, number, C][] = [[0.36, 0.12, 0.0, matLook('slate', { rough: 0.9 })], [0.28, 0.1, 0.03, matLook('silver', { rough: 0.9 })], [0.22, 0.09, -0.02, 'sand'], [0.16, 0.08, 0.02, matLook('silver', { rough: 0.9 })], [0.1, 0.07, 0.0, matLook('slate', { rough: 0.9 })]];
  let y = 0.014;
  stones.forEach(([r, h, dx, c], i) => {
    sph(g, r, c, dx, y + h / 2, 0).scale.set(1, h / (2 * r), 0.85);
    y += h * 0.95;
    if (i === 0) y += 0.01;
  });
  for (const [x, z] of [[0.3, 0.2], [0.24, 0.26], [-0.3, 0.18]] as const) sph(g, 0.07, 'green', x, 0.045, z).scale.set(1.2, 0.6, 1);
};

// ---- LUCKY HORSESHOE (common, wall): an old steel horseshoe hung ends-up on a nail, silver nail heads, a tan ribbon tied on. ----
const luckyHorseshoe: Build = (g) => {
  dot(g, 0.03, iron('slate'), 0, 0.82, WALL + 0.04);
  rod(g, [0, 0.82, WALL + 0.04], [-0.08, 0.66, WALL + 0.05], 0.008, 'tan', 4);
  rod(g, [0, 0.82, WALL + 0.04], [0.08, 0.66, WALL + 0.05], 0.008, 'tan', 4);
  const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 14, Math.PI * 1.3), iron('steel'));
  shoe.position.set(0, 0.46, WALL + 0.06);
  shoe.rotation.z = -Math.PI / 2 - Math.PI * 0.65; // the arc centred at the bottom: the open ends point up (luck stays in)
  g.add(shoe);
  for (const a of [shoe.rotation.z, shoe.rotation.z + Math.PI * 1.3]) dot(g, 0.052, iron('steel'), Math.cos(a) * 0.2, 0.46 + Math.sin(a) * 0.2, WALL + 0.06); // the heels
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    dot(g, 0.018, 'silver', Math.cos(a) * 0.2, 0.46 + Math.sin(a) * 0.2, WALL + 0.11);
  }
  for (const s of [-1, 1]) cy(g, 0.0, 0.04, 0.06, 'tan', s * 0.04, 0.6, WALL + 0.06, 4).rotation.z = (s * Math.PI) / 2; // the bow
};

/** An acorn (cap down at y): a fat oak nut under a walnut cap with a tiny stalk. */
function acorn(p: THREE.Object3D, x: number, y: number, z: number): void {
  sph(p, 0.05, 'oak', x, y - 0.05, z).scale.set(0.9, 1.15, 0.9);
  sph(p, 0.052, 'walnut', x, y, z).scale.set(1, 0.6, 1);
  bx(p, 0.01, 0.03, 0.01, 'walnut', x, y + 0.02, z, 0);
}

// ---- ACORN GARLAND (rare, wall 40 wide): a twine swag with oak leaves and acorns, sky ribbon bows at the hooks; it sways (live). ----
const acornGarland: Build = (g, w) => {
  const hw = w / 2 - 0.1;
  for (const s of [-1, 1]) {
    dot(g, 0.035, brass(), s * hw, 0.8, WALL + 0.04);
    for (const t of [-1, 1]) cy(g, 0.0, 0.045, 0.08, 'sky', s * hw + t * 0.045, 0.78, WALL + 0.06, 4).rotation.z = (t * Math.PI) / 2;
  }
  const B = live(g, 0, 0.8, WALL + 0.06, { sway: [0.02, 0.25] });
  const sag = (x: number): number => -0.2 * (1 - (x / hw) ** 2);
  for (let i = 0; i < 6; i++) {
    const xa = -hw + (i * 2 * hw) / 6;
    const xb = -hw + ((i + 1) * 2 * hw) / 6;
    rod(B, [xa, sag(xa), 0], [xb, sag(xb), 0], 0.012, 'tan', 4);
  }
  for (let i = 0; i < 7; i++) {
    const x = -hw + ((i + 0.5) * 2 * hw) / 7;
    const y = sag(x);
    const l = ex(B, leafPts(0.16, 0.1), 0.015, i % 2 ? 'forest' : 'orange', x, y, i % 2 ? 0.01 : 0.03, 0.005);
    l.rotation.z = i % 2 ? 2.6 : -2.6;
    if (i % 2 === 0) acorn(B, x + 0.03, y - 0.04, 0.04);
  }
};

// ---- AMBER BUG (rare, surface): a clear orange resin drop on a little oak stand, a dark green beetle caught inside; a glint crosses it. ----
const amberBug: Build = (g) => {
  cy(g, 0.16, 0.18, 0.08, 'oak', 0, 0, 0, 10);
  ring(g, 0.17, 0.015, 'sky', 0, 0.08, 0, 10); // the rare trim
  sph(g, 0.17, glass('orange', 0.6), 0, 0.26, 0).scale.set(1, 1.15, 0.9);
  cy(g, 0.0, 0.08, 0.14, glass('orange', 0.6), 0, 0.42, 0, 8);
  // The beetle: a forest shell, a dusk head, six thin legs.
  sph(g, 0.06, 'forest', 0, 0.26, 0).scale.set(1, 0.6, 1.3);
  dot(g, 0.03, 'dusk', 0, 0.26, 0.08);
  for (const s of [-1, 1]) for (const dz of [-0.04, 0, 0.04]) bx(g, 0.06, 0.008, 0.008, 'dusk', s * 0.07, 0.25, dz, 0).rotation.z = s * 0.3;
  const G = live(g, 0, 0.32, 0.17, { glint: [0.12, 4.0] });
  dot(G, 0.02, glow('white', 2.2), 0, 0, 0);
};

// ---- FOX SKULL (rare, surface): a small cream skull with a long tapering snout, dusk eye holes and little teeth, laid on a mossy slab with
// a sprig of dried flowers; a glint crosses it. ----
const foxSkull: Build = (g) => {
  rb(g, 0.6, 0.06, 0.42, matLook('slate', { rough: 0.9 }), 0, 0, 0, 0.03);
  bx(g, 0.3, 0.012, 0.16, 'green', -0.1, 0.06, -0.08, 0.005); // moss
  sph(g, 0.13, 'cream', 0, 0.17, -0.08).scale.set(1, 0.8, 1);
  const snout = cy(g, 0.05, 0.09, 0.26, 'cream', 0, 0, 0, 8);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.13, 0.11);
  for (const s of [-1, 1]) {
    disc(g, 0.04, 0.02, 'dusk', s * 0.07, 0.2, 0.03, 8).rotation.y = s * 0.5;
    cy(g, 0.0, 0.035, 0.09, 'sand', s * 0.08, 0.24, -0.12, 4).rotation.z = -s * 0.4; // ridge points
  }
  dot(g, 0.018, 'dusk', 0, 0.15, 0.24);
  for (const s of [-1, 1]) bx(g, 0.01, 0.03, 0.01, 'white', s * 0.035, 0.08, 0.2, 0);
  // The dried sprig.
  rod(g, [0.18, 0.07, 0.12], [0.28, 0.08, -0.08], 0.008, 'oak', 4);
  for (const [x, z] of [[0.27, -0.06], [0.24, 0.0], [0.21, 0.07]] as const) dot(g, 0.022, 'sky', x, 0.09, z);
  const G = live(g, 0, 0.22, 0.1, { glint: [0.12, 4.6] });
  dot(G, 0.018, glow('white', 2.2), 0, 0, 0);
};

/** The 19 pressed blooms + the 8 wild curios by furniture type id (registered in models.ts HAND_MADE). */
export const BLOOMS_CURIOS_MODELS: Record<string, Build> = {
  ...Object.fromEntries(CROP_TYPES.map((c) => [`pressed_${c.id}`, pressedBloom(c.id)])),
  curio_bird_nest: birdNest,
  curio_feather_jar: featherJar,
  curio_spiral_shell: spiralShell,
  curio_pebble_stack: pebbleStack,
  curio_lucky_horseshoe: luckyHorseshoe,
  curio_acorn_garland: acornGarland,
  curio_amber_bug: amberBug,
  curio_fox_skull: foxSkull,
};
