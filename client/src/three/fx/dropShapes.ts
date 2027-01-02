// DROP SHAPES (artist 2 Dec, furniture round 3 part c): the little model of an item lying on the ground (room drops, realm drops, mine and
// crypt drops). Before: every item was the same faceted chunk in the item colour. Now the shape says WHAT it is at phone size: a mini block
// with a lighter top, a seed with a sprout, a crop = its harvested model in small (FV3; other crop-like items a leaf tuft), a log, an ore rock with nuggets, an ingot, a gem, a fish, a mug, a
// plate, else a soft pebble. At most 3 meshes (the realm draws drops instanced: one bucket per mesh). dropModel adds the rank ring; the glow is NOT here
// (game/roomDrops3d.ts, realm/realmDrops3d.ts keep them unchanged). Draws only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE, RANK_COLORS, getMaterialType, isBlockId, isDrinkId, isFoodId, isMaterialId, isSeedId, paletteColor, type Rank } from '@pixel-hotel/shared';
import { BLOCK_W } from '../blocks/blockLayout.ts';
import { blockLook } from '../blocks/blockLooks.ts';
import { lookFaces } from '../blocks/blockTextures.ts';
import { gemShapeGeometry, isCutStone } from '../blocks/gemShapes.ts';
import { cropProduce, isCropModelId } from '../blocks/cropModels3d.ts';
import { itemColor, readableColor } from '../core/itemColor.ts';
import { hex } from '../kit.ts';
import { barGeometry, metalItem, metalMaterial, oreGeometry } from '../models/metals3d.ts';
import { SEED_LOOK_ROWS, derivedSeedRow, seedLook } from './seedLooks.ts';
import { fishLate, fishModel, onFishIn } from './fishModels3d.ts';
import { lootModel } from './lootShapes.ts';
import { mergedFishMesh } from './fishShowMerge.ts';
import { buildFish3d, freeFish } from '../game/catchShow3d.ts';
import { patternTexture, pipGeometry } from './seedPip3d.ts';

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

/** B6: the mini block of an ULTRA RARE or LEGENDARY block is a cut stone: the room's chamfered cube (blocks/gemShapes.ts 'bevel') in
 *  small, one shared geometry (drawn in one colour: a plain material ignores the six face groups). */
export const DROP_BLOCK_W = 0.26;
let cutGeo: THREE.BufferGeometry | null = null;
function cutBlockGeo(): THREE.BufferGeometry {
  if (cutGeo) return cutGeo;
  const g = gemShapeGeometry('bevel');
  const s = DROP_BLOCK_W / BLOCK_W;
  g.scale(s, s, s).translate(0, DROP_BLOCK_W / 2 + 0.01, 0);
  g.clearGroups();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return (cutGeo = g);
}
let capGeo: THREE.BufferGeometry | null = null;
/** The cut stone's table: a low four-sided cap with sloped sides in the block's top colour. */
function cutCapGeo(): THREE.BufferGeometry {
  if (capGeo) return capGeo;
  const g = new THREE.CylinderGeometry(0.09, 0.125, 0.035, 4);
  g.rotateY(Math.PI / 4);
  return (capGeo = g);
}

/** B6: a fallen block / splice seed IS its pip (fx/seedPip3d.ts): the same egg in the seed's two colours and pattern as the bag icon and
 *  the field. Geometry shared; one material per seed look (cached), with the old drops' soft own glow in the pattern's colours. */
export const DROP_PIP_H = 0.27;
let pipGeo: THREE.BufferGeometry | null = null;
function dropPipGeo(): THREE.BufferGeometry {
  if (pipGeo) return pipGeo;
  const g = pipGeometry(12, 8);
  const s = DROP_PIP_H / 1.06;
  g.scale(s, s, s).translate(0, DROP_PIP_H / 2, 0);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return (pipGeo = g);
}
/** 27 Dec: a block's seed wears the face of its block on the ground too, like its bag picture (fx/seedSkin3d.ts): the face four times round,
 *  mirrored (its texture does not repeat). */
