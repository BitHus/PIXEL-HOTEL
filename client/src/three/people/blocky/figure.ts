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
import type * as THREE from 'three';
import { fixedColors, lookKey, type Look } from '../look3d.ts';
import { BlockyBuilder } from './builder.ts';
import { buildHands, buildHead } from './body.ts';
import { BOTTOMS, buildShoes, buildWaistApron, OUTER, TOPS } from './clothes.ts';
import { HAIR, hairUnderCrown, underHat } from './hair.ts';
import { hatLow, HATS } from './hats.ts';
import { BLOCKY, faceLines, type Proportions } from './proportions.ts';
import { RefLru } from './refLru.ts';

export { blockySkinnedFigure } from './builder.ts';
export { BLOCKY, VARIANTS, faceLines, type Proportions } from './proportions.ts';

/** Height of the hip joint at rest (replaces rig3d.ts HIP_Y). */
export const BLOCKY_HIP_Y = BLOCKY.hipY;
/** The brows' rest height on the head bone (character.ts faceUpdate adds the mood's offset to it). */
export const BLOCKY_BROW_Y = faceLines(BLOCKY).browY;
/** The triangle budget of one figure (face included, held item not). */
export const BLOCKY_MAX_TRIS = 2000;

/** The ids of this look that have no blocky part (empty = complete). */
export function blockyPartsMissing(L: Look): string[] {
  const out: string[] = [];
  if (!HAIR[L.hairStyle]) out.push(`hair:${L.hairStyle}`);
  if (!TOPS[L.top]) out.push(`top:${L.top}`);
  if (!BOTTOMS[L.bottoms]) out.push(`bottoms:${L.bottoms}`);
  if (L.hat && !HATS[L.hat]) out.push(`hat:${L.hat}`);
  if (L.outer && !OUTER[L.outer]) out.push(`outer:${L.outer}`);
  return out;
}

export function buildBlocky(f: BlockyBuilder, L: Look): void {
  buildHead(f, L);
  buildHands(f, L);
  buildShoes(f, L);
  // Bottoms before tops (a waist apron clears the widest hem of both); the top draws torso and sleeves.
  BOTTOMS[L.bottoms]?.(f, L);
  TOPS[L.top]?.(f, L);
  const hat = L.hat ? HATS[L.hat] : undefined;
  if (hat?.hides !== 'all') {
    // r3: a hat over the hair sets its lower edge, the hair tucks under it and a fringe peeks out (never bald).
    // A crown of flowers or a circlet rests on the plain hair (cap + fringe, no crown extras).
    const over = !!hat && !hat.onHair;
    f.hatBand = over ? hatLow(f, hat!) : null;
    HAIR[L.hairStyle]?.(f, L.hair, !!hat);
    if (over) underHat(f, L.hair, L.hairStyle);
    else if (hat) hairUnderCrown(f, L.hair, L.hairStyle);
    f.hatBand = null;
  }
  if (hat && L.hat) {
    const [a, b] = fixedColors(L.hat, hat.fallback);
    hat.build(f, a, b);
  }
  if (L.outer && OUTER[L.outer]) {
    const [a, b] = fixedColors(L.outer, ['walnut', 'gold']);
    OUTER[L.outer]!(f, a, b);
  } else if (L.apron) buildWaistApron(f);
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
  const f = new BlockyBuilder(P);
  buildBlocky(f, L);
  return f.bake();
}

/** The baked geometry and materials of a look, with one reference taken: call `release()` when the figure goes away. */
export function acquireBlockyFigure(L: Look, P: Proportions = BLOCKY): Baked & { release: () => void } {
  const key = `${P.id}|${lookKey(L)}`;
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

/** Looks currently cached (tests). */
export function blockyCacheSize(): number {
  return cache.size;
}

/** The baked geometry of a look without keeping a reference (it may be evicted later; tests and tools). */
export function blockyFigureOf(L: Look, P: Proportions = BLOCKY): Baked {
  const key = `${P.id}|${lookKey(L)}`;
  const hit = cache.acquire(key, () => bakeLook(L, P));
  cache.release(key);
  return hit;
}
