// THE HEARTHKEEPER'S MANTLE (level 100, the owner's pick of 27 Dec: sheet Desktop\Bladen\mantel-hemel-1.png): a wide mantle cut from the sky,
// deep blue at the shoulders to bright cyan at the hem in square patches, little square stars, a gold band and edge, a collar and a hem of
// stepped clouds, a slit behind, four small loose clouds and a soft light on the floor.
// Built in code: every cloud is a run of boxes and the cloth one curved sheet whose cells carry the colour. All of it is ONE material kind
// ('sky', rarityFx.ts addSky: sway, drift, twinkle, the shine of the gold), so it costs one draw call, plus the motes and the floor light.
// Spaces: the front of the collar on the chest bone; its back, the cloth and the hem on the cape bone (it lifts while walking), loose clouds on the hips.
import * as THREE from 'three';
import type { BlockyBuilder } from './builder.ts';
import { capeCz } from './garments.ts';
import { emberGeo, floorGlowGeo, STAR_TINT } from './rarityFx.ts';

type V3 = THREE.Vector3;
type Tone = THREE.Color;
const PI = Math.PI;
const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const tone = (c: string): Tone => new THREE.Color(c);

const SKY = ['#1c1fa6', '#1b2cc0', '#1747d8', '#0f68e6', '#0b8bee', '#12adf2', '#22cdf0'].map(tone);
const GOLD = tone('#ffb62e');
const GOLD_LOW = tone('#c97a14');
const CLOUD = tone('#f5fbff');
const CLOUD_LOW = tone('#7fcdf2');

