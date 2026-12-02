import { describe, expect, it } from 'vitest';
import { BOTANIST_COOLDOWN_MS, CRITIC_COOLDOWN_MS, NOTABLE_RENOWN, NOTABLE_RETRY_MS, SHOP_TICK_MS, VISITORS_BOOK_ID, VISITORS_ENABLED } from './config.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { guestLook } from './guestLook.ts';
import { applyChange } from './ledger.ts';
import { notableKey } from './notables.ts';
import { RENOWN_RANKS } from './renown.ts';
import { SPLICE_RECIPES } from './spliceData.ts';
import type { Guest } from './tavern.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';
import type { SeenMap } from './types.ts';
import { arriveVisitor, botanistDish, critique, hintKey, menuScore, nextHint, pickVisitor, visitorLeaves, visitorOffers, type GuestVisitor } from './visitors.ts';
import type { VisitorEvent } from './visitorsLive.ts';
import { seededRng } from './rng.ts';

const rankAt = (r: number): number => RENOWN_RANKS.find((k) => k.rank === r)!.renown;

function guest(id: number, extra: Partial<Guest> = {}): Guest {
  return {
    id, kind: 'chatty', look: guestLook(id), x: 0, y: 0, facing: 'down', path: [], speed: 72, phase: 'eat', groupId: id, seat: { uid: 10, index: 0 }, seated: true, tolerance: 1, waitMs: 0,
    order: { item: 'root_ale', price: 9, coins: 10 }, patienceMs: 30_000, warned: false, talkInMs: 5000, sipInMs: 5000, reaction: null, ...extra,
  };
}

function at(renown: number, extra: Partial<GameState['tavern']> = {}): GameState {
  const s = withAle();
  return { ...s, tavern: { ...s.tavern, renown, ...extra } };
}

const DISHES = ['root_ale', 'roasted_turnip', 'potato_stew'];

describe('who comes: notable, botanist, critic', () => {
  it('nothing below rank 2; the botanist from rank 2 (a dish on the menu and an unfound special recipe), the critic from rank 3', () => {
    expect(pickVisitor(at(rankAt(2) - 1).tavern, {}, 0, DISHES)).toBeNull();
    expect(pickVisitor(at(rankAt(2)).tavern, {}, 0, DISHES)).toEqual({ kind: 'botanist', want: botanistDish(DISHES, 0) });
    expect(pickVisitor(at(rankAt(2)).tavern, {}, 0, ['root_ale'])).toBeNull(); // no dish on the menu
    expect(pickVisitor(at(rankAt(3), { botanistAt: 0 }).tavern, {}, 1000, DISHES)).toEqual({ kind: 'critic' });
  });

  it('cooldowns: the botanist once per BOTANIST_COOLDOWN_MS, the critic once per CRITIC_COOLDOWN_MS', () => {
    const t = at(rankAt(3), { botanistAt: 0, criticAt: 0 }).tavern;
    expect(pickVisitor(t, {}, BOTANIST_COOLDOWN_MS - 1, DISHES)).toBeNull();
    expect(pickVisitor(t, {}, BOTANIST_COOLDOWN_MS, DISHES)?.kind).toBe('botanist');
    expect(pickVisitor({ ...t, botanistAt: CRITIC_COOLDOWN_MS }, {}, CRITIC_COOLDOWN_MS, DISHES)?.kind).toBe('critic');
  });

  it('this week\'s notable wins; retried after NOTABLE_RETRY_MS; never while a visitor is in', () => {
    const t = at(rankAt(4), { notable: { id: 'tobias_quill', week: 0, met: false, lastVisitAt: 1000 } }).tavern;
    expect(pickVisitor(t, {}, 1000 + NOTABLE_RETRY_MS, DISHES)).toEqual({ kind: 'notable', id: 'tobias_quill' });
    expect(pickVisitor(t, {}, 1000 + NOTABLE_RETRY_MS - 1, DISHES)?.kind).not.toBe('notable');
    const busy = { ...t, guests: [guest(-1, { visitor: { kind: 'critic', id: 'critic', seatTier: 0 } })] };
    expect(pickVisitor(busy, {}, 1e12, DISHES)).toBeNull();
    // A met notable does not come again this week.
    expect(pickVisitor({ ...t, notable: { ...t.notable!, met: true } }, {}, 1e12, DISHES)?.kind).not.toBe('notable');
  });

  it('arriving: the look of the row, the seat tier, the clocks', () => {
    const t = at(rankAt(4), { notable: { id: 'tobias_quill', week: 0, met: false } }).tavern;
    const r = arriveVisitor(t, guest(-7), { kind: 'notable', id: 'tobias_quill' }, 16, 5000);
    expect(r.guest.visitor).toEqual({ kind: 'notable', id: 'tobias_quill', seatTier: 2, wish: 'perfect' });
    expect(r.tavern.notable!.lastVisitAt).toBe(5000);
    expect(arriveVisitor(t, guest(-7), { kind: 'botanist', want: 'potato_stew' }, 0, 9).tavern.botanistAt).toBe(9);
    expect(arriveVisitor(t, guest(-7), { kind: 'critic' }, 0, 9).tavern.criticAt).toBe(9);
    expect(visitorOffers({ kind: 'botanist', id: 'botanist', seatTier: 0, want: 'potato_stew' }, DISHES.map((id) => ({ id })))).toEqual([{ id: 'potato_stew' }]);
    expect(visitorOffers({ kind: 'critic', id: 'critic', seatTier: 0 }, DISHES.map((id) => ({ id })))).toEqual([]);
  });
});

