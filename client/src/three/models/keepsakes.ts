// RG2 KEEPSAKES (artist 9 Dec): the six regulars' keepsakes (shared/data/furniture/regulars.json), each its OWN chunky model in the
// language of models/chunky*.ts (fat rounded parts, 3 tones per material, light from the top-left, no black surfaces). Each one is a
// treasured personal thing that tells its owner's story (shared/data/regulars.json story steps), and all six carry the same mark:
// a small red KEEPSAKE HEART with a gold rim (the friendship hearts of the Book and the name tag), so a keepsake reads as one family.
// They replace the old modelOf + tint stand-ins (HAND_MADE wins over modelOf in models.ts). Footprints and heights follow the data.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';
import { fatBarrel, rb, sph } from './chunky.ts';
import { cyX, disc, dot, ex } from './chunky2.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const m = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** A heart outline (x, y), point down, about 2s wide. */
const heartPts = (s: number): [number, number][] =>
  Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * Math.PI * 2;
    return [(Math.sin(t) ** 3 * s), ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) * s] as [number, number];
  });

/** THE KEEPSAKE MARK: a red heart on a slightly bigger gold heart, facing +z (turn = rotation y). (x, y, z) = its centre. */
function keepHeart(g: THREE.Object3D, x: number, y: number, z: number, s = 0.07, turn = 0): THREE.Group {
  const h = new THREE.Group();
  ex(h, heartPts(s * 1.28), 0.02, brass(), 0, 0, 0, 0.012);
  ex(h, heartPts(s), 0.025, 'red', 0, s * 0.03, 0.02, 0.012);
  h.position.set(x, y, z);
  h.rotation.y = turn;
  g.add(h);
  return h;
}

/** A ball with fewer faces than sph (8 x 5): leaves, petals, floats. */
function ball(g: THREE.Object3D, r: number, c: C, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 5), m(c));
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

/** A half loop (handle, bail) in the x-y plane, centre (x, y, z); r = radius, t = thickness. */
function loop(g: THREE.Object3D, r: number, t: number, c: C, x: number, y: number, z: number, arc = Math.PI): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, t, 5, 10, arc), m(c));
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

// ---- HOB'S FLOUR BARREL: his dad's mill barrel, flour heaped over the rim, a burlap sack slumped on top, the scoop stuck in,
// the mill wheel painted on the front, and the girl's hairpin (she fixed the wheel with it) pushed into the sack. ----
function flourBarrel(g: THREE.Group): void {
  fatBarrel(g, 0, 0, 0, 1.04, 'oak', iron('walnut'), 'cream', false);
  // Flour heaped over the rim (white crown, cream drifts).
  sph(g, 0.34, 'white', 0.04, 0.95, 0.06).scale.set(1, 0.42, 0.95);
  sph(g, 0.16, 'cream', -0.2, 0.97, 0.16).scale.set(1, 0.5, 1);
  sph(g, 0.12, 'white', 0.24, 0.98, -0.12).scale.set(1, 0.55, 1);
  // A spill of flour down the front stave.
  rb(g, 0.12, 0.16, 0.04, 'white', -0.12, 0.78, 0.395, 0.02);
  // THE MILL WHEEL painted on the front: a cream disc, a walnut rim and four spokes, a tan hub.
  disc(g, 0.17, 0.03, 'cream', 0, 0.46, 0.445, 14);
  ring(g, 0.15, 0.02, 'walnut', 0, 0.46, 0.462, 12).rotation.x = 0;
  for (const a of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
    const s = bx(g, 0.27, 0.025, 0.012, 'walnut', 0, 0.4475, 0.465, 0);
    s.position.y = 0.46;
    s.rotation.z = a;
  }
  dot(g, 0.04, 'tan', 0, 0.46, 0.47);
  // The burlap flour sack lying slumped over the back rim (a fat soft pillow, NOT upright: upright it read as a little person),
  // its tied neck flopped to the left with a frayed tuft, a walnut stamp of the wheel on its front.
  const sack = rb(g, 0.56, 0.26, 0.34, 'sand', -0.02, 0.9, -0.15, 0.12, 2);
  sack.rotation.set(0.28, 0, 0.08);
  rod(g, [-0.26, 1.02, -0.16], [-0.38, 1.0, -0.12], 0.055, 'tan', 8);
  const tuft = cy(g, 0.03, 0.09, 0.1, 'sand', 0, 0, 0, 8);
  tuft.position.set(-0.43, 0.99, -0.11);
  tuft.rotation.z = Math.PI / 2;
  ring(g, 0.06, 0.014, 'walnut', 0.02, 1.08, -0.0, 10).rotation.x = -0.3;
  // The scoop, stuck in the flour.
  rod(g, [0.14, 1.0, 0.14], [0.3, 1.5, 0.24], 0.035, 'tan', 6);
  sph(g, 0.1, 'oak', 0.12, 0.98, 0.12).scale.set(1, 0.55, 1);
  // The hairpin in the sack: a brass pin with a rose bead.
  rod(g, [0.08, 1.12, -0.02], [0.2, 1.28, 0.02], 0.012, brass(), 4);
  dot(g, 0.035, 'rose', 0.2, 1.28, 0.02);
  // The keepsake heart hangs from the lower hoop on a twine.
  rod(g, [0.28, 0.83, 0.28], [0.33, 0.64, 0.36], 0.01, 'tan', 3);
  keepHeart(g, 0.33, 0.6, 0.37, 0.065, 0.6);
}

