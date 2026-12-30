// THE LAST OLD RACKS (24 Dec, owner: "every world a good whole"): rod rack, pick rack, tool rack, smoke rack, boat shelf and curio shelf built from
// the parts of the tavern's fittings (fittings.ts): thick boards with a worn edge, shaped ends, dark iron, no plates or marks.
// Looks only: ids, footprints, tops and the curio shelf's three places are the old ones. Wall pieces have their back on WALL.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FISH_LONG, fishModel } from '../fx/fishModels3d.ts';
import { Craft, type Tone } from './craft.ts';
import { rackEnd } from './fittings.ts';
import { planks } from './homeCraft.ts';

const WALL = -0.06;
type P2 = readonly [number, number];

/** A long rounded wall board, w wide and h high, its foot at y. */
function wallBoard(c: Craft, w: number, h: number, y: number, tone: Tone, t = 0.07): void {
  const k = w / 2;
  const r = h * 0.3;
  c.sawn([[-k + r, 0], [k - r, 0], [k, r], [k, h - r], [k - r, h], [-k + r, h], [-k, h - r], [-k, r]], t, tone, 0, y, WALL + t / 2, { grain: 'x' });
}

/** A coil of rope: `n` turns of radius r, lying flat (up) or hanging against a wall. */
function coil(c: Craft, x: number, y: number, z: number, r: number, n: number, up: boolean): void {
  for (let i = 0; i < n; i++) {
    const k = r - (i % 2) * 0.018;
    c.tube(Array.from({ length: 9 }, (_, j) => {
      const a = (j / 9) * Math.PI * 2 + i;
      return up ? [x + Math.cos(a) * k, y + 0.028 + i * 0.045, z + Math.sin(a) * k] as const : [x + Math.cos(a) * k, y + Math.sin(a) * k, z + i * 0.045] as const;
    }), 0.028, i % 2 ? 'sack' : 'pale', 5, true);
  }
}

/** ROD RACK: three rods stand in a trough and lean in the notches of a rail: cork grips, wooden reels, a painted float on its line. */
export function rodRack(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const W = w * 0.94;
  wallBoard(c, W, 0.2, 0.94, 'chestnut');
  c.board(W * 0.94, 0.06, 0.16, 'oak', 0, 1.0, WALL + 0.13, { edge: 0.018 });
  wallBoard(c, W, 0.24, 0.1, 'chestnut');
  c.board(W * 0.94, 0.05, 0.2, 'oak', 0, 0.11, WALL + 0.15, { edge: 0.016 });
  c.board(W * 0.94, 0.13, 0.05, 'oak', 0, 0.11, WALL + 0.25, { edge: 0.016 });
  const gap = W * 0.29;
  for (const [i, t] of (['honey', 'walnut', 'russet'] as const).entries()) {
    const x = (i - 1) * gap - 0.03;
    c.at([x, 0.15, WALL + 0.16], [0.02, 0, -0.045], 1, () => {
      c.turn([[0, 0], [0.04, 0.01], [0.036, 0.3], [0.024, 0.32], [0.02, 0.7], [0.01, 1.2 - i * 0.04], [0, 1.21 - i * 0.04]], 7, t, 0, 0, 0, { tones: ['pale', 'pale', 'pale', t, t, t] });
      c.turn([[0, -0.045], [0.075, -0.04], [0.075, -0.02], [0.035, -0.015], [0.035, 0.015], [0.075, 0.02], [0.075, 0.04], [0, 0.045]], 9, 'brassDark', 0.0, 0.4, 0.075, { rot: [0, 0, Math.PI / 2], tones: ['brass', 'brassDark', 'brass', 'cream', 'brass', 'brassDark', 'brass'] });
    });
    // The peg that keeps it in its notch.
    c.turn([[0.022, 0], [0.022, 0.1], [0.034, 0.115], [0, 0.14]], 6, 'chestnut', x + 0.09, 1.03, WALL + 0.16, { rot: [Math.PI / 2, 0, 0] });
  }
  const fx = W * 0.44;
  c.board(0.014, 0.42, 0.014, 'cream', fx, 0.66, WALL + 0.215, { edge: 0, trim: true });
  c.turn([[0, 0], [0.05, 0.05], [0.05, 0.09], [0.03, 0.14], [0.012, 0.19], [0, 0.2]], 8, 'wine', fx, 0.5, WALL + 0.215, { tones: ['cream', 'wine', 'wine', 'wine', 'wine'] });
  c.finish(g);
}

