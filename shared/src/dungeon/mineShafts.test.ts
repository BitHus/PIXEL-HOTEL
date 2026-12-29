import { describe, expect, it } from 'vitest';
import {
  CAVE_ORE_BAND, DIG_DEPTH_MAX, DIG_SPAWN_CLEAR, SHAFT_GROVE_CAPS, SHAFT_LODE_CAVEINS, SHAFT_LODE_MORE, SHAFT_RIFT_BATS, SHAFT_RIFT_CRYSTALS, SHAFT_SPRING_HEAL,
  SHAFT_WORKS_CRATES, SHAFT_WORKS_SKELETONS, STAIRS_HEAL,
} from '../config.ts';
import { seededRng } from '../rng.ts';
import { CAVE_GATE_MS, CAVE_GATE_SEEDS, simulateMine } from './caveSim.ts';
import { withSteadyGems } from './steadyGems.ts';
import { blockAt, blockCenter } from './grid.ts';
import { getMineBlock } from './mineBlocks.ts';
import { isCalmShaft, shaftOffers, shaftsTo, shaftWords, withShaft, type MineShaft } from './mineShafts.ts';
import { caveFloor, newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';

const ALL: MineShaft[] = [{ id: 'spring' }, { id: 'grove' }, { id: 'lode', ore: 'iron' }, { id: 'lode', ore: 'copper' }, { id: 'rift' }, { id: 'works' }];
const start = (seed = 7, o: { shafts?: boolean; depth?: number } = {}): DungeonRun => newCaveRun({ seed, xp: 0, gear: [], potions: 0, ...o });
const atExit = (r: DungeonRun): DungeonRun => ({ ...r, status: 'exit_choice' });
const plainOre = (kinds: readonly string[]): number => kinds.filter((k) => ['coal', 'copper', 'iron', 'silver', 'gold_rock', 'cobalt', 'mithril'].includes(k)).length;

describe('TWO SHAFTS: the offer', () => {
  it('always one calm and one bold shaft, the same for a seed, never the same two floors in a row', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (let depth = 2; depth <= DIG_DEPTH_MAX; depth++) {
        const [a, b] = shaftsTo(seed, depth, false);
        expect(isCalmShaft(a.id)).toBe(true);
        expect(isCalmShaft(b.id)).toBe(false);
        expect(shaftsTo(seed, depth, false)).toEqual([a, b]);
        if (b.id === 'lode') expect(b.ore).not.toBe('mithril'); // the bare pickaxe never gets an ore it cannot break
        const [a2, b2] = shaftsTo(seed, depth + 1, false);
        expect(a2.id).not.toBe(a.id);
        expect(b2.id).not.toBe(b.id);
      }
    }
  });

  it('a mithril lode comes up for the steel pickaxe, from depth 5', () => {
    const lodes = Array.from({ length: 200 }, (_, seed) => [4, 5, 6, 7].map((d) => [d, shaftsTo(seed, d, true)[1]] as const)).flat().filter(([, s]) => s.ore === 'mithril');
    expect(lodes.length).toBeGreaterThan(0);
    expect(lodes.every(([d]) => d >= 5)).toBe(true);
  });

  it('no offer without shafts, on the last depth (the way out and the Lantern Hollow) or in an old visit', () => {
    expect(shaftOffers(start())).not.toBeNull();
    expect(shaftOffers(start(7, { shafts: false }))).toBeNull();
    expect(shaftOffers({ ...start(7, { depth: DIG_DEPTH_MAX }) })).toBeNull();
  });

  it('the words name both sides of every shaft', () => {
    for (const s of ALL) for (const d of [2, 5]) {
      const w = shaftWords(s, d);
      expect(w.name.length * w.gives.length * w.asks.length).toBeGreaterThan(0);
    }
    expect(shaftWords({ id: 'spring' }, 5).asks).toContain('great stone');
  });
});

