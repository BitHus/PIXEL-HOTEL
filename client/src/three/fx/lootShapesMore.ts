// MORE LOOT SHAPES (2 Jan 2027): the things that still fell as a pebble, a plain ore rock or a plain gem: the crypt drops, the mine finds, the
// forage of the woods and shore, dye pots and the carnival and midwinter tickets. Each after its bag picture. Same rules as fx/lootShapes.ts.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import type { Cut } from '../mobs/facets.ts';
import { chip } from '../mobs/miteStone.ts';
import type { FinishMat } from '../models/finish.ts';
import { Bits, mix, type P } from './lootBits.ts';

type Name = Parameters<typeof hex>[0];
export const col = (n: Name): THREE.Color => new THREE.Color(hex(n));
type Tone = THREE.Color | ((k: number, i: number) => THREE.Color);
const pick = (t: Tone, k: number, i: number): THREE.Color => (typeof t === 'function' ? t(k, i) : t);
/** A lean by `deg` about the x (pitch) and z (roll) axes, then moved to (x, y, z). */
export const tip = (x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((pitch * Math.PI) / 180, (yaw * Math.PI) / 180, (roll * Math.PI) / 180, 'YXZ')), new THREE.Vector3(1, 1, 1));

/** A round triangle; a corner whose round normal strays from the face (a sharp edge) takes the face's own, so edges stay crisp. */
function soft(b: Bits, p: readonly [P, P, P], c: THREE.Color, n: readonly [P, P, P]): void {
  const [a, u, v] = p.map((x) => new THREE.Vector3(...x)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const face = u.sub(a).cross(v.sub(a));
  if (face.lengthSq() < 1e-14) return;
  face.normalize();
  b.tri(p, [c], n.map((k) => (face.x * k[0] + face.y * k[1] + face.z * k[2] < 0.6 ? (face.toArray() as P) : k)));
}
/** Turned on a wheel: [radius, height] from the bottom up; round, with an optional wobble. */
export function turn(b: Bits, prof: readonly (readonly [number, number])[], tone: Tone, at: P = [0, 0, 0], sides = 12, wobble = 0): void {
  const nor2 = prof.map((_, k): [number, number] => {
    const [a, c] = [prof[Math.max(0, k - 1)]!, prof[Math.min(prof.length - 1, k + 1)]!];
    const [dr, dy] = [c[0] - a[0], c[1] - a[1]];
    const l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  const v = (k: number, i: number): { p: P; n: P } => {
    const a = ((i % sides) / sides) * Math.PI * 2;
    const r = prof[k]![0] * (1 + chip(i % sides, k + 11) * wobble);
    const [nr, ny] = nor2[k]!;
    return { p: [at[0] + Math.sin(a) * r, at[1] + prof[k]![1], at[2] + Math.cos(a) * r], n: [Math.sin(a) * nr, ny, Math.cos(a) * nr] };
  };
  for (let k = 1; k < prof.length; k++) for (let i = 0; i < sides; i++) {
    const [p, q, r, s] = [v(k - 1, i), v(k - 1, i + 1), v(k, i + 1), v(k, i)];
    const c = pick(tone, k, i);
    if (prof[k - 1]![0] > 0) soft(b, [p.p, q.p, r.p], c, [p.n, q.n, r.n]);
    if (prof[k]![0] > 0) soft(b, [p.p, r.p, s.p], c, [p.n, r.n, s.n]);
  }
}
/** A round ball, squashed by `sy`. */
export function ball(b: Bits, at: P, r: number, tone: Tone, sy = 1, sides = 10): void {
  turn(b, (r < 0.04 ? [-90, -45, 0, 45, 90] : [-90, -60, -30, 0, 30, 60, 90]).map((d): [number, number] => [Math.abs(d) === 90 ? 0 : Math.cos((d * Math.PI) / 180) * r, Math.sin((d * Math.PI) / 180) * r * sy]), tone, at, sides);
}
/** A round rod along the points, with its own thickness at each; closed at both ends. */
export function tube(b: Bits, pts: readonly P[], radius: number | readonly number[], tone: Tone, sides = 6): void {
  const at = pts.map((p) => new THREE.Vector3(...p));
  const r = pts.map((_, k) => (typeof radius === 'number' ? radius : radius[k]!));
  let side = new THREE.Vector3(0.31, 0.2, 0.93);
  const rings = at.map((c, k) => {
    const t = at[Math.min(at.length - 1, k + 1)]!.clone().sub(at[Math.max(0, k - 1)]!).normalize();
    const u = side.clone().addScaledVector(t, -side.dot(t)).normalize();
    side = u;
    const w = t.clone().cross(u);
    return Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      return { p: c.clone().addScaledVector(n, r[k]!).toArray() as P, n: n.toArray() as P };
    });
  });
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < sides; i++) {
    const [p, q, s, t] = [rings[k - 1]![i]!, rings[k - 1]![(i + 1) % sides]!, rings[k]![(i + 1) % sides]!, rings[k]![i]!];
    const c = pick(tone, k, i);
    soft(b, [p.p, q.p, s.p], c, [p.n, q.n, s.n]);
    soft(b, [p.p, s.p, t.p], c, [p.n, s.n, t.n]);
  }
  for (const [k, end] of [[0, -1], [rings.length - 1, 1]] as const) {
    if (r[k]! < 0.002) continue;
    const n = at[k]!.clone().sub(at[k - end]!).normalize().toArray() as P;
    for (let i = 0; i < sides; i++) {
      const [p, q] = [rings[k]![i]!.p, rings[k]![(i + 1) % sides]!.p];
      b.tri(end > 0 ? [pts[k]!, p, q] : [pts[k]!, q, p], [pick(tone, k, i)], [n, n, n]);
    }
  }
}
/** A flat piece with an outline in (x, z), `thick` high from y; flat faces. */
export function plate(b: Bits, outline: readonly (readonly [number, number])[], y: number, thick: number, top: THREE.Color, side: THREE.Color = top): void {
  let o = outline.map(([x, z]) => new THREE.Vector2(x, z));
  if (THREE.ShapeUtils.area(o) > 0) o = o.reverse();
  const up = (p: THREE.Vector2): P => [p.x, y + thick, p.y];
  const down = (p: THREE.Vector2): P => [p.x, y, p.y];
  for (const f of THREE.ShapeUtils.triangulateShape(o, [])) {
    let [a, c, d] = f.map((i) => o[i]!) as [THREE.Vector2, THREE.Vector2, THREE.Vector2];
    if ((c.y - a.y) * (d.x - a.x) - (c.x - a.x) * (d.y - a.y) < 0) [c, d] = [d, c];
    b.tri([up(a), up(c), up(d)], [top]);
    b.tri([down(a), down(d), down(c)], [top]);
  }
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length]!;
    b.quad(down(p), down(q), up(q), up(p), side);
  });
}
export const circle = (r: number, n: number, x = 0, z = 0, rz = r): [number, number][] => Array.from({ length: n }, (_, i): [number, number] => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * rz]);
/** A lump cut by a few planes all round. */
export function lump(b: Bits, at: P, r: number, seed: number, dark: THREE.Color, light: THREE.Color, high = 1): void {
  const cuts: Cut[] = [0, 1, 2, 3, 4].map((i): Cut => [i * 72 + chip(i, seed) * 20 + seed * 37, 6 + chip(i, seed + 1) * 16, r * (0.96 + chip(i, seed + 2) * 0.16)]);
  cuts.push([seed * 50, 55, r * high], [seed * 50 + 140, 50, r * high * 1.05], [seed * 50 + 250, 62, r * high * 0.95], [0, -90, r * 0.75], [seed * 20, -40, r], [seed * 20 + 180, -40, r]);
  b.stone(cuts, at, (i, n) => dark.clone().lerp(light, Math.min(1, Math.max(0, 0.35 + n.y * 0.55 - n.x * 0.2 + chip(i, seed + 3) * 0.4))));
}
const bits = (mat: FinishMat): Bits => new Bits(mat);

