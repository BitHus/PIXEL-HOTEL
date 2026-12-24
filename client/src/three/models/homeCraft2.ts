// THE COMMON HOME SET, SECOND PART (24 Dec, 'Modellen opnieuw' round 24 dec): the store room, the things of a chamber and what hangs on the wall,
// in the joinery of models/homeCraft.ts. Ids, footprints, surface tops, seat heights and fire() spots are the old ones.
import type * as THREE from 'three';
import { bx, type Build, fire, glass } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { door, drawer, grip, jarOf, planks } from './homeCraft.ts';
import { caskOf } from './tavernCraft.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const TAU = Math.PI * 2;

/** A disc on the wall (axis z), its back at z. */
const plate = (c: Craft, r: number, t: number, tone: Tone, x: number, y: number, z: number, sides = 12): Craft =>
  c.turn([[0, 0], [r, 0], [r, t * 0.7], [r * 0.94, t], [0, t]], sides, tone, x, y, z, { rot: [Math.PI / 2, 0, 0] });

// ---------- store and hall ----------

/** A slatted crate on two runners, straw at its rim, a lid of three boards with one lying askew. */
function crate(g: THREE.Group): void {
  const c = new Craft();
  for (const s of [-1, 1]) c.board(0.13, 0.08, 0.84, 'walnut', s * 0.28, 0, 0, { grain: 'z' });
  c.board(0.72, 0.6, 0.72, 'walnut', 0, 0.08, 0, { edge: 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.12, 0.7, 0.12, 'oak', sx * 0.37, 0.03, sz * 0.37, { grain: 'y', cuts: 2 });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const y = 0.09 + i * 0.205;
    const tone: Tone = (i + (s > 0 ? 0 : 1)) % 3 === 1 ? 'pale' : 'honey';
    c.board(0.84, 0.17, 0.05, tone, 0, y, s * 0.4, { streaks: 1, edge: 0.014, cuts: 2 });
    c.board(0.05, 0.17, 0.84, i === 1 ? 'honey' : 'pale', s * 0.4, y, 0, { streaks: 1, edge: 0.014, cuts: 2, grain: 'z' });
  }
  for (let i = 0; i < 3; i++) c.board(0.86, i === 1 ? 0.079 : 0.075, i === 1 ? 0.3 : 0.27, i === 1 ? 'pale' : 'honey', i === 2 ? 0.012 : 0, i === 1 ? 0.718 : 0.722, -0.285 + i * 0.285, { grain: 'x', streaks: 2, edge: 0.018 });
  for (const s of [-1, 1]) for (const z of [-0.285, 0.285]) c.stud([s * 0.33, 0.797, z], [0, 1, 0], 0.02);
  // The rope grip in front.
  c.tube([[-0.17, 0.42, 0.42], [-0.12, 0.32, 0.47], [0.12, 0.32, 0.47], [0.17, 0.42, 0.42]], 0.022, 'sack', 5);
  c.finish(g);
}

/** The coat stand: a turned post on three splayed feet, four upturned pegs; a cloak and a satchel on their pegs, a wide felt hat on the top. */
function coatRack(g: THREE.Group): void {
  const c = new Craft();
  // The coat stand of the seating sheet: a stout square post on four stepped feet, a ball on top, two rings of pegs that end in balls.
  const ball = (x: number, y: number, z: number, r: number): void => { c.turn([[0, -r], [r * 0.72, -r * 0.7], [r, 0], [r * 0.72, r * 0.7], [0, r]], 8, 'honey', x, y, z); };
  c.board(0.15, 1.72, 0.15, 'amber', 0, 0.14, 0, { cuts: 3, streaks: 2, edge: 0.026, grain: 'y' });
  c.board(0.25, 0.12, 0.25, 'oak', 0, 0.26, 0, { edge: 0.03 });
  c.board(0.19, 0.07, 0.19, 'oak', 0, 1.8, 0, { edge: 0.022 });
  c.turn([[0.05, 0], [0.05, 0.06]], 8, 'amber', 0, 1.86, 0);
  ball(0, 1.985, 0, 0.1);
  for (let i = 0; i < 4; i++) c.at([0, 0, 0], [0, (i * Math.PI) / 2, 0], 1, () => {
    c.board(0.16, 0.17, 0.24, 'amber', 0, 0.08, 0.15, { taper: [1, 0.55], lean: [0, -0.05], edge: 0.024 });
    c.board(0.15, 0.1, 0.16, 'oak', 0, 0, 0.31, { edge: 0.026 });
  });
  // Four pegs high up, two lower ones between them.
  for (const [a, y, out] of [[0.25, 1.62, 0.27], [0.75, 1.62, 0.27], [1.25, 1.62, 0.27], [1.75, 1.62, 0.27], [0, 1.36, 0.23], [1, 1.36, 0.23]] as const) {
    const [s, k] = [Math.sin(a * Math.PI), Math.cos(a * Math.PI)];
    c.beam([s * 0.05, y, k * 0.05], [s * out, y + 0.13, k * out], 0.06, 0.06, 'amber', { edge: 0.014 });
    ball(s * (out + 0.02), y + 0.15, k * (out + 0.02), 0.062);
  }
  // The cloak, on the front right peg: shoulders, a fall in folds, a lit lining edge.
  c.at([0.21, -0.03, 0.21], [0, Math.PI / 4, 0], 1, () => {
    c.board(0.2, 0.17, 0.2, 'oxblood', 0, 1.74, 0.02, { edge: 0.05 });
    for (const [x, w, h, t] of [[-0.17, 0.2, 0.98, 'oxblood'], [0, 0.2, 1.03, 'russet'], [0.17, 0.2, 0.98, 'oxblood']] as const) c.board(w, h, 0.17, t === 'russet' ? 'oxbloodDark' : t, x, 1.78 - h, 0.04 + (x ? 0 : -0.02), { edge: 0.03, taper: [0.5, 0.6], lean: [-x * 0.62, 0], grain: 'y' });
    c.board(0.05, 0.08, 0.05, 'brass', 0, 1.7, 0.13, { edge: 0.016 });
  });
  // The hat hangs on the back left peg.
  c.at([-0.25, 1.735, -0.25], [-0.42, Math.PI / 4, 0], 0.86, () => {
    c.turn([[0, 0], [0.31, 0], [0.33, 0.035], [0.18, 0.055], [0.155, 0.19], [0.07, 0.24], [0, 0.22]], 10, 'forest');
    c.band(0.182, 0.055, 0.1, 0.008, 10, 'brass', 0, 0, 0, 0.176);
  });
  c.finish(g);
}

