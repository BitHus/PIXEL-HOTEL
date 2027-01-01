import { describe, expect, it } from 'vitest';
import { applyChange, carnivalOdds, carnivalView, createNewPlayer } from '@pixel-hotel/shared';
import { clawBlock, fairLive, playLabel, TENT_LINES, oddsLine, pct, playBlock, prizeLine, prizeLineParts, ticketsLine, tokensLine } from './carnivalText.ts';

const SAT = Date.UTC(2026, 11, 5, 12);
const WED = Date.UTC(2026, 11, 2, 10);
const bag = (tickets: number) => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { carnival_ticket: tickets } }, 0)!;

describe('carnival card words', () => {
  it('the Play button names both costs at the claw', () => {
    expect(playLabel(1, false)).toBe('Play (1 ticket)');
    expect(playLabel(1, true)).toBe('Play (1 ticket + 1 claw try)');
  });
  it('music and play cues stop at closing time, also while you are still inside', () => {
    expect(fairLive(true, true)).toBe(true);
    expect(fairLive(true, false)).toBe(false);
    expect(fairLive(false, false)).toBe(false);
  });
  it('every big tent line says there is no show', () => {
    for (const line of TENT_LINES) expect(line).toContain('No show today');
  });
  it('the claw takes no ticket without a try or with an empty case', () => {
    const c = { enabled: true, free: 1, tokens: 0, prizes: [{}] } as unknown as Parameters<typeof clawBlock>[0];
    expect(clawBlock(c)).toBeNull();
    expect(clawBlock({ ...c, free: 0 })).toContain('no tries');
    expect(clawBlock({ ...c, prizes: [] })).toContain('tomorrow');
  });

  it('chances never read 0% for something that can come', () => {
    expect(pct(0.75)).toBe('75%');
    expect(pct(0.045)).toBe('4.5%');
    expect(pct(0.005)).toBe('0.5%');
    expect(pct(0.0004)).toBe('under 0.1%');
  });
  it('every odds row names its rank, its chance and what it can be', () => {
    const rows = carnivalOdds().map(oddsLine);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const r of rows) {
      expect(r.rank.length).toBeGreaterThan(0);
      expect(r.chance).toMatch(/%$/);
      expect(r.kinds).toMatch(/%/);
    }
    expect(rows.some((r) => r.kinds.includes('Tiny follower pet'))).toBe(true);
    expect(rows[0]!.kinds).toContain('gems');
  });
  it('Play is offered only with a ticket at an open fair; the reason is calm', () => {
    expect(playBlock(carnivalView(bag(1), SAT, 0, true), 'darts')).toBeNull();
    expect(playBlock(carnivalView(bag(0), SAT, 0, true), 'darts')).toBe(ticketsLine(0));
    expect(playBlock(carnivalView(bag(1), WED, 0, true, false), 'darts')).toContain('opens at 18:00');
    expect(playBlock(carnivalView(bag(1), SAT, 0, true), 'nope')).not.toBeNull();
    expect(playBlock(carnivalView(bag(1), SAT, 0, false), 'darts')).not.toBeNull();
  });
  it('lines for the bag and the prize', () => {
    expect(ticketsLine(2)).toBe('You have 2 carnival tickets.');
    expect(tokensLine(1)).toBe('You have 1 prize token.');
    expect(prizeLine({ kind: 'gems', rank: 'common', id: 'gem', qty: 2 }, '', false)).toBe('You drew 2 gems.');
    expect(prizeLine({ kind: 'clothing', rank: 'rare', id: 'x', qty: 1 }, 'Red cap', true)).toContain('spare');
    expect(prizeLine({ kind: 'clothing', rank: 'rare', id: 'x', qty: 1 }, 'Red cap', true)).toContain('wardrobe');
    // The card colours the name once: the parts put the sentence back together, and the name is the middle part.
    const parts = prizeLineParts({ kind: 'clothing', rank: 'rare', id: 'x', qty: 1 }, 'Poncho', false);
    expect(parts).toEqual(['You drew ', 'Poncho', '. It is in your wardrobe.']);
    expect(prizeLineParts({ kind: 'gems', rank: 'common', id: 'gem', qty: 2 }, '2 gems', false)).toEqual(['You drew 2 gems.', '', '']);
    expect(prizeLine({ kind: 'furniture', rank: 'rare', id: 'x', qty: 1 }, 'Chair', false)).toContain('bag');
    expect(prizeLine({ kind: 'pet', rank: 'legendary', id: 'pet_ember_mouse', qty: 1 }, 'Ember mouse', false)).toContain('Ember mouse');
  });
});
