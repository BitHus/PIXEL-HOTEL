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
}

const PLASTERS: readonly PaletteName[] = ['cream', 'skin', 'cream', 'white'];
const SHUTTERS: readonly PaletteName[] = ['forest', 'navy', 'crimson', 'pine', 'plum'];
const BLOOMS: readonly PaletteName[] = ['red', 'butter', 'orchid', 'white', 'orange', 'rose'];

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

/** The look of building `index` of the town data. Neighbours in the data order never share a variant. */
export function facadeLook(b: TownBuilding & { sign?: string }, index: number): FacadeLook {
  const tavern = b.typeId === 'town_tavern';
  const variant: FacadeVariant = tavern ? 'frame' : FACADE_VARIANTS[index % FACADE_VARIANTS.length]!;
  const k = mix(b.col + 1, b.row + 7);
  let shutters = SHUTTERS[k % SHUTTERS.length]!;
  if (shutters === b.roof) shutters = SHUTTERS[(k + 1) % SHUTTERS.length]!;
  // One box under the ground-floor window on most houses, a second (upstairs) on every third; the tavern keeps its lit windows clear.
  const count = tavern ? 0 : k % 4 === 0 ? 0 : index % 3 === 1 ? 2 : 1;
  const boxes: PaletteName[][] = [];
  for (let i = 0; i < count; i++) boxes.push([0, 1, 2].map((j) => BLOOMS[mix(k + i * 3 + j, index + j) % BLOOMS.length]!));
  return {
    variant,
    plaster: tavern ? 'sand' : PLASTERS[k % PLASTERS.length]!,
    shutters,
    boxes,
    sign: !tavern && isSign(b.sign) ? b.sign : null,
    chimney: hasChimney(b, index),
    tavern,
  };
}

/** Every facade's look, in the order of TOWN.buildings. */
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
