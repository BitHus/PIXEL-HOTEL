// TM2 TOWN LOOK PASS (docs/PLAN-TOWN-MAP.md 5): which look every house facade of the town wears and which banner hangs on a lamp post.
// Pure picks from the town data (stalls.json square.town.buildings) and the festival data (squareFestivals.json banner): no time, no rng.
// Looks only: nothing here sells, pays, stores or blocks. The 3D pieces are client/src/three/square/townHouses3d.ts and squareWorld3d.ts.
import type { PaletteName } from './palette.ts';
import { TOWN, type TownBuilding } from './square.ts';
import type { SquareFestival } from './squareFestival.ts';

/** The three timber-frame fronts: 'frame' = posts and beams (the TM1 look), 'braced' = diagonal braces under a jettied upper floor,
 * 'stone' = a stone ground floor under close-set posts. */
export type FacadeVariant = 'frame' | 'braced' | 'stone';
export const FACADE_VARIANTS: readonly FacadeVariant[] = ['frame', 'braced', 'stone'];

/** The hanging shop signs (original little emblems built from boxes). */
export type ShopSign = 'barrel' | 'loaf' | 'candle' | 'cloth' | 'ink';
export const SHOP_SIGNS: readonly ShopSign[] = ['barrel', 'loaf', 'candle', 'cloth', 'ink'];

export interface FacadeLook {
  variant: FacadeVariant;
  /** The plaster between the timbers. */
  plaster: PaletteName;
  /** Shutter paint (never the roof's colour). */
  shutters: PaletteName;
  /** Window boxes: the blooms of each box, left to right (0 to 2 boxes of 3 blooms). */
  boxes: PaletteName[][];
  /** A hanging shop sign, or null. */
  sign: ShopSign | null;
  /** A chimney stands on the roof (the smoke rises from it). */
  chimney: boolean;
  /** YOUR TAVERN: lit windows, the half-open door, its own sign. */
  tavern: boolean;
  /** TM7 (docs/PLAN-TOWN-CITY.md 5): the roof's two tile tones (courses alternate) and its ridge. */
  tiles: [PaletteName, PaletteName];
  ridge: PaletteName;
  /** TM7: every upper floor steps out over the street. */
  jetty: boolean;
  /** TM7: dormers on the street slope (0 to 2; none on a gable-front house or a one-floor one). */
  dormers: number;
  /** TM7: a small wooden balcony with a flower box on the top floor. */
  balcony: boolean;
  /** TM7: a lean-to shed against one side. */
  shed: boolean;
  /** HOUSE LOOK v2 (owner 4 Dec: 'more colour variety, warm harmony'): a wash mixed into the plaster (a pale pink, yellow, ochre, sky or
   * sage limewash), or null for the plain plaster. */
  wash: PaletteName | null;
  /** HOUSE LOOK v2: the colour of the beams and posts (dark walnut, near-black Tudor timber or light oak). */
  timber: PaletteName;
  /** HOUSE LOOK v2: what the ground floor is built of: plaster between timbers, red BRICK, or STONE (the stone variant, the landmarks). */
  base: 'plaster' | 'brick' | 'stone';
  /** HOUSE LOOK v2: the chimney's build (only drawn when chimney is true); townLook chimneyKind. */
  chimneyKind: ChimneyKind;
  /** HOUSE LOOK v2: a striped cloth awning over the ground-floor window ([stripe, stripe]), or null. Shops always have one. */
  awning: [PaletteName, PaletteName] | null;
  /** HOUSE LOOK v2: a little pent roof over the door. */
  hood: boolean;
  /** HOUSE LOOK v2: a TOWN LANDMARK (taller, with its own crown), or null. */
  landmark: Landmark | null;
}

/** The chimney builds: brick with two pots, a squat stone stack with a slab cap, a tall narrow clay flue. */
export type ChimneyKind = 'brick' | 'stone' | 'tall';
export const CHIMNEY_KINDS: readonly ChimneyKind[] = ['brick', 'stone', 'tall'];

/** The town's LANDMARKS (owner 4 Dec): the town hall (a clock gable and a bell turret on the ridge), the bell tower (a belfry rising over
 * the roof) and the guild house (a cross gable with a crest and banners). Picked by the house's name in the town data. */
export type Landmark = 'hall' | 'tower' | 'guild';
export const TOWN_LANDMARKS: Readonly<Record<string, Landmark>> = { 'Weigh house': 'hall', 'Watch house': 'tower', "Dyers' hall": 'guild' };

