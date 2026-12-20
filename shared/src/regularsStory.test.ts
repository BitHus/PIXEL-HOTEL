import { describe, expect, it } from 'vitest';
import { getClothing } from './clothing.ts';
import { LOOK_COLORS, REGULAR_HEART_STEPS, REGULAR_REQUEST_EVERY, REGULAR_REQUEST_POINTS, REGULAR_USUAL_HEARTS, SHOP_TICK_MS } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { deliverOrder, makeOrder, stepTavern, type TavernEvent } from './guests.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { PALETTE_NAMES } from './palette.ts';
import { REGULARS, regularKey, regularOf } from './regulars.ts';
import {
  favouriteSeat,
  friendPoints,
  friendView,
  HEARTS_MAX,
  heartsFor,
  keepsakeGiven,
  noteRequestServed,
  noteUsualRight,
  openRequest,
  regularHearts,
  regularLook,
  requestDue,
  requestKey,
  requestLine,
  storyKey,
  storyTold,
  tellStory,
  usualDue,
  usualHit,
  usualKnown,
  usualRiddle,
} from './regularsStory.ts';
import { riddleOpen } from './riddle.ts';
import { guessRiddle, riddleChoices } from './riddleGuess.ts';
import { seededRng } from './rng.ts';
import { loadTap } from './taps.ts';
import { countInInventory } from './inventory.ts';
import { menuOffers, type Guest } from './tavern.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';
import type { SeenMap } from './types.ts';

const hob = regularOf('hob_wicket')!;
const seenOf = (o: Record<string, number>): SeenMap => Object.fromEntries(Object.entries(o).map(([k, count]) => [k, { count, firstSeenAt: 0 }]));
const visits = (id: string, n: number): SeenMap => seenOf({ [regularKey(id)]: n });

