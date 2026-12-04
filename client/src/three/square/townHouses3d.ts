// TM7 REAL 3D HOUSES (docs/PLAN-TOWN-CITY.md 5; TM2 fronts kept): the town's houses are BODIES WITH DEPTH on their real footprints
// (w x d cells, 1 to 3 floors) under big TILED ROOFS (townRoofs3d.ts); the ridge runs along the street or the GABLE faces it. Fronts come
// in the three TM2 variants (frame / braced / stone) with shutters, window boxes and trade signs; upper floors may JETTY out, the street
// slope may carry DORMERS, a top floor a BALCONY with a flower box, a side a lean-to SHED; every other house smokes from a CHIMNEY.
// HOUSE LOOK v2 (owner 4 Dec: 'more colour, real shape, facade depth'): limewashed plaster in warm pastels, walnut / Tudor-black / oak
// timbers, BRICK or STONE ground floors, shutters standing half open, windows with sills and a transom, doors on two steps under a
// little pent HOOD, striped AWNINGS over the shop windows, and three LANDMARKS (townLandmarks3d.ts: town hall, bell tower, guild house).
// A house is built in its own frame (local +z = its front) and turned to face its street (shared TownBuilding.front).
// Everything is added to a TEMPLATE and BAKED (squareBake.ts): one mesh per BLOCK of houses, which fades when it hides the avatar
// (townFade3d.ts). TRIANGLES: flat things are PLATES (2), small pieces against a wall OPEN boxes (8); a house is about 300 to 400.
// Original code-built art, Endesga palette names only. No rules here: a house is a blocking data piece; only the tavern has a door.
import * as THREE from 'three';
import { chimneyKind, TOWN, TOWN_LANDMARKS, townFacades, type FacadeLook, type PaletteName, type ShopSign, type TownBuilding } from '@pixel-hotel/shared';
import { box, mat } from '../kit.ts';
import { landmarkCrown, TOWER_W } from './townLandmarks3d.ts';
import { boxFaces, openBox, plate, poly, shell, tint, type Tone } from './townPieces3d.ts';
import { chimney, chimneyLocal, dormer, plasterOf, roof, type HouseDims } from './townRoofs3d.ts';

export { openBox, plate, type PlateFace } from './townPieces3d.ts';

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
 * highest rise. The bell tower's house keeps a shallow roof, so its belfry stands clear over the ridge. */
export const ROOF_PITCHES: readonly { tilt: number; rise: number }[] = [{ tilt: 0.6, rise: 1.5 }, { tilt: 0.72, rise: 1.75 }, { tilt: 0.86, rise: 2.15 }];
export function roofPitch(b: TownBuilding): { tilt: number; rise: number } {
  if (TOWN_LANDMARKS[b.name] === 'tower') return ROOF_PITCHES[0]!;
  // A whole, never-negative pick: outskirt houses (townOutskirts.ts) stand west of the town at negative columns.
  const n = ROOF_PITCHES.length;
  return b.typeId === 'town_tavern' ? ROOF_PITCHES[1]! : ROOF_PITCHES[((Math.round(b.col * 7 + b.row * 13 + b.w * 3 + b.floors) % n) + n) % n]!;
}
/** How far the eaves stand out past the walls (owner 4 Dec: 'overhanging eaves'). */
const EAVE = 0.3;
const JETTY = 0.16;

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
  return { W, D, wallH, jut, ridge, half, eave: EAVE, rise, ridgeY: wallH + rise, yaw: YAW[b.front] ?? 0 };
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

/** Where a house's chimney stands (its middle x / z) and its top (world units). */
export function chimneyTop(b: TownBuilding): { x: number; y: number; z: number } {
  const h = dims(b, jettyOf(b));
  const c = chimneyLocal(h, chimneyKind(b));
  const cos = Math.cos(h.yaw);
  const sin = Math.sin(h.yaw);
  return { x: b.col + b.w / 2 + c.x * cos + c.z * sin, y: c.y, z: b.row + b.d / 2 - c.x * sin + c.z * cos };
}

/** The chimney tops of the town (townLook.ts: every other house and the tavern): the smoke rises from these. */
export function townChimneys(): { x: number; y: number; z: number }[] {
  const looks = townFacades();
  return TOWN.buildings.filter((_b, i) => looks[i]!.chimney).map(chimneyTop);
}

/** A window on the plane z: a frame, dark (or lit) glass, a mullion and a transom, a stone sill; shutters (when a colour is given)
 * stand half open on their hinges, so the front has depth. */
