// GUIDE V2 HIGHLIGHT (C2, PLAN-HUD-TUTORIAL-REDO part C): the 3D mark of the tutorial's current target: a glowing outlined box (same look as the target
// ghost of blockPlay3d: translucent fill + edges) or a flat ring on a floor cell, (GUIDE PULSE 9 Dec: no arrow above it any more). A HUD button target gets the CSS class
// .g2-hl instead (a pulsing outline). WORLD MARKS (owner 4 Dec): a STATION target (a placed piece) is not drawn here while a mark layer has
// claimed it: the family's small pointer replaces the station's own mark (core/worldMarkStore.ts); the cell / block mark here is 60% of the old size. No rules: shared/src/guideV2.ts says WHICH step; this file only finds it on screen and draws it.
import * as THREE from 'three';
import {
  pierRect,
  BUILD_CELL, blockList, blockStack, buildNavGrid, doorZoneRect, innDoorSpots, isCellFree, isFrontDoorTarget, LAND_DOOR_TARGET, rectsOverlap, roomBlockers, SEED_STALL_TARGET, SQUARE_TAVERN_DOOR_TARGET, squareTavernDoorSpot, stallFront, type FurnitureItem, type GuideV2Target, type Room,
} from '@pixel-hotel/shared';
import { type HearthAt, nearHearth } from '../room/hearthSide.ts';
import { disposeOwn } from '../core/disposeTree.ts';
import { BLOCK_H, cellTop } from '../blocks/blockLayout.ts';

/** Where a target is: a point in the world (the mark's base centre, y = top of what it stands on), or a HUD element. */
export type HighlightSpot =
  | { kind: 'world'; x: number; y: number; z: number; box: boolean; /** A placed piece (a station): the WORLD MARK FAMILY draws its guide mark (core/worldMarkStore.ts). */ uid?: number; /** SERVE 17 DEC: a doorway to frame (garden door). */ frame?: DoorFrame }
  | { kind: 'dom'; el: HTMLElement };

export interface HighlightCtx {
  room: Room;
  items: readonly FurnitureItem[];
  /** Only supplied while the guide follows a batch, including a passive ready barrel. */
  brews?: readonly { barrelUid: number; readyAt: number }[];
  cooks?: readonly { stoveUid: number; readyAt: number }[];
  /** The avatar's world position (cells = world units). */
  avatar: { x: number; z: number };
  /** The cell the player punched last (the 'punched_cell' target). */
  lastPunched: { c: number; r: number } | null;
  itemTop(uid: number): THREE.Vector3 | null;
  /** STORY 23 DEC: the hall hearth (world units), null / absent = none in this room (the 'hearth' object). */
  hearth?: HearthAt | null;
  /** FH-B: the garden door's spot (room px) in the room on screen, null / absent = no land door here (the 'land_door' target). */
  landDoor?: { x: number; y: number } | null;
}

/**
 * SERVE 17 DEC (tester 17 Dec: from the default camera the garden door was a wall seen edge-on, only a small ring beside the stove): the
 * doorway the guide points at gets an upright glowing FRAME drawn through the walls. x, z = the doorway's centre on the floor edge (world
 * units), w = its width, yaw = 0 for a back-wall door, a quarter turn for a west-wall door.
 */
export interface DoorFrame {
  x: number;
  z: number;
  w: number;
  yaw: number;
}

/** The frame of the tavern's garden door in this room, or null (pure: room data only). */
export function gardenDoorFrame(room: Room): DoorFrame | null {
  const d = innDoorSpots(room).find((s) => s.id === 'tavern_to_garden');
  if (!d) return null;
  const s = d.spot;
  return d.side === 'west'
    ? { x: s.x / BUILD_CELL, z: (s.y + s.h / 2) / BUILD_CELL, w: s.h / BUILD_CELL, yaw: Math.PI / 2 }
    : { x: (s.x + s.w / 2) / BUILD_CELL, z: s.y / BUILD_CELL, w: s.w / BUILD_CELL, yaw: 0 };
}
/** The frame's height (world units, about a door). */
const FRAME_H = 1.8;

/** furniture `object` of a building target -> the placed piece's type id. */
const OBJECT_TYPE: Record<string, string> = { brewing_barrel: 'brewing_barrel', tap_stand: 'tap_stand', stove: 'stove', register: 'register', back_wall: 'register', serving_hatch: 'serving_hatch' };
/** hudButton `button` -> a selector in the HUD. */
const BUTTON_SELECTOR: Record<string, string> = { hotbar: '#ui [data-area="hotbar"]', gems: '#ui .hud3d-gems', menu: '#ui .gm3d-btn', catalog: '#ui button[aria-label^="Catalog"]', worlds: '#ui button[title^="Worlds: travel"]', build: '#ui button[aria-label^="Build"]' };

