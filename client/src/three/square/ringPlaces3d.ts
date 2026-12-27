// CS-1 OUTER RING C3: the places round the walls (the mock's optionC3, built for real). The three gates' roads run on (south to the dock,
// west to the park's lake, east to the mine and the crypt) with a signpost each; WEST the waterfall off a rock cliff that faces the town,
// its pool, the stream to the lake, the lake's outflow across the beach under a little wooden bridge, the windmill on its knoll; SOUTH
// your land as two stepped terraces of fields; EAST the mine mouth and the crypt in the rocks. Look only: nothing here is walked or used
// (the gates' own exits are the square's, untouched). The falling water's stripes are their own small mesh (outerRing3d.ts moves them).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { animalAt } from '../animals/animals3d.ts';
import { mix, pal, type RingBuilder } from './ringBuild.ts';
import type { RingTones } from './ringHills3d.ts';
import { pine } from './ringHills3d.ts';
import { alongLine, FALLS, OUTFLOW, RIVER, ringRng, ROADS, smoothLine, TARN, type Pt } from './ringPlan.ts';

function road(b: RingBuilder, t: RingTones, pts: readonly Pt[], w: number): void {
  const line = smoothLine(pts, 6);
  b.ribbon(line, w + 0.5, 0.035, t.snow ? mix('tan', 'white', 0.5) : pal('tan'));
  b.ribbon(line, w, 0.04, t.snow ? mix('sand', 'white', 0.6) : pal('sand'));
}

/** A signpost of the outer ring: two plain boards (owner: no coloured marks). */
function sign(b: RingBuilder, x: number, z: number, ry = 0): void {
  const g = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  b.at(x, z);
  b.box(0.16, 1.9, 0.16, 'walnut', 0, 0, 0, 0, 0, g);
  b.box(1.3, 0.42, 0.1, 'oak', 0.4, 1.3, 0, 0, 0, g);
  b.box(1.1, 0.36, 0.1, 'tan', -0.3, 0.84, 0, 0, 0, g);
}

function lamp(b: RingBuilder, x: number, z: number): void {
  b.at(x, z);
  b.box(0.14, 1.7, 0.14, 'night', x, 0, z);
  b.box(0.44, 0.1, 0.44, 'night', x, 2.04, z);
  b.glow().box(0.34, 0.34, 0.34, mix('gold', 'butter', 0.3), x, 1.7, z);
}

/** The park's lake as the square sees it: grass rim, sand, water, a little pier, willows, benches, geese. */
function tarn(b: RingBuilder, t: RingTones, rnd: () => number): void {
  const { x: cx, z: cz, rx, rz } = TARN;
  b.at(cx, cz);
  b.disc(rx + 2.4, rz + 2.2, t.snow ? mix('white', 'silver', 0.2) : pal('lime'), cx, 0.02, cz, 14);
  b.disc(rx + 0.7, rz + 0.7, t.snow ? mix('sand', 'white', 0.5) : pal('sand'), cx, 0.03, cz, 14);
  b.disc(rx, rz, t.snow ? mix('sky', 'white', 0.55) : pal('sky'), cx, 0.05, cz, 16);
  b.disc(rx * 0.62, rz * 0.6, t.snow ? mix('cyan', 'white', 0.6) : mix('cyan', 'sky', 0.4), cx + 0.6, 0.06, cz + 0.2, 12);
  for (let i = 0; i < 9; i++) b.box(1.2, 0.12, 0.42, i % 2 ? 'oak' : 'tan', cx + 1, 0.2, cz - rz + 1.4 + i * 0.46 - 1.6);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28 + 0.4;
    const px = cx + Math.cos(a) * (rx + 2.2);
    const pz = cz + Math.sin(a) * (rz + 2);
    if (Math.abs(px - (cx + 1)) < 2 && pz < cz) continue;
    b.at(px, pz);
    if (i % 3 === 0) {
      b.tube(0.18, 0.26, 1.2, 5, 'walnut', px, 0, pz);
      b.gem(1.25, t.leaf('lime'), px, 1.9, pz, 1, 0.7, 1, 0, true);
      for (let k = 0; k < 6; k++) {
        const aa = (k / 6) * 6.28;
        b.box(0.3, 1.1, 0.3, t.leaf('green'), px + Math.cos(aa) * 1.05, 0.7, pz + Math.sin(aa) * 1.05);
      }
    } else if (i % 3 === 1) {
      const g = new THREE.Matrix4().makeRotationY(-a + Math.PI / 2).setPosition(px, 0, pz);
      b.box(1.3, 0.12, 0.44, 'oak', 0, 0.36, 0, 0, 0, g);
      b.box(1.3, 0.5, 0.1, 'oak', 0, 0.4, -0.2, 0, 0, g);
      for (const dx of [-0.5, 0.5]) b.box(0.12, 0.36, 0.4, 'walnut', dx, 0, 0, 0, 0, g);
    } else lamp(b, px, pz);
  }
  if (!t.snow)
    for (let i = 0; i < 3; i++) {
      const x = cx + (rnd() - 0.5) * rx;
      const z = cz + (rnd() - 0.5) * rz;
      b.at(x, z, true);
      b.model(animalAt('goose', 2), new THREE.Matrix4().makeRotationY(rnd() * 6 + Math.PI / 2).setPosition(x, 0.06, z));
    }
}

