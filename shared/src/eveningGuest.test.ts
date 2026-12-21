// GUEST OF THE EVENING (eveningGuest.ts, data eveningGuest.json).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import data from '../data/eveningGuest.json';
import { EVENING_GUEST_MIN_VISITS, EVENING_WISH_POINTS, EVENING_WISH_QTY } from './config.ts';
import {
  EVENING_DONE_KEY, EVENING_FISH_DISHES, EVENING_KIND_STAGE, EVENING_OPEN_PREFIX, eveningErrands, eveningGuest, eveningGuestView, eveningRefusal, eveningWishes, eveningWishLine, giveEveningWish, missedEveningWish,
  noteEveningWish,
} from './eveningGuest.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { FIXED_FOOD_TYPES, materialGroup } from './materials.ts';
import { eveningsOf, weekdayOf } from './regularEvenings.ts';
import { regularKey, REGULARS } from './regulars.ts';
import { friendPoints, keepsakeGiven, storyTold } from './regularsStory.ts';
import { STAGE_IDS, type StageId } from './staging.ts';
import { withAle } from './tavernTest.ts';
import type { MaterialId } from './types.ts';

const DAY = 86_400_000;
const T0 = 20_400 * DAY + 19 * 3_600_000; // an evening
const ALL: readonly StageId[] = STAGE_IDS;
const D = data as unknown as { wish: Record<string, string[]>; thanks: Record<string, string[]>; where: Record<string, string>; noHurry: Record<string, string>; memory: Record<string, string[]> };

function known(ids: readonly string[] = REGULARS.map((r) => r.id), visits = EVENING_GUEST_MIN_VISITS): GameState {
  const s = withAle();
  const seen = { ...s.player.seen };
  for (const id of ids) seen[regularKey(id)] = { count: visits, firstSeenAt: 0 };
  return { ...s, player: { ...s.player, seen } };
}
const give = (s: GameState, item: string, n = 1): GameState => applyChange(s, { reason: 'debug', materials: { [item]: n } as Partial<Record<MaterialId, number>> }, 0)!;

describe('guest of the evening: data', () => {
  it('lines for every kind, a memory for every regular with a story, all short', () => {
    for (const k of Object.keys(EVENING_KIND_STAGE)) {
      expect(D.wish[k]!.length, k).toBeGreaterThan(0);
      expect(D.thanks[k]!.length, k).toBeGreaterThan(0);
      expect(D.where[k], k).toBeTruthy();
      expect(D.noHurry[k], k).toMatch(/^No hurry/);
    }
    for (const r of REGULARS.filter((x) => x.story?.length)) expect(D.memory[r.id]?.length, r.id).toBeGreaterThan(0);
    for (const l of [...Object.values(D.wish).flat(), ...Object.values(D.thanks).flat(), ...Object.values(D.memory).flat()]) expect(l.length, l).toBeLessThanOrEqual(112);
  });
  it('the fish dishes are common and each needs a caught fish', () => {
    expect(EVENING_FISH_DISHES.length).toBeGreaterThan(2);
    for (const id of EVENING_FISH_DISHES) {
      const f = FIXED_FOOD_TYPES.find((x) => x.id === id)!;
      expect(f.rank).toBe('common');
      expect(Object.keys(f.inputs).some((i) => materialGroup(i) === 'fish')).toBe(true);
    }
  });
});

