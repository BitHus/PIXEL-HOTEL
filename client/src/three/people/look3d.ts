// 3D: a game AvatarLook (palette indices, clothing ids) as the look of the 3D figure (pure): the UNCHANGED clothing ids per
// slot plus 4-colour ramps (light, base, shade, deep) from shared/data/ramps.json, all Endesga 32 names.
import { getClothing, PALETTE_NAMES, rampFor, UNDERCLOTHES, wornSet, type AvatarLook, type PaletteName } from '@pixel-hotel/shared';

export type Ramp4 = readonly [PaletteName, PaletteName, PaletteName, PaletteName];

/** The colours of one dyed NPC piece: main, trim and (straw hat band, feather) an accent. */
export type Dye = readonly [PaletteName, PaletteName, PaletteName?];

/** A held item drawn in the right hand (the tray is the own avatar's, see ownAvatar.ts). */
export const HELD_IDS = ['mug', 'plate', 'lute', 'pickaxe', 'axe', 'shovel', 'rod', 'sword', 'lantern', 'broom', 'ladle', 'can', 'helmet', 'knitting', 'bucket', 'bucket_full', 'fight_sword', 'fight_sword_copper', 'fight_sword_iron', 'fight_sword_mithril', 'pickaxe_copper', 'pickaxe_iron', 'pickaxe_steel', 'rod_copper', 'rod_mithril', 'rod_merrow', 'rod_star', 'axe_copper', 'axe_iron', 'axe_steel', 'shovel_copper', 'shovel_steel', 'pickaxe_lite', 'axe_lite', 'rod_lite', 'ladle_lite', 'lantern_lite', 'hammer', 'net',
  // WEAPONS IN THE HAND: 'fight_' + the id in shared/data/weapons.json (fx/weaponParts.ts)
  'fight_tavern_sword', 'fight_woodland_axe', 'fight_oak_cudgel', 'fight_boar_spear', 'fight_harbour_cutlass', 'fight_bearded_axe', 'fight_flanged_mace', 'fight_winged_spear', 'fight_thorn_mace', 'fight_gravemoon_axe'] as const;
export type HeldId = (typeof HELD_IDS)[number];

export interface Look {
  skin: Ramp4;
  hair: Ramp4;
  /** Clothing ids (shared/data/clothing.json) or 3D role-only ids (people/roles3d.ts ROLE_ONLY). */
  hairStyle: string;
  top: string;
  topColor: Ramp4;
  bottoms: string;
  legsColor: Ramp4;
  shoes: Ramp4;
  hat?: string;
  outer?: string;
  /** VISITORS 23 DEC, NPCs only: this piece dyed (main, trim, optional accent) instead of its icon colours. A player's piece never has it. */
  hatDye?: Dye;
  outerDye?: Dye;
  /** EI-R2 new slots (clothing ids): back, LEFT hand, face, a shoe piece (shoesStyle; `shoes` above stays the boot colour ramp). */
  back?: string;
  hand?: string;
  face?: string;
  shoesStyle?: string;
  /** EI-R2: a whole outfit set is worn (clothingSets.ts wornSet): the looks-only extra in this colour. */
  setColor?: PaletteName;
  /** A waist apron over the clothes (the waiter), unless an outer piece is worn. */
  apron?: boolean;
  held?: HeldId;
  /** DOLL 24 DEC, NPCs only: a doll of the town (many on screen, seen small): its clothes are cut a little coarser (blocky/figure.ts
   *  TOWN_LEAN). Same shapes, colours and patterns; the player, other players and tavern guests never have it. */
  town?: boolean;
}

/** Light-to-deep fallbacks for names that ramps.json has no row for (still Endesga 32 only). */
const EXTRA: Partial<Record<PaletteName, Ramp4>> = {
  red: ['rose', 'red', 'crimson', 'walnut'],
  lime: ['butter', 'lime', 'green', 'forest'],
  butter: ['white', 'butter', 'gold', 'orange'],
  sky: ['cyan', 'sky', 'navy', 'dusk'],
  cyan: ['white', 'cyan', 'sky', 'navy'],
  white: ['white', 'white', 'silver', 'steel'],
  steel: ['silver', 'steel', 'slate', 'dusk'],
  magenta: ['rose', 'magenta', 'plum', 'night'],
  orchid: ['rose', 'orchid', 'plum', 'night'],
  rose: ['cream', 'rose', 'orchid', 'plum'],
};

export function ramp4(name: PaletteName): Ramp4 {
  return (rampFor(name) as Ramp4 | null) ?? EXTRA[name] ?? [name, name, 'walnut', 'outline'];
}

const named = (i: number, fallback: PaletteName): PaletteName => PALETTE_NAMES[i] ?? fallback;

/** EI-R1 (SAVE 55): an EMPTY top or bottoms (UNDERCLOTHES) = the bound linen underclothes (blocky clothes.ts 'linen'); only a
 *  missing field (very old data) falls back to the t-shirt / trousers. */
export const LINEN = 'linen';
const wornOr = (id: string | undefined, fallback: string): string => (id === UNDERCLOTHES ? LINEN : id || fallback);

/** The 3D look of a game look; `apron` = the waiter's waist apron. Unknown ids are kept: the part tables warn about them. */
export function lookOf(look: AvatarLook, apron = false): Look {
  const out: Look = {
    skin: ramp4(named(look.skin, 'skin')),
    hair: ramp4(named(look.hair, 'walnut')),
    hairStyle: look.hairStyle || 'short',
    top: wornOr(look.top, 't_shirt'),
    topColor: ramp4(named(look.shirt, 'forest')),
    bottoms: wornOr(look.bottoms, 'trousers'),
    legsColor: ramp4(named(look.legs, 'dusk')),
    shoes: ramp4(named(look.shoes, 'walnut')),
    apron,
  };
  if (look.hat) out.hat = look.hat;
  if (look.outer) out.outer = look.outer;
  if (look.back) out.back = look.back;
  if (look.hand) out.hand = look.hand;
  if (look.face) out.face = look.face;
  if (look.shoesStyle) out.shoesStyle = look.shoesStyle;
  const set = wornSet(look);
  if (set) out.setColor = set.color;
  return out;
}

/** The fixed two colours of a clothing piece (its icon colours), for hats and outer pieces. */
export function fixedColors(id: string, fallback: [PaletteName, PaletteName]): [PaletteName, PaletteName] {
  const c = getClothing(id)?.icon?.colors as PaletteName[] | undefined;
  return c && c.length >= 2 ? [c[0]!, c[1]!] : fallback;
}

/** A stable cache key of a look (identical looks share one baked geometry). */
export function lookKey(l: Look): string {
  return [l.skin.join('.'), l.hair.join('.'), l.hairStyle, l.top, l.topColor.join('.'), l.bottoms, l.legsColor.join('.'), l.shoes.join('.'), l.hat ?? '', l.outer ?? '', l.apron ? 'A' : '', l.back ?? '', l.hand ?? '', l.face ?? '', l.shoesStyle ?? '', l.setColor ?? '', l.hatDye?.join('.') ?? '', l.outerDye?.join('.') ?? '', l.town ? 'T' : ''].join('|');
}
