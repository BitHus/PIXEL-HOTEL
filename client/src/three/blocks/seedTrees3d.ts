// SEED TREES 9 DEC (owner: "do it like Growtopia, different colours and patterns": the SYSTEM, our own shapes): a BLOCK seed grows one of
// 6 original tree silhouettes (puff, tiers, parasol, fork, gumdrop, bulb; fx/seedLooks.json picks one per seed), tinted in the seed's two
// colours: the crown wears the seed's PATTERN texture (the same texture as its bag pip), the trunk the darker colour. Stages:
//   sprout = the patterned pip half in the soil with two seed leaves (you see WHICH seed you planted);
//   small  = a young tree, the crown already patterned;
//   full   = the grown tree with three small copies of the REAL block (its own texture) set into the crown: you see what you harvest.
// Rarer seeds look rarer on the land too (sheen glint / gold twinkles / a glowing crown with a gold halo).
// At most 3 meshes per plant: crown (one material per look), wood + leaves + marks (ONE shared vertex-colour material), blocks (the block's
// own material). Geometry is cached per seed and stage, so clones share it and the realm / farm instance every copy (realm/instancedParts).
// Draws only: no rules.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterialType, paletteColor, seedProduct, type MaterialId, type PaletteName, type Rank, type SeedId } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { seedLook, type SeedLook, type SeedTree } from '../fx/seedLooks.ts';
import { lifted, lumOf, patternTexture, pipColours, pipGeometry } from '../fx/seedPip3d.ts';
import { blockSideMaterial } from './blocks3d.ts';

export type TreeStage = 'sprout' | 'small' | 'full';
/** Triangle budget of one plant (any stage), checked by seedTrees3d.test.ts with a full farm of 80. */
export const SEED_TREE_TRI_BUDGET = 320;
/** The young tree is the grown silhouette at this size. */
const SMALL_K = 0.62;

const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
const crownMats = new Map<string, THREE.MeshStandardMaterial>();
function crownMat(look: SeedLook, glow: number): THREE.MeshStandardMaterial {
  const k = `${look.key}|${glow}`;
  let m = crownMats.get(k);
  if (!m) {
    const map = patternTexture(look);
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0 });
    if (glow > 0) {
      m.emissive = new THREE.Color('#ffffff');
      m.emissiveMap = map;
      m.emissiveIntensity = glow;
    }
    crownMats.set(k, m);
  }
  return m;
}
const blockMats = new Map<string, THREE.Material>();
/** The real block's material (its texture); a plain colour where there is no canvas (Node tests). */
function fruitMat(blockId: string, fallback: PaletteName): THREE.Material {
  let m = blockMats.get(blockId);
  if (!m) {
    try {
      m = blockSideMaterial(blockId);
    } catch {
      m = mat(fallback);
    }
    blockMats.set(blockId, m);
  }
  return m;
}

// ---- geometry pieces (merged per mesh) ----
type Xf = { p?: readonly [number, number, number]; r?: readonly [number, number, number]; s?: readonly [number, number, number] };
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
function placed(geo: THREE.BufferGeometry, x: Xf): THREE.BufferGeometry {
  e.set(...(x.r ?? [0, 0, 0]));
  q.setFromEuler(e);
  m4.compose(new THREE.Vector3(...(x.p ?? [0, 0, 0])), q, new THREE.Vector3(...(x.s ?? [1, 1, 1])));
  return geo.applyMatrix4(m4);
}
/** A wood / leaf piece: vertex colour, no uv. */
function painted(geo: THREE.BufferGeometry, c: PaletteName, x: Xf): THREE.BufferGeometry {
  // non-indexed: octahedra (glints) are non-indexed, and every piece of one merge must match
  const p = placed(geo, x);
  const g = p.index ? p.toNonIndexed() : p;
  g.deleteAttribute('uv');
  const col = new THREE.Color(paletteColor(c));
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const sph = (r: number, w = 10, h = 7): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h);
const cylG = (rt: number, rb: number, h: number, s = 6): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, s);
function lathe(profile: readonly (readonly [number, number])[], seg = 10): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

interface TreeParts {
  crown: THREE.BufferGeometry[];
  wood: THREE.BufferGeometry[];
  /** Where the three harvest blocks sit (on the crown surface). */
  fruit: [number, number, number][];
  /** Centre and radius of the crown (marks, halo). */
  top: [number, number, number, number];
}