describe('guest of the evening: who and what', () => {
  it('nobody known, or no place open = no guest', () => {
    expect(eveningGuest(withAle(), T0, ALL)).toBeNull();
    expect(eveningGuest(known(REGULARS.map((r) => r.id), EVENING_GUEST_MIN_VISITS - 1), T0, ALL)).toBeNull();
    expect(eveningGuest(known(), T0, [])).toBeNull();
    expect(eveningGuest(known(), T0, ALL, false)).toBeNull();
  });
  it('one guest, the same all day; a regular whose evening it is when one is known', () => {
    const s = known();
    for (let d = 0; d < 14; d++) {
      const at = T0 + d * DAY;
      const start = Math.floor(at / DAY) * DAY;
      const a = eveningGuest(s, start, ALL)!;
      const b = eveningGuest(s, start + DAY - 1, ALL)!;
      expect(a.regular.id).toBe(b.regular.id);
      expect(a.item).toBe(b.item);
      expect(eveningsOf(a.regular)).toContain(weekdayOf(at));
      expect(a.qty).toBe(EVENING_WISH_QTY[a.kind]);
      expect(a.text).not.toMatch(/\{/);
    }
  });
  it('the kind follows the open places and the thing fits the kind', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 400 }), fc.subarray(['lake', 'mine', 'land'] as StageId[]), (d, open) => {
      const g = eveningGuest(known(), T0 + d * DAY, open);
      if (open.length === 0) return g === null;
      if (!g) return true; // nobody whose kind is open cannot happen with everyone known, but stay honest
      if (!open.includes(EVENING_KIND_STAGE[g.kind])) return false;
      if (g.kind === 'fish_dish') return Object.keys(FIXED_FOOD_TYPES.find((f) => f.id === g.item)!.inputs).some((i) => materialGroup(i) === 'fish');
      if (g.kind === 'mine') return g.item === 'copper_ore' || g.item === 'iron_ore';
      return materialGroup(g.item) === 'crop';
    }));
  });
  it('a place regular wishes for their own place: only the lake open = never the mine or garden regular', () => {
    for (let d = 0; d < 30; d++) {
      const g = eveningGuest(known(), T0 + d * DAY, ['lake'])!;
      expect(g.kind).toBe('fish_dish');
      expect(['mine', 'garden']).not.toContain(g.regular.place);
    }
  });
});

describe('guest of the evening: handing over', () => {
  it('short = refused, nothing changes; handed over = the things leave, friendship grows, once a day', () => {
    const s0 = known();
    const g = eveningGuest(s0, T0, ALL)!;
    expect(eveningRefusal(s0, T0, ALL)).toBe('short');
    expect(giveEveningWish(s0, T0, ALL)).toEqual({ refused: 'short' });
    const s1 = give(s0, g.item, g.qty + 1);
    const before = friendPoints(s1.player.seen, g.regular.id);
    const r = giveEveningWish(s1, T0, ALL);
    if ('refused' in r) throw new Error(r.refused);
    expect(r.state.player.materials[g.item]).toBe(1);
    expect(r.state.player.wallet).toEqual(s1.player.wallet);
    expect(r.state.tavern.renown).toEqual(s1.tavern.renown);
    expect(friendPoints(r.state.player.seen, g.regular.id)).toBe(before + EVENING_WISH_POINTS);
    expect(eveningWishes(r.state.player.seen, g.regular.id)).toBe(1);
    expect(r.thanks).toBeTruthy();
    expect(r.story).toBeTruthy();
    expect(r.state.ledger.at(-1)?.reason === 'keepsake' || r.state.ledger.some((e) => e.note?.startsWith('evening_wish'))).toBe(true);
    expect(eveningGuestView(r.state, T0 + 1000, ALL)?.done).toBe(true);
    expect(giveEveningWish(r.state, T0 + 1000, ALL)).toEqual({ refused: 'done' });
    // The next day there is a new wish.
    expect(eveningGuest(r.state, T0 + DAY, ALL)?.done).toBe(false);
    expect(r.state.player.seen[EVENING_DONE_KEY]?.count).toBe(1);
  });
  it('a story step is told when one is due, else a memory; the last step gives the keepsake once', () => {
    let s = known();
    const g = eveningGuest(s, T0, ALL)!;
    const reg = g.regular;
    // Two visits = one heart = story step 1 is due and not told yet.
    const first = giveEveningWish(give(s, g.item, g.qty), T0, ALL);
    if ('refused' in first) throw new Error(first.refused);
    expect(first.step).toBe(storyTold(s.player.seen, reg) + 1);
    expect(first.story).toBe(reg.story![first.step! - 1]);
    // Whole story told and the keepsake given: a memory, no second keepsake.
    s = { ...s, player: { ...s.player, seen: { ...s.player.seen, [regularKey(reg.id)]: { count: 40, firstSeenAt: 0 }, [`regular_story:${reg.id}`]: { count: 4, firstSeenAt: 0 } } } };
    const last = giveEveningWish(give(s, g.item, g.qty), T0, ALL);
    if ('refused' in last) throw new Error(last.refused);
    expect(last.step).toBe(5);
    expect(last.keepsake).toBe(reg.keepsake);
    expect(keepsakeGiven(last.state.player.seen, reg)).toBe(true);
    // Another day, the same regular again (only they are known): a memory.
    const only = { ...last.state, player: { ...last.state.player, seen: Object.fromEntries(Object.entries(last.state.player.seen).filter(([k]) => !k.startsWith('regular:') || k === regularKey(reg.id))) } };
    let at = T0 + DAY;
    const g2 = eveningGuest(only, at, ALL)!;
    expect(g2.regular.id).toBe(reg.id);
    const again = giveEveningWish(give(only, g2.item, g2.qty), at, ALL);
    if ('refused' in again) throw new Error(again.refused);
    expect(again.step).toBeNull();
    expect(again.keepsake).toBeNull();
    expect(D.memory[reg.id]).toContain(again.story);
    at += DAY;
  });
  it('the wish is said at the table once a day, only by the guest, never after it was handed over', () => {
    const s = known();
    const g = eveningGuest(s, T0, ALL)!;
    const other = REGULARS.find((r) => r.id !== g.regular.id)!;
    expect(eveningWishLine(s, other, T0, ALL)).toBeNull();
    const said = eveningWishLine(s, g.regular, T0, ALL)!;
    expect(said.text).toBe(g.text);
    expect(eveningWishLine(said.state, g.regular, T0 + 60_000, ALL)).toBeNull();
    const r = giveEveningWish(give(s, g.item, g.qty), T0, ALL);
    if ('refused' in r) throw new Error(r.refused);
    expect(eveningWishLine(r.state, g.regular, T0 + 60_000, ALL)).toBeNull();
  });
});

