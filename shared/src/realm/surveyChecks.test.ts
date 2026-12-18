// DC2: the six checkers on small hand-built realms. `flat()` = grass on y 3 (stand level 4), far from every plot of a gen 1 land.
import { describe, expect, it } from 'vitest';
import { REALM_GEN } from '../config/realm.ts';
import { decodeRealm } from './codec.ts';
import { world2 } from './gen2/world.ts';
import { kindIndex, newGrid, R_AIR, R_GRASS, R_STONE, R_WATER, setCell, type RealmGrid } from './grid.ts';
import { tavernPlot } from './plots.ts';
import { newRealm, realmSeedFrom } from './state.ts';
import { checkBridge, checkFloor, checkLantern, checkPlants, checkStair, checkWall, streamBridgeAt, SURVEY_TASK_IDS, surveyCheck, surveyScan } from './surveyChecks.ts';
import { realmWaterFlow } from './waterFlow.ts';
import { flat } from './testKit.ts';
import type { Plant } from '../room.ts';

const put = (g: RealmGrid, x: number, y: number, z: number, kind = 'dirt'): void => setCell(g, x, y, z, kindIndex(g, kind));
const plant = {} as Plant;
const plantsAt = (...keys: string[]): Record<string, Plant> => Object.fromEntries(keys.map((k) => [k, plant]));
/** Runs a build turned four ways (x/z swapped and mirrored) so no checker leans on one direction. */
const turns: ((x: number, z: number) => [number, number])[] = [(x, z) => [x, z], (x, z) => [z, x], (x, z) => [9 - x, z], (x, z) => [z, 9 - x]];

describe('DC2 survey checks: natural terrain never counts', () => {
  it('a flat hand-made land: every job is at 0', () => {
    const g = flat();
    for (const id of SURVEY_TASK_IDS) expect(surveyCheck(id, { plants: {} }, g), id).toMatchObject({ done: false, progress: 0 });
    expect(surveyScan(g).placed).toEqual([]);
  });
  it('fresh seeded lands (gen 1 and the gen 2 island, 6 seeds each): every job is at 0', () => {
    for (const gen of [1, 2])
      for (let i = 0; i < 6; i++) {
        const realm = newRealm(realmSeedFrom(i + 1, `p${i}`), undefined, gen);
        const g = decodeRealm(realm);
        const scan = surveyScan(g);
        expect(scan.placed.length, `gen ${gen} seed ${i}`).toBe(0);
        for (const id of SURVEY_TASK_IDS) expect(surveyCheck(id, realm, g, scan), `${id} gen ${gen} seed ${i}`).toMatchObject({ done: false, progress: 0 });
      }
    expect([1, 2]).toContain(REALM_GEN);
  });
  it('terrain shaped like every job (terrain kinds only) still counts for nothing', () => {
    const g = flat();
    for (let k = 0; k < 3; k++) for (let h = 0; h <= k; h++) setCell(g, 2 + k, 4 + h, 2, R_STONE); // a natural stair
    for (let k = 0; k < 3; k++) for (let h = 0; h < 2; h++) setCell(g, 2 + k, 4 + h, 6, R_GRASS); // a natural wall
    for (const id of SURVEY_TASK_IDS) expect(surveyCheck(id, { plants: {} }, g).progress, id).toBe(0);
  });
});

