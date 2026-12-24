// BAKED AND FRIED FOOD (24 Dec, after the food sheet bladen/stijl-anker-icoon.png): a slice of bread, a coarse crust, the sugar loaf's swirl, a loaf
// with deep cuts and resting dough. One skin per thing whose faces pick a tone (carryKit.ts painted): dark crust, pale crumb, one accent.
import * as THREE from 'three';
import { painted, put, solid, type C, type Face } from './carryKit.ts';

type P = THREE.Object3D;
type V3 = readonly [number, number, number];
export const TONE = {
  crust: solid('#9c5526', 0.85), crustLit: solid('#c47a38', 0.85), crumb: solid('#f3dfb2', 0.85), swirl: solid('#7a3d1c', 0.85),
  sugar: solid('#ffffff', 0.6), mustard: solid('#eeb518', 0.45), dough: solid('#efdcb4', 0.85), doughShade: solid('#c9a873', 0.85), flour: solid('#fbf8f0', 0.85), wood: solid('#8f6846', 0.85), woodDark: solid('#5e4230', 0.85),
} as const;
/** The same "chance" every time: 0..1. */
const rnd = (n: number): number => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

/** Skins rows of points, each row running from the front (+z) over the top (or right round when `closed`), rows along +x. */
function rows(p: P, pts: readonly (readonly V3[])[], tone: (row: number, k: number, half: number) => C, o: { closed?: boolean; flat?: boolean } = {}): THREE.Group {
  const n = pts[0]!.length;
  const faces: Face[] = [];
  for (let r = 0; r + 1 < pts.length; r++) for (let k = 0; k < (o.closed ? n : n - 1); k++) {
    const [a, b, c, d] = [r * n + k, (r + 1) * n + k, (r + 1) * n + ((k + 1) % n), r * n + ((k + 1) % n)];
    faces.push({ c: tone(r, k, 0), i: [a, b, c] }, { c: tone(r, k, 1), i: [a, c, d] });
  }
  return painted(p, pts.flat(2), faces, true, o.flat);
}

const CRUMB_PX = 48;
/** How much crust one tile of crumbs covers (a crumb is about 0.012 wide). */
const CRUMB_TILE = 0.19;
/** A fine even crumb: small lumps in one colour, each with a lit corner and a shaded foot. Whole pixels, tiles both ways. */
function crumbs(base: string, lit: string, shade: string): THREE.Material {
  const n = CRUMB_PX;
  const [b, l, d] = [base, lit, shade].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) as [number[], number[], number[]];
  const data = new Uint8Array(n * n * 4);
  const dot = (x: number, y: number, c: number[]): void => data.set([...c, 255], (((y + n) % n) * n + ((x + n) % n)) * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dot(x, y, b);
  for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) {
    const seed = y * 7 + x * 3;
    const [cx, cy] = [x + (y % 8 ? 2 : 0) + Math.floor(rnd(seed) * 4), y + Math.floor(rnd(seed + 1.3) * 4)];
    dot(cx, cy, l);
    if (rnd(seed + 2) > 0.45) dot(cx + 1, cy, l);
    dot(cx + 1, cy - 2, d);
    if (rnd(seed + 5) > 0.35) dot(cx + 2, cy - 1, d);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
}
export const CRUMB = { fried: crumbs('#c8762c', '#e29c4a', '#a95c20'), raw: crumbs('#e0bd84', '#f3dcab', '#c49c62') } as const;

