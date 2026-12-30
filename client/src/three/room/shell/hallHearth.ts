// A4, 29 Dec: THE OWNER'S OWN FIREPLACE (Desktop/meshy/pronkstukken/haard.glb, made light by art-src/blender/pack_hearth.py) in the west wall of the hall: fieldstone,
// an oak mantel with two copper pans, a kettle over the logs, his log pile, and the short chimney as he made it. Its colours and the roundness of
// its stones are pictures, so it is a file of its own (one draw call); until it is in, a plain stone surround stands there.
// Local +z faces the room. Keep every detail inside the existing wall trim depth; only the hearth stones lie further out, flat on the floor
// (28 Dec): thinner than a rug, so feet, rugs and furniture go over them and the paths stay as they were.
import * as THREE from 'three';
import { BUILD_CELL, hallHearthSpot, HEARTH_OUT, type Room } from '@pixel-hotel/shared';
import { retryDownload } from '../../models/retryDownload.ts';
import type { HearthAt } from '../hearthSide.ts';
import { slab, wallFrame } from './shellKit.ts';
import { STONE, STONE_DARK, STONE_LIT, tone } from './tones.ts';

/** How thick the hearth stones lie on the floor: over the light pools (0.014, shellKit.ts), or the two flicker in each other. */
export const HEARTH_FLOOR_H = 0.02;
/** The apron is as wide as the jambs, not their feet. */
const APRON_W = 2.16;
const APRON_STONE = tone('#66656a');
const APRON_JOINT = tone('#3f3d42');

/** The mouth in the wall: half as wide, and how high (the wall leaves this open, world.ts). */
export const HEARTH_MOUTH = { half: 0.6, top: 1.3 };
/** Where the short chimney ends: the smoke comes out here. */
export const HEARTH_TOP = 2.44;
/** Our own fire on the logs, from the wall's face and the middle of the mouth: x into the room, z along the wall (hearthSide.ts nearHearth turns them). */
export const HEARTH_FLAMES = [{ x: -0.16, y: 0.38, z: -0.25, s: 0.19 }, { x: -0.1, y: 0.37, z: 0.01, s: 0.17 }, { x: -0.18, y: 0.38, z: 0.26, s: 0.21 }] as const;

/** Where the hall's hearth stands (units) and its wall's way out. */
export interface HearthPlace extends HearthAt { nx: number; nz: number }
export function hearthPlace(room: Room): HearthPlace {
  const s = hallHearthSpot(room);
  return { x: s.x / BUILD_CELL, z: s.y / BUILD_CELL, nx: s.side === 'left' ? -1 : 0, nz: s.side === 'back' ? -1 : 0, back: s.side === 'back', out: s.side === 'back' ? HEARTH_OUT : 0 };
}

/** What the file must stay within (hallHearth.test.ts, tavern/tavernBudget.test.ts): the tavern has 90k triangles in all. */
export const HEARTH_TRIS = 4_400;

let coming: Promise<THREE.Mesh> | null = null;
/** The file, once for the page; every tavern shares its shape and pictures (never dispose those). A load that failed may be tried again. */
export function loadHearth(): Promise<THREE.Mesh> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../../assets/models/hearth.glb?url')]);
    const { scene } = await new GLTFLoader().loadAsync(url);
    return hearthMesh(scene);
  });
  coming.catch(() => { coming = null; });
  return coming;
}

/** The one mesh of the file, ready to draw (also for the tests, which read the file themselves). */
export function hearthMesh(scene: THREE.Object3D): THREE.Mesh {
  scene.updateMatrixWorld(true);
  let mesh: THREE.Mesh | null = null;
  scene.traverse((o) => { if (o instanceof THREE.Mesh) mesh ??= o; });
  if (!mesh) throw new Error('hearth.glb holds no mesh');
  const m = mesh as THREE.Mesh;
  const map = (m.material as THREE.MeshStandardMaterial).map;
  if (map) map.anisotropy = 4;
  return m;
}

