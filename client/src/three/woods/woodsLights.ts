// THE WOOD'S LIGHTS AND ITS SUMMERHOUSE (30 Dec 2026, owner: 'old lanterns in the woods, an old wooden shed'). The post with the hanging lantern and
// the small lantern are the new lights of 28 Dec, the summerhouse is made in Blender after the park's own sheet; all three come from
// art-src/blender/build_woods_things.py as small nets (colours in the corners, no picture). They go into the park's one merged mesh, so they cost
// no draw call and wear the wood's snow; only their glass is apart (one mesh, lit by the hour).
import * as THREE from 'three';
import { LAKE_COLS, LAKE_POND_DECOR, LAKE_ROWS, WOODS, WOODS_PATHS } from '@pixel-hotel/shared';
import { netGeometry, readNet, type SmallNet } from '../models/smallNet.ts';
import { parkPlan } from '../outdoors/parkPlan.ts';
import type { TriMesh } from '../outdoors/woodlandKit.ts';
import { WOODS_NETS } from './woodsNets.ts';

export type LightKind = 'lamp' | 'lantern';
export interface WoodsLight { kind: LightKind; x: number; y: number; z: number; yaw: number; size?: number }

/** Adds a net to a merged mesh; the corners that shine go to `glass`. */
export function addNet(out: TriMesh, glass: TriMesh, net: SmallNet, at: THREE.Matrix4): void {
  const g = netGeometry(net, 0.8).applyMatrix4(at);
  const { ore } = readNet(net);
  const [pos, nrm, col] = (['position', 'normal', 'color'] as const).map((k) => g.getAttribute(k).array);
  for (let i = 0; i < ore.length; i += 3) {
    // A triangle is glass when most of it shines.
    const to = ore[i]! + ore[i + 1]! + ore[i + 2]! >= 2 ? glass : out;
    for (let k = i * 3; k < i * 3 + 9; k++) {
      to.pos.push(pos![k]!);
      to.nrm.push(nrm![k]!);
      to.col.push(col![k]!);
    }
  }
  g.dispose();
}

/** The way a post looks: its lantern hangs towards the nearest path. */
function toPath(x: number, z: number): number {
  let best = 1e9;
  let yaw = 0;
  for (const line of WOODS_PATHS) for (const [px, pz] of line) {
    const d = Math.hypot(px - x, pz - z);
    if (d < best) [best, yaw] = [d, Math.atan2(-(pz - z), px - x)];
  }
  return yaw;
}

/** The posts of the road and of the pond. */
/** The posts are a tenth smaller than the net: 2.39 cells, the underside of the lantern at 1.33 (a doll is 1.3). */
export const POST = 0.9;
export function woodsPosts(): WoodsLight[] {
  const pond = parkPlan(LAKE_COLS, LAKE_ROWS, LAKE_COLS / 2).lamps.map((l) => [l.x, l.z] as const);
  const pier = LAKE_POND_DECOR.filter((d) => d.kind === 'lantern').map((d) => [d.x / 32, d.y / 32 - 0.05] as const);
  return [...WOODS.lamps, ...pond, ...pier].map(([x, z]) => ({ kind: 'lamp', x: x!, y: 0, z: z!, yaw: toPath(x!, z!), size: POST }));
}

/** The lantern under the pond's tree arch (outdoors/parkDress3d.ts gate). */
export function archLight(): WoodsLight {
  const { gate } = parkPlan(LAKE_COLS, LAKE_ROWS, LAKE_COLS / 2);
  return { kind: 'lantern', x: gate.x, y: 1.69, z: gate.z + 0.02, yaw: 0.4, size: 0.8 };
}

export function addLights(out: TriMesh, glass: TriMesh, lights: readonly WoodsLight[]): void {
  for (const l of lights) addNet(out, glass, WOODS_NETS[l.kind], new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.y, l.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.yaw), new THREE.Vector3().setScalar(l.size ?? 1)));
}

/** Where the summerhouse's roof begins and ends, and how far it reaches (build_woods_things.py EAVE, TOP, OUTER). */
export const GAZEBO_ROOF = { y: 2.1, top: 3.62, half: 2.02 } as const;
/** The summerhouse where the paths meet, a small lantern under its middle. */
export function addGazebo(out: TriMesh, glass: TriMesh): void {
  const { x, y: z } = WOODS.gazebo;
  addNet(out, glass, WOODS_NETS.gazebo, new THREE.Matrix4().makeTranslation(x, 0, z));
  addLights(out, glass, [{ kind: 'lantern', x, y: 1.98, z, yaw: 0.4, size: 0.9 }]);
}
