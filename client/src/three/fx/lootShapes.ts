// LOOT SHAPES (2 Jan 2027, owner: everything dropped shows as its real model in miniature, and rare things look rare): own ground models for the
// rough jewel, crystal, the crypt shard, wood, cloth and bone, after their bag pictures. Before, the jewel was the same eight-sided gem as crystal and the crypt shard, and
// cloth and bone were a pebble. The jewel: ONE lopsided broken stone with a gold seam all round, still sitting in its dark mother rock. Crystal: a
// bunch of clear six-sided points on a pale stone. Crypt shard: two dark broken blades with a cold chipped edge. Wood: three cut logs. Cloth: one folded length with a gold hem and a loose end. Bone: one smooth long bone.
// Made in code: every shape is a few cuts or one short formula, so it is there at once (no file to wait for). One geometry per item, in one shared
// material (models/finish.ts): one draw call per kind on the ground. Floor y = 0, about 0.36 long. Draws only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';
import { solidFaces, type Cut } from '../mobs/facets.ts';
import { chip } from '../mobs/miteStone.ts';
import { cloneFinished, finishHook, finishMaterialLean, finishParts, settleFinish, type FinishMat } from '../models/finish.ts';

type P = readonly [number, number, number];

/** Loose triangles of one material, each corner with its own colour; `n` = round (own normals), else flat faces. */
class Bits {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly nor: number[] = [];
  /** Where the next triangles go (a leaning crystal). */
  move: THREE.Matrix4 | null = null;
  constructor(readonly mat: FinishMat, readonly grain?: P) {}
  tri(p: readonly [P, P, P], c: readonly THREE.Color[], n?: readonly P[]): void {
    p.forEach((v, i) => {
      this.pos.push(...(this.move ? new THREE.Vector3(...v).applyMatrix4(this.move).toArray() : v));
      (c[i] ?? c[0]!).toArray(this.col, this.col.length);
      if (n) this.nor.push(...n[i]!);
    });
  }
  quad(a: P, b: P, c: P, d: P, k: THREE.Color): void {
    this.tri([a, b, c], [k]);
    this.tri([a, c, d], [k]);
  }
  /** A stone cut by planes, standing at `at`; `tone` = the colour of a face from its number and its outward direction. */
  stone(cuts: readonly Cut[], at: P, tone: (i: number, n: THREE.Vector3) => THREE.Color): void {
    solidFaces(cuts).forEach((f, i) => {
      const w = f.map((p): P => [p[0] + at[0], p[1] + at[1], p[2] + at[2]]);
      const [a, b, c] = [w[0]!, w[1]!, w[2]!].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const k = tone(i, this.move ? n.transformDirection(this.move) : n);
      for (let j = 2; j < w.length; j++) this.tri([w[0]!, w[j - 1]!, w[j]!], [k]);
    });
  }
  part(): { geo: THREE.BufferGeometry; mat: FinishMat; grain?: P; vary: number } {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.nor.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    else geo.computeVertexNormals();
    return { geo, mat: this.mat, ...(this.grain && { grain: this.grain }), vary: 0 };
  }
}
const mix = (a: string, b: string, k: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));

// ---- the rough jewel ----
/** No two faces alike: a broken side, a slanting top that is higher at the back left, never a point. */
const JEWEL: readonly Cut[] = [
  [8, 10, 0.1], [62, -8, 0.108], [112, 16, 0.1], [168, 4, 0.098], [226, -6, 0.112], [292, 12, 0.104],
  [34, 30, 0.116], [140, 52, 0.142], [318, 34, 0.117], [250, 46, 0.15], [20, 74, 0.15], [0, -90, 0.13],
];
const AT: P = [0, 0.17, 0];

