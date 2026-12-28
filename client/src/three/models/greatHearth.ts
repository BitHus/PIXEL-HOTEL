// THE GREAT HEARTH (27 Dec, sheet grotehaard): the gift of level 75, three cells wide (2.3 dolls) and two dolls high. Grey rounded stones in pale mortar,
// a wide arch of dressed blocks over a real hollow, a wood nook beside it, an oak mantel in black iron, and a hood that narrows to an iron collar.
// Built in code, not in Blender: every stone is a bent patch on its wall (Craft.stoneOn), so the whole piece joins the one batch of the tavern
// furniture (one draw call, nothing to download). Its depth is one cell (the sheet draws 1.3), so it stands against a wall like the other fires.
import * as THREE from 'three';
import { bx, fire, glow, type Build } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { clip, type P2 } from './hearthCraft.ts';

type V3 = readonly [number, number, number];
const GREYS: readonly Tone[] = ['ashlarDark', 'ashlar', 'stone', 'ashlar', 'ashlarDark', 'stone', 'ashlar', 'ashlarDark'];
const grey = (n: number): Tone => GREYS[((n % GREYS.length) + GREYS.length) % GREYS.length]!;

/** A fat pillow with a wide joint. */
const SOFT = { proud: 0.056, gap: 0.012, inset: 0.066, sink: 0.018 } as const;

const BACK = -0.44;
const FRONT = 0.2;
/** Where the courses of the body and of the hood lie. */
const ROWS = [0, 0.26, 0.55, 0.87, 1.18, 1.5] as const;
const HOOD = [1.73, 1.97, 2.2, 2.43] as const;
const MOUTH = { r: 0.66, spring: 0.62, deep: 0.5 } as const;
const NOOK = { x: -1.1, r: 0.13, y: 0.55, spring: 0.81, deep: 0.3 } as const;

const lerp = (line: readonly P2[], y: number): number => {
  const i = Math.max(1, line.findIndex((p) => p[0] >= y - 1e-9));
  const [a, b] = [line[i - 1]!, line[i]!];
  return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
};
/** Half the width and the front at a height: the body leans in a little; the hood swells first and then draws in. */
const BODY_W: readonly P2[] = [[0, 1.415], [1.5, 1.4]];
const HOOD_W: readonly P2[] = [[1.73, 1.33], [1.97, 1.17], [2.2, 0.88], [2.43, 0.68]];
const HOOD_F: readonly P2[] = [[1.73, 0.09], [1.97, 0.06], [2.2, 0], [2.43, -0.05]];

/** Rounds alternate corners on the body and every free corner on the hood (worn, never a tile), but never one that lies on the corner of the building. */
function worn(poly: readonly P2[], t: number, seed: number | null, keep: (p: P2) => boolean): P2[] {
  return poly.flatMap((p, i): P2[] => {
    if (keep(p) || (seed !== null && (i + seed) % 2)) return [p];
    const [a, b] = [poly[(i + poly.length - 1) % poly.length]!, poly[(i + 1) % poly.length]!];
    const [la, lb] = [Math.hypot(a[0] - p[0], a[1] - p[1]), Math.hypot(b[0] - p[0], b[1] - p[1])];
    const [ka, kb] = [Math.min(t / la, 0.3), Math.min(t / lb, 0.3)];
    return [[p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], [p[0] + (b[0] - p[0]) * kb, p[1] + (b[1] - p[1]) * kb]];
  });
}