// ---- slimes ----
function slimeGel(): Bits[] {
  const out = bits('gem');
  const [dark, mid, pale] = [mix(hex('green'), hex('forest'), 0.4), col('green'), col('lime')];
  turn(out, [[0, 0], [0.145, 0], [0.168, 0.028], [0.15, 0.075], [0.1, 0.105], [0.102, 0.14], [0.078, 0.18], [0.035, 0.215], [0.018, 0.255], [0, 0.275]], (k) => (k < 3 ? dark : k < 6 ? mid : pale), [0, 0, 0], 14, 0.05);
  const eye = bits('plain');
  for (const x of [-0.045, 0.045]) { ball(eye, [x, 0.12, 0.103], 0.022, col('white'), 1.2, 8); ball(eye, [x, 0.118, 0.123], 0.01, col('outline'), 1.2, 6); }
  ball(out, [0.165, 0.035, 0.06], 0.038, mid, 0.9);
  ball(out, [-0.13, 0.026, -0.12], 0.03, mid, 0.85);
  return [out, eye];
}
function stickyCore(): Bits[] {
  const skin = bits('gem');
  const core = bits('gem');
  const [dark, mid] = [mix(hex('forest'), hex('green'), 0.55), mix(hex('green'), hex('lime'), 0.35)];
  turn(skin, [[0, 0], [0.15, 0.004], [0.12, 0.03], [0.07, 0.05]], dark, [0, 0, 0], 12, 0.14);
  ball(skin, [0, 0.165, 0], 0.132, (k) => (k < 3 ? dark : mid), 1, 14);
  // The yellow core swells out of it on three sides.
  for (const [x, y, z, r] of [[0.035, 0.14, 0.105, 0.06], [-0.1, 0.22, -0.055, 0.048], [0.115, 0.23, -0.04, 0.036]] as const) ball(core, [x, y, z], r, (k) => (k < 3 ? col('gold') : col('butter')));
  for (const a of [0.4, 2.3, 4.4]) tube(skin, [[Math.sin(a) * 0.09, 0.11, Math.cos(a) * 0.09], [Math.sin(a) * 0.135, 0.055, Math.cos(a) * 0.135], [Math.sin(a) * 0.15, 0.02, Math.cos(a) * 0.15]], [0.03, 0.016, 0.028], mid);
  return [skin, core];
}
function royalJelly(): Bits[] {
  const jelly = bits('gem');
  const [amber, gold, butter] = [col('orange'), col('gold'), col('butter')];
  turn(jelly, [[0, 0], [0.11, 0], [0.128, 0.025], [0.118, 0.1], [0.122, 0.18], [0.112, 0.195], [0, 0.198]], (k, i) => (k < 3 ? amber : i % 4 === 0 ? butter : gold), [0, 0, 0], 16);
  const rim = bits('plain');
  turn(rim, [[0.11, 0.182], [0.142, 0.19], [0.142, 0.212], [0.112, 0.22], [0, 0.222]], butter, [0, 0, 0], 16);
  turn(jelly, [[0.1, 0.22], [0.09, 0.246], [0.05, 0.262], [0, 0.266]], amber, [0, 0, 0], 12, 0.06);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const [x, z] = s ? [Math.sin(a) * 0.065, Math.cos(a) * 0.065] : [0, 0];
    turn(rim, [[0.022, 0.245], [0.012, 0.29], [0, s ? 0.325 : 0.355]], gold, [x, 0, z], 6);
  }
  return [jelly, rim];
}
function slimeCrown(): Bits[] {
  const out = bits('gem');
  const [green, lime] = [col('green'), col('lime')];
  turn(out, [[0.08, 0], [0.138, 0], [0.15, 0.02], [0.128, 0.05], [0.142, 0.115], [0.11, 0.115], [0.095, 0.045], [0.08, 0]], (k) => (k < 3 ? green : k < 5 ? mix(hex('green'), hex('lime'), 0.6) : mix(hex('forest'), hex('green'), 0.6)), [0, 0, 0], 15);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const at = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r];
    tube(out, [at(0.126, 0.095), at(0.134, 0.17), at(0.148, s ? 0.215 : 0.255)], [0.036, 0.02, 0.006], mix(hex('green'), hex('lime'), 0.55));
    ball(out, at(0.15, s ? 0.228 : 0.27), 0.022, lime, 1, 8);
  }
  const jewel = bits('gem');
  for (const a of [0, Math.PI]) ball(jewel, [Math.sin(a) * 0.14, 0.066, Math.cos(a) * 0.14], 0.03, col('gold'), 1, 8);
  return [out, jewel];
}

