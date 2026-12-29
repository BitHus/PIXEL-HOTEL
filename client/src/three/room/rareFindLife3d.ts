// RF-A3 RARE FINDS LIFE (docs/PLAN-RARE-FINDS-10DEC.md section 3): the moving parts of the 12 rare-find pieces. models/rareFinds.ts marks
// them as live groups (userData.live + a LiveRecipe); models/common.ts keeps them as dynamic children of the piece's model (never merged),
// so they are drawn with the model and follow it; this only sets their local transform each frame. Look only: no rule, no state, nothing
// is given or taken. A piece switched off (item.on false) rests its offStill parts; reduced motion or the low quality tier = all still.
import * as THREE from 'three';
import { BARDS_CORNER_PIECES, CLAW_SHELF2_PIECES, FISHERS_REST_PIECES, GARDEN_BARN_PIECES, HEARTH_SUPPER_PIECES, isRareFindPiece, MINER_LODGE_PIECES, WILD_CURIOS, itemSetOf, type FurnitureItem } from '@pixel-hotel/shared';
import { activeQuality } from '../core/qualityStage3d.ts';
import { reducedMotion } from '../kit.ts';
import type { LiveRecipe } from '../models/rareFinds.ts';
import type { RoomView3d } from './roomView.ts';

/** A live part's pose relative to its rest pose. */
export interface LivePose {
  dy: number;
  dx: number;
  rotY: number;
  rotZ: number;
  scale: number;
  visible: boolean;
  /** Its height as a share of itself. */
  tall: number;
}

const REST: LivePose = { dy: 0, dx: 0, rotY: 0, rotZ: 0, scale: 1, visible: true, tall: 1 };

/** Pure: the pose of a live part at time t (seconds). `still` = rest (switched off / reduced motion): a rise ring and a glint hide then. */
export function livePose(r: Partial<LiveRecipe>, t: number, still: boolean): LivePose {
  const hideWhenStill = r.rise !== undefined || r.glint !== undefined;
  if (still) return { ...REST, visible: !hideWhenStill };
  const p: LivePose = { ...REST };
  if (r.spin) p.rotY = t * r.spin;
  if (r.bob) p.dy = Math.sin(t * Math.PI * 2 * r.bob[1]) * r.bob[0];
  if (r.sway) p.rotZ = Math.sin(t * Math.PI * 2 * r.sway[1]) * r.sway[0];
  if (r.beat) {
    // A double pulse ("lub-dub") at the start of each beat, resting the rest of it.
    const f = (t * r.beat) % 1;
    const pulse = (c: number) => Math.max(0, 1 - Math.abs(f - c) / 0.07);
    p.scale = 1 + 0.16 * pulse(0.07) + 0.09 * pulse(0.24);
  }
  if (r.glint) {
    const [span, every] = r.glint;
    const f = (t % every) / 0.45; // a crossing takes 0.45 s, then it waits
    p.visible = f < 1;
    p.dx = (f * 2 - 1) * span;
  }
  if (r.rise) {
    const [span, every] = r.rise;
    const f = (t % every) / every;
    p.dy = f * span;
    p.scale = Math.max(0.05, 1 - f * 0.55) * (f < 0.85 ? 1 : (1 - f) / 0.15);
  }
  if (r.swell) p.tall = 1 + r.swell[0] * (0.5 - 0.5 * Math.cos((t / r.swell[1]) * Math.PI * 2));
  return p;
}

/** MI-14 seconds a drape takes to gather open or fall shut (eased, never a jump). */
export const GATHER_S = 0.6;

/** Pure: one frame of a drape's x scale toward `target` (gather when on, 1 when off), at a steady pace, the whole way in GATHER_S. */
export function gatherStep(k: number, target: number, dt: number, span: number): number {
  if (span <= 0) return target;
  const step = (dt / GATHER_S) * span;
  return target > k ? Math.min(target, k + step) : Math.max(target, k - step);
}

/** Pure: a wheel's speed one frame on: it gathers way and runs out in about a second. */
export function rollSpeed(v: number, target: number, dt: number): number {
  const n = v + (target - v) * Math.min(1, dt * 3);
  return Math.abs(n - target) < 0.005 ? target : n;
}

