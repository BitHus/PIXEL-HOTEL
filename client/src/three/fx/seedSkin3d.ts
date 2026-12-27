// SEEDS MADE OF THEIR BLOCK (27 Dec, the owner chose style A, sheet Desktop/Bladen/blokzaden-A.png): the body of a seed IS the material of the
// block it grows: the block's own painted face (blocks/faceAtlas.ts) round a plump seed, with its relief; what lies on top of the block (grass,
// snow, moss) hangs over the crown as a thick cape. The SHAPE of the block shows in the seed: stairs = a stepped seed, a slab = a low flat one,
// a post = a slim one with two collars, a jewel or glass = a cut one. Seeds of furniture, clothes and drinks wear what that thing is made of (OTHER).
// Dev bake only (fx/seedPodCharms3d.ts, needs a canvas and the face sheet).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { formOf, paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { iconFace } from '../blocks/blockTextures.ts';
import { FACE_INNER } from '../blocks/faceAtlas.ts';

export type SeedForm = 'egg' | 'cut' | 'stairs' | 'slab' | 'post';
/** A material: a block id (its side face), 'top:<block id>', or '=<palette name>' or '=#hex' (plain cloth, metal, foam). */
export interface SeedSkin {
  face: string;
  form?: SeedForm;
  /** What hangs over the crown. */
  cape?: string;
  /** Multiplied over the cape. */
  capeTint?: string;
  /** Metal or leather hoops round the belly. */
  hoops?: { c: PaletteName; n: 1 | 2; w?: number };
  /** Multiplied over the face (hair and cloth out of straw and wicker). */
  tint?: string;
  /** A light in the heart: [edge, middle, heart]. */
  heart?: readonly [string, string, string];
  /** The share of the face that shows across the front (1 = the whole face; smaller = larger stones). */
  zoom?: number;
  /** Which of its side faces (faceVariants.ts). */
  pick?: number;
}