// ---- wings ----
function batWing(): Bits[] {
  const skin = bits('plain');
  const rib = bits('wax');
  // It lies as it fell, raised at the back so its shape reads from above.
  skin.move = rib.move = tip(0, 0.05, 0, 9);
  const [red, dark, pink] = [col('red'), col('crimson'), col('rose')];
  const root: [number, number] = [-0.17, -0.09];
  const ends: readonly [number, number][] = [[0.185, -0.105], [0.165, 0.04], [0.085, 0.125], [-0.03, 0.145], [-0.13, 0.095]];
  ends.forEach((e, i) => {
    if (!i) return;
    const a = ends[i - 1]!;
    const dip: [number, number] = [((a[0] + e[0]) / 2) * 0.72 + root[0] * 0.28, ((a[1] + e[1]) / 2) * 0.72 + root[1] * 0.28];
    plate(skin, [root, a, dip, e], -0.006 + (i % 2) * 0.001, 0.012, i % 2 ? red : mix(hex('red'), hex('crimson'), 0.55), dark);
  });
  for (const e of ends) tube(rib, [[root[0], 0.008, root[1]], [(root[0] + e[0]) / 2, 0.019, (root[1] + e[1]) / 2], [e[0], 0.006, e[1]]], [0.017, 0.011, 0.004], pink, 5);
  ball(rib, [root[0], 0.012, root[1]], 0.026, pink);
  tube(rib, [[root[0], 0.01, root[1]], [root[0] - 0.005, 0.05, root[1] - 0.03], [root[0] + 0.035, 0.05, root[1] - 0.05]], [0.013, 0.009, 0.002], col('cream'), 5);
  return [skin, rib];
}
function moonMembrane(): Bits[] {
  const skin = bits('gem');
  const moon = bits('gem');
  const rib = bits('plain');
  skin.move = moon.move = rib.move = tip(0, 0.05, 0, 10);
  plate(skin, [[-0.16, -0.13], [-0.06, -0.115], [0.05, -0.14], [0.155, -0.12], [0.135, -0.02], [0.17, 0.12], [0.07, 0.105], [-0.01, 0.14], [-0.08, 0.11], [-0.165, 0.125], [-0.14, 0.01]], -0.008, 0.014, col('silver'), col('steel'));
  for (const [x, z, x2, z2] of [[-0.15, 0.11, -0.075, -0.11], [0.15, 0.105, 0.085, -0.115]] as const) tube(rib, [[x, 0.01, z], [x2, 0.01, z2]], 0.009, col('white'), 5);
  // The sickle moon on it.
  const arc = (r: number, x: number, from: number, to: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * r, Math.sin(a) * r];
  });
  plate(moon, [...arc(0.075, 0, 0.9, Math.PI * 2 - 0.9, 12), ...arc(0.059, 0.031, Math.PI * 2 - 1.5, 1.5, 9)], 0.006, 0.012, col('orchid'), col('plum'));
  return [skin, moon, rib];
}

