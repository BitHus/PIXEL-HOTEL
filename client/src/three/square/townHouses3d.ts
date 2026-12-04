// TM7 REAL 3D HOUSES (docs/PLAN-TOWN-CITY.md 5; TM2 fronts kept): the town's houses are BODIES WITH DEPTH on their real footprints
// (w x d cells, 1 to 3 floors) under big TILED ROOFS seen from above: two slopes of stepped tile COURSES (plates in two close tones, so
// a roof reads as tiles without a texture), a ridge, barge boards, closed gable ends; the ridge runs along the street or the GABLE
// faces it. Fronts come in the three TM2 variants (frame / braced / stone) with shutters, window boxes and trade signs; upper floors
// may JETTY out, the street slope may carry DORMERS, a top floor a BALCONY with a flower box, a side a lean-to SHED; every other
// house smokes from a CHIMNEY. Sides and backs get timbers and plain windows (plates only). Midwinter lays DEEP SNOW on every slope.
// A house is built in its own frame (local +z = its front) and turned to face its street (shared TownBuilding.front).
// Everything is added to a TEMPLATE and BAKED (squareBake.ts): one mesh per BLOCK of houses, which fades when it hides the avatar
// (townFade3d.ts). TRIANGLES: flat things are PLATES (2), small pieces against a wall OPEN boxes (8); a house is about 300.
// Original code-built art, Endesga palette names only. No rules here: a house is a blocking data piece; only the tavern has a door.
import * as THREE from 'three';
import { roofOddTile, TOWN, townFacades, type FacadeLook, type PaletteName, type ShopSign, type TownBuilding } from '@pixel-hotel/shared';
import { box, cyl, hex, mat } from '../kit.ts';

type Tone = PaletteName | THREE.Material;
const material = (c: Tone): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** Which way a plate faces: 'z' = the front (+z, south), 'x+' / 'x-' = a side, 'y' = up. */
export type PlateFace = 'z' | 'x+' | 'x-' | 'y';

