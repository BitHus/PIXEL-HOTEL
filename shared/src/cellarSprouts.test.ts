import { describe, expect, it } from 'vitest';
import { CELLAR_FIRST_SPORES, CELLAR_LOAM_CELLS, CELLAR_UNLOCK_LEVEL, CELLAR_BUILD_COST, PLANTS_ROOM_CAP, PLANT_REFUSALS } from './config.ts';
import { buildCellar } from './cellarRooms.ts';
import { furnishCellar } from './cellarFurnishing.ts';
import { CELLAR_FIRST_SEED, CELLAR_YOUNG_READY_MS, cellarSproutsGiven, plantCellarSprouts } from './cellarSprouts.ts';
import { cellarLoamCells, isCellarLoam, isDarkSeed, plantProblem, plantSeed, spliceSeed } from './farm.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { roomAtLevel } from './room.ts';

const ctx = { standing: [], from: null };
function withCellar() {
  const s = createNewPlayer(undefined, 0);
  const rich = applyChange(s, { reason: 'debug', gems: CELLAR_BUILD_COST, materials: { turnip_seed: 2, glowcap_spore: 2 } }, 1)!;
  const built = buildCellar({ ...rich, player: { ...rich.player, level: CELLAR_UNLOCK_LEVEL } }, 2)!;
  return furnishCellar(built, 3);
}
const cellarOf = (s: ReturnType<typeof withCellar>) => s.rooms.find((r) => r.id === s.player.cellarRoomId)!;

describe('R21-CELLAR-1a growing in the dark', () => {
  it('loam cells: 4 / 6 / 8 by cellar level, every one on the floor, each level keeps the ones before; the cap is 8', () => {
    const room = cellarOf(withCellar());
    expect(CELLAR_LOAM_CELLS.map((l) => l.length)).toEqual([4, 6, 8]);
    for (const level of [1, 2, 3] as const) {
      const r = roomAtLevel(room, level);
      expect(cellarLoamCells(r)).toHaveLength(CELLAR_LOAM_CELLS[level - 1]!.length);
      if (level > 1) for (const [c, row] of CELLAR_LOAM_CELLS[level - 2]!) expect(isCellarLoam(r, c, row)).toBe(true);
    }
    expect(PLANTS_ROOM_CAP.cellar).toBe(8);
  });

  it('only dark crops grow on the loam; plain floor and other seeds are refused; no splicing down here', () => {
    const s = withCellar();
    const room = cellarOf(s);
    const [loam] = cellarLoamCells(room).filter(({ c, r }) => plantProblem(room, s.items, c, r, ctx, undefined, 'glowcap_spore') === null);
    expect(loam).toBeDefined();
    expect(isDarkSeed('glowcap_spore') && isDarkSeed('brown_cap_seed')).toBe(true);
    expect(isDarkSeed('turnip_seed')).toBe(false);
    expect(plantProblem(room, s.items, loam!.c, loam!.r, ctx, undefined, 'turnip_seed')).toBe('too_dark');
    expect(PLANT_REFUSALS.too_dark).toMatch(/dark/);
    expect(plantProblem(room, s.items, 4, 2, ctx, undefined, 'glowcap_spore')).toBe('no_soil');
    const planted = plantSeed(s, room.id, loam!.c, loam!.r, 'glowcap_spore', 10, ctx);
    expect(planted.ok).toBe(true);
    if (!planted.ok) return;
    expect(planted.state.player.materials.glowcap_spore).toBe(1);
    expect(spliceSeed(planted.state, room.id, loam!.c, loam!.r, 'glowcap_spore', 11)).toEqual({ ok: false, problem: 'nothing_happens' });
  });

  it('the first visit: one ripe and one young brown cap on the loam, spores in the bag, one ledger entry, once per save', () => {
    const s = withCellar();
    expect(cellarSproutsGiven(s)).toBe(false);
    const next = plantCellarSprouts(s, 100_000);
    const room = cellarOf(next);
    const plants = Object.values(room.plants);
    expect(plants).toHaveLength(2);
    expect(plants.every((p) => p.seed === CELLAR_FIRST_SEED)).toBe(true);
    expect(plants.some((p) => p.readyAt <= 100_000)).toBe(true);
    expect(plants.some((p) => p.readyAt === 100_000 + CELLAR_YOUNG_READY_MS)).toBe(true);
    for (const k of Object.keys(room.plants)) {
      const [c, r] = k.split(',').map(Number) as [number, number];
      expect(isCellarLoam(room, c, r)).toBe(true);
    }
    expect((next.player.materials[CELLAR_FIRST_SEED] ?? 0) - (s.player.materials[CELLAR_FIRST_SEED] ?? 0)).toBe(CELLAR_FIRST_SPORES);
    expect(next.ledger.filter((e) => e.note === 'cellar sprouts')).toHaveLength(1);
    expect(next.player.wallet).toEqual(s.player.wallet);
    expect(cellarSproutsGiven(next)).toBe(true);
    expect(plantCellarSprouts(next, 200_000)).toBe(next);
  });

  it('no cellar: nothing happens', () => {
    const s = createNewPlayer(undefined, 0);
    expect(plantCellarSprouts(s, 5)).toBe(s);
  });
});
