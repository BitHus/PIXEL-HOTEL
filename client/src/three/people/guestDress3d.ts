// DOLL POLISH r3 (artist 2 Dec): how a GUEST is dressed in 3D. The shared guestLook (2D, frozen) only knows the few pieces
// that had 2D layer PNGs (short/long hair, a tunic, trousers, two hats), so every 3D guest looked like the same doll. Here the
// 3D doll gets the whole wardrobe (every blocky hair style, townsfolk tops, bottoms, hats and outer pieces) and a COLOUR-CLASH
// rule (owner: "orange hair on tan skin", "white hair on a cream top"): hair vs skin, top vs hair, top vs skin and legs vs top
// must differ by a minimum OKLab distance, else the next colour of the same list is taken. Pure and seeded by the LOOK itself
// (not the guest id), so a regular (guestLook(lookSeed)) always looks the same. The player's own look never comes here.
import { GUEST_LOOK_COLORS, PALETTE, PALETTE_NAMES, seasonAt, seasonForceFrom, type AvatarLook, type PaletteName } from '@pixel-hotel/shared';
import { pageSearch } from '../../api/pageQuery.ts';
import { lookOf, type Dye, type Look } from './look3d.ts';

const many = <T>(xs: readonly T[], n: number): T[] => Array.from({ length: n }, () => xs).flat();
/** Townsfolk wardrobe (clothing.json ids). Weighted by repetition: everyday pieces come up more often.
 *  EI-A1 (owner 7 Dec "rare things must LOOK rare"): NO ultra rare or legendary piece here (the wayfarer cloak and the
 *  flower crown left; guestDress3d.test checks every rank), so what a guest wears never makes a pack piece look common. */
export const GUEST_WARDROBE = {
  hair: ['short', 'long', 'ponytail', 'buzz', 'braids', 'bob', 'curly', 'mohawk', 'spiky', 'top_knot', 'crown_braid', 'pigtails', 'bowl', 'bowl', 'fluffy', 'side_swept'],
  top: ['tunic', 'tunic', 'jerkin', 'vest', 'long_sleeve', 't_shirt', 'hoodie', 'smock', 'striped_shirt', 'kirtle', 'doublet', 'patch_coat', 'poncho', ...many(['roadworn_jerkin', 'roadworn_jerkin', 'marketday_dress', 'sellsword_gambeson'], 3)],
  bottoms: ['trousers', 'trousers', 'trousers', 'breeches', 'skirt', 'skirt', 'bell_skirt', 'baggy', 'shorts', 'overalls', 'patched', ...many(['roadworn_trousers', 'roadworn_trousers', 'feast_hose'], 4)],
  hat: ['straw_hat', 'straw_hat', 'wool_cap', 'feather_cap', 'fisher_hat', 'hood_coif', 'peddler_hat', 'sailor_cap', 'plumed_beret', ...many(['marketday_kerchief', 'tidewatch_hat'], 3)],
  outer: ['belt', 'belt', 'cloak', 'rope_sash', 'coin_purse', ...many(['roadworn_cloak', 'marketday_apron'], 2)],
} as const;
/** About one guest in three wears a hat, one in six an outer piece. */
export const GUEST3D_HAT_CHANCE = 0.34;
export const GUEST3D_OUTER_CHANCE = 0.17;

/** Minimum OKLab distance between two colours that touch on the doll (tuned on Endesga 32: clay on tan = 0.053,
 *  cream on skin = 0.071, silver on sand = 0.142 all clash; walnut hair on tan = 0.245 does not). */
export const CLASH = { hairSkin: 0.15, topHair: 0.13, topSkin: 0.1, legsTop: 0.1 } as const;