/** A flat quad (2 triangles). 'z': w along x, h up, (x, y, z) = bottom middle. 'x+' / 'x-': w along z. 'y': w along x, h along z, y = its height. */
export function plate(p: THREE.Object3D, w: number, h: number, color: Tone, x: number, y: number, z: number, face: PlateFace = 'z'): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h);
  if (face === 'x+') g.rotateY(Math.PI / 2);
  else if (face === 'x-') g.rotateY(-Math.PI / 2);
  else if (face === 'y') g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material(color));
  m.position.set(x, face === 'y' ? y : y + h / 2, z);
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A box without its back (-z) and its underside (8 triangles): for pieces that sit against a south-facing wall. y = its BOTTOM. */
export function openBox(p: THREE.Object3D, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number): THREE.Mesh {
  const full = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (6 vertices each).
  const keep = [0, 1, 2, 4];
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'] as const) {
    const a = full.getAttribute(name);
    const out = new Float32Array(keep.length * 18);
    keep.forEach((f, k) => out.set((a.array as Float32Array).subarray(f * 18, f * 18 + 18), k * 18));
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  full.dispose();
  const m = new THREE.Mesh(g, material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** One triangle facing +x (s = 1) or -x (s = -1): a gable end. Points are (z, y) pairs in the plane x. */
function gable(p: THREE.Object3D, color: Tone, x: number, s: 1 | -1, a: [number, number], b: [number, number], c: [number, number]): void {
  const pts = s === 1 ? [a, c, b] : [a, b, c];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([z, y]) => [x, y, z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([s, 0, 0, s, 0, 0, s, 0, 0], 3));
  const m = new THREE.Mesh(g, material(color));
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
}

/** The body of a house in world units (cells): shared by the builder, the fade, the smoke and the tests. */
export interface FacadeBox {
  /** Middle x, middle z (world), the footprint's size on the map (w along x, d along z). */
  x: number;
  z: number;
  w: number;
  d: number;
  /** The front plane's world z of a house that faces south (kept for the tavern's door). */
  front: number;
  wallH: number;
  /** The ridge's height. */
  ridgeY: number;
}

/** Floor heights: the ground floor and every floor above it. */
export const FLOOR_H0 = 1.3;
export const FLOOR_H = 1.12;
/** Owner 4 Dec (roofs: 'varied pitch'): a house's roof is shallow, middling or steep (picked from its place, stable), each with its own
 * highest rise. */
export const ROOF_PITCHES: readonly { tilt: number; rise: number }[] = [{ tilt: 0.6, rise: 1.5 }, { tilt: 0.72, rise: 1.75 }, { tilt: 0.86, rise: 2.15 }];
export function roofPitch(b: TownBuilding): { tilt: number; rise: number } {
  return b.typeId === 'town_tavern' ? ROOF_PITCHES[1]! : ROOF_PITCHES[(b.col * 7 + b.row * 13 + b.w * 3 + b.floors) % ROOF_PITCHES.length]!;
}
const EAVE = 0.26;
const JETTY = 0.16;

interface HouseDims {
  /** Local frame: W along the front, D front to back (cells, the body a little inside the footprint). */
  W: number;
  D: number;
  wallH: number;
  /** How far the top floor's front stands out over the ground floor's. */
  jut: number;
  /** The roof: the ridge along the front ('x') or front to back ('z': the gable faces the street). */
  ridge: 'x' | 'z';
  half: number;
  rise: number;
  ridgeY: number;
  yaw: number;
}

const YAW: Record<string, number> = { down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };

function dims(b: TownBuilding, jetty: boolean): HouseDims {
  const side = b.front === 'left' || b.front === 'right';
  const W = (side ? b.d : b.w) - 0.16;
  const D = (side ? b.w : b.d) - 0.34;
  const wallH = b.typeId === 'town_tavern' ? 2.6 : FLOOR_H0 + (b.floors - 1) * FLOOR_H + (b.floors === 1 ? 0.2 : 0);
  const jut = jetty ? JETTY * (b.floors - 1) : 0;
  const ridge = b.gable ? 'z' : 'x';
  const half = (ridge === 'x' ? D + jut : W) / 2 + EAVE;
  const pitch = roofPitch(b);
  const rise = Math.min(pitch.rise, Math.tan(pitch.tilt) * half);
  return { W, D, wallH, jut, ridge, half, rise, ridgeY: wallH + rise, yaw: YAW[b.front] ?? 0 };
}

const jettyOf = (b: TownBuilding): boolean => b.typeId !== 'town_tavern' && b.floors > 1 && (b.extras ?? []).includes('jetty');

export function facadeBox(b: TownBuilding): FacadeBox {
  const h = dims(b, jettyOf(b));
  return { x: b.col + b.w / 2, z: b.row + b.d / 2, w: b.w - 0.16, d: b.d - 0.34, front: b.row + b.d / 2 + (b.d - 0.34) / 2, wallH: h.wallH, ridgeY: h.ridgeY };
}

/** A house's bounding box for the fade test (core/occlusion.ts Box3u): its footprint up to the ridge. */
export function houseBounds(b: TownBuilding): { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number } {
  const f = facadeBox(b);
  return { minX: b.col + 0.05, maxX: b.col + b.w - 0.05, minY: 0, maxY: f.ridgeY - 0.25, minZ: b.row + 0.05, maxZ: b.row + b.d - 0.05 };
}

/** Local chimney spot (x along the front, z front to back): on the back slope, off the ridge, never on the roof's edge. */
function chimneyLocal(h: HouseDims): { x: number; y: number; z: number } {
  if (h.ridge === 'x') return { x: h.W / 2 - 0.75, y: h.ridgeY + 0.22, z: -Math.min(0.45, h.half * 0.3) };
  return { x: -Math.min(0.45, h.half * 0.3), y: h.ridgeY + 0.22, z: -h.D / 2 + 0.7 };
}

/** Where a house's chimney stands (its middle x / z) and its top (world units). */
export function chimneyTop(b: TownBuilding): { x: number; y: number; z: number } {
  const h = dims(b, jettyOf(b));
  const c = chimneyLocal(h);
  const cos = Math.cos(h.yaw);
  const sin = Math.sin(h.yaw);
  return { x: b.col + b.w / 2 + c.x * cos + c.z * sin, y: c.y, z: b.row + b.d / 2 - c.x * sin + c.z * cos };
}

/** The chimney tops of the town (townLook.ts: every other house and the tavern): the smoke rises from these. */
export function townChimneys(): { x: number; y: number; z: number }[] {
  const looks = townFacades();
  return TOWN.buildings.filter((_b, i) => looks[i]!.chimney).map(chimneyTop);
}

/** A window on the plane z: a walnut frame, dark (or lit) glass, a mullion and a small glint; with shutters when a colour is given. */
function windowAt(p: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, glass: Tone, shutters: PaletteName | null): void {
  plate(p, w + 0.1, h + 0.1, 'walnut', x, y - 0.05, z);
  plate(p, w, h, glass, x, y, z + 0.01);
  plate(p, 0.04, h, 'walnut', x, y, z + 0.02);
  if (typeof glass === 'string') plate(p, 0.1, 0.08, 'sky', x - w / 4, y + h - 0.16, z + 0.02);
  if (shutters) for (const s of [-1, 1]) plate(p, 0.2, h + 0.06, shutters, x + s * (w / 2 + 0.16), y - 0.03, z + 0.01);
}

/** A plain window for sides and backs: a frame and glass (4 triangles). */
function plainWindow(p: THREE.Object3D, x: number, y: number, z: number, w = 0.44, h = 0.42): void {
  plate(p, w + 0.1, h + 0.1, 'walnut', x, y - 0.05, z);
  plate(p, w, h, 'navy', x, y, z + 0.01);
}

/** A window box under a window: a walnut trough, leaves and three blooms (open boxes: they sit against the wall). */
function windowBox(p: THREE.Object3D, x: number, y: number, z: number, blooms: readonly PaletteName[]): void {
  openBox(p, 0.72, 0.13, 0.18, 'walnut', x, y - 0.16, z + 0.09);
  openBox(p, 0.64, 0.08, 0.14, 'green', x, y - 0.03, z + 0.09);
  blooms.forEach((c, i) => openBox(p, 0.13, 0.11, 0.13, c, x + (i - 1) * 0.21, y + 0.04 + (i % 2) * 0.03, z + 0.1));
}

/** A plank door on the plane z with its frame, a brass knob and a stone step. */
function doorAt(p: THREE.Object3D, x: number, z: number, wood: PaletteName): void {
  plate(p, 0.72, 1.12, 'walnut', x, 0, z);
  plate(p, 0.6, 1.04, wood, x, 0, z + 0.01);
  plate(p, 0.03, 1.0, 'walnut', x, 0.02, z + 0.02);
  plate(p, 0.07, 0.07, 'gold', x + 0.2, 0.5, z + 0.02);
  openBox(p, 0.86, 0.07, 0.2, 'silver', x, 0, z + 0.1);
}

/** Emblem pieces of a shop sign: [dz, dy, depth along z, height, colour], drawn on both faces of the board. */
const SIGN_ART: Record<ShopSign, readonly (readonly [number, number, number, number, Tone])[]> = {
  barrel: [[0, 0.07, 0.24, 0.28, 'oak'], [0, 0.12, 0.26, 0.04, 'night'], [0, 0.26, 0.26, 0.04, 'night']],
  loaf: [[0, 0.1, 0.32, 0.14, 'sand'], [0, 0.24, 0.22, 0.07, 'tan'], [-0.06, 0.16, 0.03, 0.06, 'rust'], [0.06, 0.16, 0.03, 0.06, 'rust']],
  candle: [[0, 0.07, 0.09, 0.22, 'cream'], [0, 0.29, 0.07, 0.09, mat('gold', 1.6)], [0, 0.05, 0.2, 0.04, 'gold']],
  cloth: [[-0.11, 0.08, 0.1, 0.26, 'red'], [0, 0.08, 0.1, 0.26, 'butter'], [0.11, 0.08, 0.1, 0.26, 'sky']],
  ink: [[0, 0.07, 0.2, 0.16, 'navy'], [0, 0.23, 0.09, 0.07, 'navy'], [0.06, 0.28, 0.04, 0.12, 'white']],
};

/** A hanging shop sign: an iron bracket out of the wall, a wooden board across it (seen from both sides of the street), the emblem.
 * Hangs above head height (bottom at 1.85), so nobody walks through it. */
function shopSign(p: THREE.Object3D, x: number, front: number, kind: ShopSign): void {
  const y = 1.85;
  const zc = front + 0.38;
  openBox(p, 0.05, 0.05, 0.62, 'night', x, y + 0.5, front + 0.31);
  box(p, 0.05, 0.46, 0.44, 'walnut', x, y, zc, 0);
  for (const s of [1, -1] as const) {
    plate(p, 0.38, 0.4, 'cream', x + s * 0.03, y + 0.03, zc, s === 1 ? 'x+' : 'x-');
    for (const [dz, dy, dw, dh, c] of SIGN_ART[kind]) plate(p, dw, dh, c, x + s * 0.04, y + dy, zc + dz * s, s === 1 ? 'x+' : 'x-');
  }
}

const mixes = new Map<string, THREE.MeshStandardMaterial>();
/** A tile shade between two tile tones (a third of the way: the bake only reads the colour). */
function tileMix(a: PaletteName, b: PaletteName): THREE.MeshStandardMaterial {
  const key = `${a}>${b}`;
  let m = mixes.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), 0.38), roughness: 0.9 });
    mixes.set(key, m);
  }
  return m;
}

