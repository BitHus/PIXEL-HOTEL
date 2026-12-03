// TM2 TOWN LOOK PASS (docs/PLAN-TOWN-MAP.md 2 + 5): the 16 timber-frame HOUSE FACADES of the town in three variants (shared townLook.ts
// picks which): 'frame' (posts and beams), 'braced' (a jettied upper floor with diagonal braces) and 'stone' (a stone ground floor under
// close-set posts). Every front gets shutters, most a window box with flowers, a few a hanging shop sign; gable ends are closed.
// Original code-built art, Endesga palette names only. Everything here is added to the square's static TEMPLATE and BAKED (squareBake.ts).
// TRIANGLES: things that lie flat on a wall (timbers, glass, shutters, doors) are PLATES (one quad = 2 triangles, was a 12-triangle box),
// and small pieces against a wall are OPEN boxes (no back, no underside = 8). A richer front costs about the same as the TM1 one.
// No rules here: a facade is a blocking data piece (never entered); only the tavern's door is a way in (square3d.ts).
import * as THREE from 'three';
import { buildingCols, buildingRows, TOWN, townFacades, type FacadeLook, type PaletteName, type ShopSign, type TownBuilding } from '@pixel-hotel/shared';
import { box, mat } from '../kit.ts';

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

/** The body of a facade in world units (cells): shared by the builder, the smoke and the tests. */
export interface FacadeBox {
  /** Middle x, middle z, the front plane's z. */
  x: number;
  z: number;
  front: number;
  w: number;
  d: number;
  wallH: number;
  /** The ridge's height. */
  ridgeY: number;
}

const ROOF_TILT = 0.6;

export function facadeBox(b: TownBuilding): FacadeBox {
  const cw = buildingCols(b.typeId);
  const cd = buildingRows(b.typeId);
  const w = cw - 0.15;
  const d = cd - 0.4;
  const z = b.row + 0.15 + d / 2;
  const wallH = b.typeId === 'town_tavern' ? 2.9 : 2.5;
  return { x: b.col + cw / 2, z, front: z + d / 2, w, d, wallH, ridgeY: wallH + Math.tan(ROOF_TILT) * (d / 2 + 0.3) };
}

/** Where a house's chimney stands (its middle x / z) and its top (world units). */
export function chimneyTop(b: TownBuilding): { x: number; y: number; z: number } {
  const f = facadeBox(b);
  return { x: f.x + f.w / 2 - 0.7, y: f.wallH + 1.15, z: f.z - 0.35 };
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

/** The roof every variant shares: two tilted slabs with a ridge, closed gable ends with a timber A, a chimney (when the look has one). */
function roof(p: THREE.Object3D, f: FacadeBox, b: TownBuilding, look: FacadeLook, snow: boolean): void {
  const { x, z, w, d, wallH } = f;
  const half = d / 2 + 0.3;
  const len = half / Math.cos(ROOF_TILT);
  for (const s of [-1, 1]) {
    const slab = box(p, w + 0.4, 0.12, len, b.roof as PaletteName, 0, 0, 0, 0);
    slab.position.set(x, wallH + Math.tan(ROOF_TILT) * half * 0.5, z + s * half * 0.5);
    slab.rotation.x = s * ROOF_TILT;
    // Midwinter: a band of snow on the upper part of each slope (a plate lying on the slab).
    if (snow) {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.3, len * 0.55).rotateX(-Math.PI / 2), mat('white'));
      cap.position.set(0, 0.065, -s * len * 0.2);
      cap.receiveShadow = true;
      slab.add(cap);
    }
  }
  box(p, w + 0.44, 0.14, 0.18, 'walnut', x, f.ridgeY - 0.06, z, 0);
  // Gable ends: plaster up to the ridge with a king post (TM1 left them open: you looked under the roof from the side).
  for (const s of [1, -1] as const) {
    const gx = x + s * (w / 2 - 0.03);
    gable(p, look.plaster, gx, s, [z - d / 2 + 0.03, wallH], [z + d / 2 - 0.03, wallH], [z, f.ridgeY - 0.1]);
    plate(p, 0.1, f.ridgeY - 0.2 - wallH, 'walnut', gx + s * 0.01, wallH, z, s === 1 ? 'x+' : 'x-');
    plate(p, d - 0.06, 0.1, 'walnut', gx + s * 0.01, wallH - 0.1, z, s === 1 ? 'x+' : 'x-');
  }
  if (look.chimney) {
    const c = chimneyTop(b);
    box(p, 0.4, 0.85, 0.4, 'slate', c.x, c.y - 0.85, c.z, 0);
    plate(p, 0.24, 0.24, 'outline', c.x, c.y + 0.005, c.z, 'y');
    if (snow) plate(p, 0.4, 0.08, 'white', c.x, c.y + 0.004, c.z + 0.16, 'y');
  }
}

