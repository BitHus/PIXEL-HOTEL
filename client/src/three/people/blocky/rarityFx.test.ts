// EI-A1 RARITY LADDER: one rarity language with blocks, every pack piece carries its rank's effect, and the OUTLINE RULE
// (the black-shape test, measured here in the game's own view: the doll's front turned like in play, 30 degrees down).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, guestLook, PALETTE_NAMES, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { blockLook } from '../../blocks/blockLooks.ts';
import { lookOf, type Look } from '../look3d.ts';
import { BONE_INDEX } from '../rig3d.ts';
import { BlockyBuilder, makeBlockyBones } from './builder.ts';
import { DETAIL_MAX_TRIS, blockyFigureOf, buildBlocky } from './figure.ts';
import { BLOCKY, DOLLS } from './proportions.ts';
import { CLOTH_RARITY, EMBER_MAX, lookRarity, OUTLINE_RULE, pieceRarity } from './rarityFx.ts';

const pi = (n: string): number => PALETTE_NAMES.indexOf(n as PaletteName);
/** The plain doll of the before/after sheet: t-shirt, trousers, no hat. */
const plain = (): Look => lookOf({ ...guestLook(3), skin: pi('skin'), shirt: pi('forest'), legs: pi('dusk'), shoes: pi('walnut'), hairStyle: 'short', top: 't_shirt', bottoms: 'trousers', hat: undefined, outer: undefined });
/** The 7 pack pieces of EI-A1 with their slot. */
const PACK: [string, 'top' | 'bottoms'][] = [['hoodie', 'top'], ['jerkin', 'top'], ['kilt', 'bottoms'], ['breeches', 'bottoms'], ['wayfarer_cloak', 'top'], ['moonweave', 'bottoms'], ['ember_robe', 'top']];
const wear = (id: string, slot: 'top' | 'bottoms'): Look => ({ ...plain(), [slot]: id });
const built = (L: Look, P = BLOCKY): BlockyBuilder => {
  const f = new BlockyBuilder(P);
  buildBlocky(f, L);
  return f;
};

// ---------- the black-shape raster ----------
const CELL = 0.01;
const X0 = -1.2;
const Y0 = -0.6;
const count = (g: THREE.BufferGeometry): number => (g.index ?? g.getAttribute('position')).count / 3;
const GW = 240;
const GH = 260;
/** The black shape of a look seen from yaw `yaw` (radians round the doll), 30 degrees down; glints and embers left out. */
function shape(L: Look, yaw: number): Uint8Array {
  const f = built(L);
  const bones = makeBlockyBones(f.P);
  bones[0]!.updateMatrixWorld(true);
  const p = Math.PI / 6;
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
  const r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const u = new THREE.Vector3().crossVectors(d, r);
  const out = new Uint8Array(GW * GH);
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  for (const pc of f.pieces) {
    if (pc.kind === 'spark' || pc.kind === 'ember') continue;
    m.multiplyMatrices(bones[BONE_INDEX[pc.bone]]!.matrixWorld, pc.m);
    const pos = (pc.geo.index ? pc.geo.toNonIndexed() : pc.geo).getAttribute('position');
    const P: [number, number][] = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      P.push([(v.dot(r) - X0) / CELL, (v.dot(u) - Y0) / CELL]);
    }
    for (let t = 0; t + 2 < P.length; t += 3) {
      const [a, b, c] = [P[t]!, P[t + 1]!, P[t + 2]!];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(GH - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(GW - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
          const w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
          if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) out[y * GW + x] = 1;
        }
      }
    }
  }
  return out;
}
/** Distance (units) of every cell to the nearest cell of `mask` (two-pass chamfer). */
function distanceTo(mask: Uint8Array): Float32Array {
  const D = new Float32Array(GW * GH).map((_, i) => (mask[i] ? 0 : 1e9));
  const s2 = Math.SQRT2;
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x;
      if (x > 0) D[i] = Math.min(D[i]!, D[i - 1]! + 1);
      if (y > 0) D[i] = Math.min(D[i]!, D[i - GW]! + 1, x > 0 ? D[i - GW - 1]! + s2 : 1e9, x < GW - 1 ? D[i - GW + 1]! + s2 : 1e9);
    }
  for (let y = GH - 1; y >= 0; y--)
    for (let x = GW - 1; x >= 0; x--) {
      const i = y * GW + x;
      if (x < GW - 1) D[i] = Math.min(D[i]!, D[i + 1]! + 1);
      if (y < GH - 1) D[i] = Math.min(D[i]!, D[i + GW]! + 1, x < GW - 1 ? D[i + GW + 1]! + s2 : 1e9, x > 0 ? D[i + GW - 1]! + s2 : 1e9);
    }
  return D.map((d) => d * CELL);
}
/** How far a look's black shape leaves the plain doll's (the farthest cell, units) and the share of new area. */
export function outline(L: Look, yaw: number): { far: number; area: number } {
  const base = shape(plain(), yaw);
  const D = distanceTo(base);
  const s = shape(L, yaw);
  let far = 0;
  let out = 0;
  let baseN = 0;
  for (let i = 0; i < s.length; i++) {
    baseN += base[i]!;
    if (!s[i]) continue;
    far = Math.max(far, D[i]!);
    if (D[i]! > 0.03) out++;
  }
  return { far, area: out / baseN };
}
/** The game views: the play turn (the gallery's front, 0.45) and both sides of it. */
const VIEWS = [0.45, 0, -0.45];
const best = (L: Look): { far: number; area: number } => {
  const all = VIEWS.map((y) => outline(L, y));
  return { far: Math.max(...all.map((o) => o.far)), area: Math.max(...all.map((o) => o.area)) };
};

