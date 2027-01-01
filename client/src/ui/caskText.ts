// Step K2b: the words and numbers of the Cask panel (pure, tested). The panel itself (caskPanel.ts) only draws them.

import { CASK_SLOTS, caskTier, getDrinkType, getMaterialType, nextTierInMs, ripenMinutes, type Bonuses, type Cask, type CaskCap, type CaskTier, type DrinkId, type MaterialId } from '@pixel-hotel/shared';
import { cookTimeText } from './cookingPanel.ts';

export const CASK_HINT = 'Casks ripen by themselves, also while you are away. Nothing ever spoils.';
/** Said on a cask that is as old as this rack makes it, not under every cask. */
export const CASK_RESERVE_LOCKED_TEXT = 'Reserve needs a cellar of level 2.';
export const CASK_OLD_SAVE_TOAST = 'Keg racks hold casks now: put brewed mugs in one to ripen them.';

/** One side of the choice on a cask's card. */
export interface CaskPick {
  tier: CaskTier;
  item: DrinkId;
  /** What a guest pays for one mug. */
  each: number;
  /** ms from now (0 = now). */
  inMs: number;
}

/**
 * NOW OR LATER (24 Dec, build list 65): what the mugs are worth now, beside what the next stage makes of them and when. `later` is null when this rack
 * makes it no better. For a free place the drink you are about to put in counts as filled now.
 */
export function caskChoice(cask: Pick<Cask, 'drink' | 'startedAt'>, at: number, cap: CaskCap, skills?: Bonuses): { now: CaskPick; later: CaskPick | null } {
  const c = { ...cask, rackUid: 0, slot: 0, mugs: 1 };
  const pick = (when: number): CaskPick => {
    const tier = caskTier(c, when, cap, skills);
    const item = (tier === 'fresh' ? c.drink : `${c.drink}_${tier}`) as DrinkId;
    return { tier, item, each: getDrinkType(item).baseValue, inMs: when - at };
  };
  const wait = nextTierInMs(c.drink, Math.max(0, at - c.startedAt), cap, skills);
  return { now: pick(at), later: wait > 0 ? pick(at + wait) : null };
}

/** 'in 27 min', 'in 2 h': no seconds, a card is not a stopwatch. */
export function caskWait(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(min / 60);
  return h ? `in ${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `in ${min} min`;
}

/** What one slot of a rack shows. */
export interface CaskSlotView {
  slot: number;
  cask: Cask | null;
  tier: CaskTier;
  /** 0..1 along the way to the top tier the rack allows. */
  progress: number;
  /** ms to the next tier (0 when at the top or free). */
  nextInMs: number;
  /** The highest tier this rack gives. */
  cap: CaskCap;
}

export function tierLabel(t: CaskTier): string {
  return t === 'fresh' ? 'Fresh' : t === 'aged' ? 'Aged' : t === 'vintage' ? 'Vintage' : 'Reserve';
}

/** The line under a slot's bar. */
export function caskStatusText(v: CaskSlotView): string {
  if (!v.cask) return 'Free slot.';
  if (v.nextInMs === 0) return `${tierLabel(v.tier)}: ready to collect.`;
  const next: CaskTier = v.tier === 'fresh' ? 'aged' : v.tier === 'aged' ? 'vintage' : 'reserve';
  const minutes = Math.ceil(v.nextInMs / 60_000);
  const rest = minutes % 60;
  const time = v.nextInMs < 3_600_000 ? cookTimeText(v.nextInMs)
    : `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
  return `${tierLabel(next)} in ${time}.`;
}

/** 'Aged in 27 min.': whole minutes, so a button beside it is not drawn anew under the finger every second. */
function nextWords(v: CaskSlotView): string {
  return `${tierLabel(v.tier === 'fresh' ? 'aged' : v.tier === 'aged' ? 'vintage' : 'reserve')} ${caskWait(v.nextInMs)}.`;
}

/** A cask filled less than this ago comes out without a question: a wrong drink is taken back at once. */
export const CASK_UNDO_MS = 60_000;

/**
 * TAKING IT EARLY (1 Jan): the ageing of a cask that is not done is gone once it is out, so a tap asks first. Null = take it: it is at its best,
 * it only just went in, or the place is empty.
 */
export function caskAsk(v: CaskSlotView, at: number): string | null {
  if (!v.cask || v.nextInMs === 0 || at - v.cask.startedAt < CASK_UNDO_MS) return null;
  return `${tierLabel(v.tier)} now. ${nextWords(v)}`;
}

/** Nothing fits any more: what comes first, and when. */
export function caskFullLine(views: readonly CaskSlotView[]): string {
  const next = views.filter((v) => v.cask && v.nextInMs > 0).sort((a, b) => a.nextInMs - b.nextInMs)[0];
  const full = views.length > 1 ? 'Every cask is full.' : 'This cask is full.';
  return next ? `${full} ${views.length > 1 ? `${getMaterialType(next.cask!.drink).name}: ` : ''}${nextWords(next)}` : `${full} Tap it to take it out.`;
}

/** What you hear of your casks when you come down the stair: what is ready (and where), else what comes first. Null = nothing ripens here. */
export function cellarNews(rows: readonly { rackUid: number; drink: MaterialId; mugs: number; tier: CaskTier; best: boolean; nextInMs: number; say: string; upstairs?: boolean; packed?: boolean }[]): { line: string; rackUid: number | null } | null {
  const here = rows.filter((r) => !r.upstairs && !r.packed);
  const ready = here.filter((r) => r.best);
  const first = ready[0];
  if (first) {
    const name = getMaterialType((first.tier === 'fresh' ? first.drink : `${first.drink}_${first.tier}`) as MaterialId).name;
    const more = ready.length - 1;
    return { line: `Ready: ${first.mugs} \u00d7 ${name}${more ? ` and ${more} more cask${more === 1 ? '' : 's'}` : ''}.`, rackUid: first.rackUid };
  }
  const next = [...here].sort((a, b) => a.nextInMs - b.nextInMs)[0];
  return next ? { line: `${getMaterialType(next.drink).name}: ${next.say}.`, rackUid: null } : null;
}

/** Keep occupied slots after a skill reset. Only current slots can show a Fill action. */
export function caskSlotViews(casks: readonly Cask[], rackUid: number, at: number, cap: CaskCap = 'vintage', slots = CASK_SLOTS, skills?: Bonuses): CaskSlotView[] {
  const out: CaskSlotView[] = [];
  const rack = new Map(casks.filter(c => c.rackUid === rackUid).map(c => [c.slot, c]));
  const visible = Array.from({ length: slots }, (_, i) => i);
  visible.push(...[...rack.keys()].filter(slot => slot >= slots).sort((a, b) => a - b));
  for (const slot of visible) {
    const cask = rack.get(slot);
    if (!cask) {
      out.push({ slot, cask: null, tier: 'fresh', progress: 0, nextInMs: 0, cap });
      continue;
    }
    const m = ripenMinutes(cask.drink, skills);
    const elapsed = Math.max(0, at - cask.startedAt);
    const tier = caskTier(cask, at, cap, skills);
    out.push({ slot, cask, tier, progress: Math.min(1, elapsed / ((cap === 'reserve' ? m.reserve : m.vintage) * 60_000)), nextInMs: nextTierInMs(cask.drink, elapsed, cap, skills), cap });
  }
  return out;
}
