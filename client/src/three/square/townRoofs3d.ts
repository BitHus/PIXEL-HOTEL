// HOUSE LOOK v2 ROOFS (owner 4 Dec: 'the roofs look like flat chunky pixel blocks'): a house's roof in its local frame.
// Each slope is laid in stepped tile COURSES: every course is a few long runs of tiles in close shades, its lower edge lifted over the
// course below, and a dark LIP under that edge, so the rows read as overlapping tiles (not a checker of blocks).
// The roof overhangs the walls at the eaves (a fascia board) and at the gable ends (barge boards up each verge); a saddle RIDGE CAP
// with closed ends runs along the top, some houses carry finials. Gable ends are plaster with TIMBER FRAMING (tie beam, king post,
// two braces). Dormers are small gabled windows; chimneys come in three builds (brick with two pots, stone with a slab cap, a tall flue).
// Snow lies over the ridge as one thick soft pillow (snowCap3d.ts). Triangles are cheap pieces only (townPieces3d.ts); the town bakes them (squareBake.ts).
// Original code-built art, Endesga palette names only. No rules here.
import * as THREE from 'three';
import { type ChimneyKind, type FacadeLook, type PaletteName } from '@pixel-hotel/shared';
import { hex, mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { gableSnow, type GableSnow, pillow, SNOW_NOTCH } from './snowCap3d.ts';
import { boxFaces, cone, plate, poly, shell, tint, tube, type Tone } from './townPieces3d.ts';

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
  /** 24 DEC: how far the slope hangs in (a bell-cast roof: steep at the ridge, flatter at the eave); 0 or missing = a straight slope. */
  bell?: number;
}

/** How far each course's lower edge stands up off the slope (the tile step). */
const LIP = 0.05;
const BASE = 0.012;
/** A house's walls and posts end this far under the wall line (the hanging slope is lower there than a straight one). */
export const WALL_GAP = 0.14;
/** How far the roof runs past the gable walls at each end. */
export const VERGE = 0.2;

/** Local chimney spot (x along the front, z front to back): on the back slope, off the ridge, never on the roof's edge. y = the stack's top. */
export function chimneyLocal(h: HouseDims, kind: ChimneyKind): { x: number; y: number; z: number } {
  const y = h.ridgeY + (kind === 'tall' ? 0.55 : 0.22);
  if (h.ridge === 'x') return { x: h.W / 2 - 0.75, y, z: -Math.min(0.45, h.half * 0.3) };
  return { x: -Math.min(0.45, h.half * 0.3), y, z: -h.D / 2 + 0.7 };
}

/** The roof's height `u` from the ridge on the ground plan (0 = the ridge, h.half = the eave's edge). */
export function roofY(h: HouseDims, u: number): number {
  const t = u / h.half;
  const drop = h.rise + (h.rise * h.eave) / h.half;
  return h.ridgeY - drop * (t + (h.bell ?? 0) * t * (1 - t));
}
/** How far from the ridge the roof is `y` high (the valley where a dormer or a cross gable meets it), never past the eave. */
export function roofAt(h: HouseDims, y: number): number {
  let [a, b] = [0, h.half];
  for (let i = 0; i < 14; i++) {
    const m = (a + b) / 2;
    if (roofY(h, m) > y) a = m;
    else b = m;
  }
  return a;
}

/** 24 DEC (the town building sheet): FIRED CLAY, not paint. The bright red and orange tile names of the town data come out as brick and terracotta;
 * the slates, shingles and straw keep their colour. */
const CLAY: Partial<Record<PaletteName, [PaletteName, PaletteName, number]>> = { crimson: ['crimson', 'oak', 0.4], red: ['rust', 'walnut', 0.22], rust: ['rust', 'oak', 0.62], walnut: ['walnut', 'oak', 0.3] };
const fired = new Map<string, THREE.MeshStandardMaterial>();
/** The tile colour of a roof name; `dark` = this much of the way to dark timber (the next course, the ridge, a lip), in the same hue. */
export function tileTone(t: PaletteName, dark = 0): Tone {
  const key = `${t}:${dark}`;
  let m = fired.get(key);
  if (!m) {
    const [a, b, k] = CLAY[t] ?? [t, t, 0];
    const c = new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), k).lerp(new THREE.Color(hex('outline')), dark);
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
    fired.set(key, m);
  }
  return m;
}
/** Barge boards, fascias and ridge beams: brown timber on every roof. */
const boardTone = (look: FacadeLook): Tone => (look.tavern ? look.ridge : look.timber === 'outline' ? tint('outline', 'walnut', 0.5) : tint('walnut', 'oak', 0.25));