/** Cut like a jewel: see-through and precious blocks. */
const CUT: ReadonlySet<string> = new Set(['glass', 'lava_glass', 'quartz', 'obsidian', 'sunstone', 'starcore', 'aurora_glass', 'amber_block', 'gilded_obsidian', 'hearthstar', 'moonwell', 'ice_crystal', 'polished_stone', 'polished_granite', 'polished_sandstone', 'polished_flint', 'polished_marble']);
/** Blocks whose painted face needs a hand on a seed. */
const OWN: Readonly<Record<string, Partial<SeedSkin>>> = {
  hearthstar: { face: '=red', heart: ['#a22633', '#f77622', '#fff3c0'] },
  moonwell: { face: '=navy', heart: ['#124e89', '#2ce8f5', '#ffffff'] },
  snow_block: { face: 'ice_crystal', cape: '=white' },
  // no painted face (toy models): a door with its iron bands, a ball with its red belt
  toy_door: { face: '=rust', hoops: { c: 'dusk', n: 2 } },
  kick_ball: { face: '=red', hoops: { c: 'white', n: 1, w: 0.06 } },
  banner_block: { face: '=navy', hoops: { c: 'gold', n: 2 } }, // its cloth, without the sign on it
  marble: { zoom: 1.1 },
  // look-alikes kept apart: fired clay with painted rings, a flat whetstone, the three shape agents in their own shape
  terracotta: { hoops: { c: 'cream', n: 2, w: 0.03 } },
  gingerbread: { cape: '=white' },
  whetstone: { form: 'slab' },
  tread: { form: 'stairs' },
  ledge: { form: 'slab' },
  stake: { form: 'post' },
  ember_slate: { tint: '#9fb4ff' },
  marigold: { cape: '=orange' },
  orange_planks: { tint: '#ff9c7c' },
  mossy_carved_stone: { cape: 'moss_block' },
  ...Object.fromEntries(['stairs', 'slab', 'post'].map((f) => [`mossy_stone_brick_${f}`, { face: 'top:mossy_stone_bricks' }])),
  // plaster has a painted trim line, a rug its two fringes, porcelain a rim in its dye
  ...Object.fromEntries(['red', 'yellow', 'blue', 'orange', 'green', 'purple', 'black'].flatMap((d) => [[`${d}_plaster`, { hoops: { c: 'cream', n: 1, w: 0.03 } }], [`${d}_rug`, { hoops: { c: 'cream', n: 2, w: 0.025 } }]] as const)),
  ...Object.fromEntries((['red:crimson', 'yellow:gold', 'blue:navy', 'orange:rust', 'green:forest', 'purple:plum', 'black:ink'] as const).map((x) => {
    const [dye, c] = x.split(':') as [string, PaletteName];
    return [`${dye}_porcelain`, { hoops: { c, n: 1, w: 0.035 } }];
  })),
  // weathered: the old crust still lies over the worn heart
  ...Object.fromEntries(['planks:planks', 'birch:birch_planks', 'oak:oak_log', 'bog_oak:bog_oak', 'stone:stone', 'granite:granite', 'sandstone:sandstone', 'chalk:chalk', 'terracotta:terracotta', 'stone_bricks:stone_bricks'].map((x) => {
    const [w, root] = x.split(':');
    return [`weathered_${w}`, { cape: root, capeTint: '#9a9298' }];
  })),
  worn_parquet: { cape: 'parquet', capeTint: '#9a9298' },
  // rime lies on the stone it froze on (the painted side is nearly all white)
  ...Object.fromEntries(['stone', 'granite', 'slate', 'chalk', 'marble', 'glass', 'stone_bricks'].map((m) => [`rimed_${m}`, { face: m, cape: 'top:rime', ...(m === 'slate' ? { tint: '#9fb4ff' } : {}) }])),
};
/** The seeds that do not grow a block: made of what their thing is made of. */
export const OTHER: Readonly<Record<string, SeedSkin>> = {
  vine_bench: { face: 'planks', cape: 'hedge_block' },
  gilded_chair: { face: '=navy', cape: '=gold' },
  honey_table: { face: 'planks', cape: '=gold' },
  ember_lamp: { face: 'cinder_block', cape: '=dusk', hoops: { c: 'gold', n: 1 } },
  heartwood_throne: { face: 'oak_log', heart: ['#733e39', '#e43b44', '#ffd0a0'] },
  hearth_stool: { face: 'planks', cape: '=green' },
  cask_table: { face: 'planks', hoops: { c: 'steel', n: 2 } },
  trestle_bench: { face: 'planks', cape: '=red' },
  rug_runner: { face: 'green_rug', hoops: { c: 'gold', n: 2, w: 0.03 } },
  candle_stand: { face: '=rust', cape: '=cream' },
  banner_stand: { face: '=red', hoops: { c: 'gold', n: 2 } },
  candelabra: { face: '=gold', cape: '=cream' },
  wine_rack: { face: 'planks', cape: '=plum' },
  hunters_table: { face: 'oak_log', cape: '=tan' },
  cushion_bench: { face: 'planks', cape: 'woven_rug' },
  coat_rack: { face: 'planks', cape: '=navy' },
  lord_chair: { face: '=crimson', cape: '=gold' },
  feast_table: { face: 'planks', cape: '=white', hoops: { c: 'gold', n: 1 } },
  iron_brazier: { face: '=slate', cape: 'cinder_block', hoops: { c: 'steel', n: 1 } },
  starcanopy_bed: { face: '=cream', cape: 'starcore' },
  hurdy_gurdy: { face: 'herringbone', hoops: { c: 'gold', n: 2 } },
  mohawk: { face: 'thatch', tint: '#8a5a48' },
  braids: { face: 'wicker', tint: '#a8705c' },
  top_knot: { face: 'thatch', tint: '#6b5a66', hoops: { c: 'gold', n: 1 } },
  baggy: { face: '=forest', hoops: { c: 'rust', n: 1, w: 0.07 } },
  tunic: { face: '=sky', cape: '=sand', hoops: { c: 'walnut', n: 1 } },
  flower_crown: { face: 'hedge_block', cape: 'top:wildflowers', hoops: { c: 'gold', n: 1 } },
  belt: { face: '=oak', hoops: { c: 'gold', n: 1, w: 0.09 } },
  apron: { face: '=tan', cape: '=white' },
  tabard: { face: '=red', cape: '=sky', hoops: { c: 'gold', n: 1 } },
  cloak: { face: '=green', cape: '=pine' },
  kilt: { face: 'lattice', tint: '#7fd07a' },
  wayfarer_cloak: { face: '=sand', cape: '=navy', hoops: { c: 'gold', n: 1 } },
  moonweave: { face: '=plum', cape: '=silver', hoops: { c: 'cyan', n: 1 } },
  bouquet: { face: '=cream', cape: 'top:flower_bed' },
  greenleaf_wings: { face: 'clover_patch' },
  sweetmead: { face: '=orange', cape: '=white' },
  nettle_wine: { face: '=green', cape: '=white' },
  briar_beer: { face: '=crimson', cape: '=white' },
  frost_cider: { face: '=cyan', cape: '=white' },
  ember_stout: { face: 'cinder_block', cape: '=butter' },
  moonmilk_porter: { face: '=plum', cape: '=white' },
  flaxbloom: { face: '=green', cape: '=sky' },
  hopvine: { face: 'green_roof_tiles', tint: '#d8ff90' },
  honeybloom: { face: '=green', cape: '=butter' },
  amberbud: { face: 'amber_block', cape: '=green', form: 'cut' },
  spiritbrew: { face: '=sky', form: 'cut', heart: ['#0095e9', '#2ce8f5', '#ffffff'] },
};

