// WA2 'Today on the land' card lines: read from existing state, no streak, no day count. Pure.
import { describe, expect, it } from 'vitest';
import { FORAGE_REGROW_MS } from '../config/realmForage.ts';
import { LAND_TODAY_CARD_MS } from '../config/realmLife.ts';
import type { GameState } from '../gameState.ts';
import { claimDailyFind, dailyFinds, utcDay } from './dailyFinds.ts';
import { landToday, RARE_CRITTER_LINES } from './landToday.ts';
import { RARE_CRITTER_KINDS } from './rareCritter.ts';
import { newRealm } from './state.ts';
import { realmKit } from './testKit.ts';

const seed = 5 * 7919 + 3;
const DAY = utcDay(Date.UTC(2026, 11, 4, 12));
const atDay = (d: number): number => d * 86_400_000 + 3_600_000;
const flags = { finds: true };

function island(s0: number): GameState {
  const { s } = realmKit(undefined, 2);
  return { ...s, realm: newRealm(s0, undefined, 2) };
}

describe('WA2 today on the land', () => {
  it('gen 1, or nothing out and nothing changed: no card', () => {
    expect(landToday({ realm: realmKit().s.realm, at: atDay(DAY), since: null, flags, jobs: [] })).toBeNull();
    expect(landToday({ realm: island(seed).realm, at: atDay(DAY), since: null, flags: { finds: false }, jobs: [] })).toBeNull();
  });
  it('today: the open finds, the first open land job with its line, the rare critter; no streak, no day count', () => {
    const s = island(seed);
    const t = landToday({ realm: s.realm, at: atDay(DAY), since: null, flags, jobs: [{ title: 'Pick a wild patch', where: 'west of your door', done: false }], rare: 'glow_frog' })!;
    expect(t.today).toEqual(['3 finds lie on your land.', 'Land job: Pick a wild patch, west of your door.', RARE_CRITTER_LINES.glow_frog]);
    expect(t.away).toEqual([]);
    expect(t.ms).toBeGreaterThanOrEqual(LAND_TODAY_CARD_MS);
    expect([...t.today, ...t.away].join(' ')).not.toMatch(/streak|in a row|\bday \d/i);
    const t2 = landToday({ realm: s.realm, at: atDay(DAY), since: null, flags, jobs: [{ title: 'X', where: 'west of your door', done: true }] })!;
    expect(t2.today.some((l) => l.startsWith('Land job'))).toBe(false);
    for (const k of RARE_CRITTER_KINDS) expect(RARE_CRITTER_LINES[k].length).toBeGreaterThan(0);
  });
  it('since you were away: patches that grew back, plants that ripened, new finds on a new day; only what changed in between', () => {
    const s = island(seed);
    const at = atDay(DAY);
    const since = at - 5 * 3_600_000;
    const realm = {
      ...s.realm,
      forage: { a: at - FORAGE_REGROW_MS - 60_000, b: at - FORAGE_REGROW_MS - 10 * 3_600_000, c: at - 1000 },
      plants: { '1,1,1': { seed: 'turnip_seed', plantedAt: since - 1, readyAt: since + 1000 }, '2,1,2': { seed: 'turnip_seed', plantedAt: 0, readyAt: since - 1 } },
    } as GameState['realm'];
    expect(landToday({ realm, at, since, flags, jobs: [] })!.away).toEqual(['1 wild patch grew back.', '1 plant is ripe.', 'New finds lie out today.']);
    expect(landToday({ realm, at, since: at - 60_000, flags, jobs: [] })!.away).toEqual([]);
  });
  it('all finds dug up says so', () => {
    let s = island(seed);
    const at = atDay(DAY + 3);
    for (const f of dailyFinds(2, seed, DAY + 3, true)) {
      const r = claimDailyFind(s, f.id, at);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
    }
    expect(landToday({ realm: s.realm, at, since: null, flags, jobs: [] })!.today).toContain("Today's finds are all dug up.");
  });
});
