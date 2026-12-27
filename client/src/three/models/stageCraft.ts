// STAGE, SCREENS, MAT AND PLANTER (27 Dec, sheets oudmodel5 to 7): the stage boards, the song stand, the footlights, the folding screen, the Moonveil
// screen, the reed mat and the stone planter, which were plain orange, grey and yellow slabs. Built on the bench of the set pieces (models/craft.ts):
// oak boards in blue-grey iron, gathered madder wool on brass rods, woven reed, field stone. The Moonveil (ultra rare) is the only piece of its kind:
// polished silver round one lit veil that runs from night blue to moon white. Straight and turned work, so built in code; cloth, reed and leaves are
// bent skins. Ids, footprints and the light rows are the old ones. No marks on any piece.
import * as THREE from 'three';
import { dot } from './chunky2.ts';
import { ball } from './boneCraft.ts';
import { glow } from './common.ts';
import { Craft, TONE, type Tone } from './craft.ts';
import { finishMaterialLean, finishParts } from './finish.ts';
import { fieldStones } from './hearthCraft.ts';
import { planks } from './homeCraft.ts';
import { OAKS, shoe, TAU, type V3 } from './setCraft.ts';
import { skin } from './shopCraft.ts';

const FLOOR: readonly Tone[] = ['setOakLit', 'setOak', 'setOakDeep', 'setOakLit', 'setOak', 'setOakLit', 'setOakDeep', 'setOakLit'];

// ---------- 1. the stage boards (2 x 2, walked over) ----------

export function stageBoardsCraft(g: THREE.Group, w: number, d: number): void {
  const c = new Craft(0.05);
  const [hx, hz, top] = [w * 0.48, d * 0.465, 0.118];
  c.board(hx * 2 - 0.06, 0.05, hz * 2 - 0.06, 'setOakDark', 0, 0.01, 0, { edge: 0 });
  for (const s of [-1, 1]) {
    c.board(hx * 2, top - 0.012, 0.07, 'setOakDark', 0, 0, s * (hz - 0.035), { edge: 0.01 });
    c.board(0.07, top - 0.012, hz * 2 - 0.14, 'setOakDark', s * (hx - 0.035), 0, 0, { edge: 0 });
  }
  const n = 8;
  const b = (hx * 2 - 0.05) / n;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * b;
    c.board(b - 0.012, 0.06, hz * 2 - 0.05, FLOOR[i]!, x, top - 0.06, 0, { edge: 0.012, grain: 'z' });
    if (i > 0 && i < n - 1) for (const s of [-1, 1]) c.stud([x, top, s * (hz - 0.11)], [0, 1, 0], 0.02, 'setIronLit');
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    c.board(0.17, top + 0.006, 0.17, 'setIron', sx * (hx - 0.073), 0, sz * (hz - 0.073), { edge: 0.012 });
    c.stud([sx * (hx - 0.073), top + 0.006, sz * (hz - 0.073)], [0, 1, 0], 0.028, 'setIronLit');
    c.stud([sx * (hx - 0.073), 0.062, sz * (hz + 0.012)], [0, 0, sz], 0.024, 'setIronLit');
  }
  // The brass rail in front that carries the skirt.
  c.tube([[-hx + 0.15, 0.094, hz + 0.018], [hx - 0.15, 0.094, hz + 0.018]], 0.013, 'brass', 5);
  c.finish(g);
  skin(g, (u, v) => [(u - 0.5) * (hx * 2 - 0.32), 0.092 * v + 0.002, hz + 0.02 + (Math.round(u * 28) % 2 ? 0.012 : -0.012) * (1 - v * 0.6)], 28, 1, () => 'madder', { thick: 0.006, shade: (i) => (i % 2 ? 1.12 : 0.62) });
}

// ---------- 2. the song stand (1 x 1) ----------

