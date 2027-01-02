import { describe, expect, it } from 'vitest';
import { DAILY_CRYPT_SHARDS, DAILY_TWIST_EXTRA_ROLLS_MAX, DAILY_TWIST_THREAT_MAX, DUNGEON_ROUND } from '../config.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { startRun } from './bank.ts';
import { CRYPT_SHARD, claimDailyShards, dailyCryptLines, dailyCryptView, isDailyClear, shardDecorLadder, startDailyRun } from './dailyRun.ts';
import { applyTwist, DAILY_TWISTS, dailyCryptDay, dailyCryptSeed, dailyTwist, extraChestRolls, floorThreat, getDailyTwist } from './dailyTwists.ts';
import { generateFloor } from './generate.ts';
import { newRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';

const DAY = 86_400_000;
const AT = 20_429 * DAY + 5 * 3_600_000; // a UTC day in Dec 2025, 05:00
const twist = (id: string) => getDailyTwist(id)!;

function cleared(run: DungeonRun): DungeonRun {
  return { ...run, status: 'left', floor: run.maxFloors };
}

describe('RT2 the day, the seed and the twist', () => {
  it('a UTC day is the same seed and twist for everyone, and changes the next day', () => {
    const day = dailyCryptDay(AT);
    expect(dailyCryptDay(AT + 3_600_000)).toBe(day);
    expect(dailyCryptDay((day + 1) * DAY)).toBe(day + 1);
    expect(dailyCryptSeed(day)).toBe(dailyCryptSeed(day));
    expect(dailyCryptSeed(day)).not.toBe(dailyCryptSeed(day + 1));
    expect(dailyTwist(day).id).toBe(dailyTwist(day).id);
  });

  it('seeds stay in 1 .. 2^31 - 1 and every twist comes up over a year', () => {
    const seen = new Set<string>();
    for (let d = 20_000; d < 20_365; d++) {
      const s = dailyCryptSeed(d);
      expect(Number.isInteger(s) && s >= 1 && s <= 2 ** 31 - 1).toBe(true);
      seen.add(dailyTwist(d).id);
    }
    expect(seen.size).toBe(DAILY_TWISTS.length);
  });

  it('the data: 3 to 5 twists, each with a name and a door line, only known effect fields', () => {
    expect(DAILY_TWISTS.length).toBeGreaterThanOrEqual(3);
    expect(DAILY_TWISTS.length).toBeLessThanOrEqual(5);
    for (const t of DAILY_TWISTS) {
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.line.length).toBeGreaterThan(10);
      for (const k of Object.keys(t)) expect(['id', 'name', 'line', 'batEvery', 'mimics', 'extraChestRolls', 'dark']).toContain(k);
    }
  });
});

