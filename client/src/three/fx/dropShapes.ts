// DROP SHAPES (artist 2 Dec, furniture round 3 part c): the little model of an item lying on the ground (room drops, realm drops, mine and
// crypt drops). Before: every item was the same faceted chunk in the item colour. Now the shape says WHAT it is at phone size: a mini block
// with a lighter top, a seed with a sprout, a crop = its harvested model in small (FV3; other crop-like items a leaf tuft), a log, an ore rock with nuggets, an ingot, a gem, a fish, a mug, a
// plate, else a soft pebble. At most 3 meshes (the realm draws drops instanced: one bucket per mesh). The rank ring and glow are NOT here
// (mine/mineMobs3d.ts dropModel, game/roomDrops3d.ts, realm/realmDrops3d.ts keep them unchanged). Draws only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getMaterialType, isBlockId, isDrinkId, isFoodId, isMaterialId, isSeedId, paletteColor } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { cropProduce, isCropModelId } from '../blocks/cropModels3d.ts';
import { readableColor } from '../core/itemColor.ts';
import { hex } from '../kit.ts';

/** A drop material: the old chunk's look (a little metal, a soft own glow so it reads at night). */
function dm(color: string, glow = 0.35): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, emissive: new THREE.Color(color), emissiveIntensity: glow });
}

function add(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

/** Which shape an item drops as (pure: tested). */
export type DropShape = 'block' | 'seed' | 'crop' | 'log' | 'ore' | 'bar' | 'gem' | 'fish' | 'mug' | 'plate' | 'coin' | 'pebble';
export function dropShapeOf(item: string): DropShape {
  if (item === 'gold') return 'coin';
  if (item === 'gem') return 'gem';
  if (isBlockId(item)) return 'block';
  if (isSeedId(item)) return 'seed';
  if (isDrinkId(item)) return 'mug';
  if (isFoodId(item)) return 'plate';
  if (isCropModelId(item)) return 'crop';
  if (!isMaterialId(item)) return 'pebble';
  const s = getMaterialType(item).icon.shape as string;
  if (s === 'log') return 'log';
  if (s === 'ore') return 'ore';
  if (s === 'bar') return 'bar';
  if (s === 'gem' || s === 'crystal') return 'gem';
  if (s === 'fish') return 'fish';
  if (s === 'root' || s === 'pumpkin' || s === 'mushroom' || s === 'leaf' || s === 'acorn') return 'crop';
  if (s === 'seed') return 'seed';
  if (s === 'mug') return 'mug';
  if (s === 'plate') return 'plate';
  return 'pebble';
}

/** FV3: a crop drop is the HARVESTED crop in small (blocks/cropModels3d.ts cropProduce: a pulled carrot with its top, a beet, a pepper
 *  pod ...), fitted so its middle side is DROP_CROP_SIZE (the longest at most DROP_CROP_LONG). Geometry cached per crop (the realm instances drops by geometry + material). */
export const DROP_CROP_SIZE = 0.3;
export const DROP_CROP_LONG = 0.44;
const produce = new Map<string, THREE.BufferGeometry>();
function produceGeo(id: string): THREE.BufferGeometry | null {
  let g = produce.get(id);
  if (!g) {
    const m = cropProduce(id);
    if (!m) return null;
    g = m.geometry as THREE.BufferGeometry;
    const b = g.boundingBox!;
    // fitted by its MIDDLE side (a long carrot or leek may run to DROP_CROP_LONG, so it is not a thin sliver), never past the long cap
    const dims = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((p, q) => p - q);
    const s = Math.min(DROP_CROP_SIZE / dims[1]!, DROP_CROP_LONG / dims[2]!);
    g.scale(s, s, s).translate(0, 0.03, 0);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    produce.set(id, g);
  }
  return g;
}
let cropMat: THREE.MeshStandardMaterial | null = null;
/** The crop drops' material: the crop vertex colours (double sided: thin leaves) plus a soft glow IN THOSE COLOURS (emissive += 0.3 x
 *  the vertex colour), like the other drops' own glow, so a carrot still reads orange at night. */
function cropDropMat(): THREE.MeshStandardMaterial {
  if (cropMat) return cropMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * 0.3;');
  };
  m.customProgramCacheKey = () => 'cropDropGlow';
  return (cropMat = m);
}

/** The item's second icon colour (the accent), or `fallback`. */
function accent(item: string, fallback: string): string {
  if (!isMaterialId(item)) return fallback;
  const c = getMaterialType(item).icon.colors[1];
  return c ? readableColor(paletteColor(c)) : fallback;
}