/** One roof slope in tile courses: `len` along the ridge, from the eave (at `run` from the ridge, height y0) up to the ridge (y1).
 * Built in a frame whose +z points DOWN the slope's fall line on the ground; each course is a plate, lifted a hair at its lower edge. */
function slope(p: THREE.Object3D, len: number, run: number, y0: number, y1: number, tiles: readonly [PaletteName, PaletteName], odd: PaletteName, seed: number, snow: boolean, edge: PaletteName = tiles[1]): void {
  const n = Math.max(4, Math.min(6, Math.round(run / 0.4)));
  const tilt = Math.atan2(y1 - y0, run);
  const along = Math.hypot(run, y1 - y0);
  // Owner 4 Dec: the courses read as TILES: every course is laid in tiles of two shades, each row half a tile off the row above
  // (a brick bond), now and then a weathered one; every course is lifted a hair at its lower edge (stepped).
  const m = Math.max(2, Math.round(len / 0.95));
  const tw = len / m;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n; // 0 at the ridge, 1 at the eave
    const shift = i % 2 ? tw / 2 : 0;
    for (let j = 0; j <= (i % 2 ? m : m - 1); j++) {
      const a = Math.max(-len / 2, -len / 2 + j * tw - shift);
      const b = Math.min(len / 2, -len / 2 + (j + 1) * tw - shift);
      if (b - a < 0.02) continue;
      const k = (seed * 7 + i * 13 + j * 29) % 11;
      // The course keeps its own shade (bands, as tile roofs show from afar); every other tile in it is a touch toward the other shade.
      const g = new THREE.Mesh(new THREE.PlaneGeometry(b - a, along / n + 0.03), k === 0 ? mat(odd) : j % 2 ? tileMix(tiles[(i + seed) % 2]!, tiles[(i + seed + 1) % 2]!) : mat(tiles[(i + seed) % 2]!));
      g.rotation.x = -Math.PI / 2 + tilt - 0.05;
      g.position.set((a + b) / 2, y1 - (y1 - y0) * u + 0.014, run * u);
      g.castShadow = true;
      g.receiveShadow = true;
      p.add(g);
    }
  }
  // THICKNESS: a deep fascia board under the eave and a barge board up each verge, so the roof is a slab, not a sheet.
  box(p, len + 0.06, 0.16, 0.1, edge, 0, y0 - 0.15, run - 0.02, 0);
  for (const s of [-1, 1]) {
    const barge = box(p, 0.1, 0.15, along + 0.06, edge, 0, 0, 0, 0);
    barge.rotation.x = tilt;
    barge.position.set(s * (len / 2 + 0.01), (y0 + y1) / 2 - 0.05, run / 2);
  }
  if (snow) {
    // DEEP SNOW: a thick slab over the slope from the ridge almost to the eave.
    const slab = box(p, len + 0.06, 0.15, along * 0.9, 'white', 0, 0, 0, 0);
    slab.rotation.x = tilt;
    slab.position.set(0, y1 - (y1 - y0) * 0.45 + 0.09, run * 0.45);
  }
}