describe('leaving: the wish is judged and rewarded', () => {
  const quill: GuestVisitor = { kind: 'notable', id: 'tobias_quill', seatTier: 0, wish: 'perfect' };

  it('a notable met: NOTABLE_RENOWN, the book signed, the FIRST one ever gives the Visitors\' Book once; never gems or gold', () => {
    const s = at(rankAt(4), { notable: { id: 'tobias_quill', week: 0, met: false } });
    const r = visitorLeaves(s, guest(-1, { visitor: { ...quill, served: [{ item: 'root_ale', perfect: true }] } }), 100, DISHES);
    expect(r.met).toBe(true);
    expect(r.gift).toBe(VISITORS_BOOK_ID);
    expect(r.renown).toBe(NOTABLE_RENOWN);
    expect(r.state.tavern.renown).toBe(s.tavern.renown + NOTABLE_RENOWN);
    expect(r.state.tavern.notable!.met).toBe(true);
    expect(r.state.player.seen[notableKey('tobias_quill')]).toBeDefined();
    expect(r.state.items.filter((i) => i.typeId === VISITORS_BOOK_ID)).toHaveLength(1);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.ledger.at(-1)!.reason).toBe('renown');
    // A second notable met: renown, no second book.
    const r2 = visitorLeaves({ ...r.state, tavern: { ...r.state.tavern, notable: { id: 'hesper_vole', week: 1, met: false } } }, guest(-2, { visitor: { kind: 'notable', id: 'hesper_vole', seatTier: 0, wish: 'item', served: [{ item: 'eel_pie' }] } }), 200, DISHES);
    expect(r2.met).toBe(true);
    expect(r2.gift).toBeNull();
    expect(r2.state.items.filter((i) => i.typeId === VISITORS_BOOK_ID)).toHaveLength(1);
  });

  it('not met: they pay as normal (nothing here), say a plain line, come round again', () => {
    const s = at(rankAt(4), { notable: { id: 'tobias_quill', week: 0, met: false } });
    const r = visitorLeaves(s, guest(-1, { visitor: { ...quill, served: [{ item: 'root_ale' }] } }), 100, DISHES);
    expect(r.met).toBe(false);
    expect(r.state).toBe(s);
    expect(['Close. I round down.', 'Adequate. I\'ll file it.']).toContain(r.text);
  });

  it('the botanist: her dish served = one notebook page, in fixed order, never a found or hinted recipe', () => {
    let s = at(rankAt(2));
    const first = nextHint(s.player.seen)!;
    expect(first).toEqual(SPLICE_RECIPES[0]);
    const v: GuestVisitor = { kind: 'botanist', id: 'botanist', seatTier: 0, want: 'potato_stew', served: [{ item: 'potato_stew' }] };
    const r = visitorLeaves(s, guest(-1, { visitor: v }), 10, DISHES);
    expect(r.hint?.result).toBe(first.result);
    expect(r.hint?.text).toMatch(/\+ \?\?\?/);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    s = r.state;
    expect(s.player.seen[hintKey(first.result)]).toBeDefined();
    // The next page is a different, unfound recipe; a found result is skipped.
    const found: SeenMap = { ...s.player.seen, [SPLICE_RECIPES[1]!.result]: { count: 1, firstSeenAt: 0 } };
    const h2 = nextHint(found)!;
    expect(h2.result).not.toBe(first.result);
    expect(found[h2.result]).toBeUndefined();
    // Not her dish: no page.
    expect(visitorLeaves(at(rankAt(2)), guest(-1, { visitor: { ...v, served: [{ item: 'root_ale' }] } }), 10, DISHES).hint).toBeNull();
    // Every recipe found or hinted: no page left, she does not come.
    const all: SeenMap = Object.fromEntries(SPLICE_RECIPES.map((x) => [x.result, { count: 1, firstSeenAt: 0 }]));
    expect(nextHint(all)).toBeNull();
    expect(pickVisitor(at(rankAt(2)).tavern, all, 0, DISHES)).toBeNull();
  });

  it('the house critic writes a 3-point review (menu, comfort, service), no money', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 9].map(menuScore)).toEqual([1, 2, 3, 3, 4, 4, 5, 5]);
    const best = critique(['root_ale', 'carrot_cider', 'roasted_turnip', 'potato_stew', 'carrot_soup', 'pumpkin_pie', 'eel_pie'], { seatTier: 2, served: [{ item: 'root_ale', perfect: true }] }, false, 7);
    expect(best).toMatchObject({ at: 7, menu: 5, comfort: 5, service: 5, stars: 5 });
    expect(best.quote.length).toBeGreaterThan(0);
    const poor = critique(['root_ale'], { seatTier: 0, served: [] }, true, 7);
    expect(poor).toMatchObject({ menu: 1, comfort: 1, service: 1, stars: 1 });
    const s = at(rankAt(3));
    const r = visitorLeaves(s, guest(-1, { visitor: { kind: 'critic', id: 'critic', seatTier: 1, served: [{ item: 'root_ale' }] } }), 50, DISHES);
    expect(r.review).toEqual(r.state.tavern.critic);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.items).toBe(s.items);
  });
});

