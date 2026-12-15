import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BIG_TRAY_MAX, GUEST_PATIENCE_MS, PITCHER_MIN, SERVE_QUEUE_MAX, TRAY_MAX } from './config.ts';
import type { GameState } from './gameState.ts';
import { deliverOrder } from './guests.ts';
import { grabAll } from './guestsBar.ts';
import { gradeLastPour, pitcherFor, pitcherGroup, pitcherUnlocked, serveQueueMaxFor, trayMaxFor } from './pitcher.ts';
import { deliverPitcher } from './pitcherServe.ts';
import { RENOWN_RANKS } from './renown.ts';
import { seededRng } from './rng.ts';
import { pourOrder, requestServe, type Guest } from './tavern.ts';
import { withAle } from './tavernTest.ts';
import { ledgerMaterials } from './testState.ts';
import { takeMug } from './tray.ts';

const renownAt = (rank: number): number => RENOWN_RANKS.find((k) => k.rank === rank)!.renown;

function guest(s: GameState, id: number, item: string, groupId: number, extra: Partial<Guest> = {}): Guest {
  return {
    id, kind: 'browser', look: s.look, x: 0, y: 0, facing: 'down', path: [], speed: 72, phase: 'order', groupId, seat: { uid: 3, index: -id },
    seated: true, tolerance: 1, waitMs: 0, order: { item: item as never, price: 9, coins: 9 }, patienceMs: GUEST_PATIENCE_MS, warned: false,
    talkInMs: 5000, sipInMs: 0, reaction: 'smile', kind2: 'table', ...extra,
  };
}
/** The start tavern with 6 root ale on the tap, these guests and this renown. */
function tavern(gs: (s: GameState) => Guest[], renown: number): GameState {
  const s = withAle();
  return { ...s, tavern: { ...s.tavern, guests: gs(s), renown } };
}
const table3 = (s: GameState): Guest[] => [guest(s, -1, 'root_ale', 7), guest(s, -2, 'root_ale', 7), guest(s, -3, 'root_ale', 7)];
const tapMugs = (s: GameState): number => s.tavern.taps.reduce((n, t) => n + t.mugs, 0);

