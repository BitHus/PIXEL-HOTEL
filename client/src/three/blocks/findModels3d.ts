// FARM 19 DEC B: a PLACED WILD FIND in a ROOM (bush, reed bundle, ice crystal, fairy cap ...) drawn as its find model, not a cube,
// the same model the land draws (realm/wildFindsPlan.ts WILD_MODELS: a handful of coloured boxes, our own designs). Here the parts are
// merged into ONE vertex-coloured geometry per find kind (blocks3d draws every copy of a kind with one instanced mesh and the shared toy
// body material), in the block frame blocks3d uses: origin = the middle of the block's cell box (the box is BLOCK_W wide, BLOCK_H tall),
// the find standing on the box's floor. A rare find's glow parts are brighter and its sparkle stands still (a room is calm).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';
import { finishMaterialLean } from '../models/finish.ts';
import { pearlShellGeo } from '../models/pearlShell.ts';
import { WILD_MODELS } from '../realm/wildFindsPlan.ts';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { toyBodyMaterial } from './toyModels3d.ts';

/** How much brighter a rare find's glow parts are drawn (as on the land, wildFinds3d GLOW_K). */
const GLOW_K = 1.7;
const cache = new Map<string, THREE.BufferGeometry | null>();

/** The merged find model of a find kind in the block frame, or null when the kind has no model. Cached per kind. */
export function findModel(kind: string, sparkle = true): THREE.BufferGeometry | null {
  const key = sparkle ? kind : kind + ' plain'; // the bag icon leaves the sparkle out: it is an effect, not a piece of the thing
  if (cache.has(key)) return cache.get(key)!;
  if (kind === 'pearl_shell') {
    // A grown net with a real pearl; it keeps its shape (no squeeze to the box) and needs no sparkle in a calm room.
    const g = pearlShellGeo(!sparkle).clone().rotateY(Math.PI / 4).scale(BLOCK_W, BLOCK_W, BLOCK_W).translate(0, -BLOCK_H / 2, 0);
    g.computeBoundingSphere();
    cache.set(key, g);
    return g;
  }
  const parts = WILD_MODELS[kind]?.filter((pt) => sparkle || !pt.spark);
  let out: THREE.BufferGeometry | null = null;
  if (parts && parts.length > 0) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    const geos = parts.map((pt) => {
      const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
      g.deleteAttribute('uv');
      g.translate(0, 0.5, 0); // bottom-centre anchor: a part's y is where it sits (as wildFinds3d)
      m.compose(new THREE.Vector3(pt.x, pt.y, pt.z), q.setFromEuler(e.set(0, pt.ry, pt.rz)), new THREE.Vector3(pt.sx, pt.sy, pt.sz));
      g.applyMatrix4(m);
      col.set(hex(pt.pal));
      if (pt.glow) col.multiplyScalar(GLOW_K);
      const n = g.attributes.position!.count;
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    });
    out = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (out) {
      // land units (1 = one block) -> the room block box; the floor of the box (y -BLOCK_H / 2) is the ground the find stands on
      out.scale(BLOCK_W, BLOCK_H, BLOCK_W);
      out.translate(0, -BLOCK_H / 2, 0);
      out.computeBoundingSphere();
    }
  }
  cache.set(key, out);
  return out;
}

/** The material of a placed find: the pearl shell is finished (its pearl shines), the others are plain coloured boxes. */
export const findMaterial = (kind: string): THREE.Material => (kind === 'pearl_shell' ? finishMaterialLean() : toyBodyMaterial());
