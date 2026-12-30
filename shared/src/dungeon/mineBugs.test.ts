import { describe, expect, it } from 'vitest';
import { BUG_CATCH_PX, BUG_ONE_IN, BUGS_FOR_LADDER, BUGS_PER_FLOOR_MIN, CALM_SPAWN_CLEAR, CAVE_GUARDIAN_EVERY, DIG_DEPTH_MAX, DUNGEON_BLOCK, DUNGEON_TICK_MS, ENEMIES, GREAT_STONE_HITS, type EnemyKind } from '../config.ts';
import { BUG_TYPES, bugPage, getBug, isBugId, type BugId } from '../bugTypes.ts';
import { getMaterialType } from '../materials.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { giveBasicTools } from '../toolNeed.ts';
import { seededRng } from '../rng.ts';
import type { GearId } from '../types.ts';
import { finishRun, startMine } from './bank.ts';
import { readSave, toSaveText } from '../save.ts';
import { guardianStep } from './caveGuardian.ts';
import { blockAt } from './grid.ts';
import { simulateMine } from './caveSim.ts';
import { bugFor, bugOut, bugPays, calmFloor, calmRun, RARE_BUG_ID, type MineBug } from './mineBugs.ts';
import { ladderHintOn } from './mineStep.ts';
import { nodeHits } from './oreSize.ts';
import { newCaveRun, newDigRun, newMineRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { step } from './step.ts';

const T = DUNGEON_TICK_MS;
const visit = (seed: number, depth: number, calm = true): DungeonRun => newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth, critters: true, calm });
const stepsFromStart = (r: DungeonRun, p: { x: number; y: number }): number => Math.abs(blockAt(p).c - blockAt(r.map.spawn).c) + Math.abs(blockAt(p).r - blockAt(r.map.spawn).r);

/** Runs `ms`, collecting events; `each` may give an input per tick. */
function play(r0: DungeonRun, ms: number, first: DungeonInput[] = [], each?: (r: DungeonRun) => DungeonInput | null, rng = seededRng(7)): { r: DungeonRun; events: RunEvent[] } {
  let r = r0;
  const events: RunEvent[] = [];
  for (let t = 0; t < ms; t += T) {
    const i = t === 0 ? null : each?.(r);
    r = step(r, t === 0 ? first : i ? [i] : [], T, rng);
    events.push(...r.events);
  }
  return { r, events };
}
/** A visit with exactly this one insect, `px` to a free side of the player. */
function withBug(kind: BugId, px = 80, more: Partial<MineBug> = {}): DungeonRun {
  for (let seed = 1; seed < 60; seed++) {
    const r = visit(seed, 6);
    const p = r.player;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const clear = [1, 2, 3, 4, 5].every((n) => r.dig!.kinds[(blockAt(p).r + dy * n) * r.map.cols + blockAt(p).c + dx * n] === '');
      if (!clear) continue;
      const at = { x: p.x + dx * px, y: p.y + dy * px };
      const b: MineBug = { id: 1, kind, ...at, act: 'rest', ms: 0, dx, dy, ...(getBug(kind).move === 'fly' ? { home: at } : {}), ...more };
      return { ...r, dig: { ...r.dig!, hazards: [], bugs: [b], mobs: 1 } };
    }
  }
  throw new Error('no open start');
}