// ---- MAUDIE'S WASHING BASKET: an oval wicker basket of folded linen, the washboard behind, her mother's letters tied in a red
// string on top, and the key from the old well on an orchid ribbon round the handle. ----
function washingBasket(g: THREE.Group): void {
  const b = new THREE.Group();
  b.scale.set(1, 1, 0.74);
  g.add(b);
  cy(b, 0.42, 0.33, 0.36, 'sand', 0, 0, 0, 16);
  for (const [y, r] of [[0.1, 0.36], [0.2, 0.39], [0.29, 0.41]] as const) ring(b, r, 0.022, 'tan', 0, y, 0, 14);
  ring(b, 0.43, 0.055, 'oak', 0, 0.37, 0, 16);
  cy(b, 0.37, 0.37, 0.04, 'white', 0, 0.33, 0, 12);
  // The two side handles.
  for (const s of [-1, 1]) {
    const h = loop(g, 0.09, 0.028, 'oak', s * 0.42, 0.37, 0, Math.PI);
    h.rotation.y = Math.PI / 2;
  }
  // The washboard leaning in at the back: oak frame, tan ribs.
  const board = new THREE.Group();
  board.position.set(-0.04, 0.2, -0.17);
  board.rotation.x = -0.22;
  g.add(board);
  rb(board, 0.42, 0.72, 0.05, 'oak', 0, 0, 0, 0.03);
  for (let i = 0; i < 6; i++) cyX(board, 0.022, 0.3, 'tan', 0, 0.34 + i * 0.055, 0.03, 6);
  rb(board, 0.46, 0.08, 0.07, 'tan', 0, 0.66, 0, 0.03);
  // Folded linen: a white, a sky and a rose cloth, a cloth hanging over the front rim.
  rb(g, 0.5, 0.11, 0.3, 'white', 0.02, 0.36, 0.02, 0.04);
  rb(g, 0.42, 0.1, 0.26, 'sky', -0.03, 0.46, 0.04, 0.04).rotation.y = 0.12;
  rb(g, 0.36, 0.09, 0.22, 'rose', 0.04, 0.55, 0.05, 0.035).rotation.y = -0.1;
  rb(g, 0.22, 0.2, 0.04, 'white', 0.16, 0.22, 0.3, 0.02).rotation.x = 0.18;
  // Her mother's letters: three cream envelopes tied with a crimson string, a red wax seal.
  const lt = new THREE.Group();
  lt.position.set(0.02, 0.64, 0.06);
  lt.rotation.y = 0.3;
  g.add(lt);
  for (let i = 0; i < 3; i++) rb(lt, 0.22, 0.028, 0.15, 'cream', (i - 1) * 0.012, i * 0.03, (1 - i) * 0.01, 0.01);
  bx(lt, 0.24, 0.1, 0.014, 'red', 0, -0.005, 0.01, 0);
  bx(lt, 0.014, 0.1, 0.185, 'red', 0.03, -0.005, 0, 0);
  dot(lt, 0.03, 'red', 0.03, 0.095, 0.03);
  // The key on its ribbon, hanging from the right handle.
  rod(g, [0.43, 0.46, 0.02], [0.45, 0.26, 0.1], 0.012, 'rose', 4);
  ring(g, 0.04, 0.012, brass(), 0.45, 0.24, 0.1, 10).rotation.x = 0;
  rod(g, [0.45, 0.2, 0.1], [0.45, 0.06, 0.1], 0.014, brass(), 5);
  bx(g, 0.04, 0.025, 0.014, brass(), 0.475, 0.07, 0.1, 0);
  bx(g, 0.03, 0.025, 0.014, brass(), 0.47, 0.12, 0.1, 0);
  // The keepsake heart on the basket front.
  keepHeart(g, -0.12, 0.2, 0.3, 0.065);
}