/** THE WATERFALL: a rock cliff facing the town, a white falling sheet (frozen blue-white in Midwinter), foam, the pool, the stream. */
function falls(b: RingBuilder, t: RingTones, rnd: () => number): void {
  const { x: FX, z: FZ, h: FH } = FALLS;
  const g = new THREE.Matrix4().makeTranslation(FX, 0, FZ);
  const rockT: PaletteName[] = ['slate', 'steel', 'dusk', 'slate'];
  b.at(FX, FZ - 1);
  for (const [dx, w, hh, d, c] of [[-5.2, 5, FH - 2.6, 5, 'slate'], [5.0, 5, FH - 1.4, 5, 'steel'], [0, 5.6, FH, 4.4, 'steel'], [-2.8, 3, FH + 1.6, 3, 'slate'], [3, 3, FH + 2.2, 3.4, 'slate']] as const)
    b.box(w, hh, d, c, dx, 0, -d / 2 + 0.6, (rnd() - 0.5) * 0.16, 0, g);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    b.gem(1.0 + rnd() * 0.9, rockT[Math.floor(rnd() * 4)]!, side * (1.8 + rnd() * 5.6), 0.6 + rnd() * (FH - 1.8), 0.4 + rnd(), 0.7 + rnd() * 0.4, 0.9 + rnd() * 0.6, 0.7, rnd() * 6, true, g);
  }
  for (let i = 0; i < 5; i++) b.gem(0.9 + rnd() * 0.5, rnd() < 0.5 ? 'steel' : 'slate', (rnd() < 0.5 ? -2.2 : 2.2) + (rnd() - 0.5) * 0.6, 0.4 + rnd() * 1.2, 1.4 + rnd() * 0.8, 1.2, 0.8, 1, rnd() * 6, true, g);
  // The cliff's two ends and its top are rock too (a turned camera sees them): lumps along the end faces, boulders on the top.
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    b.gem(1.1 + rnd() * 0.8, rockT[Math.floor(rnd() * 4)]!, side * (7.4 + rnd() * 0.5), 0.8 + rnd() * (FH - 3), -3.6 + rnd() * 4, 0.6, 1 + rnd() * 0.5, 1, rnd() * 6, true, g);
  }
  for (let i = 0; i < 4; i++) b.gem(1.2 + rnd() * 0.6, rockT[Math.floor(rnd() * 4)]!, -5 + rnd() * 10, FH - 1 + rnd() * 2, -3 + rnd() * 2, 1.2, 0.6, 1, rnd() * 6, true, g);
  // Green tufts and pines on the cliff's top.
  for (const [dx, y, r] of [[-4.6, FH - 2.4, 1.8], [4.6, FH - 1.2, 1.9], [-1.6, FH + 1.4, 1.5], [2.4, FH + 2, 1.6], [0, FH, 1.3]] as const)
    b.gem(r, t.snow ? pal('white') : pal(rnd() < 0.5 ? 'forest' : 'green'), dx, y, -1.2, 1.3, 0.6, 1.1, rnd() * 6, true, g);
  for (const [dx, y] of [[-4.6, FH - 1.6], [5, FH - 0.4], [-2.6, FH + 2.2], [3.4, FH + 2.6], [-6.2, FH - 2.4]] as const) pine(b, t, rnd, FX + dx, FZ - 1.4, 1.1, y);
  // The water: a wide sheet, the lip, a foaming foot (Midwinter: ice).
  b.at(FX, FZ + 1);
  const sheet = t.snow ? mix('white', 'sky', 0.3) : mix('white', 'sky', 0.28);
  b.box(3.0, FH + 0.1, 0.3, sheet, 0, 0, 0.9, 0, 0, g);
  if (!t.snow) FALL_STREAKS.forEach(([dx, w]) => b.box(w, FH, 0.06, mix('sky', 'cyan', 0.25), dx, 0.2, 1.07, 0, 0, g)); // the blue streaks
  b.box(3.4, 0.4, 2.4, t.snow ? mix('sky', 'white', 0.5) : pal('sky'), 0, FH - 0.2, -0.2, 0, 0, g);
  b.box(3.2, 0.2, 0.5, pal('white'), 0, FH + 0.12, 0.8, 0, 0, g);
  if (t.snow) for (const dx of [-1.1, -0.4, 0.3, 1.0]) b.box(0.26, FH * (0.7 + rnd() * 0.25), 0.3, mix('cyan', 'white', 0.5), dx, FH * 0.05, 1.0, 0, 0, g);
  else for (let i = 0; i < 6; i++) b.gem(0.6 + rnd() * 0.5, pal('white'), (rnd() - 0.5) * 3.2, 0.3 + rnd() * 1.1, 1.2 + rnd(), 1, 0.8, 1, rnd() * 6, true, g);
  b.disc(4.4, 3.0, 'steel', FX, 0.04, FZ + 2.8, 12);
  b.disc(3.6, 2.4, t.snow ? mix('sky', 'white', 0.55) : pal('sky'), FX, 0.05, FZ + 2.8, 12);
  b.disc(2.4, 1.3, 'white', FX, 0.055, FZ + 2.2, 10);
  const water = t.snow ? mix('sky', 'white', 0.55) : pal('sky');
  const river = smoothLine(RIVER, 6);
  b.ribbon(river, 2.0, 0.045, t.snow ? pal('white') : mix('white', 'sky', 0.2));
  b.ribbon(river, 1.4, 0.05, water);
  const outflow = smoothLine(OUTFLOW, 6);
  b.ribbon(outflow, 2.2, 0.067, t.snow ? mix('sand', 'white', 0.45) : pal('sand'));
  b.ribbon(outflow, 1.5, 0.07, water);
  // The little wooden bridge over the outflow.
  const bx = -14.2, bz = 44.6;
  const bg = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(bx, 0, bz);
  b.at(bx, bz);
  for (let i = 0; i < 6; i++) b.box(0.42, 0.14, 1.8, i % 2 ? 'oak' : 'tan', -1.5 + 0.25 + i * 0.5, 0.16, 0, 0, 0, bg);
  for (const s of [-1, 1]) {
    b.box(3.0, 0.1, 0.1, 'walnut', 0, 0.95, s * 0.9, 0, 0, bg);
    for (let i = 0; i <= 4; i++) b.box(0.16, 1.0, 0.16, 'walnut', -1.5 + (i * 3) / 4, 0, s * 0.9, 0, 0, bg);
  }
}