/** Collects triangles with a normal and a colour per corner. */
class Patch {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  /** A triangle, wound so that it faces the way its normals do. */
  tri(p: readonly [V3, V3, V3], n: readonly [V3, V3, V3], c: readonly [Tone, Tone, Tone]): void {
    const face = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0]));
    if (face.lengthSq() < 1e-14) return;
    const out = face.dot(n[0]) + face.dot(n[1]) + face.dot(n[2]) >= 0;
    for (const i of out ? [0, 1, 2] : [0, 2, 1]) {
      this.pos.push(p[i]!.x, p[i]!.y, p[i]!.z);
      this.nor.push(n[i]!.x, n[i]!.y, n[i]!.z);
      this.col.push(c[i]!.r, c[i]!.g, c[i]!.b);
    }
  }
  quad(p: readonly V3[], n: readonly V3[], c: readonly Tone[]): void {
    this.tri([p[0]!, p[1]!, p[2]!], [n[0]!, n[1]!, n[2]!], [c[0]!, c[1]!, c[2]!]);
    this.tri([p[0]!, p[2]!, p[3]!], [n[0]!, n[2]!, n[3]!], [c[0]!, c[2]!, c[3]!]);
  }
  /** One block of a cloud: 12 triangles (8 without its underside and its back, where another one covers them), softened by normals that lean to its corners, pale blue underneath. */
  puff(at: V3, w: number, h: number, d: number, ry: number, hide: '' | 'under' | 'under+back' = ''): void {
    const turn = new THREE.Matrix4().makeRotationY(ry);
    const corner = (x: number, y: number, z: number): V3 => v3((x * w) / 2, (y * h) / 2, (z * d) / 2);
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      if (s < 0 && ((k === 1 && hide !== '') || (k === 2 && hide === 'under+back'))) continue;
      const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => (k === 0 ? v3(s, a, b) : k === 1 ? v3(a, s, b) : v3(a, b, s)));
      const face = v3(k === 0 ? s : 0, k === 1 ? s : 0, k === 2 ? s : 0);
      this.quad(
        q.map((o) => corner(o.x, o.y, o.z).applyMatrix4(turn).add(at)),
        q.map((o) => o.clone().normalize().multiplyScalar(0.55).add(face).normalize().transformDirection(turn)),
        q.map((o) => (o.y > 0 ? CLOUD : CLOUD_LOW)),
      );
    }
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const signPow = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;
/** A number 0..1 that belongs to a cell (no randomness: every mantle is the same). */
const dice = (a: number, b: number): number => {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// ---------- the cloth: k 0 (under the band) .. 1 (hem), u 0 (front edge) .. 1 (the slit behind), sx = the side. Chest space. ----------
const TOP_Y = 0.29;
const HEM_Y = -0.245;
const SLIT = 0.44;
/** How far round from straight ahead the front edge runs: closed at the throat, behind the arms at the hands, forward again at the hem. */
const FRONT: readonly (readonly [number, number])[] = [[0, 0.52], [0.2, 0.8], [0.4, 0.89], [0.62, 0.94], [0.82, 0.86], [1, 0.72]];
function frontAt(k: number): number {
  const i = Math.max(0, FRONT.findIndex(([q]) => q >= k) - 1);
  const [a, b] = [FRONT[i]!, FRONT[i + 1]!];
  const t = Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * t;
}
const slitAt = (k: number): number => (k <= SLIT ? 0 : 0.36 * ((k - SLIT) / (1 - SLIT)) ** 0.85);
function cloth(sx: number, u: number, k: number): V3 {
  const a0 = frontAt(k);
  const th = a0 + (PI - slitAt(k) - a0) * u;
  const fold = 0.024 * k * Math.cos(u * PI * 6);
  const rx = 0.475 + 0.225 * k ** 1.15 + fold;
  const rz = 0.385 + 0.145 * k + fold;
  return v3(sx * signPow(Math.sin(th), 0.8) * rx, TOP_Y + (HEM_Y - TOP_Y) * k + 0.016 * k * Math.sin(u * PI * 6), -0.02 - 0.15 * k + signPow(Math.cos(th), 0.8) * rz);
}
function clothNormal(sx: number, u: number, k: number): V3 {
  const [u0, u1, k0, k1] = [Math.max(0, u - 0.02), Math.min(1, u + 0.02), Math.max(0, k - 0.02), Math.min(1, k + 0.02)];
  const n = cloth(sx, u1, k).sub(cloth(sx, u0, k)).cross(cloth(sx, u, k1).sub(cloth(sx, u, k0))).normalize();
  return n.multiplyScalar(-sx);
}

function drapeGeo(coarse: boolean): THREE.BufferGeometry {
  const P = new Patch();
  const [cols, rows] = [coarse ? 4 : 5, coarse ? 5 : 6];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const uv = ([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const).map(([a, b]) => [a / cols, b / rows] as const);
      const step = dice(i + (sx > 0 ? 20 : 0), j) > 0.5 ? 0.55 : -0.35;
      const c = SKY[Math.max(0, Math.min(SKY.length - 1, Math.round(((j + 0.5) / rows) * SKY.length - 0.5 + step)))]!;
      P.quad(uv.map(([u, k]) => cloth(sx, u, k)), uv.map(([u, k]) => clothNormal(sx, u, k)), [c, c, c, c]);
    }
    // the gold edge: down the front, along the hem, up the slit; [u, k, into the cloth]
    const edge: [number, number, number, number][] = [];
    const n = 5;
    for (let i = 0; i < n; i++) edge.push([0, 0.02 + (0.98 * i) / n, 1, 0]);
    for (let i = 0; i <= cols; i++) edge.push([i / cols, 1, 0, -1]);
    for (let i = 1; i <= 2; i++) edge.push([1, 1 - ((1 - SLIT) * i) / 2, -1, 0]);
    const wide = 0.042;
    const rail = edge.map(([u, k, du, dk]) => {
      const at = cloth(sx, u, k);
      const nor = clothNormal(sx, u, k);
      const inn = cloth(sx, u + du * 0.05, k + dk * 0.05).sub(at).normalize();
      // the corners turn: there the edge looks both ways
      if (k === 1 && (u === 0 || u === 1)) inn.add(cloth(sx, u ? u - 0.05 : 0.05, k).sub(at).normalize()).normalize().multiplyScalar(1.3);
      return { a: at.clone().addScaledVector(inn, -0.012).addScaledVector(nor, 0.02), b: at.clone().addScaledVector(inn, wide).addScaledVector(nor, 0.012), nor, out: inn.clone().negate() };
    });
    for (let i = 0; i + 1 < rail.length; i++) {
      const [p, q] = [rail[i]!, rail[i + 1]!];
      P.quad([p.a, q.a, q.b, p.b], [p.nor.clone().add(p.out).normalize(), q.nor.clone().add(q.out).normalize(), q.nor, p.nor], [GOLD, GOLD, GOLD, GOLD]);
    }
    // the hem of clouds: a run of big blocks, smaller ones stepping up and out of it
    const m = 5;
    for (let i = 0; i < m; i++) {
      const u = 0.03 + (0.94 * i) / (m - 1);
      const at = cloth(sx, u, 1);
      const out = clothNormal(sx, u, 1).setY(0).normalize();
      const ry = Math.atan2(out.x, out.z);
      const big = i > 0 && i % 2 === 0;
      const side = v3(out.z, 0, -out.x);
      P.puff(at.clone().addScaledVector(out, 0.022).setY(at.y - 0.035), i === 0 ? 0.32 : 0.38, big ? 0.125 : 0.1, 0.17, ry, 'under+back');
      if (!coarse) P.puff(at.clone().addScaledVector(out, 0.075).addScaledVector(side, big ? 0.035 : -0.03).setY(at.y - (big ? 0.045 : 0.03)), 0.14, 0.085, 0.13, ry, 'under+back');
      if (!coarse && big) P.puff(at.clone().addScaledVector(out, 0.05).addScaledVector(side, -0.05).setY(at.y + 0.035), 0.095, 0.06, 0.08, ry, 'under+back');
    }
  }
  return P.geo();
}

