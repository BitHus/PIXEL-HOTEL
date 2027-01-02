// FISH BODIES (24 Dec, owner's sheet fish-bodies.png): every catch fish = one of the SIX BODY TYPES of fx/fishBodies3d.ts (pike, bream,
// catfish, perch, eel, puffer) with its own colours, fins, marks and extras. Since 30 Dec the fish you see in the world are the models of
// fx/fishModels3d.ts and the bag pictures are made from the same sheets (art-src/fish-30dec); this set still makes the fish IN the dishes
// (tavern/dishParts3d.ts, fx/dishCharms3d.ts), the shadow of a rare fish (fishLookOf) and the stand-in while a model is on its way.
import { C, type Part, type Ramp } from './charmGeo.ts';
import { fishBodyGeometry, type FishBody, type FishSpec } from './fishBodies3d.ts';
import type { ShadowLook } from '../game/fishShape.ts';

type Build = Omit<FishSpec, 'd' | 'm' | 'l' | 'a'>;
/** id -> body type and what is its own. */
const BUILDS: Readonly<Record<string, Build>> = {
  // pike: the long hunters, and with a blunt nose the trout, char and minnow
  stripe_pike: { body: 'pike', marks: 'stripes', fin: C.orange, fins: 1.15 },
  lodestone_gar: { body: 'pike', deep: 0.9, long: 2.5, marks: 'bolts', dorsal: 'plates', tail: 'round', fins: 1.3, fin: C.steel, eye: C.cyan },
  glass_sturgeon: { body: 'pike', deep: 1.12, long: 2.5, dorsal: 'plates', tail: 'shark', whiskers: 1, marks: 'line', fins: 1.35, fin: C.steel, eye: C.navy },
  drizzle_darter: { body: 'pike', deep: 0.85, marks: 'line' },
  copper_trout: { body: 'pike', blunt: true, deep: 1.15, marks: 'spots', fin: C.amber, fins: 1.15, dorsal: 'low' },
  frostfin_char: { body: 'pike', blunt: true, deep: 1.12, marks: 'spots', fins: 1.45, dorsal: 'sail', fin: C.cyan, eye: C.cyan },
  reed_minnow: { body: 'pike', blunt: true, deep: 0.85, long: 1.9, marks: 'band' },
  // bream: deep and flat
  lantern_carp: { body: 'bream', marks: 'scales', tail: 'veil', fins: 1.25 },
  sandglass_carp: { body: 'bream', marks: 'hourglass', tail: 'fan', fins: 1.15, fin: C.butter },
  sunspot_bream: { body: 'bream', marks: 'spots', deep: 1.04 },
  mistveil_roach: { body: 'bream', deep: 0.8, marks: 'scales', tail: 'veil', fins: 1.3, dorsal: 'sail' },
  mirage_koi: { body: 'bream', deep: 0.78, long: 2, marks: 'patches', tail: 'veil', dorsal: 'sail', fins: 1.5, whiskers: 1 },
  silver_dace: { body: 'bream', deep: 0.64, long: 1.95, marks: 'line' },
  mudfin: { body: 'bream', deep: 0.86, long: 1.75, tail: 'round', marks: 'spots' },
  // catfish: the wide flat heads
  moss_catfish: { body: 'catfish', whiskers: 3, marks: 'moss', fins: 1.1, eye: C.butter },
  stormwhisker: { body: 'catfish', whiskers: 3, marks: 'bolts', dorsal: 'flames', fins: 1.3, tail: 'shark', eye: C.butter },
  old_king_barbel: { body: 'catfish', deep: 1.12, long: 2.25, whiskers: 2, crown: true, marks: 'scales', tail: 'veil', fins: 1.35, eye: C.white },
  clover_tench: { body: 'catfish', deep: 1.12, long: 1.95, whiskers: 1, dorsal: 'round', marks: 'moss', tail: 'fan', fins: 1.1 },
  // perch: the spiny ones
  pebble_perch: { body: 'perch', marks: 'stripes' },
  flint_bass: { body: 'perch', deep: 1.06, marks: 'stripes', tail: 'fan', fins: 1.2, fin: C.steel },
  bark_chub: { body: 'perch', deep: 0.86, dorsal: 'low', marks: 'scales' },
  fernback_trout: { body: 'perch', deep: 0.8, long: 2.1, dorsal: 'flames', marks: 'scales', fins: 1.2 },
  ember_shiner: { body: 'perch', deep: 0.64, dorsal: 'flames', marks: 'line' },
  icebell_minnow: { body: 'perch', deep: 0.62, long: 1.8, dorsal: 'round', marks: 'band', eye: C.white },
  northlight_char: { body: 'perch', deep: 0.86, long: 2.25, dorsal: 'sail', tail: 'veil', marks: 'aurora', fins: 1.5, eye: C.butter },
  // eel
  moonscale_eel: { body: 'eel', marks: 'spots', deep: 1.12, fins: 1.35, fin: C.cyan, eye: C.butter },
  pond_loach: { body: 'eel', deep: 1.25, long: 2.5, marks: 'band', whiskers: 1 },
  grotto_blindfish: { body: 'eel', deep: 1.4, long: 2.3, eye: C.silver, whiskers: 1 },
  // puffer
  glowgill: { body: 'puffer', marks: 'glow', fins: 1.15 },
  dune_goby: { body: 'puffer', deep: 0.86, long: 1.65, fins: 0.8, fin: C.oak },
  // 30 Dec the funny twelve
  pincushion_puffer: { body: 'puffer', deep: 1.1, marks: 'spots', tail: 'fan' },
  bootfish: { body: 'perch', long: 1.9, dorsal: 'low', tail: 'fan', fin: C.orange },
  pearl_angler: { body: 'bream', deep: 0.9, marks: 'scales', tail: 'fan', fin: C.rose },
  bumble_angelfish: { body: 'bream', deep: 1.15, marks: 'stripes', dorsal: 'sail', fins: 1.5 },
  veil_ghostfish: { body: 'bream', deep: 0.74, long: 2, tail: 'veil', dorsal: 'sail', fins: 1.5 },
  dragonfin: { body: 'perch', deep: 0.72, long: 2.1, dorsal: 'flames', marks: 'stripes', fins: 1.6, fin: C.orange },
  knightfin: { body: 'perch', deep: 0.9, dorsal: 'plates', tail: 'fan', fin: C.red },
  squire_swordfish: { body: 'pike', long: 2.5, dorsal: 'sail', tail: 'shark', fins: 1.2 },
  cask_carp: { body: 'bream', deep: 0.92, long: 2, marks: 'stripes', tail: 'fork', fin: C.red },
  big_tipper: { raisedEyes: true, body: 'bream', deep: 0.92, marks: 'scales', tail: 'fan', fins: 1.2, fin: C.green },
  rainbow_wrasse: { body: 'bream', deep: 0.74, long: 2, marks: 'aurora', dorsal: 'sail', fins: 1.4 },
  nightsky_betta: { body: 'bream', deep: 0.74, long: 2, marks: 'spots', tail: 'veil', dorsal: 'sail', fins: 1.5 },
};
const FALLBACK: Build = BUILDS.mudfin!;

