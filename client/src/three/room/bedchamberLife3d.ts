// MI-1 SNUG BEDCHAMBER LIFE (docs/PLAN-MORE-ITEMS-10DEC.md, look only): the moving parts of the bedchamber pieces. models/bedchamber.ts
// marks them as live groups (userData.live + a BedLive recipe); models/common.ts keeps them as dynamic children of the piece's model
// (never merged), so this only sets their local transform each frame:
//   drift  the Starcanopy bed's ring of little stars turns slowly under the canopy and breathes up and down;
//   rock   the rocking chair rocks while the OWN avatar sits in it (and eases back to rest when you stand up).
// No rule, no state, nothing is given or taken. Reduced motion or the low quality tier = all at rest.
import * as THREE from 'three';
import { BEDCHAMBER_PIECES, footprintRect, getFurnitureType, type FurnitureItem, type Point } from '@pixel-hotel/shared';
import { activeQuality } from '../core/qualityStage3d.ts';
import { reducedMotion } from '../kit.ts';
import type { BedLive } from '../models/bedchamber.ts';
import type { RoomView3d } from './roomView.ts';

/** Rock: amplitude (radians) and cycles per second; drift: turn (rad/s), bob amplitude (units) and cycles per second. */
export const ROCK_AMP = 0.07;
export const ROCK_HZ = 0.55;
export const DRIFT_SPIN = 0.25;
export const DRIFT_BOB = 0.06;
export const DRIFT_HZ = 0.2;

/** Pure: the pose of a live part at time t (s). `k` = how much it moves (0 rest .. 1 full; the rock eases in and out). */
export function bedPose(kind: BedLive['bed'], t: number, k: number): { rotX: number; rotY: number; dy: number } {
  if (kind === 'rock') return { rotX: Math.sin(t * Math.PI * 2 * ROCK_HZ) * ROCK_AMP * k, rotY: 0, dy: 0 };
  return { rotX: 0, rotY: t * DRIFT_SPIN * k, dy: Math.sin(t * Math.PI * 2 * DRIFT_HZ) * DRIFT_BOB * k };
}

/** Pure: true when a seated avatar at `at` (world px) sits in this piece (inside its footprint). */
export function seatedIn(item: Pick<FurnitureItem, 'x' | 'y' | 'facing' | 'typeId'>, at: Point): boolean {
  const r = footprintRect(item, getFurnitureType(item.typeId));
  return at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h;
}

interface Part {
  o: THREE.Object3D;
  kind: BedLive['bed'];
  base: { y: number; rx: number; ry: number };
}

const partsOf = new WeakMap<THREE.Object3D, Part[]>();
function liveParts(model: THREE.Object3D): Part[] {
  let parts = partsOf.get(model);
  if (!parts) {
    parts = [];
    model.traverse((o) => {
      if (o.userData.live !== true || (o.userData.bed !== 'rock' && o.userData.bed !== 'drift' && o.userData.bed !== 'lid')) return;
      parts!.push({ o, kind: o.userData.bed as BedLive['bed'], base: { y: o.position.y, rx: o.rotation.x, ry: o.rotation.y } });
    });
    partsOf.set(model, parts);
  }
  return parts;
}

export interface BedchamberLifeHooks {
  view: RoomView3d;
  /** The own avatar: seated or not, lying or not, and where (world px). */
  me(): { seated: boolean; lying?: boolean; at: Point };
}

/** Pure, T13-2: the box bed's roof (lid) shows unless the own avatar lies in this bed. */
export function lidShown(item: Pick<FurnitureItem, 'x' | 'y' | 'facing' | 'typeId'>, me: { lying?: boolean; at: Point }): boolean {
  return !(me.lying === true && seatedIn(item, me.at));
}

/** Each frame: moves the live parts of the bedchamber pieces shown in the room. */
export function setupBedchamberLife3d(h: BedchamberLifeHooks): { update(now: number): void } {
  let seen: readonly FurnitureItem[] | null = null;
  let mine: FurnitureItem[] = [];
  /** How far each rocking chair is rocking (0..1), eased. */
  const rockK = new Map<number, number>();
  let last = 0;
  const update = (now: number): void => {
    if (h.view.items !== seen) {
      seen = h.view.items;
      mine = seen.filter((i) => i.roomId !== null && (i.typeId === 'starcanopy_bed' || i.typeId === 'rocking_chair' || i.typeId === 'box_bed') && BEDCHAMBER_PIECES.includes(i.typeId));
    }
    if (mine.length === 0) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const still = reducedMotion() || activeQuality()?.tier === 'low';
    const t = now / 1000;
    const me = h.me();
    for (const item of mine) {
      const model = h.view.model(item.uid);
      if (!model?.visible) continue;
      const tt = t + (item.uid % 13) * 0.41;
      let k = still ? 0 : 1;
      if (item.typeId === 'rocking_chair') {
        const want = !still && me.seated && seatedIn(item, me.at) ? 1 : 0;
        const was = rockK.get(item.uid) ?? 0;
        k = was + (want - was) * Math.min(1, dt * 3);
        rockK.set(item.uid, k);
      }
      for (const part of liveParts(model)) {
        if (part.kind === 'lid') {
          part.o.visible = lidShown(item, me);
          continue;
        }
        const p = bedPose(part.kind, tt, k);
        part.o.rotation.x = part.base.rx + p.rotX;
        part.o.rotation.y = part.base.ry + p.rotY;
        part.o.position.y = part.base.y + p.dy;
      }
    }
  };
  return { update };
}
