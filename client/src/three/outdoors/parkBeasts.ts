// THE OTTER AND THE BADGER (29 Dec, the new animals: animals/beastRig.ts). The otter runs up and down the river bank by the bridge; the badger pads
// along the hidden trail to the glade, so only who walks on finds it. Both stop now and then, sit, and look up when you come close. Look only.
import * as THREE from 'three';
import { riverHalf, riverMid, WOODS } from '@pixel-hotel/shared';
import { Beast } from '../animals/beast3d.ts';
import type { BeastKind } from '../animals/beastRig.ts';
import { turnToward } from '../cat/catPose.ts';
import { faintShadow, sunCasts } from '../people/petShadow.ts';
import { parkHash } from './parkLife.ts';

type Spot = readonly [x: number, z: number];
interface Way {
  kind: BeastKind;
  size: number;
  /** Cells a second. */
  speed: number;
  shadow: number;
  way: readonly Spot[];
}
/** How far from the water the otter keeps (cells): dry, flat ground. */
const BANK = 0.95;
const bank = (x: number): Spot => [x, riverMid(x) - riverHalf(x) - BANK];
export const PARK_BEASTS: readonly Way[] = [
  { kind: 'otter', size: 1.05, speed: 1.25, shadow: 0.42, way: [28.4, 29.2, 30, 30.8, 31.6, 32.4].map(bank) },
  { kind: 'badger', size: 1, speed: 0.7, shadow: 0.5, way: WOODS.trails[0]!.map(([x, z]): Spot => [x, z]) },
];
/** This close (cells) it stands still and looks at you. */
const NOTICE = 2.6;

export function parkBeasts(group: THREE.Group): { update(dt: number, me: { x: number; z: number } | null, reduced: boolean): void; dispose(): void } {
  const all = PARK_BEASTS.map((w, i) => {
    const beast = new Beast(w.kind, group, w.size, () => (shadow.userData.in = true));
    const shadow = faintShadow();
    shadow.scale.setScalar(w.shadow);
    shadow.visible = false;
    group.add(shadow);
    return { w, beast, shadow, x: w.way[0]![0], z: w.way[0]![1], to: 1, dir: 1, wait: 2 + i, sit: 1, look: 0, yaw: 0, n: 0 };
  });
  let t = 0;
  return {
    update(dt, me, reduced) {
      if (!reduced) t += dt;
      for (const a of all) {
        const near = me !== null && Math.hypot(me.x - a.x, me.z - a.z) < NOTICE;
        let speed = 0;
        if (reduced || near) a.wait = Math.max(a.wait, 1);
        else if (a.wait > 0) a.wait -= dt;
        else {
          const [tx, tz] = a.w.way[a.to]!;
          const d = Math.hypot(tx - a.x, tz - a.z);
          const step = a.w.speed * dt;
          speed = a.w.speed;
          a.yaw = turnToward(a.yaw, Math.atan2(tx - a.x, tz - a.z), 6 * dt);
          if (d > step) {
            a.x += ((tx - a.x) / d) * step;
            a.z += ((tz - a.z) / d) * step;
          } else {
            [a.x, a.z] = [tx, tz];
            a.n++;
            if (a.to + a.dir < 0 || a.to + a.dir >= a.w.way.length) a.dir = -a.dir;
            a.to += a.dir;
            // It rests at the ends, and now and then on the way.
            if (a.to - a.dir === 0 || a.to - a.dir === a.w.way.length - 1 || parkHash(a.n, 29, 4) < 0.25) a.wait = 3 + parkHash(a.n, 29, 5) * 5;
          }
        }
        const ease = Math.min(1, dt * 5);
        a.sit += ((speed > 0 ? 0 : 1) - a.sit) * ease;
        const turn = near ? Math.atan2(me!.x - a.x, me!.z - a.z) - a.yaw : 0;
        const look = near ? Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)))) : speed > 0 || reduced ? 0 : Math.sin(t * 0.7) * 0.5;
        a.look += (look - a.look) * ease;
        a.beast.root.position.set(a.x, 0, a.z);
        a.beast.root.rotation.y = a.yaw;
        a.shadow.visible = a.shadow.userData.in === true && !sunCasts(a.shadow);
        a.shadow.position.set(a.x, 0.02, a.z);
        a.beast.pose({ speed, sit: a.sit, look: a.look, wag: near ? 0.4 : 0 }, dt, t, reduced);
      }
    },
    dispose() {
      for (const a of all) {
        a.beast.dispose();
        a.shadow.removeFromParent();
        a.shadow.material.dispose();
      }
    },
  };
}