export function songStandCraft(g: THREE.Group): void {
  const c = new Craft();
  // Three carved feet in iron shoes.
  for (let i = 0; i < 3; i++) c.at([0, 0, 0], [0, (i / 3) * TAU + Math.PI / 6, 0], 1, () => {
    c.sawn([[0.02, 0.2], [0.02, 0.34], [0.09, 0.35], [0.19, 0.29], [0.25, 0.16], [0.31, 0.1], [0.31, 0.02], [0.23, 0.03], [0.17, 0.12], [0.11, 0.2]], 0.1, 'setOak', 0, 0, 0, { edge: 0.018 });
    c.board(0.12, 0.115, 0.125, 'setIron', 0.295, 0, 0, { edge: 0.016 });
    c.stud([0.355, 0.06, 0], [1, 0, 0], 0.024, 'setIronLit');
  });
  // The column: a ring, a vase, a neck; a brass collar with a wing screw.
  c.turn([[0, 0.17], [0.07, 0.17], [0.08, 0.34], [0.1, 0.37], [0.1, 0.41], [0.07, 0.44], [0.1, 0.51], [0.118, 0.58], [0.1, 0.66], [0.066, 0.73], [0.062, 0.8], [0.056, 1.1], [0, 1.1]], 12, 'setOakLit', 0, 0, 0, { tones: ['setOak', 'setOak', 'setOakLit', 'setOakLit', 'setOak'] });
  c.turn([[0.055, 0], [0.09, 0], [0.09, 0.02], [0.08, 0.026], [0.08, 0.084], [0.09, 0.09], [0.09, 0.11], [0.055, 0.11]], 12, 'brass', 0, 0.79, 0);
  c.tube([[0.07, 0.845, 0], [0.13, 0.845, 0]], 0.016, 'brass', 5);
  for (const s of [-1, 1]) c.board(0.03, 0.055, 0.022, 'brass', 0.145, 0.845 - 0.0275 + s * 0.03, 0, { edge: 0.008, rot: [0, 0, -s * 0.5] });
  // The desk leans back: a frame round a panel with three slots, a ledge with round ends.
  const [dy, dz, tilt, W, H] = [1.02, 0.09, -0.5, 0.72, 0.5];
  c.board(0.1, 0.3, 0.08, 'setOak', 0, 1.0, -0.03, { edge: 0.012, grain: 'y', rot: [tilt * 0.55, 0, 0] });
  c.at([0, dy, dz], [tilt, 0, 0], 1, () => {
    c.board(W - 0.1, H - 0.1, 0.035, 'setOakDark', 0, 0.05, 0, { edge: 0 });
    for (const s of [-1, 1]) c.board(0.075, H, 0.075, 'setOakLit', s * (W / 2 - 0.0375), 0, 0, { edge: 0.016, grain: 'y' });
    for (const y of [0, H - 0.07]) c.board(W - 0.15, 0.07, 0.066, 'setOakLit', 0, y, 0, { edge: 0 });
    for (const x of [-0.16, 0, 0.16]) c.board(0.045, 0.2, 0.008, 'dark', x, 0.15, -0.0185, { edge: 0, trim: true });
    c.board(W - 0.05, 0.06, 0.13, 'setOak', 0, -0.045, 0.045, { edge: 0.014 });
    for (const s of [-1, 1]) ball(c, s * (W / 2 - 0.02), -0.012, 0.06, 0.05, 'setOakLit', 7);
    c.board(0.56, 0.38, 0.016, 'hide', 0, 0.02, 0.022, { edge: 0 });
    // Faint lines on the pages, and the ribbon.
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) c.board(0.17 - (k === 4 ? 0.06 : 0), 0.011, 0.01, 'boneShade', s * (0.135 + (k === 4 ? 0.0 : 0)), 0.1 + k * 0.055, 0.067, { edge: 0, trim: true });
    c.board(0.036, 0.26, 0.008, 'oxblood', 0.0, 0.13, 0.052, { edge: 0, trim: true });
  });
  c.finish(g);
  const book = new THREE.Group();
  book.position.set(0, dy, dz);
  book.rotation.x = tilt;
  g.add(book);
  // Two leaves of thick pages that rise from the spine and fall to the edge.
  const hump: readonly (readonly [number, number])[] = [[0.27, 0.03], [0.262, 0.052], [0.2, 0.068], [0.1, 0.07], [0.035, 0.062], [0, 0.044]];
  for (const s of [-1, 1]) skin(book, (u, v) => {
    const [x, z] = hump[s < 0 ? Math.round(u * 5) : 5 - Math.round(u * 5)]!;
    const j = Math.round(v * 3);
    return [s * x, [0.022, 0.026, 0.394, 0.398][j]!, j === 0 || j === 3 ? 0.026 : z];
  }, 5, 3, () => 'wax', { shade: (i) => ((s < 0 ? i : 5 - i) === 5 ? 0.7 : (s < 0 ? i : 5 - i) === 0 ? 0.8 : 1) });
}