function jewel(): Bits[] {
  const body = new Bits('gem');
  const [deep, mid, pale] = ['#8a2a7c', '#e0479c', '#ff9cc4'].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
  body.stone(JEWEL, AT, (i, n) => {
    const s = n.y * 0.5 - n.x * 0.25 + chip(i, 3) * 0.5;
    return s < 0 ? mid.clone().lerp(deep, Math.min(1, -s * 1.6)) : mid.clone().lerp(pale, Math.min(1, s * 1.2));
  });
  // The gold seam: the same stone a hair larger, cut down to a thin slanting slice, so it runs round it without a gap.
  const seam = new Bits('plain');
  const gold = new THREE.Color(hex('gold'));
  const slice: readonly Cut[] = [[300, 52, 0.056], [120, -52, -0.034]];
  seam.stone([...JEWEL.map(([a, e, d]): Cut => [a, e, d + 0.004]), ...slice], AT, () => gold);
  // The mother rock: broken lumps round its foot, high at the back and low in front, each pushed into the next.
  const rock = new Bits('stone');
  [[20, 0.085, 0.05, 0.062], [82, 0.108, 0.088, 0.064], [146, 0.1, 0.07, 0.066], [205, 0.108, 0.115, 0.066], [268, 0.11, 0.08, 0.064], [325, 0.1, 0.045, 0.06]].forEach(([az, out, high, r], s) => {
    const a = (az! * Math.PI) / 180;
    const cuts: Cut[] = [0, 1, 2, 3, 4].map((i): Cut => [az! + i * 72 + chip(i, s) * 16, 8 + chip(i, s + 9) * 14, r! * (0.94 + chip(i, s + 20) * 0.12)]);
    cuts.push([az! + 30, 50, high! * 0.84], [az! + 190, 58, high! * 0.92], [az!, 86, high!], [0, -90, 0.03]);
    rock.stone(cuts, [Math.sin(a) * out!, 0.03, Math.cos(a) * out!], (i, n) => mix(hex('dusk'), hex('steel'), 0.3 + n.y * 0.4 + chip(i, s + 40) * 0.2));
  });
  return [body, seam, rock];
}

// ---- crystal ----
/** Stands a thing at (x, y, z), leaning `lean` outwards to the side `az` (both in degrees, 0 = the front). */
const leaning = (x: number, y: number, z: number, az: number, lean: number, turn = 0): THREE.Matrix4 => {
  const a = (az * Math.PI) / 180;
  const axis = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationAxis(axis, (lean * Math.PI) / 180)).multiply(new THREE.Matrix4().makeRotationY((turn * Math.PI) / 180));
};
function crystal(): Bits[] {
  const body = new Bits('gem');
  const [deep, mid, pale] = ['#1688d8', '#2ed0f4', '#c0f8ff'].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
  // [side, distance from the middle, lean, thick, tall]: one tall point, the others fan out round it at their own heights.
  const points = [[20, 0.008, 4, 0.062, 0.37], [285, 0.055, 24, 0.046, 0.265], [95, 0.06, 27, 0.05, 0.225], [195, 0.052, 30, 0.042, 0.2], [345, 0.068, 36, 0.034, 0.15]] as const;
  points.forEach(([az, out, lean, r, h], s) => {
    const a = (az * Math.PI) / 180;
    body.move = leaning(Math.sin(a) * out, 0.03, Math.cos(a) * out, az, lean, s * 23);
    const cuts: Cut[] = [[0, -90, 0]];
    for (let i = 0; i < 6; i++) {
      cuts.push([i * 60, 0, r * (0.94 + chip(i, s + 110) * 0.1)]);
      const el = 36 + chip(i, s + 120) * 6;
      cuts.push([i * 60, el, h * Math.sin((el * Math.PI) / 180) * (0.985 + chip(i, s + 130) * 0.025)]);
    }
    body.stone(cuts, [0, 0, 0], (i, n) => {
      const k = n.y * 0.75 - n.x * 0.3 + chip(i, s + 140) * 0.45 - 0.05;
      return mid.clone().lerp(k < 0 ? deep : pale, Math.min(1, Math.abs(k) * 1.3));
    });
  });
  const rock = new Bits('stone');
  [[40, 0.085, 0.05], [115, 0.08, 0.06], [180, 0.085, 0.052], [250, 0.082, 0.058], [318, 0.09, 0.042]].forEach(([az, out, high], s) => {
    const a = (az! * Math.PI) / 180;
    const cuts: Cut[] = [0, 1, 2, 3, 4].map((i): Cut => [az! + i * 72 + chip(i, s + 150) * 16, 10, 0.058 * (0.95 + chip(i, s + 160) * 0.12)]);
    cuts.push([az! + 20, 56, high! * 0.9], [az!, 86, high!], [0, -90, 0.01]);
    rock.stone(cuts, [Math.sin(a) * out!, 0.01, Math.cos(a) * out!], (i, n) => mix(hex('steel'), hex('silver'), 0.3 + n.y * 0.4 + chip(i, s + 170) * 0.2));
  });
  return [body, rock];
}