const PLASTERS: readonly PaletteName[] = ['cream', 'skin', 'cream', 'white', 'sand', 'cream'];
/** Limewashes mixed into the plaster (a third of the way): warm pastels, now and then a cool one; null = plain. */
const WASHES: readonly (PaletteName | null)[] = [null, 'rose', 'butter', null, 'sand', 'sky', null, 'lime', 'orange'];
const TIMBERS: readonly PaletteName[] = ['walnut', 'walnut', 'outline', 'oak'];
const AWNINGS: readonly [PaletteName, PaletteName][] = [['crimson', 'cream'], ['forest', 'cream'], ['navy', 'cream'], ['plum', 'butter'], ['orange', 'cream'], ['pine', 'sand']];
const SHUTTERS: readonly PaletteName[] = ['forest', 'navy', 'crimson', 'pine', 'plum'];
const BLOOMS: readonly PaletteName[] = ['red', 'butter', 'orchid', 'white', 'orange', 'rose'];
/** The roof tile kinds of the town: a tile colour, its second course tone and the ridge. Unknown names tile in their own colour. */
export const ROOF_TILES: Readonly<Record<string, { tiles: [PaletteName, PaletteName]; ridge: PaletteName }>> = {
  crimson: { tiles: ['crimson', 'red'], ridge: 'plum' },
  red: { tiles: ['red', 'rust'], ridge: 'crimson' },
  rust: { tiles: ['rust', 'clay'], ridge: 'walnut' },
  // 21 Dec brand: your tavern's plum roof (title, land, square, map).
  plum: { tiles: ['plum', 'night'], ridge: 'outline' },
  slate: { tiles: ['slate', 'steel'], ridge: 'night' },
  // TM10 critic pass (roofs were all red tile or slate): straw THATCH on barns and stables, brown wood SHINGLES on sheds and
  // workshops, dark blue-grey DUSK slate on the watch and gate houses.
  thatch: { tiles: ['sand', 'tan'], ridge: 'oak' },
  shingle: { tiles: ['walnut', 'oak'], ridge: 'outline' },
  dusk: { tiles: ['dusk', 'slate'], ridge: 'night' },
  // 24 Dec: the corner shop's blue tiles (the market stalls sheet).
  navy: { tiles: ['navy', 'sky'], ridge: 'oak' },
};
/** The colour of the few odd (weathered) tiles on a roof of these two tones. */
export function roofOddTile(tiles: readonly [PaletteName, PaletteName]): PaletteName {
  return tiles[0] === 'slate' || tiles[0] === 'dusk' ? 'navy' : tiles[0] === 'sand' ? 'oak' : tiles[0] === 'walnut' ? 'tan' : 'clay';
}

/** A small whole-number hash of two numbers (stable, no rng). */
const mix = (a: number, b: number): number => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) % 9973;
};

const isSign = (s: unknown): s is ShopSign => typeof s === 'string' && (SHOP_SIGNS as readonly string[]).includes(s);

/** True when building `index` carries a chimney: every other house of the data order, and always the tavern (TM1 had 4; the smoke
 * of TM2 wants a town that looks lived in). Shared with the smoke (townHouses3d.ts townChimneys). */
export const hasChimney = (b: TownBuilding, index: number): boolean => b.typeId === 'town_tavern' || index % 2 === 0;

/** The chimney build of a house (stable, from its place): the tavern's is stone (24 Dec, the tavern sheet). Shared with the smoke (the tall flue stands higher). */
export function chimneyKind(b: TownBuilding): ChimneyKind {
  return b.typeId === 'town_tavern' ? 'stone' : CHIMNEY_KINDS[mix(b.col + 3, b.row + b.floors) % CHIMNEY_KINDS.length]!;
}

/** A house's place in its block (data order): neighbours of a block never share a facade variant. */
function blockRank(b: TownBuilding, index: number): number {
  let n = 0;
  for (let i = 0; i < index; i++) if (TOWN.buildings[i]?.block === b.block) n++;
  return TOWN.buildings[index] === b || TOWN.buildings[index]?.name === b.name ? n : index;
}

/** The look of building `index` of the town data. Neighbours in a block never share a variant. */
export function facadeLook(b: TownBuilding, index: number): FacadeLook {
  const tavern = b.typeId === 'town_tavern';
  const variant: FacadeVariant = tavern ? 'frame' : FACADE_VARIANTS[blockRank(b, index) % FACADE_VARIANTS.length]!;
  const k = mix(b.col + 1, b.row + 7);
  let shutters = SHUTTERS[k % SHUTTERS.length]!;
  if (shutters === b.roof) shutters = SHUTTERS[(k + 1) % SHUTTERS.length]!;
  // One box under the ground-floor window on most houses, a second (upstairs) on every third; the tavern keeps its lit windows clear.
  const count = tavern ? 0 : k % 4 === 0 ? 0 : index % 3 === 1 && b.floors > 1 ? 2 : 1;
  const boxes: PaletteName[][] = [];
  for (let i = 0; i < count; i++) boxes.push([0, 1, 2].map((j) => BLOOMS[mix(k + i * 3 + j, index + j) % BLOOMS.length]!));
  const roof = ROOF_TILES[b.roof] ?? { tiles: [b.roof as PaletteName, b.roof as PaletteName] as [PaletteName, PaletteName], ridge: 'walnut' as PaletteName };
  const extras = b.extras ?? [];
  const upper = b.floors > 1;
  return {
    variant,
    plaster: tavern ? 'cream' : PLASTERS[k % PLASTERS.length]!,
    shutters,
    boxes,
    sign: !tavern && isSign(b.sign) ? b.sign : null,
    chimney: hasChimney(b, index),
    tavern,
    tiles: roof.tiles,
    ridge: roof.ridge,
    jetty: !tavern && upper && (extras.includes('jetty') || variant === 'braced'),
    dormers: tavern ? 0 : extras.includes('dormer') && !b.gable ? (b.w >= 5 || (b.front !== 'down' && b.front !== 'up' && b.d >= 5) ? 2 : 1) : 0,
    balcony: !tavern && upper && extras.includes('balcony'),
    shed: extras.includes('shed'),
    ...lookV2(b, index, k, variant, tavern),
  };
}

