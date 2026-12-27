// PURE (tested in blockVoice.test.ts): the voice of a block by MATERIAL, for a hit (pitch rises with the dig progress), a break, a place
// 'thock' and a soft out-of-reach tick. Returns sound parts (audio/sound.ts SoundPart); Web Audio plays them in audio3d.ts.
// The material comes from the block id (blocks.json has no material field; the table is here, unknown ids = stone).
import type { SoundPart } from '../../audio/sound.ts';

export type BlockMaterial = 'wood' | 'stone' | 'soil' | 'sand' | 'glass' | 'leaf' | 'metal';

const MATERIAL: Record<string, BlockMaterial> = {
  dirt: 'soil', rich_soil: 'soil',
  clay: 'sand', sandstone: 'sand',
  thatch: 'leaf', hay_bale: 'leaf', wicker: 'leaf',
  glass: 'glass', quartz: 'glass', lava_glass: 'glass', amber_block: 'glass', frost_brick: 'glass',
  dock_planks: 'wood', landing_stairs: 'wood', pale_gravel: 'stone',
  shell_tile: 'stone', rope_post: 'wood', sea_brick: 'stone',
  limewash: 'stone', grape_trellis: 'wood', terracotta_edge: 'stone',
  planks: 'wood', plank_stairs: 'wood', oak_stairs: 'wood', lantern_block: 'wood',
  copper_plate: 'metal', cinder_block: 'metal', rune_stone: 'metal',
  // MINE CAVES (slice 2): the mine's node kinds (stone, dirt and clay are above / below).
  coal: 'stone', bedrock: 'stone', copper: 'metal', iron: 'metal', silver: 'metal', gold_rock: 'metal', cobalt: 'metal', mithril: 'metal', gold_vein: 'metal', crystal: 'glass', diamond: 'glass',
  stone: 'stone', brick: 'stone', mossy_stone: 'stone', marble: 'stone', obsidian: 'stone',
  // MORE BLOCKS 10 DEC
  roof_tiles: 'stone', slate_roof: 'stone', cobblestone: 'stone', castle_stone: 'stone',
  half_timber: 'wood', birch_planks: 'wood', oak_log: 'wood', wood_shingles: 'wood', herringbone: 'wood', lattice: 'wood', gift_box: 'wood', banner_block: 'wood', toadstool: 'wood',
  hedge_block: 'leaf', firefly_hedge: 'leaf', moss_block: 'leaf', flower_bed: 'leaf', woven_rug: 'leaf', gingerbread: 'sand',
  snow_block: 'soil', glowshroom: 'soil',
  leaded_window: 'glass', star_lantern: 'glass', aurora_glass: 'glass',
};

export function blockMaterial(id: string): BlockMaterial {
  return MATERIAL[id] ?? (id.endsWith('_glass') ? 'glass' : 'stone'); // SH4: every stained glass rings like glass
}

export type BlockSound = 'hit' | 'break' | 'place' | 'tick';

export interface Variation {
  /** Pitch factor around 1 (client random, +-5%). */
  pitch: number;
  /** Volume factor around 1 (+-5%). */
  vol: number;
}

/** Client-side random variation: pitch and volume +-5% (rnd() in 0..1). */
export function variation(rnd: () => number): Variation {
  return { pitch: 0.95 + rnd() * 0.1, vol: 0.95 + rnd() * 0.1 };
}

/** Hit pitch factor by progress (hits done / hardness, clamped 0..1): 1.0 at the first hit up to 1.6 at the last. */
export function progressPitch(progress: number): number {
  return 1 + 0.6 * Math.max(0, Math.min(1, progress));
}

/** Milliseconds between block sounds under which it counts as holding (repeats go quiet). */
export const HOLD_GAP_MS = 380;
/** Volume factor of a repeat while holding. */
export const HOLD_VOL = 0.5;

interface Base {
  wave: OscillatorType;
  hz: number;
  s: number;
  g: number;
  filter: BiquadFilterType;
  noiseHz: number;
  noiseG: number;
}
/** Per material: the body note, and the noise colour. */
export const BASE: Record<BlockMaterial, Base> = {
  wood: { wave: 'triangle', hz: 210, s: 0.07, g: 0.1, filter: 'bandpass', noiseHz: 900, noiseG: 0.06 },
  stone: { wave: 'square', hz: 150, s: 0.06, g: 0.06, filter: 'bandpass', noiseHz: 2200, noiseG: 0.08 },
  soil: { wave: 'sine', hz: 100, s: 0.09, g: 0.12, filter: 'lowpass', noiseHz: 500, noiseG: 0.12 },
  sand: { wave: 'sine', hz: 130, s: 0.08, g: 0.07, filter: 'bandpass', noiseHz: 1200, noiseG: 0.1 },
  glass: { wave: 'sine', hz: 1500, s: 0.12, g: 0.036, filter: 'highpass', noiseHz: 5000, noiseG: 0.02 },
  leaf: { wave: 'sine', hz: 300, s: 0.05, g: 0.03, filter: 'highpass', noiseHz: 3000, noiseG: 0.045 },
  metal: { wave: 'triangle', hz: 700, s: 0.16, g: 0.045, filter: 'bandpass', noiseHz: 3500, noiseG: 0.04 },
};

/** The parts of one block sound. `progress` only matters for 'hit'. */
export function blockVoice(material: BlockMaterial, kind: BlockSound, progress: number, v: Variation, quiet = false): SoundPart[] {
  const b = BASE[material];
  const vol = v.vol * (quiet ? HOLD_VOL : 1);
  if (kind === 'tick') {
    // Out of reach: a very soft short tick, the same for every material.
    return [{ t: 'tone', wave: 'triangle', f0: 420 * v.pitch, f1: 360 * v.pitch, s: 0.03, g: 0.03 * vol }];
  }
  if (kind === 'place') {
    // A soft low 'thock': a dull note that drops, a little noise.
    const hz = Math.min(b.hz, 260) * 0.7 * v.pitch;
    return [
      { t: 'tone', wave: 'sine', f0: hz * 1.4, f1: hz, s: 0.09, g: 0.14 * vol },
      { t: 'hiss', s: 0.04, g: b.noiseG * 0.5 * vol, filter: 'lowpass', freq: 700 },
    ];
  }
  if (kind === 'break') {
    const hz = b.hz * 0.8 * v.pitch;
    const parts: SoundPart[] = [
      { t: 'tone', wave: b.wave, f0: hz * 1.3, f1: hz * 0.7, s: b.s * 2, g: b.g * 1.3 * vol },
      { t: 'hiss', s: 0.16, g: b.noiseG * 1.8 * vol, filter: b.filter, freq: b.noiseHz },
    ];
    if (material === 'glass') parts.push({ t: 'tone', wave: 'sine', f0: 1600 * v.pitch, f1: 2100 * v.pitch, s: 0.14, g: 0.02 * vol, delay: 0.03 });
    return parts;
  }
  const hz = b.hz * progressPitch(progress) * v.pitch;
  return [
    { t: 'tone', wave: b.wave, f0: hz, f1: hz * (material === 'glass' || material === 'metal' ? 0.98 : 0.6), s: b.s, g: b.g * vol },
    { t: 'hiss', s: 0.05, g: b.noiseG * vol, filter: b.filter, freq: b.noiseHz * progressPitch(progress) },
  ];
}