describe('the calm mine: floors', () => {
  it('no foe on any floor; one in BUG_ONE_IN old foes is an insect that remembers whom it replaced, and a floor always has one', () => {
    let were = 0;
    let are = 0;
    let all = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (let depth = 1; depth <= DIG_DEPTH_MAX; depth++) {
        const old = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth, critters: true });
        const c = calmFloor({ map: old.map, enemies: old.enemies, dig: old.dig! }, seed, depth);
        expect(c.enemies).toEqual([]);
        const foes = old.enemies.filter((e) => e.id !== old.dig!.guardian?.id && e.kind !== 'glint_beetle');
        const stand = c.dig.bugs!.filter((b) => b.from);
        for (const b of stand) expect(foes.find((e) => e.id === b.id - RARE_BUG_ID)?.kind).toBe(b.from);
        were += foes.length;
        are += stand.length;
        all += c.dig.bugs!.length;
        // Not several different ones at once: the common insects of a floor are one kind.
        expect(new Set(c.dig.bugs!.filter((b) => getBug(b.kind).rank === 'common').map((b) => b.kind)).size).toBeLessThanOrEqual(1);
        expect(c.dig.bugs!.length).toBeGreaterThanOrEqual(BUGS_PER_FLOOR_MIN);
        expect(c.dig.guardian).toBeUndefined();
        expect(c.dig.great !== undefined).toBe(old.dig!.guardian !== undefined);
        for (const b of c.dig.bugs!) {
          expect(isBugId(b.kind)).toBe(true);
          if (b.node !== undefined) {
            expect(['stone', 'dirt']).toContain(c.dig.kinds[b.node]);
            expect(b.node).not.toBe(c.dig.ladder);
            expect(c.dig.finds?.[b.node]).toBeUndefined();
          }
        }
      }
    }
    // A catch pays for BUG_ONE_IN foes, so what the insects pay in all is what the foes paid.
    expect(are * BUG_ONE_IN / were).toBeGreaterThan(0.9);
    expect(are * BUG_ONE_IN / were).toBeLessThan(1.1);
    expect(all / (60 * DIG_DEPTH_MAX)).toBeLessThan(1.5); // it was 3.5 a floor
  });

  it('calm maps: most rock and ore lies against the wall and the place you come down is open (deeper than the first floor)', () => {
    let edge = 0;
    let all = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const depth of [2, 4, 7]) {
        const r = visit(seed, depth);
        const { cols } = r.map;
        r.dig!.kinds.forEach((k, i) => {
          if (k === '' || k === 'bedrock') return;
          all++;
          if ([-1, 1, -cols, cols, -cols - 1, -cols + 1, cols - 1, cols + 1].some((o) => r.dig!.kinds[i + o] === 'bedrock')) edge++;
        });
        const near = r.dig!.kinds.flatMap((k, i) => (k !== '' && k !== 'bedrock' && stepsFromStart(r, { x: ((i % cols) + 0.5) * DUNGEON_BLOCK, y: (Math.floor(i / cols) + 0.5) * DUNGEON_BLOCK }) <= 2 ? [i] : []));
        expect(near.length, `seed ${seed} depth ${depth}`).toBe(0);
      }
    }
    expect(edge / all).toBeGreaterThan(0.55);
    expect(CALM_SPAWN_CLEAR).toBeGreaterThan(2);
  });

  it('every insect can turn up, the rare ones only deep and seldom', () => {
    const n: Partial<Record<BugId, number>> = {};
    for (let seed = 1; seed <= 1200; seed++) for (let d = 1; d <= DIG_DEPTH_MAX; d++) {
      const k = bugFor(seed, d, 3);
      expect(d).toBeGreaterThanOrEqual(getBug(k).from);
      expect(d).toBeLessThanOrEqual(getBug(k).to);
      n[k] = (n[k] ?? 0) + 1;
    }
    for (const b of BUG_TYPES) if (b.move !== 'lead') expect(n[b.id] ?? 0, b.id).toBeGreaterThan(20);
    expect(n.golden_scarab!).toBeLessThan(n.cave_spider! / 15);
    expect(n.moon_moth!).toBeLessThan(n.cave_spider! / 4);
    expect(bugFor(1, 5, 1, 'glint_beetle')).toBe('glow_beetle');
  });

  it('the same seed gives the same insects, and going down keeps the visit calm', () => {
    expect(visit(9, 4).dig!.bugs).toEqual(visit(9, 4).dig!.bugs);
    const r = visit(9, 4);
    const down = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(down.floor).toBe(5);
    expect(down.enemies).toEqual([]);
    expect(down.dig!.bugs!.length).toBeGreaterThanOrEqual(BUGS_PER_FLOOR_MIN);
  });
});

