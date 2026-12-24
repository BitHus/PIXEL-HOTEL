// SILVER, GOLD, COBALT (24 Dec): only coal gives way, the tiers come in order, gold ore is not money, an older save loses nothing.
import { describe, expect, it } from 'vitest';
import { FORGE, SAVE_VERSION, createNewPlayer, getMaterialType, readSave, smelt, toSaveText } from '../index.ts';
import { generateCaveFloor } from './caveGen.ts';
import { getMineBlock } from './mineBlocks.ts';
import { metalWeights, withMetals } from './mineMetals.ts';

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 13);
const METALS = ['silver', 'gold_rock', 'cobalt'] as const;
const floor = (seed: number, depth: number) => ({ was: generateCaveFloor(seed, depth), now: withMetals(generateCaveFloor(seed, depth), seed, depth) });

describe('the three metals in the mine', () => {
  it('only coal gives way: every other cell, the finds and the ladder stay as they were, the same seed gives the same floor', () => {
    for (const seed of SEEDS) for (const depth of [1, 2, 4, 7, 10]) {
      const { was, now } = floor(seed, depth);
      was.dig.kinds.forEach((k, i) => {
        const n = now.dig.kinds[i]!;
        if (n !== k) expect([k, METALS.includes(n as never)]).toEqual(['coal', true]);
      });
      expect({ ...now.dig, kinds: 0 }).toEqual({ ...was.dig, kinds: 0 });
      expect(now.map).toEqual(was.map);
      expect(withMetals(was, seed, depth)).toEqual(now);
    }
  });

  it('silver from depth 2, gold from 3, cobalt from 4: silver is the most common high up, cobalt deep down; coal never runs out', () => {
    const count = (depth: number, kind: string): number => SEEDS.reduce((a, s) => a + floor(s, depth).now.dig.kinds.filter((k) => k === kind).length, 0);
    expect(METALS.map((m) => count(1, m))).toEqual([0, 0, 0]);
    expect(METALS.map((m) => count(2, m) > 0)).toEqual([true, false, false]);
    expect(METALS.map((m) => count(3, m) > 0)).toEqual([true, true, false]);
    expect(METALS.map((m) => count(4, m) > 0)).toEqual([true, true, true]);
    expect(count(4, 'silver')).toBeGreaterThan(count(4, 'cobalt'));
    expect(count(10, 'cobalt')).toBeGreaterThan(count(10, 'silver'));
    for (const d of [2, 5, 10]) expect(count(d, 'coal') / SEEDS.length).toBeGreaterThan(2); // measured 2.4 to 5.7 a floor
    expect(metalWeights(1)).toEqual([]);
  });

  it('the ladder of tiers climbs: hits, ore value, bar value and fee, copper to mithril', () => {
    const order = ['copper', 'iron', 'silver', 'gold', 'cobalt', 'mithril'];
    expect(FORGE.smelting.map((s) => s.bar)).toEqual(order.map((m) => `${m}_bar`));
    const up = (n: number[], strict = true): void => n.slice(1).forEach((v, i) => (strict ? expect(v).toBeGreaterThan(n[i]!) : expect(v).toBeGreaterThanOrEqual(n[i]!)));
    up(FORGE.smelting.map((s) => s.fee));
    up(FORGE.smelting.map((s) => getMaterialType(s.ore).baseValue));
    up(FORGE.smelting.map((s) => getMaterialType(s.bar).baseValue));
    up((['copper', 'iron', 'silver', 'gold_rock', 'cobalt', 'mithril'] as const).map((k) => getMineBlock(k).hits), false);
  });

  it('a gold bar is a material: smelting it takes ore and the fee in gems and never touches the gold wallet', () => {
    const s = createNewPlayer(undefined, 1_000);
    const rich = { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 100 }, materials: { ...s.player.materials, gold_ore: 4 } } };
    const made = smelt(rich, 'gold_bar', 2_000)!;
    expect(made.player.materials.gold_bar).toBe(1);
    expect(made.player.materials.gold_ore).toBe(1);
    expect(made.player.wallet.gems).toBe(94);
    expect(made.player.wallet.gold).toBe(s.player.wallet.gold);
  });

  it('SAVE 75 loads at 76 with nothing lost, and the new ore and bars survive a save', () => {
    const s = createNewPlayer(undefined, 1_000);
    const held = { ...s, player: { ...s.player, materials: { ...s.player.materials, copper_bar: 3, iron_ore: 7, mithril_bar: 2, coal: 9 } } };
    const file = JSON.parse(toSaveText(held, 2_000)) as { version: number };
    file.version = 75;
    const r = readSave(JSON.stringify(file));
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(76);
    expect(r.ok && r.migrated && r.dropped === 0).toBe(true);
    if (r.ok) expect(r.state).toEqual(held);
    const more = { ...held, player: { ...held.player, materials: { ...held.player.materials, silver_ore: 1, gold_ore: 2, cobalt_ore: 3, silver_bar: 4, gold_bar: 5, cobalt_bar: 6 } } };
    const back = readSave(toSaveText(more, 2_000));
    expect(back.ok && back.state).toEqual(more);
  });
});
