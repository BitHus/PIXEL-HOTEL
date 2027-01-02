// CRYPT FALL PREVIEW: what a death RIGHT NOW would cost, shown on the stairs card before 'Go deeper (risk it)'.
// It mirrors the item/coin split of step.ts die() (counted caches, rune ward, half the coins) without changing the run. Pure.

import { DEATH_GOLD_LOSS } from '../config.ts';
import { dropsLoot } from '../drops.ts';
import { splitOnDeath } from './caches.ts';
import { hasWard, wardPicks } from './gateChoice.ts';
import type { DungeonRun } from './run.ts';
import { bagLoot } from './runBag.ts';

export interface FallPreview {
  /** Items kept by opened caches (and the ward) / lost. */
  keptItems: number;
  lostItems: number;
  /** Coins (gold + gems) kept and lost: half each, rounded down kept. */
  keptCoins: number;
  lostCoins: number;
}

export function fallPreview(r: Pick<DungeonRun, 'bag' | 'drops' | 'caches' | 'gate'>): FallPreview {
  const ground = dropsLoot((r.drops ?? []).filter((d) => !d.soft));
  const pool = [...bagLoot(r.bag), ...ground];
  const split = splitOnDeath(pool, r.caches?.kept ?? []);
  const byWard = hasWard(r) ? splitOnDeath(split.lose, wardPicks(split.lose)) : { keep: [], lose: split.lose };
  const sum = (ls: readonly { qty: number }[]): number => ls.reduce((a, l) => a + l.qty, 0);
  const coins = r.bag.gold + r.bag.gems;
  const keptCoins = Math.floor(r.bag.gold * (1 - DEATH_GOLD_LOSS)) + Math.floor(r.bag.gems * (1 - DEATH_GOLD_LOSS));
  return { keptItems: sum(split.keep) + sum(byWard.keep), lostItems: sum(byWard.lose), keptCoins, lostCoins: coins - keptCoins };
}

function previewParts(p: FallPreview): { keep: string; lose: string } {
  const part = (n: number, what: string): string => (n > 0 ? `${n} ${what}` : '');
  const keep = [part(p.keptItems, p.keptItems === 1 ? 'item' : 'items'), part(p.keptCoins, p.keptCoins === 1 ? 'gem' : 'gems')].filter(Boolean).join(' and ');
  const lose = [part(p.lostItems, p.lostItems === 1 ? 'item' : 'items'), part(p.lostCoins, p.lostCoins === 1 ? 'gem' : 'gems')].filter(Boolean).join(' and ');
  return { keep, lose };
}

/** Abandon counts as a fall, and it also leaves the closed chests of this run behind. The remaining lunch is lost separately from the loot. */
export function abandonPreviewLine(run: DungeonRun): string {
  const { keep, lose } = previewParts(fallPreview(run));
  const meals = run.player.food.length;
  const chests = run.heldFinds?.length ?? 0;
  const loss = [lose, meals ? `${meals} packed ${meals === 1 ? 'meal' : 'meals'}` : '', chests ? `the ${chests === 1 ? 'chest' : `${chests} chests`} you picked up` : ''].filter(Boolean).join(' plus ');
  return `You lose ${loss || 'nothing'}.${keep ? ` You keep ${keep}.` : ''}`;
}

/** The one line for the stairs card (null = nothing carried, nothing to say). Plain words, no numbers jargon. */
export function fallPreviewLine(p: FallPreview): string | null {
  const { keep, lose } = previewParts(p);
  if (!keep && !lose) return null;
  if (!lose) return `If you fall, you keep all of it (${keep}).`;
  if (!keep) return `If you fall, you lose ${lose}.`;
  return `If you fall: keep ${keep}, lose ${lose}.`;
}