/** HOUSE LOOK v2 (owner 4 Dec): wash, timber, ground-floor build, chimney build, awning, door hood, landmark. */
function lookV2(b: TownBuilding, index: number, k: number, variant: FacadeVariant, tavern: boolean): Pick<FacadeLook, 'wash' | 'timber' | 'base' | 'chimneyKind' | 'awning' | 'hood' | 'landmark'> {
  const landmark = TOWN_LANDMARKS[b.name] ?? null;
  const h = mix(b.col + 11, b.row + 5);
  const plaster = PLASTERS[k % PLASTERS.length]!;
  // A white house wears near-black Tudor timbers half the time; the tavern keeps its walnut.
  const timber: PaletteName = tavern ? 'walnut' : plaster === 'white' && h % 2 === 0 ? 'outline' : TIMBERS[h % TIMBERS.length]!;
  const base = variant === 'stone' || landmark ? 'stone' : !tavern && h % 5 === 1 ? 'brick' : 'plaster';
  const shop = !tavern && isSign(b.sign);
  return {
    wash: tavern || landmark ? null : WASHES[(h >> 2) % WASHES.length]!,
    timber,
    base,
    chimneyKind: chimneyKind(b),
    awning: tavern ? null : shop || h % 7 === 3 ? AWNINGS[(index + h) % AWNINGS.length]! : null,
    hood: !tavern && !landmark && h % 3 !== 0,
    landmark,
  };
}

/** Every house's look, in the order of TOWN.buildings. */
export const townFacades = (): FacadeLook[] => TOWN.buildings.map((b, i) => facadeLook(b, i));

export interface LampBanner {
  cloth: PaletteName;
  band: PaletteName;
  emblem: PaletteName;
  /** 'crest' = a small square crest (the plain town), 'flake' = a snow cross (a festival with snow). */
  mark: 'crest' | 'flake';
}

const PLAIN_CLOTH: readonly PaletteName[] = ['crimson', 'navy', 'forest'];

/** The banner of ring-road lamp post `i` (in the order the square data lists them): the plain town cycles three cloths with a gold band;
 * a festival with banner data (squareFestivals.json) hangs its own cloths in turn. */
export function lampBanner(festival: Pick<SquareFestival, 'banner' | 'snow'> | null, i: number): LampBanner {
  const n = Math.abs(Math.trunc(i));
  const fb = festival?.banner;
  if (fb && fb.cloth.length > 0) return { cloth: fb.cloth[n % fb.cloth.length]!, band: fb.band, emblem: fb.emblem, mark: festival?.snow ? 'flake' : 'crest' };
  return { cloth: PLAIN_CLOTH[n % PLAIN_CLOTH.length]!, band: 'gold', emblem: 'butter', mark: 'crest' };
}

/** SQ5 YOUR TAVERN'S FRONT: the longest name the plaque shows (an inn name is at most 16 + "'s Tavern" = 25 letters). */
export const TAVERN_PLAQUE_MAX = 26;
/** How much bigger the tavern's chimney smoke is than a house's (puff size; the plume also rises this much higher, at most 1.4x). */
export const TAVERN_SMOKE_SCALE = 1.6;

export interface TavernFrontWords {
  /** The name plaque over the door. */
  plaque: string;
  /** The small board under the barrel sign: the tavern's own OPEN / CLOSED sign, mirrored (looks only). */
  board: 'OPEN' | 'CLOSED';
  /** The colour band under the board's word: green when open, red when closed. */
  band: PaletteName;
}

/** SQ5: the words on your tavern's front from SquareView.tavern (pure). An empty name reads "Your Tavern"; a long one is cut at a word. */
export function tavernFrontWords(t: { name: string; open: boolean } | null | undefined): TavernFrontWords {
  let name = (t?.name ?? '').replace(/\s+/g, ' ').trim();
  if (name.length === 0) name = 'Your Tavern';
  if (name.length > TAVERN_PLAQUE_MAX) {
    const cut = name.slice(0, TAVERN_PLAQUE_MAX);
    const sp = cut.lastIndexOf(' ');
    name = (sp >= 8 ? cut.slice(0, sp) : cut).trim();
  }
  const open = t?.open !== false;
  return { plaque: name, board: open ? 'OPEN' : 'CLOSED', band: open ? 'green' : 'red' };
}