function windowAt(p: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, glass: Tone, shutters: PaletteName | null, timber: PaletteName = 'walnut'): void {
  plate(p, w + 0.1, h + 0.1, timber, x, y - 0.05, z);
  plate(p, w, h, glass, x, y, z + 0.01);
  plate(p, 0.04, h, timber, x, y, z + 0.02);
  plate(p, w, 0.04, timber, x, y + h * 0.62, z + 0.02);
  plate(p, w + 0.2, 0.06, 'silver', x, y - 0.1, z + 0.03);
  if (shutters)
    for (const s of [-1, 1]) {
      const a = 0.62;
      const hinge = x + s * (w / 2 + 0.05);
      const m = plate(p, 0.22, h + 0.06, shutters, hinge + s * 0.11 * Math.cos(a), y - 0.03, z + 0.03 + 0.11 * Math.sin(a));
      m.rotation.y = -s * a;
    }
}

/** A plain window for sides and backs: a frame and glass (4 triangles). */
function plainWindow(p: THREE.Object3D, x: number, y: number, z: number, w = 0.44, h = 0.42, timber: PaletteName = 'walnut'): void {
  plate(p, w + 0.1, h + 0.1, timber, x, y - 0.05, z);
  plate(p, w, h, 'navy', x, y, z + 0.01);
}

/** A window box under a window: a walnut trough, a bed of leaves and three blooms standing up out of it. */
function windowBox(p: THREE.Object3D, x: number, y: number, z: number, blooms: readonly PaletteName[]): void {
  openBox(p, 0.72, 0.13, 0.18, 'walnut', x, y - 0.18, z + 0.09);
  plate(p, 0.66, 0.15, 'green', x, y - 0.04, z + 0.1, 'y');
  plate(p, 0.6, 0.06, 'forest', x, y - 0.09, z + 0.185);
  blooms.forEach((c, i) => plate(p, 0.14, 0.1, c, x + (i - 1) * 0.21, y - 0.06 + (i % 2) * 0.03, z + 0.12 + (i % 2) * 0.03));
}

/** A plank door on the plane z with its frame, a brass knob, two stone steps and (when `hood`) a little pent roof on two brackets. */
function doorAt(p: THREE.Object3D, x: number, z: number, wood: PaletteName, timber: PaletteName, hood: Tone | null, wide = false): void {
  const w = wide ? 1.0 : 0.6;
  plate(p, w + 0.12, 1.12, timber, x, 0.08, z);
  plate(p, w, 1.04, wood, x, 0.08, z + 0.01);
  plate(p, 0.03, 1.0, timber, x, 0.1, z + 0.02);
  if (wide) plate(p, 0.04, 1.04, 'outline', x, 0.08, z + 0.022);
  plate(p, 0.07, 0.07, 'gold', x + w / 3, 0.58, z + 0.02);
  openBox(p, w + 0.46, 0.06, 0.34, 'steel', x, 0, z + 0.17);
  openBox(p, w + 0.26, 0.06, 0.18, 'silver', x, 0.06, z + 0.09);
  if (hood) {
    const hw = w / 2 + 0.2;
    poly(p, hood, [[x - hw, 1.25, z], [x + hw, 1.25, z], [x + hw, 1.13, z + 0.34], [x - hw, 1.13, z + 0.34]], [0, 1, 1]);
    for (const s of [-1, 1]) poly(p, timber, [[x + s * (hw - 0.06), 1.24, z], [x + s * (hw - 0.06), 0.96, z], [x + s * (hw - 0.06), 1.15, z + 0.28]], [1, 0, 0]);
  }
}

/** A striped cloth AWNING over a ground-floor window: four stripes sloping out over the street and a valance along the front. */
function awning(p: THREE.Object3D, x: number, z: number, w: number, cols: readonly [PaletteName, PaletteName]): void {
  const top = 1.2;
  const low = 0.98;
  const out = 0.48;
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (w * i) / n;
    const b = x - w / 2 + (w * (i + 1)) / n;
    poly(p, cols[i % 2]!, [[a, top, z], [b, top, z], [b, low, z + out], [a, low, z + out]], [0, 1, 1]);
  }
  plate(p, w, 0.09, cols[0], x, low - 0.09, z + out);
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

/** The ground floor's build on a wall plane z (`len` long): STONE (silver with a few darker blocks) or BRICK (red with mortar courses
 * and a few paler bricks); nothing for plaster. */
function groundBuild(p: THREE.Object3D, base: FacadeLook['base'], len: number, z: number, seed: number, front: boolean): void {
  if (base === 'plaster') return;
  if (base === 'stone') {
    plate(p, len, FLOOR_H0, 'silver', 0, 0, z);
    if (!front) return;
    const blocks: [number, number, number][] = [[-len / 2 + 0.4, 0.1, 0.5], [len / 2 - 0.45, 0.72, 0.6], [len / 8, 0.05, 0.44], [-len / 8, 0.95, 0.5]];
    for (const [dx, y, bw] of blocks) plate(p, bw, 0.22, 'steel', dx, y, z + 0.004);
    return;
  }
  plate(p, len, FLOOR_H0, tint('rust', 'clay', 0.15), 0, 0, z);
  if (!front) return;
  for (const y of [0.34, 0.7, 1.04]) plate(p, len, 0.025, tint('rust', 'outline', 0.35), 0, y, z + 0.003);
  for (let i = 0; i < 4; i++) plate(p, 0.24, 0.1, 'clay', -len / 2 + 0.3 + (((seed * 31 + i * 47) % 89) / 89) * (len - 0.6), 0.12 + i * 0.27, z + 0.004);
}

