// Rarity NAME style (owner 30 Nov): common plain, rare silver, ultra rare gold, legendary rainbow (ui/rarity.css).
// applyRarity(el, rank) marks any element; rarityNameEl(name, rank) makes a ready span; bigFind(parent, name, rank)
// shows a short, rate-limited "Legendary find!" banner for ultra rare and legendary finds (never blocks input).

import { RANK_NAMES, type Rank } from '@pixel-hotel/shared';
import { el } from './dom.ts';

/** The CSS classes for a name of this rank. Common = just 'rk-name' (plain). */
export function rarityClasses(rank: Rank): string[] {
  return rank === 'common' ? ['rk-name'] : ['rk-name', `rk-${rank}`];
}

/** Puts the rarity classes on an element (and clears the ones of other ranks). */
export function applyRarity(node: HTMLElement, rank: Rank): HTMLElement {
  node.classList.remove('rk-rare', 'rk-ultra_rare', 'rk-legendary');
  node.classList.add(...rarityClasses(rank));
  node.dataset.rarity = rank;
  return node;
}

/** A span (or div) with the name in its rarity style. */
export function rarityNameEl(name: string, rank: Rank, tag: 'span' | 'div' = 'span'): HTMLElement {
  return applyRarity(el(tag, '', name), rank);
}

/** True for the ranks that get a big-find banner. */
export function isBigFind(rank: Rank): boolean {
  return rank === 'ultra_rare' || rank === 'legendary';
}

/** The banner words: "Legendary find!". */
export function bigFindText(rank: Rank): string {
  return `${RANK_NAMES[rank]} find!`;
}

/** Minimum time between two banners (ms). */
export const BIG_FIND_GAP_MS = 2500;

/** Pure rate limit: may a banner of this rank show now, given the time of the last one? */
export function bigFindAllowed(rank: Rank, now: number, last: number): boolean {
  return isBigFind(rank) && now - last >= BIG_FIND_GAP_MS;
}

let lastBanner = -Infinity;

/** Shows "<Rank> find! <name>" for ultra rare and legendary; at most one per BIG_FIND_GAP_MS. Returns the banner or null. */
export function bigFind(parent: HTMLElement, name: string, rank: Rank, now: number = performance.now()): HTMLElement | null {
  if (!bigFindAllowed(rank, now, lastBanner)) return null;
  lastBanner = now;
  parent.querySelectorAll('.big-find').forEach((n) => n.remove());
  const b = el('div', `big-find is-${rank}`);
  b.setAttribute('role', 'status');
  b.append(`${bigFindText(rank)} `, rarityNameEl(name, rank));
  parent.appendChild(b);
  window.setTimeout(() => b.remove(), 3100);
  return b;
}
