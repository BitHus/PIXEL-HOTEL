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
import { backLife } from './townBacks3d.ts';
import { chimneyKind, TAVERN_SMOKE_SCALE, TOWN, TOWN_LANDMARKS, townFacades, type FacadeLook, type PaletteName, type ShopSign, type TownBuilding } from '@pixel-hotel/shared';
import { box, mat } from '../kit.ts';
import { landmarkCrown, TOWER_W } from './townLandmarks3d.ts';
import { painted } from '../nature/paint3d.ts';
import { gabledHood, post } from './buildingParts3d.ts';
import { SAILS, shapedHouse } from './townShapes3d.ts';
import { boxFaces, cone, disc, openBox, plate, poly, scallop, shell, tint, tube, wallLantern, type Tone } from './townPieces3d.ts';
import { pillow } from './snowCap3d.ts';
import { chimney, chimneyLocal, dormer, littleSnow, plasterOf, roof, tileTone, WALL_GAP, type HouseDims } from './townRoofs3d.ts';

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
  return { W, D, wallH, jut, ridge, half, eave: EAVE, rise, ridgeY: wallH + rise, yaw: YAW[b.front] ?? 0, bell: b.typeId === 'town_tavern' ? 0 : 0.3 };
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

/** VILLAGE 22 DEC: the windmill's axle end in the world and the way it looks (radians); null without one. squareWorld3d.ts turns the sails. */
export function sailsPose(buildings: readonly TownBuilding[] = TOWN.buildings): { x: number; y: number; z: number; yaw: number } | null {
  const b = buildings.find((q) => q.shape === 'windmill');
  if (!b) return null;
  const yaw = YAW[b.front] ?? 0;
  return { x: b.col + b.w / 2 + Math.sin(yaw) * SAILS.out, y: SAILS.y, z: b.row + b.d / 2 + Math.cos(yaw) * SAILS.out, yaw };
}

/** Where a house's chimney stands (its middle x / z) and its top (world units). */
export function chimneyTop(b: TownBuilding): { x: number; y: number; z: number } {
  const h = dims(b, jettyOf(b));
  const c = chimneyLocal(h, chimneyKind(b));
  const cos = Math.cos(h.yaw);
  const sin = Math.sin(h.yaw);
  return { x: b.col + b.w / 2 + c.x * cos + c.z * sin, y: c.y, z: b.row + b.d / 2 - c.x * sin + c.z * cos };
}

/** The chimney tops of the town (townLook.ts: every other house and the tavern): the smoke rises from these. SQ5: the tavern's plume is
 * TAVERN_SMOKE_SCALE bigger (s = the puff size factor; missing = 1). */
export function townChimneys(): { x: number; y: number; z: number; s?: number }[] {
  const looks = townFacades();
  return TOWN.buildings.filter((_b, i) => looks[i]!.chimney).map((b) => (b.typeId === 'town_tavern' ? { ...chimneyTop(b), s: TAVERN_SMOKE_SCALE } : chimneyTop(b)));
}

/** A window on the plane z: a frame, dark (or lit) glass, a mullion and a transom, a stone sill; shutters (when a colour is given)
 * stand half open on their hinges, so the front has depth. */
function windowAt(p: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, glass: Tone, shutters: PaletteName | null, timber: PaletteName = 'walnut', deep = true): void {
  plate(p, w + 0.1, h + 0.1, timber, x, y - 0.05, z);
  plate(p, w, h, glass, x, y, z + 0.01);
  plate(p, 0.04, h, timber, x, y, z + 0.02);
  plate(p, w, 0.04, timber, x, y + h * 0.62, z + 0.02);
  if (deep) openBox(p, w + 0.26, 0.08, 0.13, 'silver', x, y - 0.12, z + 0.05);
  else plate(p, w + 0.2, 0.06, 'silver', x, y - 0.1, z + 0.03);
  if (shutters)
    for (const s of [-1, 1]) {
      const a = 0.62;
      const hinge = x + s * (w / 2 + 0.05);
      const m = plate(p, 0.22, h + 0.06, shutters, hinge + s * 0.11 * Math.cos(a), y - 0.03, z + 0.03 + 0.11 * Math.sin(a));
      m.rotation.y = -s * a;
    }
}