/** The grown silhouette (y = 0 is the soil / block top), trunk colour `t`, knob colour `k`. All shapes are our own. */
function treeParts(tree: SeedTree, t: PaletteName, k: PaletteName): TreeParts {
  const trunk = (h: number, lean = 0): THREE.BufferGeometry[] => [
    painted(cylG(0.048, 0.075, h), t, { p: [Math.sin(lean) * h * 0.5, h / 2, 0], r: [0, 0, -lean] }),
    painted(new THREE.ConeGeometry(0.13, 0.09, 6, 1, true), t, { p: [0, 0.045, 0] }),
  ];
  switch (tree) {
    case 'puff':
      return {
        crown: [placed(sph(0.26, 9, 6), { p: [0, 0.54, 0] }), placed(sph(0.17, 7, 5), { p: [-0.19, 0.43, 0.07] }), placed(sph(0.17, 7, 5), { p: [0.19, 0.45, -0.05] })],
        wood: trunk(0.36),
        fruit: [[0, 0.79, 0], [0.12, 0.5, 0.25], [-0.27, 0.42, -0.12]],
        top: [0, 0.52, 0, 0.32],
      };
    case 'tiers':
      return {
        crown: [placed(sph(0.3, 10, 5), { p: [0, 0.42, 0], s: [1, 0.42, 1] }), placed(sph(0.23, 9, 5), { p: [0, 0.58, 0], s: [1, 0.45, 1] }), placed(sph(0.15, 7, 4), { p: [0, 0.72, 0], s: [1, 0.55, 1] })],
        wood: [...trunk(0.34), painted(sph(0.05, 6, 4), k, { p: [0, 0.81, 0] })],
        fruit: [[0.25, 0.44, 0.1], [-0.12, 0.6, 0.17], [-0.18, 0.43, -0.2]],
        top: [0, 0.55, 0, 0.32],
      };
    case 'parasol':
      return {
        // a wide flat crown with a rounded dome on top (a two-storey parasol: never a mushroom cap)
        crown: [placed(sph(0.34, 12, 6), { p: [0.07, 0.54, 0], s: [1, 0.42, 1] }), placed(sph(0.19, 9, 5), { p: [0.02, 0.69, -0.02], s: [1, 0.78, 1] })],
        wood: trunk(0.44, 0.16),
        fruit: [[0.02, 0.86, -0.02], [0.32, 0.52, 0.14], [-0.2, 0.5, -0.16]],
        top: [0.07, 0.56, 0, 0.36],
      };
    case 'fork':
      return {
        crown: [placed(sph(0.19, 9, 6), { p: [-0.15, 0.58, 0] }), placed(sph(0.17, 9, 6), { p: [0.16, 0.5, 0.03] })],
        wood: [
          ...trunk(0.26),
          painted(cylG(0.03, 0.045, 0.26, 5), t, { p: [-0.07, 0.36, 0], r: [0, 0, 0.55] }),
          painted(cylG(0.03, 0.045, 0.22, 5), t, { p: [0.08, 0.33, 0.01], r: [0, 0, -0.65] }),
        ],
        fruit: [[-0.15, 0.79, 0], [0.16, 0.69, 0.04], [0.02, 0.52, 0.2]],
        top: [0, 0.56, 0, 0.32],
      };
    case 'gumdrop':
      return {
        crown: [placed(lathe([[0, 0.3], [0.22, 0.3], [0.29, 0.36], [0.27, 0.48], [0.2, 0.64], [0.11, 0.78], [0.04, 0.87], [0, 0.88]]), {})],
        wood: trunk(0.32),
        fruit: [[0, 0.89, 0], [0.24, 0.45, 0.1], [-0.16, 0.5, -0.19]],
        top: [0, 0.55, 0, 0.3],
      };
    case 'bulb':
      return {
        crown: [placed(lathe([[0, 0.3], [0.13, 0.32], [0.21, 0.42], [0.22, 0.54], [0.17, 0.7], [0.08, 0.82], [0, 0.86]]), {})],
        wood: [...trunk(0.32), painted(cylG(0.012, 0.022, 0.08, 5), k, { p: [0.015, 0.89, 0], r: [0, 0, -0.35] }), painted(sph(0.035, 6, 4), k, { p: [0.04, 0.93, 0] })],
        fruit: [[0.2, 0.6, 0.08], [-0.17, 0.5, 0.14], [0.02, 0.45, -0.22]],
        top: [0, 0.56, 0, 0.26],
      };
  }
}

