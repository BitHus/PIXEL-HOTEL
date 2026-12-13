// RF-A3 RARE FINDS LIFE (docs/PLAN-RARE-FINDS-10DEC.md section 3): the moving parts of the 12 rare-find pieces. models/rareFinds.ts marks
// them as live groups (userData.live + a LiveRecipe); models/common.ts keeps them as dynamic children of the piece's model (never merged),
// so they are drawn with the model and follow it; this only sets their local transform each frame. Look only: no rule, no state, nothing
// is given or taken. A piece switched off (item.on false) rests its offStill parts; reduced motion or the low quality tier = all still.
import * as THREE from 'three';
import { FISHERS_REST_PIECES, isRareFindPiece, MINER_LODGE_PIECES, type FurnitureItem } from '@pixel-hotel/shared';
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
}

const REST: LivePose = { dy: 0, dx: 0, rotY: 0, rotZ: 0, scale: 1, visible: true };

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
  return p;
}

interface Part {
  o: THREE.Object3D;
  r: Partial<LiveRecipe>;
  base: { y: number; x: number; ry: number; rz: number; s: number };
}

/** Finds a model's live parts once and remembers their rest pose. */
const partsOf = new WeakMap<THREE.Object3D, Part[]>();
function liveParts(model: THREE.Object3D): Part[] {
  let parts = partsOf.get(model);
  if (!parts) {
    parts = [];
    model.traverse((o) => {
      if (o.userData.live !== true) return;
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
  const update = (now: number): void => {
    if (h.view.items !== seen) {
      seen = h.view.items;
      mine = seen.filter((i) => isRareFindPiece(i.typeId) || MINER_LODGE_PIECES.includes(i.typeId) || FISHERS_REST_PIECES.includes(i.typeId)); // MI-5 + MI-7: the lodge's and Fisher's Rest live parts too
    }
    if (mine.length === 0) return;
    const allStill = reducedMotion() || activeQuality()?.tier === 'low';
    // Still and already at rest: nothing to do.
    if (allStill && wasStill) return;
    wasStill = allStill;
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
        o.visible = p.visible;
      }
    }
  };
  return { update };
}