/** A plain window for sides and backs: a frame, glass, one bar and a stone sill (8 triangles). */
function plainWindow(p: THREE.Object3D, x: number, y: number, z: number, w = 0.44, h = 0.42, timber: PaletteName = 'walnut', glass: Tone = 'navy', full = true, shutters: Tone | null = null): void {
  plate(p, w + 0.1, h + 0.1, timber, x, y - 0.05, z);
  plate(p, w, h, glass, x, y, z + 0.01);
  if (!full) return;
  // 28 DEC: shutters hooked back against the wall in the house's own colour; they take the place of the sill and the mullion.
  if (!shutters) {
    plate(p, 0.05, h, timber, x, y, z + 0.02);
    plate(p, w + 0.24, 0.09, 'silver', x, y - 0.12, z + 0.02);
    return;
  }
  for (const s of [-1, 1]) painted(plate(p, w * 0.48, h + 0.08, shutters, x + s * w * 0.79, y - 0.04, z + 0.03), 'planks');
}

/** A window box under a window: a walnut trough, a bed of leaves and three blooms standing up out of it. */
function windowBox(p: THREE.Object3D, x: number, y: number, z: number, blooms: readonly PaletteName[]): void {
  openBox(p, 0.72, 0.13, 0.18, 'walnut', x, y - 0.18, z + 0.09);
  plate(p, 0.66, 0.15, 'green', x, y - 0.04, z + 0.1, 'y');
  plate(p, 0.6, 0.06, 'forest', x, y - 0.09, z + 0.185);
  blooms.forEach((c, i) => plate(p, 0.14, 0.1, c, x + (i - 1) * 0.21, y - 0.06 + (i % 2) * 0.03, z + 0.12 + (i % 2) * 0.03));
}

