// 3D furniture: the CANDY-GLOSS line (original, rare and up; docs/PLAN-3D.md IDEA CANDY-GLOSS COLLECTIBLES) and the
// "Two Hearts" couple pieces. Chunky rounded shapes in shared glossy materials (low roughness, no clearcoat: cheap on
// phones), translucent jelly for cushions and glass, and small baked white SHINE dots as the fake highlight that sells
// the "almost edible" gloss under the game's soft lights.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat, matLook } from '../kit.ts';
import { bl, bx, candle, cy, fire, rod, type Build } from './common.ts';

/** Surface tops (units) of the candy surfaces. */
export const CANDY_SURFACES: Record<string, number> = { glazed_table: 0.78, table_for_two: 0.75 };

/** Hard candy: glossy, opaque. */
const gloss = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.16, metal: 0.04 });
/** Jelly / sugar glass: glossy and see-through, a soft inner glow so it never goes muddy at night. */
const jelly = (c: PaletteName, opacity = 0.8, glowAmt = 0.18): THREE.Material => matLook(c, { rough: 0.08, opacity, glow: glowAmt });
const SHINE = (): THREE.Material => mat('white', 0.9);

/** A chunky pillow box (y = its bottom): two segments and a big radius, so it reads round, not chamfered. */
function puff(p: THREE.Object3D, w: number, h: number, d: number, c: THREE.Material, x = 0, y = 0, z = 0, round = 0.42): THREE.Mesh {
  const r = Math.min(w, h, d) * 0.5 * round;
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), c);
  mesh.position.set(x, y + h / 2, z);
  p.add(mesh);
  return mesh;
}

/** A small flattened highlight dot (the gloss). */
function shine(p: THREE.Object3D, x: number, y: number, z: number, s = 0.05): void {
  const m = bl(p, s, SHINE(), x, y, z, 0);
  m.scale.set(1.3, 0.55, 1);
}

/** A disc facing the front (+z), centred at (x, y, z). */
function disc(p: THREE.Object3D, r: number, t: number, c: THREE.Material, x: number, y: number, z: number, sides = 16): THREE.Mesh {
  const m = cy(p, r, r, t, c, x, 0, z, sides);
  m.rotation.x = Math.PI / 2;
  m.position.y = y;
  return m;
}

/** A heart facing the front: two discs and a turned square, width about 2.2 r. */
function heart(p: THREE.Object3D, r: number, t: number, c: THREE.Material, x: number, y: number, z: number): void {
  for (const s of [-1, 1]) disc(p, r, t, c, x + s * r * 0.62, y + r * 0.3, z, 14);
  const sq = bx(p, r * 1.55, r * 1.55, t, c, 0, 0, 0, 0);
  sq.rotation.z = Math.PI / 4;
  sq.position.set(x, y - r * 0.38, z);
}

/** A flat pie wedge lying on the floor (rugs). */
function wedge(p: THREE.Object3D, r: number, h: number, c: THREE.Material, y: number, start: number, len: number): void {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6, 1, false, start, len), c);
  m.position.set(0, y + h / 2, 0);
  p.add(m);
}

/** Gumdrop feet under a w x d base. */
function gumFeet(p: THREE.Object3D, w: number, d: number, c: PaletteName, r = 0.075): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = bl(p, r, gloss(c), sx * (w / 2 - r * 1.3), r * 0.8, sz * (d / 2 - r * 1.3), 1);
    f.scale.y = 0.8;
  }
}

/** A two-seat sofa in candy: glossy frame, a jelly cushion, round arm rolls, and a back from `back`. */
function sweetSofa(g: THREE.Group, w: number, frame: PaletteName, cushion: PaletteName, feet: PaletteName, back: (z: number) => void): void {
  const W = w * 0.92;
  puff(g, W, 0.3, 0.78, gloss(frame), 0, 0.12, 0.02);
  puff(g, W * 0.86, 0.16, 0.62, jelly(cushion, 0.86), 0, 0.38, 0.06, 0.6);
  for (const s of [-1, 1]) {
    const arm = rod(g, [s * (W / 2 - 0.1), 0.56, -0.3], [s * (W / 2 - 0.1), 0.56, 0.36], 0.13, gloss(frame), 10);
    arm.scale.set(1, 1, 1);
    bl(g, 0.13, gloss(frame), s * (W / 2 - 0.1), 0.56, 0.36, 1);
    shine(g, s * (W / 2 - 0.13) - 0.03, 0.68, 0.18, 0.035);
  }
  gumFeet(g, W, 0.74, feet);
  back(-0.3);
  shine(g, -W * 0.22, 0.56, 0.2, 0.06);
}