/** The HUD element of a hudButton target (null = not there or hidden). */
/** The hearth's ring: this far before the hearth (units), and how far from its middle a tap is still on it (its rim at the widest breath, and a little). */
export const HEARTH_RING_DX = 1.1;
export const RING_TAP_R = 0.65;

export function hudButtonEl(button: string): HTMLElement | null {
  const sel = BUTTON_SELECTOR[button];
  const all = sel ? [...document.querySelectorAll<HTMLElement>(sel)] : [];
  const seen = all.find((e) => e.offsetParent !== null);
  // 28 DEC: the Catalog lives in the Menu; while that is closed its Menu button is the one to tap.
  return seen ?? (all.some((e) => e.closest('.gm3d')) ? hudButtonEl('menu') : null);
}

const SQUARE_TAVERN_DOOR_WHERE = SQUARE_TAVERN_DOOR_TARGET.kind === 'cell' ? SQUARE_TAVERN_DOOR_TARGET.where : '';
const SEED_STALL_WHERE = SEED_STALL_TARGET.kind === 'cell' ? SEED_STALL_TARGET.where : '';
const LAND_DOOR_WHERE = LAND_DOOR_TARGET.kind === 'cell' ? LAND_DOOR_TARGET.where : '';

const dist2 =(c: number, r: number, a: { x: number; z: number }): number => (c + 0.5 - a.x) ** 2 + (r + 0.5 - a.z) ** 2;

/** The nearest block of this id (top of its stack) to the avatar, or null. */
function nearestBlock(ctx: HighlightCtx, id: string): { c: number; r: number } | null {
  let best: { c: number; r: number } | null = null;
  let bestD = Infinity;
  for (const b of blockList(ctx.room)) {
    if (b.block.id !== id) continue;
    const d = dist2(b.c, b.r, ctx.avatar);
    if (d < bestD) {
      bestD = d;
      best = { c: b.c, r: b.r };
    }
  }
  return best;
}

const blockSpot = (ctx: HighlightCtx, at: { c: number; r: number }): HighlightSpot => ({ kind: 'world', x: at.c + 0.5, y: cellTop(ctx.room, at.c, at.r), z: at.r + 0.5, box: blockStack(ctx.room, at.c, at.r).length > 0 });

/**
 * A free floor cell about two cells from the avatar toward the middle of the room (the first walk). RUN 3D-5 #3: never the door zone or the sill
 * (a cell next to the floor's edge), never a cell under furniture, a block, a tree or the water: the nav grid says what is free; a cell whose
 * eight neighbours are all free is preferred, a plainly free one is the fallback.
 */
function cellNearAvatar(ctx: HighlightCtx): { c: number; r: number } | null {
  const grid = buildNavGrid(ctx.room, roomBlockers(ctx.room, ctx.items));
  const door = doorZoneRect(ctx.room);
  const free = (c: number, r: number): boolean => isCellFree(grid, c, r) && blockStack(ctx.room, c, r).length === 0;
  const inDoor = (c: number, r: number): boolean => rectsOverlap({ x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL }, { x: door.x - BUILD_CELL, y: door.y - BUILD_CELL, w: door.w + 2 * BUILD_CELL, h: door.h + 2 * BUILD_CELL });
  const inner = (c: number, r: number): boolean => {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (!free(c + dc, r + dr)) return false;
    return true;
  };
  const ac = Math.floor(ctx.avatar.x);
  const ar = Math.floor(ctx.avatar.z);
  const sx = Math.sign(ctx.room.w / BUILD_CELL / 2 - ac) || 1;
  const sz = Math.sign(ctx.room.h / BUILD_CELL / 2 - ar) || 1;
  // TESTER 4 DEC DAY 3 #2: the axis with the farther middle goes first (on the castle square: north toward the fountain, not east under
  // the eaves of the lane's houses, where the ring + arrow read as the avatar's own spot while the doll stood beside them).
  const zFirst = Math.abs(ctx.room.h / BUILD_CELL / 2 - ar) > Math.abs(ctx.room.w / BUILD_CELL / 2 - ac);
  const base: [number, number][] = [[2 * sx, 0], [0, 2 * sz], [2 * sx, 2 * sz], [-2 * sx, 0], [0, -2 * sz], [3 * sx, 0], [0, 3 * sz], [3 * sx, 3 * sz], [-3 * sx, 0], [0, -3 * sz]];
  const offsets: [number, number][] = zFirst ? base.map(([dc, dr]) => [dr * (sx / sz), dc * (sz / sx)]) : base;
  for (const strict of [true, false]) {
    for (const [dc, dr] of offsets) {
      const c = ac + dc;
      const r = ar + dr;
      if (free(c, r) && !inDoor(c, r) && (!strict || inner(c, r))) return { c, r };
    }
  }
  return null;
}

