// STATE (30 Nov, artist, step 1; stopped at 91% usage):
// DONE: blocky avatar (variants A/B/C, B recommended), every clothing id + role part, face/blink/moods, same bone names and
//   order as rig3d.ts, under 2000 triangles (blocky.test.ts, 6 tests), sheet via: node art-src/blocky/sheet.mjs.
// OPEN: not wired; owner picks A/B/C. Polish seen on the sheet: chop raise and wave hide a hand behind head or brim; cloak
//   plus hood reads as a backpack from behind; death reads as a lump; limb flat ends look faceted at the shoulders; the
//   noble gold cap hair under the circlet reads like a lampshade; sheet row labels touch the divider lines. gallery sheet
//   (sheet.mjs gallery: every id) never rendered. Not seen in the game or its lights, or in a browser.
// The blocky figure: a Look (people/look3d.ts, the same one the game uses today) as one baked skinned geometry, cached per
// look and proportion. Same contract as people/figure3d.ts (figureOf / partsMissing), so character.ts only swaps imports.
// A missing part id is never silently swapped: blockyPartsMissing() lists it and the figure warns once.
// WIRED IN (30 Nov, Q13): character.ts uses it behind BLOCKY_CHARACTERS (blocky/flag.ts; false = the old Blender body).
import * as THREE from 'three';
import { START_LOOK } from '@pixel-hotel/shared';
import { fixedColors, lookKey, lookOf, type Look } from '../look3d.ts';
import { BlockyBuilder } from './builder.ts';
import { buildHands, buildHead } from './body.ts';
import { BOTTOMS, buildShoes, buildWaistApron, OUTER, TOPS } from './clothes.ts';
import { HATS } from './hats.ts';
import { BACK, buildNewSlots, FACE, HAND, SHOES } from './slots.ts';
import { BLOCKY, faceLines, type Proportions } from './proportions.ts';
import { RefLru } from './refLru.ts';
import { detailMats } from './rim.ts';
import { NO_APRON, register } from '../rugged/wardrobe.ts';

register();

export { blockySkinnedFigure } from './builder.ts';
export { BLOCKY, VARIANTS, faceLines, type Proportions } from './proportions.ts';

/** Height of the hip joint at rest (replaces rig3d.ts HIP_Y). */
export const BLOCKY_HIP_Y = BLOCKY.hipY;
/** The brows' rest height on the head bone (character.ts faceUpdate adds the mood's offset to it). */
export const BLOCKY_BROW_Y = faceLines(BLOCKY).browY;
/** The triangle budget of one GUEST or NPC figure (face included, held item not). */
export const BLOCKY_MAX_TRIS = 2000;
/** EI-A1 (docs/PLAN-EVERYTHING-ITEM.md 5.8): a fully dressed PLAYER doll may cost more (rare pieces carry their effects;
 *  guests never wear ultra rare or legendary pieces, so they stay under BLOCKY_MAX_TRIS). WINGS 10 DEC: 2400 -> 2750, the
 *  legendary wings are three thick plates a side (700 triangles, was 248; measured heaviest mix 2847). */
export const BLOCKY_PLAYER_MAX_TRIS = 2900;

/** The ids of this look that have no blocky part (empty = complete). Hair ids are never missing: hair draws nothing. */
export function blockyPartsMissing(L: Look): string[] {
  const out: string[] = [];
  if (!TOPS[L.top]) out.push(`top:${L.top}`);
  if (!BOTTOMS[L.bottoms]) out.push(`bottoms:${L.bottoms}`);
  if (L.hat && !HATS[L.hat]) out.push(`hat:${L.hat}`);
  if (L.outer && !OUTER[L.outer]) out.push(`outer:${L.outer}`);
  // EI-R2 new slots.
  if (L.back && !BACK[L.back]) out.push(`back:${L.back}`);
  if (L.hand && !HAND[L.hand]) out.push(`hand:${L.hand}`);
  if (L.face && !FACE[L.face]) out.push(`face:${L.face}`);
  if (L.shoesStyle && !SHOES[L.shoesStyle]) out.push(`shoes:${L.shoesStyle}`);
  return out;
}

/** Bottoms with a waistband of their own OVER the shirt: the shirt's hem is tucked in. */
const TUCKED = new Set(['skirt', 'bell_skirt', 'moonweave', 'kilt', 'breeches', 'overalls', 'vine_wrap']);
/** Tops that reach the floor all round (the bottoms under them are never seen). */
export const FLOOR_ROBES: ReadonlySet<string> = new Set(['ember_robe', 'kirtle']);

