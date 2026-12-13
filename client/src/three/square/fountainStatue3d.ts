// The town FOUNTAIN's statue (fountain3d.ts), STATUE R1 (docs/RESEARCH-MODELLING-4DEC.md P2): an original BRONZE BREWER,
// one of our townsfolk cast in bronze with the doll's proportions pushed: a big round head with a nose and a short beard under a floppy brewer's
// cap (the silhouette's top), a long coat flaring into the bowl, ONE clear gesture: the right arm raises a big foaming mug well clear of the head, the
// left hand rests on a small barrel. Smooth lathe / sphere / capsule skin (no 6-sided tubes), ONE mesh with baked vertex colours.
// SQ1 PLAZA DRESS (docs/PLAN-SQUARE-POLISH.md): the bronze is two ramp steps LIGHTER (it read as a dark lump at phone zoom): warm tan
// bronze, the faces turned to the top-left light one step paler (sand), gold on the tops, green verdigris only low down and under the brims.
// About 480 triangles. Baked with the town (squareBake.ts keeps the vertex colours). The dev model gallery shows it alone (?only=fountain_statue).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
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
  // The long coat: flares into the bowl, a belt, broad shoulders closing into the neck.
  // (Colours are per triangle: the belt is its own ring of the profile, 0.5 to 0.58.)
  s.add(lathe([[0.42, 0], [0.3, 0.42], [0.29, 0.5], [0.28, 0.58], [0.25, 0.78], [0.33, 0.93], [0.12, 1.06], [0.0, 1.08]], 8), (c, n) => (c.y > 0.5 && c.y < 0.58 ? 'oak' : bronze()(c, n)));
  // The head (big, doll-like) and a full round beard on the chest.
  s.add(bean(0.25, 0.24, 0.24, 8, 6), bronze('sand'), [0, 1.26, 0]);
  s.add(bean(0.05, 0.05, 0.05, 5, 4), 'sand', [0, 1.24, 0.24]); // the nose
  s.add(bean(0.15, 0.08, 0.08, 6, 4), bronze('tan'), [0, 1.06, 0.18]); // a short round beard
  // The brewer's soft cap: a rolled band round the brow and a floppy crown slumped to one side.
  s.add(new THREE.CylinderGeometry(0.265, 0.27, 0.08, 10), (_c, n) => (n.y < -0.55 ? 'green' : 'tan'), [0, 1.43, 0]);
  s.add(bean(0.25, 0.2, 0.24, 7, 4), bronze('tan'), [-0.07, 1.55, -0.03], [0, 0, 0.32]);
  // The raised arm and its big foaming mug (clear of the head), the other arm down to the barrel.
  const hand = new THREE.Vector3(0.52, 1.36, 0.08);
  limb(s, new THREE.Vector3(0.27, 0.92, 0), hand, 0.085);
  s.add(new THREE.CylinderGeometry(0.14, 0.13, 0.26, 8), (_c, n) => (n.y > 0.6 ? 'butter' : 'gold'), [hand.x, hand.y + 0.1, hand.z]);
  s.add(bean(0.16, 0.08, 0.16, 6, 3), 'white', [hand.x, hand.y + 0.24, hand.z]);
  limb(s, new THREE.Vector3(-0.27, 0.9, 0), new THREE.Vector3(-0.42, 0.56, 0.06), 0.08);
  s.add(new THREE.CylinderGeometry(0.17, 0.17, 0.48, 8), (_c, n) => (n.y > 0.6 ? 'sand' : n.dot(LIT) > 0.5 ? 'tan' : 'oak'), [-0.44, 0.24, 0.06]); // SQ 13 DEC: tucked in, it stands on the drum
  const m = s.mesh(softMat(0.6, 0.3), heightShade(0, 1.9, 0.9, 1.08));
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.scale.setScalar(scale);
  p.add(m);
  return m;
}
