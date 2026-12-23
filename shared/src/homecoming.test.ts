import { describe, expect, it } from 'vitest';
import { awaySummary } from './awaySummary.ts';
import { AWAY_MIN_GAP_MS, HOMECOMING_LONG_MS, HOMECOMING_MAX_TILES, HOMECOMING_NIGHT_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { homecomingHello, homecomingTiles, readyThings, whereYouWere } from './homecoming.ts';
import { createNewPlayer } from './newPlayer.ts';

const H = 3_600_000;
const T0 = Date.UTC(2026, 11, 1, 10, 0, 0);
const base = (): GameState => createNewPlayer(undefined, 0);
const turnip = (readyAt: number) => ({ seed: 'turnip_seed' as never, plantedAt: T0 - H, readyAt });
const full = (): GameState => {
  const s = base();
  return {
    ...s,
    realm: { ...s.realm, plants: { '1,8,1': turnip(T0 + H), '2,8,1': turnip(T0 - H), '3,8,1': turnip(T0 + 90 * 24 * H) } },
    tavern: {
      ...s.tavern, renown: 700,
      brews: [{ barrelUid: 7, drink: 'root_ale', readyAt: T0 - H }, { barrelUid: 8, drink: 'root_ale', readyAt: T0 + 90 * 24 * H }],
      cooks: [{ stoveUid: 9, food: 'roasted_turnip', qty: 3, bonus: 1, readyAt: T0 + H }],
    },
  };
};

describe('coming home', () => {
  it('names what is ready now, also what was ready before you left, never what still grows', () => {
    const r = readyThings(full(), T0, T0 + 20 * H);
    expect(r.map((x) => x.kind)).toEqual(['brewing', 'land', 'cooking', 'commissions']);
    expect(r[0]).toMatchObject({ item: 'root_ale', uid: 7, state: 'Ready' });
    expect(r[1]).toMatchObject({ item: 'turnip', state: '2 ripe', cells: ['1,8,1', '2,8,1'] });
    expect(r[2]).toMatchObject({ uid: 9, count: 4 });
  });

  it('shows at most three pictures, a gift first', () => {
    const r = readyThings(full(), T0, T0 + 20 * H);
    expect(homecomingTiles(r)).toHaveLength(HOMECOMING_MAX_TILES);
    const withGift = homecomingTiles(r, 2);
    expect(withGift.map((x) => x.kind)).toEqual(['gift', 'brewing', 'land']);
    expect(homecomingTiles([], 0)).toEqual([]);
  });

  it('greets after a night even when nothing is ready; a short break with nothing stays quiet', () => {
    expect(awaySummary(base(), T0, T0 + AWAY_MIN_GAP_MS).show).toBe(false);
    expect(awaySummary(base(), T0, T0 + HOMECOMING_NIGHT_MS).show).toBe(true);
    expect(awaySummary(full(), T0, T0 + AWAY_MIN_GAP_MS).show).toBe(true);
  });

  it('tells where you were only after a week, from what you did before you left', () => {
    const s: GameState = { ...full(), ledger: [
      { id: 1, at: T0 - H, playerId: 1, reason: 'fish', goldDelta: 0 },
      { id: 2, at: T0 - 1, playerId: 1, reason: 'quest', goldDelta: 0 },
      { id: 3, at: T0 + H, playerId: 1, reason: 'cook', goldDelta: 0 },
    ] };
    expect(awaySummary(s, T0, T0 + HOMECOMING_LONG_MS - 1).were).toEqual([]);
    expect(awaySummary(s, T0, T0 + HOMECOMING_LONG_MS).were).toEqual(['Last time you were fishing by the water.', 'Your tavern: Warm stop. Next: Busy house.']);
    expect(whereYouWere({ ...base(), ledger: [] }, T0)).toEqual(['Your tavern is just starting. Next: Known door.']);
  });

  it('never talks about loss, streaks or hurry', () => {
    const said = [...[3, 9, 14, 21].flatMap((h) => [0, 1, 3].map((n) => homecomingHello('Tess', h, 20 * H, n))), homecomingHello('', 9, HOMECOMING_LONG_MS, 0)];
    expect(said).toContain('Good morning, Tess! All this is ready.');
    expect(said).toContain('There you are! Come in, come in.');
    for (const t of said) expect(t).not.toMatch(/lost|missed|miss|expire|hurry|gone|streak|days/i);
  });
});