/** Marks and back fin of a fish, for the small fish on a pie (tavern/dishParts3d.ts). */
export const fishBuildOf = (id: string): Pick<FishSpec, 'marks' | 'dorsal'> => BUILDS[id] ?? FALLBACK;

/** The body type of a fish (undefined = not a fish). */
export const fishBodyOf = (id: string): FishBody | undefined => BUILDS[id]?.body;

const SHADOW: Readonly<Record<Exclude<FishBody, 'eel'>, { h: number; snout?: 'pointed' | 'flat' }>> = {
  pike: { h: 0.6, snout: 'pointed' }, bream: { h: 0.98 }, catfish: { h: 0.78, snout: 'flat' }, perch: { h: 0.86 }, puffer: { h: 1.25 },
};
/** The numbers of a fish's shadow in the water (game/fishShape.ts), from the same build; undefined = an eel, which has its own S. */
export function fishLookOf(id: string): ShadowLook | undefined {
  const b = BUILDS[id] ?? FALLBACK;
  if (b.body === 'eel') return undefined;
  const s = SHADOW[b.body];
  const tail = b.tail === 'veil' ? 'fan' : (b.tail ?? (b.body === 'catfish' ? 'round' : b.body === 'puffer' ? 'fan' : 'fork'));
  return { len: 1.25, h: s.h * (b.deep ?? 1), tail, ...(s.snout && !b.blunt ? { snout: s.snout } : {}), ...(b.whiskers ? { whiskers: b.whiskers } : {}) };
}

