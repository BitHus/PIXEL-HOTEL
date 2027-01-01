// BUILD HELPERS (H3, wave D-HB): the snap guides while placing and the "Align to centre" move for wall items.
// The maths is pure (alignGuides, wallCentreAt: tested in alignGuides3d.test.ts); AlignGuides3d draws the lines. Nothing here decides
// whether a spot is allowed: the shared placing rules still do (a guide is only a hint, a centre move goes through GameAPI.moveItem).
import * as THREE from 'three';
import { footprintRect, getFurnitureType, ridersOf, wallItemRect, WALL_BAND, type FurnitureItem, type PlaceAt, type Placement, type Point, type Rect, type Room } from '@pixel-hotel/shared';
import { bandOf } from '../room/itemPose.ts';
import { U } from '../kit.ts';

/** A match this close (world px) counts as lined up. */
export const ALIGN_EPS = 1.5;
/** At most this many neighbour guides at once (the rest would only clutter). */
const MAX_NEIGHBOUR_GUIDES = 3;
/** How far a centre line reaches past the ghost, px. */
const CENTRE_REACH = 160;

export interface Guide {
  /** 'x' = a vertical line (a column, constant x); 'y' = a horizontal line (a row, constant y). Floor px. */
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
  kind: 'item' | 'centre';
}

export interface GhostPose {
  typeId: string;
  uid: number | null;
  /** The planned spot (a Placement or a placed item). */
  plan: Pick<Placement, 'x' | 'y' | 'facing' | 'onItemUid' | 'wallSide'>;
}

const span = (a: number, b: number, pad: number): [number, number] => [Math.min(a, b) - pad, Math.max(a, b) + pad];

/** The guides for a ghost: its column / row against the floor items and wall items of the room, and the room's centre line. */
export function alignGuides(room: Room, items: readonly FurnitureItem[], ghost: GhostPose): Guide[] {
  const type = getFurnitureType(ghost.typeId);
  if (ghost.plan.onItemUid !== null) return []; // on a surface: free spots, no guides
  if (ghost.plan.wallSide) return []; // FP1: a side or front wall: no guides yet
  const skip = new Set<number>(ghost.uid === null ? [] : [ghost.uid, ...ridersOf(items, ghost.uid).map((r) => r.uid)]);
  const out: Guide[] = [];
  const near: { d: number; g: Guide }[] = [];
  const others = items.filter((i) => i.roomId === room.id && !skip.has(i.uid) && i.onItemUid === null && getFurnitureType(i.typeId).wall === type.wall && !i.wallSide);

  if (type.wall) {
    const r = wallItemRect(ghost.plan, type);
    const cx = r.x + r.w / 2;
    const band = bandOf(room, { x: ghost.plan.x, y: ghost.plan.y });
    const floorY = band ? band.y + band.h : r.y + r.h;
    if (band && Math.abs(cx - (band.x + band.w / 2)) <= ALIGN_EPS) out.push({ axis: 'x', at: band.x + band.w / 2, from: floorY, to: floorY + CENTRE_REACH, kind: 'centre' });
    for (const o of others) {
      const or = wallItemRect(o, getFurnitureType(o.typeId));
      const ocx = or.x + or.w / 2;
      if (Math.abs(ocx - cx) <= ALIGN_EPS) near.push({ d: Math.abs(or.y - r.y), g: { axis: 'x', at: cx, from: floorY, to: floorY + CENTRE_REACH / 2, kind: 'item' } });
    }
  } else {
    const r = footprintRect(ghost.plan, type);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    if (Math.abs(cx - room.w / 2) <= ALIGN_EPS) out.push({ axis: 'x', at: room.w / 2, from: cy - CENTRE_REACH, to: cy + CENTRE_REACH, kind: 'centre' });
    if (Math.abs(cy - room.h / 2) <= ALIGN_EPS) out.push({ axis: 'y', at: room.h / 2, from: cx - CENTRE_REACH, to: cx + CENTRE_REACH, kind: 'centre' });
    for (const o of others) {
      const or = footprintRect(o, getFurnitureType(o.typeId));
      const ocx = or.x + or.w / 2;
      const ocy = or.y + or.h / 2;
      const d = Math.hypot(ocx - cx, ocy - cy);
      if (Math.abs(ocx - cx) <= ALIGN_EPS) {
        const [a, b] = span(cy, ocy, 12);
        near.push({ d, g: { axis: 'x', at: cx, from: a, to: b, kind: 'item' } });
      }
      // A row: the same centre line, or the same front edge (pieces of different depth standing in one line).
      const sameCentre = Math.abs(ocy - cy) <= ALIGN_EPS;
      if (sameCentre || Math.abs(or.y + or.h - (r.y + r.h)) <= ALIGN_EPS) {
        const [a, b] = span(cx, ocx, 12);
        near.push({ d, g: { axis: 'y', at: sameCentre ? cy : r.y + r.h, from: a, to: b, kind: 'item' } });
      }
    }
  }
  near.sort((a, b) => a.d - b.d);
  // The same line twice (two neighbours in one column) shows once; at most MAX_NEIGHBOUR_GUIDES item lines.
  let shown = 0;
  for (const n of near) {
    if (shown >= MAX_NEIGHBOUR_GUIDES) break;
    if (out.some((g) => g.axis === n.g.axis && Math.abs(g.at - n.g.at) <= ALIGN_EPS)) continue;
    out.push(n.g);
    shown++;
  }
  return out;
}