describe('the calm mine: catching', () => {
  it('a tap walks up and nets it: it is counted, pays its xp and takes no bag slot', () => {
    const r = withBug('stone_woodlouse', 110);
    const { r: after, events } = play(r, 4000, [{ t: 'catch', id: 1 }]);
    expect(events.filter((e) => e.t === 'bug_caught')).toMatchObject([{ kind: 'stone_woodlouse', xp: 1 }]);
    expect(after.bugs).toEqual({ stone_woodlouse: 1 });
    expect(after.dig!.bugs).toEqual([]);
    expect(after.bag.slots).toEqual([]);
    expect(ladderHintOn(after)).toBe(false); // one catch is no short cut to the ladder
    expect(ladderHintOn({ ...after, dig: { ...after.dig!, mobs: BUGS_FOR_LADDER } })).toBe(true); // a whole swarm is
  });

  it('a floor saved before 30 Dec keeps its many insects and pays one foe for each: no extra loot or xp', () => {
    const got = (id: number): { xp: number; finds: number } => {
      let xp = 0;
      let finds = 0;
      for (let i = 0; i < 60; i++) {
        const { r, events } = play({ ...withBug('cave_spider', 30, { from: 'skeleton', id }), seed: 100 + i }, 1500, [{ t: 'catch', id }], undefined, seededRng(i + 1));
        xp += r.xpGained;
        finds += events.filter((e) => e.t === 'drop').length;
      }
      return { xp, finds };
    };
    const old = got(1);
    const now = got(RARE_BUG_ID + 1);
    expect(old.xp).toBe(60 * ENEMIES.skeleton.xp);
    expect(now.xp).toBe(old.xp * BUG_ONE_IN);
    expect(now.finds).toBeGreaterThan(old.finds * 2);
  });

  it('a catch pays what the foes it stands in for paid: their xp, mine finds and gem rolls', () => {
    let gems = 0;
    let finds = 0;
    for (let i = 0; i < 60; i++) {
      const r = { ...withBug('cave_spider', 30, { from: 'skeleton', id: RARE_BUG_ID + 1 }), seed: 100 + i };
      const { r: after, events } = play(r, 1500, [{ t: 'catch', id: RARE_BUG_ID + 1 }], undefined, seededRng(i + 1));
      expect(events.find((e) => e.t === 'bug_caught')).toMatchObject({ xp: ENEMIES.skeleton.xp * BUG_ONE_IN });
      expect(after.xpGained).toBe(ENEMIES.skeleton.xp * BUG_ONE_IN);
      if (events.some((e) => e.t === 'gem_drop')) gems++;
      if (events.some((e) => e.t === 'drop')) finds++;
    }
    expect(gems).toBeGreaterThan(0);
    expect(finds).toBeGreaterThan(5);
  });

  it('a shy one bolts when you run at it and stays when you tapped it (you walk the last bit calmly)', () => {
    const r = withBug('frost_cricket', 130);
    const b = r.dig!.bugs![0]!;
    const run = play(r, 1500, [{ t: 'click_point', x: b.x, y: b.y }]);
    expect(run.events.some((e) => e.t === 'bug_run')).toBe(true);
    const calm = play(r, 5000, [{ t: 'catch', id: 1 }]);
    expect(calm.events.some((e) => e.t === 'bug_run')).toBe(false);
    expect(calm.r.bugs).toEqual({ frost_cricket: 1 });
  });

  it('a flyer in the air and a worm under the floor are not caught; the net waits for the landing', () => {
    const fly = withBug('ember_firefly', 30, { act: 'go', ms: 3000 });
    expect(bugOut(fly.dig!.bugs![0]!)).toBe(false);
    const short = play(fly, 1500, [{ t: 'catch', id: 1 }]);
    expect(short.r.bugs).toBeUndefined();
    expect(play(fly, 4500, [{ t: 'catch', id: 1 }]).r.bugs).toEqual({ ember_firefly: 1 });
    const worm = withBug('lantern_worm', 30, { act: 'under', ms: 1500 });
    expect(play(worm, 1000, [{ t: 'catch', id: 1 }]).r.bugs).toBeUndefined();
    expect(play(worm, 5000, [{ t: 'catch', id: 1 }]).r.bugs).toEqual({ lantern_worm: 1 });
  });

  it('the moon moth comes to your lamp while you stand still; the firefly keeps its spot', () => {
    const at = (kind: BugId): number => {
      const r = withBug(kind, 130, { act: 'go', ms: 3000 });
      const after = play(r, 15_000).r;
      return Math.hypot(after.dig!.bugs![0]!.home!.x - after.player.x, after.dig!.bugs![0]!.home!.y - after.player.y);
    };
    expect(at('moon_moth')).toBeLessThan(BUG_CATCH_PX + 1);
    expect(at('ember_firefly')).toBeCloseTo(130, 0);
  });

  it('one in a rock comes out when the rock breaks, and cannot be caught before', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = visit(seed, 2);
      const b = r.dig!.bugs!.find((x) => x.node !== undefined);
      if (!b) continue;
      expect(play(r, 200, [{ t: 'catch', id: b.id }]).r.player.targetBug ?? null).toBeNull();
      const near = { ...r, dig: { ...r.dig!, kinds: r.dig!.kinds.map((k, i) => (i === b.node ? '' as const : k)) }, map: { ...r.map, blocks: r.map.blocks.map((k, i) => (i === b.node ? 'floor' as const : k)) } };
      const { events } = play(near, 100);
      expect(events).toContainEqual(expect.objectContaining({ t: 'bug_out', bugId: b.id }));
      return;
    }
    throw new Error('no insect in a rock');
  });

  it('digging or walking off drops the catch; the insects never leave the floor by themselves', () => {
    const r = withBug('stone_woodlouse', 130);
    const on = step(r, [{ t: 'catch', id: 1 }], T, seededRng(1));
    expect(on.player.targetBug).toBe(1);
    expect(step(on, [{ t: 'click_point', x: r.player.x, y: r.player.y }], T, seededRng(1)).player.targetBug).toBeNull();
    for (let seed = 1; seed <= 6; seed++) {
      const v = visit(seed, 7);
      const after = play(v, 30_000).r;
      expect(after.dig!.bugs!.length).toBe(v.dig!.bugs!.length);
      for (const b of after.dig!.bugs!) if (b.node === undefined) expect(after.map.blocks[blockAt(b).r * after.map.cols + blockAt(b).c], `${b.kind}`).toBe('floor');
    }
  });
});