describe('DC2 floor: a level 3 x 3 of placed blocks with air on top', () => {
  it('counts up block by block and is done at 9, anywhere and at any height', () => {
    for (const [ox, oz, y] of [
      [1, 1, 4],
      [6, 5, 4],
      [3, 3, 9],
    ] as const) {
      const g = flat();
      let n = 0;
      for (let dz = 0; dz < 3; dz++)
        for (let dx = 0; dx < 3; dx++) {
          expect(checkFloor(surveyScan(g))).toEqual({ done: false, progress: n, target: 9 });
          put(g, ox + dx, y, oz + dz, n % 2 ? 'stone' : 'planks');
          n++;
        }
      expect(checkFloor(surveyScan(g))).toEqual({ done: true, progress: 9, target: 9 });
    }
  });
  it('a hole, a step in it, a stairs block or a block on top spoils it', () => {
    const build = (): RealmGrid => {
      const g = flat();
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) put(g, 2 + dx, 4, 2 + dz);
      return g;
    };
    const hole = build();
    setCell(hole, 3, 4, 3, R_AIR);
    expect(checkFloor(surveyScan(hole))).toMatchObject({ done: false, progress: 8 });
    const covered = build();
    put(covered, 3, 5, 3);
    expect(checkFloor(surveyScan(covered)).done).toBe(false);
    const stairs = build();
    put(stairs, 3, 4, 3, 'oak_stairs@1');
    expect(checkFloor(surveyScan(stairs)).done).toBe(false);
    const natural = build();
    setCell(natural, 3, 4, 3, R_STONE); // one natural block in the square
    expect(checkFloor(surveyScan(natural))).toMatchObject({ done: false, progress: 8 });
    expect(checkFloor(surveyScan(build())).done).toBe(true);
  });
  it('9 blocks in an L or a 1 x 9 strip are no floor', () => {
    const g = flat();
    for (let k = 0; k < 9; k++) put(g, k, 4, 0);
    expect(checkFloor(surveyScan(g))).toMatchObject({ done: false, progress: 3 });
  });
});

describe('DC2 wall: 3 long, 2 high, one face open', () => {
  it('stands along x and along z, mirrored too', () => {
    for (const t of turns) {
      const g = flat();
      for (let k = 0; k < 3; k++)
        for (let h = 0; h < 2; h++) {
          expect(checkWall(surveyScan(g)).done).toBe(false);
          const [x, z] = t(2 + k, 4);
          put(g, x, 4 + h, z);
        }
      expect(checkWall(surveyScan(g))).toEqual({ done: true, progress: 6, target: 6 });
    }
  });
  it('one row high, two long, or a stairs block in it is no wall; progress never reads 6 / 6 undone', () => {
    const low = flat();
    for (let k = 0; k < 5; k++) put(low, 2 + k, 4, 4);
    expect(checkWall(surveyScan(low))).toMatchObject({ done: false, progress: 3 });
    const short = flat();
    for (let k = 0; k < 2; k++) for (let h = 0; h < 4; h++) put(short, 2 + k, 4 + h, 4);
    expect(checkWall(surveyScan(short))).toMatchObject({ done: false, progress: 4 });
    const stair = flat();
    for (let k = 0; k < 3; k++) for (let h = 0; h < 2; h++) put(stair, 2 + k, 4 + h, 4, k === 1 && h === 1 ? 'plank_stairs@0' : 'brick');
    expect(checkWall(surveyScan(stair))).toMatchObject({ done: false, progress: 5 });
    // Walled in on both sides (buried in natural stone): no open face.
    const buried = flat();
    for (let k = 0; k < 3; k++)
      for (let h = 0; h < 2; h++) {
        put(buried, 2 + k, 4 + h, 4);
        setCell(buried, 2 + k, 4 + h, 3, R_STONE);
        setCell(buried, 2 + k, 4 + h, 5, R_STONE);
      }
    expect(checkWall(surveyScan(buried))).toEqual({ done: false, progress: 5, target: 6 });
    setCell(buried, 2, 4, 3, R_AIR);
    setCell(buried, 3, 4, 3, R_AIR);
    setCell(buried, 4, 4, 3, R_AIR);
    setCell(buried, 2, 5, 3, R_AIR);
    setCell(buried, 3, 5, 3, R_AIR);
    expect(checkWall(surveyScan(buried)).done).toBe(false);
    setCell(buried, 4, 5, 3, R_AIR);
    expect(checkWall(surveyScan(buried)).done).toBe(true);
  });
  it('a wall on natural ground whose low row is terrain does not count', () => {
    const g = flat();
    for (let k = 0; k < 3; k++) {
      setCell(g, 2 + k, 4, 4, R_STONE);
      put(g, 2 + k, 5, 4);
    }
    expect(checkWall(surveyScan(g))).toMatchObject({ done: false, progress: 3 });
  });
});