/** One square star, lying on the cloth. */
function starGeo(sx: number, u: number, k: number, size: number, seed: number): THREE.BufferGeometry {
  const P = new Patch();
  const n = clothNormal(sx, u, k);
  const c = new THREE.Color().setScalar(STAR_TINT + 0.5 * seed);
  const at = cloth(sx, u, k).addScaledVector(n, 0.008);
  const right = v3(0, 1, 0).cross(n).normalize();
  const up = n.clone().cross(right);
  const s = size / 2;
  P.quad(([[-s, -s], [s, -s], [s, s], [-s, s]] as const).map(([x, y]) => at.clone().addScaledVector(right, x).addScaledVector(up, y)), [n, n, n, n], [c, c, c, c]);
  return P.geo();
}
/** [u, k, size]: both sides wear the same stars, a little shifted. */
const STARS: readonly (readonly [number, number, number])[] = [[0.16, 0.2, 0.034], [0.3, 0.13, 0.03], [0.34, 0.33, 0.038], [0.52, 0.22, 0.036], [0.64, 0.38, 0.032], [0.77, 0.18, 0.036], [0.88, 0.32, 0.034], [0.24, 0.46, 0.028]];

/** The half before the shoulders hangs on the chest, the half behind them on the cape bone, so it folds up between a sitter and the chair back. */
function collarGeo(coarse: boolean, rear: boolean): THREE.BufferGeometry {
  const P = new Patch();
  const ringAt = (th: number, rx: number, rz: number, y: number): V3 => v3(signPow(Math.sin(th), 0.85) * rx, y, -0.02 + signPow(Math.cos(th), 0.85) * rz);
  // the gold band, its height stepping every second block
  const G = 0.5;
  const n = 8;
  const at = (i: number): number => G + ((PI * 2 - G * 2) * i) / n;
  for (let i = 0; i < n; i++) {
    if (rear !== ringAt((at(i) + at(i + 1)) / 2, 0.545, 0.43, 0).z < -0.16) continue;
    const dy = Math.floor(i / 2) % 2 ? 0.012 : -0.004;
    const [a, b] = [at(i), at(i + 1)];
    const [lo, hi] = [0.232 + dy, 0.312 + dy];
    const p = (th: number, g: number, y: number): V3 => ringAt(th, 0.56 + g, 0.47 + g, y);
    const nr = (th: number, y: number): V3 => v3(Math.sin(th), y, Math.cos(th)).normalize();
    P.quad([p(a, 0, hi), p(b, 0, hi), p(b, 0, lo), p(a, 0, lo)], [nr(a, 0.5), nr(b, 0.5), nr(b, -0.3), nr(a, -0.3)], [GOLD, GOLD, GOLD_LOW, GOLD_LOW]);
    P.quad([p(a, 0, lo), p(b, 0, lo), p(b, -0.1, lo), p(a, -0.1, lo)], [nr(a, -2), nr(b, -2), nr(b, -2), nr(a, -2)], [GOLD_LOW, GOLD_LOW, GOLD_LOW, GOLD_LOW]);
    if (i === 0 || i === n - 1) {
      const th = i ? b : a;
      const f = v3(0, 0, 1);
      P.quad([p(th, 0, hi), p(th, -0.09, hi), p(th, -0.09, lo), p(th, 0, lo)], [f, f, f, f], [GOLD, GOLD, GOLD_LOW, GOLD_LOW]);
    }
  }
  // the clouds: a full ring on the band, a second one stepping up behind the cheeks to the back of the head
  const m = 9;
  for (let i = 0; i < m; i++) {
    const th = 0.78 + ((PI * 2 - 1.56) * i) / (m - 1);
    if (rear !== ringAt(th, 0.45, 0.345, 0).z < -0.16) continue;
    const back = (1 - Math.cos(th)) / 2;
    const big = i % 2 === 0;
    P.puff(ringAt(th, 0.465, 0.395, 0.362 + 0.03 * back + (big ? 0.008 : -0.006)), (big ? 0.25 : 0.21) * 1.22, big ? 0.13 : 0.11, 0.2, th, 'under+back');
    if (back > 0.18) P.puff(ringAt(th, 0.47, 0.43, 0.376 + 0.09 * back + (big ? 0.012 : -0.01)), (big ? 0.19 : 0.23) * 1.22, 0.12, 0.13, th, 'under+back');
    if (!coarse && back > 0.6) P.puff(ringAt(th, 0.46, 0.41, 0.45 + 0.075 * back), big ? 0.15 : 0.11, 0.07, 0.09, th, 'under+back');
  }
  return P.geo();
}