/** The rarity marks on the plant (stage small and full): rare 1 white glint, ultra rare 2 gold, legendary 3 gold + a gold halo. */
function rankMarks(rank: Rank, top: TreeParts['top']): THREE.BufferGeometry[] {
  if (rank === 'common') return [];
  const [x, y, z, r] = top;
  const n = rank === 'rare' ? 1 : rank === 'ultra_rare' ? 2 : 3;
  const c: PaletteName = rank === 'rare' ? 'white' : 'gold';
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = 0.6 + (i * Math.PI * 2) / 3;
    out.push(painted(new THREE.OctahedronGeometry(0.045, 0), c, { p: [x + Math.cos(a) * r * 1.05, y + 0.08 + i * 0.05, z + Math.sin(a) * r * 1.05], s: [0.7, 1.4, 0.7] }));
  }
  // legendary: a flat gold halo ring round the crown (24 tris, seen from above)
  if (rank === 'legendary') out.push(painted(new THREE.RingGeometry(r * 1.04, r * 1.2, 12), 'gold', { p: [x, y - 0.02, z], r: [-Math.PI / 2, 0, 0] }));
  return out;
}

/** shadow = false for the small parts (sprout, fruit): no extra shadow-pass draw call per kind. */
function mesh(geos: THREE.BufferGeometry[], m: THREE.Material, name: string, shadow = true): THREE.Mesh | null {
  if (!geos.length) return null;
  const g = mergeGeometries(geos, false);
  for (const x of geos) x.dispose();
  if (!g) return null;
  const out = new THREE.Mesh(g, m);
  out.name = name;
  out.castShadow = shadow;
  out.receiveShadow = true;
  return out;
}

/** The trunk colour: the darker of the seed's two colours, never near-black. */
export function trunkColour(look: SeedLook): PaletteName {
  const { a, b } = pipColours(look);
  return lifted(lumOf(a) <= lumOf(b) ? a : b, 0.05);
}

/** The plant model of a block seed at a stage (true size; the caller scales it like every plant). */
export function seedTreeModel(seed: string, stage: TreeStage): THREE.Group {
  const m = getMaterialType(seed as MaterialId) as { icon: { colors: string[] }; rank: Rank };
  const look = seedLook(seed, m.icon.colors);
  const { a, b } = pipColours(look);
  const g = new THREE.Group();
  g.name = `seedTree:${seed}:${stage}`;
  const glow = m.rank === 'legendary' ? 0.3 : m.rank === 'ultra_rare' ? 0.1 : 0;
  if (stage === 'sprout') {
    // the pip half in the soil, leaning, two seed leaves out of its crown
    const pip = placed(pipGeometry(9, 6), { p: [0, 0.07, 0], r: [0.15, 0, -0.25], s: [0.3, 0.3, 0.3] });
    const crown = mesh([pip], crownMat(look, glow), 'crown', false);
    const wood = mesh([
      painted(cylG(0.016, 0.02, 0.12, 5), 'green', { p: [0.04, 0.2, 0], r: [0, 0, -0.2] }),
      painted(sph(0.075, 6, 4), 'green', { p: [-0.03, 0.27, 0], s: [1, 0.42, 0.62], r: [0, 0, 0.5] }),
      painted(sph(0.09, 6, 4), 'lime', { p: [0.12, 0.29, 0.01], s: [1, 0.42, 0.62], r: [0, 0, -0.5] }),
    ], woodMat, 'wood', false);
    for (const x of [crown, wood]) if (x) g.add(x);
    return g;
  }
  const parts = treeParts(look.tree, trunkColour(look), b === trunkColour(look) ? a : b);
  const inner = new THREE.Group();
  const crown = mesh(parts.crown, crownMat(look, glow), 'crown');
  const wood = mesh([...parts.wood, ...rankMarks(m.rank, parts.top)], woodMat, 'wood');
  for (const x of [crown, wood]) if (x) inner.add(x);
  if (stage === 'full') {
    const block = seedProduct(seed as SeedId);
    const cubes = parts.fruit.map(([x, y, z], i) => placed(new THREE.BoxGeometry(0.16, 0.16, 0.16), { p: [x, y, z], r: [0.12 * (i - 1), 0.5 + i * 0.7, 0.1 * (1 - i)] }));
    const fruit = mesh(cubes, fruitMat(block, a), 'fruit', false);
    if (fruit) inner.add(fruit);
  } else inner.scale.setScalar(SMALL_K);
  g.add(inner);
  return g;
}

/** Triangles of a model (the budget tests). */
export function triangles(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((x) => {
    const geo = (x as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!(x as THREE.Mesh).isMesh || !geo) return;
    n += (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
  });
  return n;
}
