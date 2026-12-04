// LF8 STARTER DAILIES: on a save's first STARTER_DAILY_DAYS local days the dailies come from QUEST_DATA.starter (things the guide taught).
import { describe, expect, it } from 'vitest';
import { STARTER_DAILY_DAYS } from './config.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { foldLedger } from './ledgerFold.ts';
import { QUEST_DATA, claimQuest, dailyPool, dailyQuests, dayInfo, isStarterDay, questBoard, saveStartMs } from './questBoard.ts';
import guide from '../data/guideV2.json';

const DAY = 86_400_000;
const born = Date.UTC(2026, 11, 4, 15); // 4 Dec 15:00 UTC
const tz = -60; // UTC+1

describe('LF8 starter dailies', () => {
  it('a new save: days 1 to 3 are starter days, day 4 is not', () => {
    const s = createNewPlayer(undefined, born);
    expect(saveStartMs(s)).toBe(born);
    for (let d = 0; d < STARTER_DAILY_DAYS; d++) expect(isStarterDay(s, dayInfo(born + d * DAY, tz))).toBe(true);
    expect(isStarterDay(s, dayInfo(born + STARTER_DAILY_DAYS * DAY, tz))).toBe(false);
    // Late on day 3 local time is still a starter day; just after the local midnight it is not.
    const day3 = dayInfo(born + 2 * DAY, tz);
    expect(isStarterDay(s, dayInfo(day3.startMs + DAY - 1, tz))).toBe(true);
    expect(isStarterDay(s, dayInfo(day3.startMs + DAY, tz))).toBe(false);
  });
  it('a save without a start entry (old, or folded away) is never a starter day', () => {
    const s = { ...createNewPlayer(undefined, born), ledger: [] };
    expect(saveStartMs(s)).toBeNull();
    expect(isStarterDay(s, dayInfo(born, tz))).toBe(false);
  });
  it('the start is still found after the ledger was folded (folded hours)', () => {
    let s = createNewPlayer(undefined, born);
    for (let i = 0; i < 5; i++) s = applyChange(s, { reason: 'tavern', gems: 1 }, born + 1000 + i)!;
    const f = foldLedger(s, 2);
    expect(f.ledger.some((e) => e.reason === 'start')).toBe(false);
    expect(saveStartMs(f)).toBe(Math.floor(born / 3_600_000) * 3_600_000);
    expect(isStarterDay(f, dayInfo(born + DAY, tz))).toBe(true);
  });
  it('starter days draw only from the starter pool, 3 different areas, the same picks for the same day', () => {
    const ids = new Set(QUEST_DATA.starter.map((q) => q.id));
    for (let d = 0; d < 40; d++) {
      const key = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
      const a = dailyQuests(key, 1, { starter: true });
      expect(a).toHaveLength(QUEST_DATA.dailyCount);
      expect(a.every((q) => ids.has(q.id))).toBe(true);
      expect(new Set(a.map((q) => q.area)).size).toBe(a.length);
      expect(dailyQuests(key, 1, { starter: true }).map((q) => q.id)).toEqual(a.map((q) => q.id));
    }
    expect(dailyPool({ starter: true, land: true, finds: true }).every((q) => ids.has(q.id))).toBe(true);
  });
  it('starter quests are small, use taught reasons only and never collide with daily ids', () => {
    const taught = new Set(['tavern', 'brew', 'cook', 'plant', 'splice', 'block_break', 'catalog']);
    const dailyIds = new Set(QUEST_DATA.daily.map((q) => q.id));
    for (const q of QUEST_DATA.starter) {
      expect(q.gems).toBeLessThanOrEqual(QUEST_DATA.dailyGemsMax);
      expect(q.target).toBeLessThanOrEqual(5);
      expect(q.minLevel ?? 1).toBe(1);
      expect(q.reasons.every((r) => taught.has(r))).toBe(true);
      expect(dailyIds.has(q.id)).toBe(false);
    }
    // The guide really teaches these loops (its step ids).
    const steps = new Set(JSON.stringify(guide).match(/"id":"[a-z_0-9]+"/g)?.map((m) => m.slice(6, -1)) ?? []);
    for (const step of ['pour', 'brew', 'cook', 'punch', 'plant_dirt', 'splice_first', 'spend_gems']) expect(steps.has(step)).toBe(true);
  });
  it('a starter quest counts from the ledger and pays once through applyChange (reason quest)', () => {
    let s = createNewPlayer(undefined, born);
    const day = dayInfo(born + 1000, tz);
    const opts = { starter: isStarterDay(s, day) };
    expect(opts.starter).toBe(true);
    const board = questBoard(s, day, opts);
    expect(board.daily.every((r) => QUEST_DATA.starter.some((q) => r.claimId.endsWith(`:${q.id}`)))).toBe(true);
    const row = board.daily[0]!;
    const def = QUEST_DATA.starter.find((q) => row.claimId.endsWith(`:${q.id}`))!;
    for (let i = 0; i < def.target; i++) {
      const m = def.measure === 'made' ? { wood: 1 } : {};
      s = applyChange(s, { reason: def.reasons[0] as never, materials: m }, born + 2000 + i)!;
    }
    const gems = s.player.wallet.gems;
    const paid = claimQuest(s, row.claimId, day, born + 9000, opts, false)!;
    expect(paid.player.wallet.gems).toBe(gems + def.gems);
    expect(paid.ledger.at(-1)).toMatchObject({ reason: 'quest', note: row.claimId });
    expect(claimQuest(paid, row.claimId, day, born + 9100, opts, false)).toBeNull();
  });
});
