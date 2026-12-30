// 3D test: the building (floor, cut-away walls, decor) and the little island around it, from the shared room data.
import * as THREE from 'three';
import { leafTexture } from './nature/foliage.ts';
import { woodGeometry } from './outdoors/woodlandKit.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { innDoorCells } from './room/doorCells.ts';
import { gardenEdge, stairsLantern, cellarHatch, cellarLanterns } from './room/doors3d.ts';
import { suiteLanterns } from './room/doors3d.ts';
import { BUILD_CELL, cellarLoamCells, doorX, doorY, floorStyleAt, innDoorSpots, isPublicRoomId, isTavernHall, kitchenRoomRect, type PaletteName, rectInsideFloor, type Room, type RoomKind, roomApart, wallPieceHasWindow, wallPieceIndex, wallPieces } from '@pixel-hotel/shared';
import { apartFloorLook, apartUnits, buildApartShell, VAT_LINTEL_Y, vatAlcove, YARD_VAT } from './room/shell/apartShell.ts';
import { ball, box, cyl, flame, flameFactor, hex, mat, reducedMotion, U } from './kit.ts';
import { buildYard } from './yard/yard3d.ts';
import { flameInstanced } from './fx/flame3d.ts';
import { fatBarrel } from './models/chunky.ts';
import { houseMaterial, houseVertices } from './room/houseMaterial.ts';
import { mergeStatic, ROOM_CHUNK } from './room/mergeStatic.ts';
import { type BigVault, buildBigVault, VAULT_LAMPS } from './room/shell/bigVault.ts';
import { buildCellarShell, type CellarLayout, cellarLayout, type CellarShell, LANTERN_POWER } from './room/shell/cellarShell.ts';
import { buildLoamBed } from './room/shell/loamBed.ts';
import { buildKitchenShell, HEARTH_LINTEL_Y, type KitchenLayout, kitchenLayout, type KitchenShell, type ShellFlame } from './room/shell/kitchenShell.ts';
import { tavernWindow } from './room/shell/tavernWindows.ts';
import { buildBackBar, openSquareHall } from './room/shell/backBar.ts';
import { buildDoorRunner, buildEntryRunner } from './room/shell/entryRunner.ts';
import { buildOuterDoor, buildOuterStep, buildStepLanterns } from './room/shell/outerDoor.ts';
import { buildHallInlay } from './room/shell/hallInlay.ts';
import { buildFloorBorders, buildHomeFloor, homeWallFrame, homeWallPiece, isHomeRoom } from './room/shell/homeRoom.ts';
import { createFloorWear } from './room/shell/floorWear.ts';
import { buildHallBanners } from './room/shell/hallBanners.ts';
import { buildWornSpots } from './room/shell/wornLook.ts';
import { type HearthAt, nearHearth } from './room/hearthSide.ts';
import { HEARTH_FLAMES, HEARTH_MOUTH, HEARTH_TOP, hallHearth, hearthPlace } from './room/shell/hallHearth.ts';
import { buildWallCalendar, calendarBox, calendarSpot } from './room/shell/wallCalendar.ts';
import { braceFits, sconceFits, wallThings } from './room/shell/wallClutter.ts';
import { roomWarmth, warmShare } from './tavern/hearthWarmth.ts';
import { shellLow, shellOn, tavernLeanOn } from './room/shell/shellFlags.ts';
import { buildHallShell, HALL_BASE, HALL_LAMPS } from './castle/hallShell.ts';
import type { Lamplit } from './core/stage.ts';
import { type PoolDisc, poolGeometry, poolMaterial, wallSpans, type YieldBox } from './room/shell/shellKit.ts';
import type { PoolSpot } from './room/shell/lightPoolPlan.ts';
import { BEAM, FOOTING, IRON, PANEL, RAIL, STONE, STONE_DARK, STONE_LIT, SANDSTONE, SANDSTONE_LIT } from './room/shell/tones.ts';
import { dressWall } from './room/shell/styleDress.ts';
import { LIMEWASH } from './room/houseMaterial.ts';
import { lookFor, type StyleLook, styleMaterial, WALL_SPAN } from './room/styleLooks.ts';

const WALL_H = 2.3;
/** SAVE 92: the three lamps of the big hall: by the table and the hearth, over the open middle, and before the kitchen and the cellar door. */
const bigHallLamps = (cols: number, rows: number): readonly (readonly [number, number])[] => [[7.2, rows - 8], [cols * 0.55, rows - 6], [cols * 0.84, rows - 7.5]];
/** The hall hearth's light, its floor pool, and how long the fire takes to wake from its ember (s; STORY 23 DEC). */
const HEARTH_LIGHT = 9;
const HEARTH_POOL = 0.26;
const HEARTH_POOL_R = 2.6;
const HEARTH_WAKE_S = 1.4;
const LOW = 0.12;
/** The floor pools' candle light and how much of their old strength the pale floor takes (24 Dec). */
const CANDLE_POOL = new THREE.Color('#e89c62'); // 24 Dec: a step softer, the walls read orange on a wide screen
const POOL_K = 0.9;
/** The kitchen tiles' look before TAVERN LOOK 13 DEC (shown under ?shell=0). */
const OLD_KITCHEN_TILES: StyleLook = { pattern: 'tiles', colors: ['slate', 'steel', 'dusk'] };
/** The bare cellar's look before CELLAR 13 DEC (shown under ?shell=0). */
const OLD_CELLAR: Record<'floor' | 'wall', StyleLook> = { floor: { pattern: 'flagstones', colors: ['slate', 'dusk', 'outline'] }, wall: { pattern: 'stone', colors: ['slate', 'dusk', 'steel'] } };

interface Wall {
  group: THREE.Group;
  /** Points out of the room. */
  nx: number;
  nz: number;
}

export interface World {
  group: THREE.Group;
  floor: THREE.Mesh[];
  /** Lowers the walls that stand between the camera and the room. */
  cutaway(camX: number, camZ: number, dt: number): void;
  animate(t: number): void;
  /** Tavern only. Ease the height of the hall fire from quiet to roaring (0..1). */
  hearthCheer?(lift: number, dt: number): void;
  /** STORY 23 DEC: the floor point (units) in front of the hall hearth, null = this tavern has none (a wall piece stands there). */
  /** `back` = it stands in the back wall (the big tavern), the room lies on its +z side; else the west wall, the room on its +x side. */
  hearthAt?: HearthAt | null;
  /** STORY 23 DEC: the hall hearth burns (default) or is cold with one ember; a change eases in, the first call after a rebuild does not. */
  hearthLit?(on: boolean): void;
  /** QUIET JOBS 23 DEC: false while the hall hearth is still cold. */
  hearthBurns?(): boolean;
  /** QUIET JOBS 23 DEC: how high the hall fire burns (0..1, shared quietJobs.ts fireLevel); a fresh log eases it up. */
  hearthFuel?(level: number, dt: number): void;
  /** The hall fire's warmth for the whole room (0 = cold, 1 = the approved light; tavern/hearthWarmth.ts). */
  hearthWarmth?(): number;
  windowGlass: THREE.MeshStandardMaterial;
  /** Optional: night (true) or day changed (outdoor fireflies, lanterns). */
  night?(on: boolean): void;
  /** Optional, every frame before drawing: hide static parts the camera cannot see (SQ3: the castle square's tight box cull). */
  cull?(camera: THREE.Camera): void;
  /** Optional (TAVERN LOOK 13 DEC, plan S3): the room shell's shelves and pans step aside for these placed wall items (world boxes). */
  shellYield?(items: readonly YieldBox[]): void;
  /** Optional (TAVERN LOOK 13 DEC slice 2, plan L1 / T2): the warm light pools of the placed tables and stations (room/shell/lightPoolPlan.ts). */
  shellPools?(spots: readonly PoolSpot[]): void;
  /** Optional (T13C-1): the shell plan this world was built with (shellPlanKey); the room view rebuilds when the wall items change it. */
  shellKey?: string;
  /** Optional (R22-KITCHEN-2): the middle of the cellar's ledger board (world units); null while its wall is lowered or a wall item hangs there. */
  ledgerBoard?(): THREE.Vector3 | null;
  /** Optional (Bouwlijst 55): the tavern's wall calendar as a box to tap; null while its wall is lowered or a wall item hangs there. */
  wallCalendar?(): THREE.Box3 | null;
  /** Optional (T13C-5, artist 17 Dec): the scene's sky colour in this room over night and day (the cellar under the tavern: dark earth). */
  backdrop?: string;
  /** Optional (TAVERN 24 DEC): lamp-lit indoors: dusk with candle light at night (stage.ts setLamplit). */
  lamplit?: Lamplit;
  /** Optional (CELLAR 24 DEC): where the room's three lamps hang (world x, z); absent = spread over the room (stage.ts addLamps). */
  lampSpots?: readonly (readonly [number, number])[];
  /** Optional (30 Dec, the big cellar): every frame: a pillar or the stair between the camera and the doll goes see-through. */
  seeThrough?(avatar: { x: number; z: number }, g: { x: number; z: number }): void;
  /** Optional (THE PARK 24 DEC): out of doors: no ceiling lamps (stage.ts setOpenAir). */
  openAir?: boolean;
}

/** OUTDOOR kinds (farm, lakeside) build their own ground instead of the tavern building (outdoors/farmScene.ts, lakeScene.ts). */
const OUTDOOR = new Map<RoomKind, (room: Room) => World>();
export function registerWorld(kinds: readonly RoomKind[], build: (room: Room) => World): void {
  for (const k of kinds) OUTDOOR.set(k, build);
}
/** A DATA room with its own ground by shape id (CS1: the castle square, shape 'castle_square'); wins over the kind. */
const BY_SHAPE = new Map<string, (room: Room) => World>();
export function registerShapeWorld(shape: string, build: (room: Room) => World): void {
  BY_SHAPE.set(shape, build);
}