// ---- crypt odds ----
function echoFang(): Bits[] {
  const tooth = bits('wax');
  const band = bits('gem');
  const pts: P[] = [[-0.13, 0.065, -0.02], [-0.085, 0.085, 0], [-0.02, 0.105, 0.012], [0.05, 0.105, 0.012], [0.115, 0.08, 0], [0.165, 0.035, -0.02], [0.19, 0.006, -0.035]];
  const pale = mix(hex('cream'), hex('white'), 0.35);
  tube(tooth, pts, [0.06, 0.064, 0.054, 0.042, 0.029, 0.015, 0.001], (k, i) => (i < 2 ? pale : k < 2 ? col('sand') : col('cream')), 10);
  tube(band, [[-0.092, 0.083, -0.002], [-0.055, 0.095, 0.006]], 0.072, col('sky'), 10);
  for (const y of [0.028, -0.028]) tube(band, [[-0.075, 0.09 + y, 0.06], [-0.11, 0.07 + y, 0.115], [-0.145, 0.025 + y * 0.6, 0.13]], [0.012, 0.01, 0.006], col('cyan'), 5);
  return [tooth, band];
}
function boneDust(): Bits[] {
  const heap = bits('stone');
  const bone = bits('wax');
  const [shade, base, lit] = [col('sand'), mix(hex('sand'), hex('cream'), 0.65), mix(hex('cream'), hex('white'), 0.35)];
  turn(heap, [[0, 0], [0.175, 0], [0.15, 0.028], [0.1, 0.072], [0.052, 0.13], [0, 0.165]], (k, i) => (k < 2 ? shade : chip(i, k) > 0 ? lit : base), [0, 0, 0], 14, 0.16);
  const stick = (a: P, b: P): void => {
    tube(bone, [a, b], 0.019, lit, 7);
    for (const e of [a, b]) for (const z of [-0.017, 0.017]) ball(bone, [e[0] + z * 0.4, e[1], e[2] + z], 0.022, lit, 1, 7);
  };
  stick([-0.02, 0.115, 0.04], [0.075, 0.2, 0.0]);
  stick([-0.16, 0.025, 0.09], [-0.065, 0.06, 0.12]);
  for (const [x, z] of [[0.16, 0.09], [0.12, -0.14], [-0.15, -0.09]] as const) lump(heap, [x, 0.012, z], 0.022, 3, shade, lit);
  return [heap, bone];
}
function rustyBuckle(): Bits[] {
  const iron = bits('iron');
  const strap = bits('plain');
  iron.move = strap.move = tip(0, 0.06, 0, 10, -8);
  const [rust, hot] = [col('rust'), col('orange')];
  const W = 0.105;
  const D = 0.12;
  for (const [a, b] of [[[-0.03, -D], [W + 0.03, -D]], [[W + 0.03, -D], [W + 0.03, D]], [[W + 0.03, D], [-0.03, D]], [[-0.03, D], [-0.03, -D]]] as const) {
    tube(iron, [[a[0], 0, a[1]], [b[0], 0, b[1]]], 0.027, (_, i) => (i % 3 ? rust : hot), 6);
    ball(iron, [a[0], 0, a[1]], 0.031, rust, 1, 8);
  }
  tube(iron, [[-0.03, 0.015, 0], [0.07, 0.035, 0], [0.17, 0.022, 0]], [0.019, 0.017, 0.008], hot);
  plate(strap, [[-0.17, -0.06], [-0.03, -0.06], [-0.03, 0.06], [-0.17, 0.06], [-0.145, 0]], -0.015, 0.024, col('clay'), col('walnut'));
  return [iron, strap];
}
/** A closed ring of round wire in the x / y plane. */
export function hoop(b: Bits, r: number, thick: number, tone: Tone, at: P = [0, 0, 0], flat = false): void {
  const pts = Array.from({ length: 21 }, (_, i): P => {
    const a = (i / 20) * Math.PI * 2;
    return flat ? [at[0] + Math.sin(a) * r, at[1], at[2] + Math.cos(a) * r] : [at[0] + Math.sin(a) * r, at[1] + Math.cos(a) * r, at[2]];
  });
  tube(b, pts, thick, tone, 7);
}
function graveRing(): Bits[] {
  const band = bits('iron');
  const stone = bits('gem');
  band.move = stone.move = tip(0, 0.132, 0, -22);
  hoop(band, 0.098, 0.033, (_, i) => (i % 3 ? col('silver') : col('steel')));
  turn(band, [[0.02, 0.112], [0.056, 0.14], [0.05, 0.155]], col('steel'), [0, 0, 0], 8);
  ball(stone, [0, 0.185, 0], 0.056, (k) => (k < 4 ? col('green') : col('lime')), 0.95, 8);
  const moss = bits('stone');
  lump(moss, [0.07, 0.015, -0.01], 0.04, 7, col('dusk'), col('steel'));
  lump(moss, [-0.05, 0.015, 0.02], 0.045, 8, col('dusk'), col('steel'));
  return [band, stone, moss];
}
function ancientSkull(): Bits[] {
  const bone = bits('wax');
  const dark = bits('plain');
  const [pale, base] = [mix(hex('cream'), hex('white'), 0.25), col('sand')];
  const moss = bits('stone');
  bone.move = dark.move = moss.move = tip(0, 0, 0, 0, 42);
  turn(bone, [[0, 0.07], [0.09, 0.085], [0.128, 0.125], [0.135, 0.18], [0.115, 0.238], [0.07, 0.275], [0, 0.29]], (k) => (k < 2 ? base : k < 4 ? col('cream') : pale), [0, 0, -0.012], 16);
  turn(bone, [[0, 0], [0.058, 0.002], [0.078, 0.04], [0.088, 0.105], [0, 0.11]], (k) => (k < 3 ? base : col('cream')), [0, 0, 0.04], 10);
  for (const x of [-0.052, 0.052]) ball(dark, [x, 0.143, 0.092], 0.04, col('outline'), 1.05, 10);
  ball(dark, [0, 0.096, 0.125], 0.017, col('walnut'), 1.2, 6);
  for (const x of [-0.036, -0.012, 0.012, 0.036]) tube(bone, [[x, 0.052, 0.113], [x, 0.018, 0.105]], 0.01, pale, 5);
  ball(moss, [0.05, 0.265, 0.01], 0.048, col('green'), 0.5, 8);
  ball(moss, [0.095, 0.235, 0.035], 0.028, col('forest'), 0.6, 7);
  return [bone, dark, moss];
}
function chestHinge(): Bits[] {
  const iron = bits('iron');
  const nail = bits('brass');
  iron.move = nail.move = tip(0, 0.05, 0, 14, 28);
  const [steel, light] = [col('steel'), col('silver')];
  plate(iron, [[-0.18, -0.045], [-0.02, -0.075], [-0.02, 0.075], [-0.18, 0.045], [-0.15, 0]], -0.014, 0.028, mix(hex('steel'), hex('silver'), 0.4), col('slate'));
  plate(iron, [[0.02, -0.075], [0.12, -0.075], [0.19, -0.115], [0.175, 0], [0.19, 0.115], [0.12, 0.075], [0.02, 0.075]], -0.014, 0.028, steel, col('slate'));
  for (const [a, b] of [[-0.085, -0.032], [-0.028, 0.028], [0.032, 0.085]] as const) tube(iron, [[0, 0.01, a], [0, 0.01, b]], 0.03, light, 10);
  for (const [x, z] of [[-0.12, 0], [-0.062, 0.034], [0.075, -0.035], [0.135, 0.045]] as const) ball(nail, [x, 0.014, z], 0.018, col('clay'), 0.7, 7);
  return [iron, nail];
}
function mimicTongue(): Bits[] {
  const out = bits('wax');
  const [red, dark, pink] = [col('red'), col('crimson'), col('rose')];
  const pts: P[] = [[-0.15, 0.022, -0.13], [-0.1, 0.06, -0.115], [-0.045, 0.085, -0.05], [-0.02, 0.06, 0.035], [0.035, 0.038, 0.08], [0.11, 0.04, 0.075], [0.155, 0.065, 0.035], [0.16, 0.1, 0.005]];
  tube(out, pts, [0.022, 0.04, 0.052, 0.055, 0.05, 0.043, 0.032, 0.012], (k, i) => (i === 2 || i === 3 ? pink : i > 6 ? dark : red), 10);
  ball(out, [-0.15, 0.03, -0.13], 0.032, dark, 0.8);
  tube(out, pts.slice(1, 7).map(([x, y, z], k): P => [x, y + [0.037, 0.049, 0.052, 0.047, 0.041, 0.03][k]!, z]), [0.004, 0.009, 0.01, 0.01, 0.008, 0.003], dark, 5);
  return [out];
}