/** A plank door on the plane z with its frame, a brass knob, two stone steps and (when `hood`) a little gabled roof on two struts. */
function doorAt(p: THREE.Object3D, x: number, z: number, wood: PaletteName, timber: PaletteName, hood: Tone | null, wide = false, snow = false): void {
  const w = wide ? 1.0 : 0.6;
  plate(p, w + 0.12, 1.12, timber, x, 0.08, z);
  plate(p, w, 1.04, wood, x, 0.08, z + 0.01);
  plate(p, 0.03, 1.0, timber, x, 0.1, z + 0.02);
  if (wide) plate(p, 0.04, 1.04, 'outline', x, 0.08, z + 0.022);
  plate(p, 0.07, 0.07, 'gold', x + w / 3, 0.58, z + 0.02);
  openBox(p, w + 0.46, 0.06, 0.34, 'steel', x, 0, z + 0.17);
  openBox(p, w + 0.26, 0.06, 0.18, 'silver', x, 0.06, z + 0.09);
  if (hood) gabledHood(p, x, 1.16, z, w / 2 + 0.26, 0.42, hood, timber, 'cream');
  if (hood && snow) littleSnow(p, x, z + 0.46, z, w / 2 + 0.26, 1.16 + (w / 2 + 0.26) * 0.72 + 0.02, 1.18);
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

/** A short lying body along x, thick in the middle (a loaf): two tapered 6-sided tubes and both ends closed. */
function lying(p: THREE.Object3D, x: number, y: number, z: number, len: number, r: number, end: number, tone: Tone, flat = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.y = flat;
  p.add(g);
  const lay = new THREE.Group();
  lay.rotation.z = Math.PI / 2;
  g.add(lay);
  tube(lay, r, end, len / 2, tone, 0, -len / 2, 0, 6);
  tube(lay, end, r, len / 2, tone, 0, 0, 0, 6);
  for (const s of [-1, 1]) disc(lay, end, tone, 0, (s * len) / 2, 0, 6).rotation.x = -s * Math.PI / 2;
  return g;
}

/** THE THING that hangs at a shop (owner 24 Dec: no pictures or symbols; the thing itself says whose door it is). (x, y, z) = the middle of its foot. */
function hangingThing(p: THREE.Object3D, x: number, y: number, z: number, kind: ShopSign): void {
  const shelf = (): void => void openBox(p, 0.34, 0.04, 0.26, 'walnut', x, y, z);
  if (kind === 'barrel') cask(p, x, y + 0.19, z, 0.46, 0.18, false);
  else if (kind === 'loaf') {
    lying(p, x, y + 0.11, z, 0.5, 0.17, 0.09, 'tan', 0.72);
    for (const dx of [-0.09, 0.09]) openBox(p, 0.04, 0.03, 0.2, 'sand', x + dx, y + 0.2, z);
  } else if (kind === 'candle') {
    shelf();
    tube(p, 0.11, 0.08, 0.04, 'gold', x, y + 0.04, z, 6);
    tube(p, 0.05, 0.05, 0.2, 'cream', x, y + 0.08, z, 6);
    cone(p, 0.04, 0.11, mat('gold', 1.6), x, y + 0.28, z);
  } else if (kind === 'cloth') {
    lying(p, x, y + 0.24, z, 0.46, 0.1, 0.1, 'rose');
    openBox(p, 0.36, 0.24, 0.03, 'rose', x, y, z + 0.085);
  } else {
    shelf();
    tube(p, 0.08, 0.1, 0.14, 'navy', x - 0.03, y + 0.04, z, 6);
    tube(p, 0.045, 0.045, 0.06, 'navy', x - 0.03, y + 0.18, z, 6);
    openBox(p, 0.05, 0.26, 0.02, 'white', x + 0.04, y + 0.16, z).rotation.z = -0.45;
  }
}

/** A shop's hanging thing: an iron bracket out of the wall and the thing on a short chain, above head height (nobody walks through it). */
function shopSign(p: THREE.Object3D, x: number, front: number, kind: ShopSign): void {
  const y = 1.9;
  const zc = front + 0.38;
  openBox(p, 0.05, 0.05, 0.54, 'night', x, y + 0.5, front + 0.27);
  openBox(p, 0.03, kind === 'barrel' ? 0.14 : 0.24, 0.03, 'night', x, kind === 'barrel' ? y + 0.36 : y + 0.26, zc);
  hangingThing(p, x, y, zc, kind);
}

/** SQ5 YOUR TAVERN'S FRONT (docs/PLAN-SQUARE-POLISH.md SQ5): where the two word boards of the front stand, in the house's own frame
 * (x along the front from its middle, z out of the front plane, y = the board's middle). The words themselves are planes of the stall
 * sign atlas (stalls3d.ts, one draw call); the wooden backs are built here. */
// The plaque HANGS from the eave's front edge (out 0.36, the eave stands 0.3 out): flat on the wall the eave hid it from the town camera.
export const TAVERN_PLAQUE = { x: 0, y: 2.22, out: 0.36, w: 2.08, h: 0.52 } as const;
/** The OPEN / CLOSED board hangs on an iron arm, on the left corner over the beer-garden table (never over a walkway). */
export const TAVERN_BOARD = { x: -2.34, y: 1.6, out: 0.62, w: 1.12, h: 0.28 } as const;

/** A chunky barrel lying along x (the hanging sign) or standing (`up`): two open tubes that bulge at the middle, a dark hoop round the
 * bulge and ONE lid (the top of a standing cask, the +x end of the lying sign: the end the town camera sees). About 42 triangles. */
function cask(p: THREE.Object3D, x: number, y: number, z: number, len: number, r: number, up: boolean): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (!up) g.rotation.z = Math.PI / 2;
  p.add(g);
  const half = len / 2;
  tube(g, r, r * 0.8, half, 'oak', 0, -half, 0, 6);
  tube(g, r * 0.8, r, half, 'oak', 0, 0, 0, 6);
  tube(g, r * 1.04, r * 1.04, 0.07, 'walnut', 0, -0.035, 0, 6);
  // Rotated by +90 deg about z, the group's +y points to -x: the lying sign shows its -y end toward +x.
  const s = up ? 1 : -1;
  const end = disc(g, r * 0.8, 'tan', 0, s * half, 0, 6);
  end.rotation.x = -s * Math.PI / 2;
}

/** 24 DEC (the tavern-house sheet): the tavern's face on the town: a big CROSS GABLE over the door between heavy oak barge boards, a round window
 * framed by a BARREL HOOP in it, on a stone foot that runs round the whole house. It took the place of the two dormers. House frame. */