// ---- the crypt shard ----
/** A broken blade, from its foot up: height, its chipped edge, the chip's inner line, the ridge, the blunt edge, how thick the ridge is. */
const BLADE: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, -0.03, -0.02, 0.005, 0.045, 0.03], [0.06, -0.085, -0.05, 0.008, 0.07, 0.045], [0.12, -0.07, -0.042, 0.014, 0.078, 0.046], [0.17, -0.09, -0.046, 0.02, 0.064, 0.043],
  [0.235, -0.052, -0.02, 0.03, 0.07, 0.036], [0.275, -0.056, -0.012, 0.04, 0.066, 0.028], [0.33, -0.004, 0.022, 0.05, 0.072, 0.017], [0.385, 0.064, 0.065, 0.067, 0.07, 0.002],
];
function cryptShard(): Bits[] {
  const body = new Bits('gem');
  const edge = new Bits('plain');
  const [night, plum, lit] = [mix(hex('dusk'), hex('plum'), 0.3), mix(hex('plum'), hex('orchid'), 0.25), mix(hex('plum'), hex('orchid'), 0.75)];
  const [cold, cyan] = [mix(hex('cyan'), hex('white'), 0.35), mix(hex('cyan'), hex('sky'), 0.45)];
  const blade = (k: number, s: number): void => {
    for (let i = 1; i < BLADE.length; i++) for (const f of [1, -1]) {
      const p = (r: number, c: number): P => {
        const [y, a, b, m, e, t] = BLADE[r]!;
        const z = c === 1 ? t * 0.55 : c === 2 ? t : 0;
        return [[a, b, m, e][c]! * k, y * k, z * f * k];
      };
      for (let c = 0; c < 3; c++) {
        const q = [p(i - 1, c), p(i - 1, c + 1), p(i, c + 1), p(i, c)] as const;
        const tone = c === 0 ? (chip(i, s + f) > 0 ? cold : cyan) : c === 1 ? plum.clone().lerp(lit, 0.5 + chip(i, s + f + 3) * 0.5) : night.clone().lerp(plum, 0.3 + chip(i, s + f + 7) * 0.3);
        const into = c === 0 ? edge : body;
        if (f > 0) into.quad(q[0], q[1], q[2], q[3], tone);
        else into.quad(q[3], q[2], q[1], q[0], tone);
      }
    }
  };
  // The tall one leans back; the small one stands across it, so neither is ever a thin line from every side.
  body.move = edge.move = leaning(-0.012, 0.012, 0, 90, 8, 12);
  blade(1, 180);
  body.move = edge.move = leaning(0.062, 0.012, 0.035, 60, 20, -68);
  blade(0.6, 200);
  // Crumbs of the same dark stone hold them up.
  const foot = new Bits('stone');
  [[10, 0.06, 0.04, 0.05], [95, 0.088, 0.05, 0.05], [170, 0.062, 0.055, 0.052], [262, 0.07, 0.045, 0.055]].forEach(([az, out, high, r], s) => {
    const a = (az! * Math.PI) / 180;
    const cuts: Cut[] = [0, 1, 2, 3, 4].map((i): Cut => [az! + i * 72 + chip(i, s + 210) * 18, 12, r! * (0.95 + chip(i, s + 220) * 0.14)]);
    cuts.push([az! + 200, 52, high! * 0.95], [az!, 84, high!], [0, -90, 0.01]);
    foot.stone(cuts, [Math.sin(a) * out!, 0.01, Math.cos(a) * out!], (i, n) => mix(hex('night'), hex('slate'), 0.35 + n.y * 0.4 + chip(i, s + 230) * 0.2));
  });
  return [body, edge, foot];
}