/** The plaster of a house (its wash mixed in a third of the way). */
export const plasterOf = (look: FacadeLook): Tone => tint(look.plaster, look.wash, 0.42);

/** One slope in the roof frame (ridge along x at z 0, falling toward z = s * run). `yAt(u)` = the slope's height u from the ridge. */
function slope(r: THREE.Object3D, len: number, run: number, yAt: (u: number) => number, s: 1 | -1, look: FacadeLook, seed: number, snow: boolean, edge: Tone): void {
  const [t0, t1] = look.tiles;
  const shades: Tone[] = look.tavern ? [mat(t0), tint(t0, t1, 0.28), mat(t0), tint(t0, t1, 0.55)] : [tileTone(t0), tileTone(t0, 0.1), tileTone(t0), tileTone(t0, 0.18)];
  const lipTone = look.tavern ? tint(t0, 'outline', 0.5) : tileTone(t0, 0.6);
  // 22 DEC: the painted pattern (nature/paint3d.ts) draws the tiles, so a slope needs fewer, wider courses.
  const pat = look.tiles[0] === 'sand' ? 'thatch' : 'tiles';
  const n = Math.max(3, Math.min(5, Math.round(run / 0.5)));
  const x0 = -len / 2;
  const x1 = len / 2;
  const up: [number, number, number] = [0, 1, s * 0.6];
  for (let i = 0; i < n; i++) {
    if (snow && (i + 1) / n <= SNOW_NOTCH) continue; // under the snow
    const u0 = Math.max(0, (run * i) / n - 0.03);
    const u1 = (run * (i + 1)) / n;
    const ya = yAt(u0) + BASE;
    const yb = yAt(u1) + BASE + LIP;
    // One run of tiles a course (the painted pattern varies them; two runs of two tones read as a patched roof).
    painted(poly(r, shades[(seed + i) % shades.length]!, [[x0, ya, s * u0], [x1, ya, s * u0], [x1, yb, s * u1], [x0, yb, s * u1]], up), pat);
    // The dark lip under the course's lower edge (the last course ends on the fascia instead).
    if (i < n - 1) poly(r, lipTone, [[x0, yb - LIP, s * u1], [x1, yb - LIP, s * u1], [x1, yb, s * u1], [x0, yb, s * u1]], [0, 0, s]);
  }
  // The eave's fascia board and the barge boards up each verge (the roof is a slab with an edge, not a sheet).
  const ye = yAt(run);
  poly(r, edge, [[x0 - 0.02, ye - 0.15, s * (run + 0.004)], [x1 + 0.02, ye - 0.15, s * (run + 0.004)], [x1 + 0.02, ye + BASE + LIP + 0.012, s * (run + 0.004)], [x0 - 0.02, ye + BASE + LIP + 0.012, s * (run + 0.004)]], [0, 0, s]);
  for (const sx of [-1, 1] as const) {
    const x = sx * (len / 2 + 0.006);
    // Two lengths, so the board follows the hanging slope.
    const us = look.tavern ? [0, run + 0.004] : [0, run * 0.5, run + 0.004];
    for (let i = 0; i + 1 < us.length; i++) {
      const [a, b] = [us[i]!, us[i + 1]!];
      const lift = (u: number): number => BASE + LIP + (u === 0 ? 0.04 : 0.03);
      poly(r, edge, [[x, yAt(a) + lift(a), s * a], [x, yAt(b) + lift(b), s * b], [x, yAt(b) - 0.15, s * b], [x, yAt(a) - 0.15, s * a]], [sx, 0, 0]);
    }
  }
}

