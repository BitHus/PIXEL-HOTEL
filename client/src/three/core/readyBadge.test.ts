import { describe, expect, it } from 'vitest';
import { readyFlags, readyTitle, type ReadyInput } from './readyBadge.ts';

const card = (over: Partial<{ filled: boolean; refusal: string | null }> = {}) => ({ slot: 0, item: 'x', qty: 1, gems: 5, renown: 8, have: 1, filled: false, refusal: null, ...over }) as never;
const base: ReadyInput = { questsReady: 0, board: { open: true, cards: [card({ refusal: 'not_enough' })] }, renownPending: 0, clawFree: 3, clawOwned: false };

describe('readyFlags', () => {
  it('shows nothing when nothing waits', () => {
    const f = readyFlags(base);
    expect(f).toMatchObject({ quests: false, board: false, any: false });
    expect(readyTitle(f.boardWhy)).toBe('');
  });
  it('lights quests for a claimable reward', () => {
    expect(readyFlags({ ...base, questsReady: 2 })).toMatchObject({ quests: true, board: false, any: true });
  });
  it('lights the board for a request that can be handed in, not a filled or refused one', () => {
    expect(readyFlags({ ...base, board: { open: true, cards: [card()] } }).boardWhy).toEqual(['commission']);
    expect(readyFlags({ ...base, board: { open: true, cards: [card({ filled: true })] } }).board).toBe(false);
    expect(readyFlags({ ...base, board: { open: false, cards: [card()] } }).board).toBe(false);
    expect(readyFlags({ ...base, board: null }).board).toBe(false);
  });
  it('lights the board for a renown gift and for a free claw try only with the cabinet', () => {
    expect(readyFlags({ ...base, renownPending: 1 }).boardWhy).toEqual(['renown']);
    expect(readyFlags({ ...base, clawOwned: true }).boardWhy).toEqual(['claw']);
    expect(readyFlags({ ...base, clawOwned: true, clawFree: 0 }).board).toBe(false);
  });
  it('lists every reason in the tooltip', () => {
    const f = readyFlags({ ...base, board: { open: true, cards: [card()] }, renownPending: 1, clawOwned: true });
    expect(readyTitle(f.boardWhy)).toBe('Ready: a request you can hand in, a renown gift to collect, a free claw try');
  });
});