function tavernGable(p: THREE.Object3D, h: HouseDims, look: FacadeLook, snow: boolean): void {
  const wood = tint('walnut', 'oak', 0.6);
  const iron = tint('dusk', 'slate', 0.5);
  const fall = (h.ridgeY - (h.wallH - (h.rise * h.eave) / h.half)) / h.half;
  const zAt = (y: number): number => (h.ridgeY - y) / fall;
  const front = h.D / 2 + 0.12;
  const out = front + 0.24;
  const [peak, mid, low] = [h.ridgeY - 0.1, h.ridgeY - 0.86, h.wallH - 0.04];
  const [mx, lx] = [0.78, 1.72];
  const [t0, t1] = look.tiles;
  for (const s of [-1, 1] as const) {
    // Two courses, the lower one flatter (a bell-cast roof); each ends in the valley where it meets the main roof.
    const up: [number, number, number] = [s, 1, 0];
    if (!snow) painted(poly(p, tint(t0, t1, 0.05), [[0, peak, out], [0, peak, zAt(peak) - 0.05], [s * mx, mid + 0.05, zAt(mid) - 0.05], [s * mx, mid + 0.05, out]], up), 'tiles');
    painted(poly(p, tint(t0, t1, 0.35), [[s * (mx - 0.04), mid + 0.02, out - 0.01], [s * (mx - 0.04), mid + 0.02, zAt(mid) - 0.05], [s * lx, low, zAt(low) - 0.05], [s * lx, low, out - 0.01]], up), 'tiles');
    // The barge boards: a deep face and the lower edge's end.
    const face = (x0: number, y0: number, x1: number, y1: number): void => void poly(p, wood, [[s * x0, y0 + 0.05, out + 0.01], [s * x1, y1 + 0.05, out + 0.01], [s * x1, y1 - 0.2, out + 0.01], [s * x0, y0 - 0.24, out + 0.01]], [0, 0, 1]);
    face(0, peak, mx, mid + 0.03);
    face(mx, mid + 0.03, lx, low);
    poly(p, wood, [[s * lx, low + 0.05, out + 0.01], [s * lx, low + 0.05, zAt(low)], [s * lx, low - 0.16, zAt(low)], [s * lx, low - 0.16, out + 0.01]], [s, 0, 0]);
  }
  painted(poly(p, plasterOf(look), [[-lx + 0.12, low - 0.12, front], [lx - 0.12, low - 0.12, front], [0, peak - 0.05, front]], [0, 0, 1]), 'plaster');
  // The tie beam over the plaque, the ridge beam with its head.
  openBox(p, lx * 2 - 0.1, 0.15, 0.14, wood, 0, low - 0.16, front + 0.06);
  if (snow) littleSnow(p, 0, out + 0.04, zAt(peak) - 0.05, lx, peak + 0.02, low, { small: false, lobe: 1, thick: 0.17, mid: mx / lx, notch: 0.7, tip: 0.86, yAt: (u) => (u < mx ? peak + ((mid + 0.05 - peak) * u) / mx : mid + 0.05 + ((low - mid - 0.05) * (u - mx)) / (lx - mx)) + 0.03 });
  else shell(p, 0.17, 0.13, out - zAt(peak) + 0.1, look.ridge, 0, peak - 0.02, (out + zAt(peak)) / 2);
  shell(p, 0.24, 0.4, 0.2, wood, 0, peak - 0.28, out + 0.02);
  // The hoop window: an iron band, the oak ring, the lit glass behind a cross.
  const y = low + 0.56;
  const hoop = tube(p, 0.56, 0.56, 0.18, iron, 0, 0, 0, 8);
  hoop.rotation.set(Math.PI / 2, Math.PI / 8, 0);
  hoop.position.set(0, y, front + 0.1);
  const ring = (r: number, c: Tone, dz: number): void => void (disc(p, r, c, 0, y, front + dz, 8).rotation.z = Math.PI / 8);
  ring(0.56, iron, 0.17);
  ring(0.5, 'oak', 0.176);
  ring(0.36, mat('orange', 1.15), 0.184);
  plate(p, 0.06, 0.68, 'walnut', 0, y - 0.34, front + 0.196);
  plate(p, 0.68, 0.06, 'walnut', 0, y - 0.03, front + 0.196);
}

/** The tavern's stone foot and its corner timbers, all round (its front face lies behind tavernFront's own plinth). */
function tavernFoot(p: THREE.Object3D, h: HouseDims): void {
  painted(boxFaces(p, h.W + 0.1, 0.36, h.D, tint('steel', 'silver', 0.4), 0, 0, -0.04, [0, 1, 2, 5]), 'stone');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxFaces(p, 0.22, h.wallH - 0.34, 0.22, tint('walnut', 'oak', 0.6), sx * (h.W / 2 - 0.07), 0.34, sz * (h.D / 2 - 0.05), [0, 1, 4, 5]);
}

/** YOUR TAVERN's front: the landmark of the town (SQ5). A stone plinth, an arched door with one leaf open on the warm room, a fanlight,
 * lanterns either side, the name plaque over the door, the OPEN / CLOSED board on its iron arm, a bench and two casks
 * by the wall, flower boxes under the upper windows and a flagstone DOORSTEP (4 x 2 cells, the plaza's stone) out to the street. */