describe('RT2 applyTwist', () => {
  const plan = generateFloor(dailyCryptSeed(20_429), 1, DUNGEON_ROUND);

  it('bat roost turns every other slime into a bat (same ids and spots), the plan given stays as it was', () => {
    const before = JSON.stringify(plan);
    const out = applyTwist(plan, twist('bat_roost'), 1);
    expect(JSON.stringify(plan)).toBe(before);
    const slimes = plan.enemies.filter((e) => e.kind === 'slime').length;
    expect(out.enemies.filter((e) => e.kind === 'bat').length - plan.enemies.filter((e) => e.kind === 'bat').length).toBe(Math.floor(slimes / 2));
    expect(out.enemies.map((e) => [e.id, e.x, e.y])).toEqual(plan.enemies.map((e) => [e.id, e.x, e.y]));
  });

  it('mimic hall makes exactly one wooden chest a mimic; gilded and dark leave the floor as it is', () => {
    const out = applyTwist(plan, twist('mimic_hall'), 1);
    expect(out.chests.filter((c) => c.mimic).length).toBe(Math.max(1, plan.chests.filter((c) => c.mimic).length));
    expect(out.chests.length).toBe(plan.chests.length);
    expect(applyTwist(plan, twist('gilded_chests'), 1)).toBe(plan);
    expect(applyTwist(plan, twist('dark_floor'), 1)).toBe(plan);
  });

  it('BALANCE GATE: over 90 days no twist makes floors more than DAILY_TWIST_THREAT_MAX times as dangerous, nor adds more than one extra fight per floor', () => {
    const one = floorThreat({ enemies: [], chests: [{ id: 1, kind: 'wooden', mimic: true, opened: false, x: 0, y: 0 }] }); // a mimic = one skeleton
    for (const t of DAILY_TWISTS) {
      expect(t.extraChestRolls ?? 0).toBeLessThanOrEqual(DAILY_TWIST_EXTRA_ROLLS_MAX);
      let plain = 0;
      let twisted = 0;
      for (let d = 20_400; d < 20_490; d++) {
        const base = generateFloor(dailyCryptSeed(d), 1, DUNGEON_ROUND);
        const b = floorThreat(base);
        const x = floorThreat(applyTwist(base, t, 1));
        expect(x - b).toBeLessThanOrEqual(one + 1e-9);
        plain += b;
        twisted += x;
      }
      expect(twisted).toBeLessThanOrEqual(plain * DAILY_TWIST_THREAT_MAX);
    }
  });
});

describe('RT2 a daily run', () => {
  it('two players get the same floor on the same day (gear and level do not change it)', () => {
    const day = 20_429;
    const t = dailyTwist(day).id;
    const a = newRun({ seed: dailyCryptSeed(day), xp: 0, gear: [], potions: 0, daily: { day, twist: t } });
    const b = newRun({ seed: dailyCryptSeed(day), xp: 900, gear: ['iron_sword'], potions: 3, daily: { day, twist: t } });
    expect(a.daily).toEqual({ day, twist: t });
    expect(a.map).toEqual(b.map);
    expect(a.enemies).toEqual(b.enemies);
    expect(a.chests).toEqual(b.chests);
  });

  it('startDailyRun pays the key like a random run and carries that day and twist', () => {
    const s: GameState = { ...createNewPlayer(), player: { ...createNewPlayer().player, wallet: { ...createNewPlayer().player.wallet, gems: 50 } } };
    const d = startDailyRun(s, AT)!;
    const r = startRun(s, 123, AT);
    expect(d.state.player.wallet.gems).toBe(r.state.player.wallet.gems);
    expect(d.run.seed).toBe(dailyCryptSeed(dailyCryptDay(AT)));
    expect(d.run.daily).toEqual({ day: dailyCryptDay(AT), twist: dailyTwist(dailyCryptDay(AT)).id });
    expect(r.run.daily).toBeUndefined();
  });

  it('gilded chests: a chest gives one more roll of items than the same chest on a plain run', () => {
    const day = 20_429;
    const base = newRun({ seed: dailyCryptSeed(day), xp: 0, gear: [], potions: 0, daily: { day, twist: 'gilded_chests' } });
    expect(extraChestRolls(base)).toBe(1);
    const chest = base.chests.find((c) => !c.mimic)!;
    const open = (run: DungeonRun): { items: number; gold: number } => {
      const at = { ...run, player: { ...run.player, x: chest.x, y: chest.y } };
      const out = step(at, [{ t: 'use' }], 0, seededRng(7));
      expect(out.events.some((e) => e.t === 'chest')).toBe(true);
      const loot = out.events.flatMap((e) => (e.t === 'chest_found' ? e.loot : []));
      const sum = (money: boolean): number => loot.filter((l) => (l.item === 'gold' || l.item === 'gems') === money).reduce((n, l) => n + l.qty, 0);
      return { items: sum(false), gold: sum(true) };
    };
    const { daily: _d, ...plain } = base;
    const g = open(base);
    const p = open(plain as DungeonRun);
    expect(g.items).toBeGreaterThan(p.items);
    expect(g.gold).toBe(p.gold); // never more gold
  });
});

