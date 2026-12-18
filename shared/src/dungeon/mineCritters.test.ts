import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MINE_CRITTER_DROP_CHANCE, MINE_CRITTER_FINDS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { isMaterialId } from '../materials.ts';
import { critterFindsAt, mineCritterDrop } from './mineCritters.ts';
import { deepBandAt } from './mineBands.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';
import { bagLoot } from './runBag.ts';
import pickUpgrades from '../../data/pickUpgrades.json';

describe('M-G mine critters: the table', () => {
  it('every find is a real item the pick fittings ask for (no new item, never gems or gold)', () => {
    const fittingFinds = new Set(pickUpgrades.flatMap((p) => Object.keys(p.finds)));
    for (const kind of ['slime', 'bat'] as const)
      for (let depth = 1; depth <= 12; depth++)
        for (const f of critterFindsAt(kind, depth)) {
          expect(isMaterialId(f.item)).toBe(true);
          expect(fittingFinds.has(f.item)).toBe(true);
          expect(['gems', 'gold']).not.toContain(f.item);
        }
  });
  it('shallow depths: no crystal from a slime before depth 3; a deep band adds its block', () => {
    expect(critterFindsAt('slime', 1).map((f) => f.item)).toEqual(['bone']);
    expect(critterFindsAt('bat', 2).map((f) => f.item)).toEqual(['bone', 'crystal']);
    for (let depth = 1; depth <= 12; depth++) {
      const band = deepBandAt(depth);
      expect(critterFindsAt('bat', depth).some((f) => f.item === band?.block)).toBe(band !== null);
    }
    expect(critterFindsAt('bat', 5, false).map((f) => f.item)).toEqual(['bone', 'crystal']);
  });
  it('an unknown kind uses the slime list', () => {
    expect(critterFindsAt('ghoul', 3)).toEqual(critterFindsAt('slime', 3));
  });
});

describe('M-G mine critters: the roll', () => {
  it('is pure: same seed, depth and enemy id = same drop', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 99 }), (seed, depth, id) => {
        expect(mineCritterDrop(seed, depth, id, 'bat')).toEqual(mineCritterDrop(seed, depth, id, 'bat'));
        const d = mineCritterDrop(seed, depth, id, 'slime');
        if (d) {
          expect(d.qty).toBe(1);
          expect(critterFindsAt('slime', depth).map((f) => f.item)).toContain(d.item);
        }
      }),
    );
  });
  it('drops at about MINE_CRITTER_DROP_CHANCE and every weighted find shows up', () => {
    let hit = 0;
    const seen = new Set<string>();
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const d = mineCritterDrop(1000 + i, 5, 1 + (i % 7), 'bat');
      if (d) {
        hit++;
        seen.add(d.item);
      }
    }
    expect(hit / n).toBeGreaterThan(MINE_CRITTER_DROP_CHANCE - 0.04);
    expect(hit / n).toBeLessThan(MINE_CRITTER_DROP_CHANCE + 0.04);
    expect([...seen].sort()).toEqual(['bone', 'crystal', 'marble']);
  });
  it('the kill switch drops nothing', () => {
    for (let i = 0; i < 200; i++) expect(mineCritterDrop(i, 3, 1, 'bat', false)).toBeNull();
  });
  it('the table has weights for both mine kinds', () => {
    expect(MINE_CRITTER_FINDS.slime.length).toBeGreaterThan(0);
    expect(MINE_CRITTER_FINDS.bat.length).toBeGreaterThan(0);
  });
});

/** A cave run with one critter at 1 hp right beside the player; the player clicks it until it dies. */
function killOne(seed: number, depth: number): { r: DungeonRun; kind: string; id: number } | null {
  const r0 = newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth });
  const e = r0.enemies.find((x) => x.id !== r0.dig?.guardian?.id);
  if (!e) return null;
  let r: DungeonRun = { ...r0, player: { ...r0.player, x: e.x + 20, y: e.y, path: [] }, enemies: r0.enemies.map((x) => (x.id === e.id ? { ...x, hp: 1 } : x)) };
  const rng = seededRng(3);
  for (let k = 0; k < 10 && r.enemies.some((x) => x.id === e.id); k++) r = step(r, [{ t: 'click_enemy', id: e.id }], 400, rng);
  return r.enemies.some((x) => x.id === e.id) ? null : { r, kind: e.kind, id: e.id };
}

describe('M-G mine critters: in the run', () => {
  it('a killed mine critter drops exactly what the rule says, on the ground, and never gold', () => {
    let checked = 0;
    let dropped = 0;
    for (let seed = 1; seed <= 60 && checked < 20; seed++) {
      const depth = 1 + (seed % 9);
      const k = killOne(seed, depth);
      if (!k) continue;
      checked++;
      const want = mineCritterDrop(seed, depth, k.id, k.kind);
      const ground = (k.r.drops ?? []).filter((d) => d.item === want?.item);
      if (want) {
        dropped++;
        expect(ground.length > 0 || bagLoot(k.r.bag).some((l) => l.item === want.item)).toBe(true);
      }
      expect(k.r.bag.gold).toBe(0);
    }
    expect(checked).toBeGreaterThan(5);
    expect(dropped).toBeGreaterThan(0);
  });
});