let facePipGeo: THREE.BufferGeometry | null = null;
function dropFacePipGeo(): THREE.BufferGeometry {
  if (facePipGeo) return facePipGeo;
  const g = dropPipGeo().clone();
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, Math.abs(((uv.getX(i) * 4) % 2) - 1));
  return (facePipGeo = g);
}
const facePipMats = new Map<string, THREE.MeshStandardMaterial>();
/** Null = not a block's seed, or no canvas (Node tests): the pattern pip. */
function facePipMat(id: string): THREE.MeshStandardMaterial | null {
  const block = id.replace(/_seed$/, '');
  if (typeof document === 'undefined' || !isBlockId(block)) return null;
  const look = blockLook(block);
  let m = facePipMats.get(look.key);
  if (!m) {
    const map = lookFaces(look).side;
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0, emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.3 });
    facePipMats.set(look.key, m);
  }
  return m;
}
const pipMats = new Map<string, THREE.MeshStandardMaterial>();
function dropPipMat(id: string): THREE.MeshStandardMaterial {
  const look = seedLook(id);
  let m = pipMats.get(look.key);
  if (!m) {
    const map = patternTexture(look);
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.05, emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.3 });
    pipMats.set(look.key, m);
  }
  return m;
}
/** 29 DEC (owner: the fish do not look like our fish): a fallen fish is the fish of the fish book, this long, with the drops' soft own glow. */
export const DROP_FISH_LONG = 0.44;
const fishMats = new Map<string, THREE.MeshStandardMaterial>();
function dropFish(id: string): THREE.Mesh | null {
  const own = fishModel(id);
  let m: THREE.Mesh | null;
  if (own) {
    let mat = fishMats.get(id);
    if (!mat) {
      mat = (own.mat as THREE.MeshStandardMaterial).clone();
      mat.emissive.set('#ffffff');
      mat.emissiveMap = mat.map;
      mat.emissiveIntensity = mat.map ? 0.25 : 0;
      fishMats.set(id, mat);
    }
    m = new THREE.Mesh(own.geo, mat); // shared, so the land's instanced drops stay one draw a kind
  } else {
    const src = buildFish3d(id, isMaterialId(id) ? getMaterialType(id).icon.colors : []); // this also asks for its file
    m = mergedFishMesh(src);
    freeFish(src);
  }
  if (!m) return null;
  m.geometry.computeBoundingBox();
  const b = m.geometry.boundingBox!;
  const k = DROP_FISH_LONG / (b.max.x - b.min.x);
  m.scale.setScalar(k);
  m.position.set((-(b.min.x + b.max.x) / 2) * k, 0.06 - b.min.y * k, (-(b.min.z + b.max.z) / 2) * k);
  return m;
}
/** Until its file is in, this drop shows a stand-in (then it changes by itself: never keep a copy of it). */
export const dropLate = (item: string): boolean => fishLate(item);

/** True for a seed that is drawn as a pip (a data line or a derived splice tree row); food seeds keep the plain seed. */
export function isPipSeed(id: string): boolean {
  return !!(SEED_LOOK_ROWS[id] ?? derivedSeedRow(id));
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
  // BARS AND ORES 24 DEC: the six metals are real little models (models/metals3d.ts), in their own colour without a glow.
  const metal = metalItem(item);
  if (metal) {
    add(g, metal.form === 'bar' ? barGeometry(metal.metal) : oreGeometry(metal.metal), metalMaterial(metal.metal), 0, 0.03, 0);
    return g;
  }
  // 2 JAN: the rough jewel, crystal, the crypt shard, wood, cloth and bone are their own little models too (fx/lootShapes.ts).
  const loot = lootModel(item);
  if (loot) {
    loot.position.y = 0.03;
    g.add(loot);
    return g;
  }
  const main = dm(color);
  switch (dropShapeOf(item)) {
    case 'block': {
      // A mini block in the block's own two colours: sides = base, a lighter cap = top.
      const look = isBlockId(item) ? blockLook(item) : null;
      const side = look ? readableColor(hex(look.base)) : color;
      const top = look ? readableColor(hex(look.top)) : color;
      if (isCutStone(item)) {
        add(g, cutBlockGeo(), dm(side, 0.4));
        add(g, cutCapGeo(), dm(top, 0.5), 0, DROP_BLOCK_W + 0.02, 0);
        break;
      }
      add(g, new RoundedBoxGeometry(0.24, 0.2, 0.24, 1, 0.03), dm(side), 0, 0.12, 0);
      add(g, new RoundedBoxGeometry(0.25, 0.07, 0.25, 1, 0.03), dm(top), 0, 0.235, 0);
      break;
    }
    case 'seed': {
      if (isPipSeed(item)) {
        const face = facePipMat(item);
        add(g, face ? dropFacePipGeo() : dropPipGeo(), face ?? dropPipMat(item));
        const leaf = add(g, new THREE.SphereGeometry(0.05, 6, 4), dm(hex('lime')), 0.04, DROP_PIP_H + 0.015, 0);
        leaf.scale.set(1.2, 0.5, 0.7);
        leaf.rotation.z = 0.6;
        break;
      }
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
      const f = dropFish(item);
      if (f) g.add(f);
      if (!f || !dropLate(item)) break;
      const stop = onFishIn((id) => {
        if (id !== item) return;
        stop();
        g.remove(f);
        f.geometry.dispose();
        const real = dropFish(item);
        if (real) g.add(real);
      });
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

/** The OB-8 ground drop model (a chunk of the item colour on a rank ring; also the room drops, three/game/roomDrops3d.ts). */
export function dropModel(item: string, rank: Rank): THREE.Group {
  const g = new THREE.Group();
  let color = hex('steel');
  if (item === 'gold') color = hex('gold');
  else color = readableColor(itemColor(item, color)); // RUN 3D-5 #4: never a near-black chunk
  const chunk = dropChunk(item, color); // the shape says what it is (fx/dropShapes.ts); the rank ring below is unchanged
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.2, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PALETTE[RANK_COLORS[rank]] ?? '#ffffff', transparent: true, opacity: rank === 'common' ? 0.35 : 0.8, depthWrite: false }));
  ring.position.y = 0.02;
  g.add(chunk, ring);
  return g;
}
