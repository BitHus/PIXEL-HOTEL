import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { NIGHT_MS, REGULAR_EVERY, REGULARS_ENABLED, SHOP_TICK_MS, REGULAR_FAV_GEMS, REGULAR_TASTE_GEMS } from './config.ts';
import type { GameState } from './gameState.ts';
import { makeOrder, stepTavern, type TavernEvent } from './guests.ts';
import { houseBonus, houseBonusCap } from './houseBonus.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import {
  REGULARS,
  meetRegular,
  nightRegularsLine,
  noteNightRegular,
  pickRegular,
  regularGems,
  regularKey,
  regularLine,
  regularOf,
  regularRows,
  regularsMet,
  regularVisits,
  regularWish,
  wishOffers,
} from './regulars.ts';
import { seededRng } from './rng.ts';
import { coinsFor, menuOffers, type Guest } from './tavern.ts';
import { nightCard, startNight } from './tavernNight.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

const hob = regularOf('hob_wicket')!;

describe('regulars data (G4)', () => {
  it('ten regulars (six + the four D10 ones) with unique ids and names, a role, real menu items and their own lines', () => {
    expect(REGULARS).toHaveLength(10);
    expect(new Set(REGULARS.map((r) => r.id)).size).toBe(10);
    expect(new Set(REGULARS.map((r) => r.name)).size).toBe(10);
    expect(new Set(REGULARS.map((r) => r.lookSeed)).size).toBe(10);
    for (const r of REGULARS) {
      expect(r.role.length, r.id).toBeGreaterThan(0);
      for (const id of [r.favourite, ...r.tastes]) {
        expect(isMaterialId(id), `${r.id}: ${id}`).toBe(true);
        expect(['drink', 'food'], `${r.id}: ${id}`).toContain(getMaterialType(id as never).group);
      }
      expect(r.tastes).not.toContain(r.favourite);
      for (const k of ['arrive', 'fav', 'plain'] as const) {
        expect(r.lines[k].length, `${r.id} ${k}`).toBeGreaterThan(0);
        for (const line of r.lines[k]) expect(line.length, line).toBeLessThanOrEqual(48);
      }
    }
  });

  it('at least one regular can come to a new tavern (root ale or roasted turnip)', () => {
    expect(REGULARS.some((r) => regularWish(r, 'root_ale') !== null || regularWish(r, 'roasted_turnip') !== null)).toBe(true);
  });
});

describe('what a regular wants', () => {
  it('favourite (any tier of the drink), taste, or nothing', () => {
    expect(regularWish(hob, 'root_ale')).toBe('fav');
    expect(regularWish(hob, 'root_ale_aged')).toBe('fav');
    expect(regularWish(hob, 'roasted_turnip')).toBe('taste');
    expect(regularWish(hob, 'eel_pie')).toBeNull();
  });

  it('looks at the favourite first, then the tastes', () => {
    const offers = [{ id: 'eel_pie' }, { id: 'potato_stew' }, { id: 'root_ale' }];
    expect(wishOffers(hob, offers).map((o) => o.id)).toEqual(['root_ale']);
    expect(wishOffers(hob, offers.slice(0, 2)).map((o) => o.id)).toEqual(['potato_stew']);
    expect(wishOffers(hob, [{ id: 'eel_pie' }])).toEqual([]);
  });

  it('gems: favourite and taste (before the cap), nothing else', () => {
    expect(regularGems('fav')).toBe(REGULAR_FAV_GEMS);
    expect(regularGems('taste')).toBe(REGULAR_TASTE_GEMS);
    expect(regularGems(null)).toBe(0);
  });

  it('lines are picked by the visit count, so the same visit says the same', () => {
    expect(regularLine(hob, 'arrive', 0)).toBe(hob.lines.arrive[0]);
    expect(regularLine(hob, 'arrive', 1)).toBe(hob.lines.arrive[1]);
    expect(regularLine(hob, 'arrive', hob.lines.arrive.length)).toBe(hob.lines.arrive[0]);
  });
});

describe('who comes in (pickRegular: no rng)', () => {
  it('only every REGULAR_EVERY-th guest id, only with their favourite or a taste on the menu, never twice at once', () => {
    expect(pickRegular(-(REGULAR_EVERY + 1), ['root_ale'], [])).toBeNull();
    expect(pickRegular(-REGULAR_EVERY, ['eel_pie_none'], [])).toBeNull();
    const r = pickRegular(-REGULAR_EVERY, ['root_ale'], []);
    expect(r).not.toBeNull();
    expect(regularWish(r!, 'root_ale')).not.toBeNull();
    expect(pickRegular(-REGULAR_EVERY, ['root_ale'], [])).toBe(r); // deterministic
    const onlyHob = REGULARS.filter((x) => regularWish(x, 'root_ale') !== null);
    expect(pickRegular(-REGULAR_EVERY, ['root_ale'], onlyHob.map((x) => x.id))).toBeNull();
  });

  it('over many ids every regular whose menu is on comes in turn', () => {
    const all = REGULARS.flatMap((r) => [r.favourite]);
    const got = new Set<string>();
    for (let k = 1; k <= 60; k++) got.add(pickRegular(-k * REGULAR_EVERY, all, [])!.id);
    expect(got.size).toBe(REGULARS.length);
  });
});