// ---- TAM'S LUCKY NET: hung on the wall from the oar he rowed across the lake with; red and cream floats on the foot rope, a sky
// ribbon on the oar, and a carved gold perch charm in the middle (the perch he means to catch). ----
function luckyNet(g: THREE.Group, w: number): void {
  const y0 = 1.34, z = WALL + 0.1;
  // Two walnut wall pegs and the oar on them: shaft, grip on the left, blade on the right.
  for (const s of [-1, 1]) rb(g, 0.08, 0.1, 0.14, 'walnut', s * w * 0.3, y0 - 0.08, WALL + 0.07, 0.025);
  cyX(g, 0.04, w * 0.66, 'oak', -w * 0.06, y0, z, 8);
  cyX(g, 0.05, 0.12, 'walnut', -w * 0.43, y0, z, 8);
  const blade = rb(g, w * 0.26, 0.15, 0.045, 'tan', w * 0.34, y0 - 0.075, z, 0.06, 2);
  blade.rotation.z = -0.05;
  rb(g, w * 0.04, 0.17, 0.05, 'oak', w * 0.22, y0 - 0.085, z, 0.02);
  // The net: a sagging diamond mesh of sand twine from the oar down to a foot rope.
  const top = y0 - 0.04, bot = 0.42;
  const foot = (x: number): number => bot + ((x / (w * 0.42)) ** 2) * 0.16;
  const N = 6;
  for (let i = 0; i <= N; i++) {
    const xa = -w * 0.4 + (i * w * 0.8) / N;
    for (const dir of [-1, 1]) {
      const xb = Math.max(-w * 0.42, Math.min(w * 0.42, xa + dir * w * 0.26));
      rod(g, [xa * 0.96, top, z + 0.02], [xb, foot(xb), z + 0.05], 0.014, 'sand', 4);
    }
  }
  // The foot rope with floats (red, cream, red ...).
  for (let i = 0; i < 8; i++) {
    const x0 = -w * 0.42 + (i * w * 0.84) / 8, x1 = x0 + (w * 0.84) / 8;
    rod(g, [x0, foot(x0), z + 0.05], [x1, foot(x1), z + 0.05], 0.018, 'tan', 4);
  }
  for (let i = 0; i < 5; i++) {
    const x = -w * 0.34 + (i * w * 0.68) / 4;
    ball(g, 0.055, i % 2 ? 'cream' : 'red', x, foot(x), z + 0.07).scale.set(1.25, 0.85, 0.85);
  }
  // The sky ribbon bow on the oar (two loops, two tails).
  for (const s of [-1, 1]) ball(g, 0.05, 'sky', -w * 0.15 + s * 0.06, y0 + 0.01, z + 0.06).scale.set(1.2, 0.7, 0.5);
  dot(g, 0.03, 'sky', -w * 0.15, y0, z + 0.08);
  for (const s of [-1, 1]) rod(g, [-w * 0.15, y0 - 0.02, z + 0.07], [-w * 0.15 + s * 0.05, y0 - 0.17, z + 0.08], 0.014, 'sky', 4);
  // The carved gold perch charm on a twine in the middle of the net.
  rod(g, [0.04, top, z + 0.06], [0.04, 0.96, z + 0.1], 0.01, 'tan', 3);
  const fish = sph(g, 0.13, brass(), 0.04, 0.86, z + 0.12);
  fish.scale.set(1.35, 0.72, 0.45);
  ex(g, [[0, 0], [0.13, 0.1], [0.13, -0.1]], 0.04, brass(), 0.2, 0.86, z + 0.09, 0.012);
  ex(g, [[-0.08, 0], [0, 0.07], [0.09, 0]], 0.03, 'oak', 0.04, 0.93, z + 0.1, 0.01);
  for (const s of [-1, 1]) bx(g, 0.012, 0.11, 0.012, 'oak', 0.04 + s * 0.05, 0.81, z + 0.17, 0);
  dot(g, 0.025, 'walnut', -0.08, 0.88, z + 0.17);
  // The keepsake heart tied on the oar, by the left peg.
  rod(g, [-w * 0.3, y0 - 0.03, z + 0.05], [-w * 0.3, y0 - 0.16, z + 0.08], 0.008, 'tan', 3);
  keepHeart(g, -w * 0.3, y0 - 0.22, z + 0.08, 0.06);
}