describe('EI-A1 rarity ladder (clothes)', () => {
  it('speaks the same four words as blocks: a block of each rank has the clothing effect word of that rank', () => {
    for (const rank of ['common', 'rare', 'ultra_rare', 'legendary'] as Rank[]) {
      const b = BLOCK_TYPES.find((t) => t.rank === rank);
      if (b) expect(blockLook(b.id).rarity, rank).toBe(CLOTH_RARITY[rank]);
    }
    expect(PACK.map(([id]) => pieceRarity(id))).toEqual(['none', 'sheen', 'sheen', 'sheen', 'twinkle', 'twinkle', 'radiant']);
    expect(pieceRarity('no_such')).toBe('none');
    expect(lookRarity({ top: 'hoodie', bottoms: 'moonweave' })).toBe('twinkle');
    expect(lookRarity(plain())).toBe('none');
  });

  it('every pack piece carries its effect and no other: commons none, rare sheen, ultra rare 2-4 glints, legendary glow + embers', () => {
    const base = built(plain()).pieces.length;
    for (const [id, slot] of PACK) {
      const pcs = built(wear(id, slot)).pieces;
      const n = (k: string): number => pcs.filter((p) => p.kind === k).length;
      const fx = pieceRarity(id);
      expect(n('sheen') > 0, `${id} sheen`).toBe(fx === 'sheen');
      if (fx === 'twinkle') expect(n('spark'), id).toBeGreaterThanOrEqual(2);
      if (fx === 'twinkle') expect(n('spark'), id).toBeLessThanOrEqual(5);
      if (fx !== 'twinkle') expect(n('spark'), id).toBe(0);
      expect(n('ember') > 0, `${id} embers`).toBe(fx === 'radiant');
      expect(n('ember'), id).toBeLessThanOrEqual(EMBER_MAX);
      if (fx === 'radiant') expect(n('glow'), id).toBeGreaterThanOrEqual(10);
      expect(pcs.length, id).toBeGreaterThan(base - 12);
    }
  });

  it('OUTLINE RULE: rare leaves the plain doll by 0.1, ultra rare by 0.2, legendary changes a third of the shape', () => {
    const got = PACK.map(([id, slot]) => [id, best(wear(id, slot))] as const);
    console.info(`[EI-A1 outline] ${got.map(([id, o]) => `${id} far ${o.far.toFixed(2)} area ${(o.area * 100).toFixed(0)}%`).join(' | ')}`);
    for (const [id, o] of got) {
      const fx = pieceRarity(id);
      if (fx === 'sheen') expect(o.far, id).toBeGreaterThanOrEqual(OUTLINE_RULE.rare);
      if (fx === 'twinkle') expect(o.far, id).toBeGreaterThanOrEqual(OUTLINE_RULE.ultra);
      if (fx === 'radiant') expect(o.area, id).toBeGreaterThanOrEqual(OUTLINE_RULE.legendaryArea);
    }
    // The ladder climbs: legendary changes more of the shape than any ultra rare, an ultra rare more than any rare.
    const area = Object.fromEntries(got.map(([id, o]) => [id, o.area]));
    expect(area.ember_robe!).toBeGreaterThan(Math.max(area.wayfarer_cloak!, area.moonweave!));
    expect(Math.min(area.wayfarer_cloak!, area.moonweave!)).toBeGreaterThan(Math.max(area.jerkin!, area.kilt!, area.breeches!));
  });

  it('triangle budget: each piece within the plan (top 320 / bottoms 180 + its effect parts) and every doll under the cap', () => {
    const tris = (L: Look): number => count(blockyFigureOf(L).geo);
    const doll = tris(plain());
    expect(tris({ ...plain(), top: 'last_table_waistcoat', hat: 'last_table_cap' })).toBeLessThan(DETAIL_MAX_TRIS);
    const rows: string[] = [`plain doll ${doll}`];
    for (const [id, slot] of PACK) {
      const t = tris(wear(id, slot));
      rows.push(`${id} ${t}`);
      expect(t, id).toBeLessThan(DETAIL_MAX_TRIS);
    }
    // The heaviest pack mix (legendary robe + ultra rare bell + a crown) still fits.
    expect(tris({ ...plain(), top: 'ember_robe', bottoms: 'moonweave', hat: 'gold_crown' })).toBeLessThan(DETAIL_MAX_TRIS);
    expect(tris({ ...plain(), top: 'wayfarer_cloak', bottoms: 'kilt', outer: 'belt' })).toBeLessThan(DETAIL_MAX_TRIS);
    console.info(`[EI-A1 tris] ${rows.join(' | ')}`);
  });
});