describe('TWO SHAFTS: the floor', () => {
  it('keeps the caves, the ladder, the seam and the veins in the walls; the same seed gives the same floor', { timeout: 90_000 }, () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (let depth = 2; depth <= DIG_DEPTH_MAX; depth++) {
        const base = caveFloor(seed, depth, { day: 1, depth: 4, kind: 'iron' }, true);
        for (const shaft of ALL) {
          const f = withShaft(base, seed, depth, shaft);
          expect(withShaft(base, seed, depth, shaft)).toEqual(f);
          expect(f.map).toBe(base.map);
          expect(f.dig.ladder).toBe(base.dig.ladder);
          expect(f.dig.walls).toEqual(base.dig.walls);
          // What is rock stays rock, what is open stays open: only the kind of a node changes.
          f.dig.kinds.forEach((k, i) => {
            const was = base.dig.kinds[i]!;
            // An expect only for a wrong cell: millions of them take seconds.
            if ((k === '') !== (was === '')) expect(k === '', `seed ${seed} depth ${depth} cell ${i}`).toBe(was === '');
            if ((k === 'bedrock') !== (was === 'bedrock')) expect(k === 'bedrock', `seed ${seed} depth ${depth} cell ${i}`).toBe(was === 'bedrock');
          });
          for (const i of [...(base.dig.seam ?? []), base.dig.ladder!, ...(base.dig.walls ?? []).map((v) => v.trunk[0]!)]) expect(f.dig.kinds[i]).toBe(base.dig.kinds[i]);
          for (const [i, find] of Object.entries(base.dig.finds ?? {})) expect(f.dig.finds?.[Number(i)]).toEqual(find);
          expect(new Set(f.enemies.map((e) => e.id)).size).toBe(f.enemies.length);
          expect(f.dig.mobs).toBe(f.enemies.length);
          const s = blockAt(base.map.spawn);
          for (const e of f.enemies.slice(base.enemies.length)) {
            const b = blockAt(e);
            expect(Math.abs(b.c - s.c) + Math.abs(b.r - s.r)).toBeGreaterThanOrEqual(DIG_SPAWN_CLEAR);
          }
          for (const l of f.dig.lodes ?? []) expect(new Set(l.map((i) => f.dig.kinds[i])).size).toBe(1);
        }
      }
    }
  });

  it('each shaft gives and asks what its card says', () => {
    const sum = { crystals: 0, crates: 0, caps: 0, floors: 0 };
    for (let seed = 1; seed <= 30; seed++) {
      const depth = 3;
      const base = caveFloor(seed, depth, null, true);
      const f = (s: MineShaft) => withShaft(base, seed, depth, s);
      const finds = (d: DungeonRun['dig'], kind: string): number => Object.values(d!.finds ?? {}).filter((x) => x.kind === kind).length;
      sum.floors++;
      expect(f({ id: 'spring' }).enemies).toEqual([]);
      expect(f({ id: 'spring' }).dig.hazards).toEqual([]);
      expect(plainOre(f({ id: 'spring' }).dig.kinds)).toBeLessThan(plainOre(base.dig.kinds));
      expect(f({ id: 'grove' }).enemies.every((e) => e.kind === 'slime')).toBe(true);
      sum.caps += finds(f({ id: 'grove' }).dig, 'cap') - finds(base.dig, 'cap');
      const lode = f({ id: 'lode', ore: 'iron' });
      expect(plainOre(lode.dig.kinds)).toBeLessThanOrEqual(plainOre(base.dig.kinds) + SHAFT_LODE_MORE);
      expect(lode.dig.kinds.filter((k) => k === 'iron').length).toBeGreaterThan(plainOre(lode.dig.kinds) / 2);
      expect(lode.dig.hazards.length).toBe(base.dig.hazards.length + SHAFT_LODE_CAVEINS);
      const rift = f({ id: 'rift' });
      expect(rift.enemies.filter((e) => e.kind === 'bat').length).toBe(base.enemies.filter((e) => e.kind === 'bat').length + SHAFT_RIFT_BATS);
      expect(rift.dig.rare.every((i) => getMineBlock(rift.dig.kinds[i] as 'crystal').rare)).toBe(true);
      sum.crystals += rift.dig.rare.length - base.dig.rare.length;
      const works = f({ id: 'works' });
      expect(works.enemies.length).toBe(base.enemies.length + SHAFT_WORKS_SKELETONS);
      sum.crates += finds(works.dig, 'crate') - finds(base.dig, 'crate');
    }
    expect(sum.caps / sum.floors).toBe(SHAFT_GROVE_CAPS);
    expect(sum.crystals / sum.floors).toBe(SHAFT_RIFT_CRYSTALS);
    expect(sum.crates / sum.floors).toBe(SHAFT_WORKS_CRATES);
  });

  it('a warden keeps its post in every shaft', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const base = caveFloor(seed, 5, null, true);
      if (!base.dig.guardian) continue;
      for (const s of ALL) expect(withShaft(base, seed, 5, s).enemies.find((e) => e.id === base.dig.guardian!.id)).toEqual(base.enemies.find((e) => e.id === base.dig.guardian!.id));
    }
  });
});