describe('DC2 stair: 3 placed steps rising one block each, head room over each', () => {
  it('rises in all four directions, full blocks or stairs blocks', () => {
    for (const t of turns)
      for (const kind of ['dirt', 'oak_stairs@2']) {
        const g = flat();
        for (let k = 0; k < 3; k++) {
          expect(checkStair(surveyScan(g))).toMatchObject({ done: false, progress: k });
          const [x, z] = t(3 + k, 5);
          for (let h = 0; h < k; h++) put(g, x, 4 + h, z, 'stone'); // the fill under the step
          put(g, x, 4 + k, z, kind);
        }
        expect(checkStair(surveyScan(g))).toEqual({ done: true, progress: 3, target: 3 });
      }
  });
  it('a 2-block jump, a flat run or a low roof over a step is no stair', () => {
    const jump = flat();
    put(jump, 3, 4, 5);
    put(jump, 4, 5, 5);
    put(jump, 5, 7, 5);
    expect(checkStair(surveyScan(jump))).toMatchObject({ done: false, progress: 2 });
    const level = flat();
    for (let k = 0; k < 4; k++) put(level, 3 + k, 4, 5);
    expect(checkStair(surveyScan(level))).toMatchObject({ done: false, progress: 1 });
    const roof = flat();
    for (let k = 0; k < 3; k++) put(roof, 3 + k, 4 + k, 5);
    put(roof, 4, 7, 5); // one air cell over the middle step, then a block
    expect(checkStair(surveyScan(roof)).done).toBe(false);
    setCell(roof, 4, 7, 5, R_AIR);
    expect(checkStair(surveyScan(roof)).done).toBe(true);
  });
  it('a wall or a floor is no stair', () => {
    const g = flat();
    for (let k = 0; k < 3; k++) for (let h = 0; h < 3; h++) put(g, 2 + k, 4 + h, 4);
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) put(g, 6 + dx, 4, 6 + dz);
    expect(checkStair(surveyScan(g))).toMatchObject({ done: false, progress: 1 });
  });
});

describe('DC2 plants: 3 in a row', () => {
  it('3 plants side by side along x or z on one level', () => {
    const g = flat();
    const s = surveyScan(g);
    expect(checkPlants(s, {})).toEqual({ done: false, progress: 0, target: 3 });
    expect(checkPlants(s, plantsAt('2,3,2'))).toMatchObject({ done: false, progress: 1 });
    expect(checkPlants(s, plantsAt('2,3,2', '3,3,2'))).toMatchObject({ done: false, progress: 2 });
    expect(checkPlants(s, plantsAt('2,3,2', '3,3,2', '4,3,2')).done).toBe(true);
    expect(checkPlants(s, plantsAt('4,3,2', '2,3,2', '3,3,2')).done).toBe(true); // any key order
    expect(checkPlants(s, plantsAt('2,3,2', '2,3,3', '2,3,4')).done).toBe(true);
  });
  it('a gap, a corner, a diagonal or two levels are no row', () => {
    const s = surveyScan(flat());
    expect(checkPlants(s, plantsAt('2,3,2', '3,3,2', '5,3,2'))).toMatchObject({ done: false, progress: 2 });
    expect(checkPlants(s, plantsAt('2,3,2', '3,3,2', '3,3,3'))).toMatchObject({ done: false, progress: 2 });
    expect(checkPlants(s, plantsAt('2,3,2', '3,3,3', '4,3,4'))).toMatchObject({ done: false, progress: 1 });
    expect(checkPlants(s, plantsAt('2,3,2', '3,4,2', '4,3,2'))).toMatchObject({ done: false, progress: 1 });
    expect(checkPlants(s, plantsAt('junk', '2,3,2')).progress).toBe(1);
  });
});