// ---- BESS'S WORK LAMP: a cobbler's globe lamp (a water globe in front of the candle gathers its light onto the work), a little
// boot on its last, and the guard's folded thank-you note tucked under the foot with a red heart seal. ----
function workLamp(g: THREE.Group): void {
  rb(g, 0.66, 0.09, 0.46, 'walnut', 0, 0, 0, 0.035);
  rb(g, 0.6, 0.03, 0.4, 'oak', 0, 0.085, 0, 0.012);
  // The candle (own parts, not fatCandle: its white cap ring sat a hair off the candle side = z-fight here): brass dish, fat cream
  // candle with a soft wax drip, the flame.
  cy(g, 0.12, 0.13, 0.04, brass(), -0.18, 0.11, -0.08, 10);
  cy(g, 0.06, 0.065, 0.2, 'cream', -0.18, 0.15, -0.08, 8);
  sph(g, 0.03, 'cream', -0.13, 0.3, -0.06).scale.set(0.7, 1.4, 0.7);
  fire(g, -0.18, 0.35, -0.08, 0.07, 1.6, 3);
  // The brass upright and crook the globe hangs from.
  cy(g, 0.07, 0.08, 0.04, brass(), 0.2, 0.11, -0.1, 10);
  rod(g, [0.2, 0.14, -0.1], [0.2, 0.74, -0.1], 0.025, brass(), 6);
  rod(g, [0.2, 0.74, -0.1], [0.02, 0.76, 0.0], 0.022, brass(), 6);
  sph(g, 0.035, brass(), 0.2, 0.76, -0.1);
  rod(g, [0.02, 0.76, 0.0], [0.02, 0.64, 0.02], 0.012, brass(), 4);
  // The water globe: a clear sky ball with a glowing gathered light in its heart, a brass neck.
  cy(g, 0.04, 0.05, 0.05, brass(), 0.02, 0.6, 0.02, 8);
  sph(g, 0.16, glass('sky', 0.42), 0.02, 0.46, 0.04);
  sph(g, 0.06, glow('butter', 1.3), 0.0, 0.45, 0.06);
  
  // A little boot on the base, front left (rust leather, walnut sole, tan laces).
  // (turned so its side profile faces the camera: heel shaft, instep, round toe; it read as a red can face-on).
  const boot = new THREE.Group();
  boot.position.set(-0.15, 0.11, 0.13);
  boot.rotation.y = 0.55;
  g.add(boot);
  rb(boot, 0.26, 0.035, 0.1, 'walnut', 0, 0, 0, 0.015);
  rb(boot, 0.11, 0.22, 0.095, 'rust', -0.07, 0.03, 0, 0.035);
  rb(boot, 0.16, 0.08, 0.09, 'rust', 0.03, 0.03, 0, 0.035);
  sph(boot, 0.05, 'rust', 0.09, 0.075, 0).scale.set(1.2, 0.85, 0.95);
  rb(boot, 0.125, 0.035, 0.105, 'walnut', -0.07, 0.24, 0, 0.012);
  for (const y of [0.11, 0.16, 0.21]) bx(boot, 0.014, 0.014, 0.105, 'cream', -0.02, y, 0, 0);
  // The thank-you note: a folded cream card tucked under the foot, its red heart seal = the keepsake heart.
  const note = rb(g, 0.2, 0.02, 0.13, 'cream', 0.19, 0.11, 0.15, 0.008);
  note.rotation.y = -0.35;
  rb(g, 0.19, 0.018, 0.06, 'cream', 0.19, 0.13, 0.13, 0.008).rotation.set(-0.5, -0.35, 0);
  keepHeart(g, 0.2, 0.2, 0.21, 0.05, -0.3);
}