function tavernFront(p: THREE.Object3D, w: number, wallH: number, front: number): void {
  const t = front + 0.03;
  const d = front + 0.05;
  const glass = mat('orange', 1.2);
  const warm = mat('orange', 1.1);
  // The frame: a stone plinth, corner posts, the top beam, the middle beam broken by the door arch.
  plate(p, w, 0.34, 'silver', 0, 0, t - 0.01);
  plate(p, w, 0.12, 'walnut', 0, wallH - 0.12, t);
  for (const s of [-1, 1]) {
    plate(p, w / 2 - 0.86, 0.12, 'walnut', s * (w / 4 + 0.43), 1.3, t);
  }
  // BIG-TAV-3 (artist 19 Dec, owner 18 Dec): the SAME oak door as inside the tavern (room/shell/outerDoor.ts): walnut jambs under a round
  // walnut head with a stone keystone, two closed oak leaves (plank seams, the meeting seam), iron strap hinges and ring pulls, a small lit
  // grille in the head (the warm room behind it), a two-tread stone step. About the
  // triangles of the old open-leaf door (the square's budget is thin: squareTris.test.ts).
  const head = 1.28;
  const half = (r: number, c: THREE.Material | PaletteName, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 6, 0, Math.PI), typeof c === 'string' ? mat(c) : c);
    m.position.set(0, head, z);
    p.add(m);
    return m;
  };
  for (const s of [-1, 1]) plate(p, 0.14, head, 'walnut', s * 0.57, 0, d);
  half(0.64, 'walnut', d - 0.004);
  plate(p, 0.14, 0.18, 'tan', 0, head + 0.5, d + 0.004);
  plate(p, 1.0, head - 0.06, 'oak', 0, 0.06, d + 0.002);
  half(0.5, 'oak', d + 0.002);
  // Plank seams (they stop under the round head) and the leaves' meeting seam.
  for (const s of [-1, 1]) plate(p, 0.025, head - 0.06 + 0.42, 'walnut', s * 0.25, 0.06, d + 0.006);
  plate(p, 0.04, head - 0.06 + 0.48, 'walnut', 0, 0.06, d + 0.007);
  // Iron strap hinges from the jambs in to the seam, ring pulls by the seam.
  for (const s of [-1, 1]) {
    for (const y of [0.3, 1.0]) plate(p, 0.42, 0.06, 'night', s * 0.27, y, d + 0.01);
    plate(p, 0.07, 0.07, 'dusk', s * 0.09, 0.5, d + 0.012);
  }
  // The lit grille in the head: warm glass behind two iron bars.
  plate(p, 0.24, 0.16, warm, 0, head + 0.1, d + 0.008);
  plate(p, 0.24, 0.025, 'night', 0, head + 0.165, d + 0.012);
  // The step: a stone tread at the door and a wider one under it, out over the doorstep flags.
  openBox(p, 1.5, 0.05, 0.5, 'tan', 0, 0, front + 0.25);
  openBox(p, 1.2, 0.04, 0.26, 'sand', 0, 0.05, front + 0.13);
  // Lanterns either side of the door, the name plaque over it on a walnut board with gold corner studs.
  for (const s of [-1, 1]) wallLantern(p, s * 0.98, 1.08, front);
  // 21 Dec BRAND (one tavern front through the chain): the ONE crimson banner beside the door, as on the title, the land and the map.
  // 24 DEC: on a rod, its foot cut to a point (a flat red plate read as a second door).
  openBox(p, 0.5, 0.05, 0.08, 'walnut', 1.5, 1.2, front + 0.09);
  scallop(p, 'crimson', 1.3, 1.2, 1.7, 1.2, front + 0.1, 0.6, 0.82, 1);
  plate(p, 0.14, 0.14, 'gold', 1.5, 0.78, front + 0.106).rotation.z = Math.PI / 4;
  const P = TAVERN_PLAQUE;
  openBox(p, P.w + 0.14, P.h + 0.14, 0.06, 'walnut', P.x, P.y - P.h / 2 - 0.07, front + P.out - 0.035);
  for (const s of [-1, 1]) {
    plate(p, 0.04, 0.16, 'night', P.x + s * 0.8, P.y + P.h / 2 + 0.06, front + P.out - 0.035);
    for (const yy of [-1, 1]) plate(p, 0.06, 0.06, 'gold', P.x + s * (P.w / 2 + 0.03), P.y + yy * (P.h / 2 + 0.03) - 0.03, front + P.out - 0.003);
  }
  // The OPEN / CLOSED board on two chains under an iron arm with a brace, out of the left corner.
  const B = TAVERN_BOARD;
  const armY = B.y + B.h / 2 + 0.2;
  openBox(p, 0.06, 0.06, B.out + 0.22, 'night', B.x, armY, front + (B.out + 0.22) / 2);
  const brace = plate(p, 0.05, 0.5, 'night', B.x, armY - 0.36, front + 0.2, 'x+');
  brace.rotation.x = -0.72;
  for (const s of [-1, 1]) plate(p, 0.03, 0.2, 'night', B.x + s * 0.34, B.y + B.h / 2, front + B.out);
  openBox(p, 0.74, 0.04, 0.04, 'night', B.x, armY - 0.01, front + B.out);
  openBox(p, B.w + 0.08, B.h + 0.08, 0.04, 'walnut', B.x, B.y - B.h / 2 - 0.04, front + B.out);
  // Ground-floor windows, upper windows with shutters and flower boxes.
  for (const sx of [-w / 2 + 0.7, w / 2 - 0.7]) windowAt(p, sx, 0.75, t, 0.7, 0.6, glass, null, 'walnut', false);
  for (const sx of [-w / 4, w / 4]) {
    windowAt(p, sx, 1.62, t, 0.55, 0.45, glass, 'forest', 'walnut', false);
    windowBox(p, sx, 1.62, t - 0.01, ['red', 'butter', 'white']);
  }
  // A bench under the left window and two casks (a mug on one) by the right one: against the wall, inside the house's own strip.
  openBox(p, 0.9, 0.07, 0.3, 'oak', -1.62, 0.38, front + 0.16);
  for (const s of [-1, 1]) plate(p, 0.07, 0.38, 'walnut', -1.62 + s * 0.36, 0, front + 0.3);
  cask(p, 1.36, 0.27, front + 0.24, 0.54, 0.2, true);
  cask(p, 1.86, 0.25, front + 0.22, 0.5, 0.19, true);
  shell(p, 0.1, 0.13, 0.1, 'cream', 1.36, 0.54, front + 0.24);
  // The DOORSTEP: stone flags, 4 cells wide and 2 deep in front of the door.
  const z0 = front + 0.02;
  // From the front plane to the far edge of the second cell row in front of the house (front = D / 2, the footprint's edge 0.17 further).
  const deep = 0.17 + 2.0 - 0.02;
  // 24 DEC: laid in the painted stone (it was eleven flat plates that read as floor boards).
  painted(plate(p, 4.0, deep, tint('silver', 'tan', 0.3), 0, 0.014, z0 + deep / 2, 'y'), 'stone');
}