// ---- mine finds ----
function coal(): Bits[] {
  const out = bits('gem');
  const [black, blue] = [col('outline'), mix(hex('dusk'), hex('slate'), 0.6)];
  lump(out, [-0.075, 0.065, 0.035], 0.09, 11, black, blue);
  lump(out, [0.085, 0.06, 0.025], 0.082, 12, black, blue);
  lump(out, [0.005, 0.085, -0.075], 0.09, 13, black, blue);
  lump(out, [0.01, 0.175, 0.0], 0.076, 14, black, mix(hex('slate'), hex('steel'), 0.35));
  return [out];
}
function goldNugget(): Bits[] {
  const out = bits('gem');
  const [deep, hot] = [mix(hex('orange'), hex('gold'), 0.35), col('butter')];
  lump(out, [0, 0.095, 0], 0.11, 21, deep, hot, 1.15);
  lump(out, [-0.11, 0.055, 0.035], 0.07, 22, deep, hot);
  lump(out, [0.1, 0.05, 0.05], 0.062, 23, deep, hot);
  lump(out, [0.06, 0.15, -0.055], 0.058, 24, col('gold'), col('butter'));
  lump(out, [0.04, 0.03, -0.12], 0.04, 25, deep, hot);
  return [out];
}
function diamond(): Bits[] {
  const out = bits('gem');
  const R = 0.15;
  const cuts: Cut[] = [[0, 90, 0.062]];
  for (let i = 0; i < 8; i++) cuts.push([i * 45, 42, R * 0.755], [i * 45, -46, R * 0.69]);
  const [white, ice, blue] = [col('white'), mix(hex('cyan'), hex('white'), 0.55), mix(hex('cyan'), hex('silver'), 0.35)];
  // Resting on one of its lower faces, the table towards you.
  out.move = tip(0, 0.109, -0.01, 40);
  out.stone(cuts, [0, 0, 0], (i, n) => (i === 0 ? white : i % 4 === 1 || i % 4 === 2 ? (n.y > 0 ? ice : blue) : i % 2 ? white : col('silver')));
  out.move = null;
  for (const [x, z, s] of [[0.14, 0.09, 31], [-0.15, 0.06, 32]] as const) lump(out, [x, 0.022, z], 0.028, s, blue, white);
  return [out];
}
function amber(): Bits[] {
  const out = bits('gem');
  const bug = bits('plain');
  ball(out, [0, 0.095, 0], 0.165, (k, i) => (k > 4 ? col('gold') : k > 2 ? col('orange') : i % 2 ? col('orange') : col('rust')), 0.58, 14);
  const dark = col('outline');
  // The little beetle caught inside it, showing through the top.
  const top = (x: number, z: number): P => [x, 0.097 + 0.096 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.027)), z];
  for (const [x, z, r] of [[-0.028, 0.012, 0.03], [0.012, -0.004, 0.026], [0.046, -0.018, 0.017]] as const) ball(bug, top(x, z), r, dark, 0.35, 8);
  for (const [x, z] of [[-0.04, 0.012], [-0.01, 0], [0.018, -0.01]] as const) for (const s of [-1, 1]) tube(bug, [top(x, z), top(x + 0.008 + s * 0.018, z + s * 0.058)], 0.006, dark, 4);
  return [out, bug];
}
function resin(): Bits[] {
  const out = bits('gem');
  turn(out, [[0, 0], [0.16, 0], [0.15, 0.028], [0.085, 0.045], [0, 0.05]], mix(hex('orange'), hex('rust'), 0.6), [0, 0, 0], 14, 0.16);
  turn(out, [[0, 0.03], [0.08, 0.04], [0.112, 0.085], [0.1, 0.14], [0.06, 0.19], [0.025, 0.235], [0, 0.28]], (k, i) => (k < 3 ? col('orange') : i % 5 === 1 ? col('butter') : col('gold')), [0, 0, 0], 14);
  ball(out, [0.14, 0.03, 0.08], 0.035, col('orange'), 0.8);
  return [out];
}
function goldenAcorn(): Bits[] {
  const nut = bits('gem');
  const cap = bits('wood');
  nut.move = cap.move = tip(0, 0.022, 0, 0, 0, 14);
  turn(nut, [[0, 0], [0.028, 0.006], [0.085, 0.04], [0.112, 0.1], [0.11, 0.165], [0, 0.168]], (k, i) => (i % 5 === 0 ? col('butter') : k < 3 ? col('orange') : col('gold')), [0, 0, 0], 16);
  turn(cap, [[0.1, 0.15], [0.138, 0.158], [0.13, 0.205], [0.09, 0.245], [0.035, 0.262], [0, 0.264]], (k, i) => mix(hex('walnut'), hex('clay'), ((k + i) % 2) * 0.35 + 0.35), [0, 0, 0], 16);
  tube(cap, [[0, 0.255, 0], [0.012, 0.3, 0], [0.042, 0.32, 0]], [0.018, 0.014, 0.011], col('walnut'));
  return [nut, cap];
}
function caveSalt(): Bits[] {
  const out = bits('gem');
  const cube = (x: number, y: number, z: number, r: number, yaw: number, pitch: number): void => {
    out.move = tip(x, y, z, pitch, yaw, pitch * 0.6);
    out.stone([[0, 0, r], [90, 0, r], [180, 0, r], [270, 0, r], [0, 90, r], [0, -90, r], [45, 45, r * 1.45], [225, 45, r * 1.45]], [0, 0, 0], (_, n) => (n.y > 0.5 ? col('white') : n.x < -0.3 || n.z > 0.5 ? col('silver') : col('steel')));
  };
  cube(-0.075, 0.062, 0.02, 0.062, 20, 5);
  cube(0.075, 0.058, 0.04, 0.056, -30, -6);
  cube(0.02, 0.07, -0.08, 0.066, 45, 4);
  cube(-0.005, 0.168, -0.005, 0.054, 10, 20);
  cube(0.15, 0.028, -0.05, 0.028, 15, 0);
  return [out];
}
function nightPearl(): Bits[] {
  const pearl = bits('gem');
  const ring = bits('gem');
  ball(pearl, [0, 0.165, 0], 0.098, (k, i) => (k > 4 ? (i % 6 === 0 ? col('cyan') : col('sky')) : k > 2 ? col('navy') : col('night')), 1, 16);
  turn(ring, [[0, 0], [0.105, 0], [0.085, 0.03], [0.045, 0.045], [0.06, 0.075], [0, 0.08]], (k) => (k < 3 ? col('slate') : col('silver')), [0, 0, 0], 12);
  ring.move = tip(0, 0.165, 0, 16, 0, -12);
  hoop(ring, 0.15, 0.015, col('silver'), [0, 0, 0], true);
  ring.move = null;
  for (const [x, y, z] of [[-0.14, 0.26, 0.02], [0.13, 0.28, -0.05], [0.05, 0.31, 0.06]] as const) for (const b of [ring]) turn(b, [[0, -0.02], [0.012, 0], [0, 0.02]], col('cyan'), [x, y, z], 4);
  return [pearl, ring];
}

