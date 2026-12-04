// The 3D CAT (original, code-made), CAT R1 (docs/RESEARCH-MODELLING-4DEC.md P1): a round ginger tavern cat with cute proportions: a big
// round head as wide as the short bean body, big eyes with a top-left highlight, soft wedge ears, stubby thick legs with cream socks, one
// fat tail with a cream tip. Stripes, muzzle, belly and socks are COLOUR BANDS painted on the smooth skin (models/softBake.ts), never boxes
// stuck on; parts overlap deeply so no seam shows. One vertex-colour material, one mesh per moving joint (9 calls, was ~35).
// Built facing +z ('down'), feet on y = 0. Moving parts are named groups so cat3d.ts can pose it (catPose.ts): the torso tilts round the
// hips, the head turns, four legs swing, a two-part tail waves, the eyes blink. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { bean, capsule, heightShade, SoftPart, softMat } from '../models/softBake.ts';
import { catPose, type CatBlend } from './catPose.ts';

/** The torso group's rest height (its pivot at the hips); the pose adds its bob and lift. */
const TORSO_Y = 0.14;

/** Whole-cat scale (the 2D cat is a 32 px sprite; this keeps it chunky next to a 1.7-unit avatar). */
export const CAT_SCALE = 1.2;

export interface CatParts {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Group;
  frontL: THREE.Group;
  frontR: THREE.Group;
  hindL: THREE.Group;
  hindR: THREE.Group;
  tail: THREE.Group;
  tailTip: THREE.Group;
  /** An invisible box round the cat for taps (bigger than the body: easy to hit on a phone). */
  hit: THREE.Mesh;
}

const FUR: PaletteName = 'orange';
const STRIPE: PaletteName = 'rust';
const CREAM: PaletteName = 'cream';
/** Low vertices one ramp step darker, the top a touch lighter (heights in the cat's rest frame, before CAT_SCALE). */
const SHADE = heightShade(0.0, 0.44, 0.7, 1.07);

/** A joint group at (x, y, z) of its parent. */
function joint(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** Bakes `part` into `g` (the rest-frame offset `at` feeds the height shading). */
function bake(g: THREE.Group, part: SoftPart, at: THREE.Vector3): void {
  g.add(part.mesh(softMat(0.88), SHADE, new THREE.Matrix4().makeTranslation(at.x, at.y, at.z)));
}

const near = (v: number, c: number, w: number): boolean => Math.abs(v - c) < w;

/** A stubby leg hanging from its joint to the floor (0.14 below), a cream sock at the foot. */
function leg(parent: THREE.Object3D, x: number, y: number, z: number, rest: THREE.Vector3): THREE.Group {
  const g = joint(parent, x, y, z);
  bake(g, new SoftPart().add(capsule(0.048, 0.05, 6, 2), (c) => (c.y < -0.1 ? CREAM : FUR), [0, -0.067, 0]), rest);
  return g;
}

/** Builds one cat (about 1,150 triangles, 9 draw calls sharing one material). */
export function buildCat(): CatParts {
  const root = new THREE.Group();
  root.name = 'cat';
  const body = new THREE.Group();
  body.scale.setScalar(CAT_SCALE);
  root.add(body);

  // Torso: pivots at the rear hips, so a sit tips the front up. A short bean with round haunches; rings run round its length, so every
  // other ring on the back is a rust stripe; chest and belly cream.
  const torso = joint(body, 0, TORSO_Y, -0.14);
  const tRest = new THREE.Vector3(0, TORSO_Y, -0.14);
  const tabby = (c: THREE.Vector3): PaletteName => {
    if ((c.y < 0.0 && c.z > 0.13) || c.y < -0.06) return CREAM;
    if (c.y > 0.02 && (near(c.z, 0.178, 0.02) || near(c.z, 0.073, 0.02) || near(c.z, -0.022, 0.02))) return STRIPE;
    return FUR;
  };
  bake(torso, new SoftPart()
    .add(bean(0.155, 0.125, 0.175, 10, 10, true), tabby, [0, 0.03, 0.1])
    .add(bean(0.07, 0.09, 0.1, 8, 5), (c) => (c.y < -0.05 ? CREAM : FUR), [-0.1, 0.0, 0.02])
    .add(bean(0.07, 0.09, 0.1, 8, 5), (c) => (c.y < -0.05 ? CREAM : FUR), [0.1, 0.0, 0.02]), tRest);

  // Head: big and round (as wide as the body), sunk into the chest. Poles front and back: the muzzle is a cream patch round the front
  // pole's lower half, a rose nose on it, a rust 'M' on the brow; soft wedge ears with rose fronts.
  const head = joint(torso, 0, 0.12, 0.3);
  const hRest = tRest.clone().add(new THREE.Vector3(0, 0.12, 0.3));
  const face = (c: THREE.Vector3): PaletteName => {
    if ((c.z > 0.085 && c.y < 0.035) || (c.z > 0.05 && c.y < -0.035)) return CREAM;
    if (c.y > 0.14 && c.z > 0.0 && Math.abs(c.x) < 0.03) return STRIPE;
    return FUR;
  };
  const ear = (n: THREE.Vector3): PaletteName => (n.z > 0.45 ? 'rose' : FUR);
  bake(head, new SoftPart()
    .add(bean(0.16, 0.135, 0.14, 14, 10, true), face, [0, 0.04, 0])
    .add(new THREE.ConeGeometry(0.07, 0.13, 8), (_c, n) => ear(n), [-0.088, 0.17, -0.005], [0, 0, 0.22], [1, 1, 0.55])
    .add(new THREE.ConeGeometry(0.07, 0.13, 8), (_c, n) => ear(n), [0.088, 0.17, -0.005], [0, 0, -0.22], [1, 1, 0.55])
    .add(bean(0.026, 0.018, 0.016, 6, 4), 'rose', [0, 0.03, 0.14]), hRest);

  // Eyes: big dark ovals low and wide on the face, ONE white highlight each on the lit (top-left) side. The group scales to blink.
  const eyes = joint(head, 0, 0.06, 0);
  const eyePart = new SoftPart();
  for (const s of [-1, 1]) {
    eyePart.add(bean(0.038, 0.048, 0.02, 8, 5), 'night', [s * 0.068, 0, 0.118]);
    eyePart.add(bean(0.014, 0.014, 0.008, 6, 4), 'white', [s * 0.068 - 0.013, 0.016, 0.136]);
  }
  eyes.add(eyePart.mesh(softMat(0.5)));

  const frontL = leg(torso, -0.08, 0.0, 0.22, tRest.clone().add(new THREE.Vector3(-0.08, 0, 0.22)));
  const frontR = leg(torso, 0.08, 0.0, 0.22, tRest.clone().add(new THREE.Vector3(0.08, 0, 0.22)));
  const hindL = leg(body, -0.09, TORSO_Y, -0.14, new THREE.Vector3(-0.09, TORSO_Y, -0.14));
  const hindR = leg(body, 0.09, TORSO_Y, -0.14, new THREE.Vector3(0.09, TORSO_Y, -0.14));

  // The tail: one fat curve in two parts (root inside the rump), rust rings, a cream tip.
  const tail = joint(torso, 0, 0.06, -0.06);
  const tailRest = tRest.clone().add(new THREE.Vector3(0, 0.06, -0.06));
  bake(tail, new SoftPart().add(capsule(0.036, 0.13, 6, 2), (c) => (near(c.z, -0.12, 0.022) ? STRIPE : FUR), [0, 0, -0.09], [Math.PI / 2, 0, 0]), tailRest);
  const tailTip = joint(tail, 0, 0, -0.17);
  bake(tailTip, new SoftPart().add(capsule(0.034, 0.09, 6, 2), (c) => (c.z < -0.09 ? CREAM : near(c.z, -0.035, 0.02) ? STRIPE : FUR), [0, 0, -0.065], [Math.PI / 2, 0, 0]), tailRest);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.85), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.32, 0);
  root.add(hit);

  return { root, torso, head, eyes, frontL, frontR, hindL, hindR, tail, tailTip, hit };
}

