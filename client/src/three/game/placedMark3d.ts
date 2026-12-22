// R21-HB-E SHOW ME: the bag said a thing stands in this room. The bag closes, the view eases to the nearest one (a FREE LOOK, so it eases
// back by itself after a rest or a step, core/freeLook.ts) and every one of them glows for a moment, through whatever stands before it.
// Look only: nothing is selected, moved or saved.
import * as THREE from 'three';
import { blockList, holdsBagThings, showKindOf, shownIds, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W, cellTop } from '../blocks/blockLayout.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { freeArea } from '../core/freeArea.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { PEEK_WINDOW_MS, peekEase, peekSafeRect, peekShift } from './guidePeek.ts';

/** How long the glow stays (ms), from the moment the bag is out of the way. */
export const MARK_MS = 4500;
/** At most this many glow at once (the nearest ones). */
export const MARK_MAX = 12;
const PAD = 0.05;
const RATE = 8;

/** The placed pieces that are, or hold on show, this thing. Pure. */
export function markedItems(id: string, items: readonly FurnitureItem[]): FurnitureItem[] {
  return items.filter((i) => i.roomId !== null && (i.typeId === id || (i.shown !== undefined && holdsBagThings(showKindOf(i.typeId)) && shownIds(i).includes(id))));
}

/** The boxes (world units) of the blocks with this id. Pure. */
export function blockBoxes(id: string, room: Room): THREE.Box3[] {
  return blockList(room).filter((b) => b.block.id === id).map((b) => {
    const above = (room.blocks[`${b.c},${b.r}`]?.length ?? 1) - 1 - b.level;
    const top = cellTop(room, b.c, b.r) - above * BLOCK_H;
    const half = BLOCK_W / 2;
    return new THREE.Box3(new THREE.Vector3(b.c + 0.5 - half, top - BLOCK_H, b.r + 0.5 - half), new THREE.Vector3(b.c + 0.5 + half, top, b.r + 0.5 + half));
  });
}

export interface PlacedMarkHooks {
  scene: THREE.Object3D;
  ui: HTMLElement;
  view: RoomView3d;
  rig: CameraRig;
  avatar(): { x: number; z: number };
  /** The bag (or its camera lift) still holds the view. */
  bagOwnsView(): boolean;
}

export function setupPlacedMark3d(h: PlacedMarkHooks) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const edges = new THREE.EdgesGeometry(geo);
  const fill = new THREE.MeshBasicMaterial({ color: 0xfeae34, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false });
  const line = new THREE.LineBasicMaterial({ color: 0xfee761, transparent: true, depthTest: false });
  const group = new THREE.Group();
  group.visible = false;
  h.scene.add(group);
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const at = new THREE.Vector3();
  const scr = { x: 0, y: 0 };
  const me = { x: 0, y: 0 };
  let live: { roomId: number; since: number | null; look: boolean; last: number } | null = null;

  const stopLook = (): void => {
    if (!live?.look) return;
    live.look = false;
    h.rig.panEnd();
  };
  const hide = (): void => {
    stopLook();
    live = null;
    group.visible = false;
    group.clear();
  };
  // The player takes the view: the ease stops under the finger, the glow stays.
  for (const type of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(type, () => { if (live?.since != null) stopLook(); }, { capture: true, passive: true });

  return {
    /** The view is on its way to the thing (no other peek may pull it now). */
    get looking(): boolean {
      return live?.look === true;
    },
    /** False = it does not stand in this room (any more). */
    show(id: string): boolean {
      hide();
      const a = h.avatar();
      const far = (b: THREE.Box3): number => Math.hypot(b.getCenter(at).x - a.x, at.z - a.z);
      const boxes = markedItems(id, h.view.items).map((i) => h.view.boundsOf(i.uid)).filter((b): b is THREE.Box3 => b !== null && !b.isEmpty());
      boxes.push(...blockBoxes(id, h.view.room));
      if (boxes.length === 0) return false;
      boxes.sort((p, q) => far(p) - far(q));
      for (const b of boxes.slice(0, MARK_MAX)) {
        const g = new THREE.Group();
        const fillMesh = new THREE.Mesh(geo, fill);
        const lines = new THREE.LineSegments(edges, line);
        fillMesh.renderOrder = 20;
        lines.renderOrder = 21;
        g.add(fillMesh, lines);
        b.getCenter(g.position);
        b.getSize(g.scale).addScalar(PAD * 2);
        group.add(g);
      }
      live = { roomId: h.view.room.id, since: null, look: true, last: 0 };
      return true;
    },
    update(now: number): void {
      if (!live) return;
      if (h.view.room.id !== live.roomId) return hide();
      if (live.since === null) {
        if (h.bagOwnsView()) return;
        live.since = live.last = now;
        group.visible = true;
      }
      const age = now - live.since;
      if (age > MARK_MS) return hide();
      const breath = still ? 0.5 : 0.5 - 0.5 * Math.cos((age / 900) * Math.PI * 2);
      const out = Math.min(1, (MARK_MS - age) / 400);
      fill.opacity = (0.2 + 0.25 * breath) * out;
      line.opacity = (0.75 + 0.25 * breath) * out;
      if (live.look) {
        if (age > PEEK_WINDOW_MS) return stopLook();
        const a = h.avatar();
        h.rig.toScreen(at.copy(group.children[0]!.position), scr);
        h.rig.toScreen(at.set(a.x, 0.8, a.z), me);
        const r = peekSafeRect({ free: freeArea(innerWidth, innerHeight), cardBottom: 0, hudLeft: null, arrow: 48, side: 48 });
        const { dx, dy } = peekShift(scr, me, r);
        const k = peekEase(now - live.last, RATE);
        if (Math.abs(dx) + Math.abs(dy) > 1) h.rig.pan(dx * k, dy * k);
      }
      live.last = now;
    },
  };
}

export type PlacedMark3d = ReturnType<typeof setupPlacedMark3d>;
