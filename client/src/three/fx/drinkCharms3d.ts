// DRINK ICONS R9 (owner 2 + 4 Dec: the beer icon looked 'AI', not in the family, not fully in frame): the drink bag icons are BAKED charms
// like the tools, ores and skill icons (fx/iconBake.ts, e2e/tools/icon-bake.mjs): chunky rounded models, no outline, one top-left light,
// the bake fits each model to its visible box, so every icon is centred with the same margin (iconCharms3d.test.ts checks the PNGs).
// Ramp: d = the vessel's dark (foot, handle), m = the DRINK (the body colour), l = the ONE highlight, a = the foam (white for pale drinks,
// cream for dark ones). The handle sits on the screen's right, the highlight on the lit front-left, so all mugs read the same way.
import { C, ca, co, cy, ic, rb, sp, taper, to, type Part, type Ramp, type Shape, type V3 } from './charmGeo.ts';

/** The bake turns a 'stand' model by -0.12 rad about y; world angle a (x = cos a, z = -sin a): screen right = PI/4, camera = -PI/4. */
const LOCAL = (worldAngle: number): number => worldAngle + 0.12;
const HANDLE = LOCAL(Math.PI / 4 - 0.15);
const LIT = LOCAL(-1.6);
const at = (a: number, r: number, y: number): V3 => [r * Math.cos(a), y, -r * Math.sin(a)];

/** A mug handle: a fat half ring on the screen-right side of a body of radius `r`, centred at height y. */
function mugHandle(r: number, y: number, R: number, t: number, c: string): Part {
  return { geo: to(R, t, Math.PI), c, p: at(HANDLE, r - 0.02, y), r: [0, HANDLE, -Math.PI / 2] };
}

/** Neutral GLASS for every handle, foot and rim (critic R9 round 2: a handle in the drink colour read as painted ceramic). */
const GLASS = C.silver;

/** A foam head (critic R9: no hard band, it must bulge over the rim and join the drink): a cool silver underside ring where it
 *  meets the drink, a wide soft cushion past the rim, three puffs (the big one back-left). The drip is OFF (round 3: a white pill on
 *  the glass read as an AI-style blob, playbook rule 5); the overhang alone joins foam and drink. */
function foamHead(r: number, top: number, c: string, drip = false): Part[] {
  const out: Part[] = [
    { geo: to(r + 0.02, 0.07), c: C.silver, p: [0, top - 0.02, 0], r: [Math.PI / 2, 0, 0] },
    { geo: sp(r + 0.09), c, p: [0, top + 0.07, 0], s: [1, 0.3, 1] },
    { geo: sp(r * 0.56), c, p: [-r * 0.22, top + 0.2, -r * 0.25], s: [1, 0.62, 1] },
    { geo: sp(r * 0.44), c, p: [r * 0.36, top + 0.16, -r * 0.05], s: [1, 0.62, 1] },
    { geo: sp(r * 0.38), c, p: [-r * 0.05, top + 0.15, r * 0.4], s: [1, 0.62, 1] },
  ];
  if (drip) out.push({ geo: ca(0.085, 0.3), c, p: at(LOCAL(-1.15), r + 0.02, top - 0.2) }, { geo: sp(0.11), c, p: at(LOCAL(-1.15), r + 0.03, top - 0.36) });
  return out;
}

/** A vessel: its parts, where cask-tier bands go ([y, body radius there]) and where a drink's mark sits ([x, y, z] on the head). */
interface Vessel {
  readonly parts: Part[];
  readonly bands: readonly (readonly [number, number])[];
  readonly top: V3;
  /** ICONS R11: the band colour when the vessel's own trim is brass (goblet: silver bands, so they do not melt into its brass rim or the dark bowl). */
  readonly band?: string;
}

/** ALE / BEER / STOUT / PORTER (root ale = THE beer, critic pick A): a chunky glass mug, the drink IS the body (a deeper tone in the
 *  bottom third), a glass foot, rim band and fat glass handle, one white highlight down the lit front-left, a foam head with a drip. */