/** Timbers and plain windows on a side or the back: `face` is a group whose +z looks out of that wall; `len` = the wall's length. */
function plainWall(face: THREE.Object3D, len: number, h: HouseDims, floors: number, look: FacadeLook, seed: number): void {
  const z = 0.012;
  const lowBuilt = look.base !== 'plaster';
  const tim = look.timber;
  groundBuild(face, look.base, len, z - 0.004, seed, false);
  for (const sx of [-len / 2 + 0.06, len / 2 - 0.06]) plate(face, 0.12, h.wallH - (lowBuilt ? FLOOR_H0 : 0), tim, sx, lowBuilt ? FLOOR_H0 : 0, z);
  for (let f = 1; f < floors; f++) plate(face, len, 0.11, tim, 0, FLOOR_H0 + (f - 1) * FLOOR_H - 0.05, z);
  plate(face, len, 0.11, tim, 0, h.wallH - 0.11, z);
  for (let f = 0; f < floors; f++) {
    if (f === 0 && seed % 2 === 0) continue;
    const y = f === 0 ? 0.6 : FLOOR_H0 + (f - 1) * FLOOR_H + 0.32;
    plainWindow(face, ((seed + f) % 3 - 1) * len * 0.2, y, z + 0.004, 0.44, 0.42, tim);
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
  // Never negative (an outskirt house west of the town has a negative column); the same number as before for every town house.
  const seed = (((b.col * 7 + b.row * 13) % 9973) + 9973) % 9973;
  const plaster = plasterOf(look);
  const tim = look.timber;
  const built = look.base !== 'plaster' && !look.tavern;
  // The body: the ground floor, and the upper floors (standing out over the street when jettied). The ground floor's own sides are
  // hidden by the rest, so it is a box without its bottom (the bake drops it anyway); upper floors are shells.
  if (h.jut > 0) {
    boxFaces(g, W - 0.06, FLOOR_H0, D - 0.06, plaster, 0, 0, 0, [0, 1, 2, 4, 5]);
    for (let f = 1; f < b.floors; f++) {
      const j = JETTY * f;
      shell(g, W - 0.04, FLOOR_H, D - 0.06 + j, plaster, 0, FLOOR_H0 + (f - 1) * FLOOR_H, j / 2);
      // The jetty's bressummer beam and two brackets under it.
      openBox(g, W, 0.13, 0.1, tim, 0, FLOOR_H0 + (f - 1) * FLOOR_H - 0.06, D / 2 + j - 0.03);
      for (const sx of [-W / 2 + 0.25, W / 2 - 0.25]) openBox(g, 0.1, 0.22, JETTY, tim, sx, FLOOR_H0 + (f - 1) * FLOOR_H - 0.28, D / 2 + j - JETTY / 2);
    }
  } else shell(g, W - 0.06, wallH, D - 0.06, plaster, 0, 0, 0);
  roof(g, h, look, seed, snow);
  if (h.ridge === 'x' && look.dormers > 0 && look.landmark !== 'guild') for (const x of look.dormers === 1 ? [0] : [-W / 4, W / 4]) dormer(g, h, look, x, snow);
  if (look.chimney) chimney(g, h, look.chimneyKind, snow);
  landmarkCrown(g, h, look, snow);

  // Sides and back.
  const faces: [number, number, number, number][] = [[Math.PI / 2, W / 2 - 0.03, D, 1], [-Math.PI / 2, W / 2 - 0.03, D, 2], [Math.PI, D / 2 - 0.03, W, 3]];
  for (const [yaw, dist, len, k] of faces) {
    const face = new THREE.Group();
    face.rotation.y = yaw;
    const inner = new THREE.Group();
    inner.position.z = dist;
    face.add(inner);
    g.add(face);
    plainWall(inner, len - 0.06, h, b.floors, look, seed + k);
  }
  // A lean-to shed against the left side: a low box under one sloping roof.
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
  const doorX = look.variant === 'braced' || look.landmark ? 0 : -W / 4;
  const winX = look.variant === 'braced' || look.landmark ? W / 3.2 : W / 4;
  groundBuild(g, look.base, W - 0.04, front + 0.006, seed, true);
  if (built) plate(g, look.landmark ? 1.3 : 0.9, 0.14, 'steel', doorX, 1.1, front + 0.012);
  else {
    for (const sx of [-W / 2 + 0.06, W / 2 - 0.06]) plate(g, 0.12, FLOOR_H0, tim, sx, 0, lo);
    if (look.variant === 'frame') plate(g, 0.12, FLOOR_H0 - 0.05, tim, 0.02 + W * 0.04, 0, lo);
    else windowAt(g, -W / 3.2, 0.6, lo, 0.4, 0.4, 'navy', null, tim);
  }
  if (h.jut === 0) plate(g, W, 0.12, tim, 0, FLOOR_H0 - 0.06, lo);
  doorAt(g, doorX, lo, built ? 'walnut' : 'oak', tim, look.hood && !look.landmark ? (snow ? 'white' : look.tiles[0]) : null, !!look.landmark);
  windowAt(g, winX, 0.62, lo + 0.004, 0.52, 0.44, 'navy', look.awning ? null : look.shutters, tim);
  if (look.boxes[0]) windowBox(g, winX, 0.62, lo - 0.01, look.boxes[0]);
  if (look.awning) awning(g, winX, lo, 0.92, look.awning);
  if (look.landmark && look.landmark !== 'tower') windowAt(g, -winX, 0.62, lo + 0.004, 0.52, 0.44, 'navy', look.shutters, tim);
  // The bell tower stands on the front's left corner: nothing is drawn behind it.
  const hidden = (x: number): boolean => look.landmark === 'tower' && x - 0.4 < -W / 2 + TOWER_W;
  // Upper floors: posts, a top beam, two (or three) shuttered windows, braces on the braced house.
  for (let f = 1; f < b.floors; f++) {
    const z = planeOf(f);
    const y0 = FLOOR_H0 + (f - 1) * FLOOR_H;
    const stone = look.variant === 'stone';
    const posts = stone ? Math.max(4, Math.round(W / 0.8)) : 2;
    for (let i = 0; i <= posts; i++) plate(g, stone ? 0.09 : 0.12, FLOOR_H - 0.1, tim, -W / 2 + 0.06 + (i * (W - 0.12)) / posts, y0 + 0.05, z);
    plate(g, W, 0.11, tim, 0, y0 + FLOOR_H - 0.11, z);
    if (look.variant === 'braced')
      for (const s of [-1, 1]) {
        const brace = plate(g, 0.09, FLOOR_H * 0.86, tim, s * (W / 2 - 0.36), y0 + 0.08, z);
        brace.rotation.z = s * 0.5;
      }
    const top = f === b.floors - 1;
    const balcony = top && look.balcony;
    const xs = W >= 4.6 ? [-W / 3.4, 0, W / 3.4] : [-W / 4, W / 4];
    for (const x of xs) {
      if (balcony && x === xs[xs.length - 1]) continue;
      if ((top && look.landmark === 'hall' && x === 0) || hidden(x)) continue;
      windowAt(g, x, y0 + 0.36, z + 0.004, 0.46, 0.44, 'navy', look.shutters, tim);
    }
    if (look.boxes[1] && f === 1) windowBox(g, xs[0]!, y0 + 0.36, z - 0.01, look.boxes[1]);
    if (balcony) {
      // A small wooden balcony: a door-window, a floor on two brackets, a rail and a flower box on the rail.
      const bx = xs[xs.length - 1]!;
      plate(g, 0.52, 0.86, tim, bx, y0 + 0.06, z + 0.004);
      plate(g, 0.42, 0.78, 'navy', bx, y0 + 0.08, z + 0.008);
      openBox(g, 1.0, 0.07, 0.46, 'oak', bx, y0 + 0.0, z + 0.23);
      for (const s of [-1, 1]) openBox(g, 0.07, 0.2, 0.3, tim, bx + s * 0.4, y0 - 0.2, z + 0.15);
      for (const s of [-1, 0, 1]) plate(g, 0.06, 0.4, tim, bx + s * 0.46, y0 + 0.07, z + 0.42);
      openBox(g, 1.0, 0.06, 0.07, tim, bx, y0 + 0.45, z + 0.42);
      windowBox(g, bx, y0 + 0.66, z + 0.36, look.boxes[0] ?? ['red', 'butter', 'white']);
    }
  }
  // A gable-front house: the gable above the top floor carries a small loft window (the town hall's carries its clock).
  if (gableFront && look.landmark !== 'hall') plainWindow(g, 0, wallH + h.rise * 0.22, planeOf(b.floors - 1) + 0.02, 0.36, 0.36, tim);
  if (look.sign) shopSign(g, W / 2 - 0.14, planeOf(b.floors > 1 ? 1 : 0) - 0.014, look.sign);
}