function jellySettle(g: THREE.Group, w: number): void {
  sweetSofa(g, w, 'magenta', 'rose', 'butter', (z) => {
    puff(g, w * 0.86, 0.62, 0.2, gloss('magenta'), 0, 0.4, z);
    // Three rounded humps on top: a jelly mould silhouette.
    for (const x of [-0.55, 0, 0.55]) { const h = bl(g, 0.2, gloss('magenta'), x * w * 0.5, 1.0, z, 1); h.scale.set(1.2, 0.7, 0.55); }
    puff(g, w * 0.66, 0.38, 0.06, jelly('rose', 0.75), 0, 0.52, z + 0.11, 0.6);
    shine(g, -w * 0.3, 1.1, z + 0.08, 0.05);
  });
}

function sweetheartSettle(g: THREE.Group, w: number): void {
  sweetSofa(g, w, 'crimson', 'rose', 'rose', (z) => {
    puff(g, w * 0.86, 0.36, 0.18, gloss('crimson'), 0, 0.4, z);
    heart(g, 0.34, 0.16, gloss('crimson'), 0, 0.98, z);
    heart(g, 0.24, 0.05, jelly('rose', 0.85, 0.3), 0, 0.99, z + 0.1);
    for (const s of [-1, 1]) heart(g, 0.07, 0.04, gloss('rose'), s * (w * 0.46 - 0.1), 0.78, 0.36);
    shine(g, -0.28, 1.25, z + 0.1, 0.05);
  });
}

function gumballChair(g: THREE.Group): void {
  puff(g, 0.62, 0.14, 0.6, gloss('cyan'), 0, 0.36, 0.02);
  puff(g, 0.52, 0.06, 0.5, jelly('sky', 0.85), 0, 0.49, 0.04, 0.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rod(g, [sx * 0.22, 0.38, sz * 0.2], [sx * 0.24, 0.08, sz * 0.22], 0.04, gloss('sky'), 6);
    bl(g, 0.07, gloss(sz > 0 ? 'butter' : 'magenta'), sx * 0.24, 0.06, sz * 0.22, 1);
  }
  for (const sx of [-1, 1]) rod(g, [sx * 0.16, 0.5, -0.26], [sx * 0.16, 0.8, -0.26], 0.035, gloss('sky'), 6);
  disc(g, 0.31, 0.1, gloss('cyan'), 0, 1.05, -0.26, 18);
  const dots: [number, number, PaletteName][] = [[-0.14, 0.1, 'magenta'], [0.1, 0.14, 'butter'], [0.15, -0.08, 'lime'], [-0.1, -0.12, 'orange'], [0, 0, 'rose']];
  for (const [x, y, c] of dots) { const b = bl(g, 0.065, gloss(c), x, 1.05 + y, -0.2, 1); b.scale.z = 0.6; }
  shine(g, -0.16, 1.24, -0.2, 0.04);
  shine(g, -0.18, 0.5, 0.2, 0.035);
}

function gumdropLamp(g: THREE.Group): void {
  cy(g, 0.14, 0.15, 0.04, gloss('plum'), 0, 0, 0, 12);
  cy(g, 0.07, 0.13, 0.18, jelly('orchid', 0.7, 0.55), 0, 0.04, 0, 12);
  bl(g, 0.072, jelly('orchid', 0.7, 0.55), 0, 0.22, 0, 1).scale.y = 0.6;
  for (const [x, y, z] of [[0.08, 0.1, 0.07], [-0.06, 0.16, 0.08], [0.02, 0.07, -0.11], [-0.1, 0.09, -0.02]] as const) bl(g, 0.012, SHINE(), x, y, z, 0);
  shine(g, -0.05, 0.2, 0.05, 0.025);
  fire(g, 0, 0.08, 0, 0.045, 1.3, 3);
}