/** The skin of a seed by what it grows (`isBlock` = a block of blocks.json). */
export function seedSkin(grown: string, isBlock: boolean): SeedSkin {
  if (!isBlock) return OTHER[grown] ?? { face: '=oak' };
  const form = formOf(grown)?.form ?? (grown.endsWith('_stairs') ? 'stairs' : undefined);
  const f: SeedForm = form === 'stairs' || form === 'slab' || form === 'post' ? form : CUT.has(grown) ? 'cut' : 'egg';
  return { face: grown, form: f, ...OWN[grown] };
}

// ---- pictures ----
type Pic = { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; glow: THREE.CanvasTexture | null; plain: boolean };
const pics = new Map<string, Pic>();
const S = FACE_INNER;
function canvasOf(draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  draw(c.getContext('2d', { willReadFrequently: true })!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function picture(name: string, pick = 0): Pic {
  const k = `${name}|${pick}`;
  let p = pics.get(k);
  if (p) return p;
  const plain = name.startsWith('=');
  let px: ImageData | null = null;
  const map = canvasOf((g) => {
    if (plain) {
      g.fillStyle = name[1] === '#' ? name.slice(1) : paletteColor(name.slice(1) as PaletteName);
      g.fillRect(0, 0, S, S);
      px = g.getImageData(0, 0, S, S);
      return;
    }
    const top = name.startsWith('top:');
    px = iconFace(g, blockLook(top ? name.slice(4) : name), top, () => pick);
    const solid = new ImageData(new Uint8ClampedArray(px.data), S, S);
    for (let i = 3; i < solid.data.length; i += 4) solid.data[i] = 255;
    g.putImageData(solid, 0, 0);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const d = px!.data as Uint8ClampedArray;
  let lights = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! < 215) lights++;
  }
  const paint = (f: (i: number) => [number, number, number]): THREE.CanvasTexture => canvasOf((g) => {
    const o = g.createImageData(S, S);
    for (let i = 0; i < d.length; i += 4) {
      o.data.set(f(i), i);
      o.data[i + 3] = 255;
    }
    g.putImageData(o, 0, 0);
  });
  const bump = paint((i) => {
    const l = d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11;
    return [l, l, l];
  });
  const glow = lights > 40 ? paint((i) => (d[i + 3]! < 215 ? [d[i]!, d[i + 1]!, d[i + 2]!] : [0, 0, 0])) : null;
  if (glow) glow.colorSpace = THREE.SRGBColorSpace;
  pics.set(k, (p = { map, bump, glow, plain }));
  return p;
}

// ---- shapes: y 0 = the middle of the seed, the crown at CROWN[form] ----
const R = 0.5;
const H = 0.55;
/** The seed's own outline: [radius, y] from foot (t 0) to crown (t 1). */
const egg = (t: number): [number, number] => {
  const a = t * Math.PI;
  return [R * Math.sin(a) * (1 + 0.2 * Math.cos(a)), -Math.cos(a) * H];
};
const PROFILE: Readonly<Record<'slab' | 'post', readonly [number, number][]>> = {
  slab: [[0, -0.32], [0.4, -0.32], [0.55, -0.26], [0.6, -0.14], [0.6, 0.02], [0.55, 0.13], [0.42, 0.2], [0.2, 0.235], [0, 0.24]],
  post: [[0, -0.6], [0.32, -0.6], [0.42, -0.55], [0.42, -0.42], [0.35, -0.37], [0.33, -0.2], [0.33, 0.18], [0.35, 0.3], [0.42, 0.34], [0.42, 0.46], [0.35, 0.53], [0.14, 0.57], [0, 0.57]],
};
export const CROWN: Readonly<Record<SeedForm, number>> = { egg: 0.53, cut: 0.53, stairs: 0.5, slab: 0.23, post: 0.56 };

/** The face wraps the front like a label: straight on in the middle, `zoom` of it across the half you see. */
function wrapUv(g: THREE.BufferGeometry, zoom: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.hypot(x, z) < 1e-4 ? 0 : Math.atan2(x, z);
    uv.push(0.5 + (a / Math.PI) * 1.15 * zoom, 0.5 + (y / (2 * H)) * 1.02 * zoom);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
export function seedGeometry(form: SeedForm, zoom = 1): THREE.BufferGeometry {
  if (form === 'cut') {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.getAttribute('position');
    const q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i).normalize();
      const y = Math.min(1, Math.max(-1, q.y));
      const k = 1 - 0.22 * y;
      p.setXYZ(i, q.x * R * k * 1.04, y * H, q.z * R * k * 1.04);
    }
    g.computeVertexNormals(); // not indexed: flat facets
    return wrapUv(g, zoom);
  }
  if (form === 'stairs') return wrapUv(stairSeed(), zoom);
  if (form === 'egg') {
    const pts = Array.from({ length: 25 }, (_, i) => { const [r, y] = egg(i / 24); return new THREE.Vector2(Math.max(0, r), y); });
    return wrapUv(new THREE.LatheGeometry(pts, 48, Math.PI), zoom);
  }
  const pts = PROFILE[form].map(([r, y]) => new THREE.Vector2(r, y));
  const low = (new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(60).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 48, Math.PI));
  if (form === 'post') return wrapUv(low, zoom);
  // a slab: the picture lies flat over the top and folds down the front, so no joint runs round the crown
  const p = low.getAttribute('position');
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    const front = r < 1e-4 ? 0 : ((0.6 - r) * p.getZ(i)) / r;
    const up = p.getY(i) > -0.06 ? front || (0.6 - r) : 0;
    uv.push(0.5 + p.getX(i) * 0.62 * zoom * 1.15, 0.42 + (p.getY(i) + up) * 0.93 * zoom);
  }
  low.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return low;
}
/** The stepped seed: the egg with two steps cut out of its right shoulder. Each step = the egg between two upright planes under its own height. */
function stairSeed(): THREE.BufferGeometry {
  const steps: readonly [number, number, number][] = [[-9, 0.08, 9], [-0.3, 0.29, 0.2], [-0.3, 9, -0.09]]; // [left, right, top]
  const inEgg = (x: number, y: number, z: number): boolean => {
    if (Math.abs(y) >= H) return false;
    return Math.hypot(x, z) < egg(Math.acos(-y / H) / Math.PI)[0];
  };
  const geos = steps.map(([x0, x1, y1]) => {
    const g = new THREE.SphereGeometry(1, 120, 80);
    const p = g.getAttribute('position');
    const c = new THREE.Vector3(x0 < -1 ? -0.15 : x1 > 1 ? 0.2 : 0.05, -0.2, 0);
    const d = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      let lo = 0, hi = 1.4;
      for (let k = 0; k < 16; k++) {
        const m = (lo + hi) / 2;
        if (inEgg(c.x + d.x * m, c.y + d.y * m, d.z * m)) lo = m;
        else hi = m;
      }
      let t = lo;
      if (d.x > 0) t = Math.min(t, (x1 - c.x) / d.x);
      if (d.x < 0) t = Math.min(t, (x0 - c.x) / d.x);
      if (d.y > 0) t = Math.min(t, (y1 - c.y) / d.y);
      p.setXYZ(i, c.x + d.x * t, c.y + d.y * t, d.z * t);
    }
    g.computeVertexNormals();
    return g;
  });
  return mergeGeometries(geos)!;
}
/** The cape: a thick shell over the crown with a drooping edge (long and short lobes), rolled in at its hem. */
export function capeGeometry(zoom = 1): THREE.BufferGeometry {
  const AROUND = 72;
  const ALONG = 14;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= ALONG; j++) {
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2 + Math.PI;
      // five lobes round the seed, not all as long
      const lobe = Math.abs(Math.sin(a * 2.5 + 0.55));
      const hem = 0.72 - 0.15 * lobe ** 0.8 - 0.03 * Math.sin(a * 2 + 1);
      const s = j / (ALONG - 2);
      const t = s <= 1 ? 1 - (1 - hem) * s : hem; // the last two rows tuck in under the hem
      const [r, y] = egg(t);
      const fat = s <= 1 ? 0.055 * Math.sqrt(Math.max(0, 1 - Math.max(0, s - 0.55) ** 2)) : j === ALONG ? -0.04 : 0.01;
      pos.push((r + fat) * Math.sin(a), y + (s <= 1 ? 0.035 * (1 - s * 0.6) : -0.012), (r + fat) * Math.cos(a));
    }
  }
  const w = AROUND + 1;
  for (let j = 0; j < ALONG; j++) for (let i = 0; i < AROUND; i++) {
    const k = j * w + i;
    idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return wrapUv(g, zoom);
}