function oklab(name: PaletteName): [number, number, number] {
  const h = PALETTE[PALETTE_NAMES.indexOf(name)]!;
  const lin = (i: number): number => {
    const c = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [lin(0), lin(1), lin(2)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Perceptual distance of two palette colours (0 = the same). */
export function colourDistance(a: PaletteName, b: PaletteName): number {
  const x = oklab(a);
  const y = oklab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

const nameOf = (i: number): PaletteName => PALETTE_NAMES[i] ?? 'walnut';

/** The first colour of `list`, starting at `from` and wrapping, that is far enough from every colour in `avoid`. */
function pickApart(list: readonly number[], from: number, avoid: [PaletteName, number][]): number {
  const start = Math.max(0, list.indexOf(from));
  for (let k = 0; k < list.length; k++) {
    const c = list[(start + k) % list.length]!;
    if (avoid.every(([n, min]) => colourDistance(nameOf(c), n) >= min)) return c;
  }
  return from;
}

/** Colours fixed against clashes (palette indices, the AvatarLook way). */
export function unclash(look: AvatarLook): AvatarLook {
  const skin = nameOf(look.skin);
  const hair = pickApart(GUEST_LOOK_COLORS.hair, look.hair, [[skin, CLASH.hairSkin]]);
  const shirt = pickApart(GUEST_LOOK_COLORS.top, look.shirt, [[nameOf(hair), CLASH.topHair], [skin, CLASH.topSkin]]);
  const legs = pickApart(GUEST_LOOK_COLORS.bottoms, look.legs, [[nameOf(shirt), CLASH.legsTop]]);
  return { ...look, hair, shirt, legs };
}

/** A small stable hash of the look (FNV-1a over its fields). */
function lookHash(l: AvatarLook): number {
  const s = [l.skin, l.hair, l.hairStyle, l.top, l.shirt, l.bottoms, l.legs, l.shoes, l.hat ?? ''].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
/** mulberry32 (rendering only: rules keep their own rng). */
function rngOf(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** MIDWINTER LIGHTS: the warm clothes some guests come in while the season is on (existing clothing ids). */
export const WINTER_WARDROBE = {
  // Light pieces on purpose: hat + scarf come on top, and the town's zoomed-out phone window has a triangle cap (squareTris.test.ts).
  top: ['long_sleeve', 'long_sleeve', 'vest', 'hoodie', 'kirtle', 'poncho', 'smock', 'doublet', 'tunic'],
  bottoms: ['trousers', 'trousers', 'trousers', 'skirt', 'skirt', 'patched'],
  hat: ['wool_cap', 'wool_cap', 'woodsman_cap', 'peddler_hat', 'hood_coif', 'feather_cap', 'plumed_beret'],
  outer: ['long_scarf', 'long_scarf', 'long_scarf', 'cloak', 'belt'],
} as const;
/** In the season about this share of guests wears winter clothes (hat, warm top and long bottoms, mostly a scarf or a cloak). */
export const WINTER_GUEST_SHARE = 0.7;
/** True while the season look is on (the same dates and ?season= word as the town's snow). */
export const guestWinter = (nowMs = Date.now()): boolean => seasonAt(nowMs, seasonForceFrom(pageSearch())) !== null;

/** The dressed game look of a guest (still an AvatarLook: palette indices + clothing ids). `winter` (season on) dresses a share of them warmly; off = the normal look, same random draws. */
export function dressGuest(look: AvatarLook, winter = false, share = WINTER_GUEST_SHARE): AvatarLook {
  const r = rngOf(lookHash(look));
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  const out: AvatarLook = {
    ...look,
    hairStyle: pick(GUEST_WARDROBE.hair),
    top: pick(GUEST_WARDROBE.top),
    bottoms: pick(GUEST_WARDROBE.bottoms),
  };
  delete out.hat;
  delete out.outer;
  if (r() < GUEST3D_HAT_CHANCE) out.hat = pick(GUEST_WARDROBE.hat);
  // A cloak over a wayfarer cloak doubles up: only a belt then.
  if (r() < GUEST3D_OUTER_CHANCE) out.outer = out.top === 'wayfarer_cloak' ? 'belt' : pick(GUEST_WARDROBE.outer);
  // Drawn after every normal pick, so switching the season on or off never changes the rest of a guest's look.
  if (winter && r() < share) {
    out.top = pick(WINTER_WARDROBE.top);
    out.bottoms = pick(WINTER_WARDROBE.bottoms);
    out.hat = pick(WINTER_WARDROBE.hat);
    out.outer = out.top === 'wayfarer_cloak' ? 'belt' : pick(WINTER_WARDROBE.outer);
  }
  return unclash(out);
}

/** The 3D look of a guest (HOOK: tavern/guests3d.ts uses this instead of lookOf(g.look)). */
export function guestLook3d(look: AvatarLook, winter = false): Look {
  return { ...dyed(dressGuest(look, winter), look), town: true }; // one of many: the lighter cut (tavernBudget.test.ts)
}

// VISITORS 23 DEC (blind playtest: "they all wear the same red hat"): a hat or outer piece has ONE fixed colour pair (its icon), so every
// wool cap was crimson. The crowd's pieces are dyed: same models, colours from the palette. The ORIGINAL colours are not in these lists:
// they belong to the player's own pieces and to the named regulars (Hob Wicket's red wool cap), who so stand out in the crowd.
export const HAT_DYES: Readonly<Record<string, readonly Dye[]>> = {
  straw_hat: [['tan', 'sand', 'navy'], ['sand', 'cream', 'forest'], ['oak', 'tan', 'cream'], ['sand', 'cream', 'plum'], ['walnut', 'oak', 'gold']],
  wool_cap: [['navy', 'silver'], ['forest', 'cream'], ['gold', 'cream'], ['plum', 'rose'], ['slate', 'white'], ['cream', 'oak'], ['sky', 'white'], ['pine', 'orange']],
  feather_cap: [['navy', 'sky', 'white'], ['walnut', 'oak', 'sky'], ['plum', 'orchid', 'butter'], ['slate', 'silver', 'lime'], ['oak', 'sand', 'forest']],
  fisher_hat: [['oak', 'cream'], ['forest', 'butter'], ['slate', 'orange'], ['cream', 'navy']],
  hood_coif: [['navy', 'night'], ['plum', 'night'], ['walnut', 'outline'], ['slate', 'dusk'], ['oak', 'walnut'], ['cream', 'sand']],
  woodsman_cap: [['forest', 'cream'], ['navy', 'silver'], ['walnut', 'sand'], ['plum', 'cream'], ['slate', 'white'], ['gold', 'walnut']],
  peddler_hat: [['walnut', 'gold'], ['slate', 'silver'], ['forest', 'sand'], ['plum', 'cream']],
  sailor_cap: [['cream', 'forest'], ['silver', 'plum'], ['white', 'walnut']],
  plumed_beret: [['navy', 'gold'], ['forest', 'gold'], ['orchid', 'gold']],
  marketday_kerchief: [['rust', 'cream'], ['sky', 'white'], ['forest', 'butter'], ['plum', 'rose'], ['silver', 'white']],
  tidewatch_hat: [['oak', 'tan'], ['forest', 'green'], ['slate', 'steel'], ['walnut', 'oak']],
  tavern_keeper_hat: [['dusk', 'silver'], ['forest', 'gold'], ['oak', 'cream']],
};
export const OUTER_DYES: Readonly<Record<string, readonly Dye[]>> = {
  long_scarf: [['navy', 'white'], ['forest', 'butter'], ['gold', 'rust'], ['plum', 'cream'], ['sky', 'white'], ['cream', 'walnut'], ['orange', 'cream']],
  roadworn_cloak: [['navy', 'gold'], ['forest', 'gold'], ['walnut', 'gold'], ['plum', 'gold'], ['slate', 'gold']],
  marketday_apron: [['cream', 'white'], ['tan', 'cream'], ['sky', 'white'], ['silver', 'white']],
  cloak: [['navy', 'night'], ['walnut', 'outline'], ['plum', 'night'], ['slate', 'dusk'], ['oak', 'walnut']],
};
/** The main dye stands at least this far from the skin, the top and the other dyed piece. */
export const DYE_APART = 0.1;

function pickDye(list: readonly Dye[] | undefined, roll: number, avoid: readonly PaletteName[]): Dye | undefined {
  if (!list) return undefined;
  const from = Math.floor(roll * list.length);
  const turn = list.map((_, k) => list[(from + k) % list.length]!);
  return turn.find((d) => avoid.every((c) => colourDistance(d[0], c) >= DYE_APART)) ?? turn[0];
}

/** The 3D look of a dressed NPC with its hat and outer piece dyed. `who` (the undressed look) seeds the dye: always the same for one person.
 *  `others` = who stands near by plan (a talking pair, the day's walkers): a hat colour none of them wears goes first. */
export function dyed(dress: AvatarLook, who: AvatarLook, others: readonly Look[] = []): Look {
  const out = lookOf(dress);
  const r = rngOf(lookHash(who) ^ 0x51ab0de5);
  const list = HAT_DYES[out.hat ?? ''] ?? [];
  const fresh = list.filter((d) => !others.some((o) => o.hatDye?.[0] === d[0]));
  const unlike = list.filter((d) => !others.some((o) => o.hat === out.hat && o.hatDye?.[0] === d[0]));
  const hat = pickDye([fresh, unlike, list].find((l) => l.length), r(), [out.skin[1], out.topColor[1]]);
  const outer = pickDye(OUTER_DYES[out.outer ?? ''], r(), [out.topColor[1], ...(hat ? [hat[0]] : [])]);
  if (hat) out.hatDye = hat;
  if (outer) out.outerDye = outer;
  return out;
}