// ---------- 3. the footlights (1 x 1) ----------

/** The shells stand BEHIND the candles, so from the hall you see flame on brass and from the stage the dark backs. */
export function footlightsCraft(g: THREE.Group, w: number): void {
  const c = new Craft();
  const [hx, hz, h] = [w * 0.45, 0.19, 0.17];
  for (const s of [-1, 1]) {
    c.board(hx * 2, h, 0.05, 'setOak', 0, 0, s * (hz - 0.025), { edge: 0.012 });
    c.board(0.05, h, hz * 2 - 0.1, 'setOak', s * (hx - 0.025), 0, 0, { edge: 0 });
    for (const z of [-1, 1]) shoe(c, s * (hx - 0.05), 0, z * (hz - 0.045), 0.13, h + 0.015, [[s, 0, 0], [0, 0, z]], 0.12, 0.012);
  }
  c.board(hx * 2 - 0.08, 0.05, hz * 2 - 0.08, 'setOakDark', 0, 0.02, 0, { edge: 0 });
  for (let i = -1; i <= 1; i++) {
    const x = i * w * 0.262;
    c.turn([[0, 0], [0.062, 0.008], [0.108, 0.034], [0.136, 0.078], [0.146, 0.125], [0.134, 0.13], [0.118, 0.085], [0.09, 0.048], [0.05, 0.03], [0, 0.026]], 14, 'brass', x, 0.27, -0.15, { rot: [Math.PI / 2, 0, 0], tones: ['iron', 'iron', 'iron', 'iron', 'goldLit', 'brass', 'brass', 'plate', 'plate'] });
    c.stud([x, 0.27, -0.148], [0, 0, -1], 0.03, 'setIronLit');
    c.board(0.05, 0.12, 0.03, 'setIron', x, 0.05, -0.1, { edge: 0 });
    c.turn([[0, 0], [0.062, 0], [0.064, 0.145], [0.05, 0.155], [0, 0.14]], 10, 'wax', x, 0.06, 0.04);
  }
  c.finish(g);
  for (let i = -1; i <= 1; i++) dot(g, 0.032, glow('butter', 1.8), i * w * 0.262, 0.252, 0.04).scale.y = 1.75;
}

// ---------- 4. the folding screen (2 x 1) ----------