describe('TWO SHAFTS: going down', () => {
  it('the picked shaft is the next floor; one that is not offered, or none, is a plain floor', () => {
    const r = atExit(start());
    const [calm, bold] = shaftOffers(r)!;
    for (const s of [calm, bold]) expect(step(r, [{ t: 'choose_exit', choice: 'deeper', shaft: s.id }], 0, seededRng(1)).dig!.shaft).toEqual(s);
    const other = (['spring', 'grove', 'lode', 'rift', 'works'] as const).find((id) => id !== calm.id && id !== bold.id)!;
    expect(step(r, [{ t: 'choose_exit', choice: 'deeper', shaft: other }], 0, seededRng(1)).dig!.shaft).toBeUndefined();
    const plain = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(plain.floor).toBe(2);
    expect(plain.dig!.shaft).toBeUndefined();
  });

  it('the spring heals on arrival, never past the full hp', () => {
    const r0 = Array.from({ length: 20 }, (_, i) => atExit(start(i + 1))).find((r) => shaftOffers(r)![0].id === 'spring')!;
    const hurt = (hp: number): DungeonRun => ({ ...r0, player: { ...r0.player, hp } });
    const go = (hp: number): DungeonRun => step(hurt(hp), [{ t: 'choose_exit', choice: 'deeper', shaft: 'spring' }], 0, seededRng(1));
    const max = r0.player.maxHp;
    expect(go(2).player.hp).toBe(2 + Math.round(max * STAIRS_HEAL) + Math.round(max * SHAFT_SPRING_HEAL));
    expect(go(max - 1).player.hp).toBe(max);
  });

  it("ACTION 'Down' on the open ladder asks which shaft; a visit without shafts goes down at once", () => {
    const open = (r: DungeonRun): DungeonRun => {
      const kinds = r.dig!.kinds.slice();
      kinds[r.dig!.ladder!] = '';
      const blocks = r.map.blocks.slice();
      blocks[r.dig!.ladder!] = 'floor';
      const at = blockCenter(r.map.exit.c, r.map.exit.r);
      return { ...r, manualExit: true, enemies: [], dig: { ...r.dig!, kinds }, map: { ...r.map, blocks }, player: { ...r.player, ...at } };
    };
    const asked = step(open(start()), [{ t: 'use' }], 0, seededRng(1));
    expect([asked.status, asked.floor]).toEqual(['exit_choice', 1]);
    const old = step(open(start(7, { shafts: false })), [{ t: 'use' }], 0, seededRng(1));
    expect([old.status, old.floor]).toEqual(['active', 2]);
  });
});

describe('TWO SHAFTS: the balance gate', () => {
  it(`every side pays the plain floor's ore and ore gems within ${CAVE_ORE_BAND * 100}%, and never more than ${CAVE_ORE_BAND * 100}% more value`, () => {
    const run = (shaft?: 'calm' | 'bold' | 'turns') => {
      const all = CAVE_GATE_SEEDS.map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: CAVE_GATE_MS, ...(shaft ? { shaft } : {}) })));
      const per = (f: (x: (typeof all)[number]) => number): number => all.reduce((a, x) => a + f(x), 0);
      return { ore: per((x) => x.ore), gems: per((x) => x.oreGems), value: per((x) => x.value) };
    };
    const plain = run();
    for (const side of ['calm', 'bold', 'turns'] as const) {
      const r = run(side);
      for (const k of ['ore', 'gems'] as const) {
        expect(r[k] / plain[k], `${side} ${k}`).toBeGreaterThan(1 - CAVE_ORE_BAND - (side === 'calm' ? 0.05 : 0)); // the calm side may pay a little less: that is its price
        expect(r[k] / plain[k], `${side} ${k}`).toBeLessThan(1 + CAVE_ORE_BAND);
      }
      expect(r.value / plain.value, `${side} value`).toBeLessThan(1 + CAVE_ORE_BAND);
    }
  }, 240_000);
});