/** The bottle rack: four shelves of crossed laths in an oak case, bottles lying with their necks to you, a few standing places empty. */
function wineRack(g: THREE.Group, w: number): void {
  const c = new Craft();
  const W = w * 0.98;
  const k = W / 2;
  const H = 2.01;
  for (const s of [-1, 1]) {
    for (const z of [0.17, -0.33]) c.board(0.15, H - 0.12, 0.14, 'chestnut', s * (k - 0.1), 0, z, { grain: 'y' });
    planks(c, 0.38, H - 0.3, s * (k - 0.09), 0.14, -0.08, 2, ['oak', 'chestnut'], 0.05, true);
    c.board(0.25, 0.15, 0.7, 'honey', s * (k - 0.115), H - 0.15, -0.08, { edge: 0.034, grain: 'z' });
  }
  planks(c, W - 0.28, H - 0.24, 0, 0.12, -0.35, 5, ['walnut', 'chestnut'], 0.05);
  for (const y of [0.45, 1.45]) c.board(W - 0.28, 0.1, 0.04, 'chestnut', 0, y, -0.39, { edge: 0, trim: true });
  for (let i = 0; i < 2; i++) c.board(W - 0.46, 0.12, 0.33, i ? 'oak' : 'honey', 0, H - 0.126, -0.25 + i * 0.33, { streaks: 2, edge: 0.022, grain: 'x' });
  const rows = [0.17, 0.59, 1.01, 1.43];
  const bottles: Tone[] = ['forest', 'oxblood', 'plum', 'moss'];
  rows.forEach((y, j) => {
    c.board(W - 0.3, 0.06, 0.5, j % 2 ? 'oak' : 'honey', 0, y - 0.06, -0.08, { edge: 0, streaks: 2, grain: 'x' });
    for (let i = 0; i < 4; i++) {
      const x = -W * 0.31 + i * W * 0.2067;
      if (i) c.board(0.055, 0.35, 0.4, 'chestnut', x - W * 0.1033, y, -0.08, { edge: 0, grain: 'y' });
      if ((i + j * 2) % 7 === 3) continue;
      const t = bottles[(i * 3 + j) % 4]!;
      // A bottle on its side: belly, neck, wax.
      c.turn([[0, 0], [0.115, 0.01], [0.115, 0.3], [0.045, 0.4], [0.045, 0.49], [0.055, 0.49], [0.055, 0.55], [0, 0.55]], 7, t, x, y + 0.115, -0.22, { rot: [Math.PI / 2, 0, 0], tones: [t, t, t, t, 'wax', 'wax', 'wax'] });
    }
  });
  c.finish(g);
}

