// 27 Dec (audit saves-en-geld.md 7 and 8): a clock that once stood far ahead closes nothing for an honest player; a clock moved to and fro pays no day twice.
import { describe, expect, it } from 'vitest';
import { clawDayKey } from './claw.ts';
import { dayUsed, keyTooFarAhead, latestDayKey } from './clockBack.ts';
import { commissionBoard, commissionDayKey, refreshBoard } from './commissions.ts';
import { CLAIM_KEEP_DAYS, claimQuest, dayInfo, questBoard } from './questBoard.ts';
import { dailyClaimed } from './dungeon/dailyRun.ts';
import type { GameState } from './gameState.ts';
import { chop, isStump } from './woodcut.ts';
import { createNewPlayer } from './newPlayer.ts';
import { applyChange } from './ledger.ts';
import { claimDailyFind, dailyFindsView } from './realm/dailyFinds.ts';
import { newRealm } from './realm/state.ts';
import { always, realmKit } from './realm/testKit.ts';
import { mushroomRing, visitMushroomRing } from './realm/wildFinds.ts';
import { seededRng } from './rng.ts';
import { beachSpotReady } from './southBeach.ts';
import { giveBasicTools } from './toolNeed.ts';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 4, 12);
const D = Math.floor(NOW / DAY);
const TODAY = '2026-12-04';

describe('the shared rule', () => {
  it('a day a little ahead counts, one far ahead (or unreadable) does not', () => {
    expect([undefined, D - 1, D, D + 2, D + 3].map((d) => dayUsed(d, D))).toEqual([false, false, true, true, false]);
    expect(latestDayKey(TODAY, [undefined, '', '2026-12-01', '2026-12-05', '2027-01-04', 'zzz'])).toBe('2026-12-05');
    expect(keyTooFarAhead('2026-12-06', TODAY)).toBe(false);
    expect(keyTooFarAhead('2026-12-07', TODAY)).toBe(true);
  });
});

describe('the clock once stood a month ahead: nothing stays closed', () => {
  const later = '2027-01-04';
  it('the commission board refills and its day cap starts again', () => {
    const s0 = createNewPlayer(undefined, 0);
    const s: GameState = { ...s0, player: { ...s0.player, level: 3 }, tavern: { ...s0.tavern, renown: 150, commissionDay: { key: later, gems: 25, n: 99 }, commissions: [0, 1, 2].map((slot) => ({ slot, item: 'root_ale', qty: 1, gems: 11, renown: 1, filledDay: later })) } };
    expect(commissionDayKey(s, TODAY)).toBe(TODAY);
    const cards = commissionBoard(refreshBoard(s, TODAY, seededRng(1)), TODAY).cards;
    expect(cards).toHaveLength(3);
    expect(cards.every((c) => !c.filled && c.refusal !== 'day_limit')).toBe(true);
  });
  it('the claw, the crypt of the day, the beach and a felled tree', () => {
    const s = giveBasicTools(createNewPlayer(undefined, 0), 'axe');
    expect(clawDayKey({ tavern: { ...s.tavern, claw: { tokens: 0, freeDay: later, freeUsed: 3, pile: null } } }, TODAY)).toBe(TODAY);
    expect(dailyClaimed({ dailyCrypt: { day: D + 31, clears: 1 } }, D)).toBe(false);
    expect(dailyClaimed({ dailyCrypt: { day: D + 1, clears: 1 } }, D)).toBe(true);
    expect(beachSpotReady({ 'beach:find:a': { count: 1, firstSeenAt: NOW + 31 * DAY } }, 'a', NOW)).toBe(true);
    expect(beachSpotReady({ 'beach:find:a': { count: 1, firstSeenAt: NOW + DAY } }, 'a', NOW)).toBe(false);
    expect(isStump({ hits: 0, felledAt: NOW + 31 * DAY }, NOW)).toBe(false);
    const stuck = { ...s, lakeside: { ...s.lakeside, axeReadyAt: NOW + 31 * DAY } };
    expect(chop(stuck, 0, NOW, seededRng(1))?.result.kind).toBe('hit');
  });
});

describe('the clock moved to and fro pays no day twice', () => {
  const seed = Array.from({ length: 12 }, (_, i) => i * 7919 + 3).find((n) => mushroomRing(2, n) !== null)!;
  const island = (): GameState => ({ ...realmKit(undefined, 2).s, realm: newRealm(seed, undefined, 2) });

  it('the finds in the ground', () => {
    let s = island();
    for (const at of [NOW, NOW + DAY]) {
      const r = claimDailyFind(s, dailyFindsView(s, at)[0]!.spot.id, at);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
    }
    const first = dailyFindsView(island(), NOW)[0]!.spot.id;
    expect(dailyFindsView(s, NOW)).toEqual([]);
    expect(claimDailyFind(s, first, NOW).ok).toBe(false);
    expect(dailyFindsView(s, NOW + 2 * DAY).length).toBeGreaterThan(0);
    // a wrong clock a month ahead closes nothing
    expect(dailyFindsView({ ...s, realm: { ...s.realm, dailyFinds: { day: D + 31, taken: [], count: 2 } } }, NOW).length).toBeGreaterThan(0);
  });
  it('the mushroom ring', () => {
    const ring = mushroomRing(2, seed)!;
    const body = { x: ring.x + 0.5, y: ring.y + 1, z: ring.z + 0.5 };
    const next = visitMushroomRing(visitMushroomRing(island(), body, NOW, always(0)).state, body, NOW + DAY, always(0)).state;
    expect(visitMushroomRing(next, body, NOW, always(0)).gift).toBeNull();
  });
  it('a daily quest, also after a claim four days ahead', () => {
    const today = dayInfo(NOW, 0);
    const ahead = dayInfo(NOW + 4 * DAY, 0);
    let s = createNewPlayer(undefined, 0);
    for (const d of [today, ahead])
      for (const reason of ['harvest', 'chop', 'brew', 'cook', 'tavern', 'fish', 'loot', 'block_break', 'splice', 'mine'])
        for (let i = 0; i < 30; i++) s = applyChange(s, { reason: reason as never, gems: 1, materials: { wood: 1 } }, d.startMs + 1000 + i)!;
    const ready = (d: typeof today) => questBoard(s, d).daily.filter((r) => r.ready && !r.late).map((r) => r.claimId);
    const mine = ready(today)[0]!;
    s = claimQuest(s, mine, today, NOW)!;
    s = claimQuest(s, ready(ahead)[0]!, ahead, NOW + 4 * DAY)!;
    expect(claimQuest(s, mine, today, NOW)).toBeNull();
    expect(CLAIM_KEEP_DAYS).toBeGreaterThan(4);
  });
});