export function foldingScreenCraft(g: THREE.Group): void {
  const c = new Craft();
  const H = 1.98;
  const posts: readonly (readonly [number, number])[] = [[-0.87, 0.17], [0, -0.15], [0.87, 0.17]];
  posts.forEach(([x, z], i) => {
    c.board(0.15, H, 0.15, 'setOakLit', x, 0.02, z, { edge: 0.022, grain: 'y' });
    shoe(c, x, 0, z, 0.2, 0.2, [[0, 0, 1], [0, 0, -1], ...(i === 1 ? [] : [[i - 1, 0, 0] as V3])]);
    c.board(0.19, 0.05, 0.19, 'setOak', x, H + 0.01, z, { edge: 0.016 });
    c.turn([[0, 0], [0.04, 0.0], [0.045, 0.03], [0.088, 0.075], [0.1, 0.125], [0.088, 0.175], [0.05, 0.213], [0, 0.225]], 10, 'setOakLit', x, H + 0.05, z);
  });
  for (const y of [0.62, 1.44]) c.board(0.17, 0.15, 0.17, 'setIron', 0, y, -0.15, { edge: 0.012 });
  for (const s of [-1, 1]) {
    const [a, b] = [posts[1]!, posts[s < 0 ? 0 : 2]!];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.12;
    const turn = -Math.atan2((b[1] - a[1]) * s, Math.abs(b[0] - a[0]));
    c.at([(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], [0, turn, 0], 1, () => {
      c.board(L, 0.11, 0.09, 'setOak', 0, 0.1, 0, { edge: 0.014 });
      planks(c, L, 0.36, 0, 0.2, 0, 5, OAKS, 0.05);
      c.board(L, 0.11, 0.1, 'setOakLit', 0, 0.55, 0, { edge: 0.014 });
      const arc = Array.from({ length: 9 }, (_, i): readonly [number, number] => [(-0.5 + i / 8) * (L + 0.02), 1.71 + 0.17 * Math.cos((-0.5 + i / 8) * Math.PI)]);
      c.sawn([...arc.map(([x, y]) => [x, y + 0.11] as const), ...[...arc].reverse()], 0.1, 'setOakLit', 0, 0, 0, { grain: 'x', edge: 0.014 });
      for (const y of [0.745, 1.655]) {
        c.tube([[-L / 2, y, 0], [L / 2, y, 0]], 0.02, 'brass', 6);
        for (const e of [-1, 1]) c.board(0.05, 0.07, 0.07, 'brass', e * (L / 2 - 0.03), y - 0.035, 0, { edge: 0.014 });
      }
    });
    // Gathered wool, the same on both sides; it bellies out a little between its rods.
    const wool = new THREE.Group();
    wool.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
    wool.rotation.y = turn;
    g.add(wool);
    skin(wool, (u, v) => {
      const e = Math.round(u * 16);
      return [(u - 0.5) * (L - 0.1), 0.7 + v * 1.03, 0.012 + (e % 2 ? 0.032 : -0.02) * (v === 0 || v === 1 ? 0.65 : 1.1)];
    }, 16, 2, (u) => (Math.floor(u * 16) % 6 === 2 ? 'madderDark' : 'madder'), { thick: 0.02, shade: (i) => (i % 2 ? 1.16 : 0.74) });
  }
  c.finish(g);
}

// ---------- 5. the Moonveil screen (2 x 1, ultra rare) ----------

let veil: THREE.MeshStandardMaterial | null = null;
/** The veil's own light: night blue at the foot to moon white at the top (one small painted column, no picture). It dims with the switch. */
function veilMat(): THREE.MeshStandardMaterial {
  if (veil) return veil;
  const stops = ['#2c417f', '#3f5f9f', '#6189bf', '#90b3da', '#bcd6f0', '#e6effa'].map((h) => new THREE.Color(h).convertLinearToSRGB());
  const n = 32;
  const px = new Uint8Array(n * 4);
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * (stops.length - 1);
    const j = Math.min(stops.length - 2, Math.floor(k));
    col.lerpColors(stops[j]!, stops[j + 1]!, k - j);
    px.set([col.r * 255, col.g * 255, col.b * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(px, 1, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return (veil = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.45, side: THREE.DoubleSide }));
}

export function moonveilCraft(g: THREE.Group): void {
  const c = new Craft(0.05);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const panels: readonly (readonly [number, number, number, number, number])[] = [[-0.625, 0.03, 0.3, 0.27, 1.8], [0, -0.055, 0, 0.33, 2.1], [0.625, 0.03, -0.3, 0.27, 1.8]];
  panels.forEach(([x, z, yaw, hw, H], p) => {
    const mid = p === 1;
    const y0 = 0.19;
    const spring = H - hw * 1.1;
    /** Half the width at a height: straight, then a tall round arch. */
    const half = (y: number): number => (y <= spring ? hw : hw * Math.sqrt(Math.max(0, 1 - ((y - spring) / (H - spring)) ** 2)));
    c.at([x, 0, z], [0, yaw, 0], 1, () => {
      const arch = Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * Math.PI; return [-Math.cos(a) * hw, spring + Math.sin(a) * (H - spring), 0]; });
      c.tube([[-hw, 0.12, 0], ...arch, [hw, 0.12, 0]], 0.042, 'silver', 7);
      c.tube([[-hw, y0, 0], [-hw * 0.5, y0 + 0.018, 0], [0, y0 + 0.026, 0], [hw * 0.5, y0 + 0.018, 0], [hw, y0, 0]], 0.036, 'silver', 6);
      // Silver reeds that sweep across once; they stand out on both faces of the veil.
      const wire = (e: number, y1: number, y2: number, dz = 0): void => { c.tube(Array.from({ length: 7 }, (_, i): V3 => { const y = y1 + ((y2 - y1) * i) / 6; return [-e * half(y) * 0.97 * Math.cos((i / 6) * Math.PI), y, dz]; }), 0.029, 'silverLit', 4); };
      const s = p === 0 ? -1 : 1;
      if (mid) for (const e of [-1, 1]) wire(e, y0 + 0.12, H - 0.2, e * 0.004);
      else { wire(-s, y0 + 0.1, y0 + 0.86); wire(s, y0 + 0.62, H - 0.14, 0.007); }
      // The moonstone on the point, in a silver cup.
      c.turn([[0, -0.07], [0.05, -0.06], [0.082, -0.02], [0.082, 0.016], [0.055, 0.016], [0, 0]], 10, 'silver', 0, H + 0.075, 0);
      // Hinges on the inner posts.
      if (mid) for (const e of [-1, 1]) for (const y of [0.52, 1.36]) c.turn([[0, 0], [0.056, 0], [0.056, 0.14], [0, 0.14]], 8, 'silverLit', e * (hw + 0.012), y, 0);
      // Curled feet.
      for (const e of mid ? [-1, 1] : [s]) {
        const q = mid ? 0.72 : 1;
        c.tube(Array.from({ length: 8 }, (_, i): V3 => { const a = Math.PI * (0.5 - i * 0.25); const r = 0.092 * q * (1 - i * 0.07); return [e * (hw * (mid ? 0.8 : 0.96) + Math.cos(a) * r), 0.096 * q + Math.sin(a) * r, 0]; }), 0.03 * q, 'silver', 5);
        if (!mid) for (const f of [-1, 1]) c.turn([[0.055, 0], [0.046, 0.026], [0, 0.036]], 9, 'moonBlue', e * hw * 0.96, 0.096, f * 0.012, { rot: [(f * Math.PI) / 2, 0, 0], trim: true });
      }
    });
    // The veil, soft folds in it: one sheet that is lit from within.
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
    const [cols, rows] = [6, 10];
    const at = (i: number, j: number): THREE.Vector3 => {
      const y = y0 + ((H - 0.012 - y0) * j) / rows;
      const u = (i / cols) * 2 - 1;
      return new THREE.Vector3(u * half(y), y, (i % 2 ? 0.02 : -0.012) * (1 - 0.5 * (j / rows)));
    };
    const n = (i: number, j: number): THREE.Vector3 => at(Math.min(cols, i + 1), Math.min(j, rows - 1)).sub(at(Math.max(0, i - 1), Math.min(j, rows - 1))).cross(new THREE.Vector3(0, 1, 0)).normalize();
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]] as const) {
      const v = at(a, b);
      // The folds shift the shade a little: a light and a dark side.
      uv.push(0.5, Math.min(0.99, Math.max(0.01, (v.y - y0) / (2.1 - y0) + (a % 2 ? 0.05 : -0.04))));
      const o = n(a, b).transformDirection(m);
      v.applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      nor.push(o.x, o.y, o.z);
    }
    // The moonstone shares the veil's light: pale blue below, white above.
    const moon = new THREE.SphereGeometry(0.08, 9, 6).toNonIndexed();
    const [bp, bn] = [moon.getAttribute('position'), moon.getAttribute('normal')];
    for (let i = 0; i < bp.count; i++) {
      pos.push(bp.getX(i) + x, bp.getY(i) + H + 0.1, bp.getZ(i) + z);
      nor.push(bn.getX(i), bn.getY(i), bn.getZ(i));
      uv.push(0.5, 0.74 + bn.getY(i) * 0.2);
    }
  });
  c.finish(g);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.add(new THREE.Mesh(geo, veilMat()));
  // It stands exactly on the floor.
  const low = new THREE.Box3().setFromObject(g, true).min.y;
  for (const o of g.children) o.position.y -= low;
}