/** Fish id -> its ramp (d back and fins, m body, l belly, a ONE accent). Colours follow fish.json icon.colors. */
export const FISH_CHARMS: Readonly<Record<string, Ramp>> = {
  mudfin: { d: C.walnut, m: C.oak, l: C.sand, a: C.clay },
  reed_minnow: { d: C.forest, m: C.lime, l: C.cream, a: C.green },
  pebble_perch: { d: C.slate, m: C.steel, l: C.silver, a: C.orange },
  silver_dace: { d: C.steel, m: C.silver, l: C.white, a: C.sky },
  pond_loach: { d: C.walnut, m: C.tan, l: C.peach, a: C.oak },
  lantern_carp: { d: C.rust, m: C.orange, l: C.amber, a: C.butter },
  stripe_pike: { d: C.forest, m: C.green, l: C.lime, a: C.butter },
  moss_catfish: { d: C.pine, m: C.forest, l: C.green, a: C.lime },
  copper_trout: { d: C.rust, m: C.clay, l: C.sand, a: C.wine },
  moonscale_eel: { d: C.navy, m: C.sky, l: C.cyan, a: C.white },
  glass_sturgeon: { d: C.sky, m: C.cyan, l: C.silver, a: C.silver },
  old_king_barbel: { d: C.rust, m: C.amber, l: C.butter, a: C.red },
  dune_goby: { d: C.oak, m: C.sand, l: C.cream, a: C.tan },
  sandglass_carp: { d: C.oak, m: C.amber, l: C.sand, a: C.butter },
  bark_chub: { d: C.walnut, m: C.oak, l: C.tan, a: C.green },
  fernback_trout: { d: C.forest, m: C.green, l: C.lime, a: C.butter },
  grotto_blindfish: { d: C.slate, m: C.silver, l: C.peach, a: C.rose },
  flint_bass: { d: C.dusk, m: C.slate, l: C.steel, a: C.silver },
  icebell_minnow: { d: C.sky, m: C.cyan, l: C.white, a: C.navy },
  frostfin_char: { d: C.navy, m: C.sky, l: C.silver, a: C.white },
  drizzle_darter: { d: C.slate, m: C.steel, l: C.silver, a: C.sky },
  glowgill: { d: C.night, m: C.dusk, l: C.slate, a: C.butter },
  // MI-12 New waters
  sunspot_bream: { d: C.rust, m: C.amber, l: C.butter, a: C.orange },
  ember_shiner: { d: C.wine, m: C.red, l: C.orange, a: C.butter },
  mistveil_roach: { d: C.steel, m: C.silver, l: C.white, a: C.orchid },
  clover_tench: { d: C.pine, m: C.forest, l: C.lime, a: C.butter },
  stormwhisker: { d: C.dusk, m: C.slate, l: C.steel, a: C.sky },
  lodestone_gar: { d: C.walnut, m: C.rust, l: C.clay, a: C.steel },
  mirage_koi: { d: C.orange, m: C.white, l: C.cream, a: C.red },
  northlight_char: { d: C.navy, m: C.cyan, l: C.white, a: C.lime },
  // 30 Dec the funny twelve
  pincushion_puffer: { d: C.sky, m: C.cyan, l: C.white, a: C.navy },
  bootfish: { d: C.walnut, m: C.oak, l: C.tan, a: C.cream },
  pearl_angler: { d: C.plum, m: C.orchid, l: C.rose, a: C.white },
  bumble_angelfish: { d: C.amber, m: C.butter, l: C.cream, a: C.night },
  veil_ghostfish: { d: C.cyan, m: C.silver, l: C.white, a: C.cyan },
  dragonfin: { d: C.wine, m: C.red, l: C.cream, a: C.cream },
  knightfin: { d: C.slate, m: C.steel, l: C.silver, a: C.red },
  squire_swordfish: { d: C.navy, m: C.sky, l: C.white, a: C.silver },
  cask_carp: { d: C.walnut, m: C.oak, l: C.tan, a: C.slate },
  big_tipper: { d: C.orange, m: C.amber, l: C.butter, a: C.green },
  rainbow_wrasse: { d: C.red, m: C.amber, l: C.lime, a: C.cyan },
  nightsky_betta: { d: C.night, m: C.navy, l: C.plum, a: C.white },
};

/** Roll of the picture (radians, negative = nose up-left), so a long fish fills the square like the other icons. */
const ROLL: Readonly<Record<FishBody, number>> = { pike: -0.6, bream: -0.3, catfish: -0.36, perch: -0.4, eel: -0.25, puffer: -0.12 };

/** One part: the whole fish with its colours in the corners (`geo` has a colour attribute, so its base colour is white). */
const parts = (b: Build, k: Ramp, bold = false): Part[] => [{ geo: fishBodyGeometry({ ...b, bold, d: k.d, m: k.m, l: k.l, a: k.a ?? k.l }), c: C.white }];

/** Small leaping fish, head to -x, one unit long. The caller owns the geometry. */
export function jumpFishGeometry(id: string) {
  const k = FISH_CHARMS[id] ?? FISH_CHARMS.mudfin!;
  const geo = fishBodyGeometry({ ...(BUILDS[id] ?? FALLBACK), ...k, a: k.a ?? k.l }, true);
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const scale = 1 / (max.x - min.x);
  return geo.center().scale(scale, scale, scale);
}

/** Parts of a fish; unknown ids get the mudfin body in their own ramp. `bold` = the picture version (a dish's icon): a big eye and larger marks. */
export function fishCharmParts(id: string, fallback?: Ramp, bold = false): { parts: Part[]; roll: number } {
  const b = BUILDS[id] ?? FALLBACK;
  return { parts: parts(b, FISH_CHARMS[id] ?? fallback ?? FISH_CHARMS.mudfin!, bold), roll: ROLL[b.body] };
}