/** SQ5: the world pose of one of the tavern front's word boards (TAVERN_PLAQUE / TAVERN_BOARD): its middle and its turn (radians). */
export function tavernBoardPose(b: TownBuilding, which: 'plaque' | 'board'): { x: number; y: number; z: number; yaw: number; w: number; h: number } {
  const h = dims(b, false);
  const s = which === 'plaque' ? TAVERN_PLAQUE : TAVERN_BOARD;
  const lx = s.x;
  const lz = h.D / 2 + s.out + (which === 'board' ? 0.03 : 0);
  const cos = Math.cos(h.yaw);
  const sin = Math.sin(h.yaw);
  return { x: b.col + b.w / 2 + lx * cos + lz * sin, y: s.y, z: b.row + b.d / 2 - lx * sin + lz * cos, yaw: h.yaw, w: s.w, h: s.h };
}

/** The ground floor's build on a wall plane z (`len` long): STONE (silver with a few darker blocks) or BRICK (red with mortar courses
 * and a few paler bricks); nothing for plaster. */
function groundBuild(p: THREE.Object3D, base: FacadeLook['base'], len: number, z: number): void {
  if (base === 'plaster') return;
  // The painted pattern (nature/paint3d.ts) draws the stones and bricks: one plate a wall.
  painted(plate(p, len, FLOOR_H0, base === 'stone' ? tint('silver', 'tan', 0.25) : tint('rust', 'clay', 0.35), 0, 0, z), base === 'stone' ? 'stone' : 'brick');
}