describe('RT2 crypt shards', () => {
  const s = createNewPlayer();
  const day = dailyCryptDay(AT);
  const run = newRun({ seed: dailyCryptSeed(day), xp: 0, gear: [], potions: 0, daily: { day, twist: dailyTwist(day).id } });

  it('the first clear of the day pays DAILY_CRYPT_SHARDS shards once (ledger daily_crypt, no gems), the next day pays again', () => {
    expect(isDailyClear(cleared(run))).toBe(true);
    const one = claimDailyShards(s, cleared(run), AT);
    expect(one.shards).toBe(DAILY_CRYPT_SHARDS);
    expect(one.state.player.materials[CRYPT_SHARD]).toBe(DAILY_CRYPT_SHARDS);
    expect(one.state.player.wallet).toEqual(s.player.wallet);
    expect(one.state.ledger.at(-1)!.reason).toBe('daily_crypt');
    expect(one.state.player.dailyCrypt).toEqual({ day, clears: 1 });
    const again = claimDailyShards(one.state, cleared(run), AT + 1000);
    expect(again.shards).toBe(0);
    expect(again.state).toBe(one.state);
    const next = cleared({ ...run, daily: { day: day + 1, twist: dailyTwist(day + 1).id } });
    expect(claimDailyShards(one.state, next, AT + DAY).shards).toBe(DAILY_CRYPT_SHARDS);
  });

  it('a death, an unfinished run and a random run pay nothing; missing days take nothing away', () => {
    expect(claimDailyShards(s, { ...run, status: 'dead' }, AT).shards).toBe(0);
    expect(claimDailyShards(s, { ...run, status: 'left', floor: 1, maxFloors: 3 }, AT).shards).toBe(0);
    const { daily: _d, ...plain } = cleared(run);
    expect(claimDailyShards(s, plain as DungeonRun, AT).shards).toBe(0);
    const paid = claimDailyShards(s, cleared(run), AT).state;
    const later = dailyCryptView(paid.player, AT + 30 * DAY);
    expect(later.shards).toBe(DAILY_CRYPT_SHARDS);
    expect(later.claimed).toBe(false);
  });

  it('the view: today claimed or not, time to the next twist, the fixed decor ladder (crafted only, cheapest first)', () => {
    const v = dailyCryptView(s.player, AT);
    expect(v.claimed).toBe(false);
    expect(v.msLeft).toBe(19 * 3_600_000);
    expect(v.twist.id).toBe(dailyTwist(day).id);
    expect(dailyCryptView(claimDailyShards(s, cleared(run), AT).state.player, AT).claimed).toBe(true);
    const ladder = shardDecorLadder();
    expect(ladder.length).toBe(3);
    expect(ladder.map((l) => l.shards)).toEqual([...ladder.map((l) => l.shards)].sort((a, b) => a - b));
    for (const l of ladder) expect(getFurnitureType(l.typeId).inCatalog).toBe(false);
  });

  it('the door card words: twist, reward or done, the next ladder step, hours to the next twist', () => {
    const w = dailyCryptLines(dailyCryptView(s.player, AT));
    expect(w.title).toBe(`Today's crypt: ${dailyTwist(day).name}`);
    expect(w.reward).toContain(`First clear today: ${DAILY_CRYPT_SHARDS} crypt shard`);
    expect(w.ladder).toBe(`You have 0 crypt shards. ${getFurnitureType(shardDecorLadder()[0]!.typeId).name} at ${shardDecorLadder()[0]!.shards}.`);
    expect(w.next).toBe('A new twist in 19 hours.');
    const done = dailyCryptLines(dailyCryptView(claimDailyShards(s, cleared(run), AT).state.player, (day + 1) * DAY - 60_000));
    expect(done.reward).toContain("Today's shard is yours");
    expect(done.next).toBe('A new twist in under an hour.');
  });
});