/** DRAW1b 22 Dec: the tavern's own bare floor, wide boards that read at phone size. */
const TAVERN_BOARDS: StyleLook = { pattern: 'boards', colors: ['oak', 'walnut', 'tan'] };
/** 24 Dec: the floor of your own room, a parquet of plain oak (the palette's oak on walnut read orange). */
const HOME_PARQUET: StyleLook = { pattern: 'parquet', colors: ['oak', 'walnut', 'tan'] };

/** 25 Dec: the castle's great hall: uneven flags in warm grey (the sheet zaal). */
const HALL_FLAGS: StyleLook = { pattern: 'hallstone', colors: ['silver', 'steel', 'slate'] };

/** Wall upper-part materials: the tavern's bare wall alternates sand / tan, a style (or the hotel and cellar interior) is one textured material. */
function wallUppers(room: Room): THREE.Material[] {
  if (room.wallStyle === 'bare' && room.kind === 'shop') return LIMEWASH;
  const look = room.kind === 'cellar' && room.wallStyle === 'bare' && !shellOn() ? OLD_CELLAR.wall : lookFor('wall', room.wallStyle, room.kind);
  return [styleMaterial('wall', look)];
}

/** TAVERN LOOK 13 DEC: a kitchen wall piece (stone footing, limewash, no rail) and a piece over the cooking hearth (only above its lintel). */
interface PieceLook {
  /** 24 Dec: your own hotel room (room/shell/homeRoom.ts). */
  home?: boolean;
  kitchen?: boolean;
  /** TAVERN LOOK 13 DEC slice 2 (plan A1, A2, A6): a tavern piece in the timber frame: brick footing, wall plate, posts, braces, sconces. */
  frame?: boolean;
  /** TAVERN CLUTTER 18 DEC (room/shell/wallClutter.ts): false = this post's sconce / brace would sit on a window, lantern or door. */
  sconce?: boolean;
  brace?: boolean;
  /** CELLAR 13 DEC: a cellar piece: a rough stone footing, no wooden rail, no pilaster (the shell's ribs stand there). */
  cellar?: boolean;
  /** K1 22 DEC: the brewhouse: the cellar piece in the kitchen's warm stone (its slate footing and sills read as a blue band). */
  brew?: boolean;
  /** The piece starts at this height (the hearth below it is the shell's). */
  cutBelow?: number;
  /** The hall hearth's mouth goes through this piece: its middle along the piece (local x, may lie outside it). */
  mouth?: number;
  /** TC19-6 (artist 19 Dec): an inside partition of the apart tavern: its window spot carries an iron wall lantern instead of lit glass. */
  lamp?: boolean;
}

/** Footing stones a little proud of a cellar wall's stone band (width, height, x, y, a dark one), varied by the piece index. */
const FOOTING_STONES: readonly (readonly [number, number, number, number, boolean])[][] = [
  [[0.34, 0.2, -0.24, 0.08, false], [0.28, 0.18, 0.2, 0.42, true]],
  [[0.3, 0.22, 0.1, 0.12, true], [0.36, 0.17, -0.18, 0.47, false]],
  [[0.26, 0.2, 0.28, 0.3, false], [0.32, 0.19, -0.3, 0.5, false]],
];

function wallPiece(p: THREE.Object3D, nx: number, nz: number, x: number, z: number, ...rest: WallPieceRest): void {
  const from = p.children.length;
  wallPieceParts(p, nx, nz, x, z, ...rest);
  // SURFACES 24 DEC: a wall style is laid in world size and runs on over the pieces (it was stretched over each piece and began anew every cell).
  for (const piece of p.children.slice(from))
    piece.traverse((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (m.isMesh && m.material.userData.worldWall) wallUv(m, -nz * x + nx * z);
    });
}
type WallPieceRest = [i: number, hasWindow: boolean, glass: THREE.Material, uppers: THREE.Material[], trim: PaletteName | THREE.Material, doorway?: boolean, look?: PieceLook];
/** Lays a wall face's texture by its place: along the wall (`at` = where the piece stands on it) and by its height. */
function wallUv(m: THREE.Mesh, at: number): void {
  const pos = m.geometry.attributes.position as THREE.BufferAttribute;
  const nor = m.geometry.attributes.normal as THREE.BufferAttribute;
  const uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
  for (let i = 0; i < pos.count; i++) {
    const side = Math.abs(nor.getX(i)) > 0.5;
    const up = Math.abs(nor.getY(i)) > 0.5;
    uv.setXY(i, (at + (side ? pos.getZ(i) : pos.getX(i)) + m.position.x) / WALL_SPAN, (up ? pos.getZ(i) : pos.getY(i) + m.position.y) / WALL_SPAN);
  }
  m.geometry = m.geometry.clone().setAttribute('uv', uv);
}
function wallPieceParts(p: THREE.Object3D, nx: number, nz: number, x: number, z: number, i: number, hasWindow: boolean, glass: THREE.Material, uppers: THREE.Material[], trim: PaletteName | THREE.Material, doorway = false, look: PieceLook = {}): void {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-nx, -nz);
  if (look.cutBelow) {
    box(group, 1.02, WALL_H - look.cutBelow, 0.18, uppers[i % uppers.length]!, 0, look.cutBelow, -0.1, 0);
    box(group, 1.04, 0.14, 0.28, trim, 0, WALL_H - 0.12, -0.08);
    p.add(group);
    return;
  }
  if (look.kitchen) {
    // Kitchen: a sandstone band (24 Dec: warm, like its floor) under limewash; no wooden rail.
    box(group, 1.02, 0.8, 0.22, SANDSTONE, 0, 0, -0.09, 0);
    box(group, 1.02, 0.05, 0.25, SANDSTONE_LIT, 0, 0.78, -0.08, 0);
    box(group, 1.02, WALL_H - 0.8, 0.18, uppers[i % uppers.length]!, 0, 0.8, -0.1, 0);
    box(group, 1.04, 0.14, 0.28, trim, 0, WALL_H - 0.12, -0.08);
    if (i % 3 === 0 && !doorway) box(group, 0.16, WALL_H, 0.26, trim, -0.5, 0, -0.08);
    if (hasWindow && !doorway) {
      tavernWindow(group, i, glass, !shellLow());
    }
    p.add(group);
    return;
  }
  if (look.cellar) {
    const warm = look.brew === true;
    box(group, 1.02, 0.42, 0.22, warm ? STONE : STONE_DARK, 0, 0, -0.09, 0);
    box(group, 1.02, 0.04, 0.24, warm ? STONE_LIT : STONE, 0, 0.4, -0.08, 0);
    if (!warm) for (const [w, h, sx, sy, dark] of FOOTING_STONES[i % FOOTING_STONES.length]!) box(group, w, h * 0.8, 0.03, dark ? STONE : STONE_LIT, sx, sy * 0.55, 0.02, 0);
    box(group, 1.02, WALL_H - 0.42, 0.18, uppers[i % uppers.length]!, 0, 0.42, -0.1, 0);
    box(group, 1.04, 0.14, 0.28, trim, 0, WALL_H - 0.12, -0.08);
    // KITCHEN APART step 2: the brewhouse wears this stone look too and keeps the windows the shared wall rule gives it (cellars have none).
    if (hasWindow && !doorway) {
      tavernWindow(group, i, glass, !shellLow());
    }
    p.add(group);
    return;
  }
  const dress = uppers[0]!.userData.dress as string | undefined;
  if (dress && (look.home || look.frame)) {
    // 29 Dec: a wall style the player picked: one face from the floor to the plate with its own real parts, between the house's own posts.
    const post = i % 3 === 0 && !doorway;
    box(group, 1.02, WALL_H, 0.18, uppers[0]!, 0, 0, -0.1, 0);
    dressWall(group, dress, i, doorway, hasWindow, post);
    if (look.home) homeWallFrame(group, i, hasWindow, glass, doorway);
    else frameTimbers(group, i, hasWindow, glass, doorway, look.sconce !== false, look.brace !== false && dress === 'timber');
    if (look.lamp && !doorway) wallLamp(group, glass);
    p.add(group);
    return;
  }
  if (look.home) {
    homeWallPiece(group, i, hasWindow, glass, uppers[i % uppers.length]!, doorway);
    p.add(group);
    return;
  }
  if (look.mouth !== undefined) {
    mouthPiece(group, look.mouth, uppers[i % uppers.length]!);
    p.add(group);
    return;
  }
  if (look.frame) {
    framePiece(group, i, hasWindow, glass, uppers, doorway, look.sconce !== false, look.brace !== false);
    if (look.lamp && !doorway) wallLamp(group, glass);
    p.add(group);
    return;
  }
  // Local +z points into the room. The upper part is a plain box: its faces carry the style texture (32 px per cell).
  if (dress) {
    box(group, 1.02, WALL_H, 0.18, uppers[0]!, 0, 0, -0.1, 0);
    dressWall(group, dress, i, doorway, hasWindow, i % 3 === 0 && !doorway);
  } else {
    box(group, 1.02, 0.75, 0.2, trim, 0, 0, -0.1, 0);
    box(group, 1.02, WALL_H - 0.75, 0.18, uppers[i % uppers.length]!, 0, 0.75, -0.1, 0);
  }
  // DOOR GLITCH (2 Dec): behind an Inn door the rail, pilaster and window stuck out through the door's planks (lit glass in the gaps).
  if (!doorway && !dress) box(group, 1.04, 0.1, 0.26, 'oak', 0, 0.74, -0.08);
  box(group, 1.04, 0.14, 0.28, trim, 0, WALL_H - 0.12, -0.08);
  if (i % 3 === 0 && !doorway) box(group, 0.16, WALL_H, 0.26, trim, -0.5, 0, -0.08);
  if (hasWindow && !doorway) {
    box(group, 0.7, 0.78, 0.26, 'walnut', 0, 1.05, -0.08);
    box(group, 0.54, 0.62, 0.29, glass, 0, 1.13, -0.08, 0);
    box(group, 0.05, 0.64, 0.31, 'walnut', 0, 1.12, -0.08, 0);
    box(group, 0.56, 0.05, 0.31, 'walnut', 0, 1.42, -0.08, 0);
    box(group, 0.82, 0.08, 0.34, 'oak', 0, 1.0, -0.04);
  }
  p.add(group);
}

