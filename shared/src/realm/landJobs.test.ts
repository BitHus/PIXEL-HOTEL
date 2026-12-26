// LW2 LAND JOBS: area 'land' dailies join the pool only on the gen 2 island with the flag; each ticks from its own ledger entries (real rules
// where cheap); the daily gem cap is unchanged; the card names a direction from the door.
import { describe, expect, it } from 'vitest';
import { AXE_COOLDOWN_MS, TREE_HITS } from '../config/lakeside.ts';
import { newFishSession, bankCatchResult, type FishSession } from '../fishing.ts';
import { applyChange } from '../ledger.ts';
import { DAILY_BLOCK_DAYS, QUEST_DATA, claimQuest, dailyPool, dailyPoolOf, dailyQuests, dayInfo, questBoard, questProgress } from '../questBoard.ts';
import { seededRng } from '../rng.ts';
import type { GameState } from '../gameState.ts';
import { claimDailyFind, dailyFinds, utcDay } from './dailyFinds.ts';
import { forageSpots, pickForage } from './forage.ts';
import { compassWord, landJobTargets, landJobWhere } from './landJobs.ts';
import { newRealm } from './state.ts';
import { always, realmKit } from './testKit.ts';
import { chopRealmTree, wildTreesOf } from './trees.ts';
import { giveBasicTools } from '../toolNeed.ts';

const LAND = QUEST_DATA.daily.filter((q) => q.area === 'land');
const byId = (id: string) => QUEST_DATA.daily.find((q) => q.id === id)!;
const keys = (n: number): string[] => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
const day = dayInfo(Date.UTC(2026, 11, 4, 12), 0);
const t0 = day.startMs + 60_000;

function island(seed = 7919 * 5 + 3): GameState {
  const { s } = realmKit(undefined, 2);
  return { ...s, realm: newRealm(seed, undefined, 2) };
}

describe('the pool (drawn only with the flag on the gen 2 island)', () => {
  it('4 land jobs in the data, 10-15 gems each, inside dailyGemsMax; the cap of a day is unchanged', () => {
    expect(LAND.map((q) => q.id).sort()).toEqual(['d_land_fell', 'd_land_find', 'd_land_fish', 'd_land_forage']);
    for (const q of LAND) {
      expect(q.gems).toBeGreaterThanOrEqual(10);
      expect(q.gems).toBeLessThanOrEqual(15);
      expect(q.gems).toBeLessThanOrEqual(QUEST_DATA.dailyGemsMax);
    }
    expect(QUEST_DATA.dailyGemsMax).toBe(25);
    expect(QUEST_DATA.dailyCount).toBe(3);
  });
  it('without the options the pool (and every day of 90) is the pool of before LW2', () => {
    expect(dailyPool().some((q) => q.area === 'land')).toBe(false);
    expect(dailyPool({ land: true }).map((q) => q.id)).not.toContain('d_land_find');
    expect(dailyPool({ land: true, finds: true }).filter((q) => q.area === 'land')).toHaveLength(4);
    for (const k of keys(90)) expect(dailyQuests(k, 3).some((q) => q.area === 'land')).toBe(false);
  });
  it('dailyPoolOf: land only with the jobs flag AND a gen 2 realm; finds only with both flags', () => {
    const g2 = island();
    const { s: g1 } = realmKit();
    expect(dailyPoolOf(g1, { jobs: true, finds: true })).toEqual({ land: false, finds: false });
    expect(dailyPoolOf(g2, { jobs: false, finds: true })).toEqual({ land: false, finds: false });
    expect(dailyPoolOf(g2, { jobs: true, finds: false })).toEqual({ land: true, finds: false });
    expect(dailyPoolOf(g2, { jobs: true, finds: true })).toEqual({ land: true, finds: true });
  });
  it('with land on: still dailyCount a day, one per area (so at most one land job), drawn on some days, never the day before again', () => {
    const opts = { land: true, finds: true };
    let landDays = 0;
    const ks = keys(90);
    for (let i = 0; i < ks.length; i++) {
      const a = dailyQuests(ks[i]!, 3, opts);
      expect(a).toHaveLength(QUEST_DATA.dailyCount);
      expect(new Set(a.map((q) => q.area)).size).toBe(a.length);
      if (a.some((q) => q.area === 'land')) landDays++;
      if (i > 0 && Math.floor(Date.parse(ks[i]!) / 86_400_000) % DAILY_BLOCK_DAYS !== 0) {
        const prev = new Set(dailyQuests(ks[i - 1]!, 3, opts).map((q) => q.id));
        expect(a.filter((q) => prev.has(q.id))).toHaveLength(0);
      }
    }
    expect(landDays).toBeGreaterThan(10);
    // the most a day can pay stays dailyCount x dailyGemsMax
    for (const k of ks) expect(dailyQuests(k, 3, opts).reduce((n, q) => n + q.gems, 0)).toBeLessThanOrEqual(QUEST_DATA.dailyCount * QUEST_DATA.dailyGemsMax);
  });
});