// ---- wood ----
const SIDES = 9;
function wood(): Bits[] {
  const bark = new Bits('wood', [1, 0, 0]);
  const ends = new Bits('plain');
  const [dark, brown] = [mix(hex('walnut'), hex('oak'), 0.45), mix(hex('oak'), hex('tan'), 0.6)];
  const [pale, ring] = [mix(hex('sand'), hex('cream'), 0.45), mix(hex('oak'), hex('sand'), 0.35)];
  const r0 = 0.072;
  const logs: readonly (readonly [number, number, number, number, number])[] = [[0.012, r0, 0.074, 0.168, 0.05], [-0.012, r0, -0.072, 0.158, -0.04], [0, 0.196, 0.004, 0.164, -0.07]];
  logs.forEach(([cx, cy, cz, half, yaw], s) => {
    const at = (x: number, k: number, i: number): P => {
      const a = ((i % SIDES) / SIDES) * Math.PI * 2 + s;
      const r = r0 * k * (1 + chip(i % SIDES, s + 60) * 0.055);
      const z = Math.sin(a) * r;
      return [cx + x * Math.cos(yaw) + z * Math.sin(yaw), cy + Math.cos(a) * r, cz - x * Math.sin(yaw) + z * Math.cos(yaw)];
    };
    for (let i = 0; i < SIDES; i++) {
      const tone = dark.clone().lerp(brown, 0.55 + chip(i, s + 70) * 0.45);
      bark.quad(at(-half, 1, i + 1), at(half, 1, i + 1), at(half, 1, i), at(-half, 1, i), tone);
      for (const e of [-1, 1]) {
        // From the bark inwards: its thick dark rim, the pale wood, one year ring, the pale heart.
        const rows: readonly (readonly [number, number, THREE.Color | null])[] = [[half, 1, null], [half + 0.008, 0.86, dark], [half + 0.008, 0.56, pale], [half + 0.008, 0.38, ring], [half + 0.008, 0, pale]];
        for (let q = 1; q < rows.length; q++) {
          const [a, b] = [rows[q - 1]!, rows[q]!];
          const [p0, p1, p2, p3] = [at(a[0] * e, a[1], i), at(b[0] * e, b[1], i), at(b[0] * e, b[1], i + 1), at(a[0] * e, a[1], i + 1)];
          if (b[1] === 0) ends.tri(e < 0 ? [p0, p1, p3] : [p3, p1, p0], [b[2]!]);
          else if (e < 0) ends.quad(p0, p1, p2, p3, b[2]!);
          else ends.quad(p3, p2, p1, p0, b[2]!);
        }
      }
    }
  });
  // A twig with two leaves, grown out of the top log.
  const leaf = new Bits('plain');
  const [lime, green] = [new THREE.Color(hex('lime')), new THREE.Color(hex('green'))];
  for (const [yaw, long] of [[0.5, 0.1], [2.5, 0.075]] as const) {
    const go = (f: number, side: number, y: number): P => [0.06 + Math.cos(yaw) * f * long - Math.sin(yaw) * side, 0.258 + y, 0.01 + Math.sin(yaw) * f * long + Math.cos(yaw) * side];
    const [foot, l, r, tip, top] = [go(0, 0, 0), go(0.55, 0.03, 0.022), go(0.55, -0.03, 0.022), go(1, 0, 0.012), go(0.5, 0, 0.036)];
    const low = go(0.5, 0, 0.012);
    for (const [a, b] of [[foot, l], [l, tip]] as const) { leaf.tri([a, b, top], [lime]); leaf.tri([b, a, low], [green]); }
    for (const [a, b] of [[tip, r], [r, foot]] as const) { leaf.tri([a, b, top], [green]); leaf.tri([b, a, low], [green]); }
  }
  return [bark, ends, leaf];
}