// ---- forage ----
/** A leaf from `a` to `b`, `w` wide, a little thick, its middle raised. */
function leaf(b: Bits, a: P, c: P, w: number, top: THREE.Color, under: THREE.Color): void {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...c)];
  const side = q.clone().sub(p).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(w);
  const mid = p.clone().lerp(q, 0.45);
  const l = mid.clone().add(side).toArray() as P;
  const r = mid.clone().sub(side).toArray() as P;
  const up = mid.clone().setY(mid.y + w * 0.45).toArray() as P;
  const low = mid.clone().setY(mid.y - w * 0.15).toArray() as P;
  for (const [x, y] of [[a, l], [l, c]] as const) { b.tri([x, y, up], [top]); b.tri([y, x, low], [under]); }
  for (const [x, y] of [[c, r], [r, a]] as const) { b.tri([x, y, up], [under.clone().lerp(top, 0.6)]); b.tri([y, x, low], [under]); }
}
function hopCone(): Bits[] {
  const out = bits('plain');
  const cone = (x: number, y: number, z: number, s: number): void => {
    // Rows of round scales, each over the one under it.
    ([[0.03, 4, 0.2], [0.062, 6, 0.168], [0.075, 7, 0.125], [0.066, 7, 0.082], [0.045, 5, 0.042]] as const).forEach(([r, n, h], row) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + row * 0.45;
        turn(out, [[0, -0.036 * s], [0.035 * s, -0.002 * s], [0, 0.036 * s]], (k) => (k < 2 ? col('green') : col('lime')), [x + Math.sin(a) * r * s, y + h * s, z + Math.cos(a) * r * s], 5);
      }
    });
    turn(out, [[0, 0.002], [0.045 * s, 0.075 * s], [0.052 * s, 0.14 * s], [0, 0.22 * s]], col('forest'), [x, y, z], 8);
  };
  cone(-0.05, 0.005, 0.015, 1.15);
  cone(0.095, 0.0, -0.035, 0.82);
  tube(out, [[-0.05, 0.25, 0.015], [0.01, 0.29, -0.01], [0.09, 0.18, -0.035]], 0.01, col('forest'), 5);
  leaf(out, [0.01, 0.285, -0.01], [-0.15, 0.3, -0.07], 0.062, col('green'), col('forest'));
  return [out];
}
function riverMint(): Bits[] {
  const out = bits('plain');
  const [lime, green, forest] = [col('lime'), col('green'), col('forest')];
  tube(out, [[0, 0, 0], [0.008, 0.11, 0], [-0.006, 0.23, 0.004]], [0.014, 0.011, 0.007], forest, 5);
  ([[0.018, 0.4, 0.185, 0.062], [0.018, 3.5, 0.17, 0.058], [0.09, 1.9, 0.14, 0.052], [0.09, 5.0, 0.14, 0.052], [0.165, 0.3, 0.1, 0.04], [0.165, 3.4, 0.1, 0.04]] as const).forEach(([y, a, l, w], i) => {
    leaf(out, [0, y, 0], [Math.sin(a) * l, y + 0.055, Math.cos(a) * l], w, i % 2 ? lime : mix(hex('lime'), hex('green'), 0.45), green);
  });
  for (const [y, r] of [[0.235, 0.028], [0.268, 0.022], [0.296, 0.015]] as const) ball(out, [-0.006, y, 0.004], r, y > 0.25 ? col('rose') : col('orchid'), 1, 7);
  return [out];
}
function pineBough(): Bits[] {
  const wood = bits('wood');
  const needle = bits('plain');
  const berry = bits('gem');
  const spine: P[] = [[-0.18, 0.03, 0.07], [-0.06, 0.07, 0.015], [0.07, 0.085, -0.025], [0.185, 0.07, -0.08]];
  tube(wood, spine, [0.019, 0.015, 0.011, 0.005], col('walnut'), 5);
  const along = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(...p)));
  for (let i = 0; i < 11; i++) {
    const p = along.getPoint(0.08 + i * 0.088);
    const t = along.getTangent(0.08 + i * 0.088);
    const across = new THREE.Vector3(-t.z, 0, t.x).normalize();
    const long = 0.105 - i * 0.004;
    for (const s of [-1, 1]) {
      const end = p.clone().addScaledVector(across, s * long).addScaledVector(t, 0.052).setY(p.y - 0.035 + ((i + s) % 3) * 0.012);
      leaf(needle, p.toArray() as P, end.toArray() as P, 0.018, i % 2 ? col('green') : mix(hex('green'), hex('forest'), 0.5), col('pine'));
    }
    leaf(needle, p.toArray() as P, p.clone().addScaledVector(t, 0.05).setY(p.y + 0.06).toArray() as P, 0.016, col('forest'), col('pine'));
  }
  for (const [x, y, z] of [[-0.075, 0.108, 0.04], [-0.035, 0.112, 0.01], [-0.06, 0.135, 0.01]] as const) ball(berry, [x, y, z], 0.027, col('red'), 1, 8);
  return [wood, needle, berry];
}
function seaKelp(): Bits[] {
  const frond = bits('wax');
  const rock = bits('stone');
  lump(rock, [0, 0.028, 0], 0.075, 41, col('steel'), col('silver'), 0.7);
  const [green, forest] = [col('green'), col('forest')];
  ([[0.4, 0.33, 0], [2.5, 0.25, 1], [4.4, 0.28, 2], [5.6, 0.17, 3]] as const).forEach(([a, high, s]) => {
    const pts = [0, 1, 2, 3, 4, 5].map((i): P => {
      const out = 0.02 + i * 0.022 + Math.sin(i * 2.1 + s) * 0.022;
      return [Math.sin(a) * out, 0.045 + (high - 0.06) * (i / 5), Math.cos(a) * out + Math.cos(i * 2.1 + s) * 0.018];
    });
    tube(frond, pts, [0.016, 0.027, 0.018, 0.029, 0.018, 0.004], s % 2 ? forest : green, 6);
    ball(frond, pts[2 + (s % 2)]!, 0.032, col('orange'), 1, 8);
  });
  return [frond, rock];
}
function wildHoney(): Bits[] {
  const comb = bits('gem');
  const wax = bits('wax');
  const twig = bits('wood');
  comb.move = wax.move = twig.move = tip(0, 0.07, 0, 20);
  const hexa = (x: number, z: number, r: number): [number, number][] => circle(r, 6, x, z);
  const cells: readonly (readonly [number, number])[] = [[0, 0], [0.093, 0], [-0.093, 0], [0.047, 0.081], [-0.047, 0.081], [0.047, -0.081], [-0.047, -0.081]];
  cells.forEach(([x, z], i) => {
    plate(wax, hexa(x, z, 0.056), -0.032, 0.064, col('gold'), col('orange'));
    for (const y of [0.031, -0.039]) plate(comb, hexa(x, z, 0.035), y, 0.008, i % 3 ? col('butter') : col('orange'), col('clay'));
  });
  tube(twig, [[-0.18, 0.058, -0.075], [0, 0.062, -0.085], [0.17, 0.056, -0.07]], 0.022, col('walnut'), 6);
  leaf(twig, [0.08, 0.075, -0.08], [0.17, 0.11, -0.13], 0.032, col('green'), col('forest'));
  wax.move = comb.move = null;
  ball(comb, [0.02, 0.014, 0.14], 0.07, col('orange'), 0.2, 10);
  tube(comb, [[0.03, 0.07, 0.085], [0.028, 0.045, 0.115], [0.024, 0.016, 0.13]], [0.022, 0.014, 0.022], col('orange'), 6);
  return [comb, wax, twig];
}