// ---- GORRAN'S MINE LANTERN: forty years underground: an iron cage lantern on a bail, hung from a bracket of two crossed little
// picks; the humming stone his grandson dug out (a glowing cyan pebble) tied to the bail. ----
function mineLantern(g: THREE.Group): void {
  const zL = 0.17;
  // The wall plate and the crossed picks behind the lantern.
  rb(g, 0.16, 0.3, 0.05, iron('dusk'), 0, 0.88, WALL + 0.03, 0.025);
  for (const s of [-1, 1]) {
    rod(g, [s * 0.24, 0.72, WALL + 0.07], [-s * 0.16, 1.1, WALL + 0.07], 0.022, 'oak', 6);
    const head = rb(g, 0.26, 0.05, 0.05, iron('slate'), -s * 0.16, 1.08, WALL + 0.07, 0.02);
    head.rotation.z = -s * 0.75;
  }
  // The arm and its hook.
  rod(g, [0, 1.05, WALL + 0.06], [0, 1.08, zL], 0.03, iron('dusk'), 6);
  loop(g, 0.035, 0.012, iron('dusk'), 0, 1.06, zL, Math.PI).rotation.z = Math.PI;
  // The lantern, hung a little crooked (old and dented): bail, cone cap, cage of four bars, glowing glass, the fuel foot.
  const L = new THREE.Group();
  L.position.set(0, 0, zL);
  L.rotation.z = 0.07;
  g.add(L);
  loop(L, 0.12, 0.014, iron('slate'), 0, 0.92, 0, Math.PI);
  cy(L, 0.04, 0.16, 0.12, iron('slate'), 0, 0.8, 0, 8);
  sph(L, 0.035, iron('slate'), 0, 0.94, 0);
  cy(L, 0.15, 0.15, 0.035, brass(), 0, 0.78, 0, 10);
  cy(L, 0.12, 0.12, 0.24, glass('orange', 0.5), 0, 0.54, 0, 10);
  sph(L, 0.08, glow('butter', 1.5), 0, 0.64, 0);
  fire(L, 0, 0.62, 0, 0.07, 1.8, 3.2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    bx(L, 0.03, 0.26, 0.03, iron('dusk'), Math.cos(a) * 0.125, 0.53, Math.sin(a) * 0.125, 0.008);
  }
  ring(L, 0.13, 0.016, iron('dusk'), 0, 0.66, 0, 10);
  cy(L, 0.15, 0.13, 0.1, iron('slate'), 0, 0.44, 0, 10);
  cy(L, 0.16, 0.16, 0.03, brass(), 0, 0.5, 0, 10);
  cy(L, 0.1, 0.12, 0.04, iron('dusk'), 0, 0.4, 0, 10);
  // THE HUMMING STONE: a cyan glowing pebble tied by a twine to the bail, hanging at the side, a faint second glint.
  rod(L, [0.11, 0.9, 0.02], [0.2, 0.58, 0.06], 0.009, 'oak', 3);
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), glow('cyan', 1.1));
  stone.position.set(0.21, 0.52, 0.06);
  stone.scale.set(1, 1.2, 0.9);
  L.add(stone);
  
  // The keepsake heart on the wall plate, under the arm.
  keepHeart(g, 0, 0.8, WALL + 0.07, 0.055);
}

// ---- LINNET'S HERB POSY: hung head-down from a peg to dry: nettles and herbs tied with an orchid ribbon, a white chamomile spray,
// the beekeeper's flower at the front, and a little honey bee asleep on it. ----
function herbPosy(g: THREE.Group): void {
  const z = WALL + 0.12;
  rb(g, 0.08, 0.08, 0.14, 'walnut', 0, 1.24, WALL + 0.07, 0.025);
  loop(g, 0.05, 0.012, 'tan', 0, 1.24, z - 0.02, Math.PI).rotation.z = Math.PI;
  // Stems (tied end at the top) and the bundle of leaves hanging down and spreading.
  cy(g, 0.05, 0.035, 0.16, 'forest', 0, 1.05, z, 8);
  const leaves: [number, number, PaletteName, number][] = [
    [-0.14, 0.82, 'green', 0.3], [0.14, 0.84, 'green', -0.3], [0, 0.78, 'forest', 0], [-0.22, 0.68, 'forest', 0.45], [0.22, 0.7, 'forest', -0.45],
    [-0.08, 0.62, 'green', 0.15], [0.1, 0.6, 'green', -0.15],
  ];
  for (const [x, y, c, tilt] of leaves) {
    const l = ball(g, 0.1, c, x, y, z + 0.02 + Math.abs(x) * 0.1);
    l.scale.set(0.55, 1.55, 0.4);
    l.rotation.z = tilt;
    // A nettle's toothed edge: a small notch leaf at its tip.
    dot(g, 0.035, c, x + Math.sin(tilt) * 0.15, y - 0.15, z + 0.05);
  }
  // Chamomile spray: white petals round butter hearts.
  for (const [x, y] of [[-0.16, 0.56], [0.2, 0.55], [-0.02, 0.5]] as const) {
    disc(g, 0.055, 0.02, 'white', x, y, z + 0.1, 8);
    dot(g, 0.022, 'butter', x, y, z + 0.12);
  }
  // The orchid ribbon bow at the tie.
  cy(g, 0.06, 0.06, 0.05, 'orchid', 0, 1.06, z, 8);
  for (const s of [-1, 1]) ball(g, 0.055, 'orchid', s * 0.07, 1.09, z + 0.04).scale.set(1.25, 0.7, 0.5);
  for (const s of [-1, 1]) rod(g, [s * 0.02, 1.06, z + 0.05], [s * 0.09, 0.9, z + 0.07], 0.016, 'orchid', 4);
  // THE BEEKEEPER'S FLOWER at the front: five rose petals round a gold heart.
  const fy = 0.86, fz = z + 0.17;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    ball(g, 0.07, 'rose', Math.cos(a) * 0.08, fy + Math.sin(a) * 0.08, fz).scale.set(1, 1, 0.5);
  }
  dot(g, 0.05, 'butter', 0, fy, fz + 0.03);
  // The little honey bee asleep on the flower: butter body, walnut stripes, white wings.
  const bx0 = 0.11, by0 = fy + 0.1, bz0 = fz + 0.07;
  ball(g, 0.05, 'butter', bx0, by0, bz0).scale.set(1.4, 1, 1);
  for (const dx of [-0.012, 0.024]) bx(g, 0.016, 0.09, 0.09, 'walnut', bx0 + dx, by0 - 0.045, bz0, 0);
  for (const s of [-1, 1]) ball(g, 0.04, 'white', bx0 + s * 0.025, by0 + 0.06, bz0 - 0.01).scale.set(0.7, 1, 0.4);
  // The keepsake heart hangs off the ribbon tail.
  keepHeart(g, 0.11, 0.86, z + 0.09, 0.05);
}

