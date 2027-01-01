// M1 22 DEC (vault 'Mijn opnieuw', package M1): the four DEPTH BANDS of the mine as looks, pure (no three.js, tested). Each band is its own
// place: wall and floor stone, the mist the rock mass sinks into, the light, the host rock of the nodes, what sits in the walls and what
// grows. The depths follow the lift stops and the shared deep bands (config MINE_DEEP_BANDS: marble 4-6, quartz 7-8, obsidian 9+).
// Look only: no rule reads this. Palette names only (a mist colour is a mix of two).
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import type { DressKind, DressPiece } from './caveDress.ts';

export type MineBandId = 'earth' | 'marble' | 'quartz' | 'obsidian' | 'hollow';

export interface MineBandLook {
  id: MineBandId;
  from: number;
  to: number;
  /** The stone of the wall and the rock round the cave: two palette colours and the share of the second. */
  rock: [PaletteName, PaletteName, number];
  /** The dark between the boulders. */
  crevice: [PaletteName, PaletteName, number];
  /** What lies on the rock and its colour (25 DEC; 29 DEC the calm ring: a crystal or a lamp here and there, no spires, beams or carts). */
  prop: { kinds: ('spire' | 'beams' | 'cart' | 'lamp' | 'crystal')[]; accent: PaletteName };
  floor: { base: PaletteName; dark: PaletteName; light: PaletteName };
  /** The mist: two palette colours and the share of the second. Never black. */
  mist: [PaletteName, PaletteName, number];
  sky: PaletteName;
  ground: PaletteName;
  hemi: number;
  /** The avatar's lantern and its pool on the floor. */
  lantern: PaletteName;
  pool: PaletteName;
  /** The rock under stone and ore nodes. */
  host: { base: PaletteName; light: PaletteName; dark: PaletteName };
  decor: 'timber' | 'marble' | 'crystal' | 'shard';
}

const EARTH: Omit<MineBandLook, 'id' | 'from' | 'to'> = {
  rock: ['slate', 'tan', 0.5],
  crevice: ['night', 'walnut', 0.35],
  prop: { kinds: ['crystal', 'crystal', 'lamp'], accent: 'sky' },
  // 23 Dec (manager's look check): a dark cool floor under the warm walls; ore and finds stand out on it.
  floor: { base: 'dusk', dark: 'night', light: 'slate' },
  mist: ['night', 'plum', 0.3],
  sky: 'silver',
  ground: 'slate',
  hemi: 1.15,
  lantern: 'cream',
  pool: 'steel',
  host: { base: 'tan', light: 'cream', dark: 'oak' },
  decor: 'timber',
};

export const MINE_BAND_LOOKS: readonly MineBandLook[] = [
  { ...EARTH, id: 'earth', from: 1, to: 3 },
  {
    id: 'marble', from: 4, to: 6,
    rock: ['slate', 'steel', 0.4],
    crevice: ['night', 'dusk', 0.2],
    prop: { kinds: ['crystal', 'crystal', 'lamp'], accent: 'silver' },
    floor: { base: 'dusk', dark: 'night', light: 'slate' },
    mist: ['night', 'dusk', 0.45],
    sky: 'silver',
    ground: 'dusk',
    hemi: 0.9,
    lantern: 'silver',
    pool: 'steel',
    host: { base: 'slate', light: 'silver', dark: 'dusk' },
    decor: 'marble',
  },
  {
    id: 'quartz', from: 7, to: 8,
    rock: ['steel', 'orchid', 0.2],
    crevice: ['night', 'plum', 0.45],
    prop: { kinds: ['crystal', 'crystal', 'lamp'], accent: 'rose' },
    floor: { base: 'slate', dark: 'plum', light: 'steel' },
    mist: ['plum', 'night', 0.6],
    sky: 'silver',
    ground: 'plum',
    hemi: 0.85,
    lantern: 'white',
    pool: 'plum',
    host: { base: 'steel', light: 'white', dark: 'plum' },
    decor: 'crystal',
  },
  {
    id: 'obsidian', from: 9, to: 10,
    rock: ['dusk', 'slate', 0.3],
    crevice: ['ink', 'red', 0.45],
    prop: { kinds: ['crystal', 'crystal', 'lamp'], accent: 'orange' },
    floor: { base: 'dusk', dark: 'night', light: 'walnut' },
    mist: ['ink', 'crimson', 0.2],
    sky: 'steel',
    ground: 'clay',
    hemi: 1.7,
    lantern: 'sand',
    pool: 'tan',
    host: { base: 'slate', light: 'steel', dark: 'ink' },
    decor: 'shard',
  },
  { ...EARTH, id: 'hollow', from: 11, to: 999 },
];

/** The band look of a depth. */
export function mineBandAt(depth: number): MineBandLook {
  return MINE_BAND_LOOKS.find((b) => depth >= b.from && depth <= b.to) ?? MINE_BAND_LOOKS[0]!;
}

/** A mix of two palette colours as a CSS hex. */
export function toneHex([first, second, k]: [PaletteName, PaletteName, number]): string {
  const at = (n: PaletteName): number => parseInt(PALETTE[PALETTE_NAMES.indexOf(n)]!.slice(1), 16);
  const [a, c] = [at(first), at(second)];
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - k) + ((c >> s) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** The mist colour of a band (the scene background is the same colour, so the rock mass has no edge). */
export function mistHex(b: MineBandLook): string {
  return toneHex(b.mist);
}

/** What a dressing piece becomes in a band: brown caps in the earth, glow caps in the quartz; nothing grows in the obsidian (ember cracks). */
export function bandDressKind(kind: DressKind, band: MineBandId): DressKind | null {
  if (kind === 'mushroom') return band === 'earth' || band === 'hollow' ? 'brown_cap' : band === 'quartz' ? 'glow_cap' : band === 'obsidian' ? 'ember' : kind;
  if (kind === 'puddle' && band === 'obsidian') return 'ember';
  if (kind === 'timber' && (band === 'quartz' || band === 'obsidian')) return null; // too deep for the old miners; a dripstone here read as a rock you can dig (1 Jan)
  return kind;
}

export function bandDress(plan: readonly DressPiece[], band: MineBandId): DressPiece[] {
  return plan.flatMap((p) => {
    const kind = bandDressKind(p.kind, band);
    return kind ? [{ ...p, kind }] : [];
  });
}