// ---- dyes, tickets ----
function dye(name: Name, light: Name): Bits[] {
  const pot = bits('stone');
  const paint = bits('gem');
  turn(pot, [[0, 0], [0.09, 0], [0.13, 0.05], [0.132, 0.11], [0.095, 0.165], [0.112, 0.195], [0.085, 0.2], [0.075, 0.17]], (k) => (k > 5 ? col('sand') : k < 3 ? col('walnut') : col('clay')), [0, 0, 0], 14);
  turn(paint, [[0.1, 0.17], [0.088, 0.212], [0.045, 0.235], [0, 0.24]], col(name), [0, 0, 0], 14, 0.05);
  // It runs over the front.
  tube(paint, [[0.03, 0.202, 0.095], [0.045, 0.165, 0.118], [0.048, 0.1, 0.136]], [0.024, 0.015, 0.022], col(name));
  ball(paint, [0.16, 0.012, 0.09], 0.045, col(name), 0.28);
  ball(paint, [-0.02, 0.244, 0.015], 0.018, col(light), 0.6, 7);
  return [pot, paint];
}
function ticket(edge: Name, face: Name, mark: Name): Bits[] {
  const card = bits('plain');
  card.move = tip(0, 0.04, 0, 10, -10);
  const [W, D, n] = [0.175, 0.105, 0.032];
  const notched: [number, number][] = [[-W, -D], [W, -D], [W, -n], [W - n, 0], [W, n], [W, D], [-W, D], [-W, n], [-W + n, 0], [-W, -n]];
  plate(card, notched, -0.012, 0.022, col(edge));
  plate(card, [[-0.118, -0.068], [0.118, -0.068], [0.118, 0.068], [-0.118, 0.068]], 0.004, 0.012, col(face), col(mark));
  for (let i = 0; i < 5; i++) plate(card, circle(0.01, 6, 0.08, -0.044 + i * 0.022), 0.01, 0.01, col(mark));
  plate(card, circle(0.03, 10, -0.03, 0), 0.01, 0.01, col(mark));
  return [card];
}
function token(): Bits[] {
  const coin = bits('brass');
  coin.move = tip(0, 0.05, 0, 14);
  plate(coin, circle(0.15, 20), -0.022, 0.044, col('gold'), col('clay'));
  plate(coin, circle(0.11, 18), 0.018, 0.01, col('orange'), col('butter'));
  plate(coin, circle(0.055, 14), 0.024, 0.01, col('red'), col('crimson'));
  return [coin];
}