// ---- D10 (artist 15 Dec): the four keepsakes of the regulars met in the places (mine, park lake, crypt, garden). Small surface
// decor, each with the same keepsake heart. ----

// ---- BRANNOC'S CANARY CAGE: a domed brass cage on a walnut foot, the canary on her oak perch, a glittering cyan chip from the
// little vault he found set in the foot, a hanging ring on top and the keepsake heart tied to the bars. ----
function canaryKeepCage(g: THREE.Group): void {
  cy(g, 0.25, 0.28, 0.08, 'walnut', 0, 0, 0, 12);
  cy(g, 0.24, 0.24, 0.03, brass(), 0, 0.08, 0, 12);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    rod(g, [Math.cos(a) * 0.21, 0.1, Math.sin(a) * 0.21], [Math.cos(a) * 0.18, 0.78, Math.sin(a) * 0.18], 0.012, brass(), 4);
  }
  ring(g, 0.205, 0.014, brass(), 0, 0.42, 0, 12);
  sph(g, 0.19, brass(), 0, 0.78, 0).scale.set(1, 0.55, 1);
  dot(g, 0.04, brass(), 0, 0.9, 0);
  loop(g, 0.055, 0.014, brass(), 0, 0.94, 0, Math.PI * 2);
  // The perch and the canary on it, turned a little to the camera.
  rod(g, [-0.17, 0.36, 0], [0.17, 0.36, 0], 0.014, 'oak', 4);
  const bird = new THREE.Group();
  bird.position.set(0, 0.38, 0.01);
  bird.rotation.y = 0.5;
  g.add(bird);
  ball(bird, 0.07, 'butter', 0, 0.06, 0).scale.set(1, 1, 1.3);
  ball(bird, 0.052, 'butter', 0, 0.15, 0.05);
  ball(bird, 0.035, 'butter', 0, 0.05, -0.1).scale.set(0.8, 0.5, 1.4);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 4), mat('orange'));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.15, 0.12);
  bird.add(beak);
  for (const s of [-1, 1]) dot(bird, 0.011, 'outline', s * 0.032, 0.17, 0.09);
  // The vault chip set in the front of the foot.
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glow('cyan', 1.1));
  gem.position.set(0.12, 0.065, 0.24);
  gem.scale.set(1, 1.2, 0.7);
  g.add(gem);
  // The keepsake heart tied to the front bars.
  rod(g, [-0.06, 0.62, 0.19], [-0.06, 0.5, 0.21], 0.007, 'oak', 3);
  keepHeart(g, -0.06, 0.45, 0.21, 0.05);
}

