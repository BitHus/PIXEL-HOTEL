// Rank colours in the UI (step 9e): the slot border and the name colour everywhere an item is
// shown. The colours come from config RANK_COLORS (palette indices) and are put on the UI root as
// CSS variables (--rank-common ...); ui.css uses them through the classes rank-<rank>.

import { PALETTE, RANKS, RANK_COLORS, rankOf, type Rank } from '@pixel-hotel/shared';
import { applyRarity } from './rarityName.ts';

/** The ranks the 3D game colours: a common name keeps the text colour of its own panel (the config's brown is for the old cream panels). */
export const RANKS_3D: readonly Rank[] = RANKS.filter((r) => r !== 'common');

/** Puts the rank colours on the UI root (once, at start). */
export function applyRankColors(root: HTMLElement, ranks: readonly Rank[] = RANKS): void {
  for (const r of ranks) root.style.setProperty(`--rank-${r}`, PALETTE[RANK_COLORS[r]] ?? '#000000');
}

export function rankClassOf(rank: Rank): string {
  return `rank-${rank}`;
}

/** Marks an element (a slot or a name) with the rank of an item id; null clears it. */
export function setRank(el: HTMLElement, id: string | null, rank: Rank | null = id === null ? null : rankOf(id)): void {
  for (const r of RANKS) el.classList.toggle(rankClassOf(r), r === rank);
}

/** A name in its rank colour. */
export function rankName(tag: 'div' | 'span', cls: string, text: string, id: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = `${cls} rank-name`.trim();
  e.textContent = text;
  setRank(e, id);
  applyRarity(e, rankOf(id));
  return e;
}