/** The whole roof of a house in its local frame (ridge along x or along z), with gable ends, barge boards and the ridge. */
function roof(p: THREE.Object3D, h: HouseDims, look: FacadeLook, seed: number, snow: boolean): void {
  const r = new THREE.Group();
  // The roof frame: ridge along its own x. A gable-front house turns it a quarter.
  const len = (h.ridge === 'x' ? h.W : h.D + h.jut) + 0.34;
  const mid = h.ridge === 'x' ? h.jut / 2 : 0;
  if (h.ridge === 'z') r.rotation.y = Math.PI / 2;
  r.position.set(h.ridge === 'x' ? 0 : 0, 0, h.ridge === 'x' ? mid : h.jut / 2);
  const eaveY = h.wallH - (h.rise * EAVE) / h.half;
  const odd: PaletteName = roofOddTile(look.tiles);
  for (const s of [1, -1]) {
    const side = new THREE.Group();
    if (s < 0) side.rotation.y = Math.PI;
    slope(side, len, h.half, eaveY, h.ridgeY, look.tiles, odd, seed + (s > 0 ? 0 : 1), snow, snow ? 'white' : look.ridge);
    r.add(side);
  }
  // The ridge cap: a thick beam over the top course, a knob at each end.
  box(r, len + 0.1, 0.17, 0.26, snow ? 'white' : look.ridge, 0, h.ridgeY - 0.07, 0, 0);
  // Gable ends: plaster up to the ridge, a king post and a collar beam.
  const span = h.half - EAVE;
  for (const s of [1, -1] as const) {
    const gx = s * (len / 2 - 0.2);
    gable(r, look.plaster, gx, s, [-span, h.wallH], [span, h.wallH], [0, h.ridgeY - 0.06]);
    plate(r, 0.1, h.rise - 0.2, 'walnut', gx + s * 0.01, h.wallH, 0, s === 1 ? 'x+' : 'x-');
    plate(r, span * 1.1, 0.09, 'walnut', gx + s * 0.01, h.wallH + h.rise * 0.42, 0, s === 1 ? 'x+' : 'x-');
  }
  p.add(r);
  // Dormers on the street slope (ridge along the front only): a small gabled box with a window.
  if (h.ridge === 'x' && look.dormers > 0) {
    const zf = h.D / 2 + h.jut;
    const xs = look.dormers === 1 ? [0] : [-h.W / 4, h.W / 4];
    for (const x of xs) {
      const dz = zf - 0.42;
      const base = h.wallH + 0.02;
      openBox(p, 0.72, 0.62, 0.5, look.plaster, x, base, dz);
      windowAt(p, x, base + 0.14, dz + 0.255, 0.36, 0.34, 'navy', null);
      for (const s of [-1, 1]) {
        const slab = box(p, 0.5, 0.05, 0.72, snow ? 'white' : look.tiles[0], 0, 0, 0, 0);
        slab.position.set(x + s * 0.2, base + 0.74, dz - 0.05);
        slab.rotation.z = -s * 0.7;
      }
      const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([x - 0.36, base + 0.62, dz + 0.25, x + 0.36, base + 0.62, dz + 0.25, x, base + 0.92, dz + 0.25], 3));
      tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      p.add(new THREE.Mesh(tri, mat(look.plaster)));
    }
  }
  if (look.chimney) {
    const c = chimneyLocal(h);
    const base = h.wallH + h.rise * 0.35;
    box(p, 0.42, c.y - base, 0.42, 'slate', c.x, base, c.z, 0);
    box(p, 0.5, 0.08, 0.5, snow ? 'white' : 'steel', c.x, c.y - 0.08, c.z, 0);
    // A clay chimney pot (the smoke rises from it).
    cyl(p, 0.1, 0.14, 0.2, 'clay', c.x, c.y, c.z, 5);
    plate(p, 0.12, 0.12, 'outline', c.x, c.y + 0.204, c.z, 'y');
  }
}

