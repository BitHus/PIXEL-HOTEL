// D-TR2 + D-TR15 texts for houseCheer3d.ts (pure, tested).
import type { HouseView } from '@pixel-hotel/shared';

/** The marks sub line under the gauge: "Marks 2 / 5: Busy Tables, Full House" (empty without marks). */
export function houseMarksLine(v: Pick<HouseView, 'marks'>): string {
  if (v.marks.length === 0) return '';
  const got = v.marks.filter((m) => m.earned);
  const names = got.map((m) => m.name).join(', ');
  return `Marks ${got.length} / ${v.marks.length}${names ? `: ${names}` : ''}`;
}

export function markToast(name: string, xp: number): string {
  return `House mark: ${name}! +${xp} xp`;
}

export const PARTY_TOAST = 'Full house! The whole room cheers.';