/** "Align to centre" for a wall item: the ghost centre (the middle of its sprite, as PlaceAt wants it) that puts it in the middle of
 *  its back wall band, same height. null = it is not a wall item, is already centred, or is wider than the band. */
export function wallCentreAt(room: Room, item: FurnitureItem): Point | null {
  const type = getFurnitureType(item.typeId);
  if (!type.wall || item.wallSide) return null;
  const band: Rect | null = bandOf(room, { x: item.x, y: item.y });
  if (!band || type.w > band.w) return null;
  const x = band.x + band.w / 2;
  if (Math.abs(x - item.x) <= ALIGN_EPS) return null;
  return { x, y: item.y - Math.min(type.height, WALL_BAND) / 2 };
}

/** Centre only changes x. Keep the whole-pixel height of hooks set with Shift. */
export function wallCentreMove(room: Room, item: FurnitureItem): PlaceAt | null {
  const center = wallCentreAt(room, item);
  return center && { center, facing: item.facing, snap: false };
}

const MAT = new THREE.LineBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false });
const MAT_CENTRE = new THREE.LineBasicMaterial({ color: 0x2ce8f5, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false });

/** The faint lines on the floor. */
export class AlignGuides3d {
  private readonly item = new THREE.LineSegments(new THREE.BufferGeometry(), MAT);
  private readonly centre = new THREE.LineSegments(new THREE.BufferGeometry(), MAT_CENTRE);
  private count = 0;

  constructor(scene: THREE.Scene) {
    for (const l of [this.item, this.centre]) {
      l.renderOrder = 5;
      l.frustumCulled = false;
      l.visible = false;
      l.name = 'align-guides';
      scene.add(l);
    }
  }

  /** The number of lines drawn now (tests, debugging). */
  get lines(): number {
    return this.count;
  }

  set(guides: readonly Guide[]): void {
    this.count = guides.length;
    const fill = (line: THREE.LineSegments, list: readonly Guide[]): void => {
      const pts: THREE.Vector3[] = [];
      for (const g of list) {
        pts.push(g.axis === 'x' ? new THREE.Vector3(g.at / U, 0.05, g.from / U) : new THREE.Vector3(g.from / U, 0.05, g.at / U));
        pts.push(g.axis === 'x' ? new THREE.Vector3(g.at / U, 0.05, g.to / U) : new THREE.Vector3(g.to / U, 0.05, g.at / U));
      }
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(pts);
      line.visible = pts.length > 0;
    };
    fill(this.item, guides.filter((g) => g.kind === 'item'));
    fill(this.centre, guides.filter((g) => g.kind === 'centre'));
  }

  clear(): void {
    this.set([]);
  }
}
