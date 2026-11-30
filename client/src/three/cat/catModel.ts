// The 3D CAT (original, code-made): a chunky ginger tabby in the cosy soft-box style of the furniture models (three/models/), low triangles.
// Built facing +z ('down'), feet on y = 0. Moving parts are named groups so cat3d.ts can pose it (catPose.ts): the torso tilts round the
// hips, the head turns, four legs swing, a two-part tail waves, the eyes blink. No rules here.
import * as THREE from 'three';
import { ball, box, mat } from '../kit.ts';

/** Whole-cat scale (the 2D cat is a 32 px sprite; this keeps it chunky next to a 1.7-unit avatar). */
export const CAT_SCALE = 1.15;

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

const FUR = 'orange';
const STRIPE = 'rust';
const BELLY = 'cream';

function leg(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  box(g, 0.075, 0.13, 0.08, FUR, 0, -0.13, 0, 0);
  box(g, 0.085, 0.03, 0.095, BELLY, 0, -0.14, 0.005, 0);
  parent.add(g);
  return g;
}

/** Builds one cat (about 1000 triangles: only the torso and head are soft boxes, a dozen materials shared with the furniture). */
export function buildCat(): CatParts {
  const root = new THREE.Group();
  root.name = 'cat';
  const body = new THREE.Group();
  body.scale.setScalar(CAT_SCALE);
  root.add(body);

  // Torso: pivots at the rear hips, so a sit tips the front up.
  const torso = new THREE.Group();
  torso.position.set(0, 0.14, -0.14);
  body.add(torso);
  box(torso, 0.26, 0.2, 0.44, FUR, 0, -0.03, 0.14, 0.08);
  box(torso, 0.19, 0.13, 0.05, BELLY, 0, -0.01, 0.35, 0);
  for (const z of [0.02, 0.12, 0.22]) box(torso, 0.24, 0.022, 0.045, STRIPE, 0, 0.162, z, 0);

  const head = new THREE.Group();
  head.position.set(0, 0.17, 0.32);
  torso.add(head);
  box(head, 0.25, 0.2, 0.2, FUR, 0, -0.06, 0.05, 0.07);
  box(head, 0.12, 0.06, 0.05, BELLY, 0, -0.06, 0.15, 0);
  box(head, 0.032, 0.022, 0.02, 'rose', 0, 0.0, 0.17, 0);
  box(head, 0.16, 0.018, 0.02, STRIPE, 0, 0.11, 0.1, 0);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 4), mat(FUR));
    ear.position.set(s * 0.08, 0.17, 0.04);
    ear.rotation.set(0, Math.PI / 4, s * -0.25);
    ear.castShadow = true;
    head.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), mat('rose'));
    inner.position.set(s * 0.08, 0.16, 0.065);
    inner.rotation.set(0, Math.PI / 4, s * -0.25);
    head.add(inner);
    // Whiskers: two thin cream bars per side.
    for (const dy of [-0.02, -0.04]) box(head, 0.09, 0.006, 0.006, 'white', s * 0.1, dy, 0.165, 0);
  }
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.03, 0.152);
  head.add(eyes);
  for (const s of [-1, 1]) {
    box(eyes, 0.04, 0.05, 0.012, 'ink', s * 0.058, -0.025, 0, 0);
    box(eyes, 0.012, 0.014, 0.008, 'white', s * 0.058 + 0.01, 0.005, 0.006, 0);
  }

  const frontL = leg(torso, -0.075, 0.0, 0.29);
  const frontR = leg(torso, 0.075, 0.0, 0.29);
  const hindL = leg(body, -0.08, 0.14, -0.14);
  const hindR = leg(body, 0.08, 0.14, -0.14);
  // Round haunches over the hind legs.
  for (const s of [-1, 1]) ball(torso, 0.085, FUR, s * 0.09, 0.0, 0.0, 0).scale.set(0.8, 1, 1.1);

  const tail = new THREE.Group();
  tail.position.set(0, 0.12, -0.07);
  torso.add(tail);
  box(tail, 0.055, 0.055, 0.17, FUR, 0, -0.0275, -0.085, 0);
  const tailTip = new THREE.Group();
  tailTip.position.set(0, 0, -0.17);
  tail.add(tailTip);
  box(tailTip, 0.05, 0.05, 0.12, STRIPE, 0, -0.025, -0.06, 0);
  box(tailTip, 0.052, 0.052, 0.05, BELLY, 0, -0.026, -0.135, 0);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.85), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.32, 0);
  root.add(hit);

  return { root, torso, head, eyes, frontL, frontR, hindL, hindR, tail, tailTip, hit };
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