/** A small loose cloud: a bar, a step on it and one beside it. */
function looseGeo(coarse: boolean, x: number, y: number, z: number, s: number): THREE.BufferGeometry {
  const P = new Patch();
  const d = Math.sign(x);
  P.puff(v3(x, y, z), 0.2 * s, 0.07 * s, 0.11 * s, 0, 'under');
  P.puff(v3(x - d * 0.015 * s, y + 0.045 * s, z), 0.105 * s, 0.075 * s, 0.09 * s, 0, 'under');
  if (!coarse) P.puff(v3(x + d * 0.03 * s, y - 0.035 * s, z + 0.01), 0.11 * s, 0.05 * s, 0.09 * s, 0, 'under');
  return P.geo();
}

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};

export function cloudMantle(f: BlockyBuilder): void {
  const coarse = f.lean < 0.6;
  const o = { kind: 'sky' } as const;
  // chest space -> the cape bone's own
  const [y, z] = [-(f.P.torsoH - 0.03), capeCz(f)];
  f.add('cape', once(`drape${coarse}`, () => drapeGeo(coarse)), 'white', 0, y, z, o);
  for (const sx of [-1, 1]) STARS.slice(0, coarse ? 4 : 6).forEach(([u, k, size], i) => f.add('cape', once(`star${sx}:${i}`, () => starGeo(sx, u + (sx > 0 ? 0.03 : 0), k + (sx > 0 ? 0.02 : 0), size, (i * 0.37 + (sx > 0 ? 0.19 : 0)) % 1)), 'white', 0, y, z, o));
  f.add('chest', once(`collar${coarse}`, () => collarGeo(coarse, false)), 'white', 0, 0, 0, o);
  f.add('cape', once(`rear${coarse}`, () => collarGeo(coarse, true)), 'white', 0, y, z, o);
  for (const [i, [x, h, s]] of ([[-0.76, 1.12, 1.1], [0.78, 1.05, 1.1], [-0.86, 0.72, 1], [0.88, 0.66, 0.9]] as const).entries()) f.add('hips', once(`loose${coarse}${i}`, () => looseGeo(coarse, x, h, i < 2 ? -0.1 : -0.62, s)), 'white', 0, -f.P.hipY, 0, o);
  for (const [i, [x, h, q]] of ([[-0.5, 0.2, 0.2], [0.48, 0.34, -0.3], [-0.36, 0.3, -0.5], [0.58, 0.12, 0.05], [0.1, 0.25, -0.62]] as const).entries()) f.add('chest', emberGeo(0.02, (i * 0.19 + 0.06) % 1), i % 2 ? 'white' : 'cyan', x, h - f.P.hipY, q, { kind: 'ember' });
  f.add('root', once('floor', () => floorGlowGeo(1.05, '#4fdcff', 8)), 'white', 0, 0.03, -0.06, { kind: 'ember' });
}

/** A soft cone along a path that bends over sideways (the crown of the Hearthkeeper's hat): sections [x, y, half width, half depth], square to
 *  the path, 10 corners each. */
export function bentCone(path: readonly (readonly [number, number, number, number])[]): THREE.BufferGeometry {
  return once(`cone${path.join(';')}`, () => {
    const P = new Patch();
    const N = 10;
    const at = (i: number, j: number): V3 => {
      const [x, y, rx, rz] = path[Math.max(0, Math.min(path.length - 1, j))]!;
      const [p, q] = [path[Math.max(0, j - 1)]!, path[Math.min(path.length - 1, j + 1)]!];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [tx, ty] = j === 0 ? [0, 1] : [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      const a = (i / N) * PI * 2;
      // a rounded square low down, where it meets the brim's shell; round toward the tip
      const e = 0.62 + 0.38 * Math.min(1, j / 4);
      const s = signPow(Math.cos(a), e) * rx;
      return v3(x + ty * s, y - tx * s, signPow(Math.sin(a), e) * rz);
    };
    const nor = (i: number, j: number): V3 => {
      const [x, y] = path[j]!;
      const along = at(i, Math.min(path.length - 1, j + 1)).sub(at(i, Math.max(0, j - 1)));
      const n = at(i + 1, j).sub(at(i - 1, j)).cross(along).normalize();
      return n.dot(at(i, j).sub(v3(x, y, 0))) < 0 ? n.negate() : n;
    };
    const shade = (j: number): Tone => new THREE.Color().setScalar(j === 0 ? 0.86 : j > path.length - 3 ? 0.9 : 1);
    for (let i = 0; i < N; i++) for (let j = 0; j + 1 < path.length; j++) P.quad([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [nor(i, j), nor(i + 1, j), nor(i + 1, j + 1), nor(i, j + 1)], [shade(j), shade(j), shade(j + 1), shade(j + 1)]);
    return P.geo();
  });
}
