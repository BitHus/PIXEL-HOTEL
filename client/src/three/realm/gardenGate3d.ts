// THE GARDEN GATE ON THE LAND (owner 23 Dec: no little houses on your land): the way back to the tavern is a low gate that stands ajar in a
// bit of picket fence, with one small lantern (its name board went on 29 Dec). No wall, no roof: nothing hides the avatar, so nothing has to
// fade. Original code-built geometry in cell units. DRAW CALLS: three (one vertex-coloured mesh, the lantern's glow, the light mat).
// Where it stands is pure: gardenGatePlan.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rampHex } from '../core/ramps.ts';
import { matsMesh } from '../room/doorMats3d.ts';
import { gateMat } from './realmDoorMats.ts';
import { withCut, type CutUniforms } from './realmChunks.ts';
import type { GatePlan } from './gardenGatePlan.ts';
import type { WayPick } from './landWays.ts';

const WOOD = rampHex('wood');
const STONE = rampHex('stone');
const EMBER = rampHex('ember');

/** The picket tops over the ground (cells): the arrival's birds sit here (realmArrivalPlan.ts). */
export const FENCE_TOP = 0.78;
const POST_H = 1.05;

type Parts = THREE.BufferGeometry[];

function box(parts: Parts, w: number, h: number, d: number, m: THREE.Matrix4, color: string): void {
  const g = new THREE.BoxGeometry(w, h, d);
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.applyMatrix4(m);
  parts.push(g);
}

const at = (x: number, y: number, z: number, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')).setPosition(x, y, z);

export interface GardenGate {
  group: THREE.Group;
  picks: WayPick[];
  /** LW7: the lantern's brightness 0..1 (the sky clock). */
  setGlow(k: number): void;
  dispose(): void;
}

/** Builds the gate for this land, in world cell coordinates. */
export function createGardenGate(plan: GatePlan, cut: CutUniforms): GardenGate {
  const group = new THREE.Group();
  group.name = 'realm-garden-gate';
  const solid: Parts = [];
  const glow: Parts = [];
  // Built facing +z round the gate cell's middle at height 0 = the gate's ground; turned for a north gate.
  const turn = plan.side === 'south' ? 1 : -1;
  const y0 = plan.door.y;

  // Two gate posts with caps, on the cell's sides.
  for (const s of [-1, 1]) {
    box(solid, 0.2, POST_H, 0.2, at(s * 0.56, POST_H / 2, 0), WOOD[2]!);
    box(solid, 0.28, 0.1, 0.28, at(s * 0.56, POST_H + 0.05, 0), WOOD[3]!);
    // A leaf each, swung in (away from you): two rails, three pickets.
    const a = s * 1.05;
    const leaf = at(s * 0.47, 0, -0.06, a);
    const put = (w: number, h: number, d: number, x: number, y: number, z: number, c: string): void => box(solid, w, h, d, leaf.clone().multiply(at(x, y, z)), c);
    for (const y of [0.24, 0.52]) put(0.42, 0.08, 0.05, -s * 0.22, y, 0, WOOD[2]!);
    [0.6, 0.67, 0.74].forEach((h, k) => put(0.1, h, 0.05, -s * (0.09 + (2 - k) * 0.14), 0.06 + h / 2, 0.045, WOOD[3]!));
  }
  // The fence: each cell on its own ground, pickets of uneven height, an end post.
  plan.fence.forEach((c) => {
    const dx = (c.x - plan.door.x) * turn;
    const y = c.y - y0;
    for (const h of [0.22, 0.54]) box(solid, 1, 0.08, 0.06, at(dx, y + h, -0.02), WOOD[2]!);
    for (let k = 0; k < 4; k++) {
      const h = FENCE_TOP - 0.06 - ((k * 3 + Math.abs(dx) * 2) % 4) * 0.035;
      box(solid, 0.15, h, 0.06, at(dx - 0.375 + k * 0.25, y + 0.04 + h / 2, 0.04, 0, ((k * 5 + dx) % 3) * 0.02), WOOD[3]!);
    }
    if (Math.abs(dx) === 2) {
      box(solid, 0.18, 0.9, 0.18, at(dx + Math.sign(dx) * 0.5, y + 0.45, 0), WOOD[2]!);
      box(solid, 0.25, 0.08, 0.25, at(dx + Math.sign(dx) * 0.5, y + 0.94, 0), WOOD[3]!);
    }
  });
  // The lantern stands on the right gate post.
  box(solid, 0.2, 0.05, 0.2, at(0.56, POST_H + 0.12, 0), STONE[0]!);
  box(glow, 0.15, 0.2, 0.15, at(0.56, POST_H + 0.24, 0), EMBER[4]!);
  box(solid, 0.22, 0.07, 0.22, at(0.56, POST_H + 0.37, 0), STONE[0]!);

  const place = new THREE.Matrix4().makeRotationY(turn > 0 ? 0 : Math.PI).setPosition(plan.door.x + 0.5, y0, plan.door.z + 0.5);
  const merged = (parts: Parts, mat: THREE.Material): THREE.Mesh => {
    const geo = mergeGeometries(parts, false)!.applyMatrix4(place);
    for (const p of parts) p.dispose();
    return new THREE.Mesh(geo, mat);
  };
  const body = merged(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  body.castShadow = true;
  body.receiveShadow = true;
  const lamp = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  group.add(body, merged(glow, lamp));
  const own = group.children.map((o) => (o as THREE.Mesh).material as THREE.Material);
  for (const m of own) withCut(m, cut, false);
  const mat = matsMesh([gateMat(plan)]); // the shared mat material: never disposed here, its geometry goes with the group's
  if (mat) group.add(mat);
  const pick = (x0: number, x1: number, y1: number): WayPick => ({
    box: new THREE.Box3(new THREE.Vector3(x0, 0, -0.35), new THREE.Vector3(x1, y1, 0.35)).applyMatrix4(place),
    cell: plan.door,
  });
  return {
    group,
    picks: [pick(-0.75, 0.75, POST_H + 0.4)],
    setGlow(k): void {
      lamp.color.setScalar(0.35 + 0.65 * Math.max(0, Math.min(1, k)));
    },
    dispose(): void {
      group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const m of own) m.dispose();
    },
  };
}
