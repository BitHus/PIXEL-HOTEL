// 3D: the ONE connected avatar body (head, neck, torso, arms, mitten hands, hips, legs, feet as one smooth skin), made in
// Blender by art-src/blender/build_body.py and loaded once from client/src/assets/models/body.glb with three's GLTFLoader.
// The glb's joints are mapped by NAME onto rig3d.ts BONES, so poses and every code-built part (hair, hats, face, held
// items) keep working. Clothing that fits tight is a REGION recolour of this skin (parts3d.ts f.paint); loose pieces
// (hems, cloaks, hats, hair) stay code-built. Until the glb is loaded (and in tests) the old box body is the fallback.
import * as THREE from 'three';
import { BONE_INDEX, type BoneName } from './rig3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';

/** The body regions. The cut lines that keep their edges crisp are in build_body.py CUTS: change both together. */
export type Region = 'head' | 'neck' | 'torso' | 'arm' | 'hand' | 'pelvis' | 'leg' | 'foot';

/** One triangle of the body: its region and centre (rest pose, three units, feet at y 0, front = +z). */
export interface BodyTri {
  part: Region;
  x: number;
  y: number;
  z: number;
}

export interface BodyMesh {
  /** Non-indexed: position, normal, skinIndex (rig3d BONE_INDEX), skinWeight. */
  geo: THREE.BufferGeometry;
  tris: BodyTri[];
}

/** The region of a point of the body at rest (the same lines as build_body.py CUTS). */
export function regionAt(x: number, y: number): Region {
  const ax = Math.abs(x);
  if (y >= 1.0) return 'head';
  if (ax > 0.29 && y > 0.4 && y < 0.99) return y < 0.565 ? 'hand' : 'arm';
  if (y >= 0.965) return 'neck';
  if (y >= 0.52) return 'torso';
  if (y >= 0.37) return 'pelvis';
  if (y >= 0.14) return 'leg';
  return 'foot';
}

let body: BodyMesh | null = null;
let version = 0;
const listeners = new Set<() => void>();

/** The loaded body (null until the glb is in: the old box body is drawn meanwhile). */
export function bodyMesh(): BodyMesh | null {
  return body;
}
/** Bumps when the body arrives (figure caches key on it). */
export function bodyVersion(): number {
  return version;
}
/** Calls fn once the body is in (at once if it already is). Returns an unsubscribe. */
export function onBody(fn: () => void): () => void {
  if (body) {
    fn();
    return () => {};
  }
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Turns the glb's skinned mesh into the body (joint names -> rig3d bone indices, per-triangle regions). */
export function bodyFromGltf(root: THREE.Object3D): BodyMesh {
  let skinned: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    if (!skinned && (o as THREE.SkinnedMesh).isSkinnedMesh) skinned = o as THREE.SkinnedMesh;
  });
  if (!skinned) throw new Error('[3D body] no skinned mesh in body.glb');
  const sm = skinned as THREE.SkinnedMesh;
  const src = sm.geometry.index ? sm.geometry.toNonIndexed() : sm.geometry.clone();
  const map = sm.skeleton.bones.map((b) => {
    const i = BONE_INDEX[b.name as BoneName];
    if (i === undefined) throw new Error(`[3D body] unknown bone ${b.name}`);
    return i;
  });
  const pos = src.getAttribute('position');
  const nor = src.getAttribute('normal');
  const sIdx = src.getAttribute('skinIndex');
  const sW = src.getAttribute('skinWeight');
  const n = pos.count;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    for (let k = 0; k < 4; k++) {
      const w = sW.getComponent(v, k);
      si[v * 4 + k] = w > 0 ? map[sIdx.getComponent(v, k)]! : 0;
      sw[v * 4 + k] = w;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => pos.getComponent(Math.floor(i / 3), i % 3)), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => nor.getComponent(Math.floor(i / 3), i % 3)), 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const tris: BodyTri[] = [];
  for (let t = 0; t < n; t += 3) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let k = 0; k < 3; k++) {
      x += pos.getX(t + k) / 3;
      y += pos.getY(t + k) / 3;
      z += pos.getZ(t + k) / 3;
    }
    tris.push({ part: regionAt(x, y), x, y, z });
  }
  src.dispose();
  return { geo, tris };
}

/** Sets the body (the loader, or a test) and tells every waiting figure. */
export function setBody(b: BodyMesh): void {
  body = b;
  version++;
  for (const fn of [...listeners]) fn();
  listeners.clear();
}

/** Loads body.glb once (browser only; tests and Node keep the box fallback). */
export function loadBody(): Promise<void> {
  if (loading) return loading;
  // Tests and Node keep the box fallback; dev pages with ?body=0 too.
  if (typeof window === 'undefined' || import.meta.env?.VITEST || new URLSearchParams(pageSearch()).get('body') === '0') return Promise.resolve();
  loading = (async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/body.glb?url')]);
    const gltf = await new GLTFLoader().loadAsync(url);
    setBody(bodyFromGltf(gltf.scene));
  })().catch((err: unknown) => {
    console.warn('[3D body] body.glb did not load, the box body stays', err);
  });
  return loading;
}
let loading: Promise<void> | null = null;
// Loaded lazily (character.ts / boot.ts call loadBody only when the smooth body is needed, i.e. BLOCKY_CHARACTERS is off).
// Dev pages: ?body=0 shows the old box body (for before/after shots).
