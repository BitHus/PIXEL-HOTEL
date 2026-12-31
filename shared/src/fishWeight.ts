// Fish weight from length (owner 30 Nov: every caught fish is shown with its weight and rarity).
// Pure and deterministic: grams = factor x cm^3 (a fish grows in all three directions), the factor is
// per body shape (slim eels and pikes are light for their length, deep carp heavy).

import { FISH_LOOK } from './config/fishShow.ts';
import { getCatchType } from './fish.ts';
import type { FishRecord, Player } from './types.ts';

/** Grams per cm^3 by fish id (others use DEFAULT_FACTOR). */
const FACTORS: Record<string, number> = {
  mudfin: 0.014,
  reed_minnow: 0.009,
  pebble_perch: 0.012,
  silver_dace: 0.009,
  pond_loach: 0.006,
  lantern_carp: 0.017,
  stripe_pike: 0.0065,
  moss_catfish: 0.009,
  copper_trout: 0.011,
  moonscale_eel: 0.0025,
  glass_sturgeon: 0.006,
  old_king_barbel: 0.008,
  pincushion_puffer: 0.03,
  bootfish: 0.015,
  pearl_angler: 0.016,
  bumble_angelfish: 0.014,
  veil_ghostfish: 0.007,
  knightfin: 0.02,
  squire_swordfish: 0.0065,
  cask_carp: 0.022,
  big_tipper: 0.02,
  nightsky_betta: 0.008,
};
const DEFAULT_FACTOR = 0.01;

/** The weight in grams of a fish of this kind and length in cm; null for non-fish or an unknown length. */
export function fishWeightG(type: string, cm: number | null | undefined): number | null {
  if (cm === null || cm === undefined || !(cm > 0)) return null;
  let kind: string;
  try {
    kind = getCatchType(type).kind;
  } catch {
    return null;
  }
  if (kind !== 'fish') return null;
  const g = (FACTORS[type] ?? DEFAULT_FACTOR) * cm * cm * cm;
  return g < 1000 ? Math.max(1, Math.round(g)) : Math.round(g / 10) * 10;
}

/** Before SAVE 47 only lengths were recorded. Keep the saved weight and date on ties. */
export function allFishRecords(player: Partial<Pick<Player, 'biggest' | 'fishRecords'>>): Record<string, FishRecord> {
  const records = { ...player.fishRecords };
  for (const [id, cm] of Object.entries(player.biggest ?? {})) {
    if (!Number.isFinite(cm) || cm <= (records[id]?.cm ?? 0)) continue;
    const g = fishWeightG(id, cm);
    if (g !== null) records[id] = { cm, g, at: 0 };
  }
  return records;
}

/** How big a fish of this weight looks, 0..1: the ONE measure for the tank, the wall, the hand and the leap. */
export const fishBulk = (g: number): number => Math.min(1, (Math.max(0, g) / FISH_LOOK.fullG) ** FISH_LOOK.power);

/** How long a fish is drawn somewhere (`min` = weightless, `max` = the heaviest there is): by its weight, a slim kind a little longer for the same weight. */
export function fishDrawLength(id: string, cm: number, { min, max }: { min: number; max: number }): number {
  const slim = (DEFAULT_FACTOR / (FACTORS[id] ?? DEFAULT_FACTOR)) ** (1 / 6);
  // Not fishWeightG: that rounds to whole grams, and every centimetre has to show.
  return Math.min(max, (min + (max - min) * fishBulk((FACTORS[id] ?? DEFAULT_FACTOR) * Math.max(0, cm) ** 3)) * slim);
}

/** "320 g", "1.4 kg" (one decimal under 10 kg, whole kg above). */
export function formatWeight(g: number): string {
  if (g < 1000) return `${Math.max(0, Math.round(g))} g`;
  const kg = g / 1000;
  return kg < 10 ? `${Math.round(kg * 10) / 10} kg` : `${Math.round(kg)} kg`;
}