/** A pickaxe hanging by its head on two pegs, the miner's pick of the design sheet: thick bevelled arms, a square eye with the haft's wedge
 *  on top, a leather grip and an iron butt. (x, y) = the eye. */
function hungPick(c: Craft, x: number, y: number, z: number, handle: Tone, turn: number): void {
  c.at([x, y, z], [0, 0, turn], 1, () => {
    c.board(0.085, 0.9, 0.08, handle, 0, -0.84, 0, { edge: 0.022, grain: 'y' });
    c.turn([[0, -0.78], [0.06, -0.77], [0.066, -0.72], [0.056, -0.68], [0.066, -0.63], [0.056, -0.59], [0.066, -0.54], [0.06, -0.49], [0, -0.48]], 8, 'wine', 0, 0, 0);
    c.board(0.12, 0.1, 0.112, 'ironDark', 0, -0.88, 0, { edge: 0.024 });
    c.sawn([[-0.315, -0.17], [-0.2, -0.065], [0, -0.05], [0.2, -0.065], [0.315, -0.17], [0.27, 0], [0.16, 0.055], [-0.16, 0.055], [-0.27, 0]], 0.1, 'ironPale', 0, 0, 0, { grain: 'x', edge: 0.028 });
    c.board(0.17, 0.16, 0.16, 'ironDark', 0, -0.09, 0, { edge: 0.03 });
  });
}
/** PICK RACK: two picks side by side on a pegged board, a coil of rope between them. */
export function pickRack(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const W = w * 0.96;
  wallBoard(c, W, 0.24, 1.03, 'chestnut');
  c.board(W * 0.9, 0.08, 0.05, 'oak', 0, 1.11, WALL + 0.08, { edge: 0.016 });
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) c.turn([[0.026, 0], [0.026, 0.14], [0.038, 0.155], [0, 0.18]], 6, 'oak', s * w * 0.24 + t * 0.11, 1.075, WALL + 0.06, { rot: [Math.PI / 2, 0, 0] });
    hungPick(c, s * w * 0.24, 1.17, WALL + 0.17, s < 0 ? 'honey' : 'oak', s * 0.045);
  }
  c.turn([[0.022, 0], [0.022, 0.12], [0.034, 0.13], [0, 0.15]], 6, 'oak', 0, 0.99, WALL + 0.02, { rot: [Math.PI / 2, 0, 0] });
  coil(c, 0, 0.89, WALL + 0.06, 0.105, 2, false);
  c.finish(g);
}

