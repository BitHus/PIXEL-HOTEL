// The 3D colour of a stackable item. The data field `color` is a PALETTE INDEX (as in 2D: PALETTE[color]), never an RGB number. Blocks, seeds and a few
// others carry 0 (rust) as "not set": they take the first colour of their icon instead. Every 3D model coloured by an item goes through here.
import { PALETTE, getMaterialType, isMaterialId, paletteColor } from '@pixel-hotel/shared';

/** The '#rrggbb' of an item, or `fallback` for an id the client does not know. */
export function itemColor(id: string, fallback: string = paletteColor('tan')): string {
  if (!isMaterialId(id)) return fallback;
  const m = getMaterialType(id);
  const own = m.color > 0 ? PALETTE[m.color] : undefined;
  if (own) return own;
  const first = m.icon.colors[0];
  return first ? paletteColor(first) : fallback;
}