/** Match the countdown's earliest batch. A stale batch cannot point outside the room.
 * Ties and stations without a batch keep the original furniture order. */
function guidePiece(ctx: HighlightCtx, typeId: string): FurnitureItem | undefined {
  if (!ctx.brews?.length && !ctx.cooks?.length) return ctx.items.find((item) => item.typeId === typeId);
  let best: FurnitureItem | undefined;
  let earliest = Infinity;
  for (const item of ctx.items) {
    if (item.typeId !== typeId) continue;
    const batch = typeId === 'brewing_barrel' ? ctx.brews?.find((b) => b.barrelUid === item.uid)
      : typeId === 'stove' ? ctx.cooks?.find((c) => c.stoveUid === item.uid) : undefined;
    if (!best || (batch && batch.readyAt < earliest)) {
      best = item;
      earliest = batch?.readyAt ?? Infinity;
    }
  }
  return best;
}

/** Finds the target of a step in the room on screen; null when it is not here (another room, nothing to show yet). */
export function findTarget(t: GuideV2Target, ctx: HighlightCtx): HighlightSpot | null {
  switch (t.kind) {
    case 'block': {
      const at = nearestBlock(ctx, t.block);
      return at ? blockSpot(ctx, at) : null;
    }
    case 'cell': {
      if (t.where === 'punched_cell') return ctx.lastPunched ? blockSpot(ctx, ctx.lastPunched) : null;
      if (t.where === 'dirt_cell') {
        const at = nearestBlock(ctx, 'dirt');
        return at ? blockSpot(ctx, at) : null;
      }
      if (t.where === 'near_avatar') {
        const at = cellNearAvatar(ctx);
        return at ? { kind: 'world', x: at.c + 0.5, y: cellTop(ctx.room, at.c, at.r), z: at.r + 0.5, box: false } : null;
      }
      if (t.where === SQUARE_TAVERN_DOOR_WHERE) {
        // F7: on the castle square, your tavern's door (shared squareStart.ts): a ring + arrow on the doorstep; a tap on the door or the door button there enters (DOOR INTENT).
        const d = squareTavernDoorSpot();
        return { kind: 'world', x: d.x, y: cellTop(ctx.room, Math.floor(d.x), Math.floor(d.z)), z: d.z, box: false };
      }
      if (t.where === SEED_STALL_WHERE) {
        const p = stallFront('seed_barrow');
        return p ? { kind: 'world', x: p.x / BUILD_CELL, y: cellTop(ctx.room, Math.floor(p.x / BUILD_CELL), Math.floor(p.y / BUILD_CELL)), z: p.y / BUILD_CELL, box: false } : null;
      }
      if (isFrontDoorTarget(t)) {
        // FIRST HOUR 27 DEC: the tavern's front door: a ring on its mat.
        if (ctx.room.kind !== 'shop') return null;
        const d = doorZoneRect(ctx.room);
        const x = (d.x + d.w / 2) / BUILD_CELL;
        const z = (d.y + d.h / 2) / BUILD_CELL;
        return { kind: 'world', x, y: cellTop(ctx.room, Math.floor(x), Math.floor(z)), z, box: false };
      }
      if (t.where === 'water_edge') {
        // FRAWG'S TOUR 2 JAN: the pond's pier in the park, where you fish.
        if (ctx.room.kind !== 'lakeside') return null;
        const p = pierRect();
        const x = (p.x + p.w / 2) / BUILD_CELL;
        const z = (p.y + p.h / 2) / BUILD_CELL;
        return { kind: 'world', x, y: cellTop(ctx.room, Math.floor(x), Math.floor(z)), z, box: false };
      }
      if (t.where === 'cellar_stairs') {
        // R21-LAYOUT-1a: the cellar door of this room (the stair arch behind the bar; the side door on a tavern that kept it): a ring on its foot.
        const d = innDoorSpots(ctx.room).find((s) => s.id === 'tavern_to_cellar');
        if (!d) return null;
        const x = (d.spot.x + d.spot.w / 2) / BUILD_CELL;
        const z = (d.spot.y + d.spot.h / 2) / BUILD_CELL;
        return { kind: 'world', x, y: cellTop(ctx.room, Math.floor(x), Math.floor(z)), z, box: false };
      }
      if (t.where === LAND_DOOR_WHERE) {
        // FH-B LAND CHAPTER: the tavern's garden door (the way to your land): a ring on its doorstep, none in a room without it.
        const d = ctx.landDoor;
        if (!d) return null;
        const x = d.x / BUILD_CELL;
        const z = d.y / BUILD_CELL;
        const frame = gardenDoorFrame(ctx.room);
        return { kind: 'world', x, y: cellTop(ctx.room, Math.floor(x), Math.floor(z)), z, box: false, ...(frame ? { frame } : {}) };
      }
      return null;
    }
    case 'building': {
      if (t.object === 'hearth') {
        // STORY 23 DEC: the hall hearth is part of the house, not a piece: a ring on the floor before it. HUD 27 DEC: no
        // door frame round its mouth (drawn through the walls, half off a phone screen, it looked like a fault).
        const at = ctx.hearth;
        return at ? { kind: 'world', ...nearHearth(at, HEARTH_RING_DX), y: 0, box: false } : null;
      }
      const typeId = t.object ? OBJECT_TYPE[t.object] : undefined;
      const item = typeId ? guidePiece(ctx, typeId) : undefined;
      const top = item ? ctx.itemTop(item.uid) : null;
      return top && item ? { kind: 'world', x: top.x, y: top.y, z: top.z, box: false, uid: item.uid } : null;
    }
    case 'hudButton': {
      const el = hudButtonEl(t.button);
      return el ? { kind: 'dom', el } : null;
    }
    default:
      return null; // 'plot' targets (tavern front, home, cellar spot) have no place in the 3D world yet
  }
}