/** Skirts, robes and coats: the legs under them take smaller steps, or a boot comes through the cloth (the knees stay inside every bell: people/stride.ts). */
const HEM_STEP: Readonly<Record<string, number>> = {
  ember_robe: 0.72, kirtle: 0.72, monk_robe: 0.72, bell_skirt: 0.72, moonweave: 0.72,
  skirt: 0.92, kilt: 0.92, tunic: 0.92, smock: 0.92, patch_coat: 0.92, apron: 0.92, tabard: 0.92, oilskin_slicker: 0.92, mason_apron: 0.92,
};
/** The share of a full step this look walks with. */
export const hemStep = (L: Look): number => Math.min(HEM_STEP[L.top] ?? 1, HEM_STEP[L.bottoms] ?? 1, HEM_STEP[L.outer ?? ''] ?? 1);

export function buildBlocky(f: BlockyBuilder, L: Look): void {
  const hat = L.hat ? HATS[L.hat] : undefined;
  f.lowHat = !!hat?.covers;
  const skin = L.skin.join('.');
  // every slot goes through f.part: a detailed doll keeps it (its key names all of the look that its builder reads)
  f.part(`head ${skin} ${f.lowHat}`, () => {
    buildHead(f, L);
    buildHands(f, L);
    f.sealDoll();
  });
  f.skin = new Set(L.skin.slice(0, 3));
  // EI-R2: a shoe piece replaces the plain coloured boots.
  f.heelCloth = L.outer === 'tabard' || FLOOR_ROBES.has(L.top);
  const shoe = L.shoesStyle ? SHOES[L.shoesStyle] : undefined;
  f.part(shoe ? `shoes ${L.shoesStyle}` : `shoes ${L.shoes.join('.')}`, () => {
    if (shoe && L.shoesStyle) shoe(f, ...fixedColors(L.shoesStyle, ['walnut', 'tan']));
    else buildShoes(f, L);
  });
  // Bottoms before tops (a waist apron clears the widest hem of both); the top draws torso and sleeves.
  // EI-A1: a floor-length robe hides whatever bottoms are worn: plain legs under it (no hidden kilt or bell costs triangles).
  f.part(`bottoms ${L.bottoms} ${L.legsColor.join('.')} ${skin} ${L.top}`, () => (FLOOR_ROBES.has(L.top) ? BOTTOMS.trousers : BOTTOMS[L.bottoms])?.(f, L));
  f.tuck = TUCKED.has(L.bottoms) && !FLOOR_ROBES.has(L.top);
  f.part(`top ${L.top} ${L.topColor.join('.')} ${skin} ${L.hat} ${L.outer}`, () => TOPS[L.top]?.(f, L));
  // NO HAIR, NO BROWS (owner 3 Dec late, ROADMAP L11, FIXLIST O22 option C): a look's hair style and hair colour stay
  // (saves, roles, guests) but draw nothing; a hat sits on the bare head.
  if (hat && L.hat) {
    const [a, b, c] = L.hatDye ?? fixedColors(L.hat, hat.fallback);
    f.part(`hat ${L.hat} ${a} ${b} ${c}`, () => hat.build(f, a, b, c));
  }
  if (L.outer && OUTER[L.outer]) {
    const [a, b] = L.outerDye ?? fixedColors(L.outer, ['walnut', 'gold']);
    f.part(`outer ${L.outer} ${a} ${b}`, () => OUTER[L.outer!]!(f, a, b));
  } else if (L.apron && !NO_APRON.has(L.top)) buildWaistApron(f);
  // EI-R2: back, hand and face pieces and the set extra (people/blocky/slots.ts).
  buildNewSlots(f, L, (id) => fixedColors(id, ['walnut', 'gold']));
}

const NO_HAIR: Look['hair'] = ['ink', 'ink', 'ink', 'ink'];
/** The cache key of a baked look: hair style and hair colour draw nothing, so looks that differ only there share one bake. */
export function bakeKey(L: Look, P: Proportions = BLOCKY): string {
  return `${P.id}|${lookKey({ ...L, hair: NO_HAIR, hairStyle: '' })}`;
}