/** A kroket along x, its middle at 0: a fat roll in a coat of fine crumbs, its outline a little uneven. */
export function kroketRoll(g: P, len: number, r: number, coat: THREE.Material, seed = 1, sides = 10): THREE.Mesh {
  const at: readonly (readonly [number, number])[] = [[-0.5, 0], [-0.475, 0.6], [-0.4, 0.92], [-0.24, 1], [-0.08, 1.01], [0.08, 1], [0.24, 1.01], [0.4, 0.92], [0.475, 0.6], [0.5, 0]];
  const cols = sides + 1; // the last column lies on the first: the crumbs run on there
  const round = Math.max(1, Math.round((Math.PI * 2 * r) / CRUMB_TILE));
  const [pos, uv, idx]: [number[], number[], number[]] = [[], [], []];
  let along = seed * 0.07; // measured over the skin, so the crumbs keep their size on the round ends
  at.forEach(([x, s], i) => {
    if (i) along += Math.hypot((x - at[i - 1]![0]) * len, (s - at[i - 1]![1]) * r);
    for (let k = 0; k < cols; k++) {
      const a = (k / sides) * Math.PI * 2;
      const rr = r * s * (0.975 + 0.05 * rnd(seed * 31 + i * 17 + (k % sides)));
      pos.push(x * len, rr * Math.sin(a), rr * Math.cos(a));
      uv.push(along / CRUMB_TILE, (k / sides) * round);
      if (i && k < sides) {
        const [q, w] = [(i - 1) * cols + k, i * cols + k];
        if (i + 1 < at.length) idx.push(q, w, w + 1);
        if (i > 1) idx.push(q, i + 1 < at.length ? w + 1 : w, q + 1); // the two ends are points
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const nor = geo.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let i = 0; i < at.length; i++) {
    const [p, q] = [i * cols, i * cols + sides];
    v.set(nor.getX(p) + nor.getX(q), nor.getY(p) + nor.getY(q), nor.getZ(p) + nor.getZ(q)).normalize();
    for (const c of [p, q]) nor.setXYZ(c, v.x, v.y, v.z);
  }
  return put(g, geo, coat, 0, 0, 0, true);
}

/** The outline of a loaf cut through, lying down: its bottom to +z, its round top to -z. */
function loafOutline(w: number, h: number, n: number): (readonly [number, number])[] {
  const e = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.55;
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const back = Math.cos(a) < 0.3 ? 1.05 : 0.95; // the top bulges over the tin's edge
    return [(w / 2) * e(Math.sin(a)) * back, Math.min((h / 2) * e(Math.cos(a)), h * 0.43)] as const;
  });
}
/** Bread cut across, lying flat from y = 0 up: crust all round, pale crumb on top. `foot` = how it starts below (a loaf's round far end). `swirl` = the
 * sugar spiral in the crumb. */
export function cutBread(p: P, w: number, h: number, thick: number, o: { n?: number; foot?: readonly (readonly [number, number])[]; swirl?: boolean } = {}): THREE.Group {
  const n = o.n ?? 14;
  const line = loafOutline(w, h, n);
  const steps: readonly (readonly [number, number, C])[] = [...(o.foot ?? [[0, 0.97]]).map(([y, s], i) => [y, s, i ? TONE.crustLit : TONE.crust] as const), [thick, 1, TONE.crust], [thick, 0.87, TONE.crustLit]];
  const pos: number[] = steps.flatMap(([y, s]) => line.flatMap(([x, z]) => [x * s, y, z * s]));
  const faces: Face[] = [];
  for (let r = 0; r + 1 < steps.length; r++) for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [r * n + k, r * n + ((k + 1) % n), (r + 1) * n + ((k + 1) % n), (r + 1) * n + k];
    faces.push({ c: r + 2 === steps.length ? TONE.crustLit : r && k % 5 === 2 ? TONE.crustLit : TONE.crust, i: [a, b, c, a, c, d] });
  }
  const top = (steps.length - 1) * n;
  for (let k = 1; k + 1 < n; k++) faces.push({ c: TONE.crumb, i: [top, top + k, top + k + 1] });
  if (o.foot) for (let k = 1; k + 1 < n; k++) faces.push({ c: TONE.crust, i: [0, k + 1, k] });
  if (o.swirl) {
    const [seg, turns] = [19, 1.8];
    const base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const a = t * turns * Math.PI * 2;
      const half = 0.11 * (i === 0 || i === seg ? 0.4 : 1);
      for (const s of [-1, 1]) {
        const r = 0.1 + 0.62 * t + s * half;
        pos.push((w / 2) * r * Math.sin(a), thick + 0.004, (h / 2) * r * Math.cos(a) * 0.95);
      }
      if (i) { const q = base + i * 2; faces.push({ c: TONE.swirl, i: [q - 2, q - 1, q + 1, q - 2, q + 1, q] }); }
    }
  }
  return painted(p, pos, faces, true, true);
}