/** The show case: a boarded chest with a strapped front, a glass box with brass corners, three treasures on a blue cloth. */
function displayCase(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  const z = -0.04;
  for (const s of [-1, 1]) {
    for (const sz of [-1, 1]) c.board(0.16, 0.84, 0.15, 'chestnut', s * (k - 0.1), 0, z + sz * 0.3, { grain: 'y', cuts: 2 });
    planks(c, 0.46, 0.68, s * (k - 0.09), 0.12, z, 3, ['oak', 'chestnut'], 0.05, true);
    door(c, s * w * 0.205, 0.12, z + 0.31, w * 0.4, 0.73, s as -1 | 1, ['honey', 'oak']);
    for (const sz of [-1, 1]) {
      c.board(0.07, 0.72, 0.07, 'brass', s * w * 0.455, 0.92, z + sz * 0.325, { edge: 0.016 });
      c.board(0.11, 0.08, 0.11, 'brassDark', s * w * 0.455, 0.93, z + sz * 0.325, { edge: 0.016 });
    }
  }
  planks(c, w - 0.32, 0.68, 0, 0.12, z - 0.31, 5, ['chestnut', 'oak'], 0.05);
  c.board(w * 0.98, 0.1, 0.8, 'honey', 0, 0.84, z, { edge: 0.028, streaks: 3 });
  c.board(w * 0.98, 0.1, 0.8, 'oak', 0, 1.634, z, { edge: 0.034, streaks: 3 });
  c.board(w * 0.84, 0.03, 0.56, 'woad', 0, 0.936, z, { edge: 0.008, trim: true });
  // The treasures: a cut stone on a cushion, a goblet, a small casket.
  c.board(0.28, 0.08, 0.26, 'cream', -0.52, 0.962, z, { edge: 0.034 });
  c.turn([[0, 0], [0.13, 0.1], [0.1, 0.17], [0, 0.18]], 6, 'gem', -0.52, 1.02, z);
  c.turn([[0, 0], [0.11, 0], [0.1, 0.03], [0.035, 0.05], [0.03, 0.16], [0.11, 0.24], [0.13, 0.38], [0.105, 0.38], [0.09, 0.28], [0, 0.26]], 9, 'brass', 0, 0.962, z);
  c.board(0.35, 0.17, 0.25, 'oxblood', 0.52, 0.962, z, { edge: 0.018 });
  c.turn([[0, 0], [0.12, 0], [0.12, 0.34], [0, 0.34]], 8, 'oxblood', 0.69, 1.13, z, { rot: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) c.board(0.04, 0.2, 0.258, 'brass', 0.52 + s * 0.1, 0.963, z, { edge: 0.008 });
  c.board(0.07, 0.09, 0.03, 'brass', 0.52, 1.07, z + 0.125, { edge: 0.01 });
  c.finish(g);
  bx(g, w * 0.88, 0.7, 0.62, glass('sky', 0.16), 0, 0.937, z, 0);
}

/** The tall glazed cabinet, its long side along z: plinth drawers, oak posts, two real shelves with crockery. */
function glassCabinet(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const [k, m] = [w / 2, d / 2];
  c.board(w * 0.9, 0.3, d * 0.92, 'chestnut', 0, 0.03, 0, { edge: 0.026, grain: 'z' });
  for (const s of [-1, 1]) {
    c.at([s * k * 0.9, 0, 0], [0, (s * Math.PI) / 2, 0], 1, () => { for (const x of [-1, 1]) drawer(c, x * d * 0.215, 0.07, 0.01, d * 0.36, 0.22, 'honey'); });
    for (const t of [-1, 0, 1]) c.board(0.1, t ? 1.88 : 1.55, 0.1, 'oak', s * (k - 0.09), t ? 0 : 0.32, t * (m - 0.1), { grain: 'y' });
  }
  for (const [y, t] of [[0.84, 'honey'], [1.36, 'oak']] as const) c.board(w * 0.76, 0.05, d * 0.86, t, 0, y - 0.05, 0, { edge: 0, streaks: 2, grain: 'z' });
  c.board(w * 0.98, 0.14, d * 0.97, 'honey', 0, 1.86, 0, { edge: 0.036, streaks: 3, grain: 'z' });
  c.board(w * 0.7, 0.1, d * 0.76, 'oak', 0, 1.99, 0, { edge: 0.034, grain: 'z' });
  // Below jugs, in the middle standing plates and mugs, on top a row of jars.
  for (const [z, t] of [[-0.5, 'clay'], [0, 'steel'], [0.5, 'clayPale']] as const) c.turn([[0, 0], [0.1, 0], [0.16, 0.14], [0.08, 0.3], [0.11, 0.38], [0, 0.36]], 8, t, 0, 0.33, z);
  for (const [z, t] of [[-0.56, 'foam'], [-0.19, 'royal'], [0.19, 'foam'], [0.56, 'royal']] as const) c.turn([[0, 0], [0.12, 0], [0.16, 0.03], [0, 0.04]], 10, t, 0, 1.0, z, { rot: [0, 0, Math.PI / 2 - 0.16] });
  for (const [z, t] of [[-0.5, 'moss'], [0, 'cream'], [0.5, 'patch']] as const) jarOf(c, 0, 1.36, z, t, 0.13, 0.28, 'oxblood');
  c.finish(g);
  bx(g, w * 0.8, 1.52, d * 0.852, glass('sky', 0.14), 0, 0.335, 0, 0);
}

/** The big plank table (2 x 2): five thick boards on two trestles, a map under a mug-weight. */
function plankTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const b = (d * 0.97) / 5;
  const tones: Tone[] = ['oak', 'honey', 'chestnut', 'honey', 'oak'];
  for (let i = 0; i < 5; i++) c.board(w * (i % 2 ? 0.97 : 0.95), 0.13, b, tones[i]!, 0, 0.69, -d * 0.485 + b * (i + 0.5), { grain: 'x', streaks: 2, cuts: 2, edge: 0.024 });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.32);
    for (const t of [-1, 1]) c.board(0.17, 0.62, 0.17, 'chestnut', x, 0.02, t * (d / 2 - 0.36), { lean: [0, -t * 0.09], grain: 'y', cuts: 2 });
    c.board(0.19, 0.1, d * 0.84, 'chestnut', x, 0.6, 0, { grain: 'z' });
    c.board(0.22, 0.09, d * 0.86, 'walnut', x, 0, 0, { grain: 'z', edge: 0.024 });
  }
  c.board(w - 0.42, 0.12, 0.1, 'oak', 0, 0.26, 0, { streaks: 2 });
  for (const s of [-1, 1]) c.board(0.13, 0.56, 0.13, 'chestnut', s * (w / 2 - 0.32), 0.06, 0, { grain: 'y' });
  c.at([0.12, 0.82, 0.08], [0, 0.18, 0], 1, () => {
    c.board(0.78, 0.012, 0.52, 'wax', 0, 0, 0, { edge: 0, trim: true });
    for (const s of [-1, 1]) c.turn([[0, 0], [0.028, 0], [0.028, 0.54], [0, 0.54]], 6, 'wax', s * 0.39, 0.028, -0.27, { rot: [Math.PI / 2, 0, 0], trim: true });
    c.strip(0.34, 0.03, 'steel', -0.12, 0.0145, -0.06, 0.5);
    c.strip(0.3, 0.03, 'steel', 0.12, 0.0156, -0.1, -0.3);
    c.strip(0.13, 0.11, 'moss', -0.2, 0.0142, 0.13, 0.3);
    c.strip(0.09, 0.09, 'oxblood', 0.22, 0.0146, 0.1, 0.8);
  });
  c.finish(g);
}

/** An upended cask with a round boarded top and a stub of candle. */
function caskTable(g: THREE.Group): void {
  const c = new Craft();
  caskOf(c);
  c.turn([[0, 0], [0.45, 0], [0.47, 0.025], [0.47, 0.06], [0.45, 0.08], [0, 0.08]], 14, 'honey', 0, 0.86, 0, { boards: 4 });
  c.turn([[0, 0], [0.11, 0], [0.14, 0.03], [0.12, 0.034], [0.1, 0.014], [0, 0.014]], 10, 'brass', -0.12, 0.94, -0.1);
  c.turn([[0, 0], [0.08, 0], [0.074, 0.2], [0.055, 0.23], [0, 0.21]], 8, 'wax', -0.12, 0.95, -0.1);
  c.finish(g);
  fire(g, -0.12, 1.215, -0.1, 0.08, 0, 3);
}