/** The windmill on its knoll (sails still: a look, like the mock). */
function windmill(b: RingBuilder, t: RingTones): void {
  const x = -2.4, z = 43.2;
  b.at(x, z);
  b.gem(1, t.snow ? mix('white', 'silver', 0.2) : pal('green'), x, -0.27, z + 0.2, 4, 1.8, 3.2, 0, true);
  const s = 1.05;
  const y = 1.3;
  const g = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
  b.tube(1.0, 1.5, 4.4, 8, 'cream', 0, 0, 0, 0, 0, false, g);
  b.tube(1.02, 1.1, 0.3, 8, 'tan', 0, 2.2, 0, 0, 0, false, g);
  b.cone(1.25, 1.3, 8, t.snow ? 'white' : 'crimson', 0, 4.4, 0, 0, g);
  b.box(0.6, 1.0, 0.1, 'walnut', 0, 0, 1.46, 0, 0, g);
  b.box(0.4, 0.5, 0.1, 'navy', 0, 2.6, 1.12, 0, 0, g);
  const hub = new THREE.Matrix4().compose(new THREE.Vector3(0, 4.3, 1.35), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.5)), new THREE.Vector3(1, 1, 1)).premultiply(g);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Matrix4().makeRotationZ((i * Math.PI) / 2).premultiply(hub);
    b.box(0.14, 3.4, 0.1, 'walnut', 0, 0, 0, 0, 0, arm);
    b.box(0.8, 2.4, 0.06, 'white', 0.4, 0.9, 0.02, 0, 0, arm);
  }
  b.box(0.4, 0.4, 0.3, 'oak', 0, -0.2, 0, 0, 0, hub);
}