function glassMug(k: Ramp): Vessel {
  const r = 0.5;
  return {
    parts: [
      { geo: cy(r + 0.04, r + 0.06, 0.16, 32), c: GLASS, p: [0, -0.62, 0] },
      { geo: cy(r, r, 0.38, 32), c: k.d, p: [0, -0.35, 0] },
      { geo: cy(r, r, 0.7, 32), c: k.m, p: [0, 0.19, 0] },
      { geo: cy(r + 0.012, r + 0.012, 0.09, 32), c: k.l, p: [0, 0.36, 0] },
      { geo: ca(0.06, 0.5), c: C.white, p: at(LIT, r - 0.025, 0.02), s: [0.5, 1, 1], r: [0, LIT, 0] },
      mugHandle(r, -0.04, 0.34, 0.15, GLASS),
      ...foamHead(r, 0.48, k.a ?? C.white),
    ],
    bands: [[-0.36, r], [0.1, r]],
    top: [0.12, 0.78, 0.18],
  };
}

/** CIDER (24 Dec, owner's sheet): a wooden stave mug, two iron hoops, a square wooden handle. The drink stands brimful over the rim as a
 *  broad ring of its colour, with a small foam cap that leaves it in sight from above. */
function woodMug(k: Ramp): Vessel {
  const top = 0.5;
  const foot = 0.56;
  const rAt = (y: number): number => foot + ((top - foot) * (y + 0.68)) / 1.2;
  const bar = (r: number, y: number, h: number, w: number): Part => ({ geo: rb(w, h, 0.17, 0.05), c: C.walnut, p: at(HANDLE, r, y), r: [0, HANDLE, 0] });
  return {
    parts: [
      { geo: cy(top, foot, 1.2, 12), c: C.oak, p: [0, -0.08, 0] },
      { geo: cy(rAt(-0.34) + 0.03, rAt(-0.52) + 0.03, 0.18, 24), c: C.slate, p: [0, -0.43, 0] },
      { geo: cy(rAt(0.34) + 0.03, rAt(0.16) + 0.03, 0.18, 24), c: C.slate, p: [0, 0.25, 0] },
      { geo: cy(top - 0.02, top + 0.05, 0.16, 24), c: k.m, p: [0, 0.58, 0] },
      { geo: sp(top * 0.6), c: k.a ?? C.white, p: [-0.06, 0.68, -0.06], s: [1, 0.42, 1] },
      { geo: sp(top * 0.34), c: k.a ?? C.white, p: [0.2, 0.68, 0.1], s: [1, 0.5, 1] },
      bar(top + 0.13, 0.25, 0.15, 0.3), bar(top + 0.15, -0.35, 0.15, 0.3), bar(top + 0.27, -0.05, 0.72, 0.15),
    ],
    bands: [[-0.1, rAt(-0.1)], [0.06, rAt(0.06)]],
    top: [0.1, 0.88, 0.16],
  };
}

/** WINE / MEAD: a goblet, brass foot + stem + knop + lower cup (24 Dec, owner's sheet), the drink above it, a brass rim, one highlight. */
function goblet(k: Ramp): Vessel {
  return {
    parts: [
      { geo: cy(0.42, 0.5, 0.12, 32), c: C.amber, p: [0, -0.86, 0] },
      { geo: cy(0.1, 0.14, 0.42, 16), c: C.tan, p: [0, -0.6, 0] },
      { geo: sp(0.16), c: C.butter, p: [0, -0.5, 0], s: [1, 0.7, 1] },
      { geo: sp(0.36), c: C.amber, p: [0, -0.16, 0], s: [1, 0.6, 1] },
      { geo: cy(0.49, 0.36, 0.27, 32), c: C.amber, p: [0, -0.025, 0] },
      { geo: cy(0.68, 0.49, 0.38, 32), c: k.m, p: [0, 0.3, 0] },
      { geo: to(0.68, 0.065), c: C.butter, p: [0, 0.49, 0], r: [Math.PI / 2, 0, 0] },
      { geo: cy(0.64, 0.64, 0.03, 32), c: k.d, p: [0, 0.495, 0] },
      { geo: ca(0.07, 0.2), c: C.white, p: at(LIT, 0.47, 0.12), s: [0.6, 1, 1], r: [0, LIT, 0] },
    ],
    bands: [[-0.08, 0.42], [0.22, 0.56]],
    top: [0.1, 0.56, 0.1],
    band: C.silver,
  };
}