/** The spinning part of a ground drop, named 'chunk' (the drawers turn it). `color` = the item's readable main colour. About 0.3 wide, base near y 0. */
export function dropChunk(item: string, color: string): THREE.Group {
  const g = new THREE.Group();
  g.name = 'chunk';
  const main = dm(color);
  switch (dropShapeOf(item)) {
    case 'block': {
      // A mini block in the block's own two colours: sides = base, a lighter cap = top.
      const look = isBlockId(item) ? blockLook(item) : null;
      const side = look ? readableColor(hex(look.base)) : color;
      const top = look ? readableColor(hex(look.top)) : color;
      add(g, new RoundedBoxGeometry(0.24, 0.2, 0.24, 1, 0.03), dm(side), 0, 0.12, 0);
      add(g, new RoundedBoxGeometry(0.25, 0.07, 0.25, 1, 0.03), dm(top), 0, 0.235, 0);
      break;
    }
    case 'seed': {
      const s = add(g, new THREE.SphereGeometry(0.1, 8, 6), main, 0, 0.12, 0);
      s.scale.set(0.85, 1.15, 0.85);
      const leaf = add(g, new THREE.SphereGeometry(0.06, 6, 4), dm(hex('lime')), 0.05, 0.27, 0);
      leaf.scale.set(1.2, 0.5, 0.7);
      leaf.rotation.z = 0.6;
      break;
    }
    case 'crop': {
      const pg = isCropModelId(item) ? produceGeo(item) : null;
      if (pg) {
        add(g, pg, cropDropMat());
        break;
      }
      add(g, new THREE.SphereGeometry(0.12, 8, 6), main, 0, 0.13, 0).scale.y = 0.9;
      add(g, new THREE.ConeGeometry(0.07, 0.13, 5), dm(accent(item, hex('green'))), 0, 0.29, 0).rotation.x = Math.PI;
      break;
    }
    case 'log': {
      const l = add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.3, 8), main, 0, 0.1, 0);
      l.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.065, 0.065, 0.012, 8), dm(hex('sand')), s * 0.152, 0.1, 0).rotation.z = Math.PI / 2;
      break;
    }
    case 'ore': {
      add(g, new THREE.DodecahedronGeometry(0.13, 0), dm(hex('steel'), 0.15), 0, 0.13, 0);
      for (const [x, y, z, r] of [[0.07, 0.2, 0.05, 0.06], [-0.07, 0.11, 0.08, 0.05], [0.0, 0.14, -0.1, 0.05]] as const) add(g, new THREE.IcosahedronGeometry(r, 0), main, x, y, z);
      break;
    }
    case 'bar': {
      const geo = new THREE.CylinderGeometry(0.58, 0.707, 0.11, 4);
      geo.rotateY(Math.PI / 4);
      geo.scale(0.18, 1, 0.32);
      add(g, geo, main, 0, 0.08, 0);
      break;
    }
    case 'gem': {
      const o = add(g, new THREE.OctahedronGeometry(0.13, 0), dm(color, 0.5), 0, 0.17, 0);
      o.scale.set(0.8, 1.15, 0.8);
      break;
    }
    case 'fish': {
      add(g, new THREE.SphereGeometry(0.1, 8, 6), main, 0.02, 0.13, 0).scale.set(1.6, 0.85, 0.6);
      const tail = add(g, new THREE.ConeGeometry(0.08, 0.12, 4), dm(accent(item, color)), -0.19, 0.13, 0);
      tail.rotation.z = -Math.PI / 2;
      tail.scale.z = 0.4;
      break;
    }
    case 'mug': {
      add(g, new THREE.CylinderGeometry(0.09, 0.1, 0.2, 10), dm(hex('oak')), 0, 0.11, 0);
      add(g, new THREE.SphereGeometry(0.09, 8, 5), dm(hex('cream')), 0, 0.21, 0).scale.y = 0.55;
      add(g, new THREE.TorusGeometry(0.055, 0.02, 5, 8), main, 0.11, 0.11, 0);
      break;
    }
    case 'plate': {
      add(g, new THREE.CylinderGeometry(0.15, 0.1, 0.04, 12), dm(hex('cream')), 0, 0.05, 0);
      add(g, new THREE.SphereGeometry(0.1, 8, 5), main, 0, 0.09, 0).scale.y = 0.7;
      break;
    }
    case 'coin': {
      const c = add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12), main, 0, 0.15, 0);
      c.rotation.x = Math.PI / 2;
      break;
    }
    default: {
      // A soft two-tone pebble: the item colour with a small accent chip.
      add(g, new THREE.DodecahedronGeometry(0.12, 0), main, 0, 0.14, 0);
      const a = accent(item, color);
      if (a !== color) add(g, new THREE.IcosahedronGeometry(0.05, 0), dm(a), 0.06, 0.22, 0.04);
    }
  }
  return g;
}
