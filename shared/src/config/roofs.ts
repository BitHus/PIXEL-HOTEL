// THE TOWN'S ROOF COLOURS (owner 29 Dec: 'different colours are fine, but the same kind of tint, equally dark, with a few patterns that come back').
// The ONLY place they are set: four hues of the same lightness (OKLCH L 0.50) and nearly the same strength. Houses, castle, hotel, well, stalls and
// awnings all take them from here (client/src/three/square/roofTone.ts). No purple, no bright red, no straw yellow.
export const ROOF_HUES = {
  /** Slate blue: the castle, chapel and grand houses. */
  slate: '#43668a',
  /** Moss teal: the Grand Hotel and every fourth house. */
  moss: '#3f6e5d',
  /** Fired brick: your tavern, the well and houses. */
  brick: '#8d5044',
  /** Oak brown: barns, workshops, plank roofs. */
  brown: '#7c5c3f',
} as const;
export type RoofHue = keyof typeof ROOF_HUES;

/** Three patterns that come back: rounded tiles (houses), straight shingles (barns, workshops, cottages, the chapel), planks (market stalls). */
export type RoofPattern = 'tiles' | 'shingles' | 'planks';

/** Older roof names (other places still build with them) and the hue each one wears. */
const OLD_NAMES: Readonly<Record<string, RoofHue>> = {
  crimson: 'brick', red: 'brick', rust: 'brick', plum: 'brick', navy: 'slate', dusk: 'slate', shingle: 'brown', thatch: 'brown',
};
export const roofHue = (name: string): RoofHue => (name in ROOF_HUES ? (name as RoofHue) : (OLD_NAMES[name] ?? 'brick'));
