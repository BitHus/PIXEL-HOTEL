// M1 22 DEC (vault 'Mijn opnieuw', package M1): the four DEPTH BANDS of the mine as looks, pure (no three.js, tested). Each band is its own
// place: wall and floor stone, the mist the rock mass sinks into, the light, the host rock of the nodes, what sits in the walls and what
// grows. The depths follow the lift stops and the shared deep bands (config MINE_DEEP_BANDS: marble 4-6, quartz 7-8, obsidian 9+).
// Look only: no rule reads this. Palette names only (a mist colour is a mix of two).
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import type { DressKind, DressPiece } from './caveDress.ts';

export type MineBandId = 'earth' | 'marble' | 'quartz' | 'obsidian' | 'hollow';

export interface StoneTones {
  /** The big stones' body tones, their lit top-left edge, their shaded edge and the crack between them. */
  body: PaletteName[];
  lit: PaletteName;
  shade: PaletteName;
  crack: PaletteName;
}

export interface MineBandLook {
  id: MineBandId;
  from: number;
  to: number;
  wall: StoneTones;
  /** Stones per wall texture across and up: flat layers, slabs or tall columns. */
  grain: [number, number];
  /** Coloured lines through the wall (marble veins) or light in its cracks (embers). */
  vein: PaletteName | null;
  ember: PaletteName | null;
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
  wall: { body: ['tan', 'oak', 'tan'], lit: 'sand', shade: 'oak', crack: 'walnut' },
  grain: [2, 4],
  vein: null,
  ember: null,
  // 23 Dec (manager's look check): a dark cool floor under the warm walls; ore and finds stand out on it.
  floor: { base: 'dusk', dark: 'outline', light: 'slate' },
  mist: ['outline', 'walnut', 0.1],
  sky: 'silver',
  ground: 'oak',
  hemi: 0.75,
  lantern: 'cream',
  pool: 'steel',
  host: { base: 'tan', light: 'cream', dark: 'oak' },
  decor: 'timber',
};

export const MINE_BAND_LOOKS: readonly MineBandLook[] = [
  { ...EARTH, id: 'earth', from: 1, to: 3 },
  {
    id: 'marble', from: 4, to: 6,
    wall: { body: ['slate', 'slate', 'dusk'], lit: 'steel', shade: 'dusk', crack: 'night' },
    grain: [2, 5],
    vein: 'white',
    ember: null,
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
    wall: { body: ['silver', 'steel', 'silver'], lit: 'white', shade: 'steel', crack: 'plum' },
    grain: [4, 2],
    vein: null,
    ember: null,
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
    wall: { body: ['dusk', 'night', 'dusk'], lit: 'steel', shade: 'night', crack: 'ink' },
    grain: [2, 2],
    vein: null,
    ember: 'orange',
    floor: { base: 'dusk', dark: 'night', light: 'walnut' },
    mist: ['ink', 'crimson', 0.2],
    sky: 'steel',
    ground: 'red',
    hemi: 1.7,
    lantern: 'sand',
    pool: 'rust',
    host: { base: 'slate', light: 'steel', dark: 'ink' },
    decor: 'shard',
  },
  { ...EARTH, id: 'hollow', from: 11, to: 999 },
];

/** The band look of a depth. */
export function mineBandAt(depth: number): MineBandLook {
  return MINE_BAND_LOOKS.find((b) => depth >= b.from && depth <= b.to) ?? MINE_BAND_LOOKS[0]!;
}

/** The mist colour of a band as a CSS hex (the scene background is the same colour, so the rock mass has no edge). */
export function mistHex(b: MineBandLook): string {
  const at = (n: PaletteName): number => parseInt(PALETTE[PALETTE_NAMES.indexOf(n)]!.slice(1), 16);
  const [a, c, k] = [at(b.mist[0]), at(b.mist[1]), b.mist[2]];
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - k) + ((c >> s) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** What a dressing piece becomes in a band: brown caps in the earth, glow caps in the quartz; nothing grows in the obsidian (ember cracks). */
export function bandDressKind(kind: DressKind, band: MineBandId): DressKind {
  if (kind === 'mushroom') return band === 'earth' || band === 'hollow' ? 'brown_cap' : band === 'quartz' ? 'glow_cap' : band === 'obsidian' ? 'ember' : kind;
  if (kind === 'puddle' && band === 'obsidian') return 'ember';
  if (kind === 'timber' && (band === 'quartz' || band === 'obsidian')) return 'stalagmite';
  return kind;
}

export function bandDress(plan: readonly DressPiece[], band: MineBandId): DressPiece[] {
  return plan.map((p) => ({ ...p, kind: bandDressKind(p.kind, band) }));
}
