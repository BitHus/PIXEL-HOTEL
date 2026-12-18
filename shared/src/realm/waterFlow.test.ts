// BIG-LAND-1b WATER FLOWS LIKE A SPRING: a finite bucket on open ground, slant down a slope, thinner per block, the cap, drying, scooping.
import { describe, expect, it } from 'vitest';
import {
  REALM_POUR_CELL_CAP,
  REALM_POUR_DRY_MS,
  REALM_POUR_REACH,
  REALM_POUR_SETTLED_REACH,
} from '../config/realmWater.ts';
import type { GameState } from '../gameState.ts';
import { getCell, newGrid, R_AIR, R_LAVA, R_STONE, R_WATER, setCell, type RealmGrid } from './grid.ts';
import { realmKit } from './testKit.ts';
import { fillBucket, pourBucket, pourLanding, pourProblem } from './water.ts';
import { pourReach, realmFlowNextChange, realmWaterFlow, type RealmFlowCell } from './waterFlow.ts';

const T0 = 1_000_000;

/** A gen 2 land with the bucket forged and full, and a flat stone floor (top at FY - 1) of 21 x 21 around (CX, CZ), high above the land. */
function openGround() {
  const { s, g } = realmKit({ stone: 1 }, 2);
  const CX = 40;
  const CZ = 40;
  const FY = g.h - 4;
  for (let x = CX - 10; x <= CX + 10; x++) for (let z = CZ - 10; z <= CZ + 10; z++) setCell(g, x, FY - 1, z, R_STONE);
  const state: GameState = { ...s, player: { ...s.player, gear: [...s.player.gear, 'bucket'] }, realm: { ...s.realm, bucket: 1 } };
  const near = (f: readonly RealmFlowCell[]) => f.filter((c) => Math.abs(c.x - CX) <= 12 && Math.abs(c.z - CZ) <= 12 && c.y >= FY - 8);
  return { state, g, CX, CZ, FY, near };
}

/** An empty gen 2 grid with a placed source at `src` and its realm. */
function placedRealm(src: { x: number; y: number; z: number }, pouredAt?: number) {
  const key = `${src.x},${src.y},${src.z}`;
  return { water: [key], plants: {}, ...(pouredAt === undefined ? {} : { pouredAt: { [key]: pouredAt } }) };
}

const manhattan = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

describe('BIG-LAND-1b: one bucket on open ground', () => {
  it('pours on open gen 2 ground (no basin needed) and stays a small patch that thins per block', () => {
    const { state, g, CX, CZ, FY, near } = openGround();
    const src = { x: CX, y: FY, z: CZ };
    expect(pourProblem(state, g, src, null, T0)).toBeNull();
    const poured = pourBucket(state, g, src, null, T0);
    if (!poured.ok) throw new Error(poured.problem);
    expect(poured.state.realm.pouredAt).toEqual({ [`${CX},${FY},${CZ}`]: T0 });
    const flow = near(realmWaterFlow(g, poured.state.realm, T0));
    expect(flow.length).toBeGreaterThan(0);
    expect(flow.length).toBeLessThanOrEqual(REALM_POUR_CELL_CAP);
    for (const c of flow) {
      expect(c.y).toBe(FY);
      const d = manhattan(c, src);
      expect(d).toBeLessThanOrEqual(REALM_POUR_REACH);
      expect(c.level).toBe(REALM_POUR_REACH + 1 - d); // one step thinner per block: the edge (level 1) is the thin film
    }
    expect(Math.max(...flow.map((c) => manhattan(c, src)))).toBe(REALM_POUR_REACH);
  });

  it('dries the thin edge step by step to a settled patch that never grows again', () => {
    const { state, g, CX, CZ, FY, near } = openGround();
    const src = { x: CX, y: FY, z: CZ };
    const poured = pourBucket(state, g, src, null, T0);
    if (!poured.ok) throw new Error(poured.problem);
    const r = poured.state.realm;
    const reachAt = (now: number) => Math.max(0, ...near(realmWaterFlow(g, r, now)).map((c) => manhattan(c, src)));
    expect(reachAt(T0)).toBe(REALM_POUR_REACH);
    expect(reachAt(T0 + REALM_POUR_DRY_MS)).toBe(REALM_POUR_REACH - 1);
    expect(reachAt(T0 + REALM_POUR_DRY_MS * 99)).toBe(REALM_POUR_SETTLED_REACH);
    expect(realmFlowNextChange(r, T0 + 10)).toBe(T0 + REALM_POUR_DRY_MS);
    expect(realmFlowNextChange(r, T0 + REALM_POUR_DRY_MS * 99)).toBeNull();
    // An older pour (no time saved) is settled at once.
    expect(pourReach({}, `${CX},${FY},${CZ}`, T0)).toBe(REALM_POUR_SETTLED_REACH);
  });

  it('scooping the source takes its stream; a pour over open air falls to the first floor', () => {
    const { state, g, CX, CZ, FY, near } = openGround();
    const poured = pourBucket(state, g, { x: CX, y: FY + 3, z: CZ }, null, T0);
    if (!poured.ok) throw new Error(poured.problem);
    expect(poured.cell).toEqual({ x: CX, y: FY, z: CZ });
    expect(pourLanding(g, { x: CX + 1, y: FY + 5, z: CZ })).toEqual({ x: CX + 1, y: FY, z: CZ });
    const scooped = fillBucket(poured.state, g, { x: CX, y: FY, z: CZ }, null, T0);
    if (!scooped.ok) throw new Error(scooped.problem);
    expect(scooped.state.realm.pouredAt).toEqual({});
    expect(near(realmWaterFlow(g, scooped.state.realm, T0))).toEqual([]);
  });

  it('never pours onto lava', () => {
    const { state, g, CX, CZ, FY } = openGround();
    setCell(g, CX, FY - 1, CZ, R_LAVA);
    expect(pourProblem(state, g, { x: CX, y: FY, z: CZ }, null, T0)).toBe('leaks');
  });

  it('gen 1 keeps the basin rule (no open-ground pour)', () => {
    const { s, g, ground } = realmKit({ stone: 1 }, 1);
    const st: GameState = { ...s, player: { ...s.player, gear: [...s.player.gear, 'bucket'] }, realm: { ...s.realm, bucket: 1 } };
    expect(pourProblem(st, g, { ...ground, y: ground.y + 1 }, null, T0)).toBe('leaks');
  });
});