describe('RG2 data: every regular has a look, a seat, requests, a five-step story and a keepsake', () => {
  it('looks: today\'s clothes in the right slots, never ultra rare or legendary, colours from the look lists', () => {
    const keys = new Set<string>();
    for (const r of REGULARS) {
      const l = r.look!;
      expect(l, r.id).toBeDefined();
      const slots = { top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer', back: 'back', hand: 'hand', face: 'face', shoesStyle: 'shoes' } as const;
      for (const [k, slot] of Object.entries(slots)) {
        const id = l[k as keyof typeof slots];
        if (!id) continue;
        const c = getClothing(id) as { slot: string; rank: string } | undefined;
        expect(c, `${r.id} ${k} ${id}`).toBeDefined();
        expect(c!.slot, `${r.id} ${id}`).toBe(slot);
        expect(['common', 'rare'], `${r.id} ${id}`).toContain(c!.rank);
      }
      const ix = (n: string) => PALETTE_NAMES.indexOf(n as never);
      expect(LOOK_COLORS.skin, r.id).toContain(ix(l.skin));
      expect(LOOK_COLORS.top, r.id).toContain(ix(l.shirt));
      expect(LOOK_COLORS.bottoms, r.id).toContain(ix(l.legs));
      const look = regularLook(r);
      expect(look.top).toBe(l.top);
      expect(look.shirt).toBe(ix(l.shirt));
      keys.add([l.top, l.hat ?? '', l.shirt].join('|'));
    }
    expect(keys.size).toBe(REGULARS.length); // six different silhouettes / colours
  });

  it('seats are real seat types; requests are real drinks or dishes and not their favourite; five story steps at reading length; a bound keepsake', () => {
    const keepsakes = new Set<string>();
    for (const r of REGULARS) {
      expect(r.seats!.length, r.id).toBeGreaterThan(0);
      for (const t of r.seats!) expect(getFurnitureType(t).seats.length, `${r.id} ${t}`).toBeGreaterThan(0);
      expect(r.seatName!.length).toBeGreaterThan(0);
      for (const a of r.asks!) {
        expect(isMaterialId(a), `${r.id} ${a}`).toBe(true);
        expect(['drink', 'food'], a).toContain(getMaterialType(a as never).group);
        expect(a).not.toBe(r.favourite);
      }
      expect(r.story).toHaveLength(HEARTS_MAX);
      for (const line of r.story!) expect(line.length, line).toBeLessThanOrEqual(72);
      const k = getFurnitureType(r.keepsake!);
      expect(k.inCatalog).toBe(false);
      expect(k.noDrop).toBe(true);
      expect(k.baseValue).toBe(0);
      expect(k.appeal).toBe(0);
      keepsakes.add(k.id);
    }
    expect(keepsakes.size).toBe(REGULARS.length);
  });
});

describe('friendship (Player.seen, no SAVE bump)', () => {
  it('points = visits + requests x REGULAR_REQUEST_POINTS + usuals right; hearts by the steps', () => {
    expect(heartsFor(0)).toBe(0);
    expect(heartsFor(REGULAR_HEART_STEPS[0])).toBe(1);
    expect(heartsFor(REGULAR_HEART_STEPS[HEARTS_MAX - 1]!)).toBe(HEARTS_MAX);
    expect(heartsFor(999)).toBe(HEARTS_MAX);
    const seen = seenOf({ [regularKey('hob_wicket')]: 2, [requestKey('hob_wicket')]: 1, 'regular_usual:hob_wicket': 1 });
    expect(friendPoints(seen, 'hob_wicket')).toBe(2 + REGULAR_REQUEST_POINTS + 1);
    expect(regularHearts(visits('hob_wicket', 1), 'hob_wicket')).toBe(1); // the first visit = one heart (old saves count their visits)
  });

  it('requests: from the first heart, in order, now and then (every REGULAR_REQUEST_EVERY-th visit), none left after the last', () => {
    expect(openRequest({}, hob)).toBeNull();
    expect(openRequest(visits('hob_wicket', 1), hob)).toBe(hob.asks![0]);
    expect(requestDue(visits('hob_wicket', REGULAR_REQUEST_EVERY), hob)).toBe(hob.asks![0]);
    expect(requestDue(visits('hob_wicket', REGULAR_REQUEST_EVERY + 1), hob)).toBeNull();
    let seen = visits('hob_wicket', 2);
    seen = noteRequestServed(seen, 'hob_wicket', 1);
    expect(openRequest(seen, hob)).toBe(hob.asks![1]);
    for (let i = 0; i < 5; i++) seen = noteRequestServed(seen, 'hob_wicket', 1);
    expect(openRequest(seen, hob)).toBeNull();
    expect(requestLine('ask', 'Potato stew', 0)).toBe('Could you make potato stew one day?');
  });

  it('varies the words on request visits even when the same dish is still missing', () => {
    const due = [1, 2, 3].map(n => n * REGULAR_REQUEST_EVERY);
    for (const n of due) expect(requestDue(visits(hob.id, n), hob)).toBe('potato_stew');
    const lines = (moment: 'ask' | 'order' | 'thanks') => due.map(n => requestLine(moment, 'Potato stew', n));
    expect(new Set(lines('ask')).size).toBe(3);
    for (const moment of ['order', 'thanks'] as const) {
      const [first, second, third] = lines(moment);
      expect(second).not.toBe(first);
      expect(third).not.toBe(second);
    }
    for (const line of [...lines('ask'), ...lines('order')]) expect(line).toContain('potato stew');
  });

  it('the story is told one step per heart, the last step gives the keepsake once through the ledger (no gems, no gold)', () => {
    let s: GameState = withAle();
    s = { ...s, player: { ...s.player, seen: { ...s.player.seen, ...visits('hob_wicket', 1) } } };
    const a = tellStory(s, hob, 10)!;
    expect(a.text).toBe(hob.story![0]);
    expect(a.step).toBe(1);
    expect(tellStory(a.state, hob, 11)).toBeNull(); // one heart, one step
    // Full friendship: the remaining steps come one at a time; the fifth gives the keepsake.
    let t: GameState = { ...a.state, player: { ...a.state.player, seen: { ...a.state.player.seen, [regularKey('hob_wicket')]: { count: 50, firstSeenAt: 0 } } } };
    const said: string[] = [];
    let keepsake: string | null = null;
    for (let i = 0; i < 6; i++) {
      const r = tellStory(t, hob, 20 + i);
      if (!r) break;
      said.push(r.text);
      keepsake ??= r.keepsake;
      t = r.state;
    }
    expect(said).toEqual(hob.story!.slice(1));
    expect(keepsake).toBe(hob.keepsake);
    expect(storyTold(t.player.seen, hob)).toBe(HEARTS_MAX);
    expect(keepsakeGiven(t.player.seen, hob)).toBe(true);
    expect(countInInventory(t.items, hob.keepsake!)).toBe(1);
    expect(t.player.wallet).toEqual(s.player.wallet);
    expect(t.ledger.at(-1)).toMatchObject({ reason: 'keepsake' });
    // Told twice never gives a second keepsake.
    const again = { ...t, player: { ...t.player, seen: { ...t.player.seen, [storyKey('hob_wicket')]: { count: HEARTS_MAX - 1, firstSeenAt: 0 } } } };
    expect(countInInventory(tellStory(again, hob, 99)!.state.items, hob.keepsake!)).toBe(1);
  });

  it('the usual: from REGULAR_USUAL_HEARTS; any tier of the favourite counts; the Book writes it down once poured right', () => {
    const at = REGULAR_HEART_STEPS[REGULAR_USUAL_HEARTS - 1]!;
    expect(usualDue(visits('hob_wicket', at - 1), hob)).toBe(false);
    expect(usualDue(visits('hob_wicket', at), hob)).toBe(true);
    expect(usualHit('root_ale_aged', 'root_ale')).toBe(true);
    expect(usualHit('root_ale', 'sweetmead')).toBe(false);
    expect(usualKnown(noteUsualRight({}, 'hob_wicket', 1), 'hob_wicket')).toBe(true);
    const f = friendView(noteUsualRight(visits('hob_wicket', 3), 'hob_wicket', 1), hob);
    expect(f).toMatchObject({ hearts: 2, usual: 'root_ale', storyLength: 5, story: [], keepsake: hob.keepsake, keepsakeGiven: false });
  });

  it('favourite seat: the first free seat of their list, else none', () => {
    const free = [{ uid: 1 }, { uid: 2 }, { uid: 3 }];
    const types: Record<number, string> = { 1: 'bar_stool', 2: 'chair', 3: 'bench' };
    expect(favouriteSeat(hob, free, (u) => types[u])).toEqual({ uid: 3 });
    expect(favouriteSeat(hob, free.slice(0, 2), (u) => types[u])).toBeNull();
  });
});

/** Root ale on the taps; one seated guest -1 who is Hob with this order. */
function withHob(visitCount: number, order: Guest['order']): GameState {
  let s = refillTaps(applyChange(withAle(), { reason: 'debug', materials: { root_ale: 40, sweetmead: 4 } }, 0)!, 0);
  s = loadTap(s, s.items.find((i) => i.typeId === 'tap_stand')!.uid, 1, 'sweetmead', 4, 0)!;
  const g: Guest = {
    id: -4, kind: 'browser', look: regularLook(hob), x: 0, y: 0, facing: 'down', path: [], speed: 72, phase: 'order', groupId: -4, seat: { uid: 3, index: 0 },
    seated: true, tolerance: 1, waitMs: 0, order, patienceMs: 60_000, warned: false, talkInMs: 5000, sipInMs: 0, reaction: null, regular: 'hob_wicket',
  };
  return { ...s, player: { ...s.player, seen: { ...s.player.seen, ...visits('hob_wicket', visitCount) } }, tavern: { ...s.tavern, guests: [g] } };
}

describe('F5-1 the usual (a riddle with no clue and no ticket)', () => {
  const ale = () => menuOffers(withAle()).find((o) => o.id === 'root_ale')!;
  const usualOrder = () => ({ ...makeOrder(ale(), [ale()], 0), riddle: usualRiddle(hob, 'root_ale', 0, 1) });

  it('right pick: the same order (no tip), one friendship point', () => {
    const s = withHob(10, usualOrder());
    expect(riddleOpen(s.tavern.guests[0]!.order)).toBe(true);
    expect(riddleChoices(s, -4)).toContain('root_ale');
    const r = guessRiddle(s, -4, 'root_ale', 5)!;
    expect(r).toMatchObject({ hit: true, tip: 0 });
    const o = r.state.tavern.guests[0]!.order!;
    expect(o.item).toBe('root_ale');
    expect(o.coins).toBe(usualOrder().coins);
    expect(riddleOpen(o)).toBe(false);
    expect(friendPoints(r.state.player.seen, 'hob_wicket')).toBe(11);
  });

  it('wrong pick: a laugh, the ticket shows THEIR usual, nothing lost, no point', () => {
    const s = withHob(10, usualOrder());
    expect(riddleChoices(s, -4)).toContain('sweetmead');
    const r = guessRiddle(s, -4, 'sweetmead', 5)!;
    expect(r.hit).toBe(false);
    const o = r.state.tavern.guests[0]!.order!;
    expect(o.item).toBe('root_ale');
    expect(riddleOpen(o)).toBe(false);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(friendPoints(r.state.player.seen, 'hob_wicket')).toBe(10);
  });

  it('a request handed over counts once (deliverOrder)', () => {
    const order = { ...makeOrder(ale(), [ale()], 0), request: true as const };
    let s = withHob(2, order);
    s = { ...s, tavern: { ...s.tavern, tray: [{ item: 'root_ale' }] } };
    const r = deliverOrder(s, seededRng(1), -4, 9)!;
    expect(r).not.toBeNull();
    expect(r.state.player.seen[requestKey('hob_wicket')]!.count).toBe(1);
  });
});

describe('RG2 in the live tavern', () => {
  it('regulars wear their own look, tell their story as friendship grows, request things, order the usual, and never pay more than the cap', () => {
    let s: GameState = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 900, sweetmead: 900 } }, 0)!, 0);
    const stand = s.items.find((i) => i.typeId === 'tap_stand')!.uid;
    s = loadTap(s, stand, 1, 'sweetmead', 12, 0)!; // two things on the menu: the usual needs something to remember
    const rng = seededRng(11);
    const said: string[] = [];
    let usuals = 0;
    const wallet0 = s.player.wallet.gems;
    for (let t = SHOP_TICK_MS; t <= 3 * 60 * 60_000; t += SHOP_TICK_MS) {
      const r = stepTavern(s, { ...tavernWorld(s), regulars: true, riddles: true }, SHOP_TICK_MS, rng, t);
      for (const e of r.events as TavernEvent[]) if (e.t === 'say') said.push(e.text);
      s = r.state;
      // Pick every usual right; serve everything.
      for (const g of s.tavern.guests) {
        if (g.regular && g.phase === 'order' && riddleOpen(g.order)) {
          const u = guessRiddle(s, g.id, g.order!.riddle!.answer, t);
          if (u) {
            s = u.state;
            usuals++;
          }
        }
      }
      s = refillTaps(s, t);
      if (s.tavern.taps.some((x) => x.standUid === stand && x.slot === 1 && x.mugs < 4)) s = loadTap(s, stand, 1, 'sweetmead', 8, t) ?? s;
      s = tidy(serveAll(s, rng), t);
    }
    const hobSeen = friendView(s.player.seen, hob);
    expect(regularHearts(s.player.seen, 'hob_wicket')).toBeGreaterThanOrEqual(2);
    expect(said).toContain(hob.story![0]);
    expect(hobSeen.story[0]).toBe(hob.story![0]);
    expect(usuals).toBeGreaterThan(0);
    for (const g of s.tavern.guests) if (g.regular === 'hob_wicket') expect(g.look).toEqual(regularLook(hob));
    expect(s.player.wallet.gems).toBeGreaterThanOrEqual(wallet0); // nothing is ever taken
  });
});