/** TOOL RACK: two sawn ends on block feet, a notched rail; spade, rake, hoe and fork stand in it, a watering can in front. */
export function toolRack(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2 - 0.11;
  const z0 = -0.3;
  for (const s of [-1, 1]) {
    c.board(0.17, 0.12, 0.7, 'chestnut', s * k, 0, -0.08, { edge: 0.03 });
    c.sawn([[0.02, 0.1], [0.5, 0.1], [0.44, 0.24], [0.27, 0.4], [0.24, 1.1], [0.32, 1.22], [0.32, 1.44], [0.2, 1.6], [0.02, 1.6]], 0.11, 'oak', s * k, 0, z0 - 0.06, { rot: [0, -Math.PI / 2, 0], edge: 0.022 });
  }
  planks(c, k * 2 - 0.08, 0.42, 0, 0.98, z0 - 0.02, 4, ['chestnut', 'oak', 'chestnut'], 0.045);
  c.board(k * 2, 0.1, 0.2, 'oak', 0, 1.24, z0 + 0.09, { edge: 0.022, streaks: 2 });
  c.board(k * 2, 0.12, 0.09, 'oak', 0, 0.2, z0 + 0.04, { edge: 0.022 });
  c.board(k * 2 + 0.2, 0.09, 0.34, 'chestnut', 0, 1.6, z0 + 0.1, { edge: 0.028, streaks: 2 });
  const z = z0 + 0.25;
  const pole = (x: number, y: number, tone: Tone): void => {
    c.turn([[0.042, y], [0.038, 1.46], [0, 1.47]], 7, tone, x, 0, z);
    c.turn([[0, 0.83], [0.052, 0.84], [0.056, 0.9], [0.048, 0.93], [0.056, 0.99], [0.048, 1.02], [0.056, 1.08], [0.05, 1.12], [0, 1.13]], 7, 'wine', x, 0, z);
    for (const s of [-1, 1]) c.turn([[0.018, 0], [0.018, 0.1], [0.028, 0.11], [0, 0.13]], 5, 'chestnut', x + s * 0.048, 1.29, z0 + 0.17, { rot: [Math.PI / 2, 0, 0] });
  };
  // Spade.
  pole(-0.63, 0.4, 'honey');
  c.board(0.19, 0.05, 0.055, 'honey', -0.63, 1.44, z, { edge: 0.016 });
  c.sawn([[-0.14, 0.42], [0.14, 0.42], [0.14, 0.18], [0.07, 0.06], [0, 0.03], [-0.07, 0.06], [-0.14, 0.18]], 0.045, 'ironPale', -0.63, 0, z, { edge: 0.014 });
  c.board(0.07, 0.14, 0.075, 'ironDark', -0.63, 0.38, z, { edge: 0.014 });
  // Rake: head up, as one puts it away.
  pole(-0.22, 0.02, 'oak');
  c.board(0.38, 0.07, 0.07, 'chestnut', -0.22, 1.42, z, { edge: 0.018 });
  for (let i = 0; i < 5; i++) c.board(0.028, 0.028, 0.13, 'iron', -0.22 + (i - 2) * 0.083, 1.44, z + 0.08, { edge: 0, trim: true });
  // Hoe.
  pole(0.21, 0.3, 'honey');
  c.board(0.07, 0.12, 0.075, 'ironDark', 0.21, 0.25, z, { edge: 0.014 });
  c.sawn([[-0.13, 0.05], [0.13, 0.05], [0.07, 0.27], [-0.07, 0.27]], 0.04, 'ironPale', 0.21, 0, z + 0.05, { edge: 0.012 });
  // Fork.
  pole(0.62, 0.42, 'oak');
  c.board(0.26, 0.06, 0.055, 'ironPale', 0.62, 0.37, z, { edge: 0.014 });
  for (const x of [-0.105, 0, 0.105]) c.board(0.038, 0.35, 0.04, 'ironPale', 0.62 + x, 0.05, z, { edge: 0.01, grain: 'y' });
  // The watering can.
  c.turn([[0, 0], [0.15, 0], [0.16, 0.03], [0.135, 0.25], [0.11, 0.27], [0, 0.24]], 10, 'pewter', 0.02, 0, 0.27, { tones: ['pewter', 'pewter', 'pewter', 'pewter', 'dark'] });
  c.band(0.146, 0.09, 0.125, 0.012, 10, 'steel', 0.02, 0, 0.27, 0.142);
  c.tube([[0.15, 0.07, 0.27], [0.24, 0.15, 0.27], [0.34, 0.3, 0.27]], 0.026, 'pewter', 6);
  c.turn([[0.025, -0.02], [0.06, 0.035], [0, 0.045]], 8, 'steel', 0.35, 0.31, 0.27, { rot: [0, 0, -0.75] });
  c.tube([[0.11, 0.25, 0.27], [0.08, 0.38, 0.27], [-0.05, 0.4, 0.27], [-0.17, 0.3, 0.27], [-0.13, 0.1, 0.27]], 0.02, 'steel', 5);
  c.finish(g);
}

