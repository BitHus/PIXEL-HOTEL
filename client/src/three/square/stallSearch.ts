import type { StallRow } from '@pixel-hotel/shared';

export function stallSearch(rows: readonly StallRow[], query: string) {
  const q = query.trim().toLowerCase();
  const matches = rows.filter(r => r.name.toLowerCase().includes(q));
  return { goods: matches.filter(r => r.kind !== 'packs'), packs: matches.filter(r => r.kind === 'packs') };
}