/** Timbers and plain windows on a side or the back: `face` is a group whose +z looks out of that wall; `len` = the wall's length. */
function plainWall(face: THREE.Object3D, len: number, h: HouseDims, floors: number, look: FacadeLook, seed: number, life: { back: boolean; snow: boolean; yard: boolean; bare: boolean } | null, full = true): void {
  const z = 0.012;
  const lowBuilt = look.base !== 'plaster';
  const tim = look.timber;
  groundBuild(face, look.base, len, z - 0.004);
  // The beams and corner posts go round the whole house (frameOf below); the tavern keeps its own flat ones.
  if (look.tavern) {
    for (let f = 1; f < floors; f++) plate(face, len, 0.11, tim, 0, FLOOR_H0 + (f - 1) * FLOOR_H - 0.05, z);
    plate(face, len, 0.11, tim, 0, h.wallH - 0.11, z);
  }
  for (let f = 0; f < floors; f++) {
    if (f === 0 && (seed % 2 === 0 || (life?.back && !life.yard))) continue; // the back door stands there
    const y = f === 0 ? 0.6 : FLOOR_H0 + (f - 1) * FLOOR_H + 0.32;
    const glass: Tone = (seed + f) % 3 === 0 ? mat('orange', 1.05) : tint('navy', 'steel', 0.18);
    plainWindow(face, ((seed + f) % 3 - 1) * len * 0.2, y, z + 0.004, 0.44, 0.42, tim, glass, full && !look.tavern, life && !life.bare ? look.shutters : null);
  }
  if (life?.back && !life.yard) backLife(face, { len, z: z + 0.016, wallH: h.wallH, seed, foot: lowBuilt && !look.tavern ? 0 : 0.3, door: look.shutters, timber: tim, snow: life.snow });
  // Two braces in the top floor's corners: the bare plaster of a side reads as a wall that was built.
  if (!look.tavern && full) {
    const y0 = floors > 1 ? h.wallH - FLOOR_H : 0.3;
    if (floors > 1 || !lowBuilt) for (const s of [-1, 1]) plate(face, 0.11, FLOOR_H * 0.92, tim, s * (len / 2 - 0.42), y0 + 0.05, z).rotation.z = s * 0.42;
  }
}

/** 24 DEC THE FRAME (the town building sheet): what a house stands on and in, all round and PROUD of its walls: a fieldstone foot (or, on a stone or
 * brick ground floor, pale corner piers), thick corner posts, a beam under every upper floor. Local house frame; a jettied floor moves out. */
function frameOf(g: THREE.Object3D, h: HouseDims, look: FacadeLook, floors: number): void {
  const { W, D } = h;
  const tim = look.timber;
  const built = look.base !== 'plaster';
  const end = h.wallH - WALL_GAP;
  if (!built) painted(shell(g, W + 0.12, 0.3, D + 0.12, tint('steel', 'silver', 0.4), 0, 0, 0), 'stone');
  for (let f = 0; f < floors; f++) {
    const j = h.jut > 0 ? JETTY * f : 0;
    const y0 = f === 0 ? (built ? 0 : 0.28) : FLOOR_H0 + (f - 1) * FLOOR_H;
    const y1 = f === floors - 1 ? end : FLOOR_H0 + f * FLOOR_H;
    const pier = built && f === 0;
    // Straight walls: one post runs through all the floors over the first piece.
    if (f > 1 && h.jut === 0) continue;
    const top = f === 1 && h.jut === 0 ? end : pier ? FLOOR_H0 : y1;
    const w = pier ? 0.3 : 0.18;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (look.landmark === 'tower' && sx < 0 && sz > 0) continue; // the bell tower stands on this corner
      const m = post(g, w, top - y0, w, pier ? tint('silver', 'cream', 0.35) : tim, sx * (W / 2 + 0.03 - w / 2), y0, sz > 0 ? D / 2 + j + 0.03 - w / 2 : -D / 2 - 0.03 + w / 2);
      if (pier) painted(m, 'stone');
    }
    if (pier && floors === 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (end > FLOOR_H0) post(g, 0.18, end - FLOOR_H0, 0.18, tim, sx * (W / 2 - 0.06), FLOOR_H0, sz * (D / 2 - 0.06));
    if (f > 0) shell(g, W + 0.05, 0.14, D + j + 0.05, tim, 0, y0 - 0.07, j / 2);
  }
}

/** One HOUSE of the town (never entered) in its look, on its footprint, facing its street. `snow` = deep snow on the roof; `far` = never seen close: plainer snow, bare backs; `yard` = round the
 * tavern's yard: shutters on every side, nothing stacked at the back (the yard's own triangle budget). */