describe('stream bridge placement', () => {
  it.each(['x', 'z'])('recognises a flowing span along %s and keeps the ordinary bridge valid after damming', axis => {
    const g = newGrid(2, 1, 96);
    const cell = (i: number, j = 0, y = 9) => ({ x: 48 + (axis === 'x' ? i : j), y, z: 48 + (axis === 'x' ? j : i) });
    const ground = (i: number, j: number, kind: number) => {
      const { x, z } = cell(i, j);
      setCell(g, x, 8, z, kind);
    };
    for (let x = 43; x <= 53; x++) for (let z = 43; z <= 53; z++) {
      setCell(g, x, 7, z, R_STONE);
      setCell(g, x, 8, z, R_GRASS);
    }
    for (let i = -1; i <= 1; i++) ground(i, 0, R_AIR);
    ground(0, -2, R_WATER);
    ground(0, -1, R_AIR);
    const bridge = (i: number) => {
      const flow = realmWaterFlow(g, { plants: {} });
      return streamBridgeAt(g, cell(i), (x, y, z) => flow.some(c => c.x === x && c.y === y && c.z === z));
    };
    for (const i of [-1, 1, 0]) {
      const { x, y, z } = cell(i);
      put(g, x, y, z, 'dock_planks');
      expect(bridge(i)).toBe(i === 0);
    }
    expect(bridge(1)).toBe(true);
    expect(bridge(2)).toBe(false);
    ground(2, 0, R_AIR);
    expect(bridge(0)).toBe(false);
    ground(2, 0, R_GRASS);
    ground(0, -1, R_STONE);
    expect(bridge(0)).toBe(false);
    expect(checkBridge(surveyScan(g)).done).toBe(true);
    for (let i = -1; i <= 1; i++) ground(i, 0, R_WATER);
    expect(bridge(0)).toBe(false);
  });
});

describe('DC2 bridge: 3 placed blocks over nothing, bank to bank', () => {
  /** A ditch along the line at x 3..(3 + len - 1), `deep` blocks deep (2 = the grass and the stone under it), in the turned frame. */
  const ditch = (t: (x: number, z: number) => [number, number], len = 3, fill = R_AIR, deep = 2): RealmGrid => {
    const g = flat();
    for (let k = 0; k < len; k++) {
      const [x, z] = t(3 + k, 5);
      for (let h = 0; h < deep; h++) setCell(g, x, 3 - h, z, fill);
    }
    return g;
  };
  it('flush with the banks over a dug ditch, along x and z; water under it counts as a gap', () => {
    for (const t of turns)
      for (const fill of [R_AIR, R_WATER]) {
        const g = ditch(t, 3, fill);
        for (let k = 0; k < 3; k++) {
          expect(checkBridge(surveyScan(g)).done).toBe(false);
          const [x, z] = t(3 + k, 5);
          put(g, x, 3, z, 'planks');
        }
        expect(checkBridge(surveyScan(g))).toEqual({ done: true, progress: 3, target: 3 });
      }
  });
  it('laid on top of the banks (one level up) and a longer span both count', () => {
    const g = ditch(turns[0]!, 4);
    for (let k = -1; k <= 4; k++) put(g, 3 + k, 4, 5); // from a block on one bank to a block on the other, one level above the grass
    expect(checkBridge(surveyScan(g)).done).toBe(true);
    // A ditch only ONE block deep: a block put in it just fills it (no bridge), three laid one step above it are a bridge (the banks are one level lower).
    const shallow = ditch(turns[0]!, 3, R_AIR, 1);
    for (let k = 0; k < 3; k++) put(shallow, 3 + k, 3, 5);
    expect(checkBridge(surveyScan(shallow))).toMatchObject({ done: false, progress: 0 });
    for (let k = 0; k < 3; k++) setCell(shallow, 3 + k, 3, 5, R_AIR);
    for (let k = 0; k < 3; k++) put(shallow, 3 + k, 4, 5);
    expect(checkBridge(surveyScan(shallow)).done).toBe(true);
    const h = ditch(turns[0]!, 4);
    for (let k = 0; k < 4; k++) put(h, 3 + k, 3, 5);
    expect(checkBridge(surveyScan(h)).done).toBe(true);
  });
  it('a shelf that reaches no far bank, 2 blocks, or blocks lying on the ground are no bridge', () => {
    const shelf = flat();
    for (let k = 0; k < 3; k++) put(shelf, 10 + k, 3, 5); // off the edge of the land: solid at x 9 only
    expect(checkBridge(surveyScan(shelf))).toEqual({ done: false, progress: 2, target: 3 });
    put(shelf, 13, 2, 5); // a pier one level lower past the far end: a bank
    expect(checkBridge(surveyScan(shelf)).done).toBe(true);
    const two = ditch(turns[0]!, 2);
    put(two, 3, 3, 5);
    put(two, 4, 3, 5);
    expect(checkBridge(surveyScan(two))).toMatchObject({ done: false, progress: 2 });
    const ground = flat();
    for (let k = 0; k < 5; k++) put(ground, 2 + k, 4, 5);
    expect(checkBridge(surveyScan(ground))).toMatchObject({ done: false, progress: 0 });
  });
});