describe('BIG-LAND-1b: down a slope', () => {
  /** A staircase going down in +x: step i (x = 10 + 2i .. 11 + 2i) has its floor top at y 20 - i; a wide floor in z. */
  function stairs(): RealmGrid {
    const g = newGrid(2, 7, 96);
    for (let i = 0; i < 12; i++)
      for (let x = 10 + 2 * i; x <= 11 + 2 * i; x++) for (let z = 30; z <= 50; z++) for (let y = 1; y <= 20 - i; y++) setCell(g, x, y, z, R_STONE);
    return g;
  }

  it('runs downhill (slant toward the drop, not a plus) and stops at the cap', () => {
    const g = stairs();
    for (let x = 4; x <= 9; x++) for (let z = 30; z <= 50; z++) for (let y = 1; y <= 22; y++) setCell(g, x, y, z, R_STONE); // the hill behind
    const src = { x: 10, y: 21, z: 40 };
    setCell(g, src.x, src.y, src.z, R_WATER);
    const flow = realmWaterFlow(g, placedRealm(src, T0), T0);
    expect(flow.length).toBeLessThanOrEqual(REALM_POUR_CELL_CAP); // never past the bucket cap ...
    expect(Math.min(...flow.map((c) => c.y))).toBeLessThan(src.y - 3); // ... running down several steps
    // Downhill only: nothing runs back up the slope (x < source) and it stays a narrow stream, not a round flood.
    expect(flow.every((c) => c.x >= src.x)).toBe(true);
    expect(Math.max(...flow.map((c) => Math.abs(c.z - src.z)))).toBeLessThanOrEqual(1);
    // Falls are columns that start again below.
    expect(flow.some((c) => c.falling)).toBe(true);
  });

  it('a natural spring on the same slope never runs out but its reach keeps it short (a fall spends a level)', () => {
    const g = stairs();
    setCell(g, 10, 21, 40, R_WATER);
    const flow = realmWaterFlow(g, { plants: {} });
    expect(flow.length).toBeLessThanOrEqual(12);
    expect(flow.length).toBeGreaterThan(0);
  });

  it('several buckets add up but each stays bounded; a shared cell takes the higher level', () => {
    const g = newGrid(2, 7, 96);
    for (let x = 20; x <= 70; x++) for (let z = 20; z <= 70; z++) setCell(g, x, 5, z, R_STONE);
    const a = { x: 40, y: 6, z: 40 };
    const b = { x: 43, y: 6, z: 40 };
    setCell(g, a.x, a.y, a.z, R_WATER);
    setCell(g, b.x, b.y, b.z, R_WATER);
    const ka = `${a.x},${a.y},${a.z}`;
    const kb = `${b.x},${b.y},${b.z}`;
    const flow = realmWaterFlow(g, { water: [ka, kb], plants: {}, pouredAt: { [ka]: T0, [kb]: T0 } }, T0);
    expect(flow.length).toBeLessThanOrEqual(2 * REALM_POUR_CELL_CAP);
    const mid = flow.find((c) => c.x === 41 && c.z === 40)!;
    expect(mid.level).toBe(REALM_POUR_REACH); // next to a, three from b: a's level wins
    expect(flow.every((c) => Math.min(manhattan(c, a), manhattan(c, b)) <= REALM_POUR_REACH)).toBe(true);
  });

  it('fills a hole: the stream falls in and spreads again at its bottom', () => {
    const g = newGrid(2, 7, 96);
    for (let x = 30; x <= 50; x++) for (let z = 30; z <= 50; z++) for (let y = 1; y <= 5; y++) setCell(g, x, y, z, R_STONE);
    // a 1 x 3 pit two deep, two blocks from the source
    for (let x = 42; x <= 44; x++) for (const y of [4, 5]) setCell(g, x, y, 40, R_AIR);
    const src = { x: 40, y: 6, z: 40 };
    setCell(g, src.x, src.y, src.z, R_WATER);
    const flow = realmWaterFlow(g, placedRealm(src, T0), T0);
    expect(flow.some((c) => c.x === 42 && c.y === 4 && c.z === 40)).toBe(true);
    expect(flow.some((c) => c.x === 44 && c.y === 4 && c.z === 40)).toBe(true);
    // The slope find sends it toward the pit only: nothing runs to the far side (x < 40) on the top.
    expect(flow.some((c) => c.x < 40)).toBe(false);
    expect(getCell(g, 42, 4, 40)).toBe(R_AIR); // derived: the grid itself never changes
  });
});