/** The mine mouth in the rocks, its rails and a cart of ore. */
function mine(b: RingBuilder, rnd: () => number): void {
  const x = 64.6, z = 5;
  const g = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(1.25, 1.25, 1.25));
  b.at(x, z);
  b.disc(4.4, 3.4, 'tan', x, 0.02, 8, 10);
  for (const [dx, dz, r, hy] of [[0, -1.6, 2.6, 1.4], [-2.4, -1.2, 1.9, 0.9], [2.5, -1.3, 2.0, 1.0], [0.4, -2.6, 2.4, 2.0], [-1.2, -2.2, 1.6, 2.4]] as const)
    b.gem(r, rnd() < 0.5 ? 'steel' : 'slate', dx, hy, dz, 1, 0.9, 0.8, rnd() * 6, true, g);
  b.box(1.8, 2.0, 0.5, 'ink', 0, 0, 0.3, 0, 0, g);
  for (const sx of [-1.05, 1.05]) b.box(0.3, 2.3, 0.4, 'oak', sx, 0, 0.5, 0, 0, g);
  b.box(2.7, 0.34, 0.5, 'walnut', 0, 2.2, 0.5, 0, 0, g);
  b.box(0.8, 0.5, 0.08, 'tan', 0, 2.6, 0.72, 0, 0, g);
  for (const sx of [-0.4, 0.4]) b.box(0.1, 0.08, 4.4, 'slate', sx, 0.02, 2.6, 0, 0, g);
  for (let i = 0; i < 6; i++) b.box(1.2, 0.06, 0.16, 'walnut', 0, 0, 0.8 + i * 0.75, 0, 0, g);
  b.box(1.0, 0.6, 1.3, 'walnut', 0, 0.25, 3.3, 0, 0, g);
  b.box(0.8, 0.3, 1.1, 'steel', 0, 0.8, 3.3, 0, 0, g);
  b.box(0.3, 0.3, 0.3, 'orange', -0.2, 1.0, 3.2, 0, 0, g);
  b.glow().box(0.3, 0.3, 0.3, mix('gold', 'orange', 0.3), 1.5, 2.0, 0.7, 0, 0, g);
}

