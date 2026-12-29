import { describe, expect, it } from 'vitest';
import { caskTier, cellarPartyLine, getDrinkType, ripenMinutes, type Cask, type Guest, type Room } from '@pixel-hotel/shared';
import { bedsLine, cellarLedger, ledgerTime, rowName, tasteLine, waitingLine } from './ledgerText.ts';

const MIN = 60_000;
const m = ripenMinutes('root_ale');
const cask = (slot: number, ageMin: number, now: number): Cask => ({ rackUid: 1, slot, drink: 'root_ale', mugs: 8, startedAt: now - ageMin * MIN }) as Cask;
const now = 10_000 * MIN;

describe('cellarLedger', () => {
  it('announces group orders on an empty slate and compares the whole batch at both stages', () => {
    expect(cellarLedger([], {}, now, null, []).party).toBe(cellarPartyLine(now));
    const rows = cellarLedger([cask(0, 0, now), cask(1, m.vintage, now)], {}, now, null, []).rows;
    expect(rows[1]!.value).toBe(`72 gems now · ${8 * getDrinkType('root_ale_aged').baseValue} aged`);
    expect(rows[0]!.value).toBe(`${8 * getDrinkType('root_ale_vintage').baseValue} gems now`);
  });
  it('only reminds the cellar keeper of preferences of regulars they have met', () => {
    const seen = { 'regular:hob_wicket': { count: 1, firstSeenAt: 0 } };
    const rack = [cask(0, 0, now)];
    expect(cellarLedger(rack, {}, now, null, []).rows[0]!.fan).toBe('');
    expect(cellarLedger(rack, {}, now, null, [], undefined, [], [], seen).rows[0]!.fan).toBe('Hob likes it fresh');
  });
  it('marks only batches outside the cellar for the upstairs route', () => {
    const here = cask(0, 0, now);
    const above = { ...here, rackUid: 2 };
    const { rows } = cellarLedger([here, above], {}, now, null, [], undefined, [{ uid: 1 }]);
    expect(rows.map(r => r.upstairs)).toEqual([false, true]);
    expect(rowName(rows[1]!)).toContain('Go upstairs');
  });
  it('puts what is ready first, then what changes soonest', () => {
    const l = cellarLedger([cask(0, 0, now), cask(1, m.vintage + 1, now), cask(2, m.aged - 1, now)], { 1: 'vintage' }, now, null, []);
    expect(l.rows.map((r) => r.slot)).toEqual([1, 2, 0]);
    expect(l.rows[0]).toMatchObject({ best: true, say: 'Ready' });
    expect(l.rows[1]!.say).toMatch(/^Aged in /);
    expect(rowName(l.rows[0]!)).toBe('8 × Root ale');
  });
  it('a reserve rack is not ready at vintage', () => {
    const c = cask(0, m.vintage, now);
    expect(caskTier(c, now, 'reserve')).toBe('vintage');
    expect(cellarLedger([c], { 1: 'reserve' }, now, null, []).rows[0]).toMatchObject({ best: false });
  });
  it('counts the beds of a cellar and the open orders upstairs', () => {
    const room = { kind: 'cellar', plants: { '0,2': { seed: 'x', plantedAt: 0, readyAt: now - 1 }, '0,3': { seed: 'x', plantedAt: 0, readyAt: now + 1 } } } as unknown as Room;
    const guests = [{ phase: 'order', order: { item: 'root_ale' } }, { phase: 'eat', order: null }] as unknown as Guest[];
    const l = cellarLedger([], {}, now, room, guests);
    expect(l.beds).toEqual({ ripe: 1, growing: 1 });
    expect(l.waiting).toBe(1);
    expect(bedsLine(l.beds!)).toBe('Beds: 1 ripe, 1 growing');
    expect(cellarLedger([], {}, now, { ...room, kind: 'shop' } as Room, []).beds).toBeNull();
  });
});

describe('the words', () => {
  it('reads times and people plainly', () => {
    expect(ledgerTime(125 * MIN)).toBe('2 h 5 min');
    expect(ledgerTime(120 * MIN)).toBe('2 h');
    expect(ledgerTime(27.4 * MIN)).toBe('28 min');
    expect(ledgerTime(59.5 * MIN)).toBe('1 h');
    expect(waitingLine(1)).toBe('1 guest waiting');
    expect(waitingLine(3)).toBe('3 guests waiting');
  });
  it('a taste tells young, good and ready apart', () => {
    expect(new Set([tasteLine('fresh', false), tasteLine('aged', false), tasteLine('vintage', true)]).size).toBe(3);
  });
});