// ---- NELL'S BOTTLE BOAT: a little fishing boat with patched sails in a bottle on a walnut cradle; a green pike fin (Captain)
// cutting the painted sea, and her lost red-and-white float tied to the neck. ----
function bottleBoat(g: THREE.Group): void {
  for (const x of [-0.2, 0.18]) rb(g, 0.09, 0.16, 0.3, 'walnut', x, 0, 0, 0.03);
  rb(g, 0.6, 0.05, 0.2, 'walnut', 0, 0, 0, 0.02);
  bx(g, 0.62, 0.02, 0.21, brass(), 0, 0.05, 0, 0.005);
  const by = 0.31;
  const pane = glass('pine', 0.23);
  const bottle = cy(g, 0.17, 0.17, 0.62, pane, 0, 0, 0, 12);
  bottle.rotation.z = Math.PI / 2;
  bottle.position.set(-0.04, by, 0);
  const neck = cy(g, 0.05, 0.13, 0.13, pane, 0, 0, 0, 10);
  neck.rotation.z = -Math.PI / 2;
  neck.position.set(0.335, by, 0);
  ring(g, 0.17, 0.012, 'dusk', 0.27, 0.31, 0, 12).rotation.set(0, Math.PI / 2, 0);
  bx(g, 0.12, 0.014, 0.014, 'cream', -0.22, 0.395, 0.147, 0);
  const cork = cy(g, 0.045, 0.045, 0.07, 'oak', 0, 0, 0, 8);
  cork.rotation.z = Math.PI / 2;
  cork.position.set(0.43, by, 0);
  // The sea, the boat (hull, two masts, a white and a patched sail, a red pennant) and the pike's fin.
  bx(g, 0.54, 0.05, 0.2, 'navy', -0.04, 0.17, 0, 0.012);
  rb(g, 0.26, 0.06, 0.09, 'oak', -0.06, 0.21, 0, 0.025);
  rod(g, [-0.1, 0.26, 0], [-0.1, 0.44, 0], 0.008, 'walnut', 4);
  rod(g, [0.0, 0.26, 0], [0.0, 0.4, 0], 0.008, 'walnut', 4);
  bx(g, 0.08, 0.13, 0.01, 'cream', -0.1, 0.29, 0.012, 0);
  bx(g, 0.07, 0.1, 0.01, 'cream', 0.0, 0.28, 0.012, 0);
  bx(g, 0.03, 0.03, 0.012, 'navy', 0.01, 0.31, 0.02, 0);
  bx(g, 0.03, 0.018, 0.01, 'crimson', -0.085, 0.43, 0.01, 0);
  ex(g, [[0, 0], [0.05, 0.07], [0.08, 0]], 0.012, 'forest', 0.08, 0.215, 0.04, 0.005);
  // The float on a twine from the neck: red top, white bottom.
  rod(g, [0.34, by - 0.05, 0.06], [0.36, 0.17, 0.14], 0.006, 'oak', 3);
  ball(g, 0.04, 'crimson', 0.36, 0.15, 0.15).scale.set(1, 0.7, 1);
  ball(g, 0.04, 'cream', 0.36, 0.11, 0.15).scale.set(1, 0.7, 1);
  // The keepsake heart on the cradle front.
  keepHeart(g, -0.2, 0.09, 0.17, 0.045);
}

// ---- ODO'S DICE CUP: a crimson leather dice cup with brass bands, one bone die balanced on the rim, two spilled in front, a
// candle stub (he keeps the crypt lit) and a little glowcap from the crypt gardens. ----
function diceKeepCup(g: THREE.Group): void {
  cy(g, 0.2, 0.17, 0.6, 'crimson', -0.06, 0, -0.04, 12);
  cy(g, 0.185, 0.185, 0.03, 'walnut', -0.06, 0, -0.04, 12);
  for (const y of [0.1, 0.5]) cy(g, 0.198, 0.19, 0.04, brass(), -0.06, y, -0.04, 12);
  ring(g, 0.19, 0.02, brass(), -0.06, 0.6, -0.04, 12);
  cy(g, 0.17, 0.17, 0.01, 'walnut', -0.06, 0.58, -0.04, 12);
  // Bone dice (cream, ink pips): one tipped on the rim, two on the table.
  const die = (x: number, y: number, z: number, rx: number, ry: number, s = 0.1): void => {
    const d = new THREE.Group();
    d.position.set(x, y, z);
    d.rotation.set(rx, ry, 0);
    g.add(d);
    bx(d, s, s, s, 'cream', 0, -s / 2, 0, 0.018);
    dot(d, 0.012, 'outline', 0, s / 2, 0);
    for (const k of [-1, 1]) dot(d, 0.012, 'outline', k * s * 0.25, k * s * 0.25, s / 2);
  };
  die(0.0, 0.66, -0.02, 0.4, 0.6);
  die(0.2, 0.05, 0.24, 0, -0.4);
  die(0.04, 0.05, 0.3, 0, 0.35, 0.09);
  // The candle stub in its brass dish, back right.
  cy(g, 0.08, 0.09, 0.03, brass(), 0.26, 0, -0.18, 10);
  cy(g, 0.045, 0.05, 0.14, 'cream', 0.26, 0.03, -0.18, 8);
  fire(g, 0.26, 0.2, -0.18, 0.05, 1, 2);
  // A little glowcap at the cup's foot.
  cy(g, 0.018, 0.022, 0.1, 'cream', -0.3, 0, 0.18, 6);
  sph(g, 0.06, glow('cyan', 1.1), -0.3, 0.1, 0.18).scale.set(1, 0.6, 1);
  // The keepsake heart on the cup front, between the bands.
  keepHeart(g, -0.06, 0.32, 0.17, 0.055);
}