export function houseFacade(p: THREE.Object3D, b: TownBuilding, look: FacadeLook, snow = false, far = false, yard = false): void {
  const h = dims(b, look.jetty);
  const g = new THREE.Group();
  g.position.set(b.col + b.w / 2, 0, b.row + b.d / 2);
  g.rotation.y = h.yaw;
  p.add(g);
  const { W, D, wallH } = h;
  // Never negative (an outskirt house west of the town has a negative column); the same number as before for every town house.
  const seed = ((Math.round(b.col * 7 + b.row * 13) % 9973) + 9973) % 9973; // whole: a house on half a cell got no tile colour (white roofs)
  const plaster = plasterOf(look);
  const tim = look.timber;
  const built = look.base !== 'plaster' && !look.tavern;
  // VILLAGE 22 DEC: cottages, barns, the windmill, the chapel and the workshop have bodies of their own (townShapes3d.ts).
  if (b.shape) {
    shapedHouse(g, b.shape, b, h, look, seed, snow, yard);
    if (look.sign) shopSign(g, W / 2 - 0.14, D / 2, look.sign);
    return;
  }
  const lit = (i: number): Tone => ((seed + i * 2) % 5 < 3 ? mat('orange', 1.05) : 'navy');
  // The body: the ground floor, and the upper floors (standing out over the street when jettied). The ground floor's own sides are
  // hidden by the rest, so it is a box without its bottom (the bake drops it anyway); upper floors are shells.
  if (h.jut > 0) {
    painted(boxFaces(g, W - 0.06, FLOOR_H0, D - 0.06, plaster, 0, 0, 0, [0, 1, 4, 5]), 'plaster');
    for (let f = 1; f < b.floors; f++) {
      const j = JETTY * f;
      painted(shell(g, W - 0.04, FLOOR_H - (f === b.floors - 1 ? WALL_GAP : 0), D - 0.06 + j, plaster, 0, FLOOR_H0 + (f - 1) * FLOOR_H, j / 2), 'plaster');
      // Two brackets under the jetty's beam (frameOf).
      for (const sx of [-W / 2 + 0.25, W / 2 - 0.25]) openBox(g, 0.1, 0.22, JETTY, tim, sx, FLOOR_H0 + (f - 1) * FLOOR_H - 0.28, D / 2 + j - JETTY / 2);
    }
  } else painted(boxFaces(g, W - 0.06, wallH - (look.tavern ? 0 : WALL_GAP), D - 0.06, plaster, 0, 0, 0, [0, 1, 4, 5]), 'plaster');
  roof(g, h, look, seed, snow, far);
  if (!look.tavern) frameOf(g, h, look, b.floors);
  if (look.tavern) {
    tavernFoot(g, h);
    tavernGable(g, h, look, snow);
  }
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
    plainWall(inner, len - 0.06, h, b.floors, look, seed + k, far || (look.tavern && k !== 3) || (yard && k === 2) ? null : { back: k === 3, snow, yard, bare: k === 2 || (yard && k === 1) }, !(yard && (far || k === 2)));
  }
  // A lean-to shed against the left side: a low box under one sloping roof.
  if (look.shed) {
    openBox(g, 0.9, 0.9, D * 0.55, 'oak', 0, 0, 0).position.set(-W / 2 - 0.4, 0.45, -D * 0.1);
    const lid = box(g, 1.1, 0.06, D * 0.55 + 0.2, tileTone(look.tiles[0], 0.2), 0, 0, 0, 0);
    if (snow) pillow(lid, 1.0, D * 0.55 + 0.1, 0.18, 0.02, 0.04, 0);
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
  groundBuild(g, look.base, W - 0.04, front + 0.006);
  if (built) plate(g, look.landmark ? 1.3 : 0.9, 0.14, 'steel', doorX, 1.1, front + 0.012);
  else {
    if (look.variant === 'frame') plate(g, 0.12, FLOOR_H0 - 0.05, tim, 0.02 + W * 0.04, 0, lo);
    else windowAt(g, -W / 3.2, 0.6, lo, 0.4, 0.4, 'navy', null, tim);
  }
  if (b.floors === 1) plate(g, W, 0.12, tim, 0, FLOOR_H0 - 0.06, lo);
  doorAt(g, doorX, lo, built ? 'walnut' : 'oak', tim, look.hood && !look.landmark ? tileTone(look.tiles[0], 0.12) : null, !!look.landmark, snow);
  windowAt(g, winX, 0.62, lo + 0.004, 0.52, 0.44, lit(0), look.awning ? null : look.shutters, tim);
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
    for (let i = 1; i < posts; i++) plate(g, stone ? 0.09 : 0.12, FLOOR_H - 0.1, tim, -W / 2 + 0.06 + (i * (W - 0.12)) / posts, y0 + 0.05, z);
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
      windowAt(g, x, y0 + 0.36, z + 0.004, 0.46, 0.44, lit(f * 3 + xs.indexOf(x)), look.shutters, tim);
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
