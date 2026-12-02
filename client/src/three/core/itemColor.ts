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

/** Relative luminance (0..1, sRGB weights on the 0..1 channels) of a '#rrggbb'. */
export function colorLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/** Ground drops must read on any floor (RUN 3D-5 #4: near-black chunks): a colour darker than DROP_MIN_LUM is lifted toward white until it reaches it. */
export const DROP_MIN_LUM = 0.32;

/** `hex` lifted toward white (same hue family) until its luminance is at least `min`; lighter colours come back unchanged. */
export function readableColor(hex: string, min = DROP_MIN_LUM): string {
  const l = colorLuminance(hex);
  if (l >= min) return hex;
  // Mixing with white raises luminance linearly: l + k (1 - l) = min.
  const k = (min - l) / (1 - l);
  const n = Number.parseInt(hex.slice(1, 7), 16);
  const mix = (c: number): number => Math.min(255, Math.ceil(c + (255 - c) * k));
  const out = (mix((n >> 16) & 255) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255);
  return `#${out.toString(16).padStart(6, '0')}`;
}