/** The mark itself: one reusable group in the scene; `place` moves it, `hide` takes it away, `tick` animates (call every frame). */
export function createHighlight3d(parent: THREE.Object3D) {
  const group = new THREE.Group();
  group.visible = false;
  const fill = new THREE.MeshBasicMaterial({ color: 0x2ce8f5, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false });
  const edge = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false });
  const boxGeo = new THREE.BoxGeometry(1.06, BLOCK_H * 1.06, 1.06);
  const box = new THREE.Group();
  const fillMesh = new THREE.Mesh(boxGeo, fill);
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edge);
  box.add(fillMesh, lines);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x2ce8f5, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, depthTest: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.44, 40), ringMat);
  // A dark silhouette stays legible against light wood and pools of candlelight.
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.275, 0.495, 40),
    new THREE.MeshBasicMaterial({ color: 0x262b44, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false, depthTest: false }));
  rim.renderOrder = 19;
  ring.add(rim);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  // GUIDE PULSE (owner 9 Dec, ui/guideGlow.css): ONE signal: the breathing floor ring OR the breathing box, no bouncing arrow on top.
  // SERVE 17 DEC: the doorway frame (two posts and a lintel), drawn through the walls like the ring, so a door seen edge-on still shows.
  const frame = new THREE.Group();
  const post = new THREE.BoxGeometry(0.08, FRAME_H, 0.08);
  const posts = [new THREE.Mesh(post, ringMat), new THREE.Mesh(post, ringMat)];
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.08), ringMat);
  frame.add(...posts, lintel);
  frame.visible = false;
  for (const o of [fillMesh, lines, ring, ...posts, lintel]) o.renderOrder = 20;
  group.add(box, ring, frame);
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  parent.add(group);
  let baseY = 0;
  return {
    place(x: number, y: number, z: number, asBox: boolean, door?: DoorFrame): void {
      group.position.set(x, y, z);
      baseY = y;
      box.visible = asBox;
      box.position.y = -BLOCK_H / 2;
      ring.visible = !asBox;
      frame.visible = door !== undefined;
      if (door) {
        frame.position.set(door.x - x, 0, door.z - z);
        frame.rotation.y = door.yaw;
        const half = door.w / 2;
        posts[0]!.position.set(-half, FRAME_H / 2, 0);
        posts[1]!.position.set(half, FRAME_H / 2, 0);
        lintel.scale.x = door.w + 0.08;
        lintel.position.set(0, FRAME_H, 0);
      }
      group.visible = true;
    },
    hide(): void {
      group.visible = false;
    },
    get shown(): boolean {
      return group.visible;
    },
    tick(nowMs: number): void {
      if (!group.visible) return;
      // A slow breath (1.6 s, as the HUD glow); reduced motion = steady.
      const b = still ? 0.5 : 0.5 + 0.5 * Math.sin((nowMs / 1600) * Math.PI * 2);
      ring.scale.setScalar(0.94 + 0.14 * b);
      ringMat.opacity = 0.86 + 0.14 * b;
      fill.opacity = 0.18 + 0.18 * b;
      group.position.y = baseY;
    },
    dispose(): void {
      disposeOwn(group);
    },
  };
}

export type Highlight3d = ReturnType<typeof createHighlight3d>;