// ---------- 6. the reed mat (2 x 2, walked over) ----------

/** Flat bundles of reed, over one and under one, both ways; a corded edge, loose ends at the corners. */
export function reedMatCraft(g: THREE.Group, w: number): void {
  const n = 6;
  const H = w * 0.415;
  const cell = (H * 2) / n;
  const c = new Craft(0, 0.6);
  c.board(H * 2, 0.014, H * 2, 'cord', 0, 0, 0, { edge: 0 });
  // The edge: short twists laid over each other, like a plait.
  const m = 10;
  for (let q = 0; q < 4; q++) c.at([0, 0, 0], [0, (q * Math.PI) / 2, 0], 1, () => {
    for (let i = 0; i < m; i++) c.board((H * 2) / m + 0.05, i % 2 ? 0.057 : 0.051, 0.062, i % 2 ? 'cord' : 'cordLit', ((i + 0.5) / m - 0.5) * H * 2, 0, H + 0.004, { edge: 0, grain: 'x', rot: [0, 0.42, 0] });
    c.board(0.13, 0.063, 0.13, 'cord', H + 0.004, 0, H + 0.004, { edge: 0.018 });
    for (const a of [-0.45, 0, 0.45]) c.at([H + 0.03, 0.012, H + 0.03], [0, -Math.PI / 4 + a, 0], 1, () => c.board(0.09, 0.026, 0.03, 'reedPale', 0.075, 0, 0, { edge: 0, trim: true, grain: 'x' }));
  });
  // Every crossing shows the bundle that lies on top: a flat sheaf of reed, sloping down at both ends where it dives under the next.
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const along = (i + j) % 2 === 0; // it runs along x
    const k = along ? j : i;
    const tone: Tone = k === 1 || k === 4 ? 'reedGrey' : k % 2 ? 'reed' : 'reedPale';
    const [long, wide] = [cell * 1.04, cell * 0.88];
    c.board(along ? long : wide, 0.034, along ? wide : long, tone, (i + 0.5 - n / 2) * cell, 0.01, (j + 0.5 - n / 2) * cell, { edge: 0, streaks: 2, grain: along ? 'x' : 'z', taper: along ? [0.84, 0.95] : [0.95, 0.84] });
  }
  c.finish(g);
}