const DYES: readonly (readonly [string, Name, Name])[] = [
  ['red', 'red', 'rose'], ['orange', 'orange', 'gold'], ['yellow', 'butter', 'white'], ['green', 'green', 'lime'], ['blue', 'sky', 'cyan'], ['purple', 'orchid', 'rose'], ['white', 'white', 'white'], ['black', 'night', 'slate'],
];
export const MORE_LOOT: Readonly<Record<string, () => Bits[]>> = {
  slime_gel: slimeGel, sticky_core: stickyCore, royal_jelly: royalJelly, slime_crown: slimeCrown, bat_wing: batWing, moon_membrane: moonMembrane, echo_fang: echoFang,
  night_pearl: nightPearl, bone_dust: boneDust, rusty_buckle: rustyBuckle, grave_ring: graveRing, ancient_skull: ancientSkull, chest_hinge: chestHinge, mimic_tongue: mimicTongue,
  coal, gold_nugget: goldNugget, diamond, amber, resin, golden_acorn: goldenAcorn, cave_salt: caveSalt,
  hop_cone: hopCone, river_mint: riverMint, pine_bough: pineBough, sea_kelp: seaKelp, wild_honey: wildHoney,
  ...Object.fromEntries(DYES.map(([id, a, b]) => [`${id}_dye`, () => dye(a, b)])),
  carnival_ticket: () => ticket('orange', 'butter', 'red'), midwinter_ticket: () => ticket('crimson', 'cream', 'gold'), carnival_token: token,
};