/** TONIC (the bottle drink): a round flask that IS the drink, a cream neck, a walnut cork and foot, one white glint. */
function flask(k: Ramp): Vessel {
  return {
    parts: [
      { geo: cy(0.36, 0.42, 0.12, 32), c: k.d, p: [0, -0.84, 0] },
      { geo: sp(0.66), c: k.m, p: [0, -0.2, 0] },
      { geo: cy(0.2, 0.26, 0.42, 20), c: C.cream, p: [0, 0.6, 0] },
      { geo: to(0.21, 0.05), c: C.tan, p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0] },
      { geo: cy(0.17, 0.14, 0.26, 16), c: k.d, p: [0, 0.94, 0] },
      { geo: sp(0.13), c: k.l, p: at(LIT, 0.55, 0.02), s: [0.6, 1.3, 0.6] },
      { geo: sp(0.1), c: C.white, p: at(LIT + 0.3, 0.5, 0.18) },
    ],
    bands: [[-0.2, 0.665]],
    top: [0.25, 0.1, 0.4],
  };
}

/** OLD HALL MEAD (R4 recipes, ultra rare): a drinking horn on a walnut foot, the only vessel with a curled tail (screen right, where a mug
 *  has its handle); two butter-gold bands and a ruby. The horn hides the drink, so only its surface and foam are the contents. */
function horn(k: Ramp): Vessel {
  const turn: V3 = [0, HANDLE, 0];
  return {
    parts: [
      { geo: taper([[0, 0.62, 0, 0.56], [0, 0.3, 0, 0.5], [0.03, -0.02, 0, 0.42], [0.14, -0.32, 0, 0.33], [0.36, -0.54, 0, 0.25], [0.66, -0.58, 0, 0.18], [0.92, -0.4, 0, 0.12], [1.04, -0.12, 0, 0.07]], 28, 30), c: C.cream, r: turn },
      { geo: cy(0.56, 0.54, 0.2, 32), c: C.butter, p: [0, 0.54, 0] },
      { geo: cy(0.48, 0.48, 0.02, 28), c: C.walnut, p: [0, 0.642, 0] }, // the inside, seen when it is empty
      { geo: cy(0.5, 0.5, 0.04, 28), c: k.m, p: [0, 0.65, 0] },
      { geo: sp(0.11), c: C.butter, p: at(HANDLE, 1.05, -0.06) },
      { geo: sp(0.13), c: C.red, p: at(LOCAL(-Math.PI / 4), 0.55, 0.54) },
      { geo: cy(0.36, 0.46, 0.14, 24), c: C.walnut, p: at(HANDLE, 0.2, -0.94) },
      { geo: cy(0.16, 0.24, 0.24, 16), c: C.oak, p: at(HANDLE, 0.2, -0.78) },
      { geo: sp(0.12), c: C.white, p: at(LIT, 0.45, 0.12), s: [0.4, 1.9, 0.7], r: [0, LIT, 0] },
    ],
    bands: [[-0.12, 0.42], [0.2, 0.49]],
    top: [0.05, 0.74, 0.1],
    band: C.steel,
  };
}