/** Poses the cat's groups for a mood blend at clock t (seconds). Child parts of the tilted torso (front legs, head) undo its tilt, so
 * they stay upright in a sit. Used by cat3d.ts every frame and by the dev model gallery. */
export function applyCatPose(p: CatParts, b: CatBlend, t: number, purring: boolean): void {
  const q = catPose(b, t, purring);
  p.torso.rotation.x = q.torsoPitch;
  p.torso.position.y = TORSO_Y + q.torsoY;
  p.torso.scale.y = q.torsoScaleY;
  p.frontL.rotation.x = -q.torsoPitch + q.frontSwing;
  p.frontR.rotation.x = -q.torsoPitch - q.frontSwing;
  p.frontL.scale.y = p.frontR.scale.y = q.frontScale;
  p.hindL.rotation.x = q.hindFold + q.hindSwing;
  p.hindR.rotation.x = q.hindFold - q.hindSwing;
  p.hindL.scale.y = p.hindR.scale.y = q.hindScale;
  p.head.rotation.set(-q.torsoPitch + q.headPitch, q.headYaw, 0);
  p.tail.rotation.set(q.tailPitch, q.tailYaw, 0);
  p.tailTip.rotation.set(q.tailTip, q.tailYaw * 0.4, 0);
  p.eyes.scale.y = 0.15 + 0.85 * q.eyes;
}

/** A small heart (a purr): a flat extruded shape, its own fading material. */
export function heartMesh(): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, -0.06);
  s.bezierCurveTo(-0.1, 0.02, -0.06, 0.09, 0, 0.04);
  s.bezierCurveTo(0.06, 0.09, 0.1, 0.02, 0, -0.06);
  const m = mat('rose', 1.2).clone();
  m.transparent = true;
  m.depthWrite = false;
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 4 }), m);
}

/** Triangles of the visible cat (the tap box not counted). */
export function catTris(p: CatParts): number {
  let tris = 0;
  p.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o === p.hit) return;
    const g = o.geometry as THREE.BufferGeometry;
    tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
  });
  return tris;
}