// ---- cloth ----
function cloth(): Bits[] {
  const out = new Bits('plain');
  const [T, H, D] = [0.05, 0.116, 0.108]; // thick, half as long as a fold, half as deep
  // The length seen from its side: to and fro in three layers, and the loose end hangs over the front fold.
  const path: { x: number; y: number; layer: number }[] = [];
  const bend = (x: number, y: number, r: number, from: number, to: number, n: number, layer: number): void => {
    for (let i = 1; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      path.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, layer: layer + i / n });
    }
  };
  const step = T + 0.007;
  const y0 = T / 2;
  path.push({ x: -H, y: y0, layer: 0 }, { x: H, y: y0, layer: 0 });
  bend(H, y0 + step / 2, step / 2, -Math.PI / 2, Math.PI / 2, 4, 0);
  path.push({ x: 0, y: y0 + step - 0.002, layer: 1 }, { x: -H, y: y0 + step, layer: 1 });
  bend(-H, y0 + step * 1.5, step / 2, -Math.PI / 2, -Math.PI * 1.5, 4, 1);
  path.push({ x: 0, y: y0 + step * 2 + 0.001, layer: 2 }, { x: H - 0.01, y: y0 + step * 2, layer: 2 });
  bend(H - 0.01, y0 + step * 2 - 0.066, 0.066, Math.PI / 2, -0.12, 4, 2);
  path.push({ x: H + 0.06, y: y0 + step * 0.72, layer: 3 });
  const along = path.map((p, i) => {
    const [a, b] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    return { nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l, layer: p.layer };
  });
  const thick = (i: number): number => (i === path.length - 1 ? 0.45 : i > 13 ? 0.7 : 1);
  // Across: a soft edge, the gold hem, the cloth, the hem, the edge.
  const rows = [[-D, 0.72], [-D + 0.014, 1], [-D + 0.03, 1], [-D + 0.048, 1], [D - 0.048, 1], [D - 0.03, 1], [D - 0.014, 1], [D, 0.72]] as const;
  const at = (i: number, r: number, side: number): P => {
    const [z, k] = rows[r]!;
    const t = (T / 2) * k * thick(i) * side;
    return [path[i]!.x + along[i]!.nx * t, path[i]!.y + along[i]!.ny * t, z * (1 + chip(Math.round(path[i]!.layer), 90) * 0.05)];
  };
  const gold = mix(hex('gold'), hex('butter'), 0.35);
  for (let i = 1; i < path.length; i++) {
    const layer = (along[i - 1]!.layer + along[i]!.layer) / 2;
    const tone = layer < 1.5 ? mix(hex('plum'), hex('orchid'), 0.35 + layer * 0.45) : mix(hex('orchid'), hex('rose'), (layer - 1.5) * 0.55);
    const k = (r: number): THREE.Color => (r === 3 || r === 7 - 2 ? gold : tone);
    for (let r = 1; r < rows.length; r++) {
      out.quad(at(i - 1, r - 1, 1), at(i - 1, r, 1), at(i, r, 1), at(i, r - 1, 1), k(r));
      out.quad(at(i - 1, r, -1), at(i - 1, r - 1, -1), at(i, r - 1, -1), at(i, r, -1), k(r));
    }
    const last = rows.length - 1;
    out.quad(at(i - 1, last, -1), at(i, last, -1), at(i, last, 1), at(i - 1, last, 1), tone);
    out.quad(at(i, 0, -1), at(i - 1, 0, -1), at(i - 1, 0, 1), at(i, 0, 1), tone);
  }
  for (const i of [0, path.length - 1]) for (let r = 1; r < rows.length; r++) {
    const q = [at(i, r - 1, -1), at(i, r, -1), at(i, r, 1), at(i, r - 1, 1)] as const;
    const tone = i ? mix(hex('orchid'), hex('rose'), 0.6) : mix(hex('plum'), hex('orchid'), 0.35);
    if (i) out.quad(q[0], q[3], q[2], q[1], tone);
    else out.quad(q[0], q[1], q[2], q[3], tone);
  }
  return [out];
}