// ---------- 7. the stone planter (1 x 1) ----------

/** One leaf folded along its middle: base, tip, half its width; seen from both sides (`one`: only from above, for a leaf that hangs out over the rim). */
function leafOf(out: { p: number[]; n: number[]; c: number[] }, base: V3, tip: V3, half: number, tone: Tone, fold = 0.3, one = false): void {
  const [a, t] = [new THREE.Vector3(...base), new THREE.Vector3(...tip)];
  const d = t.clone().sub(a);
  const side = new THREE.Vector3(0, 1, 0).cross(d).normalize();
  const up = d.clone().cross(side).normalize();
  const mid = a.clone().addScaledVector(d, 0.42).addScaledVector(up, half * 0.55);
  const [l, r] = [-1, 1].map((s) => mid.clone().addScaledVector(side, s * half).addScaledVector(up, half * fold * 1.4)) as [THREE.Vector3, THREE.Vector3];
  const col = new THREE.Color(TONE[tone]);
  for (const [tri, k] of [[[a, l, mid], 0.86], [[l, t, mid], 0.94], [[a, mid, r], 1.02], [[mid, t, r], 1.12]] as const) {
    const m = tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize();
    const flip = m.dot(up) < 0;
    for (const s of one ? [1] : [1, -1]) for (const q of (s > 0) === flip ? [0, 2, 1] : [0, 1, 2]) {
      const v = tri[q as 0 | 1 | 2];
      out.p.push(v.x, v.y, v.z);
      const o = m.clone().multiplyScalar(flip ? -s : s);
      out.n.push(o.x, o.y, o.z);
      out.c.push(col.r * k * (s > 0 ? 1 : 0.7), col.g * k * (s > 0 ? 1 : 0.7), col.b * k * (s > 0 ? 1 : 0.7));
    }
  }
}

