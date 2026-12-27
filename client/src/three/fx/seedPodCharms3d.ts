// SEEDS MADE OF THEIR BLOCK (27 Dec, the owner chose style A; before that SEED PIPS 9 DEC, two colours + a pattern): every block / splice seed
// is a plump seed with a two-leaf sprout whose body is the material and the shape of what it grows (fx/seedSkin3d.ts). RARER SEEDS LOOK RARER
// (seedRankMarks). In Node (tests, no canvas) the body is the old pattern pip. The 13 FOOD seeds keep their FV4 burlap sacks (SEED_SACKS),
// so the two kinds differ at a glance. Saplings keep their small tree in a root ball. Nothing here is copied from any game.
// Parts are built in PICTURE space (x right, y up, z toward the camera) and turned once to face the bake camera.
// Dev bake only (fx/iconBake.ts, obj 'seed:<id>', `node e2e/tools/icon-bake.mjs --set=seedpod --live <port>`).
import * as THREE from 'three';
import { BLOCK_TYPES, CLOTHING, FURNITURE_TYPES, getMaterialType, isDrinkId, paletteColor, type MaterialId, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { C, ca, co, cy, ext, sp, star, to, type Part, type V3 } from './charmGeo.ts';
import { seedLook, type SeedLook } from './seedLooks.ts';
import { patternTexture, pipGeometry } from './seedPip3d.ts';
import { CROWN, seedSkin, skinBody } from './seedSkin3d.ts';
import { meshes } from './dishCharms3d.ts';

const PI = Math.PI;
const FRONT = new THREE.Vector3(Math.sin(ISO_YAW0 + 0.12), 0, Math.cos(ISO_YAW0 + 0.12));
const RIGHT = new THREE.Vector3(FRONT.z, 0, -FRONT.x);
const at = (f: number, r: number, y: number): V3 => [FRONT.x * f + RIGHT.x * r, y, FRONT.z * f + RIGHT.z * r];
const hex = (c: string): string => (c.startsWith('#') ? c : paletteColor(c as PaletteName));
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, (PI / 2) * frac);

export type SeedKind = 'block' | 'furniture' | 'clothes' | 'drink' | 'crop' | 'sapling';
/** What a seed id grows, by the id of its grown thing. */
export function seedKind(id: string): SeedKind {
  if (id.endsWith('_sapling')) return 'sapling';
  const base = id.replace(/_seed$/, '');
  if (BLOCK_TYPES.some((b) => b.id === base)) return 'block';
  if (FURNITURE_TYPES.some((t) => t.id === base)) return 'furniture';
  if (CLOTHING.some((c) => c.id === base)) return 'clothes';
  if (isDrinkId(base)) return 'drink';
  return 'crop';
}

/** The rank marks of a seed pip, the same four words as blocks and clothes (none / sheen / twinkle / radiant):
 *  rare = a silver collar under the sprout + a glint; ultra rare = golden leaves and a double gold collar + a glint; legendary = that, a light
 *  in its heart and golden claws that hold it. */
export interface SeedMarks {
  glints: ('white' | 'gold')[];
  sheen: boolean;
  collar: boolean;
  goldLeaves: boolean;
  glow: number;
  halo: boolean;
}
export function seedRankMarks(rank: Rank): SeedMarks {
  if (rank === 'rare') return { glints: ['white'], sheen: true, collar: false, goldLeaves: false, glow: 0, halo: false };
  if (rank === 'ultra_rare') return { glints: ['white'], sheen: true, collar: true, goldLeaves: true, glow: 0, halo: false };
  if (rank === 'legendary') return { glints: ['white'], sheen: true, collar: true, goldLeaves: true, glow: 0.22, halo: true };
  return { glints: [], sheen: false, collar: false, goldLeaves: false, glow: 0, halo: false };
}