interface Part {
  o: THREE.Object3D;
  r: Partial<LiveRecipe>;
  base: { y: number; x: number; ry: number; rz: number; s: number };
  /** MI-14: a drape's x scale now (gather recipe only). */
  k?: number;
  /** A wheel's angle and speed now (roll recipe only). */
  a?: number;
  v?: number;
}

/** Finds a model's live parts once and remembers their rest pose. */
const partsOf = new WeakMap<THREE.Object3D, Part[]>();
function liveParts(model: THREE.Object3D): Part[] {
  let parts = partsOf.get(model);
  if (!parts) {
    parts = [];
    model.traverse((o) => {
      if (o.userData.live !== true) return;
      // MI-9: a part that only answers a tap (poke, no motion: the plush slime's squish, Rattles' shake) is room/interactive3d.ts's.
      const r = o.userData as Partial<LiveRecipe>;
      if (r.poke !== undefined && !r.spin && !r.bob && !r.sway && !r.beat && !r.glint && !r.rise && r.gather === undefined) return;
      parts!.push({ o, r: o.userData as Partial<LiveRecipe>, base: { y: o.position.y, x: o.position.x, ry: o.rotation.y, rz: o.rotation.z, s: o.scale.x } });
    });
    partsOf.set(model, parts);
  }
  return parts;
}

/** Each frame: moves the live parts of every rare-find piece shown in the room. */
export function setupRareFindLife3d(h: { view: RoomView3d }): { update(now: number): void } {
  let seen: readonly FurnitureItem[] | null = null;
  let mine: FurnitureItem[] = [];
  let wasStill = false;
  let lastNow = 0;
  let drapesMoving = false;
  const update = (now: number): void => {
    const changed = h.view.items !== seen;
    if (changed) {
      seen = h.view.items;
      // MI-5 + MI-7 + MI-14 + MI-11 + MI-9 + MI-13: the lodge's, Fisher's Rest's and Bard's Corner's live parts too
      mine = seen.filter((i) => isRareFindPiece(i.typeId) || MINER_LODGE_PIECES.includes(i.typeId) || FISHERS_REST_PIECES.includes(i.typeId) || BARDS_CORNER_PIECES.includes(i.typeId) || GARDEN_BARN_PIECES.includes(i.typeId) || HEARTH_SUPPER_PIECES.includes(i.typeId) || CLAW_SHELF2_PIECES.includes(i.typeId) || WILD_CURIOS.includes(i.typeId) || itemSetOf(i.typeId) !== undefined || i.typeId.startsWith('pressed_'));
    }
    const dt = lastNow > 0 ? Math.min(0.1, (now - lastNow) / 1000) : 0;
    lastNow = now;
    if (mine.length === 0) return;
    const allStill = reducedMotion() || activeQuality()?.tier === 'low';
    // Still and already at rest: nothing to do (a switched drape still has to follow its switch).
    if (allStill && wasStill && !changed && !drapesMoving) return;
    wasStill = allStill;
    drapesMoving = false;
    const t = now / 1000;
    for (const item of mine) {
      const model = h.view.model(item.uid);
      if (!model?.visible) continue;
      const off = item.on === false;
      // Each piece its own phase, so two orreries do not turn in step.
      const tt = t + (item.uid % 17) * 0.37;
      for (const part of liveParts(model)) {
        const p = livePose(part.r, tt, allStill || (off && part.r.offStill === true));
        const { o, base } = part;
        o.position.y = base.y + p.dy;
        o.position.x = base.x + p.dx;
        o.rotation.y = base.ry + p.rotY;
        o.rotation.z = base.rz + p.rotZ;
        o.scale.setScalar(base.s * p.scale);
        o.scale.y *= p.tall;
        o.visible = p.visible;
        if (part.r.roll !== undefined) {
          part.v = allStill ? 0 : rollSpeed(part.v ?? (off ? 0 : part.r.roll), off ? 0 : part.r.roll, dt);
          part.a = ((part.a ?? 0) + part.v * dt) % (Math.PI * 2);
          o.rotation.z = base.rz + part.a;
        }
        if (part.r.gather !== undefined) {
          // A drape follows the switch (state, not motion): eased, or at once under reduced motion / the low tier.
          const target = off ? 1 : part.r.gather;
          part.k = allStill || part.k === undefined ? target : gatherStep(part.k, target, dt, 1 - part.r.gather);
          if (part.k !== target) drapesMoving = true;
          o.scale.x = base.s * part.k;
        }
      }
    }
  };
  return { update };
}
