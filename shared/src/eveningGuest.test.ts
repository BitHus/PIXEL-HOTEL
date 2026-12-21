// GUEST OF THE EVENING (eveningGuest.ts, data eveningGuest.json).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import data from '../data/eveningGuest.json';
import { EVENING_GUEST_MIN_VISITS, EVENING_WISH_POINTS, EVENING_WISH_QTY } from './config.ts';
import {
  EVENING_DONE_KEY, EVENING_FISH_DISHES, EVENING_KIND_STAGE, eveningGuest, eveningGuestView, eveningRefusal, eveningWishes, eveningWishLine, giveEveningWish,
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
const D = data as unknown as { wish: Record<string, string[]>; thanks: Record<string, string[]>; where: Record<string, string>; memory: Record<string, string[]> };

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