function glazedTable(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.94;
  const D = d * 0.88;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.075, 0.1, 0.56, gloss('cream'), sx * (W / 2 - 0.16), 0.06, sz * (D / 2 - 0.14), 10);
    bl(g, 0.09, gloss('butter'), sx * (W / 2 - 0.16), 0.06, sz * (D / 2 - 0.14), 1).scale.y = 0.7;
  }
  puff(g, W, 0.12, D, gloss('cream'), 0, 0.6, 0, 0.5);
  puff(g, W * 0.96, 0.06, D * 0.94, gloss('rose'), 0, 0.72, 0, 0.6);
  // Glaze drips over the front and the sides.
  const drips: [number, number, number][] = [[-0.62, 0.11, D / 2], [-0.2, 0.07, D / 2], [0.3, 0.13, D / 2], [0.75, 0.08, D / 2]];
  for (const [x, l, z] of drips) { const b = bl(g, 0.05, gloss('rose'), x * (W / 2), 0.72 - l * 0.4, z - 0.01, 1); b.scale.set(0.8, 1 + l * 6, 0.7); }
  for (const s of [-1, 1]) { const b = bl(g, 0.05, gloss('rose'), s * (W / 2 - 0.01), 0.68, 0.05, 1); b.scale.set(0.7, 1.6, 0.8); }
  // Flat sprinkles (thin enough for things to stand on the top).
  const cols: PaletteName[] = ['butter', 'lime', 'cyan', 'white', 'orchid'];
  let s = 7;
  for (let i = 0; i < 16; i++) {
    s = (s * 16807) % 2147483647;
    const sp = bx(g, 0.07, 0.008, 0.022, gloss(cols[i % cols.length]!), ((s % 1000) / 1000 - 0.5) * W * 0.86, 0.778 + (i % cols.length) * 0.002, (((s >> 10) % 1000) / 1000 - 0.5) * D * 0.8, 0);
    sp.rotation.y = (s % 628) / 100;
  }
  shine(g, -W * 0.36, 0.785, -D * 0.2, 0.05);
}

function swirlRug(g: THREE.Group, w: number, d: number): void {
  const R = Math.min(w, d) * 0.46;
  cy(g, R, R, 0.018, gloss('cream'), 0, 0, 0, 24);
  const rings: [number, number][] = [[0.95, 0], [0.66, 0.35], [0.38, 0.7]];
  for (const [f, off] of rings) for (let i = 0; i < 6; i++) wedge(g, R * f, 0.008, gloss('magenta'), 0.018 + (1 - f) * 0.004, off + (i * Math.PI) / 3, Math.PI / 6);
  cy(g, R * 0.14, R * 0.14, 0.03, gloss('butter'), 0, 0, 0, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const b = bl(g, 0.045, gloss(i % 2 ? 'butter' : 'rose'), Math.cos(a) * R * 1.02, 0.02, Math.sin(a) * R * 1.02, 0);
    b.scale.y = 0.45;
  }
  shine(g, -R * 0.5, 0.03, -R * 0.35, 0.05);
}

function sugarglassVase(g: THREE.Group): void {
  const body = bl(g, 0.12, jelly('cyan', 0.6, 0.25), 0, 0.13, 0, 2);
  body.scale.y = 1.15;
  cy(g, 0.05, 0.06, 0.1, jelly('cyan', 0.6, 0.25), 0, 0.24, 0, 10);
  cy(g, 0.075, 0.075, 0.025, gloss('cyan'), 0, 0.33, 0, 12);
  const heads: [number, number, PaletteName][] = [[0.07, 0.03, 'magenta'], [-0.06, 0.05, 'butter'], [0.01, -0.07, 'orchid']];
  for (const [x, z, c] of heads) {
    rod(g, [0, 0.3, 0], [x, 0.5, z], 0.012, gloss('lime'), 5);
    bl(g, 0.045, gloss(c), x, 0.52, z, 1);
    bl(g, 0.012, SHINE(), x - 0.015, 0.55, z + 0.02, 0);
  }
  shine(g, -0.06, 0.2, 0.08, 0.03);
}

function twinLanterns(g: THREE.Group): void {
  puff(g, 0.5, 0.08, 0.5, gloss('plum'), 0, 0, 0);
  // A candy-striped post and bar.
  for (let i = 0; i < 9; i++) cy(g, 0.045, 0.045, 0.15, gloss(i % 2 ? 'white' : 'rose'), 0, 0.08 + i * 0.15, 0, 8);
  bl(g, 0.07, gloss('rose'), 0, 1.48, 0, 1);
  rod(g, [-0.36, 1.38, 0], [0.36, 1.38, 0], 0.03, gloss('plum'), 6);
  for (const s of [-1, 1]) {
    const x = s * 0.3;
    rod(g, [x, 1.38, 0], [x, 1.22, 0], 0.008, iron(), 4);
    cy(g, 0.09, 0.07, 0.04, gloss('plum'), x, 1.18, 0, 10);
    cy(g, 0.1, 0.1, 0.22, jelly('rose', 0.62, 0.55), x, 0.96, 0, 10);
    cy(g, 0.07, 0.09, 0.04, gloss('plum'), x, 0.92, 0, 10);
    heart(g, 0.04, 0.02, gloss('crimson'), x, 1.06, 0.105);
    fire(g, x, 0.96, 0, 0.04, s < 0 ? 1.4 : 0, 3.2);
  }
  shine(g, -0.34, 1.14, 0.07, 0.025);
}
const iron = (): THREE.Material => matLook('dusk', { rough: 0.5, metal: 0.4 });