/** One course on the front, the back and both sides; the corner stones run round the corner. Cuts: shares of the width, 0 to 1. */
function course(c: Craft, k: number, y0: number, y1: number, half: (y: number) => number, front: (y: number) => number, cuts: { front?: readonly number[]; back: readonly number[]; side: readonly number[] }, trim: (poly: P2[]) => P2[] = (p) => p): void {
  const cell = (lo: (y: number) => number, hi: (y: number) => number, a: number, b: number): P2[] => {
    const x = (y: number, s: number): number => lo(y) + (hi(y) - lo(y)) * s;
    return [[x(y0, a), y0], [x(y0, b), y0], [x(y1, b), y1], [x(y1, a), y1]];
  };
  const onEnd = (e: (y: number) => number) => (p: P2): boolean => Math.abs(p[0] - e(p[1])) < 1e-4;
  for (const [list, face, seed] of [
    [cuts.front ?? [], (a: number, y: number, h: number): V3 => [a, y, front(y) + h], 0],
    [cuts.back, (a: number, y: number, h: number): V3 => [-a, y, BACK - h], 3],
  ] as const) for (let i = 0; i + 1 < list.length; i++) {
    const [l, r] = [onEnd((y) => -half(y)), onEnd(half)];
    const whole = cell((y) => -half(y), half, list[i]!, list[i + 1]!);
    const poly = seed ? whole : trim(whole);
    if (poly.length < 3) continue;
    c.stoneOn(face, seed ? poly : worn(poly, 0.095, k >= 6 ? null : i + k, (p) => l(p) || r(p)), grey(k * 3 + i + seed), { ...SOFT, rim: (p, q) => ((l(p) && l(q)) || (r(p) && r(q)) ? 'corner' : 'joint') });
  }
  for (const s of [-1, 1]) for (let i = 0; i + 1 < cuts.side.length; i++) {
    const [l, r] = [onEnd(() => BACK), onEnd(front)];
    c.stoneOn((a, y, h) => [s * (half(y) + h), y, a], cell(() => BACK, front, cuts.side[i]!, cuts.side[i + 1]!), grey(k * 3 + i * 2 + (s > 0 ? 4 : 1)), { ...SOFT, rim: (p, q) => ((l(p) && l(q)) || (cuts.front && r(p) && r(q)) ? 'meet' : 'joint') });
  }
}

/** A ring of `n` dressed wedges round (x, y), from r0 to r1, on the wall at z. */
function wedges(c: Craft, x: number, y: number, z: number, r0: number, r1: number, n: number, proud: number, tones: readonly Tone[]): void {
  const at = (r: number, a: number): P2 => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
    c.stoneOn((u, v, h) => [u, v, z + h], [at(r0, a), at(r1, a), at(r1, b), at(r0, b)], tones[i % tones.length]!, { proud, gap: 0.008, inset: 0.026 });
  }
}

