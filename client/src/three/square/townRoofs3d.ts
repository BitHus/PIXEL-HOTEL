// HOUSE LOOK v2 ROOFS (owner 4 Dec: 'the roofs look like flat chunky pixel blocks'): a house's roof in its local frame.
// Each slope is laid in stepped tile COURSES: every course is a few long runs of tiles in close shades, its lower edge lifted over the
// course below, and a dark LIP under that edge, so the rows read as overlapping tiles (not a checker of blocks).
// The roof overhangs the walls at the eaves (a fascia board) and at the gable ends (barge boards up each verge); a saddle RIDGE CAP
// with closed ends runs along the top, some houses carry finials. Gable ends are plaster with TIMBER FRAMING (tie beam, king post,
// two braces). Dormers are small gabled windows; chimneys come in three builds (brick with two pots, stone with a slab cap, a tall flue).
// Snow lies as a thick sheet on each slope. Triangles are cheap pieces only (townPieces3d.ts); the town bakes them (squareBake.ts).
// Original code-built art, Endesga palette names only. No rules here.
import * as THREE from 'three';
import { type ChimneyKind, type FacadeLook, type PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { cone, plate, poly, shell, tint, tube, type Tone } from './townPieces3d.ts';

/** The shape of a house in its own frame (townHouses3d.ts dims). */
export interface HouseDims {
  /** W along the front, D front to back (cells, the body a little inside the footprint). */
  W: number;
  D: number;
  wallH: number;
  /** How far the top floor's front stands out over the ground floor's. */
  jut: number;
  /** The roof: the ridge along the front ('x') or front to back ('z': the gable faces the street). */
  ridge: 'x' | 'z';
  /** From the ridge to the eave's edge on the ground plan, and how far the eave stands out past the wall. */
  half: number;
  eave: number;
  rise: number;
  ridgeY: number;
  yaw: number;
}

/** How far each course's lower edge stands up off the slope (the tile step). */
const LIP = 0.05;
const BASE = 0.012;
/** How far the roof runs past the gable walls at each end. */
export const VERGE = 0.2;

/** Local chimney spot (x along the front, z front to back): on the back slope, off the ridge, never on the roof's edge. y = the stack's top. */
export function chimneyLocal(h: HouseDims, kind: ChimneyKind): { x: number; y: number; z: number } {
  const y = h.ridgeY + (kind === 'tall' ? 0.55 : 0.22);
  if (h.ridge === 'x') return { x: h.W / 2 - 0.75, y, z: -Math.min(0.45, h.half * 0.3) };
  return { x: -Math.min(0.45, h.half * 0.3), y, z: -h.D / 2 + 0.7 };
}

/** The plaster of a house (its wash mixed in a third of the way). */
export const plasterOf = (look: FacadeLook): Tone => tint(look.plaster, look.wash, 0.42);

/** One slope in the roof frame (ridge along x at z 0, falling toward z = s * run). `yAt(u)` = the slope's height u from the ridge. */
function slope(r: THREE.Object3D, len: number, run: number, yAt: (u: number) => number, s: 1 | -1, look: FacadeLook, seed: number, snow: boolean, edge: Tone): void {
  const [t0, t1] = look.tiles;
  const shades: Tone[] = [mat(t0), tint(t0, t1, 0.28), mat(t0), tint(t0, t1, 0.55)];
  const lipTone = tint(t0, 'outline', 0.5);
  // 22 DEC: the painted pattern (nature/paint3d.ts) draws the tiles, so a slope needs fewer, wider courses.
  const pat = look.tiles[0] === 'sand' ? 'thatch' : 'tiles';
  const n = Math.max(3, Math.min(5, Math.round(run / 0.5)));
  const runs = 1;
  const x0 = -len / 2;
  const x1 = len / 2;
  const up: [number, number, number] = [0, 1, s * 0.6];
  for (let i = 0; i < n; i++) {
    const u0 = Math.max(0, (run * i) / n - 0.03);
    const u1 = (run * (i + 1)) / n;
    const ya = yAt(u0) + BASE;
    const yb = yAt(u1) + BASE + LIP;
    // The course in a few long runs of tiles, the joints staggered from course to course.
    const f = (((seed + i * 3) % 4) + 0.5) / 4;
    const cuts = [x0];
    for (let j = 0; j < runs; j++) {
      const c = x0 + (len * (j + f)) / runs;
      if (c > x0 + 0.25 && c < x1 - 0.25) cuts.push(c);
    }
    cuts.push(x1);
    for (let j = 0; j + 1 < cuts.length; j++) {
      const a = cuts[j]!;
      const b = cuts[j + 1]!;
      painted(poly(r, shades[(seed * 5 + i * 3 + j * 7) % shades.length]!, [[a, ya, s * u0], [b, ya, s * u0], [b, yb, s * u1], [a, yb, s * u1]], up), pat);
    }
    // The dark lip under the course's lower edge (the last course ends on the fascia instead).
    if (i < n - 1) poly(r, lipTone, [[x0, yb - LIP, s * u1], [x1, yb - LIP, s * u1], [x1, yb, s * u1], [x0, yb, s * u1]], [0, 0, s]);
  }
  // The eave's fascia board and the barge boards up each verge (the roof is a slab with an edge, not a sheet).
  const ye = yAt(run);
  poly(r, edge, [[x0 - 0.02, ye - 0.15, s * (run + 0.004)], [x1 + 0.02, ye - 0.15, s * (run + 0.004)], [x1 + 0.02, ye + BASE + LIP + 0.012, s * (run + 0.004)], [x0 - 0.02, ye + BASE + LIP + 0.012, s * (run + 0.004)]], [0, 0, s]);
  for (const sx of [-1, 1] as const) {
    const x = sx * (len / 2 + 0.006);
    poly(r, edge, [[x, yAt(0) + BASE + LIP + 0.04, 0], [x, ye + BASE + LIP + 0.03, s * (run + 0.004)], [x, ye - 0.15, s * (run + 0.004)], [x, yAt(0) - 0.14, 0]], [sx, 0, 0]);
  }
  if (snow) {
    // DEEP SNOW, melted away unevenly at the eave (22 Dec: a whole white slab made every house the same white box): the tiles show under it.
    const cuts = Math.max(3, Math.round(len / 0.9));
    const at = (i: number): [number, number] => {
      const u = run * (0.62 + (((seed * 29 + i * 47) % 83) / 83) * 0.13);
      return [x0 - 0.02 + ((len + 0.04) * i) / cuts, u];
    };
    for (let i = 0; i < cuts; i++) {
      const [[a, ua], [b, ub]] = [at(i), at(i + 1)];
      const [ha, hb] = [yAt(ua) + BASE + LIP + 0.08, yAt(ub) + BASE + LIP + 0.08];
      poly(r, 'white', [[a, yAt(0) + 0.13, 0], [b, yAt(0) + 0.13, 0], [b, hb, s * ub], [a, ha, s * ua]], up);
      poly(r, tint('white', 'silver', 0.5), [[a, ha - 0.1, s * ua], [b, hb - 0.1, s * ub], [b, hb, s * ub], [a, ha, s * ua]], [0, 0, s]);
    }
  }
}

/** The whole roof of a house in its local frame: two tiled slopes, the ridge cap, finials, gable ends with timber framing. */
export function roof(p: THREE.Object3D, h: HouseDims, look: FacadeLook, seed: number, snow: boolean): void {
  const r = new THREE.Group();
  // The roof frame: ridge along its own x. A gable-front house turns it a quarter.
  const wallLen = h.ridge === 'x' ? h.W : h.D + h.jut;
  const len = wallLen + VERGE * 2;
  if (h.ridge === 'z') r.rotation.y = Math.PI / 2;
  r.position.set(0, 0, h.jut / 2);
  const eaveY = h.wallH - (h.rise * h.eave) / h.half;
  const yAt = (u: number): number => h.ridgeY - ((h.ridgeY - eaveY) * u) / h.half;
  const edge: Tone = look.ridge;
  slope(r, len, h.half, yAt, 1, look, seed, snow, edge);
  slope(r, len, h.half, yAt, -1, look, seed + 1, snow, edge);
  // The RIDGE CAP: a saddle of two boards over the top courses, closed at both ends.
  const top = h.ridgeY + BASE + 0.085;
  const cu = 0.2;
  const low = yAt(cu) + BASE + LIP * 0.6 + 0.025;
  const ex = len / 2 + 0.04;
  for (const s of [1, -1] as const) poly(r, edge, [[-ex, top, 0], [ex, top, 0], [ex, low, s * cu], [-ex, low, s * cu]], [0, 1, s]);
  for (const sx of [-1, 1] as const) poly(r, edge, [[sx * ex, top, 0], [sx * ex, low, cu], [sx * ex, low, -cu]], [sx, 0, 0]);
  // Finials on the ridge ends of every third house (the landmarks wear their own crowns).
  if (!look.landmark && !look.tavern && seed % 3 === 0) for (const sx of [-1, 1]) cone(r, 0.07, 0.26, snow ? 'white' : 'walnut', sx * (ex - 0.06), top - 0.02, 0);
  // GABLE ENDS: plaster up to the ridge, framed by a tie beam, a king post and two braces (stone landmarks stay plain).
  const span = h.half - h.eave;
  const gx = wallLen / 2 - 0.03;
  const plaster = plasterOf(look);
  const tim = look.timber;
  for (const s of [1, -1] as const) {
    const x = s * gx;
    const o: [number, number, number] = [s, 0, 0];
    painted(poly(r, plaster, [[x, h.wallH, -span], [x, h.wallH, span], [x, h.ridgeY - 0.05, 0]], o), look.landmark ? 'stone' : 'plaster');
    if (look.landmark) continue;
    const xf = x + s * 0.01;
    const yb = h.wallH + 0.02;
    poly(r, tim, [[xf, yb, -span], [xf, yb, span], [xf, yb + 0.1, span], [xf, yb + 0.1, -span]], o);
    poly(r, tim, [[xf, yb, -0.05], [xf, yb, 0.05], [xf, h.ridgeY - 0.2, 0.05], [xf, h.ridgeY - 0.2, -0.05]], o);
    const kneeY = yb + h.rise * 0.55;
    for (const k of [-1, 1]) {
      const zf = k * span * 0.62;
      poly(r, tim, [[xf, yb + 0.08, zf - 0.05], [xf, yb + 0.08, zf + 0.05], [xf, kneeY, k * 0.06 + 0.05], [xf, kneeY, k * 0.06 - 0.05]], o);
    }
  }
  p.add(r);
}

/** A DORMER on the street slope (house frame, ridge along the front): a plaster front with a framed window under a little gabled roof. */
export function dormer(p: THREE.Object3D, h: HouseDims, look: FacadeLook, x: number, snow: boolean): void {
  const front = h.D / 2 + h.jut - 0.17;
  const base = h.wallH + 0.02;
  const plaster = plasterOf(look);
  plate(p, 0.72, 0.62, plaster, x, base, front);
  for (const s of [-1, 1] as const) plate(p, 0.5, 0.62, plaster, x + s * 0.36, base, front - 0.25, s === 1 ? 'x+' : 'x-');
  plate(p, 0.44, 0.42, look.timber, x, base + 0.1, front + 0.006);
  plate(p, 0.34, 0.33, 'navy', x, base + 0.14, front + 0.012);
  plate(p, 0.04, 0.33, look.timber, x, base + 0.14, front + 0.016);
  const t: Tone = snow ? 'white' : look.tiles[0];
  const peak = base + 0.95;
  const eaveY = base + 0.6;
  const zf = front + 0.08;
  const zb = front - 0.8;
  for (const s of [-1, 1] as const) poly(p, t, [[x, peak, zf], [x, peak, zb], [x + s * 0.46, eaveY, zb], [x + s * 0.46, eaveY, zf]], [s, 1, 0]);
  poly(p, plaster, [[x - 0.36, base + 0.62, front + 0.002], [x + 0.36, base + 0.62, front + 0.002], [x, peak - 0.04, front + 0.002]], [0, 0, 1]);
}

/** A CHIMNEY of the given build (house frame), with its pot(s) on top: the smoke rises from its top (chimneyLocal y). */
export function chimney(p: THREE.Object3D, h: HouseDims, kind: ChimneyKind, snow: boolean): void {
  const c = chimneyLocal(h, kind);
  const base = h.wallH + h.rise * 0.35;
  const capTone: Tone = snow ? 'white' : 'steel';
  const pot = (dx: number, y: number): void => {
    tube(p, 0.07, 0.085, 0.18, 'clay', c.x + dx, y, c.z, 4);
    plate(p, 0.1, 0.1, 'outline', c.x + dx, y + 0.17, c.z, 'y');
  };
  if (kind === 'brick') {
    shell(p, 0.46, c.y - 0.1 - base, 0.46, 'rust', c.x, base, c.z);
    shell(p, 0.54, 0.1, 0.54, snow ? 'white' : 'clay', c.x, c.y - 0.1, c.z);
    pot(-0.11, c.y);
    pot(0.11, c.y);
  } else if (kind === 'stone') {
    shell(p, 0.52, c.y - 0.07 - base, 0.52, 'silver', c.x, base, c.z);
    shell(p, 0.64, 0.07, 0.64, capTone, c.x, c.y - 0.07, c.z);
    pot(0, c.y);
  } else {
    shell(p, 0.32, c.y - 0.08 - base, 0.32, tint('clay', 'rust', 0.45), c.x, base, c.z);
    shell(p, 0.42, 0.08, 0.42, capTone, c.x, c.y - 0.08, c.z);
    pot(0, c.y);
  }
}