/**
 * TAVERN LOOK 13 DEC SLICE 2: a bar-room wall piece in the TIMBER FRAME (plan A1, A2, A6): a fieldstone footing under the walnut band,
 * the oak rail, the daub above, a walnut WALL PLATE on top; every third piece a walnut POST on a stone plinth with a knee BRACE to the
 * plate, every sixth an iron SCONCE with a candle (its tip shares the windows' lit glass: no new draw call). Never deeper than 0.3.
 */
/** A framed wall piece with the hall hearth's mouth left open (29 Dec): the same layers, only where the wall still stands. */
function mouthPiece(group: THREE.Group, mid: number, upper: THREE.Material): void {
  const [a, b] = [Math.max(-0.51, Math.min(0.51, mid - HEARTH_MOUTH.half)), Math.max(-0.51, Math.min(0.51, mid + HEARTH_MOUTH.half))];
  for (const [from, to] of [[-0.51, a], [b, 0.51]] as const) {
    if (to - from < 0.01) continue;
    const [x, w] = [(from + to) / 2, to - from];
    box(group, w, 0.32, 0.26, STONE, x, 0, -0.07, 0);
    box(group, w, 0.43, 0.2, PANEL, x, 0.32, -0.1, 0);
    box(group, w, HEARTH_MOUTH.top - 0.75, 0.18, upper, x, 0.75, -0.1, 0);
    box(group, w, 0.1, 0.26, RAIL, x, 0.74, -0.08, 0).castShadow = false;
  }
  box(group, 1.02, WALL_H - HEARTH_MOUTH.top, 0.18, upper, 0, HEARTH_MOUTH.top, -0.1, 0);
  box(group, 1.04, 0.2, 0.3, BEAM, 0, WALL_H - 0.18, -0.07, 0);
}

function framePiece(group: THREE.Group, i: number, hasWindow: boolean, glass: THREE.Material, uppers: THREE.Material[], doorway: boolean, sconce = true, brace = true): void {
  // TAVERN 24 DEC (sheets herberg-zaal, herberg-leven): the wall in clear layers. One course of grey fieldstone, upright panelling, a pale rail,
  // calm lime plaster, a dark plate with iron bands. Bands and rails cast no shadow of their own (the post and the plate do).
  const trim = (w: number, h: number, d: number, c: THREE.Material, x: number, y: number, z: number): void => void (box(group, w, h, d, c, x, y, z, 0).castShadow = false);
  box(group, 1.02, 0.32, 0.26, STONE, 0, 0, -0.07, 0);
  box(group, 1.02, 0.43, 0.2, PANEL, 0, 0.32, -0.1, 0);
  box(group, 1.02, WALL_H - 0.75, 0.18, uppers[i % uppers.length]!, 0, 0.75, -0.1, 0);
  if (!doorway) trim(1.04, 0.1, 0.26, RAIL, 0, 0.74, -0.08);
  frameTimbers(group, i, hasWindow, glass, doorway, sconce, brace);
}
/** The timbers of the frame: the plate, a post on its stone every third piece, the brace, the sconce, the window. */
function frameTimbers(group: THREE.Group, i: number, hasWindow: boolean, glass: THREE.Material, doorway: boolean, sconce: boolean, brace: boolean): void {
  const trim = (w: number, h: number, d: number, c: THREE.Material, x: number, y: number, z: number): void => void (box(group, w, h, d, c, x, y, z, 0).castShadow = false);
  box(group, 1.04, 0.2, 0.3, BEAM, 0, WALL_H - 0.18, -0.07, 0);
  if (i % 3 === 1) trim(0.13, 0.22, 0.32, IRON, 0.1, WALL_H - 0.19, -0.07);
  if (i % 3 === 0 && !doorway) {
    box(group, 0.24, WALL_H, 0.28, BEAM, -0.5, 0, -0.07, 0);
    box(group, 0.36, 0.36, 0.33, STONE_LIT, -0.5, 0, -0.06, 0);
    for (const y of [0.52, 1.98]) trim(0.27, 0.08, 0.3, IRON, -0.5, y, -0.065);
    if (!hasWindow && brace) {
      const knee = box(group, 0.82, 0.13, 0.09, BEAM, 0, 0, 0.0, 0);
      knee.position.set(-0.13, 1.78, 0.02);
      knee.rotation.z = 0.68;
    }
    if (i % 6 === 0 && sconce) {
      trim(0.05, 0.05, 0.2, IRON, -0.5, 1.48, 0.15);
      trim(0.15, 0.03, 0.15, IRON, -0.5, 1.48, 0.22);
      cyl(group, 0.045, 0.05, 0.13, 'cream', -0.5, 1.51, 0.22, 6);
      trim(0.04, 0.08, 0.04, glass, -0.5, 1.64, 0.22);
    }
  }
  if (hasWindow && !doorway) tavernWindow(group, i, glass, !shellLow());
}

/**
 * TC19-6 (artist 19 Dec): an iron wall lantern on an inside partition (the window spot stays reserved, so no wall decor covers it): a wall
 * plate, an arm, a hanging lantern with dark corner bars round the windows' lit glass (shared material: no new draw call). Local +z = room.
 */
function wallLamp(group: THREE.Group, glass: THREE.Material): void {
  box(group, 0.14, 0.22, 0.03, IRON, 0, 1.44, 0.01, 0);
  box(group, 0.04, 0.04, 0.26, IRON, 0, 1.6, 0.13, 0);
  box(group, 0.03, 0.08, 0.03, IRON, 0, 1.52, 0.24, 0);
  box(group, 0.22, 0.05, 0.22, IRON, 0, 1.47, 0.24, 0);
  box(group, 0.15, 0.22, 0.15, glass, 0, 1.25, 0.24, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(group, 0.03, 0.22, 0.03, IRON, sx * 0.085, 1.25, 0.24 + sz * 0.085, 0);
  box(group, 0.2, 0.04, 0.2, IRON, 0, 1.21, 0.24, 0);
}

/** One blade of grass: three sides and no bottom (a four-sided closed cone cost four times that, hundreds of times over). */
const BLADE = new THREE.ConeGeometry(0.05, 1, 3, 1, true);
function grassBlade(p: THREE.Object3D, h: number, x: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(BLADE, mat('green'));
  m.scale.y = h;
  m.position.set(x, h / 2 - 0.02, z);
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** Every island tree as ONE instanced mesh (the leaf kit's fir); sway() bends them each frame. */
function trees(p: THREE.Object3D, spots: { x: number; z: number; s: number }[]): (t: number) => void {
  if (!spots.length) return () => {};
  const im = new THREE.InstancedMesh(woodGeometry('spruce'), new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.88 }), spots.length);
  im.castShadow = true;
  im.receiveShadow = true;
  im.frustumCulled = false;
  p.add(im);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  return (t) => {
    for (const [i, sp] of spots.entries()) {
      q.setFromEuler(e.set(0, 0, Math.sin(t * 0.9 + i) * 0.025));
      m4.compose(v.set(sp.x, 0, sp.z), q, sc.setScalar(sp.s));
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
}

/** One floor cell box (top at y 0) with world-based UVs: a 64 px floor texture covers 2 x 2 cells, seamless across cells. */
function floorCell(c: number, r: number, on: (c: number, r: number) => boolean): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 0.2, 1).translate(c + 0.5, -0.1, r + 0.5);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 2, -pos.getZ(i) / 2);
  return hiddenFacesOff(g, c, r, on);
}

/**
 * TAVPERF 10 DEC: a floor-cell box (a tile, a foundation block) without the faces nobody can see: the BOTTOM (the camera always looks down
 * on a room) and every SIDE that touches the same box of the next floor cell (inside the floor, covered on both sides). The top and the
 * room's outer sides stay. The start tavern's floor and foundation drop about 4,000 triangles. `covered`: the top too (the foundation lies under the tiles). Exported for the tests.
 */
export function hiddenFacesOff(g: THREE.BoxGeometry, c: number, r: number, on: (c: number, r: number) => boolean, covered = false): THREE.BufferGeometry {
  // BoxGeometry's faces in order: +x, -x, +y (top), -y (bottom), +z, -z.
  const hide = [on(c + 1, r), on(c - 1, r), covered, true, on(c, r + 1), on(c, r - 1)];
  const idx = g.index!;
  const keep: number[] = [];
  g.groups.forEach((gr, i) => {
    if (!hide[i]) for (let k = gr.start; k < gr.start + gr.count; k++) keep.push(idx.getX(k));
  });
  g.setIndex(keep);
  g.clearGroups();
  return g;
}

/** The tavern chimney's smoke puffs, and those of each neighbour's chimney (OUTSIDE 24 DEC; the same mesh). */
const SMOKE_PUFFS = 9;
const YARD_PUFFS = 4;
interface ChimneySmoke {
  mesh: THREE.InstancedMesh;
  /** Each puff's opacity (0.32 fresh, 0 when it is gone). */
  alpha: THREE.InstancedBufferAttribute;
}

/**
 * TAVPERF 10 DEC: the chimney's smoke puffs as ONE instanced mesh (9 draw calls -> 1, the tavern's phone budget): the same silver lit
 * see-through balls, each puff's fade rides an instance attribute that scales the material's opacity in the shader. Exported for the tests.
 */