const warned = new Set<string>();
type Baked = { geo: THREE.BufferGeometry; mats: THREE.Material[] };
/** Looks kept baked (CODE HEALTH 4). Materials are the shared BLOCKY_MATS: only the geometry is disposed on eviction. */
export const FIGURE_CACHE_MAX = 32;
const cache = new RefLru<Baked>(FIGURE_CACHE_MAX, (_k, v) => v.geo.dispose());

function bakeLook(L: Look, P: Proportions): Baked {
  for (const m of blockyPartsMissing(L)) {
    if (warned.has(m)) continue;
    warned.add(m);
    console.warn(`[3D avatar] no blocky part for ${m}: drawn without it`);
  }
  // CLOTH 24 DEC: a very full outfit is cut a little coarser, so every look stays in the triangle budget (round pieces lose columns,
  // patterns and silhouettes stay).
  for (const lean of LEAN) {
    if (L.town && lean > TOWN_LEAN) continue;
    const f = new BlockyBuilder(P);
    f.lean = lean;
    buildBlocky(f, L);
    if (P.detail && L.town) f.dropSmall();
    if (P.detail && L.town && lean === LEAN[LEAN.length - 1]) f.coarsenTo(TOWN_DETAIL_TRIS);
    else if (P.detail && lean === LEAN[LEAN.length - 1]) f.coarsenTo(DETAIL_MAX_TRIS); // eight heavy pieces at once
    if (P.detail && (L.town ? f.triangles() < TOWN_DETAIL_TRIS : f.triangles() < DETAIL_MAX_TRIS)) return f.bake();
    if (lean === LEAN[LEAN.length - 1] || f.triangles() < (L.town ? (P.detail ? TOWN_DETAIL_TRIS : TOWN_MAX_TRIS) : lean > 0.65 ? BLOCKY_MAX_TRIS - 10 : BLOCKY_PLAYER_MAX_TRIS - 40)) return f.bake();
  }
  throw new Error('unreachable');
}
/** Doll E (a trial, Proportions.detail): the most triangles of one dressed doll. */
export const DETAIL_MAX_TRIS = 4300;
const LEAN = [1, 0.8, 0.65, 0.5, 0.4] as const;
/** DOLL 24 DEC: the finest cut of a town doll (Look.town), and the size at which a full outfit is cut coarser still. */
export const TOWN_LEAN = 0.65;
export const TOWN_MAX_TRIS = 1450;
/** The same for doll E: its town dolls pay for the richer clothes with coarser rounds, so the square costs what it did (squareTris.test.ts). */
export const TOWN_DETAIL_TRIS = 1150;

/** The baked geometry and materials of a look, with one reference taken: call `release()` when the figure goes away. */
export function acquireBlockyFigure(L: Look, P: Proportions = BLOCKY): Baked & { release: () => void } {
  const key = bakeKey(L, P);
  const hit = cache.acquire(key, () => bakeLook(L, P));
  let done = false;
  return {
    geo: hit.geo,
    mats: hit.mats,
    release: () => {
      if (done) return;
      done = true;
      cache.release(key);
    },
  };
}

/** This look is baked already: a figure of it costs nothing to make. */
export const blockyFigureReady = (L: Look, P: Proportions = BLOCKY): boolean => cache.has(bakeKey(L, P));

let fallback: Baked | null = null;
/** One visible doll on the same bones, independent of the failing outfit and detail textures. */
export function blockyFallback(): Baked {
  return fallback ??= bakeLook(lookOf(START_LOOK), { ...BLOCKY, detail: false });
}

let standIn: Baked | null = null;
/** What a figure is while its look waits to be built (figureQueue.ts): it draws nothing, but it is as big as a doll (culling) and has a
 *  detailed doll's materials (so they are compiled in time). Shared and never disposed. */
export function blockyStandIn(): Baked {
  if (standIn) return standIn;
  const geo = new THREE.BoxGeometry(0.84, 1.3, 0.84);
  geo.translate(0, 0.65, 0);
  const n = geo.getAttribute('position').count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  geo.clearGroups();
  const m = detailMats();
  return (standIn = { geo, mats: [m.matte, m.metal] });
}

/** Looks currently cached (tests). */
export function blockyCacheSize(): number {
  return cache.size;
}

/** The baked geometry of a look without keeping a reference (it may be evicted later; tests and tools). */
export function blockyFigureOf(L: Look, P: Proportions = BLOCKY): Baked {
  const key = bakeKey(L, P);
  const hit = cache.acquire(key, () => bakeLook(L, P));
  cache.release(key);
  return hit;
}