describe('the great stone', () => {
  const at5 = (): DungeonRun => {
    for (let seed = 1; seed < 60; seed++) {
      const r = visit(seed, CAVE_GUARDIAN_EVERY);
      if (r.dig!.great) return r;
    }
    throw new Error('no great stone');
  };
  it('lies on the ladder of depth 5 and 10, takes many hits, lets insects out on the way and pays all the warden paid', () => {
    const r = at5();
    const cell = r.dig!.great!.cell;
    expect(cell).toBe(r.dig!.ladder);
    expect(nodeHits(r.dig!, cell)).toBe(GREAT_STONE_HITS);
    const { cols } = r.map;
    const side = [1, -1, cols, -cols].map((o) => cell + o).find((i) => r.dig!.kinds[i] === '')!;
    const put: DungeonRun = { ...r, dig: { ...r.dig!, hazards: [], bugs: [] }, player: { ...r.player, x: ((side % cols) + 0.5) * DUNGEON_BLOCK, y: (Math.floor(side / cols) + 0.5) * DUNGEON_BLOCK } };
    const dig: DungeonInput = { t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols) };
    const { r: after, events } = play(put, 12_000, [dig], (x) => (x.dig!.kinds[cell] && x.timeMs >= x.player.pickReadyAt ? dig : null));
    expect(events.filter((e) => e.t === 'great_crack').map((e) => e.t === 'great_crack' && e.stage)).toEqual([1, 2]);
    expect(events.filter((e) => e.t === 'bug_out')).toHaveLength(2);
    expect(events.some((e) => e.t === 'ladder_found')).toBe(true);
    expect(events.some((e) => e.t === 'great_down')).toBe(true);
    expect(events.some((e) => e.t === 'drop')).toBe(true);
    expect(after.xpGained).toBeGreaterThanOrEqual(ENEMIES.skeleton.xp);
    expect(after.dig!.bugs!.every((b) => b.from === 'slime')).toBe(true);
  });
});

