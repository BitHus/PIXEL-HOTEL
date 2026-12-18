import { describe, expect, it } from 'vitest';
import { awaySummary } from './awaySummary.ts';
import { AWAY_MAX_LINES, AWAY_MIN_GAP_MS, MINE_UNLOCK_LEVEL, TREE_REGROW_MS } from './config.ts';
import { seamAt, seamLine } from './dungeon/mineSeam.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';

const H = 3_600_000;
const T0 = Date.UTC(2026, 11, 1, 10, 0, 0);
const base = (): GameState => createNewPlayer(undefined, 0);
const tav = (s: GameState, p: Partial<GameState['tavern']>): GameState => ({ ...s, tavern: { ...s.tavern, ...p } });

describe('awaySummary (welcome back card)', () => {
  it('shows nothing under the gap, with no last-seen time, or when the clock went back', () => {
    const s = tav(base(), { brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: T0 + 1000 }] });
    expect(awaySummary(s, T0, T0 + AWAY_MIN_GAP_MS - 1).show).toBe(false);
    expect(awaySummary(s, 0, T0 + 10 * H).show).toBe(false);
    expect(awaySummary(s, T0 + 5 * H, T0).show).toBe(false);
  });

  it('lists a brew and a batch of dishes that became ready while away, not ones that were ready before', () => {
    const s = tav(base(), {
      brews: [
        { barrelUid: 1, drink: 'root_ale', readyAt: T0 + H },
        { barrelUid: 2, drink: 'root_ale', readyAt: T0 - H },
      ],
      cooks: [{ stoveUid: 3, food: 'roasted_turnip', qty: 3, bonus: 1, readyAt: T0 + H }],
    });
    const r = awaySummary(s, T0, T0 + 3 * H);
    expect(r.show).toBe(true);
    expect(r.lines.map((l) => l.kind)).toEqual(['brewing', 'cooking']);
    expect(r.lines[0]!.count).toBe(1);
    expect(r.lines[1]!.count).toBe(4);
  });

  it('lists ripe plants and regrown trees', () => {
    let s = base();
    const farm = s.rooms.find((r) => r.kind === 'farm')!;
    s = { ...s, rooms: s.rooms.map((r) => (r.id === farm.id ? { ...r, plants: { '1,1': { seed: 'turnip_seed' as never, plantedAt: T0 - H, readyAt: T0 + H } } } : r)) };
    s = { ...s, lakeside: { ...s.lakeside, trees: s.lakeside.trees.map((t, i) => (i === 0 ? { hits: 0, felledAt: T0 + H - TREE_REGROW_MS } : t)) } };
    const r = awaySummary(s, T0, T0 + 4 * H);
    expect(r.lines.map((l) => l.kind)).toEqual(['farm', 'lakeside']);
  });

  it('FH-C1: lists plants that ripened on your land on their own line', () => {
    let s = base();
    s = { ...s, realm: { ...s.realm, plants: { '1,8,1': { seed: 'turnip_seed' as never, plantedAt: T0 - H, readyAt: T0 + H }, '2,8,1': { seed: 'turnip_seed' as never, plantedAt: T0 - H, readyAt: T0 + 2 * H }, '3,8,1': { seed: 'turnip_seed' as never, plantedAt: T0 - 2 * H, readyAt: T0 - H } } } };
    const r = awaySummary(s, T0, T0 + 4 * H);
    const land = r.lines.find((l) => l.kind === 'land')!;
    expect(land.count).toBe(2);
    expect(land.text).toBe('2 plants are ripe on your land.');
  });

  it('lists the lost-and-found drops from the ledger, and a new claw day', () => {
    let s = base();
    s = { ...s, ledger: [{ id: 1, at: T0 + H, playerId: 1, reason: 'pickup', goldDelta: 0, note: 'expired block_break' }] };
    s = tav(s, { claw: { tokens: 0, freeDay: '2026-12-01', freeUsed: 2, pile: null } });
    const r = awaySummary(s, T0, T0 + 20 * H);
    expect(r.lines.map((l) => l.kind)).toEqual(['claw', 'bag']);
  });

  it('a new week names the craving and a new day the board, once renown opened them; quiet before', () => {
    const quiet = awaySummary(base(), T0, T0 + 30 * 24 * H);
    expect(quiet.lines.some((l) => l.kind === 'cravings' || l.kind === 'commissions')).toBe(false);
    const r = awaySummary(tav(base(), { renown: 700 }), T0, T0 + 30 * 24 * H);
    expect(r.lines.map((l) => l.kind)).toEqual(expect.arrayContaining(['commissions', 'cravings']));
  });

  it('is capped, and the words never talk about loss', () => {
    const r = awaySummary(tav(base(), { renown: 700, brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: T0 + H }] }), T0, T0 + 30 * 24 * H);
    expect(r.lines.length).toBeLessThanOrEqual(AWAY_MAX_LINES);
    for (const l of r.lines) expect(l.text).not.toMatch(/lost|missed|expire|hurry|gone|last chance/i);
  });

  it("RT6: a new UTC day names today's seam once the mine is open (a notice), not before the mine level, not on the same day", () => {
    const lvl = (s: GameState, level: number): GameState => ({ ...s, player: { ...s.player, level } });
    const s = tav(lvl(base(), MINE_UNLOCK_LEVEL), { brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: T0 + H }] });
    const next = T0 + 24 * H;
    const line = awaySummary(s, T0, next).lines.find((l) => l.kind === 'mine')!;
    expect(line.text).toBe(`${seamLine(seamAt(next))} in the mine.`);
    expect(line.count).toBe(0);
    expect(awaySummary(s, T0, T0 + 3 * H).lines.some((l) => l.kind === 'mine')).toBe(false);
    expect(awaySummary(tav(lvl(base(), 1), { brews: s.tavern.brews }), T0, next).lines.some((l) => l.kind === 'mine')).toBe(false);
  });
});
