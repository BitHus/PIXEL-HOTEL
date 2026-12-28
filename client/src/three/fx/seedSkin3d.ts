// SEEDS MADE OF THEIR BLOCK (27 Dec, the owner chose style A, sheet Desktop/Bladen/blokzaden-A.png): the body of a seed IS the material of the
// block it grows: the block's own painted face (blocks/faceAtlas.ts) round a plump seed, with its relief; what lies on top of the block (grass,
// snow, moss) hangs over the crown as a thick cape. EVERY seed has the same outline (owner 27 Dec): what kind of block it is shows as a small cue
// ON the seed: steps, a slab or a post of the bright material raised on a darker seed (CUE); a jewel or glass is cut in facets. Weak faces get
// more contrast and the colour of the block's own bag picture (picture()). Seeds of furniture, clothes and drinks wear what they are made of (OTHER).
// Dev bake only (fx/seedPodCharms3d.ts, needs a canvas and the face sheet).
import * as THREE from 'three';
import { formOf, paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { iconFace } from '../blocks/blockTextures.ts';
import { FACE_INNER } from '../blocks/faceAtlas.ts';

export type SeedForm = 'egg' | 'cut';
export type SeedCue = 'stairs' | 'slab' | 'post';
/** A material: a block id (its side face), 'top:<block id>', or '=<palette name>' or '=#hex' (plain cloth, metal, foam). */
export interface SeedSkin {
  face: string;
  form?: SeedForm;
  /** The kind of block, raised on the front. */
  cue?: SeedCue;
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
  // look-alikes kept apart: fired clay with painted rings, a banded whetstone, the three shape agents with their own cue
  terracotta: { hoops: { c: 'cream', n: 2, w: 0.03 } },
  gingerbread: { cape: '=white' },
  whetstone: { hoops: { c: 'silver', n: 2, w: 0.04 } },
  porcelain: { hoops: { c: 'navy', n: 2, w: 0.03 } },
  copper_plate: { hoops: { c: 'rust', n: 2, w: 0.03 } },
  oak_stairs: { tint: '#c48c78' },
  ...Object.fromEntries(['slate', 'slate_stairs', 'slate_slab', 'slate_post'].map((id) => [id, { tint: '#aeaad8' }])),
  ...Object.fromEntries(['marble', 'granite', 'porcelain', 'obsidian', 'slate', 'bog_oak', 'terracotta'].map((m) => [`gilded_${m}`, { hoops: { c: 'gold', n: 1, w: 0.035 } }])),
  thatch: { hoops: { c: 'walnut', n: 1, w: 0.05 } }, // bound with a rope, so it is no yellow roof tile
  tread: { cue: 'stairs' },
  ledge: { cue: 'slab' },
  stake: { cue: 'post', hoops: { c: 'steel', n: 1, w: 0.03 } },
  ember_slate: { tint: '#9fb4ff' },
  marigold: { cape: '=orange' },
  orange_roof_tiles: { tint: '#ffd0b8' },
  orange_planks: { tint: '#ff9c7c' },
  mossy_carved_stone: { cape: 'moss_block' },
  ...Object.fromEntries(['stairs', 'slab', 'post'].map((f) => [`mossy_stone_brick_${f}`, { face: 'top:mossy_stone_bricks' }])),
  // plaster has a painted trim line, a rug its two fringes, porcelain a rim in its dye
  ...Object.fromEntries(['red', 'yellow', 'blue', 'orange', 'green', 'purple', 'black'].flatMap((d) => [[`${d}_plaster`, { hoops: { c: 'cream', n: 2, w: 0.045 }, ...(d === 'orange' ? { tint: '#ffd0b8' } : {}) }], [`${d}_rug`, { hoops: { c: 'cream', n: 2, w: 0.025 }, ...(d === 'orange' ? { tint: '#ffd0b8' } : {}) }]] as const)),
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
  ...Object.fromEntries(['stone', 'granite', 'slate', 'chalk', 'marble', 'glass', 'stone_bricks'].map((m) => [`rimed_${m}`, { face: m, cape: 'top:rime', ...(m === 'slate' ? { tint: '#9fb4ff' } : {}), ...(m === 'glass' ? { hoops: { c: 'silver', n: 1 } } : {}) }])),
};
/** The seeds that do not grow a block: made of what their thing is made of. */
export const OTHER: Readonly<Record<string, SeedSkin>> = {
  vine_bench: { face: 'planks', cape: 'hedge_block' },
  gilded_chair: { face: '=navy', cape: '=gold' },
  honey_table: { face: 'planks', cape: '=gold' },
  ember_lamp: { face: 'cinder_block', cape: '=dusk', hoops: { c: 'gold', n: 1 } },
  heartwood_throne: { face: 'oak_log', heart: ['#733e39', '#e43b44', '#ffd0a0'] },
  hearth_stool: { face: 'planks', cape: '=green', hoops: { c: 'gold', n: 1 } },
  cask_table: { face: 'planks', hoops: { c: 'steel', n: 2 } },
  trestle_bench: { face: 'planks', cape: '=red' },
  rug_runner: { face: 'green_rug', hoops: { c: 'red', n: 2, w: 0.045 } },
  candle_stand: { face: '=rust', cape: '=cream' },
  banner_stand: { face: '=red', hoops: { c: 'gold', n: 2 } },
  candelabra: { face: '=gold', cape: '=cream' },
  wine_rack: { face: 'planks', cape: '=plum' },
  hunters_table: { face: 'oak_log', cape: '=tan' },
  cushion_bench: { face: 'planks', cape: 'woven_rug' },
  coat_rack: { face: 'planks', cape: '=navy' },
  lord_chair: { face: '=crimson', cape: '=gold' },
  feast_table: { face: 'planks', cape: '=white', hoops: { c: 'crimson', n: 1 } },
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
  apron: { face: '=tan', cape: '=white', hoops: { c: 'sky', n: 1 } },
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
  const cue = form === 'stairs' || form === 'slab' || form === 'post' ? form : undefined;
  return { face: grown, form: CUT.has(grown) ? 'cut' : 'egg', ...(cue ? { cue } : {}), ...OWN[grown] };
}

// ---- pictures ----
type Pic = { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; glow: THREE.CanvasTexture | null; gain: readonly number[]; mean: readonly number[]; plain: boolean };
const pics = new Map<string, Pic>();
const S = FACE_INNER;
/** The mean colour of a block's bag picture (its seed is not pinker or paler than the block); filled by loadBlockTones() before a bake. */
const tones = new Map<string, readonly number[]>();
export async function loadBlockTones(ids: readonly string[]): Promise<void> {
  await Promise.all(ids.map(async (id) => {
    const img = new Image();
    img.src = `/src/assets/sprites/icons/${id}.png`;
    try { await img.decode(); } catch { return; }
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, 32, 32).data;
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 200 && d[i]! + d[i + 1]! + d[i + 2]! > 130) { // not the rim
      for (let k = 0; k < 3; k++) sum[k]! += d[i + k]!;
      n++;
    }
    if (n) tones.set(id, sum.map((v) => v / n));
  }));
}
/** Faces of two stuffs (moss on stone, a poured colour, a cap) and those whose own colour keeps them apart: the mean of the picture says nothing. */
const OWN_COLOUR = /^(dirt|rich_soil|gingerbread|flower_bed|frost_brick|glaze|madder|weld|woad|marigold|sap_green|mulberry|gall_ink|ice_crystal|toadstool|campfire_block|cinder_block|verdigris|hedge_block)$|mossy|lichen|sandstone|^(ember|gilded|rimed)_/;
/** The spread of light (standard deviation, 0..255) a face needs to read at 32 px. */
const SPREAD = 40;
/** Pulls a face to the colour of its block and spreads weak light and dark further apart. */
function strengthen(d: Uint8ClampedArray, tone: readonly number[] | undefined, fixed?: readonly number[]): { gain: readonly number[]; mean: readonly number[] } {
  const n = d.length / 4;
  const mean = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) mean[k]! += d[i + k]! / n;
  const gain = fixed ?? mean.map((m, k) => (tone ? 1 + (Math.min(1.5, Math.max(0.6, (tone[k]! * 1.06) / Math.max(8, m))) - 1) * 0.8 : 1));
  const l = (i: number): number => d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11;
  let ml = 0, v = 0;
  for (let i = 0; i < d.length; i += 4) {
    for (let k = 0; k < 3; k++) d[i + k] = d[i + k]! * gain[k]!;
    ml += l(i) / n;
  }
  for (let i = 0; i < d.length; i += 4) v += (l(i) - ml) ** 2 / n;
  const sd = Math.sqrt(v);
  const more = sd < 3 ? 1 : Math.min(2.6, Math.max(1, SPREAD / sd));
  for (let i = 0; i < d.length; i += 4) {
    const to = (ml + (l(i) - ml) * more) / Math.max(4, l(i)); // light only: the hue of each part stays
    for (let k = 0; k < 3; k++) d[i + k] = d[i + k]! * to;
  }
  return { gain, mean: mean.map((m, k) => Math.min(255, m * gain[k]!)) };
}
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
  let gain: readonly number[] = [1, 1, 1];
  let mean: readonly number[] = [128, 128, 128];
  const map = canvasOf((g) => {
    if (plain) {
      g.fillStyle = name[1] === '#' ? name.slice(1) : paletteColor(name.slice(1) as PaletteName);
      g.fillRect(0, 0, S, S);
      px = g.getImageData(0, 0, S, S);
      return;
    }
    const top = name.startsWith('top:');
    px = iconFace(g, blockLook(top ? name.slice(4) : name), top, () => pick);
    // mossy, gilded, ember granite: the granite in it gets the granite's own correction
    const kin = !top && name !== 'granite' && OWN_COLOUR.test(name) && name.includes('granite') ? picture('granite').gain : undefined;
    if (!top || !name.endsWith('rime')) ({ gain, mean } = strengthen(px.data, top || OWN_COLOUR.test(name) ? undefined : tones.get(name), kin));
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
  pics.set(k, (p = { map, bump, glow, plain, gain, mean }));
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
/** The crown of every seed. */
export const CROWN = 0.53;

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
    // large flat facets (their own normals) on the round outline of every seed: each facet is cut in 25 and laid on the egg
    const big = new THREE.IcosahedronGeometry(1, 1).getAttribute('position');
    const at = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const pos: number[] = [], nor: number[] = [];
    const N = 5;
    for (let f = 0; f < big.count; f += 3) {
      a.fromBufferAttribute(big, f); b.fromBufferAttribute(big, f + 1); c.fromBufferAttribute(big, f + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const put = (i: number, j: number): void => {
        at.copy(a).multiplyScalar(N - i - j).addScaledVector(b, i).addScaledVector(c, j);
        pos.push(at.x, at.y, at.z);
        nor.push(n.x, n.y, n.z);
      };
      for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
        put(i, j); put(i + 1, j); put(i, j + 1);
        if (i + j < N - 1) { put(i + 1, j); put(i + 1, j + 1); put(i, j + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const p = g.getAttribute('position');
    const q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i).normalize();
      const [r, y] = egg(Math.acos(-Math.min(1, Math.max(-1, q.y))) / Math.PI);
      const k = r / Math.max(1e-6, Math.hypot(q.x, q.z));
      p.setXYZ(i, q.x * k, y, q.z * k);
    }
    return wrapUv(g, zoom);
  }
  const pts = Array.from({ length: 25 }, (_, i) => { const [r, y] = egg(i / 24); return new THREE.Vector2(Math.max(0, r), y); });
  return wrapUv(new THREE.LatheGeometry(pts, 48, Math.PI), zoom);
}
/** What is raised on the front of the seed (picture space, x right, y up). */
export const CUE: Readonly<Record<SeedCue, (x: number, y: number) => boolean>> = {
  // three steps down to the right
  stairs: (x, y) => y < (x < -0.12 ? 0.3 : x < 0.17 ? 0.04 : -0.2),
  // one thick low plate
  slab: (_x, y) => y > -0.3 && y < 0.08,
  // one upright post with a foot and a head
  post: (x, y) => Math.abs(x) < (y > 0.2 || y < -0.32 ? 0.28 : 0.17),
};
/** The tree's skin is flat (16 x 16), the bag seed has a real raised cue: 1 = a pixel on the lit edge of the raised part (top, left),
 *  -1 = on its shaded edge (below, right), 0 = in the middle of it or outside. */
export function cueEdge(on: (x: number, y: number) => boolean, x: number, y: number, px = 1 / 16): -1 | 0 | 1 {
  if (!on(x, y)) return 0;
  if (!on(x, y + px) || !on(x - px, y)) return 1;
  return !on(x, y - px) || !on(x + px, y) ? -1 : 0;
}
/** A thin raised skin over the part of the seed where `on` says so; `fat` = how far it stands out. */
export function skinPart(on: (x: number, y: number) => boolean, fat: number, zoom = 1): THREE.BufferGeometry {
  const A = 360, T = 260;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= T; j++) {
    const [r, y] = egg(j / T);
    for (let i = 0; i <= A; i++) {
      const a = (i / A) * Math.PI * 2 + Math.PI;
      const k = Math.max(0, r) * (1 + fat / R);
      pos.push(k * Math.sin(a), y, k * Math.cos(a));
    }
  }
  const w = A + 1;
  for (let j = 0; j < T; j++) for (let i = 0; i < A; i++) {
    const k = j * w + i;
    if (on((pos[k * 3]! + pos[(k + w + 1) * 3]!) / 2, (pos[k * 3 + 1]! + pos[(k + w + 1) * 3 + 1]!) / 2)) idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return wrapUv(g, zoom);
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
      const fat = s <= 1 ? 0.035 * Math.sqrt(Math.max(0, 1 - Math.max(0, s - 0.55) ** 2)) : j === ALONG ? -0.04 : 0.01;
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
/** Round a cue: the plain colour of the material in the shade, without its pattern, so the steps, slab or post stand out clean. */
function shadeMaterial(p: Pic, tint = '#ffffff'): THREE.Material {
  const [r, g, b] = p.mean.map((v) => Math.round(v * 0.5));
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(`rgb(${r},${g},${b})`).multiply(new THREE.Color(tint)), roughness: 0.75 });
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

// tools/bake-tree-skins.mjs samples the same source layers as the seed icon.
export function treeLayers(id: string) {
  const skin = seedSkin(id, true);
  const cape = skin.cape ?? (CAPED.has(id) ? 'top:' + id : undefined);
  const face = picture(skin.face, skin.pick);
  return {
    skin, face: face.map.image, mean: face.mean,
    cape: cape && picture(cape).map.image,
    cue: skin.cue && CUE[skin.cue],
    hoop: skin.hoops && paletteColor(skin.hoops.c),
  };
}

/** A legendary seed's golden claw: a horn that lies along the belly from the foot up, thick below, a point at its tip. */
export function clawGeometry(): THREE.BufferGeometry {
  const N = 16, M = 10;
  const line = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const [r, y] = egg(0.06 + (i / 8) * 0.4); return new THREE.Vector3(0, y, r + 0.02 + (i === 8 ? 0.01 : 0)); }));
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
  const body = new THREE.Mesh(geo, k.cue ? shadeMaterial(face, k.tint) : k.heart ? heartMaterial(geo, k.heart, k.face.startsWith('=') ? undefined : face) : material(face, { cut: form === 'cut', ...(k.tint ? { tint: k.tint } : {}) }));
  body.name = 'pipBody';
  g.add(body);
  const cape = k.cape ?? (isBlock && form === 'egg' && CAPED.has(grown) ? `top:${grown}` : undefined);
  if (k.cue) {
    const on = CUE[k.cue], e = 0.028;
    const edge = (x: number, y: number): boolean => [[e, 0], [-e, 0], [0, e], [0, -e], [e, e], [-e, e], [e, -e], [-e, -e]].some(([a, b]) => on(x + a!, y + b!));
    g.add(new THREE.Mesh(skinPart(edge, 0.012), new THREE.MeshStandardMaterial({ color: '#2a2030', roughness: 0.9 })));
    g.add(new THREE.Mesh(skinPart(on, 0.028, zoom), material(face, k.tint ? { tint: k.tint } : {})));
  }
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
    // flat bands that hardly stand out: the outline stays the seed's
    for (const y0 of n === 1 ? [-0.2] : [-0.3, 0.12]) g.add(new THREE.Mesh(skinPart((_x, y) => Math.abs(y - y0) < w * 1.25, 0.02), m));
  }
  return g;
}
