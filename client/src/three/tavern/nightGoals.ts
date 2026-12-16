import type { NightCard } from '@pixel-hotel/shared';

/** Personal targets only. The night card already holds all three results. */
export function nightGoals({ served, perfect, sold }: Pick<NightCard, 'served' | 'perfect' | 'sold'>) {
  return [
    { label: 'Payments collected', count: served, target: 5 },
    { label: 'Perfect pours', count: perfect, target: 2 },
    { label: 'Different items served', count: Object.values(sold ?? {}).filter((qty) => qty > 0).length, target: 3 },
  ];
}

export const goalPreview = nightGoals({ served: 0, perfect: 0 })
  .map(({ label, target }) => target + ' ' + label.toLowerCase())
  .join(' · ');