describe('DC2 lantern: a lantern block on a placed post', () => {
  it('needs the lantern, a placed block under it and air above', () => {
    const g = flat();
    put(g, 4, 4, 4, 'lantern_block');
    expect(checkLantern(surveyScan(g)).done).toBe(false); // on natural grass
    setCell(g, 4, 4, 4, R_AIR);
    put(g, 4, 4, 4, 'planks');
    expect(checkLantern(surveyScan(g)).done).toBe(false); // a post, no lantern
    put(g, 4, 5, 4, 'lantern_block');
    expect(checkLantern(surveyScan(g))).toEqual({ done: true, progress: 1, target: 1 });
    put(g, 4, 6, 4, 'stone');
    expect(checkLantern(surveyScan(g)).done).toBe(false); // boxed in from above
    const twin = flat();
    put(twin, 4, 4, 4, 'lantern_block');
    put(twin, 4, 5, 4, 'lantern_block');
    expect(checkLantern(surveyScan(twin)).done).toBe(false); // a lantern on a lantern on grass
    const glass = flat();
    put(glass, 4, 4, 4, 'planks');
    put(glass, 4, 5, 4, 'glass');
    expect(checkLantern(surveyScan(glass)).done).toBe(false);
  });
});

describe('DC2: only the own land counts', () => {
  it('a finished floor inside a protected plot (gen 1 tavern plot) is not seen; next to it it is', () => {
    const g = decodeRealm(newRealm(7, undefined, 1));
    const p = tavernPlot(g).tavern;
    const y = 20;
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) put(g, p.x0 + dx, y, p.z0 + dz);
    expect(checkFloor(surveyScan(g))).toMatchObject({ done: false, progress: 0 });
  });
  it('gen 2: builds and planting count across the entire island', () => {
    const seed = realmSeedFrom(3, 'p3');
    const c = world2(seed).claim;
    const wild = decodeRealm(newRealm(seed, undefined, 2));
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) put(wild, c.x0 - 5 + dx, 22, c.z0 - 5 + dz);
    expect(checkFloor(surveyScan(wild)).done).toBe(true);
    expect(checkPlants(surveyScan(wild), plantsAt(`${c.x0 - 3},9,${c.z0}`, `${c.x0 - 2},9,${c.z0}`, `${c.x0 - 1},9,${c.z0}`)).done).toBe(true);
    const home = decodeRealm(newRealm(seed, undefined, 2));
    const s0 = surveyScan(home);
    // The first own 3 x 3 patch of columns from the claim's corner (clear of the plots).
    let at: [number, number] | null = null;
    for (let z = c.z0; z < c.z0 + c.d - 3 && !at; z++)
      for (let x = c.x0; x < c.x0 + c.w - 3 && !at; x++) if ([0, 1, 2].every((dz) => [0, 1, 2].every((dx) => s0.own(x + dx, z + dz)))) at = [x, z];
    expect(at).not.toBeNull();
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) put(home, at![0] + dx, 22, at![1] + dz);
    expect(checkFloor(surveyScan(home)).done).toBe(true);
  });
});
