// The colour of a drink in the glass (tavern/pourScene3d.ts). Look only.
import { Color } from 'three';

/** The drink as light falls through the glass: the item's own hue, never the dull brown of its average. */
export function lit(color: string): string {
  const hsl = new Color(color).getHSL({ h: 0, s: 0, l: 0 });
  // Browns are ales: amber in the glass, as on their icon.
  if (hsl.h > 0.02 && hsl.h < 0.1) hsl.h = 0.1;
  return hsl.s < 0.12 ? color : `#${new Color().setHSL(hsl.h, Math.max(0.88, hsl.s), Math.max(0.46, Math.min(0.56, hsl.l))).getHexString()}`;
}