// ---- FENNA'S BOOT PLANTER: a worn oak boot with a walnut sole and laces, soil in the cuff, her spliced flower named after her
// gran (rose and butter petals in turn, a rain drop on one), a closed bud, leaves, and the keepsake heart tied to the laces. ----
function bootKeepPlanter(g: THREE.Group): void {
  rb(g, 0.46, 0.15, 0.26, 'oak', 0.06, 0.03, 0.02, 0.06); // the foot
  ball(g, 0.12, 'oak', 0.26, 0.1, 0.02).scale.set(1, 0.75, 1.05); // round toe
  rb(g, 0.26, 0.48, 0.26, 'oak', -0.08, 0.03, 0.0, 0.06); // the leg
  rb(g, 0.5, 0.04, 0.28, 'walnut', 0.06, 0, 0.02, 0.015); // the sole
  rb(g, 0.3, 0.06, 0.3, 'walnut', -0.08, 0.48, 0.0, 0.03); // the folded cuff
  cy(g, 0.1, 0.1, 0.02, 'walnut', -0.08, 0.53, 0.0, 10); // soil
  for (const [x, y] of [[0.06, 0.16], [0.12, 0.14], [0.06, 0.26]] as const) bx(g, 0.07, 0.014, 0.012, 'butter', x, y, 0.145, 0); // laces
  // The stem, leaves and the closed bud.
  rod(g, [-0.08, 0.54, 0], [-0.06, 0.66, 0.02], 0.016, 'forest', 4);
  rod(g, [-0.08, 0.54, 0], [-0.2, 0.64, -0.02], 0.012, 'forest', 4);
  for (const [x, y, t] of [[-0.18, 0.58, 0.7], [0.02, 0.6, -0.7]] as const) {
    const l = ball(g, 0.06, 'green', x, y, 0.03);
    l.scale.set(1.5, 0.45, 0.8);
    l.rotation.z = t;
  }
  ball(g, 0.035, 'rose', -0.2, 0.66, -0.02).scale.set(0.8, 1.3, 0.8);
  // The flower: six petals, rose and butter in turn, round a butter heart, facing the camera.
  const fy = 0.7, fz = 0.05;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ball(g, 0.045, i % 2 ? 'butter' : 'rose', -0.06 + Math.cos(a) * 0.05, fy + Math.sin(a) * 0.05, fz).scale.set(1, 1, 0.5);
  }
  dot(g, 0.03, 'orange', -0.06, fy, fz + 0.025);
  dot(g, 0.014, glass('sky', 0.6), -0.02, fy + 0.06, fz + 0.03);
  // The keepsake heart on a lace end.
  rod(g, [0.12, 0.26, 0.15], [0.16, 0.18, 0.16], 0.006, 'butter', 3);
  keepHeart(g, 0.17, 0.13, 0.16, 0.045);
}

export const KEEPSAKE_MODELS: Record<string, Build> = {
  keepsake_flour_barrel: flourBarrel,
  keepsake_washing_basket: washingBasket,
  keepsake_lucky_net: (g, w) => luckyNet(g, w),
  keepsake_work_lamp: workLamp,
  keepsake_mine_lantern: mineLantern,
  keepsake_herb_posy: herbPosy,
  keepsake_canary_cage: canaryKeepCage,
  keepsake_bottle_boat: bottleBoat,
  keepsake_dice_cup: diceKeepCup,
  keepsake_boot_planter: bootKeepPlanter,
};