/** A long loaf along x from y = 0: three deep slanting cuts, pale inside, with dark lips. */
export function cutLoaf(p: P, len: number, w: number, h: number): THREE.Group {
  const st: [x: number, fat: number, deep: number, kind: 'crust' | 'in' | 'lip'][] = [[-0.5, 0, 0, 'crust'], [-0.475, 0.5, 0, 'crust'], [-0.41, 0.8, 0, 'crust']];
  for (const x of [-0.26, 0, 0.26]) {
    const fat = 1 - Math.abs(x) * 0.3;
    st.push([x - 0.07, fat, -0.035, 'lip'], [x - 0.05, fat, 0.09, 'in'], [x + 0.05, fat, 0.09, 'lip'], [x + 0.07, fat, -0.035, 'crust']);
  }
  st.push([0.41, 0.8, 0, 'crust'], [0.475, 0.5, 0, 'crust'], [0.5, 0, 0, 'crust']);
  const k = 9;
  const pts = st.map(([x, fat, deep]) => Array.from({ length: k + 1 }, (_, i): V3 => {
    const a = (i / k) * Math.PI;
    const up = Math.sin(a);
    const s = 1 - (up > 0.6 ? deep : up > 0.3 ? deep * 0.4 : 0);
    const z = (w / 2) * fat * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8;
    return [x * len + (Math.abs(x) < 0.4 ? z * 0.3 : 0), h * (fat ? 0.35 + 0.65 * fat : 0.2) * up ** 0.75 * s, z];
  }));
  return rows(p, pts, (r, i) => {
    const top = i > 1 && i < k - 2;
    const kind = st[r]![3];
    return top && kind === 'in' ? TONE.crumb : top && kind === 'lip' ? TONE.crust : TONE.crustLit;
  }, { flat: true });
}

/** Resting dough from y = 0: a sagged heap 0.3 wide and 0.55 of that high, its back half folded over the front (the dark line), two finger dents. */
export function doughHeap(p: P): THREE.Group {
  const line: readonly (readonly [z: number, y: number])[] = [[0.142, 0], [0.152, 0.028], [0.14, 0.066], [0.112, 0.09], [0.08, 0.103], [0.048, 0.106], [0.018, 0.09], [0.034, 0.12], [0.012, 0.152], [-0.045, 0.165], [-0.105, 0.14], [-0.146, 0.078], [-0.142, 0]];
  const [crease, dentAt] = [6, 4];
  const at = [[-1, 0], [-0.95, 0.42], [-0.76, 0.76], [-0.45, 0.94], [-0.15, 1], [-0.03, 1], [0.09, 1], [0.24, 1], [0.36, 0.98], [0.48, 0.94], [0.78, 0.76], [0.95, 0.42], [1, 0]] as const;
  const dents = new Set([5, 8]);
  const pts = at.map(([x, s], r) => line.map(([z, y], k): V3 => [x * 0.152, y * s ** 0.55 - (k === dentAt && dents.has(r) ? 0.024 : 0), z * s + 0.05 * x * x * (k > 2 && k < 9 ? s : 0)]));
  // a corner is dark when it touches the bottom of a dent
  const inDent = (r: number, k: number): boolean => k === dentAt && dents.has(r);
  return rows(p, pts, (r, k, half) => {
    if (k === crease) return TONE.doughShade;
    const corners = half ? [[r, k], [r + 1, k + 1], [r, k + 1]] : [[r, k], [r + 1, k], [r + 1, k + 1]];
    return corners.some(([a, b]) => inDent(a!, b!)) ? TONE.doughShade : TONE.dough;
  });
}