/** The arms rack: posts with cap blocks on a sleeper, two notched rails, two spears, a sword and a boarded round shield. */
function weaponRack(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  for (const s of [-1, 1]) {
    c.board(0.2, 0.12, 0.54, 'walnut', s * (k - 0.12), 0, -0.05, { edge: 0.03, grain: 'z' });
    c.board(0.16, 1.5, 0.16, 'chestnut', s * (k - 0.12), 0.08, -0.2, { grain: 'y', cuts: 3 });
    c.board(0.23, 0.14, 0.23, 'honey', s * (k - 0.12), 1.56, -0.2, { edge: 0.036 });
    c.beam([s * (k - 0.12), 0.12, 0.12], [s * (k - 0.12), 0.5, -0.16], 0.09, 0.08, 'oak');
  }
  c.board(w * 0.86, 0.09, 0.4, 'oak', 0, 0.05, -0.02, { streaks: 3, edge: 0.024 });
  for (const y of [0.52, 1.24]) c.board(w * 0.88, 0.14, 0.12, 'honey', 0, y, -0.2, { streaks: 2, cuts: 3 });
  for (const x of [-0.66, -0.4]) {
    c.beam([x, 0.13, 0.04], [x, 1.43, -0.093], 0.055, 0.055, x < -0.5 ? 'pale' : 'oak', { edge: 0.012 });
    c.at([x, 1.39, -0.09], [-0.1, 0, 0], 1, () => {
      c.turn([[0, 0], [0.045, 0], [0.04, 0.09], [0, 0.09]], 6, 'petrol');
      c.turn([[0, 0], [0.035, 0], [0.085, 0.08], [0, 0.29]], 4, 'ironPale', 0, 0.08, 0);
    });
  }
  // The sword stands point down.
  c.at([-0.08, 0.14, 0.0], [-0.09, 0, 0], 1, () => {
    c.at([0, 0.9, 0], [Math.PI, 0, 0], 1, () => c.board(0.13, 0.88, 0.04, 'ironPale', 0, 0, 0, { edge: 0.012, taper: [0.5, 0.7], grain: 'y' }));
    c.board(0.34, 0.07, 0.09, 'brass', 0, 0.9, 0, { edge: 0.022 });
    c.board(0.06, 0.2, 0.06, 'oxblood', 0, 0.96, 0, { edge: 0.016 });
    c.turn([[0, 0], [0.055, 0.03], [0.05, 0.08], [0, 0.1]], 7, 'brass', 0, 1.14, 0);
  });
  c.board(0.08, 0.08, 0.24, 'petrol', 0.5, 0.84, -0.09, { edge: 0.012 });
  c.board(0.09, 0.62, 0.07, 'oak', 0.5, 0.6, -0.2, { grain: 'y' });
  // The shield: painted boards, an iron rim, a boss.
  c.at([0.5, 0.86, 0.02], [-0.1, 0, 0], 1, () => {
    plate(c, 0.35, 0.07, 'petrol', 0, 0, -0.03, 14);
    c.turn([[0, 0], [0.3, 0], [0.26, 0.03], [0, 0.05]], 14, 'oxblood', 0, 0, 0.035, { rot: [Math.PI / 2, 0, 0], boards: 4 });
    c.turn([[0, 0], [0.11, 0], [0.09, 0.05], [0, 0.08]], 8, 'ironPale', 0, 0, 0.07, { rot: [Math.PI / 2, 0, 0] });
  });
  c.finish(g);
}

// ---------- your chamber ----------

/** The blanket chest (a seat, its top at 0.62): boarded, iron straps running over the lid, a folded blanket as cushion. */
export function blanketChestCraft(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const [W, D] = [w * 0.93, d * 0.78];
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) c.board(0.17, 0.46, 0.15, 'chestnut', s * (W / 2 - 0.07), 0, t * (D / 2 - 0.06), { grain: 'y', cuts: 2 });
    planks(c, D - 0.16, 0.34, s * (W / 2 - 0.05), 0.08, 0, 2, ['oak', 'chestnut'], 0.05, true);
  }
  for (const t of [-1, 1]) for (let i = 0; i < 2; i++) c.board(W - 0.2, 0.18, 0.06, i ? 'honey' : 'oak', 0, 0.07 + i * 0.18, t * (D / 2 - 0.05), { streaks: 2, edge: 0.014 });
  for (let i = 0; i < 2; i++) c.board(w * 0.96, 0.11, D * 0.53, i ? 'oak' : 'honey', 0, 0.44, -D * 0.265 + i * D * 0.53, { streaks: 2, edge: 0.03, grain: 'x' });
  for (const s of [-1, 1]) {
    c.board(0.09, 0.02, d * 0.835, 'petrol', s * w * 0.38, 0.545, 0, { edge: 0, trim: true });
    for (const t of [-1, 1]) c.board(0.09, 0.29, 0.025, 'petrol', s * w * 0.38, 0.26, t * (d * 0.41 - 0.004), { edge: 0, trim: true });
    c.tube([[s * (W / 2 - 0.02), 0.34, -0.1], [s * (W / 2 + 0.02), 0.24, -0.09], [s * (W / 2 + 0.02), 0.24, 0.09], [s * (W / 2 - 0.02), 0.34, 0.1]], 0.02, 'sack', 5);
  }
  c.board(0.17, 0.17, 0.03, 'petrol', 0, 0.3, d * 0.41, { edge: 0.01 });
  c.board(0.05, 0.07, 0.02, 'dark', 0, 0.34, d * 0.43, { edge: 0, trim: true });
  // The blanket: folded in two, its hem over the front.
  c.board(w * 0.6, 0.05, d * 0.66, 'woad', 0, 0.55, -0.01, { edge: 0.022, grain: 'z' });
  c.board(w * 0.57, 0.035, d * 0.6, 'woadLit', 0, 0.585, -0.02, { edge: 0.016, grain: 'z' });
  for (const s of [-1, 1]) c.strip(0.04, d * 0.59, 'cream', s * w * 0.22, 0.6225, -0.02);
  c.finish(g);
}