/** Each drink's ONE identity mark on the head (critic R9 round 2: hue alone did not tell briar, pumpkin and pinewarm apart). */
const MARKS: Record<string, (t: V3) => Part[]> = {
  none: () => [],
  berry: ([x, y, z]) => [
    { geo: sp(0.13), c: C.wine, p: [x, y, z] }, { geo: sp(0.12), c: C.red, p: [x + 0.17, y - 0.02, z + 0.08] },
    { geo: sp(0.12), c: C.green, p: [x - 0.08, y + 0.08, z - 0.14], s: [1.4, 0.4, 0.8], r: [0, 0.6, 0.3] },
  ],
  pumpkin: ([x, y, z]) => [
    { geo: sp(0.2), c: C.orange, p: [x, y + 0.02, z], s: [1.15, 0.8, 1.15] },
    { geo: cy(0.035, 0.05, 0.12, 8), c: C.forest, p: [x, y + 0.2, z] },
  ],
  ember: ([x, y, z]) => [
    { geo: sp(0.2), c: C.orange, p: [x, y, z] }, { geo: sp(0.13), c: C.butter, p: [x - 0.05, y + 0.09, z + 0.09] },
  ],
  frost: ([x, y, z]) => [
    { geo: rb(0.28, 0.24, 0.28, 0.05), c: C.cyan, p: [x, y + 0.02, z], r: [0.3, 0.5, 0.2] },
    { geo: sp(0.06), c: C.white, p: [x - 0.08, y + 0.12, z + 0.06] },
  ],
  // ICONS R11: pine, moon and leaf marks ~1.4x (critic R10: they were 2-3 px specks at 32 px)
  pine: ([x, y, z]) => [
    { geo: co(0.24, 0.56, 6), c: C.forest, p: [x - 0.04, y + 0.16, z], r: [0, 0, -0.35] },
    { geo: co(0.2, 0.48, 6), c: C.green, p: [x + 0.2, y + 0.12, z - 0.06], r: [0, 0, 0.45] },
    { geo: sp(0.09), c: C.red, p: [x + 0.06, y + 0.04, z + 0.16] },
  ],
  carrot: ([x, y, z]) => [
    { geo: co(0.09, 0.36, 10), c: C.orange, p: [x, y + 0.02, z], r: [0, 0, 2.6] },
    { geo: sp(0.08), c: C.green, p: [x - 0.12, y + 0.18, z], s: [0.6, 1.3, 0.6] },
  ],
  moon: ([x, y, z]) => [{ geo: to(0.25, 0.11, Math.PI * 1.3), c: C.butter, p: [x, y + 0.1, z + 0.04], r: [0, -0.4, 0.6] }],
  leaf: ([x, y, z]) => [
    { geo: sp(0.3), c: C.lime, p: [x, y + 0.06, z], s: [1.5, 0.4, 0.8], r: [0, 0.4, 0.35] },
    { geo: rb(0.42, 0.035, 0.05, 0.015), c: C.forest, p: [x, y + 0.13, z], r: [0, 0.4, 0.35] },
    { geo: sp(0.1), c: C.butter, p: [x - 0.2, y + 0.1, z + 0.1] },
  ],
  // MI-8 FIELD AND CASK: a barley ear, a butter squash, a plum, an emberroot with an ember on it
  grain: ([x, y, z]) => [
    { geo: sp(0.12), c: C.amber, p: [x, y + 0.12, z], s: [0.7, 1.9, 0.7], r: [0, 0, -0.35] },
    { geo: sp(0.11), c: C.butter, p: [x + 0.2, y + 0.08, z - 0.05], s: [0.7, 1.7, 0.7], r: [0, 0, 0.45] },
  ],
  squash: ([x, y, z]) => [
    { geo: sp(0.17), c: C.tan, p: [x, y + 0.02, z], s: [1.1, 0.9, 1.1] },
    { geo: sp(0.1), c: C.tan, p: [x + 0.17, y + 0.12, z], s: [1.4, 0.9, 0.9], r: [0, 0, 0.5] },
    { geo: sp(0.08), c: C.butter, p: [x - 0.06, y + 0.1, z + 0.08] },
  ],
  plum: ([x, y, z]) => [
    { geo: sp(0.17), c: C.plum, p: [x, y + 0.03, z] }, { geo: sp(0.07), c: C.orchid, p: [x - 0.06, y + 0.12, z + 0.08] },
    { geo: sp(0.12), c: C.green, p: [x + 0.12, y + 0.2, z - 0.06], s: [1.4, 0.4, 0.8], r: [0, 0.6, 0.3] },
  ],
  ember_root: ([x, y, z]) => [
    { geo: sp(0.16), c: C.red, p: [x, y + 0.02, z], s: [1.3, 0.85, 1] },
    { geo: sp(0.09), c: C.butter, p: [x - 0.04, y + 0.13, z + 0.06] },
    { geo: co(0.07, 0.24, 6), c: C.forest, p: [x + 0.12, y + 0.2, z], r: [0, 0, -0.4] },
  ],
  // R4 RECIPES (24 Dec): what you gathered floats on the head
  hop: ([x, y, z]) => [
    { geo: sp(0.2), c: C.lime, p: [x, y + 0.09, z], s: [1, 0.9, 1] },
    { geo: sp(0.14), c: C.green, p: [x, y + 0.26, z], s: [1, 1.1, 1] },
    { geo: sp(0.17), c: C.forest, p: [x - 0.27, y + 0.08, z + 0.02], s: [1.4, 0.4, 0.9], r: [0, 0.3, 0.3] },
  ],
  mint: ([x, y, z]) => [
    { geo: sp(0.25), c: C.green, p: [x - 0.2, y + 0.16, z], s: [1.2, 0.35, 0.75], r: [0, 0.4, -0.5] },
    { geo: sp(0.25), c: C.forest, p: [x + 0.2, y + 0.16, z], s: [1.2, 0.35, 0.75], r: [0, -0.4, 0.5] },
    { geo: sp(0.17), c: C.green, p: [x, y + 0.32, z], s: [0.6, 1.3, 0.6] },
    { geo: cy(0.15, 0.15, 0.07, 14), c: C.orange, p: [x + 0.05, y, z + 0.26], r: [0.9, 0, -0.3] },
  ],
  kelp: ([x, y, z]) => [
    { geo: taper([[x - 0.1, y - 0.05, z, 0.1], [x - 0.24, y + 0.14, z, 0.12], [x - 0.04, y + 0.28, z, 0.11], [x - 0.16, y + 0.46, z, 0.05]], 16, 8), c: C.green },
    { geo: sp(0.13), c: C.lime, p: [x + 0.22, y + 0.12, z + 0.04], s: [0.7, 1.9, 0.6], r: [0, 0, -0.45] },
  ],
  coal: ([x, y, z]) => [
    { geo: ic(0.24), c: C.black, p: [x, y + 0.06, z], r: [0.3, 0.5, 0], flat: true },
    { geo: ic(0.14), c: C.orange, p: [x - 0.1, y + 0.17, z + 0.1], r: [0.9, 0.2, 0], flat: true },
    { geo: ic(0.13), c: C.slate, p: [x + 0.26, y, z + 0.06], flat: true },
  ],
  comb: ([x, y, z]) => [
    { geo: cy(0.2, 0.2, 0.15, 6), c: C.orange, p: [x - 0.08, y + 0.2, z], r: [Math.PI / 2 - 0.3, 0, -0.785] },
    { geo: cy(0.13, 0.13, 0.17, 6), c: C.butter, p: [x - 0.08, y + 0.2, z], r: [Math.PI / 2 - 0.3, 0, -0.785] },
  ],
  bramble: ([x, y, z]) => [
    { geo: sp(0.16), c: C.wine, p: [x + 0.12, y + 0.03, z + 0.06] },
    { geo: sp(0.13), c: C.red, p: [x + 0.14, y + 0.17, z + 0.04] },
    { geo: sp(0.17), c: C.lime, p: [x - 0.2, y + 0.06, z], s: [1, 0.8, 1] },
    { geo: sp(0.12), c: C.green, p: [x - 0.2, y + 0.2, z], s: [1, 1.1, 1] },
  ],
  gravecap: ([x, y, z]) => [
    { geo: sp(0.1), c: C.white, p: [x - 0.04, y + 0.08, z], s: [0.8, 1.5, 0.8] },
    { geo: sp(0.23), c: C.sky, p: [x - 0.04, y + 0.24, z], s: [1, 0.6, 1] },
    { geo: sp(0.12), c: C.sky, p: [x + 0.26, y + 0.12, z + 0.04], s: [1, 0.7, 1] },
  ],
  royal: ([x, y, z]) => [
    { geo: cy(0.23, 0.19, 0.15, 20), c: C.butter, p: [x, y + 0.08, z] },
    ...[0, 1, 2, 3].map((i): Part => ({ geo: co(0.09, 0.2, 5), c: C.butter, p: [x + 0.18 * Math.cos(i * 1.571), y + 0.23, z - 0.18 * Math.sin(i * 1.571)] })),
    { geo: sp(0.11), c: C.orchid, p: [x, y + 0.2, z] },
  ],
};