/** The surround that stands there until the file is in: plain stone, in the place of the real one. */
function standIn(): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) slab(g, 0.36, 1.36, 0.24, STONE, s * 0.7, 0, 0.12);
  slab(g, 1.76, 0.2, 0.28, STONE_DARK, 0, 1.36, 0.14);
  slab(g, 1.3, HEARTH_TOP - 1.56, 0.2, STONE, 0, 1.56, 0.1);
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

/**
 * OWNER 30 DEC, the big tavern: a real chimney breast. The fireplace stands out into the room on a broad fieldstone body, a sloped shoulder at the
 * mantel, a narrower flue above it. Only its sides and shoulders are ever seen (the fireplace itself is the front), so the courses are laid there.
 */
function breast(g: THREE.Group, out: number): void {
  const D = out - 0.06; // it ends just behind the fireplace's own face
  const z = -out + D / 2;
  const C = 0.29;
  for (const s of [-1, 1]) {
    // Five courses, each a big and a small stone that swap places; every other one stands a finger proud.
    for (let k = 0; k < 5; k++) {
      const far = k % 2 ? D * 0.62 : D * 0.38;
      const w = 0.4 + (k % 2) * 0.03;
      const tones = [STONE, STONE_DARK, STONE_LIT] as const;
      slab(g, w, C - 0.015, far - 0.012, tones[k % 3]!, s * (0.62 + w / 2), k * C, -out + far / 2);
      slab(g, w - 0.015, C - 0.015, D - far - 0.012, tones[(k + 1) % 3]!, s * (0.62 + w / 2), k * C, -out + far + (D - far) / 2);
    }
    // The shoulder: two steps back to the flue.
    slab(g, 0.36, 0.12, D, STONE_DARK, s * 0.83, 5 * C, z);
    slab(g, 0.2, 0.13, D - 0.05, STONE, s * 0.78, 5 * C + 0.12, z);
  }
}

/** `at` = the middle of the mouth on its wall line, `nx, nz` = that wall's way out (the west wall, or the back wall of the big tavern). */
export function hallHearth(wall: THREE.Group, nx: number, nz: number, at: { x: number; z: number; out?: number }): void {
  const out = at.out ?? 0;
  const g = wallFrame(wall, nx, nz, at.x - nx * out, at.z - nz * out);
  if (out > 0) breast(g, out);
  const own = new THREE.Group();
  own.name = 'hall-hearth';
  own.userData.dynamic = true; // its own pictures: never merged into the wall
  own.position.y = 0.002;
  const plain = standIn();
  own.add(plain);
  g.add(own);
  if (typeof document !== 'undefined' && typeof location !== 'undefined') {
    void loadHearth().then((src) => {
      const m = new THREE.Mesh(src.geometry, src.material);
      m.applyMatrix4(src.matrixWorld);
      m.receiveShadow = true;
      plain.removeFromParent();
      own.add(m);
    }, () => {}); // no net: the plain surround stays, the next tavern asks again
  }
  // What stands behind the wall: a plain stone body round the mouth, up to the cap of his short chimney.
  slab(g, 1.44, HEARTH_TOP - 0.16, 0.12, STONE, 0, 0, -0.76);
  for (const s of [-1, 1]) slab(g, 0.1, HEARTH_TOP - 0.16, 0.52, STONE, s * 0.67, 0, -0.45);
  slab(g, 1.24, HEARTH_TOP - 0.16 - 1.36, 0.52, STONE, 0, 1.36, -0.45);
  // The apron in front: one low bed in the joint's dark, two courses of the hearth's own dark stone laid in it, no two joints in line.
  slab(g, APRON_W, HEARTH_FLOOR_H - 0.003, 0.36, APRON_JOINT, 0, 0, 0.28 + 0.18).castShadow = false;
  for (const [row, widths] of [[0.62, 0.38, 0.71, 0.45], [0.41, 0.66, 0.36, 0.73]].entries()) {
    let x0 = -APRON_W / 2;
    for (const [i, w] of widths.entries()) {
      slab(g, w - 0.022, HEARTH_FLOOR_H, 0.158, (i + row) % 2 ? APRON_STONE : STONE_DARK, x0 + w / 2, 0, 0.37 + row * 0.18).castShadow = false;
      x0 += w;
    }
  }
}