export function chimneySmoke(n: number): ChimneySmoke {
  const mat = new THREE.MeshStandardMaterial({ color: hex('silver'), transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float puffAlpha;\nvarying float vPuffAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPuffAlpha = puffAlpha;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPuffAlpha;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vPuffAlpha;');
  };
  mat.customProgramCacheKey = () => 'chimneySmoke';
  const geo = new THREE.IcosahedronGeometry(0.22, 1);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute('puffAlpha', alpha);
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  // The puffs move every frame: no stale bounds (one call, always drawn when the room is).
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  return { mesh, alpha };
}

/**
 * TESTER 4 DEC DAY 3 #9: a flat ring of three radii (inner, rim, outer) whose vertex alpha is 0 / 1 / 0, white (the material colour tints
 * it). Lies in the xz plane, faces up.
 */
export function hazeRing(inner: number, rim: number, outer: number, segments: number): THREE.BufferGeometry {
  const radii = [inner, rim, outer];
  const alpha = [0, 0.92, 0];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s <= segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      pos.push(Math.cos(a) * radii[k]!, 0, Math.sin(a) * radii[k]!);
      col.push(1, 1, 1, alpha[k]!);
    }
  }
  for (let s = 0; s < segments; s++) {
    for (let k = 0; k < 2; k++) {
      const a = s * 3 + k;
      const b = a + 3;
      idx.push(a, b, a + 1, b, b + 1, a + 1); // counter-clockwise seen from above: the face looks up
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/** A flat disc in the xz plane (faces up), vertex alpha 1 at the centre to 0 at the rim (a soft light pool; the material colours it). */
export function poolDisc(r: number, segments: number): THREE.BufferGeometry {
  const pos: number[] = [0, 0, 0];
  const col: number[] = [1, 1, 1, 1];
  const idx: number[] = [];
  for (let s = 0; s <= segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    col.push(1, 1, 1, 0);
  }
  for (let s = 1; s <= segments; s++) idx.push(0, s + 1, s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/** The free room shell's layouts (kitchen north wall, cellar vault), which give way to the player's wall items (T13C-1). */
export interface ShellPlan {
  kitchen: KitchenLayout | null;
  cellar: CellarLayout | null;
  /** KITCHEN APART step 2: the first row of the brewhouse's vat alcove (room/shell/apartShell.ts vatAlcove), absent / null = none. */
  vat?: number | null;
  hallFire?: boolean;
  /** Columns of the staff wall where a placed piece covers a fixed iron lamp (planV 3: a window). */
  coveredLamps?: number[];
}

/**
 * T13C-1 (tester 13 Dec C): the shell layouts for this room and its placed wall items (world boxes). The kitchen hearth and the cellar's
 * ribs, arches and bays are fixed architecture (they cannot fold like the shelves): they are laid out round the player's wall items, and
 * the room view rebuilds the world when a placed wall item changes this plan (shellPlanKey). The player's items never move.
 */
export function shellPlan(room: Room, boxes: readonly YieldBox[] = []): ShellPlan {
  const none: ShellPlan = { kitchen: null, cellar: null };
  // TAVERN CLUTTER 18 DEC: floor pieces (tagged floor) only move the kitchen's hearth and oven; the rest is laid out round wall items.
  const wallItems = boxes.filter((b) => !b.floor);
  if (BY_SHAPE.has(room.shape) || OUTDOOR.has(room.kind) || !shellOn()) return none;
  const doorCells = [...innDoorCells(room)].map((k) => k.split(',').map(Number) as [number, number]);
  if (room.kind === 'shop') {
    const ax = kitchenRoomRect(room); // KITCHEN APART: the kitchen room (else the open annex)
    if (!ax) return none;
    const a = { x0: ax.x / U, z0: ax.y / U, x1: (ax.x + ax.w) / U, z1: (ax.y + ax.h) / U };
    const doorCols = doorCells.filter(([, r]) => r === a.z0).map(([c]) => c);
    const back = roomApart(room);
    const u = back ? apartUnits(back) : null;
    const vat = u ? { vat: YARD_VAT ? vatAlcove(u, wallSpans(wallItems, 'east', u.brew.x1, u.brew.z0, u.brew.z1)) : null } : {};
    const h = hearthPlace(room);
    const hallFire = h.nz ? true // nothing hangs on its chimney breast (shared hearthBreast), so it always burns
      : (!!u || openSquareHall(room)) && !wallSpans(wallItems, 'west', 0, h.z - 1.2, h.z + 1.2).length
      && !innDoorSpots(room).some(d => d.side === 'west' && d.spot.y / U < h.z + 1.2 && (d.spot.y + d.spot.h) / U > h.z - 1.2);
    // The back wall accepts old hooks even in a window bay. Omit the lamp with its glowing glass
    // while occupied. The shell key changes only when the set of occupied lamps changes.
    const z = u?.staff.z0 ?? 0;
    const atBar = u ? boxes.filter(b => b.maxY > 1.21 && b.minY < 1.68 && b.minZ < z + 0.35 && b.maxZ > z
      && b.maxX > (u.nook ? 0 : u.brew.x1) && b.minX < u.kitchen.x0) : null;
    const coveredLamps = atBar?.length ? wallPieces(room).filter(p => p.side === 'back' && p.r === z && p.window
      && atBar.some(b => b.minX < p.c + 0.61 && b.maxX > p.c + 0.39)).map(p => p.c) : [];
    return { hallFire, ...(coveredLamps.length ? { coveredLamps } : {}), kitchen: kitchenLayout(a, doorCols, wallSpans(boxes, 'north', a.z0, a.x0, a.x1), wallSpans(boxes, 'west', a.x0, a.z0, a.z1)), cellar: null, ...vat };
  }
  if (room.kind === 'cellar' && room.planV !== 4) { // planV 4 = the big vault (shell/bigVault.ts): one fixed shape
    const cols = Math.ceil(room.w / U);
    const rows = Math.ceil(room.h / U);
    const northDoors = doorCells.filter(([, r]) => r === 0).map(([c]) => c).sort((p, q) => p - q);
    const spans: [number, number][] = northDoors.length ? [[northDoors[0]!, northDoors[northDoors.length - 1]! + 1]] : [];
    const items = {
      north: wallSpans(wallItems, 'north', 0, 0, cols),
      south: wallSpans(wallItems, 'south', rows, 0, cols),
      west: wallSpans(wallItems, 'west', 0, 0, rows),
      east: wallSpans(wallItems, 'east', cols, 0, rows),
    };
    return { kitchen: null, cellar: cellarLayout(cols, rows, room.level, spans, [], items) };
  }
  return none;
}

/** A short key of a shell plan: the world is rebuilt only when it changes. */
export function shellPlanKey(plan: ShellPlan): string {
  return JSON.stringify(plan);
}

/** The builder of a room that brings its own ground (outdoors, the town), if it has one. */
export const ownGround = (room: Room): ((room: Room) => World) | undefined => BY_SHAPE.get(room.shape) ?? OUTDOOR.get(room.kind);

export function buildWorld(room: Room, wallItems: readonly YieldBox[] = []): World {
  const outdoor = ownGround(room);
  if (outdoor) return outdoor(room);
  const plan = shellPlan(room, wallItems);
  const group = new THREE.Group();
  // Static parts are merged into one mesh per material at the end (mergeStatic): a few dozen draw calls instead of a thousand.
  const stat = new THREE.Group();
  const floorGroup = new THREE.Group();
  group.add(stat, floorGroup);
  const tavern = room.kind === 'shop';
  const cellar = room.kind === 'cellar';
  const glass = new THREE.MeshStandardMaterial({ color: hex('gold'), emissive: new THREE.Color(hex('orange')), emissiveIntensity: 1.1, roughness: 0.4 });
  glass.userData.live = true; // night and day change its light: never baked into the house batch
  const on = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL });
  const cols = Math.ceil(room.w / U);
  const rows = Math.ceil(room.h / U);
  const doorCx = doorX(room) / U;
  const doorZ = doorY(room) / U;
  const uppers = wallUppers(room);
  const trim = cellar ? STONE : tavern && shellOn() ? BEAM : 'walnut';
  // TAVERN LOOK 13 DEC (room/shell, ?shell=0 = the old look): the kitchen annex gets its own walls and architecture.
  const shell = shellOn();
  const home = shell && isHomeRoom(room);
  const court = room.shape === 'castle_hall'; // 25 Dec: the great hall: its own walls and floor (castle/hallShell.ts) in a castle court (yard/yard3d.ts)
  const lobby = shell && room.shape === 'grand_lobby'; // 27 Dec: the Grand Hotel's lobby lies in the same garden as your own room
  const wear = shell ? createFloorWear(room) : null;
  const fireAt = hearthPlace(room);
  /** How far along the hearth's wall a wall piece's middle lies from the mouth, or null on another wall. */
  const fromFire = (dx: number, dz: number, x: number, z: number): number | null =>
    !plan.hallFire || dx !== fireAt.nx || dz !== fireAt.nz ? null : fireAt.nz ? (z === fireAt.z ? fireAt.x - x : null) : x === 0 ? z - fireAt.z : null;
  const ax = tavern && shell ? kitchenRoomRect(room) : null; // KITCHEN APART (SAVE 56): the kitchen room (else the open annex)
  const annex = ax ? { x0: ax.x / U, z0: ax.y / U, x1: (ax.x + ax.w) / U, z1: (ax.y + ax.h) / U } : null;
  const inAnnex = (c: number, r: number): boolean => annex !== null && c >= annex.x0 && c < annex.x1 && r >= annex.z0 && r < annex.z1;
  const doorCells = innDoorCells(room);
  // TAVERN CLUTTER 18 DEC: the windows, lanterns and doors the timber frame's sconces and braces keep clear of.
  const things = tavern && shell ? wallThings(room) : [];
  // The hall hearth's stone surround and mantel on the west wall (hallHearth.ts) count as a wide thing there.
  if (tavern && shell && plan.hallFire) things.push({ x: fireAt.x, z: fireAt.z, half: 1.75, kind: 'door' });
  // KITCHEN APART (SAVE 56): doors in the west wall (the suite and the cellar door of the apart tavern): the side-wall cells they stand in.
  const westDoorCells = new Set<string>();
  for (const d of innDoorSpots(room)) if (d.side === 'west') for (let y = d.spot.y; y < d.spot.y + d.spot.h; y += BUILD_CELL) westDoorCells.add(`${d.spot.x / BUILD_CELL},${y / BUILD_CELL}`);
  const layout = annex ? plan.kitchen : null;
  const hearthCols = layout?.hearth ?? [];
  // KITCHEN APART step 2 (room/shell/apartShell.ts): the apart tavern's back rooms in cells, the brewhouse test and the vat alcove's rows.
  const apartBack = tavern ? roomApart(room) : null;
  const apart = apartBack ? apartUnits(apartBack) : null;
  const inBrew = (c: number, r: number): boolean => apart !== null && !apart.nook && c >= apart.brew.x0 && c < apart.brew.x1 && r >= apart.brew.z0 && r < apart.brew.z1;
  const vatRow = apart ? (plan.vat ?? null) : null;
  // CELLAR 13 DEC (slice 4): the cellar's vault look (room/shell/cellarShell.ts), the same ?shell=0 switch.
  const cellarShellOn = cellar && shell;
  const big = cellarShellOn && room.planV === 4;
  const kitchenUppers = room.wallStyle === 'bare' ? [LIMEWASH[0]!] : uppers;
  // Walls that face the same way lower together (cutaway), so they share one merged group per direction.
  const dirs = new Map<string, Wall>();
  const dirGroup = (nx: number, nz: number): THREE.Group => {
    const k = `${nx},${nz}`;
    let w = dirs.get(k);
    if (!w) {
      w = { group: new THREE.Group(), nx, nz };
      dirs.set(k, w);
      group.add(w.group);
    }
    return w.group;
  };
  /** The foundation: fieldstone where a yard lies round the room (27 Dec: 'night' read as a black rim on the snow); dark in the cellar's earth and on an island. */
  const footing = shell && (tavern || home || lobby) ? FOOTING : 'night';
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!on(c, r)) continue;
      // The floor: each cell in its own style (painted cells, the annex's kitchen tiles, else the room's floor style).
      const style = floorStyleAt(room, c, r);
      const laid = big && style === 'bare'; // the big vault brings its own flags; a floor the player laid lies over them
      // TAVERN LOOK 13 DEC: kitchen tiles are warm stone now (styleLooks.json); ?shell=0 shows the old cold slate for the comparison.
      // KITCHEN APART step 2: the apart tavern's staff zone (shared: all kitchen_tiles) gets three looks: cobble, pale tile, runner.
      const apartLook = apart && shell && style === 'kitchen_tiles' ? apartFloorLook(apart, c, r) : null;
      const look = apartLook ?? (court ? HALL_FLAGS : !shell && style === 'kitchen_tiles' ? OLD_KITCHEN_TILES : !shell && cellar && style === 'bare' ? OLD_CELLAR.floor : tavern && shell && style === 'bare' ? TAVERN_BOARDS : home && style === 'bare' ? HOME_PARQUET : lookFor('floor', style, room.kind));
      const tile = new THREE.Mesh(floorCell(c, r, on), styleMaterial('floor', look));
      tile.receiveShadow = true;
      wear?.(tile, c, r, style);
      if (big) tile.position.y = laid ? -0.05 : 0.011;
      floorGroup.add(tile);
      // Foundation under the cell (never seen from above: no shadow). TAVPERF: without its hidden bottom, top and inner sides.
      const base = box(stat, 1, 0.45, 1, court ? HALL_BASE : footing, c + 0.5, -0.65, r + 0.5, 0);
      base.geometry = hiddenFacesOff(base.geometry as THREE.BoxGeometry, c, r, on, true);
      base.castShadow = false;
      for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (court || big || on(c + dx, r + dz)) continue;
        const x = c + 0.5 + dx * 0.5;
        const z = r + 0.5 + dz * 0.5;
        if (!cellar && dz === 1 && Math.abs(r + 1 - doorZ) < 0.1 && Math.abs(c + 0.5 - doorCx) < 1) continue;
        const piece = wallPieceIndex(room, c, r, n, dz === -1 ? 'back' : dz === 1 ? 'front' : dx === -1 ? 'left' : 'right');
        const hasWindow = wallPieceHasWindow(room.kind, piece);
        const doorway = (dz === -1 && doorCells.has(`${c},${r}`)) || (dx === -1 && westDoorCells.has(`${c},${r}`));
        if (inAnnex(c, r)) {
          // Kitchen walls: the north and west walls carry the hearth, oven, pans and shelves (no windows there); the east wall keeps its.
          const hearthCut = dz === -1 && hearthCols.includes(c);
          const win = dx === 1 && hasWindow;
          wallPiece(dirGroup(dx, dz), dx, dz, x, z, piece, win, glass, kitchenUppers, trim, doorway, hearthCut ? { cutBelow: HEARTH_LINTEL_Y } : doorway ? {} : { kitchen: true });
        } else if (shell && inBrew(c, r)) {
          // KITCHEN APART step 2: the brewhouse wall: a cool stone footing (no timber frame), the vat alcove cut below its lintel.
          const alcove = dx === 1 && vatRow !== null && r >= vatRow && r < vatRow + 2;
          // TAVERN CLUTTER 18 DEC: the shared window rule gave EVERY east-wall piece of the brewhouse a window (five in a row onto the yard):
          // only every second piece from the third row keeps one, clear of the start barrel and crate in the corner.
          const brewWin = hasWindow && (dx !== 1 || (r - apart!.brew.z0 >= 2 && (r - apart!.brew.z0) % 2 === 0));
          wallPiece(dirGroup(dx, dz), dx, dz, x, z, piece, !alcove && brewWin, glass, uppers, trim, doorway, alcove ? { cutBelow: VAT_LINTEL_Y } : doorway ? { frame: true } : { cellar: true, brew: true });
        } else {
          // TC19-6 (artist 19 Dec): a hall piece that faces the yard between the back rooms is an inside partition (behind the bar, by the
          // pass): a lit window there read as a window in an inside wall. Its window spot carries a wall lantern instead (look only).
          const inner = tavern && shell && apart !== null && !apart.nook && c + dx >= apart.brew.x1 && c + dx < apart.kitchen.x0 && r + dz >= 0 && r + dz <= apart.thresholdRow;
          const covered = dz === -1 && plan.coveredLamps?.includes(c) === true && apart?.nook === true && r === apart.staff.z0;
          const fire = fromFire(dx, dz, x, z);
          const win = hasWindow && !covered && !(fire !== null && Math.abs(fire) < 1.6);
          wallPiece(dirGroup(dx, dz), dx, dz, x, z, piece, win && !inner, glass, uppers, trim, doorway, home ? { home: true } : cellarShellOn && !doorway ? { cellar: true } : tavern && shell ? fire !== null && Math.abs(fire) < HEARTH_MOUTH.half + 0.5 ? { mouth: fire } : { frame: true, sconce: sconceFits(things, x, z, dx, dz), brace: braceFits(things, x, z, dx, dz), lamp: win && inner && !(dz === -1 && plan.coveredLamps?.includes(c)) } : {});
        }
        n++;
      }
    }
  }

  if (court) buildHallShell(cols, rows, dirGroup, glass);
  // The shared floor includes the full openings. The perimeter loop above closes their outer edges.
  // K1 22 DEC: the garden's edge outside the kitchen's land door (steps, bushes, a bit of fence) stays when the wall is cut away.
  if (tavern && shell) for (const d of innDoorSpots(room))
    if (d.id === 'tavern_to_garden' && d.side !== 'west') gardenEdge(stat, (d.spot.x + d.spot.w / 2) / U, d.spot.y / U);
    else if (d.stairs) stairsLantern(dirGroup(0, -1), d.spot, glass);
    else if (d.tight) {
      cellarLanterns(dirGroup(0, -1), room, d.spot, glass);
      cellarHatch(stat, (d.spot.x + d.spot.w / 2) / U, d.spot.y / U);
    }
  const apartPools = apart ? buildApartShell(apart, vatRow, { stat, east: dirGroup(1, 0) }, room.planV === 4).pools : [];

  // The front door: posts, lintel, two lanterns. The posts lower with the front wall. (29 Dec: the tavern's way out shows by a runner down the steps
  // and two lanterns at their foot, not by a board with a word.)
  const front = new THREE.Group();
  // The cellar's only exit is the north stair arch.
  // BIG-TAV-3 (artist 19 Dec): the tavern's front door is one oak door with iron straps, lanterns and a stone stair (room/shell/outerDoor.ts).
  const oakDoor = shell && (tavern || home);
  const doorLamps = new THREE.Group();
  if (oakDoor) {
    group.add(front, doorLamps);
    buildOuterDoor(front, doorLamps, doorCx, doorZ, glass);
    for (const o of [doorLamps, front]) o.traverse((m) => void (m.castShadow = false)); // the door lies flat in its wall (30 Dec: as the Inn doors, doors3d.ts)
    buildOuterStep(stat, doorCx, doorZ);
  } else if (!cellar && !court) {
    group.add(front);
    if (lobby) buildOuterStep(stat, doorCx, doorZ); // the garden lies lower than the floor
    for (const sx of [-1.08, 1.08]) {
      box(front, 0.2, 1.9, 0.3, trim, doorCx + sx, 0, doorZ + 0.08);
      box(front, 0.16, 0.24, 0.16, mat('gold', 1.4), doorCx + sx * 1.14, 1.35, doorZ + 0.3);
    }
  }
  if (oakDoor && tavern) {
    buildDoorRunner(stat, doorCx, doorZ);
    buildStepLanterns(stat, doorCx, doorZ, glass);
  }
  // THE RUN-DOWN TAVERN (SAVE 92): what the player still has to mend, in the walls' and the floor's own batches.
  if (shell && room.worn) buildWornSpots(room, { back: dirGroup(0, -1), left: dirGroup(-1, 0), stat });
  if (shell && tavern) buildHallInlay(room, stat);
  const hasRunner = shell && tavern && buildEntryRunner(room, stat);
  if (shell && !court) buildFloorBorders(room, stat);
  if (home) buildHomeFloor(room, stat);
  else if (!cellar && !hasRunner && !court) box(stat, 1.9, 0.06, 0.9, 'crimson', doorCx, 0.0, doorZ - 0.55);

  // The hearth (tavern only) stands outside the west wall's inner face; its chimney smokes.
  const fireWall = plan.hallFire ? dirGroup(fireAt.nx, fireAt.nz) : null;
  /** T14-7 (artist 17 Dec): the hearth and its chimney always lower with the west wall (a standing chimney in front of a cut-away wall
   * read as a lone brick block); fireWall still picks the built-in hall hearth's look and spot. */
  const hearthWall = tavern ? dirGroup(fireAt.nx, fireAt.nz) : null;
  let smoke: ChimneySmoke | null = null;
  // OUTSIDE 24 DEC (yard/yardPlan.ts): the village round the tavern, the hotel garden round your own room and the hotel's lobby, the court round the great hall.
  const yard = shell && (tavern || home || court || lobby) ? buildYard({ theme: tavern ? 'village' : court ? 'court' : 'garden', w: cols, h: rows, doorX: doorCx, inside: on }) : null;
  if (yard) group.add(yard.group);
  let fireLight: THREE.PointLight | null = null;
  const fireSpots: (ShellFlame & { kitchen: boolean })[] = [];
  // A wall decoration in either square hall owns the whole bay, including the flue.
  const showFire = !(apart || openSquareHall(room)) || !shell || !!fireWall;
  if (tavern && showFire) {
    const hearth = new THREE.Group();
    hearth.position.set(0.34, 0, fireAt.z);
    if (fireWall) hallHearth(fireWall, fireAt.nx, fireAt.nz, fireAt);
    else {
      // 24 Dec: the painted fieldstone of the whole house on the back and the chimney (it was a red and clay checkerboard of 180 loose bricks).
      box(hearth, 0.66, 1.25, 1.9, STONE, 0, 0, 0, 0);
      box(hearth, 0.3, 0.78, 1.15, 'ink', 0.22, 0.08, 0);
      box(hearth, 0.86, 0.16, 2.1, BEAM, 0.06, 1.25, 0);
      box(hearth, 0.46, 1.8, 0.9, STONE, -0.08, 1.4, 0, 0);
      box(hearth, 0.62, 0.16, 1.06, STONE_LIT, -0.08, 3.04, 0, 0);
      box(hearth, 0.36, 0.1, 0.6, STONE_DARK, -0.08, 3.18, 0, 0);
    }
    // TAVERN LOOK 13 DEC: with the shell on, the hearth's flames join the kitchen fire's in ONE instanced flame mesh (3 draw calls -> 1).
    if (fireWall) for (const f of HEARTH_FLAMES) fireSpots.push({ ...f, ...nearHearth(fireAt, f.x, f.z), kitchen: false });
    else for (const [z, s] of [[-0.25, 0.17], [0.05, 0.25], [0.3, 0.14]] as const) {
      if (shell) fireSpots.push({ x: 0.7, y: 0.16, z: fireAt.z + z, s, kitchen: false });
      else flame(hearth, 0.36, 0.16, z, s);
    }
    // No shadow from the fire light: a point-light shadow renders every caster 6 more times (the cube map).
    const fire = (fireLight = new THREE.PointLight('#ffa866', HEARTH_LIGHT, 11, 1.2));
    const lit = nearHearth(fireAt, 1.24, 0);
    fire.position.set(lit.x, 0.7, lit.z);
    stat.add(fire);
    (hearthWall ?? stat).add(hearth);
    smoke = chimneySmoke(SMOKE_PUFFS + (yard?.chimneys.length ?? 0) * YARD_PUFFS);
    group.add(smoke.mesh);
  }
  // TAVERN LOOK 13 DEC SLICE 1: the kitchen annex's architecture (room/shell/kitchenShell.ts): never a cell, merged into the wall batches.
  let kitchen: KitchenShell | null = null;
  const calendar = annex ? calendarSpot(room) : null;
  let calendarHit = calendar ? calendarBox(calendar, wallItems) : null;
  if (annex) {
    kitchen = buildKitchenShell(annex, layout!, { north: dirGroup(0, -1), west: dirGroup(-1, 0), east: dirGroup(1, 0), stat, foot: stat, glass, apart: apart !== null, seed: room.id, low: shellLow() });
    buildBackBar(room, dirGroup(0, -1), kitchen.yields);
    if (calendar) buildWallCalendar(calendar, dirGroup, kitchen.yields);
    buildHallBanners(room, dirGroup, kitchen.yields, calendar);
    for (const f of kitchen.flames) fireSpots.push({ ...f, kitchen: true });
  }
  /** Every hearth flame in one instanced mesh (the flame shader sways each; animate() breathes them; kitchen ones hide with their wall). */
  let hearthLift = 0;
  const FIRE_BASE = 0.2;
  const fires = fireSpots.length ? flameInstanced(FIRE_BASE, fireSpots.length) : null;
  if (fires) {
    fires.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    fires.frustumCulled = false;
    fires.raycast = () => {};
    const at = new THREE.Matrix4();
    fireSpots.forEach((f, i) => fires.setMatrixAt(i, at.compose(new THREE.Vector3(f.x, f.y, f.z), new THREE.Quaternion(), new THREE.Vector3().setScalar(f.s / FIRE_BASE))));
    group.add(fires);
  }
  let vault: CellarShell | null = null;
  if (cellarShellOn && plan.cellar) {
    vault = buildCellarShell(cols, rows, plan.cellar, { north: dirGroup(0, -1), west: dirGroup(-1, 0), east: dirGroup(1, 0), south: dirGroup(0, 1), stat, group, low: shellLow() });
  }
  const bigVault: BigVault | null = big ? buildBigVault(cols, rows, room.worn?.includes('cellar_floor') === true, { north: dirGroup(0, -1), west: dirGroup(-1, 0), east: dirGroup(1, 0), south: dirGroup(0, 1) }, group) : null;
  // TAVERN LOOK 13 DEC SLICE 2 (plan L1, L5, T2): warm light POOLS on the floor, one additive mesh: the hearth, the door, the kitchen
  // fire (fixed) and every table and station (shellPools, from the room view on each item change). Dimmer by day.
  const fixedPools: PoolDisc[] = [];
  /** STORY 23 DEC: the hearth's own floor pool (its strength follows the fire) and the last spots of the room view. */
  let hearthPool: PoolDisc | null = null;
  let poolSpots: readonly PoolSpot[] = [];
  let hearthOn: boolean | null = null;
  /** How far the fire burns: 0 = one ember, 1 = as always. */
  let hearthK = 1;
  /** How much wood it has (quietJobs.ts): 1 = as always. */
  let hearthWood = 1;
  let woodSet = false;
  const warmth = (): number => roomWarmth(hearthK * hearthWood);
  /** The warmth the hearth's floor pool was drawn at. */
  let poolWarmth = 1;
  let hearthT = -1;
  const drawPools = (): void => {
    if (!pools) return;
    // Candle light, not paint: on the honey boards a gold pool turned lime (24 Dec).
    const tone = { gold: CANDLE_POOL, orange: CANDLE_POOL };
    pools.geometry.dispose();
    pools.geometry = poolGeometry([...fixedPools, ...poolSpots.map((p) => ({ x: p.x, z: p.z, r: p.r, s: p.s * POOL_K, color: tone[p.tone] }))]);
  };
  let pools: THREE.Mesh | null = null;
  // TAVERN SLICE 5 (plan T3): a lit lantern beside each suite door, in its wall's glass batch (the cellar has no suite door).
  const lanterns = cellar ? [] : suiteLanterns(room, dirGroup, glass);
  if (tavern && shell) {
    for (const l of lanterns) fixedPools.push({ x: l.x, z: l.z, r: 0.9, s: 0.12 * POOL_K, color: CANDLE_POOL });
    if (showFire) fixedPools.push((hearthPool = { ...nearHearth(fireAt, 1, 0), r: HEARTH_POOL_R, s: HEARTH_POOL, color: CANDLE_POOL }));
    fixedPools.push({ x: doorCx, z: doorZ - 0.8, r: 1.4, s: 0.1 * POOL_K, color: CANDLE_POOL });
    if (annex && hearthCols.length) fixedPools.push({ x: hearthCols[0]! + 1.5, z: annex.z0 + 0.9, r: 2.2, s: 0.16, color: CANDLE_POOL });
    fixedPools.push(...apartPools.map((p) => ({ ...p, s: p.s * POOL_K, color: CANDLE_POOL }))); // KITCHEN APART step 2: one light tint per zone (pass, brewhouse vat, kitchen prep side)
    // K1 22 DEC: a cool green breath from the cellar at the foot of the stairs behind the bar.
    for (const d of innDoorSpots(room)) if (d.stairs) fixedPools.push({ x: (d.spot.x + d.spot.w / 2) / U, z: d.spot.y / U + 0.5, r: 1.1, s: 0.22, color: new THREE.Color(hex('green')) });
    pools = new THREE.Mesh(poolGeometry(fixedPools), poolMaterial());
    pools.renderOrder = 1;
    pools.raycast = () => {};
    pools.frustumCulled = false;
    group.add(pools);
  }
  const kitchenWall: THREE.Group | null = annex ? dirGroup(0, -1) : null;
  let isNight = true;

  // The island.
  const cx = room.w / U / 2;
  const cz = room.h / U / 2;
  const radius = Math.hypot(cx, cz) + 3.4;
  // CELLAR 13 DEC: the cellar is dug into dark earth (no grass, no pines, no flowers, no fireflies: it is under the tavern).
  // OUTSIDE 24 DEC: the tavern, your own room, the lobby and the great hall stand in a yard (above), every other room keeps its island.
  if (!yard) cyl(stat, radius, radius - 0.4, 0.5, cellarShellOn ? new THREE.MeshBasicMaterial({ color: hex('ink'), toneMapped: false, fog: false }) : 'forest', cx, -1.15, cz, 40).castShadow = false;
  // T13C-5 (artist 17 Dec): the cellar has no floating rock under it: its earth melts into the dark backdrop (World.backdrop).
  if (!cellarShellOn && !yard) {
    cyl(stat, radius - 0.4, radius * 0.45, 3.2, 'walnut', cx, -4.35, cz, 11);
    cyl(stat, radius * 0.45, 0.2, 2.2, 'outline', cx, -6.55, cz, 9);
  }
  // TESTER 4 DEC DAY 3 #9: the island's rim read as a hard black line against the flat void. A soft HAZE RING lies just over the rim in
  // the sky colour (stage.ts setNight: the scene background; night() below follows it): clear over the grass, full at the rim, clear
  // again over the void, so the edge melts into the fog instead of a black cut. Not tone mapped, so it matches the background exactly.
  const haze = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const hazeMesh = new THREE.Mesh(hazeRing(radius - 1.1, radius + 0.25, radius + 2.6, 56), haze);
  hazeMesh.position.set(cx, -0.62, cz);
  hazeMesh.renderOrder = 2;
  hazeMesh.raycast = () => {};
  hazeMesh.onBeforeRender = (_r, scene) => {
    if (scene.background instanceof THREE.Color) haze.color.copy(scene.background);
  };
  if (!yard) group.add(hazeMesh);
  const outside = new THREE.Group();
  outside.position.y = -0.65;
  stat.add(outside);
  let seed = 11;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const treeSpots: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < (yard ? 0 : 170); i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * (radius - 0.6);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (x > -1 && x < cx * 2 + 1 && z > -1 && z < cz * 2 + 1) continue;
    if (!cellar && Math.abs(x - doorCx) < 1.4 && z > doorZ) continue;
    // FIXLIST S-14: the scatter read as loose gems floating in the night void (faceted 20-triangle balls; the flowers hung 0.06 above
    // the grass). Now every piece is plainly rooted: rocks are low, rounded boulders half sunk in the grass, flowers stand on a stem,
    // tufts are three grass blades growing out of the ground.
    // T14-6 (artist 17 Dec): the cellar's earth stays bare: its stones and roots read as garden bits lying in the void when turned.
    if (cellarShellOn) continue;
    if (i % 7 === 0 && d > radius - 2.6) treeSpots.push({ x, z, s: 0.7 + rnd() * 0.6 });
    else if (i % 11 === 0) {
      const r = 0.2 + rnd() * 0.2;
      // TESTER 4 DEC DAY 3 #9: 'dusk' (a blue) lit by the blue moon read as a blue ball: a warm dark stone now.
      const rock = ball(outside, r, 'walnut', x, r * 0.12, z, 1);
      rock.scale.set(1, 0.5, 0.8);
      rock.rotation.y = rnd() * Math.PI;
    } else if (i % 5 === 0) {
      cyl(outside, 0.012, 0.014, 0.14, 'pine', x, 0, z, 4).castShadow = false;
      cyl(outside, 0.06, 0.035, 0.03, (['rose', 'butter', 'cream'] as const)[i % 3]!, x, 0.13, z, 5).castShadow = false;
    } else {
      const h = 0.18 + rnd() * 0.12;
      const turn = rnd() * Math.PI * 2;
      for (let b = 0; b < 3; b++) {
        const a = turn + (b * Math.PI * 2) / 3;
        const blade = grassBlade(outside, h * (1 - b * 0.15), x + Math.cos(a) * 0.03, z + Math.sin(a) * 0.03);
        blade.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
        blade.castShadow = false;
      }
    }
  }
  // GH-NEXT (Grand Hotel, public rooms): seen looking south the stones ran to the rim over dark grass and read as a STAIRCASE IN THE SKY.
  // There they lie on a dirt bed and stop well inside the island, ending in a few tufts.
  const shortPath = isPublicRoomId(room.id) && !isHomeRoom(room);
  const pathEnd = shortPath ? Math.min(radius - 2.6, doorZ + 3.1 - cz) : radius - 0.5;
  let lastStone = doorZ;
  for (let z = doorZ + 0.7; !cellar && !yard && Math.hypot(0, z - cz) < pathEnd; z += 0.75) {
    box(outside, 1.1 + rnd() * 0.3, 0.08, 0.55, 'tan', doorCx + (rnd() - 0.5) * 0.35, 0, z).castShadow = false;
    lastStone = z;
  }
  if (shortPath && lastStone > doorZ) {
    const len = lastStone - doorZ + 0.2;
    box(outside, 1.9, 0.03, len, 'clay', doorCx, -0.005, doorZ + len / 2, 0).castShadow = false;
    for (const [dx, dz] of [[-0.75, 0.25], [0.7, 0.05], [-0.25, 0.55], [0.35, 0.6]] as const) {
      for (let b = 0; b < 3; b++) {
        const a = dx * 7 + (b * Math.PI * 2) / 3;
        const blade = grassBlade(outside, 0.22 - b * 0.03, doorCx + dx + Math.cos(a) * 0.03, lastStone + dz + Math.sin(a) * 0.03);
        blade.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
        blade.castShadow = false;
      }
    }
    // The door's lantern light lies on the grass around the path: the ground there reads as ground, not as night sky.
    const pool = new THREE.Mesh(
      poolDisc(2.6, 28),
      new THREE.MeshBasicMaterial({ color: hex('orange'), vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, fog: false, side: THREE.DoubleSide }),
    );
    pool.position.set(doorCx, -0.63, doorZ + 1.4);
    pool.scale.set(1.15, 1, 1);
    pool.renderOrder = 1;
    pool.raycast = () => {};
    group.add(pool);
  }
  if (!cellarShellOn) fatBarrel(outside, doorCx - 2.2, 0, doorZ + 0.9, 1, 'oak', 'walnut', 'tan', false);
  if (!cellarShellOn) fatBarrel(outside, doorCx - 3.0, 0, doorZ + 0.8, 0.8, 'oak', 'walnut', 'tan', false);
  const sway = trees(outside, treeSpots);

  // FIXLIST S-14: round glow dots (a 20-facet ball read as a white hexagon speck when zoomed in).
  // OUTSIDE 24 DEC: in Midwinter the same dots are snowflakes that come down round the house.
  const flakes = yard?.snow === true;
  const flies = new THREE.InstancedMesh(flakes ? new THREE.OctahedronGeometry(0.045, 0) : new THREE.IcosahedronGeometry(0.03, 1), flakes ? mat('white', 0.5) : mat('butter', 3), flakes ? 60 : 26);
  flies.frustumCulled = false;
  if (!cellarShellOn) group.add(flies);
  const fly = Array.from({ length: flies.count }, () => ({ a: rnd() * 7, d: radius * (0.65 + rnd() * 0.3), h: 0.3 + rnd() * 2, s: 0.05 + rnd() * 0.1 }));
  const m4 = new THREE.Matrix4();
  const puffAt = new THREE.Vector3();
  const puffSize = new THREE.Vector3();
  const puffTurn = new THREE.Quaternion();

  // GH-NEXT: the Grand Hotel's shared rooms (public ids) merge lite (one-segment rounding, a coarse shadow proxy; room/mergeStatic.ts).
  // L5 (tester 7 Dec): the tavern, the first room every player sees, merges lite too.
  // HOTEL 10 DEC: the player's own hotel room too (its walls alone were ~60k triangles in two passes).
  // CELLAR 13 DEC: the tavern merges LEAN too (hidden and down-facing faces gone, part shadows; same picture), untiled (draw calls are short).
  const lite = isPublicRoomId(room.id) || tavern || room.kind === 'hotel' || cellarShellOn ? { lite: true, chunk: ROOM_CHUNK, lean: room.shape.startsWith('grand_') || court || ((tavern || cellarShellOn) && tavernLeanOn()), untiled: tavern || cellarShellOn, house: tavern || home, ...(tavern || home ? { paint: 'shell' as const } : {}) } : { lite: false };
  // R21-CELLAR-1a / R22-KITCHEN-2: the loam beds (farm.ts cellarLoamCells) as one bed with a plank kerb (room/shell/loamBed.ts).
  buildLoamBed(stat, cellarLoamCells(room), cols, rows);
  mergeStatic(stat, lobby ? { ...lite, house: true, paint: 'shell' } : lite); // the lobby's fieldstone foundation and step; its walls keep their own look
  mergeStatic(floorGroup);
  if (!cellar) mergeStatic(front, lite);
  if (oakDoor) mergeStatic(doorLamps, lite);
  // Hidden until the first cutaway says the front wall stands (it starts lowered for the arrival camera on the street side).
  doorLamps.visible = false;
  doorLamps.traverse((o) => void (o.castShadow = false));
  for (const w of dirs.values()) mergeStatic(w.group, lite);
  // The kitchen's shelves, pans and hung food: ONE yielding mesh for both walls, made after the walls' merge (plan S3, S5).
  kitchen?.yields.finish(group);
  vault?.yields.finish(group);
  vault?.tips.finish(group);
  const walls: Wall[] = [...dirs.values()];
  if (!cellar) walls.push({ group: front, nx: 0, nz: 1 });
  const floor = floorGroup.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  /** POLISH 7 DEC P2: the first cut-away after the room is built snaps (no full-height front wall easing down on the arrival frame). */
  let settled = false;

  return {
    group,
    floor,
    windowGlass: glass,
    shellKey: shellPlanKey(plan),
    ...(cellarShellOn ? { backdrop: hex('ink') } : {}),
    ...(bigVault ? { seeThrough: bigVault.seeThrough } : {}),
    ...(tavern ? { lamplit: true, lampSpots: isTavernHall(room) && roomApart(room) ? bigHallLamps(cols, rows) : [[cols * 0.28, rows * 0.72], [cols * 0.8, rows * 0.82], [cols * 0.34, rows * 0.42]] as const } : cellarShellOn ? { lamplit: 'vault' as const, ...(big ? { lampSpots: VAULT_LAMPS } : vault ? { lampSpots: vault.lamps } : {}) } : court ? { lamplit: 'hall' as const, lampSpots: HALL_LAMPS } : {}),
    ...(vault?.board ? { ledgerBoard: () => ((dirs.get('0,-1')?.group.scale.y ?? 1) < 0.6 || vault.yields.covered(vault.board!) ? null : vault.board) } : {}),
    ...(calendar ? { wallCalendar: () => ((dirs.get(`${calendar.nx},${calendar.nz}`)?.group.scale.y ?? 1) < 0.6 ? null : calendarHit) } : {}),
    cutaway(camX, camZ, dt) {
      const len = Math.hypot(camX, camZ) || 1;
      for (const w of walls) {
        const target = (w.nx * camX + w.nz * camZ) / len > 0.18 ? LOW : 1;
        w.group.scale.y += (target - w.group.scale.y) * (settled ? Math.min(1, dt * 9) : 1);
      }
      // BIG-TAV-3: the door's lanterns rise with the front wall and hide while it is down (no squashed lumps on the sill).
      doorLamps.scale.y = front.scale.y;
      doorLamps.visible = front.scale.y > 0.6;
      settled = true;
      if (kitchen) {
        kitchen.yields.setLowered('north', dirGroup(0, -1).scale.y < 0.6);
        kitchen.yields.setLowered('west', dirGroup(-1, 0).scale.y < 0.6);
        kitchen.yields.setLowered('east', dirGroup(1, 0).scale.y < 0.6);
        kitchen.yields.setLowered('south', dirGroup(0, 1).scale.y < 0.6);
      }
      if (vault) {
        for (const [tag, nx, nz] of [['north', 0, -1], ['west', -1, 0], ['east', 1, 0], ['south', 0, 1]] as const) {
          const low = (dirs.get(`${nx},${nz}`)?.group.scale.y ?? 1) < 0.6;
          vault.yields.setLowered(tag, low);
          vault.tips.setLowered(tag, low);
        }
      }
    },
    night(on) {
      isNight = on;
      yard?.night(on);
    },
    shellPools(spots) {
      poolSpots = spots;
      drawPools();
    },
    shellYield(items) {
      kitchen?.yields.yieldTo(items);
      if (calendar) calendarHit = calendarBox(calendar, items);
      vault?.yields.yieldTo(items);
      vault?.tips.yieldTo(items);
    },
    hearthAt: tavern && fireWall ? fireAt : null,
    hearthLit(on) {
      if (on === hearthOn) return;
      const first = hearthOn === null;
      hearthOn = on;
      if (first) hearthK = on ? 1 : 0;
    },
    hearthBurns: () => hearthOn !== false,
    hearthFuel(level, dt) {
      // The first call after a (re)build stands at once: no fire sinking on arrival.
      hearthWood = woodSet ? THREE.MathUtils.damp(hearthWood, level, 2.5, dt) : level;
      woodSet = true;
    },
    hearthWarmth: warmth,
    hearthCheer(lift, dt) {
      if (hearthLift === lift) return;
      hearthLift = Math.abs(lift - hearthLift) < 0.001 ? lift : THREE.MathUtils.damp(hearthLift, lift, 1.8, dt);
    },
    animate(t) {
      if (hearthOn !== null && hearthK !== (hearthOn ? 1 : 0)) {
        const step = hearthT < 0 ? 0 : Math.min(0.1, Math.max(0, t - hearthT)) / HEARTH_WAKE_S;
        hearthK = Math.min(1, Math.max(0, hearthK + (hearthOn ? step : -step)));
      }
      hearthT = t;
      if (fireLight && hearthOn !== null) fireLight.intensity = HEARTH_LIGHT * (0.12 + 0.88 * hearthK * hearthWood);
      if (fires) {
        // The kitchen fire hides while its wall is cut away (the hearth folds down with it).
        const kitchenUp = (kitchenWall?.scale.y ?? 1) > 0.5;
        const still = reducedMotion();
        fireSpots.forEach((f, i) => {
          const hidden = f.kitchen ? !kitchenUp : (hearthWall?.scale.y ?? 1) < 0.5;
          const burn = f.kitchen ? 1 : hearthK * hearthWood;
          const k = hidden ? 0 : (f.s / FIRE_BASE) * flameFactor(i * 1.7 + 0.4, t, still) * burn;
          puffAt.set(f.x, f.y, f.z);
          // Raise the existing tongues under the pot. Leave the lamps and the kitchen fire alone.
          const height = still || f.kitchen ? 1 : 1 + 0.18 * hearthLift;
          puffSize.set((f.s / FIRE_BASE) * Math.min(1, burn * 2), k * 1.08 * height, (f.s / FIRE_BASE) * Math.min(1, burn * 2));
          if (k === 0) puffSize.setScalar(0);
          fires.setMatrixAt(i, m4.compose(puffAt, puffTurn, puffSize));
        });
        fires.instanceMatrix.needsUpdate = true;
      }
      const warm = warmth();
      if (hearthPool && (Math.abs(warm - poolWarmth) > 0.03 || (warm !== poolWarmth && (warm === 0 || warm === 1)))) {
        // The fire's own pool grows over the floor with it.
        poolWarmth = warm;
        hearthPool.s = HEARTH_POOL * warmShare(warm, 0.2);
        hearthPool.r = HEARTH_POOL_R * warmShare(warm, 0.55);
        drawPools();
      }
      if (pools) (pools.material as THREE.MeshBasicMaterial).opacity = (isNight ? 1 : 0.3) * warmShare(warm, 0.4);
      bigVault?.lights.forEach((l, i) => (l.intensity = 7 * flameFactor(1.1 + i * 2.7, t * 1.2, reducedMotion())));
      if (vault) {
        // Under the ground: the same lantern light by day and by night (stage.ts VAULT).
        vault.lights.forEach((l, i) => (l.intensity = LANTERN_POWER[i]! * flameFactor(1.1 + i * 2.7, t * 1.2, reducedMotion())));
      }
      if (kitchen) kitchen.light.intensity = 6 * flameFactor(2.3, t * 1.3, reducedMotion()) * (isNight ? 1 : 0.35);
      const ownSmoke = (hearthWall?.scale.y ?? 1) > 0.5 && hearthK > 0.5;
      if (smoke) smoke.mesh.visible = ownSmoke || !!yard?.chimneys.length;
      if (smoke?.mesh.visible) {
        yard?.chimneys.forEach((c, n) => {
          for (let i = 0; i < YARD_PUFFS; i++) {
            const k = (t * 0.09 + i / YARD_PUFFS + n * 0.37) % 1;
            puffAt.set(c.x + k * 0.8 + Math.sin(k * 8 + n) * 0.1, c.y + k * 1.9, c.z);
            puffSize.setScalar(0.45 + k * 1.1);
            const at = SMOKE_PUFFS + n * YARD_PUFFS + i;
            smoke!.mesh.setMatrixAt(at, m4.compose(puffAt, puffTurn, puffSize));
            smoke!.alpha.setX(at, 0.26 * (1 - k));
          }
        });
        for (let i = 0; i < SMOKE_PUFFS; i++) {
          const k = (t * 0.14 + i / SMOKE_PUFFS) % 1;
          const out = nearHearth(fireAt, fireWall ? -0.46 : 0.26, 0);
          puffAt.set(out.x + k * 0.9 + Math.sin(k * 9) * 0.12, (fireWall ? HEARTH_TOP + 0.05 : 3.35) + k * 2.4, out.z + Math.sin(k * 6) * 0.15);
          puffSize.setScalar(0.5 + k * 1.3);
          smoke.mesh.setMatrixAt(i, m4.compose(puffAt, puffTurn, puffSize));
          smoke.alpha.setX(i, ownSmoke ? 0.32 * (1 - k) : 0);
        }
        smoke.mesh.instanceMatrix.needsUpdate = true;
        smoke.alpha.needsUpdate = true;
      }
      sway(t);
      if (flakes) for (const [i, d] of fly.entries()) {
        // Never over the floor: a flake inside the room's rectangle is moved out through the nearest long wall.
        const x = cx + Math.cos(d.a) * d.d * 1.25 + Math.sin(t * 0.6 + d.a * 3) * 0.3;
        const z = cz + Math.sin(d.a) * d.d * 1.25;
        const over = x > -0.4 && x < cols + 0.4 && z > -0.4 && z < rows + 0.4;
        m4.makeTranslation(x, 3.4 - ((t * (0.3 + d.s * 2) + d.h * 5) % 4), over ? (z < cz ? -0.6 - d.h : rows + 0.6 + d.h) : z);
        flies.setMatrixAt(i, m4);
      }
      else for (const [i, d] of fly.entries()) {
        m4.makeTranslation(cx + Math.cos(d.a + t * d.s) * d.d, d.h + Math.sin(t * 1.4 + d.a) * 0.25 - 0.4, cz + Math.sin(d.a + t * d.s) * d.d);
        flies.setMatrixAt(i, m4);
      }
      flies.instanceMatrix.needsUpdate = true;
    },
  };
}