/** The linen press: a tall cupboard with a small pitched crown, two boarded doors, a deep drawer standing open on folded linen. */
export function linenPressCraft(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const k = w / 2;
  const f = d * 0.37;
  for (const s of [-1, 1]) {
    for (const z of [f, -d * 0.4]) {
      c.board(0.21, 0.15, 0.2, 'chestnut', s * (k - 0.11), 0, z, { edge: 0.028 });
      c.board(0.15, 2.12, 0.14, 'chestnut', s * (k - 0.11), 0.1, z, { grain: 'y', cuts: 2 });
    }
    planks(c, d * 0.66, 2, s * (k - 0.1), 0.15, -0.015, 3, ['oak', 'honey', 'chestnut'], 0.05, true);
    door(c, s * w * 0.2, 0.86, f, w * 0.385, 1.28, s as -1 | 1, ['honey', 'oak'], 3);
  }
  planks(c, w - 0.34, 2.02, 0, 0.14, -d * 0.4, 5, ['chestnut', 'oak'], 0.05);
  for (const y of [0.5, 1.6]) c.board(w - 0.34, 0.11, 0.045, 'chestnut', 0, y, -d * 0.4 - 0.045, { edge: 0, trim: true });
  c.board(w - 0.32, 0.09, d * 0.76, 'chestnut', 0, 0.13, -0.01, { edge: 0.02 });
  c.board(w - 0.32, 0.07, d * 0.76, 'chestnut', 0, 0.77, -0.01, { edge: 0.014 });
  c.board(w - 0.32, 0.1, 0.1, 'chestnut', 0, 2.13, f, { edge: 0.02 });
  // The crown: a thick cap and a low roof of two boards on a ridge.
  c.board(w * 0.985, 0.15, d * 0.95, 'honey', 0, 2.2, 0, { edge: 0.036, streaks: 3 });
  for (const s of [-1, 1]) c.beam([s * w * 0.44, 2.37, 0], [0, 2.52, 0], 0.08, d * 0.78, s < 0 ? 'oak' : 'chestnut', { edge: 0.022, grain: 'z' });
  c.board(0.16, 0.13, d * 0.82, 'honey', 0, 2.46, 0, { edge: 0.034, grain: 'z' });
  // The drawer stands a hand open.
  for (const s of [-1, 1]) c.board(0.04, 0.44, 0.5, 'pale', s * w * 0.36, 0.215, f - 0.2, { edge: 0 });
  c.board(w * 0.72, 0.03, 0.5, 'pale', 0, 0.26, f - 0.2, { edge: 0 });
  c.board(w * 0.75, 0.46, 0.06, 'honey', 0, 0.24, f + 0.05, { edge: 0.02, streaks: 3 });
  for (const s of [-1, 1]) grip(c, s * w * 0.2, 0.44, f + 0.08, 0.19);
  for (const [i, t] of (['foam', 'woad', 'foam'] as const).entries()) for (const s of [-1, 1]) c.board(w * 0.31, 0.12, 0.2, s > 0 && i === 1 ? 'patch' : t, s * w * 0.17, 0.32 + i * 0.13, f - 0.06, { edge: 0.036 });
  c.finish(g);
}

/** The wash stand: a splashboard, a bowl of water let into the top, a jug, a towel on its rail, a bucket below. */
export function washstandCraft(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w * 0.37;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    c.board(0.16, 0.1, 0.16, 'oak', sx * k, 0, sz * 0.32, { edge: 0.024 });
    c.board(0.11, sz < 0 ? 1.12 : 0.74, 0.11, 'oak', sx * k, 0.06, sz * 0.32, { grain: 'y' });
  }
  for (let i = 0; i < 2; i++) c.board(w * 0.87, 0.09, 0.4, i ? 'pale' : 'honey', 0, 0.79, -0.2 + i * 0.4, { edge: 0.024, streaks: 2, grain: 'x' });
  c.board(w * 0.66, 0.24, 0.05, 'honey', 0, 0.88, -0.32, { edge: 0.018, streaks: 2 });
  c.board(w * 0.86, 0.08, 0.13, 'oak', 0, 1.13, -0.32, { edge: 0.03 });
  c.board(w * 0.7, 0.05, 0.6, 'chestnut', 0, 0.22, 0, { streaks: 2, edge: 0.012 });
  for (const s of [-1, 1]) c.board(0.05, 0.1, 0.56, 'chestnut', s * k, 0.68, 0, { grain: 'z', edge: 0.012 });
  c.board(w * 0.66, 0.1, 0.05, 'chestnut', 0, 0.68, 0.32, { edge: 0.012 });
  c.turn([[0, 0], [0.16, 0], [0.27, 0.13], [0.285, 0.16], [0.25, 0.16], [0.235, 0.12], [0, 0.12]], 12, 'foam', -0.08, 0.88, 0.08, { tones: ['foam', 'foam', 'royal', 'foam', 'foam', 'water'] });
  c.turn([[0, 0], [0.08, 0], [0.125, 0.09], [0.06, 0.24], [0.085, 0.32], [0.06, 0.32], [0, 0.28]], 9, 'foam', 0.28, 0.88, -0.15, { tones: ['foam', 'royal'] });
  c.tube([[0.34, 1.16, -0.15], [0.42, 1.14, -0.15], [0.41, 1.02, -0.15], [0.38, 0.98, -0.15]], 0.018, 'royal', 5);
  // The towel hangs over the front rail; the bucket stands on the board.
  c.board(0.26, 0.3, 0.035, 'cream', 0.14, 0.47, 0.365, { edge: 0.014, grain: 'y' });
  c.board(0.265, 0.04, 0.012, 'woad', 0.14, 0.53, 0.384, { edge: 0, trim: true });
  c.turn([[0, 0], [0.13, 0], [0.17, 0.26], [0.145, 0.26], [0.13, 0.2], [0, 0.2]], 9, 'honey', -0.12, 0.27, 0, { staves: true, tones: ['honey', 'honey', 'honey', 'dark', 'dark'] });
  c.band(0.151, 0.1, 0.14, 0.012, 9, 'petrol', -0.12, 0.27, 0, 0.158);
  c.finish(g);
}

