// The town FOUNTAIN's statue (fountain3d.ts), VILLAGE 22 DEC: OUR OWN monument, THE LANTERN BEARER: a traveller in a long hooded cloak, big doll head in
// the hood's shade, who holds a real LANTERN high (its glass glows, so the plaza has a heart at dusk) and leans on a walking staff; a small frog sits on
// the stone by the hem, looking up at the light. One clear gesture, a clear silhouette from every side. Smooth lathe / bean / capsule skin with baked
// vertex colours in a light warm bronze: gold on the tops, green verdigris low down and under the brims. About 550 triangles, baked with the town
// (squareBake.ts); the glass joins the town's glow mesh. The dev model gallery shows it alone (?only=fountain_statue).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { cone, tube } from './townPieces3d.ts';
import { bean, capsule, heightShade, SoftPart, softMat } from '../models/softBake.ts';

/** A lathe (profile bottom to top); its normals are rebuilt from the winding so they point out like every other part. */
function lathe(pts: readonly [number, number][], seg: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.computeVertexNormals();
  return g;
}

/** The light in the statue's own space: it faces the first view (+z), so the screen's top-left is up, a little to -x and toward +z. */
const LIT = new THREE.Vector3(-0.55, 0.75, 0.35).normalize();

/** Bronze by the face: gold where it faces up (the light), sand where it faces the top-left light, green verdigris facing down or near
 * the water, warm tan elsewhere (SQ1: was oak, a dark lump). */
function bronze(base: PaletteName = 'tan') {
  return (c: THREE.Vector3, n: THREE.Vector3): PaletteName => {
    if (n.y < -0.55 || c.y < 0.06) return 'green';
    if (n.y > 0.78) return 'gold';
    if (n.dot(LIT) > 0.62) return 'sand';
    return base;
  };
}

/** A capsule from a to b (radius r). */
function limb(part: SoftPart, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const len = a.distanceTo(b);
  const g = capsule(r, Math.max(0.01, len), 5, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  part.add(g, bronze(), [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);
}

/** Builds the statue standing at (x, y, z) of `p` (y = its plinth's top), turned by `yaw` (default: to the first view), `scale` x its size. */
export function fountainStatue(p: THREE.Object3D, x: number, y: number, z: number, yaw = Math.PI / 4, scale = 1): THREE.Object3D {
  const s = new SoftPart();
  // The cloak: a wide hem with a fold, narrow shoulders, closing under the hood.
  s.add(lathe([[0.5, 0], [0.47, 0.06], [0.36, 0.42], [0.3, 0.74], [0.31, 0.92], [0.2, 1.06], [0.0, 1.1]], 10), bronze());
  // The open front of the cloak: a darker fold from the chest down, a round clasp.
  s.add(bean(0.12, 0.42, 0.07, 6, 5), 'oak', [0, 0.52, 0.31], [0.16, 0, 0]);
  s.add(bean(0.055, 0.055, 0.04, 6, 4), 'gold', [0, 0.97, 0.25]);
  // The head in its hood: a pointed hood that tips back, the face in the shade with a small nose.
  s.add(bean(0.3, 0.29, 0.29, 9, 6), bronze(), [0, 1.27, -0.03]);
  s.add(lathe([[0.2, 0], [0.12, 0.18], [0.03, 0.34], [0, 0.36]], 7), bronze(), [0, 1.33, -0.2], [-1.25, 0, 0]);
  s.add(bean(0.2, 0.19, 0.1, 8, 5), 'oak', [0, 1.24, 0.19]);
  s.add(bean(0.17, 0.16, 0.1, 8, 5), 'sand', [0, 1.23, 0.22]);
  s.add(bean(0.045, 0.045, 0.05, 5, 4), 'tan', [0, 1.21, 0.32]);
  // The raised arm (a wide sleeve) and the lantern's ring; the other hand on a tall staff.
  const hand = new THREE.Vector3(0.5, 1.52, 0.16);
  limb(s, new THREE.Vector3(0.24, 0.94, 0.02), new THREE.Vector3(0.43, 1.3, 0.1), 0.12);
  limb(s, new THREE.Vector3(0.43, 1.3, 0.1), hand, 0.07);
  const grip = new THREE.Vector3(-0.42, 0.86, 0.2);
  limb(s, new THREE.Vector3(-0.24, 0.94, 0.02), grip, 0.1);
  limb(s, new THREE.Vector3(-0.46, 0.02, 0.24), new THREE.Vector3(-0.41, 1.36, 0.19), 0.035);
  // The frog on the stone by the hem, looking up.
  s.add(bean(0.13, 0.1, 0.14, 7, 5), (_c, n) => (n.y > 0.5 ? 'lime' : 'green'), [0.36, 0.09, 0.4]);
  s.add(bean(0.1, 0.07, 0.08, 7, 4), 'lime', [0.36, 0.19, 0.47], [-0.4, 0, 0]);
  for (const k of [-1, 1]) s.add(bean(0.035, 0.04, 0.035, 5, 4), 'butter', [0.36 + k * 0.06, 0.26, 0.48]);
  const m = s.mesh(softMat(0.6, 0.3), heightShade(0, 1.9, 0.88, 1.08));
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.scale.setScalar(scale);
  p.add(m);
  // THE LANTERN, hanging from the raised hand: a dark cage, warm glass, a pointed cap.
  const l = new THREE.Group();
  l.position.copy(hand).add(new THREE.Vector3(0.02, -0.44, 0.04));
  tube(l, 0.14, 0.12, 0.05, 'outline', 0, -0.02, 0, 6);
  tube(l, 0.12, 0.1, 0.24, mat('gold', 1.8), 0, 0.03, 0, 6);
  cone(l, 0.17, 0.15, 'outline', 0, 0.27, 0, 6);
  const holder = new THREE.Group();
  holder.position.copy(m.position);
  holder.rotation.copy(m.rotation);
  holder.scale.copy(m.scale);
  holder.add(l);
  p.add(holder);
  return m;
}