/** The whole roof of a house in its local frame: two tiled slopes, the ridge cap, finials, gable ends with timber framing. */
export function roof(p: THREE.Object3D, h: HouseDims, look: FacadeLook, seed: number, snow: boolean, far = false): void {
  const r = new THREE.Group();
  // The roof frame: ridge along its own x. A gable-front house turns it a quarter.
  const wallLen = h.ridge === 'x' ? h.W : h.D + h.jut;
  const len = wallLen + VERGE * 2;
  if (h.ridge === 'z') r.rotation.y = Math.PI / 2;
  r.position.set(0, 0, h.jut / 2);
  const yAt = (u: number): number => roofY(h, u);
  const edge = boardTone(look);
  const cap: Tone = look.tavern ? look.ridge : tileTone(look.tiles[0], 0.4);
  slope(r, len, h.half, yAt, 1, look, seed, snow, edge);
  slope(r, len, h.half, yAt, -1, look, seed + 1, snow, edge);
  if (snow) gableSnow(r, { len: len + 0.02, run: h.half, yAt: (u) => yAt(u) + BASE + LIP, seed, small: far });
  // The RIDGE CAP: a saddle of two boards over the top courses, closed at both ends.
  const top = h.ridgeY + BASE + 0.085;
  const cu = 0.2;
  const low = yAt(cu) + BASE + LIP * 0.6 + 0.025;
  const ex = len / 2 + 0.04;
  if (!snow) for (const s of [1, -1] as const) poly(r, cap, [[-ex, top, 0], [ex, top, 0], [ex, low, s * cu], [-ex, low, s * cu]], [0, 1, s]);
  if (!snow) for (const sx of [-1, 1] as const) poly(r, cap, [[sx * ex, top, 0], [sx * ex, low, cu], [sx * ex, low, -cu]], [sx, 0, 0]);
  // Finials on the ridge ends of every third house (the landmarks wear their own crowns).
  if (!snow && !look.landmark && !look.tavern && seed % 3 === 0) for (const sx of [-1, 1]) cone(r, 0.07, 0.26, 'walnut', sx * (ex - 0.06), top - 0.02, 0);
  // GABLE ENDS: plaster up to the ridge, framed by a tie beam, a king post and two braces (stone landmarks stay plain).
  const span = h.half - h.eave;
  const gx = wallLen / 2 - 0.03;
  // (the chapel's gables are its own stone; a landmark is timber-framed like its walls: stone over plaster made no sense).
  const plaster = plasterOf(look);
  const stone = look.plaster === 'silver';
  const tim = look.timber;
  const mid = span * 0.5;
  // The plaster starts a little under the wall's top: walls and posts stop short of the slope (WALL_GAP), nothing pokes through the tiles.
  const foot = h.wallH - (h.bell ? WALL_GAP : 0);
  for (const s of [1, -1] as const) {
    const x = s * gx;
    const o: [number, number, number] = [s, 0, 0];
    const ym = yAt(mid) - 0.03;
    const pat = stone ? 'stone' : 'plaster';
    painted(poly(r, plaster, [[x, foot, -span], [x, foot, span], [x, ym, mid], [x, ym, -mid]], o), pat);
    painted(poly(r, plaster, [[x, ym, -mid], [x, ym, mid], [x, h.ridgeY - 0.05, 0]], o), pat);
    // The ridge beam's head under the peak: the roof hangs on something.
    if (!look.tavern) shell(r, VERGE + 0.12, 0.2, 0.17, edge, s * (gx + VERGE / 2 + 0.05), h.ridgeY - 0.24, 0);
    if (stone) continue;
    // The tie beam stands out of the wall; king post and braces lie on it.
    const xf = x + s * 0.02;
    const yb = h.wallH + 0.0;
    boxFaces(r, 0.09, 0.14, span * 2 - 0.3, tim, x + s * 0.045, yb - 0.13, 0, [s > 0 ? 0 : 1, 2]);
    poly(r, tim, [[xf, yb, -0.06], [xf, yb, 0.06], [xf, h.ridgeY - 0.2, 0.06], [xf, h.ridgeY - 0.2, -0.06]], o);
    const kneeY = yb + h.rise * 0.5;
    for (const k of [-1, 1]) {
      const zf = k * span * 0.6;
      poly(r, tim, [[xf, yb + 0.08, zf - 0.06], [xf, yb + 0.08, zf + 0.06], [xf, kneeY, k * 0.06 + 0.06], [xf, kneeY, k * 0.06 - 0.06]], o);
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
  const t = tileTone(look.tiles[0]);
  const peak = base + 0.95;
  const eaveY = base + 0.6;
  const zf = front + 0.08;
  // 24 DEC: each slope ends in the VALLEY where it meets the big roof (they stuck out on the far side of the ridge).
  const zAt = (y: number): number => h.jut / 2 + roofAt(h, y) - 0.05;
  for (const s of [-1, 1] as const) {
    painted(poly(p, t, [[x, peak, zf], [x, peak, zAt(peak)], [x + s * 0.46, eaveY, zAt(eaveY)], [x + s * 0.46, eaveY, zf]], [s, 1, 0]), look.tiles[0] === 'sand' ? 'thatch' : 'tiles');
    poly(p, look.timber, [[x, peak + 0.03, zf + 0.01], [x + s * 0.48, eaveY + 0.02, zf + 0.01], [x + s * 0.48, eaveY - 0.08, zf + 0.01], [x, peak - 0.09, zf + 0.01]], [0, 0, 1]);
  }
  if (snow) littleSnow(p, x, zf + 0.03, zAt(peak), 0.46, peak, eaveY);
  poly(p, plaster, [[x - 0.36, base + 0.62, front + 0.002], [x + 0.36, base + 0.62, front + 0.002], [x, peak - 0.04, front + 0.002]], [0, 0, 1]);
}

/** Snow on a little gabled roof whose ridge runs front to back (z0 = its front, z1 = where it meets the big roof): dormers, hoods, cross gables. */
export function littleSnow(p: THREE.Object3D, x: number, z0: number, z1: number, half: number, peak: number, eave: number, o: Partial<GableSnow> = {}): void {
  const g = new THREE.Group();
  g.position.set(x, 0, (z0 + z1) / 2);
  g.rotation.y = -Math.PI / 2;
  p.add(g);
  gableSnow(g, { len: z0 - z1, run: half, yAt: (u) => peak + ((eave - peak) * u) / half, seed: Math.round(peak * 100 + x * 7), small: true, thick: 0.13, lobe: 2, tip: 0.92, notch: 0.72, ...o });
}

/** A CHIMNEY of the given build (house frame), with its pot(s) on top: the smoke rises from its top (chimneyLocal y). */
export function chimney(p: THREE.Object3D, h: HouseDims, kind: ChimneyKind, snow: boolean): void {
  const c = chimneyLocal(h, kind);
  const base = h.wallH + h.rise * 0.35;
  const capTone: Tone = 'steel';
  const pot = (dx: number, y: number): void => {
    tube(p, 0.07, 0.085, 0.18, 'clay', c.x + dx, y, c.z, 4);
    plate(p, 0.1, 0.1, 'outline', c.x + dx, y + 0.17, c.z, 'y');
  };
  // Under snow: a pillow in the cap stone's place, melted open round one warm pot.
  const cosy = (w: number, cap: number): void => {
    pillow(p, w, w, 0.22, c.x, c.y - cap, c.z);
    pot(0, c.y - cap + 0.12);
  };
  if (kind === 'brick') {
    painted(boxFaces(p, 0.46, c.y - 0.1 - base, 0.46, tint('rust', 'oak', 0.4), c.x, base, c.z, [0, 1, 4, 5]), 'brick');
    if (!snow) shell(p, 0.54, 0.1, 0.54, 'clay', c.x, c.y - 0.1, c.z);
    if (snow) return void cosy(0.66, 0.1);
    pot(-0.11, c.y);
    pot(0.11, c.y);
  } else if (kind === 'stone') {
    boxFaces(p, 0.52, c.y - 0.07 - base, 0.52, 'silver', c.x, base, c.z, [0, 1, 4, 5]);
    if (!snow) shell(p, 0.64, 0.07, 0.64, capTone, c.x, c.y - 0.07, c.z);
    if (snow) return void cosy(0.74, 0.07);
    pot(0, c.y);
  } else {
    painted(boxFaces(p, 0.32, c.y - 0.08 - base, 0.32, tint('clay', 'rust', 0.45), c.x, base, c.z, [0, 1, 4, 5]), 'brick');
    if (!snow) shell(p, 0.42, 0.08, 0.42, capTone, c.x, c.y - 0.08, c.z);
    if (snow) return void cosy(0.5, 0.08);
    pot(0, c.y);
  }
}