/** The music box: a small walnut casket, its lid open on a blue lining, a comb and pinned drum, a brass crank. */
function musicBox(g: THREE.Group): void {
  const c = new Craft(0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.11, 0.07, 0.11, 'brassDark', sx * 0.24, 0, 0.02 + sz * 0.16, { edge: 0.018 });
  c.board(0.58, 0.21, 0.42, 'walnut', 0, 0.04, 0.02, { edge: 0.022, streaks: 3 });
  c.board(0.61, 0.045, 0.45, 'chestnut', 0, 0.225, 0.02, { edge: 0.014 });
  c.board(0.49, 0.012, 0.33, 'woad', 0, 0.266, 0.02, { edge: 0, trim: true });
  c.turn([[0, 0], [0.06, 0], [0.06, 0.32], [0, 0.32]], 8, 'brass', 0.16, 0.32, -0.02, { rot: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 6; i++) c.board(0.035, 0.022, 0.11, i % 2 ? 'ironPale' : 'steel', -0.12 + i * 0.05, 0.31, 0.1, { edge: 0 });
  c.board(0.34, 0.05, 0.05, 'brassDark', 0, 0.27, 0.16, { edge: 0.01 });
  c.at([0, 0.262, -0.2], [-0.24, 0, 0], 1, () => {
    c.board(0.61, 0.37, 0.06, 'walnut', 0, 0, 0, { edge: 0.02, grain: 'x', streaks: 2 });
    c.board(0.5, 0.27, 0.014, 'woad', 0, 0.05, 0.034, { edge: 0, trim: true });
  });
  c.board(0.11, 0.09, 0.02, 'brass', 0, 0.14, 0.236, { edge: 0.008 });
  c.tube([[0.28, 0.14, 0.02], [0.4, 0.14, 0.02], [0.4, 0.27, 0.05]], 0.02, 'brass', 5);
  c.turn([[0, 0], [0.045, 0.01], [0.045, 0.05], [0, 0.07]], 7, 'oxblood', 0.4, 0.255, 0.047);
  c.finish(g);
}

// ---------- on the wall ----------

/** The wall clock: a little house with a roof of two boards, a cream face, a swinging weight and two cones on chains. */
function wallClock(g: THREE.Group): void {
  const c = new Craft(0);
  c.board(0.46, 0.62, 0.17, 'chestnut', 0, 0.6, WALL + 0.09, { edge: 0.02, grain: 'y', streaks: 2 });
  c.board(0.58, 0.09, 0.22, 'honey', 0, 0.53, WALL + 0.115, { edge: 0.026 });
  for (const s of [-1, 1]) c.beam([s * 0.34, 1.1, WALL + 0.12], [0, 1.33, WALL + 0.12], 0.085, 0.23, 'honey', { edge: 0.02, grain: 'z' });
  c.board(0.13, 0.12, 0.25, 'oak', 0, 1.27, WALL + 0.125, { edge: 0.03, grain: 'z' });
  c.turn([[0, 0], [0.19, 0], [0.19, 0.03], [0.165, 0.045], [0.16, 0.025], [0, 0.025]], 12, 'brass', 0, 0.88, WALL + 0.17, { rot: [Math.PI / 2, 0, 0], tones: ['brass', 'brass', 'brass', 'brass', 'foam'] });
  for (let i = 0; i < 4; i++) c.board(0.02, 0.035, 0.008, 'dark', Math.sin((i * TAU) / 4) * 0.135, 0.8625 + Math.cos((i * TAU) / 4) * 0.135, WALL + 0.199, { edge: 0, trim: true });
  c.beam([0, 0.88, WALL + 0.206], [0, 0.99, WALL + 0.206], 0.026, 0.01, 'dark', { edge: 0, trim: true });
  c.beam([-0.005, 0.88, WALL + 0.21], [0.075, 0.9, WALL + 0.21], 0.026, 0.01, 'dark', { edge: 0, trim: true });
  c.board(0.03, 0.34, 0.02, 'brassDark', 0, 0.21, WALL + 0.11, { edge: 0 });
  plate(c, 0.085, 0.035, 'brass', 0, 0.2, WALL + 0.1, 9);
  for (const [x, y] of [[-0.16, 0.3], [0.16, 0.18]] as const) {
    c.board(0.014, 0.55 - y - 0.1, 0.014, 'petrol', x, y + 0.12, WALL + 0.11, { edge: 0 });
    c.turn([[0, 0], [0.04, 0.03], [0.045, 0.12], [0, 0.16]], 6, 'brassDark', x, y, WALL + 0.11);
  }
  c.finish(g);
}

/** The mirror: eight oak pieces round a pale glass, a small shelf with a comb and a pot. */
function wallMirror(g: THREE.Group): void {
  const c = new Craft(0);
  const at = (i: number, r: number): [number, number, number] => [Math.sin(((i + 0.5) / 8) * TAU) * r, 0.93 + Math.cos(((i + 0.5) / 8) * TAU) * r, WALL + 0.06];
  c.board(0.56, 0.6, 0.02, 'chestnut', 0, 0.4, WALL + 0.012, { edge: 0 });
  c.at([0, 0.93, WALL + 0.02], [Math.PI / 2, 0, 0], 1, () => c.turn([[0, 0], [0.4, 0], [0.4, 0.03], [0, 0.03]], 8, 'steel', 0, 0, 0, { rot: [0, Math.PI / 8, 0] }));
  for (const [x, y, l] of [[-0.09, 0.98, 0.36], [0.02, 0.9, 0.24]] as const) c.board(0.045, l, 0.008, 'foam', x, y - l / 2 + 0.05, WALL + 0.052, { edge: 0, trim: true, rot: [0, 0, -0.5] });
  for (let i = 0; i < 8; i++) c.beam(at(i, 0.42), at(i + 1, 0.42), 0.11, i % 2 ? 0.11 : 0.1, i % 2 ? 'honey' : 'oak', { edge: 0.026 });
  c.board(0.6, 0.06, 0.2, 'honey', 0, 0.34, WALL + 0.1, { edge: 0.018, streaks: 2 });
  for (const s of [-1, 1]) c.beam([s * 0.2, 0.22, WALL + 0.03], [s * 0.2, 0.35, WALL + 0.14], 0.05, 0.05, 'chestnut', { edge: 0.01 });
  jarOf(c, 0.17, 0.4, WALL + 0.11, 'royal', 0.055, 0.1, 'cream');
  c.board(0.18, 0.02, 0.05, 'cream', -0.12, 0.4, WALL + 0.13, { edge: 0, rot: [0, 0.3, 0] });
  c.finish(g);
}

/** The menu board: slate in a stout oak frame under a small ledge roof, chalk lines, a chalk and a rag on the ledge. */
function menuBoard(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const W = w * 0.76;
  c.board(W - 0.1, 0.84, 0.05, 'petrol', 0, 0.34, WALL + 0.035, { edge: 0 });
  for (const s of [-1, 1]) c.board(0.1, 0.98, 0.1, 'oak', s * (W / 2 - 0.03), 0.26, WALL + 0.05, { grain: 'y', cuts: 2, edge: 0.02 });
  c.board(W, 0.1, 0.09, 'honey', 0, 0.28, WALL + 0.05, { edge: 0.02 });
  c.board(W + 0.16, 0.1, 0.18, 'honey', 0, 1.2, WALL + 0.09, { edge: 0.028, streaks: 2 });
  c.board(W * 0.5, 0.055, 0.01, 'patch', 0, 1.07, WALL + 0.063, { edge: 0, trim: true });
  for (let i = 0; i < 4; i++) {
    const l = [0.36, 0.3, 0.38, 0.26][i]! * (w / 1.25);
    c.board(l, 0.035, 0.01, 'foam', -W * 0.38 + l / 2 + 0.02, 0.94 - i * 0.135, WALL + 0.063, { edge: 0, trim: true });
    c.board(0.06, 0.055, 0.01, i % 2 ? 'patch' : 'foam', W * 0.32, 0.93 - i * 0.135, WALL + 0.063, { edge: 0, trim: true });
  }
  c.board(W * 0.9, 0.05, 0.16, 'oak', 0, 0.24, WALL + 0.1, { edge: 0.014 });
  c.board(0.13, 0.03, 0.03, 'foam', -0.14, 0.29, WALL + 0.14, { edge: 0.006, rot: [0, 0.3, 0] });
  c.board(0.16, 0.05, 0.09, 'woad', 0.17, 0.288, WALL + 0.13, { edge: 0.016, rot: [0, -0.2, 0] });
  c.finish(g);
}

/** The dart board on its boarded back: four rings with raised edges, three darts. */
function dartboard(g: THREE.Group): void {
  const c = new Craft(0);
  planks(c, 0.68, 0.72, 0, 0.63, WALL + 0.025, 3, ['oak', 'chestnut', 'honey'], 0.05);
  for (const y of [0.64, 1.27]) c.board(0.72, 0.07, 0.03, 'chestnut', 0, y, WALL + 0.055, { edge: 0.01 });
  for (const [i, [r, t]] of ([[0.31, 'walnut'], [0.265, 'cream'], [0.2, 'oxblood'], [0.135, 'cream'], [0.065, 'oxblood']] as const).entries()) c.turn([[0, 0], [r, 0], [r, 0.04], [0, 0.04]], i > 3 ? 8 : 14, t, 0, 0.99, WALL + 0.05 + i * 0.01, { rot: [Math.PI / 2, 0, 0] });
  for (const [x, y, t] of [[0.04, 1.02, 'woad'], [-0.14, 0.88, 'sun'], [0.17, 1.1, 'woad']] as const) {
    c.beam([x, y, WALL + 0.1], [x + 0.03, y + 0.03, WALL + 0.32], 0.028, 0.028, 'brass', { edge: 0 });
    c.board(0.1, 0.014, 0.07, t, x + 0.03, y + 0.022, WALL + 0.306, { edge: 0, trim: true });
    c.board(0.014, 0.1, 0.08, t, x + 0.03, y - 0.02, WALL + 0.31, { edge: 0, trim: true });
  }
  c.finish(g);
}

/** The house sign: an iron arm with a brace, a boarded sign on two chains with a wooden mug cut proud on both sides. */
function sign(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  c.board(0.12, 0.42, 0.05, 'petrol', 0, 1.24, WALL + 0.025, { edge: 0.014 });
  c.board(0.055, 0.055, 0.56, 'petrol', 0, 1.56, WALL + 0.3, { edge: 0.012, grain: 'z' });
  c.beam([0, 1.28, WALL + 0.04], [0, 1.56, WALL + 0.34], 0.04, 0.04, 'petrol', { edge: 0 });
  c.board(w * 0.6, 0.05, 0.05, 'petrol', 0, 1.51, 0.34, { edge: 0.012 });
  for (const s of [-1, 1]) c.board(0.03, 0.2, 0.03, 'petrol', s * 0.28, 1.33, 0.34, { edge: 0 });
  for (let i = 0; i < 3; i++) c.board(w * (i === 1 ? 0.76 : 0.72), 0.2, 0.08, (['honey', 'oak', 'honey'] as const)[i]!, 0, 0.72 + i * 0.2, 0.34, { streaks: 2, edge: 0.02, grain: 'x' });
  for (const s of [-1, 1]) {
    c.board(0.07, 0.63, 0.11, 'chestnut', s * w * 0.32, 0.705, 0.34, { grain: 'y', edge: 0.016 });
    c.at([-0.03 * s, 0.83, 0.34], [0, s > 0 ? 0 : Math.PI, 0], 1, () => {
      c.board(0.24, 0.26, 0.04, 'ale', 0, 0, 0.055, { edge: 0.014, grain: 'y' });
      c.board(0.3, 0.1, 0.06, 'foam', 0, 0.23, 0.06, { edge: 0.03 });
      c.board(0.1, 0.035, 0.035, 'ale', 0.16, 0.17, 0.055, { edge: 0 });
      c.board(0.1, 0.035, 0.035, 'ale', 0.16, 0.04, 0.055, { edge: 0 });
      c.board(0.035, 0.175, 0.045, 'ale', 0.2, 0.035, 0.055, { edge: 0 });
    });
  }
  c.finish(g);
}

/** Plain hanging cloth on an oak pole: a wide field, a darker hem each side, a cream band, three cut tails. No emblem (owner 24 Dec). */
function banner(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const W = Math.min(0.8, w * 0.8);
  c.turn([[0, 0], [0.036, 0], [0.036, W + 0.1], [0, W + 0.1]], 7, 'chestnut', W / 2 + 0.05, 1.62, WALL + 0.09, { rot: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) {
    c.turn([[0, 0], [0.055, 0.01], [0.055, 0.05], [0, 0.07]], 7, 'brass', s * (W / 2 + 0.05), 1.62, WALL + 0.09, { rot: [0, 0, (-s * Math.PI) / 2] });
    c.board(0.045, 0.06, 0.12, 'petrol', s * (W / 2 - 0.12), 1.59, WALL + 0.06, { edge: 0 });
  }
  const n = 3;
  const sw = W / n;
  for (let i = 0; i < n; i++) {
    const x = (i - 1) * sw;
    const mid = i === 1;
    c.board(sw, 1.14, mid ? 0.06 : 0.045, mid ? 'oxblood' : 'oxbloodDark', x, 0.5, WALL + 0.09, { edge: 0.01, grain: 'y', streaks: 1 });
    c.at([x, 0.5, WALL + 0.09], [Math.PI, 0, 0], 1, () => c.board(sw, mid ? 0.38 : 0.26, mid ? 0.058 : 0.043, mid ? 'oxblood' : 'oxbloodDark', 0, 0, 0, { edge: 0, taper: [0.06, 1], grain: 'y' }));
  }
  c.board(W + 0.012, 0.1, 0.075, 'cream', 0, 1.36, WALL + 0.09, { edge: 0.008 });
  c.board(W + 0.012, 0.05, 0.075, 'patch', 0, 0.55, WALL + 0.09, { edge: 0.008 });
  c.finish(g);
}

/** The curtained window: an oak frame with real glazing bars over a night pane, linen curtains caught at the waist, a herb pot on the sill. */
function windowCurtains(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const fw = w * 0.62;
  c.board(fw - 0.1, 1.12, 0.03, 'gem', 0, 0.34, WALL + 0.045, { edge: 0 });
  for (const s of [-1, 1]) c.board(0.13, 1.24, 0.12, 'oak', s * (fw / 2 - 0.04), 0.28, WALL + 0.06, { grain: 'y', cuts: 2, edge: 0.024 });
  c.board(fw + 0.1, 0.14, 0.14, 'honey', 0, 1.42, WALL + 0.07, { edge: 0.03 });
  c.board(0.07, 1.12, 0.06, 'oak', 0, 0.33, WALL + 0.07, { grain: 'y', edge: 0.012 });
  for (const y of [0.68, 1.04]) c.board(fw - 0.12, 0.05, 0.05, 'oak', 0, y, WALL + 0.068, { edge: 0 });
  c.board(0.05, 0.3, 0.006, 'foam', -0.3, 1.08, WALL + 0.064, { edge: 0, trim: true, rot: [0, 0, -0.5] });
  c.board(fw + 0.2, 0.09, 0.24, 'honey', 0, 0.21, WALL + 0.12, { edge: 0.026, streaks: 2 });
  c.turn([[0, 0], [0.04, 0], [0.04, w * 0.98], [0, w * 0.98]], 7, 'chestnut', w * 0.49, 1.68, WALL + 0.15, { rot: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) {
    c.turn([[0, 0], [0.065, 0.01], [0.065, 0.055], [0, 0.075]], 7, 'brass', s * w * 0.485, 1.68, WALL + 0.15, { rot: [0, 0, (-s * Math.PI) / 2] });
    // Three folds, wide on the pole, narrow at the tie, wide again below.
    for (const f of [-1, 0, 1]) {
      const [x0, x1, t] = [s * w * 0.375 + f * 0.155, s * w * 0.4 + f * 0.09, f ? ('woad' as const) : ('woadLit' as const)];
      const z = WALL + (f ? 0.14 : 0.165);
      c.beam([x0, 1.7, z], [x1, 0.78, z], 0.17, 0.09, t, { edge: 0.022, grain: 'y' });
      c.beam([x1, 0.8, z], [x0 - f * 0.02, 0.1, z], 0.165, 0.09, t, { edge: 0.022, grain: 'y' });
    }
    c.board(0.38, 0.09, 0.17, 'cream', s * w * 0.4, 0.74, WALL + 0.15, { edge: 0.026 });
  }
  jarOf(c, 0.12, 0.3, WALL + 0.14, 'clay', 0.085, 0.14, 'dark');
  for (const [x, y] of [[0.06, 0.42], [0.12, 0.47], [0.19, 0.42]] as const) c.turn([[0, 0], [0.055, 0.04], [0.045, 0.1], [0, 0.14]], 6, x > 0.1 && x < 0.15 ? 'leaf' : 'leafDark', x, y, WALL + 0.14);
  c.finish(g);
}

export const HOME_CRAFT_MODELS_2: Record<string, Build> = {
  crate,
  coat_rack: coatRack,
  wine_rack: (g, w) => wineRack(g, w),
  display_case: (g, w) => displayCase(g, w),
  glass_cabinet: glassCabinet,
  plank_table: plankTable,
  cask_table: caskTable,
  weapon_rack: (g, w) => weaponRack(g, w),
  music_box: musicBox,
  wall_clock: wallClock,
  wall_mirror: wallMirror,
  menu_board: (g, w) => menuBoard(g, w),
  dartboard,
  sign: (g, w) => sign(g, w),
  banner: (g, w) => banner(g, w),
  window_curtains: (g, w) => windowCurtains(g, w),
};