describe('D22 the pitcher round', () => {
  it('is locked before its renown rank (the first hour pours one mug per hold, as before)', () => {
    const s = tavern(table3, renownAt(2) - 1);
    expect(pitcherUnlocked(s.tavern)).toBe(false);
    const p = pourOrder(requestServe(s, -1)!)!;
    expect(p.empty).toBe(false);
    expect(p.state.tavern.tray).toEqual([{ item: 'root_ale' }]);
    expect(p.empty === false && p.pitcher).toBeUndefined();
  });

  it('one pour fills a pitcher for a whole table that ordered the same drink: its mugs off one tap, tagged, the queue cleared of them', () => {
    let s = tavern(table3, renownAt(2));
    s = requestServe(requestServe(s, -1)!, -2)!;
    const before = tapMugs(s);
    const p = pourOrder(s)!;
    expect(p.empty).toBe(false);
    if (p.empty) return;
    expect(p.pitcher).toEqual([-1, -2, -3]);
    expect(p.state.tavern.tray).toEqual([{ item: 'root_ale', pitcher: 7 }, { item: 'root_ale', pitcher: 7 }, { item: 'root_ale', pitcher: 7 }]);
    expect(tapMugs(p.state)).toBe(before - 3);
    expect(p.state.tavern.serveQueue).toEqual([]);
    expect(p.state.player.materials).toEqual(ledgerMaterials(p.state)); // the tap mugs are not bag items: the bag is untouched
  });

  it('needs the whole group, the same drink, table guests, room on the tray and mugs on one tap', () => {
    const r = renownAt(2);
    const mixed = tavern((s) => [guest(s, -1, 'root_ale', 7), guest(s, -2, 'root_ale', 7), guest(s, -3, 'carrot_cider', 7)], r);
    expect(pitcherGroup(mixed.tavern, -1, 6, 3)).toBeNull();
    const pair = tavern((s) => [guest(s, -1, 'root_ale', 7), guest(s, -2, 'root_ale', 7)], r);
    expect(PITCHER_MIN).toBe(3);
    expect(pitcherGroup(pair.tavern, -1, 6, 3)).toBeNull();
    const oneEating = tavern((s) => [guest(s, -1, 'root_ale', 7), guest(s, -2, 'root_ale', 7), guest(s, -3, 'root_ale', 7, { phase: 'eat' })], r);
    expect(pitcherGroup(oneEating.tavern, -1, 6, 3)).toBeNull();
    const bar = tavern((s) => table3(s).map((g) => ({ ...g, kind2: 'bar' as const })), r);
    expect(pitcherGroup(bar.tavern, -1, 6, 3)).toBeNull();
    const ok = tavern(table3, r);
    expect(pitcherGroup(ok.tavern, -2, 6, 3)).toEqual([-2, -1, -3]);
    expect(pitcherGroup(ok.tavern, -1, 2, 3)).toBeNull(); // the tap holds 2
    expect(pitcherGroup(ok.tavern, -1, 6, 2)).toBeNull(); // 2 free tray slots
    expect(pitcherGroup(ok.tavern, -1, 6, 3, false)).toBeNull(); // kill switch
  });

  it('never leaves another guest short: mugs of that drink already on the tray belong to the others first', () => {
    const r = renownAt(2);
    const s = tavern(table3, r);
    expect(pitcherGroup({ ...s.tavern, tray: [{ item: 'root_ale' }] }, -1, 6, 3)).toBeNull(); // 3 wait, 1 on the tray: a pitcher of 3 would be one too many
    const four = tavern((x) => [...table3(x), guest(x, -4, 'root_ale', 9)], r);
    expect(pitcherGroup({ ...four.tavern, tray: [{ item: 'root_ale' }] }, -1, 6, 4)).toEqual([-1, -2, -3]);
  });

  it('one carry serves the whole table; each mug pays exactly what three single mugs pay (price, pour tip, renown), the whole round comes by itself', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.integer({ min: 1, max: 1000 }), (perfect, seed) => {
        const s0 = tavern(table3, renownAt(2));
        const p = pourOrder(requestServe(s0, -1)!)!;
        if (p.empty) throw new Error('empty');
        const poured = { ...p.state, tavern: { ...p.state.tavern, tray: gradeLastPour(p.state.tavern.tray, 3, perfect) } };
        const jug = deliverPitcher(poured, seededRng(seed), -2, 0)!;
        expect(jug.served.map((d) => d.guestId)).toEqual([-2, -1, -3]);
        expect(jug.state.tavern.tray).toEqual([]);
        expect(jug.served.at(-1)!.round).not.toBeNull(); // a whole round
        // The same three served by three single mugs with the same grade.
        let plain: GameState = { ...s0, tavern: { ...s0.tavern, tray: [1, 2, 3].map(() => ({ item: 'root_ale' as const, perfect })) } };
        for (const id of [-2, -1, -3]) plain = deliverOrder(plain, seededRng(seed), id, 0)!.state;
        const coins = (s: GameState): number[] => s.tavern.guests.map((g) => g.order!.coins);
        expect(coins(jug.state)).toEqual(coins(plain));
        expect(jug.state.tavern.renown).toBe(plain.tavern.renown);
        expect(jug.state.player.materials).toEqual(plain.player.materials); // nothing extra lands in the bag
      }),
      { numRuns: 30 },
    );
  });

  it('a pitcher mug is never taken for a guest outside its table while a plain mug is there; others on the tray stay; a left guest leaves a tagged mug', () => {
    expect(takeMug([{ item: 'root_ale', pitcher: 7, perfect: true }, { item: 'root_ale' }], 'root_ale')!.mug).toEqual({ item: 'root_ale' });
    expect(takeMug([{ item: 'root_ale', pitcher: 7 }], 'root_ale')!.mug).toEqual({ item: 'root_ale', pitcher: 7 }); // still any guest's, if it is all there is
    const s = tavern((x) => [...table3(x), guest(x, -4, 'carrot_cider', 9)], renownAt(2));
    const tray = [{ item: 'carrot_cider' as const }, { item: 'root_ale' as const, pitcher: 7 }, { item: 'root_ale' as const, pitcher: 7 }, { item: 'root_ale' as const, pitcher: 7 }];
    const gone = { ...s, tavern: { ...s.tavern, tray, guests: s.tavern.guests.map((g) => (g.id === -3 ? { ...g, phase: 'leave' as const } : g)) } };
    expect(pitcherFor(gone.tavern, -4)).toBeNull();
    const d = deliverPitcher(gone, seededRng(1), -1)!;
    expect(d.served.map((x) => x.guestId)).toEqual([-1, -2]);
    expect(d.state.tavern.tray).toEqual([{ item: 'carrot_cider' }, { item: 'root_ale', pitcher: 7 }]);
    expect(deliverPitcher(gone, seededRng(1), -4)).toBeNull();
  });

  it('gradeLastPour grades the mugs one hold put on the tray', () => {
    const t = [{ item: 'root_ale' as const }, { item: 'root_ale' as const, pitcher: 1 }, { item: 'root_ale' as const, pitcher: 1 }];
    expect(gradeLastPour(t, 2, true).map((m) => m.perfect)).toEqual([undefined, true, true]);
    expect(gradeLastPour(t, 1, false).map((m) => m.perfect)).toEqual([undefined, undefined, false]);
  });
});

describe('D22 the big tray', () => {
  it('holds TRAY_MAX before its rank and BIG_TRAY_MAX from it; the serve queue follows', () => {
    const s = withAle();
    expect(trayMaxFor(s)).toBe(TRAY_MAX);
    expect(serveQueueMaxFor(s)).toBe(SERVE_QUEUE_MAX);
    const big = { ...s, tavern: { ...s.tavern, renown: renownAt(3) } };
    expect(trayMaxFor(big)).toBe(BIG_TRAY_MAX);
    expect(serveQueueMaxFor(big)).toBe(BIG_TRAY_MAX);
    expect(trayMaxFor({ ...big, tavern: { ...big.tavern, renown: renownAt(3) - 1 } })).toBe(TRAY_MAX);
    // The Steady hands skill (+1) still counts before the rank, never past the big tray.
    const skilled: GameState = { ...s, player: { ...s.player, skills: { ranks: { steady_hands: 1 }, respecs: 0 } } };
    expect(trayMaxFor(skilled)).toBe(TRAY_MAX + 1);
    expect(trayMaxFor({ ...skilled, tavern: big.tavern })).toBe(BIG_TRAY_MAX);
  });

  it('with the big tray five single mugs fit and grab all queues five', () => {
    let s = tavern((x) => [1, 2, 3, 4, 5].map((k) => guest(x, -k, 'root_ale', 100 + k)), renownAt(3));
    const g = grabAll(s)!;
    expect(g.queued).toHaveLength(5);
    s = g.state;
    for (let k = 1; k <= 5; k++) s = (pourOrder(s) as { state: GameState }).state;
    expect(s.tavern.tray).toHaveLength(5);
    expect(pourOrder(s)).toBeNull();
  });
});