// ---- bone ----
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const KNOBS: readonly (readonly [number, number, number, number])[] = [[-0.132, 0.004, 0.036, 0.044], [-0.126, 0, -0.038, 0.04], [0.13, 0, 0.037, 0.041], [0.136, 0.004, -0.034, 0.046]];
/** Distance to the bone: a shaft that is thinner in the middle, run together with two knobs at each end. */
function boneAt(x: number, y: number, z: number): number {
  const along = Math.max(-0.12, Math.min(0.12, x));
  let d = Math.hypot(x - along, y, z) - (0.024 + along * along * 0.55);
  for (const [a, b, c, r] of KNOBS) d = smin(d, Math.hypot(x - a, y - b, z - c) - r, 0.024);
  return d;
}
function bone(royal: boolean): Bits[] {
  const out = new Bits('wax');
  const [pale, base, worn] = royal ? [mix(hex('cream'), hex('white'), 0.5), mix(hex('cream'), hex('butter'), 0.2), new THREE.Color(hex('sand'))] : [mix(hex('cream'), hex('white'), 0.65), mix(hex('cream'), hex('white'), 0.2), new THREE.Color(hex('sand'))];
  const around = 14;
  const TILT = 0.5; // rolled a little, so both knobs of an end show from every side
  const lift = 0.07;
  const BIG = 1.16;
  const place = (x: number, y: number, z: number, up = lift): P => [x * BIG, (y * Math.cos(TILT) + z * Math.sin(TILT)) * BIG + up, (z * Math.cos(TILT) - y * Math.sin(TILT)) * BIG];
  interface V { p: P; n: P; c: THREE.Color }
  /** The skin of the bone on the line from (x, 0, 0) along (dx, ring). */
  const point = (x: number, dx: number, ring: number, i: number): V => {
    const a = (i / around) * Math.PI * 2;
    const d = [dx, Math.sin(a) * ring, Math.cos(a) * ring] as const;
    let [lo, hi] = [0, 0.13];
    for (let k = 0; k < 18; k++) {
      const m = (lo + hi) / 2;
      if (boneAt(x + d[0] * m, d[1] * m, d[2] * m) < 0) lo = m;
      else hi = m;
    }
    const q: P = [x + d[0] * lo, d[1] * lo, d[2] * lo];
    const e = 1e-4;
    const g = new THREE.Vector3(boneAt(q[0] + e, q[1], q[2]) - boneAt(q[0] - e, q[1], q[2]), boneAt(q[0], q[1] + e, q[2]) - boneAt(q[0], q[1] - e, q[2]), boneAt(q[0], q[1], q[2] + e) - boneAt(q[0], q[1], q[2] - e)).normalize();
    // Darker in the dip between the knobs and where the shaft runs into them, pale on the knobs.
    const dip = Math.max(0, 1 - Math.hypot(q[1], q[2]) / 0.045) * Math.max(0, (Math.abs(q[0]) - 0.07) / 0.05);
    const c = base.clone().lerp(pale, Math.max(0, g.y) * 0.8).lerp(worn, Math.min(0.85, dip * 1.1 + Math.max(0, -g.y) * 0.35));
    return { p: place(...q), n: new THREE.Vector3(...place(g.x, g.y, g.z, 0)).normalize().toArray(), c };
  };
  const E = 0.118;
  const turn = [0, 0.3, 0.62, 0.95, 1.25].map((t) => [Math.cos(t), Math.sin(t)] as const);
  const rows: V[][] = [];
  const row = (x: number, dx: number, r: number): void => void rows.push(Array.from({ length: around }, (_, i) => point(x, dx, r, i)));
  for (const [c, s] of turn) row(-E, -c, s);
  for (const x of [-E, -0.085, -0.055, 0, 0.055, 0.085, E]) row(x, 0, 1);
  for (const [c, s] of [...turn].reverse()) row(E, c, s);
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < around; i++) {
    const [a, b, c, d] = [rows[r - 1]![i]!, rows[r]![i]!, rows[r]![(i + 1) % around]!, rows[r - 1]![(i + 1) % around]!];
    // (the first and the last row are one point: half of each pair falls away there)
    for (const [p, q, t] of [...(r > 1 ? [[c, d, a]] : []), ...(r < rows.length - 1 ? [[b, c, a]] : [])] as [V, V, V][]) out.tri([p.p, q.p, t.p], [p.c, q.c, t.c], [p.n, q.n, t.n]);
  }
  if (!royal) return [out];
  // The king's bone wears its two gold bands.
  const gold = new Bits('plain');
  const tone = new THREE.Color(hex('gold'));
  for (const x of [-0.062, 0.062]) {
    const band = [[-0.02, 0.024], [-0.014, 0.042], [0.014, 0.042], [0.02, 0.024]] as const;
    for (let q = 1; q < band.length; q++) for (let i = 0; i < around; i++) {
      const v = (b: readonly [number, number], j: number): P => place(x + b[0], Math.sin((j / around) * Math.PI * 2) * b[1], Math.cos((j / around) * Math.PI * 2) * b[1]);
      gold.quad(v(band[q - 1]!, i), v(band[q]!, i), v(band[q]!, i + 1), v(band[q - 1]!, i + 1), tone);
    }
  }
  return [out, gold];
}