/** What hangs in the smoke (30 Dec, owner: no flat fish): the silver dace of the fish book, the fish the rack is made with, brown from the smoke. */
export const SMOKED_FISH = 'small/silver_dace';
const SMOKED_LONG = 0.36;
let smoked: { from: THREE.Material; mat: THREE.MeshStandardMaterial } | null = null;
function smokedMat(from: THREE.Material): THREE.MeshStandardMaterial {
  if (smoked?.from !== from) {
    smoked = { from, mat: (from as THREE.MeshStandardMaterial).clone() };
    smoked.mat.color.set('#dc9a5c');
  }
  return smoked.mat;
}
/** One smoked fish hanging by its tail from (x, y) while its file is on the way: a sawn body, 0.36 long. */
function smokedFish(c: Craft, x: number, y: number, tone: Tone, turn: number): void {
  c.at([x, y, 0], [0, turn, 0], 1, () => {
    c.board(0.014, 0.08, 0.014, 'sack', 0, -0.06, 0, { edge: 0, trim: true });
    c.sawn([[0, -0.38], [0.055, -0.33], [0.085, -0.24], [0.055, -0.15], [0.022, -0.105], [0.075, -0.04], [0, -0.06], [-0.075, -0.04], [-0.022, -0.105], [-0.06, -0.15], [-0.08, -0.24], [-0.05, -0.33]], 0.06, tone, 0, 0, 0, { edge: 0.02 });
  });
}
/** SMOKE RACK: two trestles of round poles, nine fish on two rails, a ring of stones for the embers (the glow is the caller's). */
export function smokeRack(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const k = w * 0.43;
  const own = fishModel(SMOKED_FISH);
  const k3 = SMOKED_LONG / FISH_LONG;
  const hung: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) c.beam([s * k, 0.012, t * d * 0.36], [s * k, 1.68, t * -0.05], 0.1, 0.1, t < 0 ? 'oak' : 'chestnut', { edge: 0.026 });
    c.board(0.09, 0.09, d * 0.6, 'chestnut', s * k, 0.32, 0, { edge: 0.022 });
    c.board(0.09, 0.08, d * 0.42, 'chestnut', s * k, 1.0, 0, { edge: 0.02 });
    c.band(0.075, 1.5, 1.6, 0.02, 8, 'sack', s * k, 0, 0);
  }
  for (const [y, n, gap] of [[1.62, 5, 0.31], [1.08, 4, 0.34]] as const) {
    c.beam([-w * 0.485, y + 0.03, 0], [w * 0.485, y + 0.03, 0], 0.075, 0.075, 'oak', { edge: 0.022 });
    for (let i = 0; i < n; i++) {
      const [x, turn] = [(i - (n - 1) / 2) * gap, 0.5 + ((i * 7) % 3) * 0.25];
      if (!own) smokedFish(c, x, y, (['amber', 'copper', 'bread'] as const)[(i + n) % 3]!, turn);
      else {
        c.board(0.014, 0.09, 0.014, 'sack', x, y - 0.065, 0, { edge: 0, trim: true });
        // Nose down, its tail in the string.
        hung.push(own.geo.clone().scale(k3, k3, k3).rotateZ(Math.PI / 2).rotateY(turn).translate(x, y - 0.05 - SMOKED_LONG / 2, 0));
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.at([Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28], [0, -a, 0], 1, () => c.board(0.14, 0.13 + (i % 3) * 0.015, 0.2, i % 2 ? 'stone' : 'stonePale', 0, 0, 0, { edge: 0.035 }));
  }
  c.turn([[0.25, 0.02], [0.2, 0.06], [0, 0.075]], 8, 'soot');
  for (const [a, y] of [[0.4, 0.09], [1.9, 0.12]] as const) c.beam([-Math.cos(a) * 0.19, y, -Math.sin(a) * 0.19], [Math.cos(a) * 0.19, y + 0.01, Math.sin(a) * 0.19], 0.07, 0.07, 'walnut', { edge: 0.018 });
  if (own && hung.length > 0) {
    const all = new THREE.Mesh(mergeGeometries(hung)!, smokedMat(own.mat));
    for (const h of hung) h.dispose();
    all.name = 'smoked';
    g.add(all);
  }
  c.finish(g);
}

const HULL = 7;
/** Half an ellipse as a sawn band: a wide, b deep to the back (outline y = the depth), t thick; t = 0 fills it. */
function halfHull(a: number, b: number, t: number): P2[] {
  const row = (p: number, q: number): P2[] => Array.from({ length: HULL + 1 }, (_, i) => {
    const r = (i / HULL) * Math.PI;
    return [Math.cos(r) * p, Math.sin(r) * q] as const;
  });
  return t ? [...row(a, b), ...row(a - t, b - t).reverse()] : row(a, b);
}
/** BOAT SHELF: half a clinker boat on its end: strakes that lap over each other (the caller paints one), two shelves, a lid. The lid's top is `top`. */
export function boatShelf(g: THREE.Group, w: number, d: number, top: number): void {
  const c = new Craft();
  const [a, b, z] = [w * 0.42, d * 0.68, d * 0.27];
  // A sawn outline laid flat: x stays, its y goes to the back (-z), its thickness stands up.
  const flat = (o: P2[], y: number, h: number, tone: Tone): void => void c.sawn(o, h, tone, 0, y + h / 2, z, { rot: [-Math.PI / 2, 0, 0], grain: 'x', edge: 0.014 });
  const n = 6;
  const h = (top - 0.09 - 0.08) / n;
  for (let i = 0; i < n; i++) flat(halfHull(a + (i % 2 ? 0.026 : 0), b + (i % 2 ? 0.026 : 0), 0.085), 0.08 + i * h, h, i % 2 ? 'oak' : 'chestnut');
  flat(halfHull(a + 0.045, b + 0.045, 0), 0, 0.09, 'chestnut');
  for (const y of [0.58, 1.1]) flat(halfHull(a - 0.075, b - 0.075, 0), y, 0.06, 'honey');
  flat(halfHull(a + 0.06, b + 0.06, 0), top - 0.09, 0.09, 'oak');
  // The gunwales: two thick posts where the hull is cut, an iron strap at foot and head.
  for (const s of [-1, 1]) {
    c.board(0.13, top - 0.17, 0.11, 'oak', s * (a - 0.035), 0.085, z + 0.0, { edge: 0.026, grain: 'y' });
    for (const y of [0.2, top - 0.32]) c.board(0.155, 0.085, 0.135, 'ironDark', s * (a - 0.035), y, z, { edge: 0.014 });
  }
  // What a boat needs: rope, a jar, two floats, a folded net.
  coil(c, -0.3, 0.64, -0.08, 0.14, 3, true);
  c.turn([[0.09, 0], [0.1, 0.05], [0.095, 0.2], [0.06, 0.25], [0.06, 0.29], [0, 0.29]], 8, 'forest', 0.3, 0.64, -0.12, { tones: ['forest', 'forest', 'forest', 'pale', 'pale'] });
  for (const [x, t] of [[-0.28, 'wine'], [-0.05, 'cream']] as const) c.turn([[0, 0], [0.09, 0.04], [0.11, 0.1], [0.09, 0.16], [0, 0.2]], 8, t, x, 1.16, -0.1, { tones: [t, 'cream', t, t] });
  for (const [i, t] of (['sack', 'pale'] as const).entries()) c.board(0.36 - i * 0.05, 0.09, 0.26, t, 0.32, 1.16 + i * 0.085, -0.08, { edge: 0.035 });
  c.board(0.42, 0.13, 0.3, 'pale', 0.18, 0.09, -0.06, { edge: 0.03, streaks: 2 });
  c.finish(g);
}

/** CURIO SHELF: three deep cubbies between shaped ends under an arched crown. Things stand on `ledge` at the places `at`. */
export function curioShelf(g: THREE.Group, w: number, ledge: number, at: readonly number[]): void {
  const c = new Craft(0);
  const k = w * 0.455;
  for (const s of [-1, 1]) rackEnd(c, s * k, 0.02, WALL, 0.29, 1.08, [ledge - 0.05, 0.96], 'chestnut', 0.095);
  planks(c, k * 2 - 0.08, 0.84, 0, ledge - 0.04, WALL + 0.018, 6, ['chestnut'], 0.034);
  c.board(w * 0.985, 0.085, 0.32, 'oak', 0, ledge - 0.06, WALL + 0.165, { edge: 0.024, streaks: 2 });
  c.board(w * 0.96, 0.08, 0.3, 'oak', 0, 0.98, WALL + 0.155, { edge: 0.024, streaks: 2 });
  for (const s of [-1, 1]) c.sawn([[0, 0], [0.21, 0], [0.24, 0.05], [0.15, 0.16], [0.15, 0.56], [0.24, 0.7], [0.24, 0.755], [0, 0.755]], 0.06, 'oak', s * 0.3, ledge + 0.02, WALL + 0.02, { rot: [0, -Math.PI / 2, 0] });
  // A dark cloth under every find: it stands apart from the wood.
  for (const x of at) c.board(0.42, 0.014, 0.2, 'forest', x, ledge + 0.02, WALL + 0.17, { edge: 0, trim: true });
  // The crown and the apron, each sawn from one board.
  const u = k * 0.74;
  c.sawn([[-u, 0], [u, 0], [u * 0.96, 0.05], [u * 0.6, 0.1], [u * 0.3, 0.19], [0, 0.215], [-u * 0.3, 0.19], [-u * 0.6, 0.1], [-u * 0.96, 0.05]], 0.06, 'chestnut', 0, 1.055, WALL + 0.05, { grain: 'x' });
  c.sawn([[-k, 0], [k, 0], [k * 0.9, -0.09], [k * 0.45, -0.05], [0, -0.11], [-k * 0.45, -0.05], [-k * 0.9, -0.09]], 0.05, 'chestnut', 0, ledge - 0.055, WALL + 0.26, { grain: 'x' });
  c.finish(g);
}