describe('guest of the evening: one missed wish stays open', () => {
  const openKeys = (s: GameState): string[] => Object.entries(s.player.seen).filter(([k, e]) => k.startsWith(EVENING_OPEN_PREFIX) && e.count > 0).map(([k]) => k);
  /** The first day after `from` whose guest is (or is not) this regular. */
  const dayOf = (s: GameState, from: number, id: string, same: boolean): number => {
    for (let d = 1; d < 60; d++) if ((eveningGuest(s, from + d * DAY, ALL)!.regular.id === id) === same) return from + d * DAY;
    throw new Error('no such day');
  };

  it('a wish nobody heard is not kept; a heard one stays, with a No hurry line and no end', () => {
    const s0 = known();
    const g = eveningGuest(s0, T0, ALL)!;
    const next = dayOf(s0, T0, g.regular.id, false);
    expect(missedEveningWish(s0, next, ALL)).toBeNull();
    const s1 = noteEveningWish(s0, T0, ALL);
    expect(noteEveningWish(s1, T0 + 1000, ALL)).toBe(s1);
    expect(missedEveningWish(s1, T0, ALL)).toBeNull();
    const m = missedEveningWish(s1, next, ALL)!;
    expect([m.regular.id, m.kind, m.item, m.qty]).toEqual([g.regular.id, g.kind, g.item, g.qty]);
    expect(m.text).toBe(D.noHurry[g.kind]);
    expect(missedEveningWish(s1, dayOf(s0, T0 + 200 * DAY, g.regular.id, false), ALL)?.item).toBe(g.item);
    expect(eveningGuestView(s1, next, ALL)?.missed?.regularId).toBe(g.regular.id);
  });
  it('the table line counts as hearing it', () => {
    const s = known();
    const g = eveningGuest(s, T0, ALL)!;
    expect(openKeys(eveningWishLine(s, g.regular, T0, ALL)!.state)).toHaveLength(1);
  });
  it('never more than one missed wish, the oldest, whatever days are played or skipped', () => {
    fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 9 }), { minLength: 1, maxLength: 12 }), (gaps) => {
      let s = noteEveningWish(known(), T0, ALL);
      const first = openKeys(s)[0]!;
      let at = T0;
      for (const gap of gaps) {
        at += gap * DAY;
        s = noteEveningWish(s, at, ALL);
        const keys = openKeys(s);
        if (!keys.includes(first) || keys.length > 2) return false;
        const m = missedEveningWish(s, at, ALL);
        if (m && !first.startsWith(`${EVENING_OPEN_PREFIX}${m.regular.id}:`)) return false;
      }
      return true;
    }));
  });
  it('handing the missed one over: its friendship once, the day keeps its own wish, no older one comes back', () => {
    let s = noteEveningWish(known(), T0, ALL);
    const g = eveningGuest(s, T0, ALL)!;
    const d2 = dayOf(s, T0, g.regular.id, false);
    s = noteEveningWish(s, d2, ALL); // heard and missed too: gives way
    const d3 = dayOf(s, d2, g.regular.id, false);
    expect(giveEveningWish(s, d3, ALL, 'missed')).toEqual({ refused: 'short' });
    s = give(s, g.item, g.qty);
    const before = friendPoints(s.player.seen, g.regular.id);
    const r = giveEveningWish(s, d3, ALL, 'missed');
    if ('refused' in r) throw new Error(r.refused);
    expect(r.regularId).toBe(g.regular.id);
    expect(friendPoints(r.state.player.seen, g.regular.id)).toBe(before + EVENING_WISH_POINTS);
    expect(r.state.player.materials[g.item] ?? 0).toBe(0);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(missedEveningWish(r.state, d3, ALL)).toBeNull();
    expect(giveEveningWish(r.state, d3, ALL, 'missed')).toEqual({ refused: 'none' });
    expect(eveningGuest(r.state, d3, ALL)?.done).toBe(false);
    const today = eveningGuest(r.state, d3, ALL)!;
    const both = giveEveningWish(give(r.state, today.item, today.qty), d3, ALL);
    if ('refused' in both) throw new Error(both.refused);
    expect(eveningGuest(both.state, d3, ALL)?.done).toBe(true);
    expect(both.state.player.seen[EVENING_DONE_KEY]?.count).toBe(2);
    expect(openKeys(both.state)).toEqual([]);
  });
  it('the same regular again: their open wish is the wish of the day, given once', () => {
    const s = noteEveningWish(known(), T0, ALL);
    const g = eveningGuest(s, T0, ALL)!;
    const again = dayOf(s, T0, g.regular.id, true);
    const t = eveningGuest(s, again, ALL)!;
    expect([t.kind, t.item, t.text]).toEqual([g.kind, g.item, g.text]);
    expect(missedEveningWish(s, again, ALL)).toBeNull();
    const r = giveEveningWish(give(s, t.item, t.qty * 2), again, ALL);
    if ('refused' in r) throw new Error(r.refused);
    expect(eveningGuestView(r.state, again, ALL)).toMatchObject({ regularId: g.regular.id, done: true, missed: null });
    expect(giveEveningWish(r.state, again, ALL)).toEqual({ refused: 'done' });
    expect(openKeys(r.state)).toEqual([]);
  });
  it('errands: open wishes not in the bag, one per kind, the day first', () => {
    const wish = { regularId: 'a', name: 'A', kind: 'mine' as const, item: 'copper_ore' as MaterialId, qty: 2, have: 0, text: '', where: '', done: false };
    const old = { ...wish, regularId: 'b' };
    expect(eveningErrands(null)).toEqual([]);
    expect(eveningErrands({ ...wish, missed: old }).map((w) => w.regularId)).toEqual(['a']);
    expect(eveningErrands({ ...wish, done: true, missed: old }).map((w) => w.regularId)).toEqual(['b']);
    expect(eveningErrands({ ...wish, have: 2, missed: { ...old, kind: 'crop' } }).map((w) => w.regularId)).toEqual(['b']);
  });
});