function bonbonShelf(g: THREE.Group, w: number): void {
  const W = w * 0.92;
  const H = 1.95;
  // An OPEN case: back, two sides, a base and a top, so the bonbons on the shelves show from the front.
  puff(g, W, H, 0.14, gloss('cream'), 0, 0, -0.36, 0.3);
  bx(g, W * 0.86, H * 0.82, 0.03, gloss('rose'), 0, 0.18, -0.28, 0.02);
  for (const s of [-1, 1]) puff(g, 0.12, H, 0.62, gloss('cream'), s * (W / 2 - 0.06), 0, -0.12, 0.4);
  puff(g, W, 0.14, 0.62, gloss('cream'), 0, 0, -0.12, 0.4);
  puff(g, W, 0.12, 0.62, gloss('cream'), 0, H - 0.12, -0.12, 0.4);
  const cols: PaletteName[] = ['magenta', 'butter', 'lime', 'orange', 'orchid', 'cyan', 'crimson'];
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const y = 0.22 + r * 0.54;
    puff(g, W * 0.9, 0.06, 0.5, gloss('cream'), 0, y, -0.02, 0.6);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = -W * 0.36 + (i * W * 0.72) / (n - 1);
      const c = cols[(i + r * 2) % cols.length]!;
      if ((i + r) % 3 === 0) {
        // A wrapped bonbon: a ball with two twist ends.
        bl(g, 0.085, gloss(c), x, y + 0.15, 0.08, 1);
        for (const s of [-1, 1]) { const t = cy(g, 0.01, 0.05, 0.07, gloss(c), 0, 0, 0, 6); t.rotation.z = (s * Math.PI) / 2; t.position.set(x + s * 0.12, y + 0.15, 0.08); }
      } else {
        bl(g, 0.09, gloss(c), x, y + 0.15, 0.08, 1).scale.y = 0.85;
      }
      bl(g, 0.016, SHINE(), x - 0.035, y + 0.2, 0.15, 0);
    }
  }
  // A frosted crown along the top.
  for (let i = 0; i < 7; i++) bl(g, 0.09, gloss(i % 2 ? 'rose' : 'butter'), -W * 0.42 + (i * W * 0.84) / 6, H + 0.03, 0.05, 1);
  shine(g, -W * 0.42, H - 0.12, 0.2, 0.05);
}

function lollipopLamp(g: THREE.Group): void {
  puff(g, 0.52, 0.1, 0.52, gloss('cream'), 0, 0, 0, 0.6);
  for (let i = 0; i < 8; i++) cy(g, 0.04, 0.04, 0.16, gloss(i % 2 ? 'rose' : 'white'), 0, 0.1 + i * 0.16, 0, 8);
  // The lollipop: a lit sugar-glass globe with a swirl ring and a bow.
  bl(g, 0.34, jelly('rose', 0.58, 0.6), 0, 1.82, 0, 2);
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.04, 6, 24), gloss('magenta'));
  swirl.position.set(0, 1.82, 0);
  swirl.rotation.y = 0.25;
  g.add(swirl);
  const swirl2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), gloss('magenta'));
  swirl2.position.set(0, 1.82, 0.27);
  g.add(swirl2);
  for (const s of [-1, 1]) { const b = bx(g, 0.14, 0.1, 0.05, gloss('crimson'), 0, 0, 0, 0.02); b.rotation.z = s * 0.5; b.position.set(s * 0.08, 1.44, 0.04); }
  bl(g, 0.04, gloss('crimson'), 0, 1.44, 0.06, 0);
  shine(g, -0.14, 2.0, 0.24, 0.06);
  fire(g, 0, 1.72, 0, 0.06, 1.8, 4);
}