describe('the calm mine: the save', () => {
  it.each([85, 'current'])('both pre-cave mines resume safely even after a resave (SAVE %s)', (version) => {
    const opts = { seed: 7, xp: 0, gear: [], potions: 0 };
    for (const old of [newMineRun({ ...opts, visit: 4 }), newDigRun(opts)]) {
      expect(old.dig?.cave).toBeFalsy();
      expect(old.enemies.length).toBeGreaterThan(0);
      const foe = old.enemies[0]!;
      const run = { ...old, bag: { ...old.bag, gems: 7 }, player: { ...old.player, targetEnemyId: foe.id, pendingHit: true, path: [{ x: foe.x, y: foe.y }] } };
      const file = JSON.parse(toSaveText({ ...createNewPlayer(undefined, 1000), run }, 2000));
      if (typeof version === 'number') file.version = version;
      const read = readSave(JSON.stringify(file));
      if (!read.ok) throw new Error('the save was refused');
      const r = read.state.run!;
      expect(read.dropped).toBe(0);
      expect(r.enemies).toEqual([]);
      expect(r.player).toMatchObject({ targetEnemyId: null, pendingHit: false, path: [], hp: old.player.hp });
      expect([r.map, r.rocks, r.bag, r.dig?.kinds]).toEqual([old.map, old.rocks, run.bag, old.dig?.kinds]);
      expect(calmRun(r)).toBe(r);
      if (r.dig) {
        const down = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
        expect(down.floor).toBe(2);
        expect(down.enemies).toEqual([]);
      }
    }
  });

  it('startMine is calm, and what you netted comes home as items, also when you were carried out', () => {
    const base = createNewPlayer(undefined, 1000);
    const s = giveBasicTools({ ...base, player: { ...base.player, level: 5, xp: 900 } }, 'pickaxe');
    const { state, run } = startMine(s, 5, 1, 2000)!;
    expect(run.calm).toBe(true);
    expect(run.enemies).toEqual([]);
    for (const status of ['left', 'dead'] as const) {
      const home = finishRun(state, { ...run, status, bugs: { moon_moth: 2, frost_cricket: 1 } }, 3000)!;
      expect(home.player.materials.moon_moth).toBe(2);
      expect(home.player.seen.frost_cricket).toEqual({ count: 1, firstSeenAt: 3000 });
      const page = bugPage(home.player.seen);
      expect([page.found, page.total]).toEqual([2, BUG_TYPES.length]);
    }
  });

  it('an old visit with foes goes on calm: the same floor, bag, xp and way, the dug rocks stay', () => {
    const old = visit(3, 5, false);
    const mid: DungeonRun = { ...old, xpGained: 12, bag: { ...old.bag, gems: 7, slots: [{ kind: 'material', id: 'iron_ore', qty: 9 }] }, player: { ...old.player, hp: 4, targetEnemyId: 1, attackHold: true } };
    const c = calmRun(mid);
    expect(c.enemies).toEqual([]);
    expect(c.calm).toBe(true);
    expect([c.bag, c.xpGained, c.player.hp, c.map, c.dig!.kinds, c.floor]).toEqual([mid.bag, 12, 4, mid.map, mid.dig!.kinds, mid.floor]);
    expect(c.player.targetEnemyId).toBeNull();
    expect(c.dig!.guardian).toBeUndefined();
    expect(calmRun(c)).toBe(c);
    const felled = calmRun({ ...mid, enemies: mid.enemies.filter((e) => e.id !== mid.dig!.guardian?.id), dig: { ...mid.dig!, ...(mid.dig!.guardian ? { guardian: { ...mid.dig!.guardian, done: true as const } } : {}) } });
    expect(felled.dig!.great).toBeUndefined(); // the warden was beaten already: no stone in its place
    const crypt = { ...mid, place: 'crypt' as const };
    expect(calmRun(crypt)).toBe(crypt);
  });

  it.each([[1, 0.9, 2], [2, 0.5, 1], [3, 0.2, 0]] as const)('a warden saved in phase %i keeps its progress: the stone has the same damage and calls only the helpers still to come', (phase, left, still) => {
    let old: DungeonRun | undefined;
    for (let seed = 1; !old && seed < 60; seed++) {
      const r = visit(seed, CAVE_GUARDIAN_EVERY, false);
      if (r.dig!.guardian) old = r;
    }
    const mid = JSON.parse(JSON.stringify(old!)) as DungeonRun;
    const foes = mid.enemies.length;
    const warden = mid.enemies.find((e) => e.id === mid.dig!.guardian!.id)!;
    for (const f of phase === 3 ? [0.5, left] : [left]) { // through every phase, as in the fight
      warden.hp = Math.round(warden.maxHp * f);
      guardianStep(mid);
    }
    expect(mid.dig!.guardian!.phase).toBe(phase);
    expect(mid.enemies).toHaveLength(foes + 4 - still * 2);
    const s = createNewPlayer(undefined, 1000);
    const file = JSON.parse(toSaveText({ ...s, run: mid }, 2000)) as { version: number };
    file.version = 85;
    const read = readSave(JSON.stringify(file));
    if (!read.ok) throw new Error('the save was refused');
    const r = read.state.run!;
    const { cell, stage } = r.dig!.great!;
    expect(stage).toBe(phase - 1);
    expect(r.dig!.hits[cell] ?? 0).toBe(Math.floor((1 - warden.hp / warden.maxHp) * GREAT_STONE_HITS));
    expect(r.dig!.bugs!.length).toBe(Math.max(BUGS_PER_FLOOR_MIN, mid.enemies.length - 1)); // the helpers that came are insects now, each once
    expect(r.dig!.bugs!.every((b) => !b.from || bugPays(b) === 1)).toBe(true); // and each pays for one foe, no more

    const { cols } = r.map;
    const side = [1, -1, cols, -cols].map((o) => cell + o).find((i) => r.dig!.kinds[i] === '')!;
    const put: DungeonRun = { ...r, dig: { ...r.dig!, hazards: [], bugs: [] }, player: { ...r.player, x: ((side % cols) + 0.5) * DUNGEON_BLOCK, y: (Math.floor(side / cols) + 0.5) * DUNGEON_BLOCK } };
    const dig: DungeonInput = { t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols) };
    const { events } = play(put, 12_000, [dig], (x) => (x.dig!.kinds[cell] && x.timeMs >= x.player.pickReadyAt ? dig : null));
    expect(events.filter((e) => e.t === 'bug_out')).toHaveLength(still);
    expect(events.filter((e) => e.t === 'great_down')).toHaveLength(1);
  });

  it('every insect is a real bag item with a rank', () => {
    for (const b of BUG_TYPES) expect(getMaterialType(b.id)).toMatchObject({ name: b.name, rank: b.rank, group: 'material' });
  });
});

describe('balance: calm maps give the ore they gave', () => {
  it('ore, gems and value per hour within the cave band of the maps before (steel and basic pickaxe)', () => {
    for (const gear of [['basic_pickaxe'], ['steel_pickaxe']] as GearId[][]) {
      const sum = (calmMaps: boolean) => [1, 2, 3, 4, 5, 6].map((seed) => simulateMine({ mode: 'cave', seed: seed * 101, gear, calmMaps, varied: true })).reduce((a, x) => ({ ore: a.ore + x.ore, value: a.value + x.value, gems: a.gems + x.oreGems, stalls: a.stalls + x.stalls }), { ore: 0, value: 0, gems: 0, stalls: 0 });
      const before = sum(false);
      const now = sum(true);
      expect(Math.abs(now.ore / before.ore - 1)).toBeLessThanOrEqual(0.15);
      expect(Math.abs(now.value / before.value - 1)).toBeLessThanOrEqual(0.15);
      expect(now.stalls).toBeLessThanOrEqual(before.stalls);
    }
  }, 300_000);
});