describe('the regular tip stays inside the house-bonus cap (never extra gems)', () => {
  it('houseBonus: the regular part is paid last, only what the cap leaves', () => {
    expect(houseBonus(40, 3, 2, 2)).toEqual({ regular: 2, menu: 3, seat: 2, total: 7 });
    expect(houseBonus(20, 3, 1, 2)).toEqual({ menu: 3, seat: 1, total: 4 }); // the cap (4) is full: the regular adds nothing
    expect(houseBonus(60, 1, 0, 2)).toEqual({ regular: 2, menu: 1, seat: 0, total: 3 });
    expect(houseBonus(9, 0, 0, 2)).toEqual({ regular: 1, menu: 0, seat: 0, total: 1 });
  });

  it('property: total <= cap, parts add up, the old bonus is unchanged without a regular', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 4 }), (price, menu, seat, reg) => {
        const h = houseBonus(price, menu, seat, reg);
        expect(h.total).toBeLessThanOrEqual(houseBonusCap(price));
        expect(h.menu + h.seat + (h.regular ?? 0)).toBe(h.total);
        const old = houseBonus(price, menu, seat);
        expect(h.menu).toBe(old.menu);
        expect(h.seat).toBe(old.seat);
      }),
    );
  });

  it('makeOrder: a regular order pays at most the cap over the plain coins', () => {
    const offer = { id: 'root_ale', price: 40, baseValue: 10 } as never;
    const o = makeOrder(offer, [offer], 0, [], REGULAR_FAV_GEMS);
    expect(o.extra?.regular).toBe(REGULAR_FAV_GEMS);
    expect(o.coins - coinsFor('root_ale', 40)).toBeLessThanOrEqual(houseBonusCap(40));
    expect(makeOrder(offer, [offer], 0, [], 0).extra).toBeUndefined();
  });
});

describe('meeting a regular (Player.seen, no SAVE bump)', () => {
  it('counts visits, the first one is a first meeting, the Book rows show them', () => {
    const s0 = withAle();
    expect(regularsMet(s0.player.seen)).toBe(0);
    const a = meetRegular(s0, 'hob_wicket', 5);
    expect(a.first).toBe(true);
    expect(a.visits).toBe(1);
    const b = meetRegular(a.state, 'hob_wicket', 9);
    expect(b.first).toBe(false);
    expect(regularVisits(b.state.player.seen, 'hob_wicket')).toBe(2);
    expect(b.state.player.seen[regularKey('hob_wicket')]!.firstSeenAt).toBe(5);
    expect(b.state.player.wallet).toEqual(s0.player.wallet);
    const rows = regularRows(b.state.player.seen, ['root_ale']);
    expect(rows.find((r) => r.id === 'hob_wicket')).toMatchObject({ name: 'Hob Wicket', met: true, visits: 2, favOnMenu: true });
    expect(rows.find((r) => r.id === 'linnet_ash')).toMatchObject({ name: '???', met: false, favOnMenu: false });
  });

  it('is noted once on a running night, and the card lists them', () => {
    const s = withAle();
    const r = startNight(s, 0, menuOffers(s).length);
    if (!('state' in r)) throw new Error('refused');
    let t = noteNightRegular(r.state.tavern, 'hob_wicket');
    t = noteNightRegular(t, 'hob_wicket');
    t = noteNightRegular(t, 'tam_rook');
    expect(t.night!.regulars).toEqual(['hob_wicket', 'tam_rook']);
    expect(nightRegularsLine(t.night!.regulars)).toBe('Regulars tonight: Hob Wicket, Tam Rook');
    expect(nightRegularsLine([])).toBeNull();
    expect(noteNightRegular(s.tavern, 'hob_wicket')).toBe(s.tavern); // no night: nothing
    const ended = { ...t, night: { ...t.night!, ended: 'done' as const } };
    expect(nightCard(ended)!.regulars).toEqual(['hob_wicket', 'tam_rook']);
  });
});

describe('regulars in the live tavern', () => {
  it('a lone guest with the right id comes as a regular, orders their favourite, says their lines, pays inside the cap', () => {
    let s: GameState = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
    const rng = seededRng(7);
    const regs = new Map<number, Guest>();
    const said: string[] = [];
    expect(REGULARS_ENABLED).toBe(true); // the game has them on; the older seeded rules tests step without them (tavernTest.ts)
    expect(tavernWorld(s).regulars).toBe(false);
    for (let t = SHOP_TICK_MS; t <= NIGHT_MS * 3; t += SHOP_TICK_MS) {
      const r = stepTavern(s, { ...tavernWorld(s), regulars: true }, SHOP_TICK_MS, rng, t);
      for (const g of r.state.tavern.guests) if (g.regular && g.order) regs.set(g.id, g);
      for (const e of r.events as TavernEvent[]) if (e.t === 'say') said.push(e.text);
      s = tidy(serveAll(refillTaps(r.state, t), rng), t);
    }
    expect(regs.size).toBeGreaterThan(0);
    for (const g of regs.values()) {
      const r = regularOf(g.regular)!;
      expect(Math.abs(g.id) % REGULAR_EVERY).toBe(0);
      expect(g.groupId).toBe(g.id);
      expect(regularWish(r, g.order!.item)).not.toBeNull();
      const extra = (g.order!.extra?.menu ?? 0) + (g.order!.extra?.seat ?? 0) + (g.order!.extra?.regular ?? 0);
      expect(extra).toBeLessThanOrEqual(houseBonusCap(g.order!.price));
      expect(regularVisits(s.player.seen, r.id)).toBeGreaterThan(0);
    }
    const lines = REGULARS.flatMap((r) => [...r.lines.arrive, ...r.lines.fav]);
    expect(said.some((t) => lines.includes(t))).toBe(true);
  });
});