function tableForTwo(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.92;
  const D = d * 0.86;
  for (const s of [-1, 1]) {
    puff(g, 0.36, 0.08, 0.5, gloss('plum'), s * W * 0.3, 0, 0, 0.6);
    cy(g, 0.08, 0.11, 0.56, gloss('plum'), s * W * 0.3, 0.06, 0, 10);
  }
  puff(g, W, 0.11, D, gloss('crimson'), 0, 0.62, 0, 0.5);
  bx(g, 0.34, 0.012, D * 1.02, gloss('cream'), 0, 0.73, 0, 0);
  for (const s of [-1, 1]) heart(g, 0.06, 0.02, gloss('rose'), s * W * 0.26, 0.67, D / 2 + 0.005);
  // The candle for two in a little jelly cup at the middle.
  cy(g, 0.07, 0.06, 0.07, jelly('rose', 0.7, 0.4), 0, 0.742, 0, 10);
  candle(g, 0, 0.75, 0, 0.12, 1.4, 0.03);
  shine(g, -W * 0.38, 0.74, -D * 0.25, 0.05);
}

function grandJellyThrone(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.9;
  const D = d * 0.9;
  // Frosted steps with drips.
  puff(g, W, 0.14, D, gloss('cream'), 0, 0, 0, 0.5);
  for (let i = 0; i < 9; i++) { const b = bl(g, 0.05, gloss('cream'), -W * 0.44 + (i * W * 0.88) / 8, 0.1 - (i % 3) * 0.02, D / 2 - 0.01, 1); b.scale.set(0.8, 1.4 + (i % 3) * 0.6, 0.7); }
  puff(g, W * 0.82, 0.12, D * 0.36, gloss('magenta'), 0, 0.14, D * 0.26, 0.5);
  // A wobbly jelly seat: a solid core seen through the jelly.
  puff(g, W * 0.5, 0.3, D * 0.4, gloss('plum'), 0, 0.16, -0.04, 0.5);
  puff(g, W * 0.62, 0.42, D * 0.52, jelly('rose', 0.6, 0.25), 0, 0.14, -0.04, 0.55);
  // The tall jelly back with its core.
  puff(g, W * 0.56, 1.1, 0.14, gloss('plum'), 0, 0.5, -D * 0.32, 0.5);
  puff(g, W * 0.72, 1.4, 0.3, jelly('magenta', 0.62, 0.28), 0, 0.14, -D * 0.32, 0.45);
  heart(g, 0.18, 0.06, gloss('rose'), 0, 1.18, -D * 0.32 + 0.16);
  // Gumdrop arms.
  for (const s of [-1, 1]) {
    puff(g, 0.24, 0.5, D * 0.56, gloss('magenta'), s * W * 0.36, 0.14, -0.04, 0.6);
    cy(g, 0.06, 0.14, 0.2, gloss('butter'), s * W * 0.36, 0.64, D * 0.18, 10);
    bl(g, 0.06, gloss('butter'), s * W * 0.36, 0.84, D * 0.18, 1).scale.y = 0.6;
    shine(g, s * W * 0.36 - 0.05, 0.8, D * 0.2, 0.025);
  }
  // A candy crown on top.
  const top = 0.14 + 1.4;
  cy(g, 0.36, 0.34, 0.12, gloss('gold'), 0, top, -D * 0.32, 14);
  for (let i = 0; i < 5; i++) {
    const x = -0.28 + i * 0.14;
    cy(g, 0.0, 0.06, 0.18, gloss('butter'), x, top + 0.12, -D * 0.32 + 0.12, 6);
    bl(g, 0.04, gloss(i % 2 ? 'lime' : 'cyan'), x, top + 0.32, -D * 0.32 + 0.12, 1);
  }
  bl(g, 0.07, gloss('magenta'), 0, top + 0.06, -D * 0.32 + 0.2, 1);
  shine(g, -W * 0.22, 1.36, -D * 0.32 + 0.16, 0.06);
  shine(g, -W * 0.2, 0.55, D * 0.2, 0.05);
}

export const CANDY_MODELS: Record<string, Build> = {
  jelly_settle: (g, w) => jellySettle(g, w),
  gumball_chair: gumballChair,
  gumdrop_lamp: gumdropLamp,
  glazed_table: glazedTable,
  swirl_rug: swirlRug,
  sugarglass_vase: sugarglassVase,
  twin_lanterns: twinLanterns,
  bonbon_shelf: (g, w) => bonbonShelf(g, w),
  lollipop_lamp: lollipopLamp,
  sweetheart_settle: (g, w) => sweetheartSettle(g, w),
  table_for_two: tableForTwo,
  grand_jelly_throne: grandJellyThrone,
};