const MAKE: Readonly<Record<string, () => Bits[]>> = { gem: jewel, crystal, crypt_shard: cryptShard, wood, cloth, bone: () => bone(false), royal_bone: () => bone(true) };
export const LOOT_MODEL_IDS: readonly string[] = Object.keys(MAKE);
const made = new Map<string, THREE.BufferGeometry>();

let mat: THREE.Material | null = null;
/** The finish of the furniture plus the small lift every ground drop has (fx/dropShapes.ts cropDropMat): a share of its own colour, so a thing in a
 *  dark corner of the tavern still reads. */
function lootMaterial(): THREE.Material {
  if (mat) return mat;
  mat = cloneFinished(finishMaterialLean());
  mat.name = 'lootLift';
  mat.onBeforeCompile = (sh) => {
    finishHook(sh, undefined, true);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * 0.3;');
  };
  mat.customProgramCacheKey = () => 'lootLift';
  return mat;
}

/** The item's own ground model (shared: never dispose it), or null for an item without one. */
export function lootModel(id: string): THREE.Mesh | null {
  const make = Object.hasOwn(MAKE, id) ? MAKE[id] : undefined;
  if (!make) return null;
  let g = made.get(id);
  if (!g) {
    const parts = make().map((b) => b.part());
    finishParts(parts, { foot: 0, ao: 0, budget: 0, lean: true });
    settleFinish();
    g = mergeGeometries(parts.map((p) => p.geo));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    made.set(id, g);
  }
  return new THREE.Mesh(g, lootMaterial());
}
