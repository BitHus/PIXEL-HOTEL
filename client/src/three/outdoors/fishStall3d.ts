// THE FISHMONGER'S STALL (owner 29 Dec: "the fish stall is not nice", "the fish do not look like our fish"): chunky oak, a striped cloth, a net,
// a lantern, a weighing stand, a sleeping gull, and on the ice, the hooks and the scale the fish of the fish book themselves. One file
// (art-src/blender/build_fish_stall.py), one picture, one draw call; its snow is a second mesh, drawn only in the town's snow.
// South Beach has the same stall (nobody behind it), and its smoke hut hangs the file's third mesh, 'smoked'.
// The roof covers the back half only, so the seller behind the counter is in view from above. Local: x along the counter, +z the customer.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';
import { retryDownload } from '../models/retryDownload.ts';

/** Where the seller stands (on the step), and the reach of the stall and its goods. Local, in cells. */
export const STALL_SELLER = { x: 0, z: 0.02, step: 0.15 } as const;
export const STALL_BODY = { x: 0.5, z: 0, hw: 2.05, hd: 1.15, h: 2.5 } as const;
/** What the file must stay within (fishStall3d.test.ts). */
export const STALL_TRIS = 11_500;

/** The stall out of its file, with or without its snow. Geometry and pictures are shared: never dispose them. */
export function stallOf(scene: THREE.Object3D, snow: boolean): THREE.Group {
  const out = new THREE.Group();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.name === 'smoked' || (o.name === 'snow' && !snow)) return;
    const map = (o.material as THREE.MeshStandardMaterial).map;
    if (map) map.anisotropy = 4;
    const m = new THREE.Mesh(o.geometry, o.material);
    m.name = o.name;
    m.applyMatrix4(o.matrixWorld);
    m.receiveShadow = true;
    m.castShadow = o.name !== 'snow';
    out.add(m);
  });
  return out;
}

/** The smoked fish at these places (hanging from the point given), brown from the smoke: one draw call. */
export function smokedOf(scene: THREE.Object3D, places: readonly THREE.Matrix4[]): THREE.InstancedMesh {
  scene.updateMatrixWorld(true);
  const one = scene.getObjectByName('smoked') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const mat = one.material.clone();
  mat.color.set('#dc9a5c');
  const out = new THREE.InstancedMesh(one.geometry, mat, places.length);
  places.forEach((p, i) => out.setMatrixAt(i, p.clone().multiply(one.matrixWorld)));
  out.name = 'smoked';
  out.castShadow = true;
  return out;
}

/** A file whose picture did not come would be a grey stall for the rest of the visit: that counts as not loaded. */
export function withPicture(scene: THREE.Object3D): THREE.Object3D {
  const stall = scene.getObjectByName('fish-stall') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  if (!stall?.material.map) throw new Error('the fish stall came without its picture');
  return scene;
}

let plain: THREE.Mesh | null = null;
/** Without the file: the same counter, step, posts and striped cloth in plain boards, so the seller never stands on air behind nothing. */
export function plainStall(): THREE.Group {
  if (!plain) {
    const board = (w: number, h: number, d: number, x: number, y: number, z: number, tone: Parameters<typeof hex>[0]): THREE.BufferGeometry => {
      const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
      const c = new THREE.Color(hex(tone));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat()), 3));
      return g;
    };
    const parts = [
      board(2.6, 0.72, 0.62, -0.2, 0.36, 0.72, 'oak'), board(2.7, 0.08, 0.72, -0.2, 0.76, 0.72, 'walnut'), board(2.4, 0.06, 0.5, -0.2, 0.82, 0.72, 'silver'),
      board(0.84, STALL_SELLER.step, 0.54, 0, STALL_SELLER.step / 2, -0.03, 'walnut'), board(2.6, 1.5, 0.08, 0, 0.75, -1.1, 'navy'),
      ...[-1.3, 1.3].flatMap((x) => [board(0.16, 2.3, 0.16, x, 1.15, -1.04, 'oak'), board(0.16, 2.1, 0.16, x, 1.05, -0.1, 'oak')]),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => board(0.4, 0.05, 1.2, -1.2 + i * 0.4, 2.26, -0.55, i % 2 ? 'white' : 'sky')),
    ];
    plain = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    for (const p of parts) p.dispose();
    plain.name = 'plain-stall';
  }
  const m = plain.clone(); // shares its shape and paint
  m.castShadow = m.receiveShadow = true;
  return new THREE.Group().add(m);
}

let coming: Promise<THREE.Object3D> | null = null;
/** The file, fetched once for the page. A load that failed may be tried again. */
async function file(): Promise<THREE.Object3D> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/fish-stall.glb?url')]);
    return withPicture((await new GLTFLoader().loadAsync(url)).scene);
  });
  coming.catch(() => { coming = null; });
  return coming;
}
/** The stall; when its file does not come (tried twice) the plain one, and the next visit asks again. */
export const loadFishStall = (snow: boolean): Promise<THREE.Group> => file().then((s) => stallOf(s, snow), plainStall);
export const loadSmoked = async (places: readonly THREE.Matrix4[]): Promise<THREE.InstancedMesh> => smokedOf(await file(), places);