function material(p: Pic, o: { tint?: string; cut?: boolean; cape?: boolean }): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    map: p.map, color: new THREE.Color(o.tint ?? '#ffffff'), side: o.cape ? THREE.DoubleSide : THREE.FrontSide,
    roughness: o.cut ? 0.3 : 0.62, metalness: 0, clearcoat: o.cut ? 0.9 : 0.15, clearcoatRoughness: 0.35, flatShading: false,
  });
  if (!p.plain && !o.cut) {
    m.bumpMap = p.bump;
    m.bumpScale = 5;
  }
  if (p.glow) {
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = p.glow;
    m.emissiveIntensity = 0.55;
  }
  return m;
}
/** The light in the heart of a legendary: painted per corner, so every facet has its own shade. */
function heartMaterial(g: THREE.BufferGeometry, h: readonly [string, string, string], over?: Pic): THREE.Material {
  const [edge, mid, hot] = h.map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
  const p = g.getAttribute('position');
  const cols: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i) + 0.02, p.getY(i) + 0.12) / 0.5;
    if (r < 0.45) c.copy(hot).lerp(mid, r / 0.45);
    else c.copy(mid).lerp(edge, Math.min(1, (r - 0.45) / 0.5));
    if (p.getZ(i) < 0) c.copy(edge);
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.MeshPhysicalMaterial({ vertexColors: true, map: over?.map ?? null, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.2, emissive: new THREE.Color(h[1]), emissiveIntensity: 0.12 });
}