describe('a notable in the live tavern', () => {
  it('comes alone while the player is here, says their lines, and signs the book once their wish is met', () => {
    expect(VISITORS_ENABLED).toBe(true);
    let s: GameState = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
    // The botanist and the critic came just now (their cooldowns keep them away): only the notable comes.
    s = { ...s, tavern: { ...s.tavern, renown: rankAt(4), notable: { id: 'fenwick_drabble', week: 0, met: false }, botanistAt: 0, criticAt: 0 } };
    const rng = seededRng(11);
    const said: string[] = [];
    const left: VisitorEvent[] = [];
    let seenVisitor: Guest | null = null;
    for (let t = SHOP_TICK_MS; t <= 120 * 60_000 && left.length < 2; t += SHOP_TICK_MS) {
      const r = stepTavern(s, { ...tavernWorld(s), visitors: true }, SHOP_TICK_MS, rng, t);
      for (const e of r.events as TavernEvent[]) {
        if (e.t === 'say') said.push(e.text);
        if (e.t === 'visitor') left.push(e);
      }
      s = tidy(serveAll(refillTaps(r.state, t), rng), t);
      const v = s.tavern.guests.find((g) => g.visitor);
      if (v) seenVisitor = v;
      // The second visit: someone joined a song while they sat (the song rules are tested in song.test.ts).
      if (v && left.length === 1 && v.phase === 'eat' && !v.visitor!.sang) s = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map((g) => (g.id === v.id ? { ...g, visitor: { ...g.visitor!, sang: true } } : g)) } };
    }
    expect(seenVisitor).not.toBeNull();
    expect(seenVisitor!.groupId).toBe(seenVisitor!.id);
    expect(left.length).toBe(2);
    expect(left[0]).toMatchObject({ kind: 'notable', id: 'fenwick_drabble', met: false, gift: null });
    expect(left[1]).toMatchObject({ kind: 'notable', id: 'fenwick_drabble', met: true, gift: VISITORS_BOOK_ID, renown: NOTABLE_RENOWN });
    expect(said).toContain('Does this room have an echo?');
    expect(s.tavern.notable!.met).toBe(true);
    expect(s.items.some((i) => i.typeId === VISITORS_BOOK_ID)).toBe(true);
  });

  it('never while the player is away, never with visitors off', () => {
    let s: GameState = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
    s = { ...s, tavern: { ...s.tavern, renown: rankAt(4), notable: { id: 'fenwick_drabble', week: 0, met: false } } };
    const rng = seededRng(3);
    for (let t = SHOP_TICK_MS; t <= 10 * 60_000; t += SHOP_TICK_MS) {
      s = stepTavern(s, { ...tavernWorld(s, false), visitors: true }, SHOP_TICK_MS, rng, t).state;
      expect(s.tavern.guests.some((g) => g.visitor)).toBe(false);
    }
  });
});