/** The crypt: a squat stone house with a plum roof, two blue lamps, gravestones and a dead tree. */
function crypt(b: RingBuilder, rnd: () => number, snow: boolean): void {
  const x = 65.4, z = 31.4;
  const g = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(1.1, 1.1, 1.1));
  b.at(x, z);
  b.disc(5.6, 4.2, snow ? mix('white', 'silver', 0.3) : pal('green'), x, 0.02, 33, 10);
  b.box(3.4, 0.3, 3.0, 'steel', 0, 0, 0, 0, 0, g);
  b.box(2.8, 2.2, 2.4, 'slate', 0, 0.3, 0, 0, 0, g);
  b.cone(2.3, 1.4, 4, snow ? 'white' : 'plum', 0, 2.5, 0, Math.PI / 4, g);
  b.box(0.9, 1.5, 0.2, 'ink', 0, 0.3, 1.2, 0, 0, g);
  b.box(1.3, 0.24, 0.3, 'silver', 0, 1.8, 1.24, 0, 0, g);
  for (const sx of [-1, 1]) {
    b.box(0.3, 2.0, 0.3, 'silver', sx * 0.8, 0.3, 1.3, 0, 0, g);
    b.box(0.12, 1.0, 0.12, 'night', sx * 1.5, 0, 1.6, 0, 0, g);
  }
  b.glow();
  for (const sx of [-1, 1]) b.box(0.26, 0.26, 0.26, mix('cyan', 'white', 0.2), sx * 1.5, 1.0, 1.6, 0, 0, g);
  b.at(x, z + 3);
  const tones: PaletteName[] = ['steel', 'silver', 'slate'];
  for (let i = 0; i < 9; i++) {
    const gx = (rnd() - 0.5) * 10;
    const gz = 1.5 + rnd() * 4;
    if (Math.abs(gx) < 1) continue;
    b.box(0.5, 0.7, 0.16, tones[Math.floor(rnd() * 3)]!, gx, 0, gz, (rnd() - 0.5) * 0.4, 0, g);
    if (!snow) b.box(0.6, 0.06, 1.0, 'forest', gx, 0.01, gz + 0.6, 0, 0, g);
  }
  const tree = new THREE.Matrix4().makeTranslation(-3.6, 0, 0.4).premultiply(g);
  b.tube(0.14, 0.3, 2.2, 5, 'dusk', 0, 0, 0, 0, 0, false, tree);
  for (const [rz, yy] of [[0.9, 1.5], [-0.8, 1.8], [0.5, 2.1]] as const) b.box(0.12, 1.3, 0.12, 'dusk', Math.sign(rz) * 0.45, yy - 0.3, 0, 0, -rz, tree);
}

/** A post and rail fence round a field, standing on height `y`: two rails, a post about every 1.9 cells. */
function fence(b: RingBuilder, x0: number, z0: number, x1: number, z1: number, y: number): void {
  const side = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 1.9));
    const along = Math.abs(bx - ax) > Math.abs(bz - az);
    b.at((ax + bx) / 2, (az + bz) / 2);
    for (const h of [0.24, 0.46]) b.box(along ? len : 0.08, 0.07, along ? 0.08 : len, 'oak', (ax + bx) / 2, y + h, (az + bz) / 2);
    for (let i = 0; i <= n; i++) b.box(0.14, 0.64, 0.14, 'walnut', ax + ((bx - ax) * i) / n, y, az + ((bz - az) * i) / n);
  };
  side(x0, z0, x1, z0);
  side(x0, z1, x1, z1);
  side(x0, z0, x0, z1);
  side(x1, z0, x1, z1);
}