function greatHearth(g: THREE.Group): void {
  const c = new Craft();
  const { r, spring, deep } = MOUTH;
  const W = 1.4;
  const top = 1.5;
  const ledge = ROWS[1];
  const mid = FRONT - deep / 2;

  // The mortar body round two real hollows: the fire's and the wood nook's.
  c.board(W * 2, top, FRONT - deep - BACK, 'mortar', 0, 0, (FRONT - deep + BACK) / 2, { edge: 0, open: ['-y', '+y'] });
  c.board(W - r, top, deep, 'mortar', (W + r) / 2, 0, mid, { edge: 0, open: ['-x', '-y', '+y', '-z'] });
  const [n0, n1] = [NOOK.x - NOOK.r, NOOK.x + NOOK.r];
  c.board(n0 + W, top, deep, 'mortar', (n0 - W) / 2, 0, mid, { edge: 0, open: ['-y', '+y', '-z'] });
  c.board(-r - n1, top, deep, 'mortar', (n1 - r) / 2, 0, mid, { edge: 0, open: ['+x', '-y', '+y', '-z'] });
  c.board(NOOK.r * 2, NOOK.y, deep, 'mortar', NOOK.x, 0, mid, { edge: 0, open: ['-x', '+x', '-y', '-z'] });
  c.arch(NOOK.r, NOOK.r, NOOK.deep, 'mortar', NOOK.x, NOOK.spring, FRONT, 5, [NOOK.r, top - NOOK.spring]);
  c.board(NOOK.r * 2, NOOK.spring + NOOK.r - NOOK.y, 0.01, 'soot', NOOK.x, NOOK.y, FRONT - NOOK.deep, { edge: 0, trim: true, open: ['-x', '+x', '-y', '+y', '-z'] });
  c.arch(r, r, deep, 'mortar', 0, spring, FRONT, 8, [r, top - spring]);
  c.arch(r - 0.01, r - 0.01, deep, 'soot', 0, spring, FRONT - 0.03, 8);
  for (const s of [-1, 1]) c.board(0.012, spring - ledge, deep - 0.03, 'soot', s * (r - 0.006), ledge, mid - 0.015, { edge: 0, trim: true, open: ['-y', '+y', '-z', s < 0 ? '-x' : '+x'] });
  c.board(r * 2, spring + r - ledge, 0.012, 'soot', 0, ledge, FRONT - deep + 0.006, { edge: 0, trim: true, open: ['-x', '+x', '-y', '+y', '-z'] });
  c.board(r * 2, 0.02, deep, 'ironDark', 0, ledge - 0.012, mid, { edge: 0, trim: true, open: ['-x', '+x', '-y', '-z'] });

  // The stones. On the front no stone comes inside the big arch or the ring of the nook.
  const away = (poly: P2[], x: number, y: number, rr: number): P2[] => {
    if (poly.length < 3) return poly;
    const [mx, my] = [0, 1].map((a) => poly.reduce((s, p) => s + p[a]!, 0) / poly.length) as [number, number];
    const [dx, dy] = [mx - x, Math.max(0, my - y)];
    const l = Math.hypot(dx, dy);
    if (l < rr * 0.8) return [];
    const all = clip(poly, dx / l, dy / l, rr + (dx * x + dy * y) / l);
    // A side too short to round off goes.
    const cut = all.filter((p, i) => { const q = all[(i + 1) % all.length]!; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.08 || Math.abs(p[0]) > 1.38; });
    const span = (a: 0 | 1): number => Math.max(...cut.map((p) => p[a])) - Math.min(...cut.map((p) => p[a]));
    return cut.length > 2 && Math.min(span(0), span(1)) > 0.075 ? cut : [];
  };
  const clear = (poly: P2[]): P2[] => away(away(poly, 0, spring, r + 0.2), NOOK.x, NOOK.spring, NOOK.r + 0.075);
  const x = (v: number): number => (v / 1.41 + 1) / 2;
  const FRONTS: readonly (readonly number[] | undefined)[] = [undefined, [0, x(-1.16), x(-0.87), x(0.87), 1], [0, x(-1.2), x(-0.6), x(0.6), 1], [0, x(-1.2), x(-0.5), x(0.5), 1], [0, x(-1.0), x(-0.5), x(0), x(0.55), x(1.0), 1]];
  for (let k = 0; k < 5; k++) course(c, k, ROWS[k]!, ROWS[k + 1]!, (y) => lerp(BODY_W, y), () => FRONT, {
    ...(FRONTS[k] ? { front: FRONTS[k] } : {}),
    back: [[0, 0.36, 0.66, 1], [0, 0.24, 0.6, 1], [0, 0.4, 0.7, 1], [0, 0.28, 0.62, 1], [0, 0.38, 0.72, 1]][k]!,
    side: k % 2 ? [0, 0.52, 1] : [0, 1],
  }, k ? clear : undefined);
  wedges(c, 0, spring, FRONT, r - 0.012, r + 0.2, 9, 0.075, ['ashlarPale', 'stonePale']);
  for (const s of [-1, 1]) for (const [y0, y1, t] of [[ledge, 0.44, 'ashlar'], [0.44, spring, 'ashlarPale']] as const) {
    const [a, b] = s < 0 ? [-r - 0.2, 0.012 - r] : [r - 0.012, r + 0.2];
    c.stoneOn((u, v, h) => [u, v, FRONT + h], [[a, y0], [b, y0], [b, y1], [a, y1]], t, { proud: 0.075, gap: 0.008, inset: 0.026 });
  }
  wedges(c, NOOK.x, NOOK.spring, FRONT, NOOK.r - 0.008, NOOK.r + 0.085, 4, 0.055, ['ashlar', 'stonePale']);
  for (const s of [-1, 1]) {
    const [a, b] = [NOOK.x + s * (NOOK.r + 0.038) - 0.047, NOOK.x + s * (NOOK.r + 0.038) + 0.047];
    c.stoneOn((u, v, h) => [u, v, FRONT + h], [[a, NOOK.y], [b, NOOK.y], [b, NOOK.spring], [a, NOOK.spring]], 'stonePale', { proud: 0.055, gap: 0.008, inset: 0.022 });
  }
  // The hearth slab.
  c.board(2.97, ledge, 0.36, 'ashlarPale', 0, 0, 0.31, { edge: 0.035, open: ['-y', '-z'] });

  // The hood: three courses on a tapering mortar core, an iron collar, a stone cap.
  HOOD.slice(0, 3).forEach((y0, k) => {
    const y1 = HOOD[k + 1]!;
    const [w0, w1, f0, f1] = [lerp(HOOD_W, y0), lerp(HOOD_W, y1), lerp(HOOD_F, y0), lerp(HOOD_F, y1)];
    c.board(w0 * 2, y1 - y0, f0 - BACK, 'mortar', 0, y0, (f0 + BACK) / 2, { edge: 0, taper: [w1 / w0, (f1 - BACK) / (f0 - BACK)], lean: [0, (f1 - f0) / 2], open: ['-y', '+y'] });
    course(c, k + 6, y0, y1, (y) => lerp(HOOD_W, y), (y) => lerp(HOOD_F, y), {
      front: [[0, 0.27, 0.52, 0.76, 1], [0, 0.36, 0.7, 1], [0, 0.3, 0.72, 1]][k]!,
      back: [[0, 0.3, 0.64, 1], [0, 0.42, 0.74, 1], [0, 0.46, 1]][k]!,
      side: k ? [0, 1] : [0, 0.5, 1],
    });
  });
  const [capZ, capD] = [(BACK - 0.05) / 2, 0.47];
  c.board(1.44, 0.115, capD, 'ironDark', 0, 2.42, capZ, { edge: 0, open: ['-y'] });
  c.board(1.34, 0.08, capD - 0.06, 'ashlar', 0, 2.525, capZ, { edge: 0.025, open: ['-y'] });

  // The mantel: one heavy beam on two corbels, three iron straps with two rivets each.
  const [m0, m1, mz] = [1.485, 1.74, 0.39];
  c.board(2.95, m1 - m0, mz + 0.48, 'castleOakDark', 0, m0, (mz - 0.48) / 2, { edge: 0.035, grain: 'x', open: ['-y'] });
  for (const s of [-1, 1]) c.sawn([[0, 0], [0.05, 0], [0.1, 0.035], [0.115, 0.13], [0.165, 0.165], [0.18, 0.2], [0.18, 0.34], [0, 0.34]], 0.25, 'castleOakDark', s * 1.13, m0 - 0.335, FRONT, { rot: [0, -Math.PI / 2, 0], edge: 0 });
  for (const sx of [-1.07, 0.04, 1.07]) {
    c.board(0.16, m1 - m0 + 0.04, 0.03, 'ironDark', sx, m0 - 0.02, mz + 0.008, { edge: 0, open: ['-z'] });
    c.board(0.16, 0.026, 0.24, 'ironDark', sx, m1 - 0.004, mz - 0.097, { edge: 0, trim: true, open: ['-y', '+z'] });
    for (const y of [0.075, 0.175]) c.stud([sx, m0 + y, mz + 0.022], [0, 0, 1], 0.027, 'iron');
  }

  // On the shelf: a fat candle in an iron dish, a pewter mug, a brown jug.
  const [sy, sz] = [m1 - 0.002, 0.245];
  c.turn([[0.115, 0], [0.15, 0.06], [0.12, 0.06], [0, 0.035]], 8, 'ironDark', -0.8, sy, sz);
  c.tube([[0, 0.055], [0.05, 0.095], [0.1, 0.055], [0.05, 0.015]].map(([a, b]): V3 => [-0.8 + 0.135 + a!, sy + b!, sz]), 0.017, 'ironDark', 3, true);
  c.turn([[0.085, 0], [0.086, 0.26], [0, 0.25]], 8, 'wax', -0.8, sy + 0.035, sz);
  c.board(0.014, 0.05, 0.014, 'dark', -0.8, sy + 0.29, sz, { edge: 0, trim: true, open: ['-y'] });
  c.turn([[0.12, 0], [0.122, 0.035], [0.104, 0.055], [0.1, 0.2], [0.112, 0.235], [0.09, 0.235], [0, 0.13]], 8, 'pewter', 0.24, sy, sz, { tones: [undefined, undefined, undefined, undefined, undefined, 'cast'] });
  c.tube([[0.09, 0.2], [0.18, 0.2], [0.18, 0.07], [0.09, 0.07]].map(([a, b]): V3 => [0.24 + a!, sy + b!, sz]), 0.018, 'pewter', 3);
  c.turn([[0.08, 0], [0.135, 0.09], [0.125, 0.17], [0.06, 0.245], [0.082, 0.3], [0.05, 0.3], [0, 0.25]], 8, 'stoneware', 0.75, sy, sz, { tones: [undefined, undefined, undefined, undefined, undefined, 'soot'] });
  c.tube([[0.06, 0.27], [0.135, 0.275], [0.16, 0.22], [0.12, 0.15]].map(([a, b]): V3 => [0.75 + a!, sy + b!, sz]), 0.019, 'stoneware', 4);

  // The fire: dark coals, three logs, two fire dogs.
  for (let i = 0; i < 4; i++) c.turn([[0.122, 0], [0.105, 0.075], [0, 0.115]], 5, i % 3 ? 'ironDark' : 'cast', -0.345 + i * 0.23, ledge, 0.1 + (i % 2 ? 0.045 : -0.015), { rot: [0, i * 1.3, 0] });
  const log = (p: V3, q: V3, rr: number): void => {
    const [a, b] = [new THREE.Vector3(...p), new THREE.Vector3(...q)];
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    c.turn([[0, 0], [rr * 0.55, 0], [rr, 0], [rr, a.distanceTo(b)]], 6, 'castleOak', ...p, { rot: [e.x, e.y, e.z], tones: ['pale', 'honey'] });
  };
  log([-0.19, ledge + 0.12, 0.19], [-0.4, ledge + 0.13, -0.16], 0.09);
  log([0.31, ledge + 0.13, 0.17], [-0.05, ledge + 0.12, -0.2], 0.094);
  log([0.09, ledge + 0.19, 0.2], [-0.36, ledge + 0.2, 0.02], 0.096);
  for (const s of [-1, 1]) {
    c.board(0.13, 0.05, 0.12, 'ironDark', s * 0.43, ledge - 0.003, 0.27, { edge: 0, open: ['-y'] });
    c.board(0.075, 0.2, 0.07, 'ironDark', s * 0.43, ledge + 0.04, 0.27, { edge: 0, open: ['-y', '+y'] });
    c.board(0.12, 0.085, 0.11, 'ironDark', s * 0.43, ledge + 0.23, 0.27, { edge: 0 });
  }
  // The pot on its crane.
  const [px, py, pz] = [0.44, 0.7, 0.03];
  c.beam([0.66, 1.0, pz], [0.12, 1.09, pz], 0.036, 0.036, 'ironDark', { edge: 0 });
  c.stud([0.12, 1.09, pz + 0.01], [0, 0, 1], 0.045, 'ironDark');
  c.tube([[-0.148, 0.255, 0], [-0.1, 0.32, 0], [0, 0.352, 0], [0.1, 0.32, 0], [0.148, 0.255, 0]].map(([a, b]): V3 => [px + a!, py + b!, pz]), 0.014, 'iron', 3);
  c.turn([[0, 0], [0.09, 0.01], [0.17, 0.09], [0.165, 0.19], [0.135, 0.22], [0.165, 0.265], [0, 0.2]], 8, 'ironDark', px, py, pz, { tones: [undefined, undefined, undefined, undefined, 'iron', 'soot'] });
  // Three logs in the nook.
  for (const [dx, y] of [[-0.063, 0], [0.063, 0], [0, 0.1]] as const) c.turn([[0.066, -0.28], [0.066, 0], [0.036, 0], [0, 0]], 6, 'castleOak', NOOK.x + dx, NOOK.y + 0.06 + y, FRONT + 0.035, { rot: [Math.PI / 2, 0, 0], tones: [undefined, 'honey', 'pale'] });
  c.finish(g);

  // Embers between the coals: what is left when the fire is banked.
  for (const [ex, ez, s] of [[0.02, 0.04, 0.52]] as const) bx(g, s, 0.05, 0.11, glow('orange', 1.3), ex, ledge + 0.03, ez, 0);
  fire(g, 0, ledge + 0.25, 0.1, 0.16, 2.2, 5, 'hearth');
}

export const GREAT_HEARTH_MODELS: Record<string, Build> = { great_hearth: greatHearth };