/** YOUR TAVERN's front (TM1 look, kept): warm lit windows, the half-open door with light behind it, its hanging sign. */
function tavernFront(p: THREE.Object3D, w: number, wallH: number, front: number): void {
  const x = 0;
  const t = front + 0.03;
  plate(p, w, 0.12, 'walnut', x, 1.3, t);
  plate(p, w, 0.12, 'walnut', x, wallH - 0.12, t);
  for (const sx of [-w / 2 + 0.06, w / 2 - 0.06]) plate(p, 0.12, wallH - 0.3, 'walnut', x + sx, 0.3, t);
  const glass = mat('orange', 1.2);
  plate(p, 1.62, 1.68, 'walnut', x, 0.3, t);
  plate(p, 1.5, 1.6, mat('orange', 1.1), x, 0.3, t + 0.01);
  box(p, 0.6, 1.6, 0.06, 'oak', x - 0.75, 0.3, front + 0.25, 0).rotation.y = 0.9;
  openBox(p, 1.9, 0.08, 0.26, 'silver', x, 0.22, front + 0.13);
  box(p, 0.08, 0.6, 0.08, 'night', x + 1.1, 2.0, front + 0.3, 0);
  box(p, 0.7, 0.5, 0.06, 'walnut', x + 1.1, 1.5, front + 0.42, 0);
  box(p, 0.22, 0.26, 0.07, 'gold', x + 1.1, 1.62, front + 0.43, 0);
  for (const sx of [-w / 2 + 0.7, w / 2 - 0.7]) windowAt(p, x + sx, 0.75, t, 0.7, 0.6, glass, null);
  for (const sx of [-w / 4, w / 4]) windowAt(p, x + sx, 1.6, t, 0.55, 0.45, glass, 'forest');
}