/** YOUR LAND below the south wall: stepped terraces of fields with dry-stone walls, crops and hay. */
function terraces(b: RingBuilder, t: RingTones, rnd: () => number): void {
  const looks: [PaletteName, PaletteName, PaletteName][] = [['walnut', 'oak', 'lime'], ['oak', 'gold', 'butter'], ['walnut', 'oak', 'orange'], ['oak', 'lime', 'green'], ['walnut', 'oak', 'crimson'], ['oak', 'butter', 'gold']];
  let k = 0;
  const stone: PaletteName[] = ['steel', 'silver', 'slate', 'silver'];
  const terrace = (x0: number, z0: number, cols: number, rows: number): void => {
    for (let r = 0; r < rows; r++) {
      const w = cols * 5.8 + 0.6;
      const z = z0 + r * 3.9;
      const top = 0.48 - r * 0.2;
      b.at(x0 + w / 2, z + 1.6);
      b.box(w + 0.6, top, 3.9, t.snow ? mix('white', 'silver', r * 0.3) : pal(r % 2 ? 'green' : 'lime'), x0 + w / 2 - 0.5, -0.02, z + 1.6);
      // MIDWINTER (25 Dec): a soft snow field inside one fence. The loose wall stones and furrow bars read as piano keys.
      if (t.snow) {
        fence(b, x0 - 0.4, z - 0.1, x0 + w - 0.4, z + 3.4, top);
        continue;
      }
      for (const p of alongLine([[x0 - 0.6, z + 3.5], [x0 + w - 0.2, z + 3.5]], 0.85)) b.box(0.8, 0.5 + rnd() * 0.25 + 0.3 - r * 0.2, 0.5, stone[Math.floor(rnd() * 4)]!, p[0], 0, p[1]);
      for (let c = 0; c < cols; c++) {
        const fw = 5, fd = 3.0;
        const fx = x0 + c * (fw + 0.8) + fw / 2;
        const fz = z0 + 0.2 + r * (fd + 0.8) + fd / 2;
        const [base, row, crop] = looks[(k++ * 5 + r) % looks.length]!;
        const alongX = (c + r) % 2 === 0;
        b.at(fx, fz);
        b.box(fw, 0.06, fd, base, fx, top + 0.01, fz);
        const n = Math.floor((alongX ? fd : fw) / 0.8);
        for (let i = 0; i < n; i++) {
          const tt = -((alongX ? fd : fw) / 2) + 0.5 + i * 0.8;
          b.box(alongX ? fw - 0.5 : 0.36, 0.2, alongX ? 0.36 : fd - 0.5, row, alongX ? fx : fx + tt, top + 0.05, alongX ? fz + tt : fz);
        }
        for (let i = 0; i < 6; i++) b.box(0.26, 0.3, 0.26, crop, fx + (rnd() - 0.5) * (fw - 1), top + 0.2, fz + (rnd() - 0.5) * (fd - 1));
      }
    }
  };
  terrace(9.6, 38.6, 2, 2);
  terrace(33.4, 38.6, 3, 2);
  for (const [x, z] of [[21.8, 40.6], [52, 44]] as const) {
    b.at(x, z);
    b.tube(0.5, 0.5, 0.8, 8, t.snow ? mix('sand', 'white', 0.45) : mix('sand', 'oak', 0.3), x - 0.4, 0.5, z, rnd(), -Math.PI / 2, true);
  }
}

/** Roads, signposts, lamps, the lake, the falls, the mill, the mine, the crypt and the terraces. */
export function buildRingPlaces(b: RingBuilder, t: RingTones): void {
  const rnd = ringRng(23);
  for (const r of ROADS) road(b, t, r.pts, r.w);
  sign(b, 26.4, 39.6);
  sign(b, -5.6, 20.4);
  sign(b, 59.4, 12.6);
  sign(b, 60.6, 16.4, Math.PI);
  lamp(b, 21.4, 39);
  lamp(b, 26.6, 39);
  tarn(b, t, rnd);
  falls(b, t, rnd);
  windmill(b, t);
  mine(b, rnd);
  crypt(b, rnd, t.snow);
  terraces(b, t, rnd);
}

/** The falls' blue streaks: x offset from the middle and width. */
const FALL_STREAKS: readonly [number, number][] = [[-1.15, 0.2], [-0.62, 0.3], [-0.05, 0.24], [0.5, 0.32], [1.08, 0.18]];
/** The falling water's foam: short white dashes running down the three blue streaks (each streak its own phase), moved down and wrapped
 *  each frame (outerRing3d.ts). Null in Midwinter (the falls are ice). */
export const FALL_PERIOD = 1.4;
export function fallStripes(snow: boolean): THREE.BufferGeometry | null {
  if (snow) return null;
  const { x: FX, z: FZ, h: FH } = FALLS;
  const pos: number[] = [];
  const col: number[] = [];
  const c = mix('white', 'sky', 0.12);
  const quad = (x0: number, x1: number, y0: number, y1: number, z: number): void => {
    pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
    for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
  };
  const rnd = ringRng(31);
  for (const [dx, w] of FALL_STREAKS) {
    // Every streak: its own phase and dash length, dashes exactly FALL_PERIOD / 2 apart (so the wrap of the move is seamless).
    const len = 0.25 + rnd() * 0.4;
    for (let y = FH - rnd() * FALL_PERIOD; y > -0.6; y -= FALL_PERIOD / 2) {
      quad(FX + dx - w * 0.35, FX + dx + w * 0.35, Math.max(-0.9, y - len), y, FZ + 1.11);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