/** The blocks with another stuff on top (grass, snow, a poured colour): it hangs over the seed. The others show one material all round. */
const CAPED: ReadonlySet<string> = new Set(['dirt', 'gingerbread', 'flower_bed', 'frost_brick', 'glaze', 'madder', 'weld', 'woad', 'marigold', 'sap_green', 'mulberry', 'gall_ink']);
/** Stones with a joint cross in the middle of their face: shifted, so that no cross stands on the front. */
const SHIFTED = /^(stone|granite|chalk|slate|castle_stone|flint)$/;

/** A legendary seed's golden claw: a horn that lies along the belly from the foot up, thick below, a point at its tip. */
export function clawGeometry(): THREE.BufferGeometry {
  const N = 16, M = 10;
  const line = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const [r, y] = egg(0.06 + (i / 8) * 0.4); return new THREE.Vector3(0, y, r + 0.02 + (i === 8 ? 0.05 : 0)); }));
  const g = new THREE.TubeGeometry(line, N, 1, M);
  const p = g.getAttribute('position');
  for (let i = 0; i <= N; i++) {
    const c = line.getPointAt(i / N);
    const w = 0.012 + 0.085 * Math.sin(Math.PI * Math.min(1, 0.35 + 0.65 * (i / N))) ** 0.8;
    for (let j = 0; j <= M; j++) {
      const k = i * (M + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * w * 1.15, c.y + (p.getY(k) - c.y) * w, c.z + (p.getZ(k) - c.z) * w * 0.8);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** The dressed body of a seed in picture space (z toward the camera), y 0 in its middle. */
export function skinBody(grown: string, isBlock: boolean, claws = false): THREE.Group {
  const k = seedSkin(grown, isBlock);
  const form = k.form ?? 'egg';
  const g = new THREE.Group();
  const face = picture(k.face, k.pick);
  const zoom = k.zoom ?? 0.8;
  const geo = seedGeometry(form, zoom);
  if (SHIFTED.test(k.face) && form !== 'cut') {
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.27, uv.getY(i) + 0.14);
  }
  const body = new THREE.Mesh(geo, k.heart ? heartMaterial(geo, k.heart, k.face.startsWith('=') ? undefined : face) : material(face, { cut: form === 'cut', ...(k.tint ? { tint: k.tint } : {}) }));
  body.name = 'pipBody';
  g.add(body);
  const cape = k.cape ?? (isBlock && form === 'egg' && CAPED.has(grown) ? `top:${grown}` : undefined);
  if (cape) g.add(new THREE.Mesh(capeGeometry(zoom), material(picture(cape), { cape: true, ...(k.capeTint ? { tint: k.capeTint } : {}) })));
  if (claws) {
    const m = new THREE.MeshStandardMaterial({ color: paletteColor('gold'), roughness: 0.35, metalness: 0.15 });
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Mesh(clawGeometry(), m);
      c.rotation.y = (i / 8) * Math.PI * 2;
      g.add(c);
    }
  }
  if (k.hoops) {
    const { c, n, w = 0.045 } = k.hoops;
    const m = new THREE.MeshStandardMaterial({ color: paletteColor(c), roughness: 0.4, metalness: 0.1 });
    for (const y of n === 1 ? [-0.2] : [-0.32, 0.12]) {
      const t = Math.acos(-y / H) / Math.PI;
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(egg(t)[0], w, 10, 48).rotateX(Math.PI / 2), m);
      hoop.position.y = y;
      hoop.scale.y = 1.25;
      g.add(hoop);
    }
  }
  return g;
}