// ---- picture-space helpers (x right, y up, z toward the camera) ----
type P = Part;
const part = (geo: THREE.BufferGeometry, c: string, p: V3 = [0, 0, 0], s?: V3, r?: V3, flat = false): P => ({ geo, c, p, ...(s ? { s } : {}), ...(r ? { r } : {}), flat });
/** Rolls a picture point about z (lean). */
function rot(p: V3, a: number): V3 {
  return [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
}
const lean = (ps: P[], a: number): P[] => ps.map((p) => ({ ...p, p: rot(p.p ?? [0, 0, 0], a), r: [p.r?.[0] ?? 0, p.r?.[1] ?? 0, (p.r?.[2] ?? 0) + a] as V3 }));
/** The pip leans its crown a little to the right. */
const LEAN = -0.13;
const BODY_Y = -0.1;
/** A 4-point glint facing the camera. */
const glint = (c: string, p: V3, s: number): P => part(ext(star(4, 0.22, 0.055), 0.03, 0.01), c, p, [s, s, 1]);

/** The plain-colour parts of a seed (sprout, shine, rank marks); the body is added by seedPipModel. Tested: marks grow with rank. `crown` = the top of the body. */
export function seedParts(_id: string, rank: Rank, crown = 0.53): P[] {
  const m = seedRankMarks(rank);
  const gold = m.goldLeaves;
  const [leafA, leafB, stem] = gold ? [C.amber, C.butter, C.amber] : [C.green, C.lime, C.green];
  const y = crown + BODY_Y;
  const body: P[] = [
    // the sprout: a short stem and two plump seed leaves (one small dark, one big light)
    part(ca(0.045, 0.1), stem, [0, y + 0.03, 0]),
    part(sp(0.17), leafA, [-0.14, y + 0.12, 0.03], [1, 0.5, 0.7], [0, 0, -0.35]),
    part(sp(0.2), leafB, [0.17, y + 0.15, 0.05], [1, 0.52, 0.7], [0, 0, 0.3]),
  ];
  // rare: a silver collar under the sprout; ultra rare: a gold one with golden leaves
  if (m.sheen) body.push(part(to(0.13, 0.045), m.collar ? C.amber : C.silver, [0, y - 0.02, 0], [1, 1, 1], [PI / 2 - 0.25, 0, 0]));
  if (m.collar) body.push(part(to(0.19, 0.035), C.butter, [0, y - 0.09, 0], [1, 1, 1], [PI / 2 - 0.25, 0, 0]));
  // legendary: the golden foot its claws grow out of (the claws: seedSkin3d.ts)
  if (m.halo) body.push(part(sp(0.26), C.amber, [0, BODY_Y - 0.5, 0], [1.1, 0.4, 1.1]));
  const out = lean(body, LEAN);
  // glints sit ON the edge of the seed, inside its own box: a rare seed is baked as big as a common one
  const spots: V3[] = [[0.33, 0.2, 0.6], [-0.42, -0.36, 0.55], [0.38, -0.42, 0.55]];
  m.glints.forEach((g, i) => out.push(glint(g === 'gold' ? C.butter : C.white, spots[i]!, i === 0 ? 0.62 : 0.5)));
  return out;
}

const bodyMats = new Map<string, THREE.Material>();
/** The glossy patterned body material of a look (+ glow for legendary). */
function bodyMat(look: SeedLook, glow: number): THREE.Material {
  const k = `${look.key}|${glow}`;
  let m = bodyMats.get(k);
  if (!m) {
    const map = patternTexture(look);
    const mm = new THREE.MeshPhysicalMaterial({ map, roughness: 0.36, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.22 });
    if (glow > 0) {
      mm.emissive = new THREE.Color('#ffffff');
      mm.emissiveMap = map;
      mm.emissiveIntensity = glow;
    }
    bodyMats.set(k, (m = mm));
  }
  return m;
}

/** The pip charm in picture space (body + parts); `seedPodModel` turns it to the bake camera. */
export function seedPipModel(id: string, rank: Rank, colors: readonly string[] = []): THREE.Group {
  const look = seedLook(id, colors);
  if (typeof document !== 'undefined') { // the bake: a seed made of its block (seedSkin3d.ts)
    const kind = seedKind(id), grown = id.replace(/_seed$/, '');
    const g = meshes(seedParts(id, rank, CROWN[seedSkin(grown, kind === 'block').form ?? 'egg']));
    const skin = skinBody(grown, kind === 'block', seedRankMarks(rank).halo);
    skin.position.set(...rot([0, BODY_Y, 0], LEAN));
    skin.rotation.z = LEAN;
    g.add(skin);
    return g;
  }
  const g = meshes(seedParts(id, rank));
  const body = new THREE.Mesh(pipGeometry(), bodyMat(look, seedRankMarks(rank).glow));
  body.position.set(...rot([0, BODY_Y, 0], LEAN));
  // the lathe seam (u = 0) faces +z: turn it to the back
  body.rotation.set(0, PI, LEAN, 'ZYX');
  body.name = 'pipBody';
  g.add(body);
  return g;
}

function sapling(id: string, a: string, b: string): Part[] {
  const out: Part[] = [
    { geo: sp(0.5), c: C.sand, p: [0, -0.62, 0], s: [1, 0.62, 1] },
    { geo: to(0.36, 0.06), c: C.oak, p: [0, -0.42, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.07, 0.1, 0.8, 10), c: b === C.white || b === C.red ? C.walnut : b, p: [0, -0.05, 0] },
  ];
  if (id.startsWith('birch')) out.push({ geo: cy(0.08, 0.11, 0.8, 10), c: C.white, p: [0, -0.05, 0] });
  if (id.startsWith('pine')) {
    out.push({ geo: co(0.56, 0.6, 9), c: a, p: [0, 0.3, 0] }, { geo: co(0.42, 0.5, 9), c: a, p: [0, 0.62, 0] }, { geo: co(0.26, 0.4, 9), c: C.green, p: [0, 0.9, 0] });
  } else if (id.startsWith('willow')) {
    out.push({ geo: cap(0.55, 1), c: a, p: [0, 0.45, 0], s: [1, 0.8, 1] });
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * PI * 2;
      out.push({ geo: ca(0.08, 0.4), c: i % 2 ? a : b, p: [0.45 * Math.cos(t), 0.32, -0.45 * Math.sin(t)] });
    }
  } else {
    out.push({ geo: sp(0.48), c: a, p: [0, 0.55, 0] }, { geo: sp(0.3), c: a, p: at(0.05, -0.32, 0.4) }, { geo: sp(0.3), c: a, p: at(-0.05, 0.34, 0.45) });
    out.push({ geo: sp(0.16), c: C.lime === a ? C.white : C.lime, p: at(0.3, -0.15, 0.72), s: [1.3, 0.8, 0.6] });
    if (id.startsWith('rowan')) for (const [f, r] of [[0.42, 0.1], [0.38, 0.25], [0.45, -0.12]] as const) out.push({ geo: sp(0.09), c: C.red, p: at(f, r, 0.35) });
  }
  return out;
}

/** The seed charm model for a seed item (not the crop seeds: those are FV4 sacks), or null. */
export function seedPodModel(id: string): THREE.Group | null {
  let m: { icon: unknown; rank: Rank };
  try {
    m = getMaterialType(id as MaterialId) as { icon: unknown; rank: Rank };
  } catch {
    return null;
  }
  const colors = (m.icon as { colors: string[] }).colors;
  let g: THREE.Group;
  if (seedKind(id) === 'sapling') {
    g = meshes(sapling(id, hex(colors[0] ?? 'green'), hex(colors[1] ?? colors[0] ?? 'oak')));
  } else {
    // picture space -> the bake camera: one turn about y (the bake adds its own -0.12)
    const inner = seedPipModel(id, m.rank, colors);
    inner.rotation.set(-0.24, ISO_YAW0 + 0.12, 0, 'YXZ'); // a little back: the front shows, not the crown
    g = new THREE.Group();
    g.add(inner);
  }
  g.name = `seed:${id}`;
  return g;
}
