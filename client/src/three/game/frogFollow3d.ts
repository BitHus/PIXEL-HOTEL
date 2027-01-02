// FRAWG COMES ALONG (owner 2 Jan): on his tour the frog hops behind you outdoors, in the town, the park, your garden and the wild world. He hops
// over your own footsteps (pet/companionTrail.ts), so he never ends up in a wall or over a hole. Indoors the guide frog (guideFrog3d.ts)
// sits beside you. One model, made the first time he comes along.
import * as THREE from 'three';
import { blinkClosed } from '@pixel-hotel/shared';
import { reducedMotion } from '../kit.ts';
import { pushTrail, trailPoint, type TrailPoint } from '../pet/companionTrail.ts';
import { createFrogModel, type FrogModel } from './frogModel3d.ts';
import { faceYaw, FROG_HOP_GAP_MS, FROG_HOP_MS, hopPose } from './guideFrog.ts';
import { FROG_SIZE } from './guideFrog3d.ts';

/** He sits this far behind you, and sets off when you are this far ahead (units along your footsteps). */
export const FROG_BEHIND = 1.5;
export const FROG_SET_OFF = 2.2;

/** The spots beside you he tries first. */
const SIDES = [[1.1, 0.6], [-1.1, 0.6], [1.1, -0.8], [-1.1, -0.8], [0, 1.3]] as const;

/** He hops behind you here on his tour: the frog that sits beside you (guideFrog3d.ts) then stays away, there is only one Frawg. Pure. */
export const frogFollows = (along: boolean, place: string | null): boolean =>
  along && (place === 'square' || place === 'park' || place === 'garden' || place === 'world');

/** Where his next hop goes: null = he stays. Pure. */
export function followHop(at: TrailPoint, trail: readonly TrailPoint[], me: TrailPoint): TrailPoint | null {
  if (Math.hypot(me.x - at.x, me.z - at.z) < FROG_SET_OFF) return null;
  const to = trailPoint(trail, FROG_BEHIND);
  return to && Math.hypot(to.x - at.x, to.z - at.z) > 0.3 ? to : null;
}

/** `free` = he can sit here (your land and the wild world know their blocks; null = ask nobody, he waits for your first steps). */
export function createFrogFollow3d(root: THREE.Object3D, free: (x: number, y: number, z: number) => boolean | null) {
  let model: FrogModel | null = null;
  const trail: TrailPoint[] = [];
  let at: TrailPoint | null = null;
  let hop: { from: TrailPoint; to: TrailPoint; t0: number } | null = null;

  const gone = (): void => {
    if (!at) return;
    at = hop = null;
    trail.length = 0;
    model?.root.removeFromParent();
  };
  return {
    update(now: number, on: boolean): void {
      const scene = root.parent;
      if (!on || !scene) return gone();
      const me = root.position;
      // A jump in the air is no footstep: he would hang there.
      const ground = free(me.x, me.y, me.z);
      if (ground === null || (ground && Math.abs(me.y - Math.round(me.y)) < 0.1)) {
        if (pushTrail(trail, { x: me.x, y: me.y, z: me.z }) === 'jump') at = null;
      }
      model ??= createFrogModel();
      const frog = model.root;
      if (frog.parent !== scene) {
        frog.scale.setScalar(FROG_SIZE);
        scene.add(frog);
        at = null;
      }
      // Beside you where the ground is known to be free, else on your own footsteps once you have taken a few.
      if (!at) {
        const beside = SIDES.map(([x, z]) => ({ x: me.x + x, y: me.y, z: me.z + z })).find((p) => free(p.x, p.y, p.z) === true);
        const first = beside ?? trailPoint(trail, FROG_BEHIND);
        frog.visible = first !== null && Math.hypot(first.x - me.x, first.z - me.z) > 0.9;
        if (!frog.visible) return;
        at = { ...first! };
        hop = null;
      }
      const still = reducedMotion();
      model.tick(now, still);
      model.face(0, 0, !still && blinkClosed(now, 7));
      if (!hop) {
        const to = followHop(at, trail, me);
        if (to && still) at = { ...to };
        else if (to) hop = { from: at, to: { ...to }, t0: now };
      }
      const lift = model.lift;
      if (hop) {
        const k = Math.min(1, (now - hop.t0) / FROG_HOP_MS);
        const pose = hopPose(k);
        frog.position.set(
          hop.from.x + (hop.to.x - hop.from.x) * pose.along,
          hop.from.y + (hop.to.y - hop.from.y) * pose.along,
          hop.from.z + (hop.to.z - hop.from.z) * pose.along,
        );
        lift.position.y = pose.lift;
        lift.scale.set(pose.sxz, pose.sy, pose.sxz);
        frog.rotation.y = faceYaw(hop.from, hop.to);
        if (now - hop.t0 >= FROG_HOP_MS + FROG_HOP_GAP_MS) {
          at = hop.to;
          hop = null;
        }
        return;
      }
      frog.position.set(at.x, at.y, at.z);
      frog.rotation.y = faceYaw(at, me);
      lift.position.y = 0;
      lift.scale.set(1, still ? 1 : 1 + 0.025 * Math.sin(now / 420), 1);
    },
  };
}