/** Cask tiers (aged / vintage / reserve, ui/itemIcon.ts caskIconUrl): aged = ONE brass band, vintage = two, reserve = two + a red wax seal. */
export type DrinkTier = 'fresh' | 'aged' | 'vintage' | 'reserve';
function withTier(v: Vessel, tier: DrinkTier, k: Ramp, mark: string): Part[] {
  return [...v.parts, ...MARKS[mark]!(v.top), ...tierParts(v, tier, k)];
}
function tierParts(v: Vessel, tier: DrinkTier, k: Ramp): Part[] {
  // brass on the drink; on a drink that is itself gold-bright (ale, mead, cider) the band is dark walnut so it still shows
  const band = v.band ?? ([C.amber, C.butter, C.orange].includes(k.m as never) ? C.walnut : C.amber);
  const out: Part[] = [];
  if (tier === 'fresh') return out;
  const bands = tier === 'aged' ? v.bands.slice(0, 1) : v.bands.length > 1 ? v.bands : [v.bands[0]!, [v.bands[0]![0] + 0.2, v.bands[0]![1]] as const];
  // ICONS R11: bands 0.065 -> 0.09 thick so 1 vs 2 reads at 32 px
  for (const [y, r] of bands) out.push({ geo: to(r + 0.015, v.band ? 0.12 : 0.09), c: band, p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  if (tier === 'reserve') {
    const [y, r] = bands[0]!;
    const a = LOCAL(-Math.PI / 4 - 0.1);
    // ICONS R11 (critic): the seal ~1.35x so reserve reads apart from vintage at 32 px
    out.push({ geo: sp(0.28), c: C.wine, p: at(a, r + 0.04, y + 0.14), s: [0.45, 1, 1], r: [0, a, 0] });
    out.push({ geo: sp(0.1), c: C.red, p: at(a, r + 0.11, y + 0.17) });
  }
  return out;
}

const VESSELS: Record<string, (k: Ramp) => Vessel> = { glass: glassMug, pint: woodMug, goblet, flask, horn };

/** SAME-MODEL RULE (owner 4 Dec): the local angle of the mug handle (tavern/carryModels3d.ts turns the model so it points +x). */
export const DRINK_HANDLE_ANGLE = HANDLE;
/** The same parts as the bag icon, split: the vessel (glass, drink, foam), the drink's mark and the cask-tier bands and seal. */
export function drinkCharmLayers(vessel: string, mark: string, tier: DrinkTier, k: Ramp): { vessel: Part[]; mark: Part[]; tier: Part[] } {
  const v = (VESSELS[vessel] ?? glassMug)(k);
  return { vessel: v.parts, mark: (MARKS[mark] ?? MARKS.none!)(v.top), tier: tierParts(v, tier, k) };
}
export const DRINK_VESSELS: readonly string[] = Object.keys(VESSELS);
export const DRINK_MARKS: readonly string[] = Object.keys(MARKS);
export const DRINK_TIERS: readonly DrinkTier[] = ['fresh', 'aged', 'vintage', 'reserve'];

/** The shape id of a vessel + mark + tier: dr_<vessel>[_<mark>][_<tier>] ('none' and 'fresh' are left out). */
export const drinkShapeId = (vessel: string, mark: string, tier: DrinkTier): string =>
  `dr_${vessel}${mark === 'none' ? '' : `_${mark}`}${tier === 'fresh' ? '' : `_${tier}`}`;

/** Every vessel x mark x tier shape. */
export const DRINK_SHAPES: Record<string, Shape> = {};
for (const [name, make] of Object.entries(VESSELS)) {
  for (const mark of DRINK_MARKS) {
    for (const tier of DRINK_TIERS) DRINK_SHAPES[drinkShapeId(name, mark, tier)] = { pose: 'stand', parts: (k) => withTier(make(k), tier, k, mark) };
  }
}