/** Timbers and plain windows on a side or the back: `face` is a group whose +z looks out of that wall; `len` = the wall's length. */
function plainWall(face: THREE.Object3D, len: number, h: HouseDims, floors: number, stone: boolean, seed: number): void {
  const z = 0.012;
  if (stone) plate(face, len, FLOOR_H0, 'silver', 0, 0, z - 0.004);
  for (const sx of [-len / 2 + 0.06, len / 2 - 0.06]) plate(face, 0.12, h.wallH - (stone ? FLOOR_H0 : 0), 'walnut', sx, stone ? FLOOR_H0 : 0, z);
  for (let f = 1; f < floors; f++) plate(face, len, 0.11, 'walnut', 0, FLOOR_H0 + (f - 1) * FLOOR_H - 0.05, z);
  plate(face, len, 0.11, 'walnut', 0, h.wallH - 0.11, z);
  for (let f = 0; f < floors; f++) {
    if (f === 0 && seed % 2 === 0) continue;
    const y = f === 0 ? 0.6 : FLOOR_H0 + (f - 1) * FLOOR_H + 0.32;
    plainWindow(face, ((seed + f) % 3 - 1) * len * 0.2, y, z + 0.004);
  }
}

/** One HOUSE of the town (never entered) in its look, on its footprint, facing its street. `snow` = deep snow on the roof. */
export function houseFacade(p: THREE.Object3D, b: TownBuilding, look: FacadeLook, snow = false): void {
  const h = dims(b, look.jetty);
  const g = new THREE.Group();
  g.position.set(b.col + b.w / 2, 0, b.row + b.d / 2);
  g.rotation.y = h.yaw;
  p.add(g);
  const { W, D, wallH } = h;
  const seed = b.col * 7 + b.row * 13;
  const stone = look.variant === 'stone' && !look.tavern;
  // The body: the ground floor, and the upper floors (standing out over the street when jettied).
  if (h.jut > 0) {
    box(g, W - 0.06, FLOOR_H0, D - 0.06, look.plaster, 0, 0, 0, 0);
    for (let f = 1; f < b.floors; f++) {
      const j = JETTY * f;
      box(g, W - 0.04, FLOOR_H + (f === b.floors - 1 ? 0 : 0.001), D - 0.06 + j, look.plaster, 0, FLOOR_H0 + (f - 1) * FLOOR_H, j / 2, 0);
      // The jetty's bressummer beam and two brackets under it.
      openBox(g, W, 0.13, 0.1, 'walnut', 0, FLOOR_H0 + (f - 1) * FLOOR_H - 0.06, D / 2 + j - 0.03);
      for (const sx of [-W / 2 + 0.25, W / 2 - 0.25]) openBox(g, 0.1, 0.22, JETTY, 'walnut', sx, FLOOR_H0 + (f - 1) * FLOOR_H - 0.28, D / 2 + j - JETTY / 2);
    }
  } else box(g, W - 0.06, wallH, D - 0.06, look.plaster, 0, 0, 0, 0);
  roof(g, h, look, seed, snow);

  // Sides and back.
  const faces: [number, number, number, number][] = [[Math.PI / 2, W / 2 - 0.03, D, 1], [-Math.PI / 2, W / 2 - 0.03, D, 2], [Math.PI, D / 2 - 0.03, W, 3]];
  for (const [yaw, dist, len, k] of faces) {
    const face = new THREE.Group();
    face.rotation.y = yaw;
    const inner = new THREE.Group();
    inner.position.z = dist;
    face.add(inner);
    g.add(face);
    plainWall(inner, len - 0.06, h, b.floors, stone, seed + k);
  }
  // A lean-to shed against the left side: a low box under one sloping roof, a stack of logs.
  if (look.shed) {
    openBox(g, 0.9, 0.9, D * 0.55, 'oak', 0, 0, 0).position.set(-W / 2 - 0.4, 0.45, -D * 0.1);
    const lid = box(g, 1.1, 0.06, D * 0.55 + 0.2, snow ? 'white' : look.tiles[1], 0, 0, 0, 0);
    lid.position.set(-W / 2 - 0.42, 1.02, -D * 0.1);
    lid.rotation.z = 0.32;
  }

  const front = D / 2;
  if (look.tavern) return tavernFront(g, W, wallH, front);

  // THE FRONT. Floor f's plane stands JETTY * f out.
  const planeOf = (f: number): number => front + (h.jut > 0 ? JETTY * f : 0) + 0.014;
  const lo = planeOf(0);
  const gableFront = h.ridge === 'z';
  const doorX = look.variant === 'braced' ? 0 : -W / 4;
  const winX = look.variant === 'braced' ? W / 3.2 : W / 4;
  if (stone) {
    plate(g, W - 0.04, FLOOR_H0, 'silver', 0, 0, front + 0.006);
    const blocks: [number, number, number][] = [[-W / 2 + 0.4, 0.1, 0.5], [W / 2 - 0.45, 0.72, 0.6], [W / 8, 0.05, 0.44], [-W / 8, 0.95, 0.5]];
    for (const [dx, y, bw] of blocks) plate(g, bw, 0.22, 'steel', dx, y, front + 0.01);
    plate(g, 0.9, 0.14, 'steel', doorX, 1.1, front + 0.012);
  } else {
    for (const sx of [-W / 2 + 0.06, W / 2 - 0.06]) plate(g, 0.12, FLOOR_H0, 'walnut', sx, 0, lo);
    if (look.variant === 'frame') plate(g, 0.12, FLOOR_H0 - 0.05, 'walnut', 0.02 + W * 0.04, 0, lo);
    else windowAt(g, -W / 3.2, 0.6, lo, 0.4, 0.4, 'navy', null);
  }
  if (h.jut === 0) plate(g, W, 0.12, 'walnut', 0, FLOOR_H0 - 0.06, lo);
  doorAt(g, doorX, lo, stone ? 'walnut' : 'oak');
  windowAt(g, winX, 0.62, lo + 0.004, 0.52, 0.44, 'navy', look.shutters);
  if (look.boxes[0]) windowBox(g, winX, 0.62, lo - 0.01, look.boxes[0]);
  // Upper floors: posts, a top beam, two (or three) shuttered windows, braces on the braced house.
  for (let f = 1; f < b.floors; f++) {
    const z = planeOf(f);
    const y0 = FLOOR_H0 + (f - 1) * FLOOR_H;
    const posts = stone ? Math.max(4, Math.round(W / 0.8)) : 2;
    for (let i = 0; i <= posts; i++) plate(g, stone ? 0.09 : 0.12, FLOOR_H - 0.1, 'walnut', -W / 2 + 0.06 + (i * (W - 0.12)) / posts, y0 + 0.05, z);
    plate(g, W, 0.11, 'walnut', 0, y0 + FLOOR_H - 0.11, z);
    if (look.variant === 'braced')
      for (const s of [-1, 1]) {
        const brace = plate(g, 0.09, FLOOR_H * 0.86, 'walnut', s * (W / 2 - 0.36), y0 + 0.08, z);
        brace.rotation.z = s * 0.5;
      }
    const top = f === b.floors - 1;
    const balcony = top && look.balcony;
    const xs = W >= 4.6 ? [-W / 3.4, 0, W / 3.4] : [-W / 4, W / 4];
    for (const x of xs) {
      if (balcony && x === xs[xs.length - 1]) continue;
      windowAt(g, x, y0 + 0.36, z + 0.004, 0.46, 0.44, 'navy', look.shutters);
    }
    if (look.boxes[1] && f === 1) windowBox(g, xs[0]!, y0 + 0.36, z - 0.01, look.boxes[1]);
    if (balcony) {
      // A small wooden balcony: a door-window, a floor on two brackets, a rail and a flower box on the rail.
      const bx = xs[xs.length - 1]!;
      plate(g, 0.52, 0.86, 'walnut', bx, y0 + 0.06, z + 0.004);
      plate(g, 0.42, 0.78, 'navy', bx, y0 + 0.08, z + 0.008);
      openBox(g, 1.0, 0.07, 0.46, 'oak', bx, y0 + 0.0, z + 0.23);
      for (const s of [-1, 1]) openBox(g, 0.07, 0.2, 0.3, 'walnut', bx + s * 0.4, y0 - 0.2, z + 0.15);
      for (const s of [-1, 0, 1]) openBox(g, 0.06, 0.4, 0.06, 'walnut', bx + s * 0.46, y0 + 0.07, z + 0.42);
      openBox(g, 1.0, 0.06, 0.07, 'walnut', bx, y0 + 0.45, z + 0.42);
      openBox(g, 0.8, 0.12, 0.16, 'walnut', bx, y0 + 0.5, z + 0.44);
      openBox(g, 0.72, 0.08, 0.13, 'green', bx, y0 + 0.62, z + 0.44);
      (look.boxes[0] ?? ['red', 'butter', 'white']).forEach((c, i) => openBox(g, 0.13, 0.1, 0.12, c, bx + (i - 1) * 0.22, y0 + 0.68, z + 0.45));
    }
  }
  // A gable-front house: the gable above the top floor carries a small loft window.
  if (gableFront && b.floors > 0) plainWindow(g, 0, wallH + h.rise * 0.22, planeOf(b.floors - 1) + 0.02, 0.36, 0.36);
  if (look.sign) shopSign(g, W / 2 - 0.14, planeOf(b.floors > 1 ? 1 : 0) - 0.014, look.sign);
}