// EI-A2: the 14 EI-R2 pieces (back / hand / face / shoes + poncho, bell skirt, scarf, ruff, pointed hat) follow the same ladder.
const A2: [string, keyof Look][] = [
  ['last_table_waistcoat', 'top'],
  ['bedroll_pack', 'back'], ['short_cape', 'back'], ['moth_wings', 'back'], ['tankard', 'hand'], ['hand_lantern', 'hand'], ['orb_staff', 'hand'],
  ['spectacles', 'face'], ['clogs', 'shoesStyle'], ['pointed_shoes', 'shoesStyle'], ['poncho', 'top'], ['bell_skirt', 'bottoms'], ['long_scarf', 'outer'],
  ['ruff', 'outer'], ['pointed_hat', 'hat'],
  // MI-3 (10 Dec): hands, feet and faces
  ['leather_boots', 'shoesStyle'], ['rope_sandals', 'shoesStyle'], ['riding_boots', 'shoesStyle'], ['gilded_slippers', 'shoesStyle'],
  ['eye_patch', 'face'], ['kerchief_mask', 'face'], ['monocle', 'face'], ['half_mask', 'face'],
  ['wooden_ladle', 'hand'], ['broom', 'hand'], ['landing_net', 'hand'], ['bouquet', 'hand'], ['ember_torch', 'hand'],
  // MI-6 (13 Dec): on your back
  ['seed_basket', 'back'], ['quiver', 'back'], ['fish_basket', 'back'], ['ore_hod', 'back'], ['buckler', 'back'], ['pilgrim_cape', 'back'],
  ['greenleaf_wings', 'back'], ['dusk_wings', 'back'],
  // MI-10 (15 Dec): four outfits (Woodsman, Wandering Bard, Market Peddler, Greenfinger)
  ['woodsman_cap', 'hat'], ['check_overshirt', 'top'], ['rope_sash', 'outer'], ['plumed_beret', 'hat'], ['motley_doublet', 'top'], ['lute', 'hand'],
  ['peddler_hat', 'hat'], ['patch_coat', 'top'], ['coin_purse', 'outer'], ['peddler_pack', 'back'], ['leaf_jerkin', 'top'], ['vine_wrap', 'bottoms'],
  // 18 Dec: the Woodsman's hatchet; EI-A3 pieces 20, 22, 24 (pauldrons, fur mantle, jester cap)
  ['hatchet', 'hand'], ['pauldrons', 'top'], ['fur_mantle', 'outer'], ['jester_cap', 'hat'],
  // EI-A3 piece 19 (18 Dec): the keg pack (renown rank 2 gift)
  ['keg_pack', 'back'],
  // MI-16 (19 Dec): faces and footwear (Master Builder set + pack pieces)
  ['chewing_straw', 'face'], ['dust_goggles', 'face'], ['moon_mask', 'face'], ['hobnail_boots', 'shoesStyle'], ['steel_sabatons', 'shoesStyle'],
  ['starstep_boots', 'shoesStyle'], ['mason_apron', 'outer'], ['herald_sash', 'outer'], ['mason_trowel', 'hand'],
  // M-E mine gear (19 Dec): forge-made pieces
  ['glowcap_helm', 'hat'], ['padded_mine_coat', 'outer'], ['surefoot_boots', 'shoesStyle'],
  // SURPRISE LADDER V6 (22 Dec): the set pieces of Old Mooring, Lodestar and Gravewarden (setPieces.ts + three hats)
  ['mooring_net', 'hand'], ['oilskin_slicker', 'outer'], ['wader_boots', 'shoesStyle'], ['lanternfish_hood', 'hat'], ['pearlscale_mantle', 'back'],
  ['grit_kerchief', 'face'], ['candle_brim_helm', 'hat'], ['ore_sling_pack', 'back'], ['geode_pauldrons', 'outer'], ['starseam_lantern', 'hand'],
  ['tallow_lantern', 'hand'], ['wardens_cowl', 'hat'], ['ashcloth_wraps', 'shoesStyle'], ['hollow_mask', 'face'], ['vigil_cloak', 'back'],
];
/** Face pieces that lie inside the head's outline (rims, patch, monocle, kerchief): they read by colour, not by shape. */
const INSIDE_HEAD = new Set(['spectacles', 'eye_patch', 'kerchief_mask', 'monocle']);
/** The gifts of levels 30, 55, 80 and 100. */
const HEARTH: [string, keyof Look][] = [['hearthkeeper_boots', 'shoesStyle'], ['hearthkeeper_shirt', 'top'], ['hearthkeeper_hat', 'hat'], ['hearthkeeper_mantle', 'back']];
/** The fishmonger's three (29 Dec). */
A2.unshift(...HEARTH, ['reedbrim_hat', 'hat'], ['pocket_vest', 'outer'], ['eelskin_waders', 'shoesStyle']);
describe('EI-A2 new slot pieces on the rarity ladder', () => {
  const on = (id: string, field: keyof Look): Look => ({ ...plain(), [field]: id });
  it('each carries its rank effect and no other', () => {
    for (const [id, field] of A2) {
      const pcs = built(on(id, field)).pieces;
      const n = (k: string): number => pcs.filter((p) => p.kind === k).length;
      const fx = pieceRarity(id);
      expect(n('sheen') > 0, `${id} sheen`).toBe(fx === 'sheen');
      if (fx === 'twinkle') expect(n('spark'), id).toBeGreaterThanOrEqual(2);
      if (fx === 'twinkle') expect(n('spark'), id).toBeLessThanOrEqual(4);
      if (fx !== 'twinkle' && fx !== 'radiant') expect(n('spark'), id).toBe(0);
      expect(n('ember') > 0, `${id} embers`).toBe(fx === 'radiant');
      expect(n('ember'), id).toBeLessThanOrEqual(EMBER_MAX);
      // radiant: glowing pieces (the moth wings' own self-lit 'wing' kind and the mantle's stars and clouds count: lit so they show their volume)
      if (fx === 'radiant') expect(n('glow') + n('wing') + n('sky'), id).toBeGreaterThanOrEqual(10);
    }
  });
  it('OUTLINE RULE: rare 0.1, ultra rare 0.2, legendary a third of the shape; every piece changes the outline a little', () => {
    const got = A2.map(([id, field]) => [id, best(on(id, field))] as const);
    console.info(`[EI-A2 outline] ${got.map(([id, o]) => `${id} far ${o.far.toFixed(2)} area ${(o.area * 100).toFixed(0)}%`).join(' | ')}`);
    for (const [id, o] of got) {
      const fx = pieceRarity(id);
      if (fx === 'sheen' && !INSIDE_HEAD.has(id)) expect(o.far, id).toBeGreaterThanOrEqual(OUTLINE_RULE.rare);
      if (fx === 'twinkle') expect(o.far, id).toBeGreaterThanOrEqual(OUTLINE_RULE.ultra);
      if (fx === 'radiant') expect(o.area, id).toBeGreaterThanOrEqual(OUTLINE_RULE.legendaryArea);
      // commons too: readable on a phone means the black shape changes somewhere (a face piece lies inside the head)
      if (!INSIDE_HEAD.has(id)) expect(o.far, id).toBeGreaterThan(0.03);
    }
  });
  it('SURPRISE LADDER V6: every set piece inside its slot budget (hat 300, outer 160, back 280, hand 140, face 80, shoes 80 over the plain boots; a diamond piece may spend 1.5x)', () => {
    const BUDGET: Record<string, number> = { hat: 300, outer: 160, back: 280, hand: 140, face: 80, shoesStyle: 80 };
    // the plan's numbers are for the plain cut; doll E cuts smooth cloth finer and has a cap for the whole doll (DETAIL_MAX_TRIS)
    const n = (L: Look): number => built(L, DOLLS.D).pieces.reduce((s, p) => s + count(p.geo), 0);
    const rows: string[] = [];
    const over: string[] = [];
    for (const [id, field] of A2.slice(-15)) {
      // what the piece adds to the plain doll (a shoe piece replaces the plain boots, so it may read a little low)
      const t = n(on(id, field)) - n(plain());
      rows.push(`${id} ${t}`);
      if (t > BUDGET[field as string]! * (pieceRarity(id) === 'radiant' ? 1.5 : 1)) over.push(`${id} ${t}`);
    }
    console.info(`[V6 tris] ${rows.join(' | ')}`);
    expect(over).toEqual([]);
  });
});