/** Ten of them stand in the Grand Hotel's lobby (hotel/lobbyBudget.test.ts): 27 Dec trimmed from 1,915 to 1,100 triangles, same shape and colours. */
export function stonePlanterCraft(g: THREE.Group): void {
  const c = new Craft();
  const [W, h] = [0.76, 0.56];
  c.board(W, h, W, 'mortar', 0, 0, 0, { edge: 0 });
  for (let q = 0; q < 4; q++) c.at([0, 0, 0], [0, (q * Math.PI) / 2, 0], 1, () => {
    c.at([0, 0.005, W / 2], [0, 0, 0], 1, () => fieldStones(c, W, h, 2, 2, 4 + q * 7, undefined, { proud: 0.036 }));
    c.board(0.72, 0.14, 0.15, q % 2 ? 'dressed' : 'fieldPale', -0.075, h - 0.005, 0.36, { edge: 0.024, grain: 'x' });
  });
  c.board(0.62, 0.1, 0.62, 'dark', 0, h, 0, { edge: 0 });
  c.turn([[0.35, 0.66], [0.27, 0.94], [0.12, 1.03], [0, 1.05]], 8, 'leafDark'); // the shade inside the bush
  // Flowers: five round petals and a small heart, on the crown and on the sides.
  const heads: readonly (readonly [number, number, number, number])[] = [[0.1, 1.18, 0.1, 0], [-0.2, 1.08, 0.2, 1], [0.22, 0.99, 0.29, 1], [-0.12, 1.14, -0.17, 0], [0.31, 1.03, -0.1, 1], [-0.34, 0.94, -0.12, 0]];
  const all = { p: [] as number[], n: [] as number[], c: [] as number[] };
  // Leaves in four rings, from hanging over the rim to standing in the middle.
  const greens: readonly Tone[] = ['leafDark', 'leaf', 'moss', 'leaf', 'sage', 'leaf'];
  for (const [ring, n, r0, r1, y0, y1, half] of [[0, 12, 0.14, 0.46, 0.8, 0.7, 0.125], [1, 12, 0.1, 0.42, 0.88, 0.86, 0.125], [2, 10, 0.06, 0.33, 0.96, 1.0, 0.12], [3, 7, 0.02, 0.2, 1.02, 1.12, 0.1]] as const) {
    for (let i = 0; i < n; i++) {
      const a = ((i + ring * 0.37) / n) * TAU + (i % 3) * 0.07;
      const k = 1 - (i % 3) * 0.07;
      const low = ring === 0 && i % 4 === 1 ? -0.14 : 0;
      leafOf(all, [Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(a) * r1 * k, y1 + low + (i % 2) * 0.045, Math.sin(a) * r1 * k], half, greens[(i * 2 + ring) % greens.length]!, 0.3, ring < 3);
    }
  }
  for (const [x, y, z, pink] of heads) {
    const out = new THREE.Vector3(x, 0.34, z).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out));
    c.at([x, y, z], [e.x, e.y, e.z], 1, () => {
      c.turn([[0.012, -0.2], [0.012, -0.004]], 3, 'leafDark', 0, 0, 0, { trim: true });
      for (let i = 0; i < 5; i++) c.at([0, 0, 0], [0, (i / 5) * TAU, 0], 1, () => c.turn([[0.044, 0], [0, 0.014]], 5, pink ? 'nacrePink' : 'foam', 0.05, 0.004, 0, { rot: [0, 0, 0.25], trim: true }));
      c.turn([[0.032, 0], [0, 0.034]], 6, 'sun', 0, 0.006, 0, { trim: true });
      c.turn([[0, -0.012], [0.085, 0.004]], 6, 'leaf', 0, 0, 0, { trim: true });
    });
  }
  c.finish(g);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(all.p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(all.n, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(all.c, 3));
  finishParts([{ geo, mat: 'plain' }], { foot: 0, ao: 0, budget: 0, lean: true });
  g.add(new THREE.Mesh(geo, finishMaterialLean()));
}
