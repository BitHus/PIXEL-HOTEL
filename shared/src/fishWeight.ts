// Fish weight from length (owner 30 Nov: every caught fish is shown with its weight and rarity).
// Pure and deterministic: grams = factor x cm^3 (a fish grows in all three directions), the factor is
// per body shape (slim eels and pikes are light for their length, deep carp heavy).

import { getCatchType } from './fish.ts';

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

/** "320 g", "1.4 kg" (one decimal under 10 kg, whole kg above). */
export function formatWeight(g: number): string {
  if (g < 1000) return `${Math.max(0, Math.round(g))} g`;
  const kg = g / 1000;
  return kg < 10 ? `${Math.round(kg * 10) / 10} kg` : `${Math.round(kg)} kg`;
}