/** YOUR TAVERN's front (TM1 look, kept): warm lit windows, the half-open door with light behind it, its hanging sign. */
function tavernFront(p: THREE.Object3D, f: FacadeBox): void {
  const { x, w, wallH, front } = f;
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

/** One HOUSE FACADE of the town (never entered) in its look. `snow` = a festival with snow (bands of snow on the roof). */
export function houseFacade(p: THREE.Object3D, b: TownBuilding, look: FacadeLook, snow = false): void {
  const f = facadeBox(b);
  const { x, z, w, d, wallH, front } = f;
  box(p, w - 0.06, wallH, d - 0.06, look.plaster, x, 0, z, 0);
  roof(p, f, b, look, snow);
  if (look.tavern) return tavernFront(p, f);

  // Where the upper floor's front plane is (the 'braced' house juts out), and the timber layer on each floor.
  const jut = look.variant === 'braced' ? 0.18 : 0;
  const lo = front + 0.03;
  const up = front + jut + 0.03;
  const doorX = look.variant === 'braced' ? x : x - w / 4;
  const winX = look.variant === 'braced' ? x + w / 3.2 : x + w / 4;

  if (look.variant === 'braced') {
    // The jettied upper floor: a slab of plaster standing proud of the wall on a heavy beam, diagonal braces in its outer panels.
    openBox(p, w - 0.06, wallH - 1.36, jut, look.plaster, x, 1.36, front + jut / 2);
    openBox(p, w, 0.14, jut + 0.06, 'walnut', x, 1.24, front + (jut + 0.06) / 2);
    plate(p, w, 0.12, 'walnut', x, wallH - 0.12, up);
    for (const sx of [-w / 2 + 0.06, w / 2 - 0.06, 0]) plate(p, 0.12, wallH - 1.5, 'walnut', x + sx, 1.38, up);
    for (const s of [-1, 1]) {
      const brace = plate(p, 0.1, 1.05, 'walnut', x + s * (w / 2 - 0.42), 1.42, up);
      brace.rotation.z = s * 0.62;
    }
    for (const sx of [-w / 2 + 0.06, w / 2 - 0.06]) plate(p, 0.12, 1.24, 'walnut', x + sx, 0, lo);
    // A second, smaller ground window left of the door.
    windowAt(p, x - w / 3.2, 0.62, lo, 0.42, 0.42, 'navy', null);
  } else if (look.variant === 'stone') {
    // A stone ground floor (front and both sides) with a few darker blocks, close-set posts above.
    plate(p, w - 0.04, 1.3, 'silver', x, 0, front + 0.01);
    for (const s of [1, -1] as const) plate(p, d - 0.05, 1.3, 'silver', x + s * (w / 2 - 0.02), 0, z, s === 1 ? 'x+' : 'x-');
    const blocks: [number, number, number][] = [[-w / 2 + 0.4, 0.1, 0.5], [w / 2 - 0.45, 0.72, 0.6], [w / 8, 0.05, 0.44], [-w / 8, 0.95, 0.5]];
    for (const [dx, y, bw] of blocks) plate(p, bw, 0.22, 'steel', x + dx, y, front + 0.02);
    plate(p, w, 0.12, 'walnut', x, 1.3, lo);
    plate(p, w, 0.12, 'walnut', x, wallH - 0.12, up);
    const posts = Math.max(4, Math.round(w / 0.8));
    for (let i = 0; i <= posts; i++) plate(p, 0.09, wallH - 1.54, 'walnut', x - w / 2 + 0.05 + (i * (w - 0.1)) / posts, 1.42, up);
    plate(p, 0.9, 0.14, 'steel', doorX, 1.1, front + 0.02);
  } else {
    // 'frame': a sill beam, a top beam, corner and middle posts (the TM1 front).
    plate(p, w, 0.12, 'walnut', x, 1.3, lo);
    plate(p, w, 0.12, 'walnut', x, wallH - 0.12, up);
    for (const sx of [-w / 2 + 0.06, w / 2 - 0.06, 0]) plate(p, 0.12, wallH - 0.3, 'walnut', x + sx, 0.3, lo);
  }

  doorAt(p, doorX, lo, look.variant === 'stone' ? 'walnut' : 'oak');
  windowAt(p, winX, 0.65, lo + 0.005, 0.55, 0.45, 'navy', look.shutters);
  for (const sx of [-w / 4, w / 4]) windowAt(p, x + sx, 1.62, up + 0.005, 0.5, 0.45, 'navy', look.shutters);
  if (look.boxes[0]) windowBox(p, winX, 0.65, front, look.boxes[0]);
  if (look.boxes[1]) windowBox(p, x - w / 4, 1.62, front + jut, look.boxes[1]);
  if (look.sign) shopSign(p, x + w / 2 - 0.14, front + jut, look.sign);
}