describe('each land job ticks from its own ledger entries', () => {
  it('forage: real picks count, other pickups do not', () => {
    let s = island();
    const q = byId('d_land_forage');
    s = applyChange(s, { reason: 'pickup', materials: { wood: 1 }, note: 'pickup chop' }, t0)!;
    expect(questProgress(s, q, day.startMs)).toBe(0);
    for (const [i, spot] of forageSpots(2, s.realm.seed).slice(0, 3).entries()) {
      const r = pickForage(s, spot, t0 + i);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
    }
    expect(questProgress(s, q, day.startMs)).toBe(3);
  });
  it('fell: a realm tree felled counts, a lakeside tree does not', () => {
    const { s: s1, g } = realmKit();
    const s0 = giveBasicTools(s1, 'axe'); // TOOLS 21 DEC: chopping needs an axe
    const q = byId('d_land_fell');
    let s = applyChange(s0, { reason: 'chop', materials: { wood: 2 }, note: 'felled tree 0' }, t0)!;
    expect(questProgress(s, q, day.startMs)).toBe(0);
    const t = wildTreesOf(s.realm)[0]!;
    for (let i = 0; i < TREE_HITS; i++) {
      const at = t0 + (i + 1) * AXE_COOLDOWN_MS;
      const r = chopRealmTree(s, g, t, at, at - AXE_COOLDOWN_MS, always(0.5), null, false);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
    }
    expect(questProgress(s, q, day.startMs)).toBe(1);
  });
  it('fish: a catch in realm water counts, a lakeside catch does not', () => {
    let s = island();
    const q = byId('d_land_fish');
    const caught: FishSession = { ...newFishSession(seededRng(1), []), rank: 'common', catchId: 'mudfin', outcome: 'caught', phase: 'done', cm: 10 };
    s = bankCatchResult(s, caught, t0, () => 0.9999)!.state;
    expect(questProgress(s, q, day.startMs)).toBe(0);
    s = bankCatchResult(s, caught, t0 + 1, () => 0.9999, { noGems: true, realm: true })!.state;
    expect(s.ledger[s.ledger.length - 1]!.note).toContain('@realm');
    expect(questProgress(s, q, day.startMs)).toBe(1);
  });
  it('find: digging up a daily wild find counts; the claim pays through the ledger once', () => {
    let s = island();
    const q = byId('d_land_find');
    const f = dailyFinds(2, s.realm.seed, utcDay(t0))[0]!;
    const r = claimDailyFind(s, f.id, t0);
    if (!r.ok) throw new Error(r.problem);
    s = r.state;
    expect(questProgress(s, q, day.startMs)).toBe(1);
    // on a day the board draws it, the row is ready and pays its gems once
    const opts = { land: true, finds: true };
    const k = keys(400).find((key) => dailyQuests(key, s.player.level, opts).some((x) => x.id === 'd_land_find'))!;
    const d = dayInfo(Date.parse(`${k}T12:00:00Z`), 0);
    const at = d.startMs + 1000;
    const r2 = claimDailyFind(s, dailyFinds(2, s.realm.seed, utcDay(at))[0]!.id, at);
    if (!r2.ok) throw new Error(r2.problem);
    const row = questBoard(r2.state, d, opts).daily.find((x) => x.claimId.endsWith(':d_land_find'))!;
    expect(row.ready).toBe(true);
    const paid = claimQuest(r2.state, row.claimId, d, at + 10, opts)!;
    expect(paid.player.wallet.gems - r2.state.player.wallet.gems).toBe(q.gems);
    expect(claimQuest(paid, row.claimId, d, at + 20, opts)).toBeNull();
    // without the options the board does not show (or pay) it
    expect(claimQuest(r2.state, row.claimId, d, at + 10)).toBeNull();
  });
  it('a note filter never takes the folded counters (they keep no notes)', () => {
    const s = island();
    const folded = { ...s, quests: { ...s.quests, folded: { chop: { n: 50, made: 50 } }, foldedHours: { [String(Math.floor(t0 / 3_600_000))]: { chop: { n: 9, made: 9 } } } } };
    expect(questProgress(folded, byId('d_land_fell'), 0)).toBe(0);
    expect(questProgress(folded, byId('d_land_fell'), day.startMs - 3_600_000)).toBe(0);
  });
});

describe('the card line (direction from the door)', () => {
  it('compassWord: north is -z', () => {
    expect(compassWord(0, -5)).toBe('north');
    expect(compassWord(5, 0)).toBe('east');
    expect(compassWord(0, 5)).toBe('south');
    expect(compassWord(-5, 0)).toBe('west');
    expect(compassWord(4, -4)).toBe('north-east');
    expect(compassWord(-4, 4)).toBe('south-west');
    expect(compassWord(0, 0)).toBeNull();
  });
  it('every land job names a direction on a gen 2 island; gen 1 and other quests give null', () => {
    const s = island();
    for (const q of LAND) expect(landJobWhere(s, q.id, t0), q.id).toMatch(/^(by your door|(north|south|east|west|north-east|north-west|south-east|south-west) of your door)$/);
    expect(landJobWhere(s, 'd_brew', t0)).toBeNull();
    expect(landJobTargets(realmKit().s, 'd_land_fell', t0)).toBeNull();
  });
});
