import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, MINE_BLOCKS, MINE_CAVES, MINE_DEEP_BANDS, generateCaveFloor, generateDigMine, type DungeonRun } from '@pixel-hotel/shared';
import { caveFloorCells, cellAtPx, clearHeight, cutsView, diggableCell, isCaveRun, kindCounts, ladderOpen, massCells, MASS_ACROSS, MASS_ALONG, nodeCells, nodeCounts, nodeLook, nodeState, rimCells, rimChunkOf, RIM_CHUNK, ROCK_CUT_H, ROCK_FRONT_H, ROCK_H, rockFace, rockHeight, rockTimber, seenCells, viewCells, VIEW_STEPS } from './mineLayout.ts';
import { boulders, caveFocus, dollCeiling, lowRocks, ROCK_LOW_H, ROCK_PROP_H, rockFeatures, rockFull } from './mineLayout.ts';
import { bandDressKind, MINE_BAND_LOOKS, mineBandAt, mistHex } from './mineBand.ts';
import { nodeGeometry } from './caveNodes.ts';
import { HurtNodes3d } from './hurtNodes3d.ts';
import { boulderGeometry, rockPropGeometry, wallStoneGeometry } from './rockShapes3d.ts';

import { caveLightLook, mineBlockLook } from './mineLooks.ts';

function digRun(): DungeonRun {
  const plan = generateDigMine(1234, 1);
  return { map: plan.map, dig: plan.dig } as unknown as DungeonRun;
}

describe('3D mine looks', () => {
  it('every mine kind has a look, ores look different from stone', () => {
    const keys = new Set(MINE_BLOCKS.map((b) => mineBlockLook(b.id).key));
    expect(keys.size).toBe(MINE_BLOCKS.length);
  });
  it('every cave light hint maps to a light or to darkness', () => {
    for (const c of MINE_CAVES) {
      const l = caveLightLook(c.light);
      if (c.light === 'dark') expect(l).toBeNull();
      else expect(l?.intensity).toBeGreaterThan(0);
    }
  });
});

describe('3D mine layout', () => {
  it('groups only seen cells; kinds counted over the whole floor', () => {
    const run = digRun();
    const counts = kindCounts(run);
    const solidTotal = [...counts.values()].reduce((a, b) => a + b, 0);
    expect(solidTotal).toBe(run.dig!.kinds.filter(Boolean).length);
    const seen = new Set([0, 1, 2, run.map.cols * 10 + 10]);
    const { solid, open } = seenCells(run, seen);
    const n = [...solid.values()].reduce((a, l) => a + l.length, 0) + open.length;
    expect(n).toBeLessThanOrEqual(seen.size);
  });
  it('cuts walls between the avatar and the camera only', () => {
    const g = { x: 0, z: 1 }; // camera toward +z
    expect(cutsView(5, 6, 5.5, 5.5, g)).toBe(true); // one cell toward the camera
    expect(cutsView(5, 4, 5.5, 5.5, g)).toBe(false); // behind the avatar
    expect(cutsView(9, 6, 5.5, 5.5, g)).toBe(false); // far to the side
  });
  it('a tap cell is diggable only when seen, solid and not bedrock', () => {
    const run = digRun();
    const cell = run.dig!.kinds.findIndex((k) => k && k !== 'bedrock');
    const c = cell % run.map.cols;
    const r = Math.floor(cell / run.map.cols);
    expect(cellAtPx(run, (c + 0.5) * DUNGEON_BLOCK, (r + 0.5) * DUNGEON_BLOCK)).toBe(cell);
    expect(diggableCell(run, cell, new Set())).toBeNull();
    expect(diggableCell(run, cell, new Set([cell]))).toBe(cell);
    const bed = run.dig!.kinds.findIndex((k) => k === 'bedrock');
    if (bed >= 0) expect(diggableCell(run, bed, new Set([bed]))).toBeNull();
    expect(cellAtPx(run, -5, 10)).toBeNull();
  });
});

function caveRun(seed = 77, depth = 2): DungeonRun {
  const plan = generateCaveFloor(seed, depth);
  return { map: plan.map, dig: plan.dig } as unknown as DungeonRun;
}

describe('3D cave layout (MINE CAVES slice 2)', () => {
  const run = caveRun();
  const all = new Set(run.dig!.kinds.map((_, i) => i));
  it('a cave floor is told from an old dig run', () => {
    expect(isCaveRun(run)).toBe(true);
    expect(isCaveRun(digRun())).toBe(false);
  });
  it('rims are bedrock cells touching floor or a node, nothing else', () => {
    const rims = rimCells(run, all);
    expect(rims.length).toBeGreaterThan(20);
    const { cols } = run.map;
    for (const cell of rims) {
      expect(run.dig!.kinds[cell]).toBe('bedrock');
      const around = [-cols - 1, -cols, -cols + 1, -1, 1, cols - 1, cols, cols + 1].map((d) => run.dig!.kinds[cell + d]);
      expect(around.some((k) => k !== undefined && k !== 'bedrock')).toBe(true);
    }
    expect(rimCells(run, new Set())).toEqual([]);
  });
  it('nodes are the non-bedrock kinds on the floor and every one sits on a floor tile', () => {
    const nodes = nodeCells(run, all);
    expect(nodes.has('bedrock')).toBe(false);
    const total = [...nodes.values()].reduce((a, l) => a + l.length, 0);
    expect(total).toBe([...nodeCounts(run).values()].reduce((a, b) => a + b, 0));
    expect(total).toBeGreaterThan(10);
    const floor = new Set(caveFloorCells(run, all));
    for (const l of nodes.values()) for (const c of l) expect(floor.has(c)).toBe(true);
    for (const c of floor) expect(run.dig!.kinds[c]).not.toBe('bedrock');
  });
  it('only seen cells count', () => {
    const some = new Set([...all].slice(0, 50));
    for (const c of rimCells(run, some)) expect(some.has(c)).toBe(true);
    for (const c of caveFloorCells(run, some)) expect(some.has(c)).toBe(true);
  });
  it('node looks are stable per cell and inside their ranges', () => {
    for (let c = 0; c < 400; c++) {
      const a = nodeLook(c);
      expect(nodeLook(c)).toEqual(a);
      expect(a.scale).toBeGreaterThanOrEqual(0.86);
      expect(a.scale).toBeLessThanOrEqual(1.06);
    }
    expect(new Set(Array.from({ length: 50 }, (_, c) => nodeLook(c).yaw.toFixed(3))).size).toBeGreaterThan(40);
  });
  it('rim chunks are 8 x 8 cells', () => {
    const { cols } = run.map;
    expect(rimChunkOf(0, cols)).toBe(rimChunkOf(RIM_CHUNK - 1, cols));
    expect(rimChunkOf(0, cols)).not.toBe(rimChunkOf(RIM_CHUNK, cols));
    expect(rimChunkOf(0, cols)).not.toBe(rimChunkOf(RIM_CHUNK * cols, cols));
  });
  it('the ladder is open once its rock is gone', () => {
    const r = caveRun();
    expect(ladderOpen(r)).toBe(false);
    r.dig!.kinds[r.dig!.ladder!] = '';
    expect(ladderOpen(r)).toBe(true);
  });
});

describe('3D cave rock walls (WALLS 17 DEC)', () => {
  const run = caveRun();
  const all = new Set(run.dig!.kinds.map((_, i) => i));
  const rims = rimCells(run, all);
  const cols = run.map.cols;
  it('a rock right in front of the avatar toward the camera is cut low; far rocks stand full or front-low', () => {
    const g = { x: 0, z: 1 };
    const cell = rims[Math.floor(rims.length / 2)]!;
    const cx = (cell % cols) + 0.5;
    const cz = Math.floor(cell / cols) + 0.5;
    expect(rockHeight(run, cell, cx, cz - 1, g)).toBe(ROCK_CUT_H);
    for (const r of rims) {
      const h = rockHeight(run, r, -100, -100, g);
      expect(h).toBeGreaterThanOrEqual(ROCK_FRONT_H);
      expect(h).toBeLessThanOrEqual(ROCK_H * 1.14 + 1e-9);
    }
  });
  it('27 Dec: a cave wall stands whole or goes down, never half: what hides cave or the avatar is low, and no rock is left alone between low ones', () => {
    const all = new Set(rims);
    for (let a = 0.1; a < 6.28; a += 0.5) {
      const g = { x: Math.sin(a), z: Math.cos(a) };
      const at = caveFloorCells(run, new Set(run.dig!.kinds.map((_, i) => i)))[Math.floor(a * 20)]!;
      const x = (at % cols) + 0.5;
      const z = Math.floor(at / cols) + 0.5;
      const low = lowRocks(run, all, x, z, g);
      expect(low.size).toBeGreaterThan(0);
      expect(low.size).toBeLessThan(all.size);
      for (const r of all) {
        if (rockHeight(run, r, x, z, g) < ROCK_H * 0.8) expect(low.has(r)).toBe(true);
        const next = [r - 1, r + 1, r - cols, r + cols].filter((n) => all.has(n));
        if (!low.has(r) && next.length > 0) expect(next.some((n) => !low.has(n))).toBe(true);
        expect(rockFull(r)).toBeGreaterThan(ROCK_LOW_H * 3);
      }
    }
  });
  it('a front rock has cave on its far side from the camera; the face points at cave; timber is stable and rare', () => {
    const g = { x: 0, z: 1 };
    for (const r of rims) {
      if (rockHeight(run, r, -100, -100, g) !== ROCK_FRONT_H) continue;
      const above = r - cols;
      expect(run.dig!.kinds[above] !== 'bedrock' || run.dig!.kinds[above - 1] !== 'bedrock' || run.dig!.kinds[above + 1] !== 'bedrock' || run.dig!.kinds[r - 1] !== 'bedrock' || run.dig!.kinds[r + 1] !== 'bedrock').toBe(true);
    }
    const d = [-cols, cols, -1, 1];
    for (const r of rims) {
      const f = rockFace(run, r);
      if (f >= 0) expect(run.dig!.kinds[r + d[f]!]).not.toBe('bedrock');
      expect(rockTimber(r)).toBe(rockTimber(r));
    }
    const share = rims.filter(rockTimber).length / rims.length;
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.35);
  });
});

describe('M1 22 DEC: depth bands, the shown cave and the rock mass', () => {
  it('every depth has one band, on the borders of the shared deep bands; no mist is black and no two bands look alike', () => {
    for (let d = 1; d <= 12; d++) expect(MINE_BAND_LOOKS.filter((b) => d >= b.from && d <= b.to).length).toBe(1);
    for (const b of MINE_DEEP_BANDS) expect(mineBandAt(b.from).id).toBe(b.block);
    const four = [1, 4, 7, 9].map(mineBandAt);
    expect(new Set(four.map(mistHex)).size).toBe(4);
    expect(new Set(four.map((b) => b.rock.join())).size).toBe(4);
    for (const b of four) expect(Math.max(...[1, 3, 5].map((i) => parseInt(mistHex(b).slice(i, i + 2), 16)))).toBeGreaterThan(0x28);
  });
  it('nothing grows in the obsidian; the earth has brown caps, the quartz glow caps', () => {
    expect([1, 7, 9].map((d) => bandDressKind('mushroom', mineBandAt(d).id))).toEqual(['brown_cap', 'glow_cap', 'ember']);
  });
  const run = caveRun();
  const { cols } = run.map;
  const spawn = Math.floor(run.map.spawn.y / DUNGEON_BLOCK) * cols + Math.floor(run.map.spawn.x / DUNGEON_BLOCK);
  it('the cave round the avatar shows with its walls, only cells you can reach within the view steps', () => {
    const shown = new Set<number>();
    const hint = viewCells(run, spawn, shown);
    expect(shown.has(spawn)).toBe(true);
    expect(rimCells(run, shown).length).toBeGreaterThan(8);
    for (const cell of shown) {
      const steps = Math.abs((cell % cols) - (spawn % cols)) + Math.abs(Math.floor(cell / cols) - Math.floor(spawn / cols));
      expect(steps).toBeLessThanOrEqual(VIEW_STEPS + 2);
    }
    for (const cell of hint) expect(shown.has(cell) || run.dig!.kinds[cell] === 'bedrock').toBe(false);
  });
  it('keeps rock over undiscovered water until the water surface is drawn', () => {
    const lake = VIEW_STEPS + 1;
    const kinds = Array<string>(lake + 2).fill('');
    kinds[lake] = 'bedrock';
    const shore = { map: { cols: kinds.length, rows: 1 }, dig: { kinds, water: [lake] } } as unknown as DungeonRun;
    const shown = new Set<number>();
    const hints = viewCells(shore, 0, shown);
    expect(shown.has(lake)).toBe(false);
    expect(hints).not.toContain(lake);
    expect(hints).toContain(lake + 1);
    viewCells(shore, 1, shown);
    expect(shown.has(lake)).toBe(true);
  });
  it('rock never hides shown floor: low in front of it, a step higher per cell, full height away from it', () => {
    const g = { x: 0, z: 1 };
    const isCave = (_c: number, r: number): boolean => r === 0;
    const hs = [1, 2, 3, 4, 5].map((r) => clearHeight(isCave, 0, r, g));
    expect(hs[0]).toBe(ROCK_FRONT_H);
    expect(hs[4]).toBe(ROCK_H);
    for (let i = 1; i < 5; i++) expect(hs[i]!).toBeGreaterThanOrEqual(hs[i - 1]!);
    hs.forEach((h, i) => expect(h * 1.73).toBeLessThanOrEqual(i + 1.01));
  });
  it('triangle budget: the rock mass, every wall, floor and node of a whole depth 10 floor stay under 45k', () => {
    const deep = caveRun(77, 10);
    const tris = (g: { attributes: Record<string, { count: number } | undefined> }): number => g.attributes.position!.count / 3;
    const mass = massCells(20, 20, { x: 0.7, z: 0.7 }, () => false, () => false);
    expect(mass.length).toBeLessThanOrEqual(Math.PI * (MASS_ACROSS + 1) * (MASS_ALONG + 1));
    let n = boulders(mass, 20.5, 20.5, { x: 0.7, z: 0.7 }).length * tris(boulderGeometry());
    const every = new Set(deep.dig!.kinds.map((_, i) => i));
    n += rimCells(deep, every).length * tris(wallStoneGeometry()) + caveFloorCells(deep, every).length * 2;
    const band = mineBandAt(10);
    for (const [id, count] of nodeCounts(deep)) {
      const t = tris(nodeGeometry(id, band));
      expect(t, id).toBeLessThanOrEqual(300);
      n += t * count;
    }
    // 25 DEC: with the things on the rock.
    const rocks = boulders(mass, 20.5, 20.5, { x: 0.7, z: 0.7 });
    for (const x of rockFeatures(rocks, mineBandAt(1).prop.kinds, () => false, 20.5, 20.5, { x: 0.7, z: 0.7 })) if (x.fits) n += tris(rockPropGeometry(x.kind, '#888888', '#0099db', '#733e39'));
    expect(n).toBeLessThan(45000);
  });
});

describe('mine view (25 Dec): the doll stays whole and the screen holds cave', () => {
  const g = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
  it('no rock between the avatar and the camera stands higher than knee height; behind it and far aside nothing changes', () => {
    for (const d of [0.7, 1.4]) expect(dollCeiling(10 + g.x * d, 10 + g.z * d, 0.5, 10, 10, g)).toBeLessThan(0.7);
    expect(dollCeiling(10 - g.x, 10 - g.z, 0.5, 10, 10, g)).toBe(Infinity);
    expect(dollCeiling(10 + g.z * 2, 10 - g.x * 2, 0.5, 10, 10, g)).toBe(Infinity);
    for (const b of boulders(massCells(10.5, 10.5, g, () => false, () => false), 10.5, 10.5, g)) expect(b.h).toBeLessThanOrEqual(dollCeiling(b.x, b.z, b.w / 2, 10.5, 10.5, g) * 1.01);
  });
  it('the boulders cover every mass cell once and most are big', () => {
    const cells = massCells(20, 20, g, () => false, () => false);
    const rocks = boulders(cells, 20, 20, g);
    expect(new Set(rocks.map((b) => b.id)).size).toBe(rocks.length);
    expect(rocks.length).toBeLessThan(cells.length / 2);
  });
  it('things on the rock: one per 3 x 3 block at most, never over cave floor or the avatar', () => {
    const rocks = boulders(massCells(20.5, 20.5, g, () => false, () => false), 20.5, 20.5, g);
    const open = rockFeatures(rocks, ['spire'], () => false, 20.5, 20.5, g).filter((x) => x.fits);
    // THE CALM RING (owner 29 Dec): a few, not a row of them (before: more than 10 here).
    expect(open.length).toBeGreaterThan(3);
    expect(open.length).toBeLessThan(15);
    expect(new Set(open.map((x) => `${Math.floor(x.at.x / 3)},${Math.floor(x.at.z / 3)}`)).size).toBe(open.length);
    for (const x of open) expect(x.at.h + ROCK_PROP_H.spire * x.size).toBeLessThanOrEqual(dollCeiling(x.at.x, x.at.z, 0.6, 20.5, 20.5, g));
    expect(rockFeatures(rocks, ['spire'], () => true, 20.5, 20.5, g).some((x) => x.fits)).toBe(false);
  });
  it('the view leans toward the floor, never far, and stays on the avatar without floor', () => {
    const cols = 40;
    const east = [11, 12, 13, 14].map((c) => 10 * cols + c);
    const f = caveFocus(east, cols, 10.5, 10.5, g);
    expect(f.x).toBeGreaterThan(10.5);
    expect(Math.hypot(f.x - 10.5, f.z - 10.5)).toBeLessThan(2.6);
    expect(caveFocus([], cols, 3, 4, g)).toEqual({ x: 3, z: 4 });
  });
});

describe('mine rocks after the sheet (24 Dec)', () => {
  it('a rock keeps its size when it is hit: the geode and the clod know one size, whatever size is asked', () => {
    for (const id of ['crystal', 'dirt'] as const) {
      const wide = (['small', 'normal', 'big'] as const).flatMap((size) => ([0, 1] as const).map((state) => {
        const g = nodeGeometry(id, mineBandAt(4), state, size);
        g.computeBoundingBox();
        return g.boundingBox!.max.x - g.boundingBox!.min.x;
      }));
      for (const w of wide) expect(w, id).toBeCloseTo(wide[0]!, 1);
    }
  });

  const KINDS = MINE_BLOCKS.map((b) => b.id).filter((id) => id !== 'bedrock' && !/lantern|chest/.test(id));
  it('the state follows the real hits: whole, cracked, nearly broken with one hit to go', () => {
    expect([0, 1].map((h) => nodeState(h, 2))).toEqual([0, 1]);
    expect([0, 1, 2].map((h) => nodeState(h, 3))).toEqual([0, 1, 2]);
    expect([0, 1, 3, 4].map((h) => nodeState(h, 5))).toEqual([0, 1, 1, 2]);
    expect([0, 5, 6, 7].map((h) => nodeState(h, 8))).toEqual([0, 1, 2, 2]);
  });
  it('every kind in every state: 100 to 300 triangles, on the floor, about a cell wide, lower when nearly broken', () => {
    for (const id of KINDS) {
      const box = ([0, 1, 2] as const).map((state) => {
        const g = nodeGeometry(id, mineBandAt(4), state);
        const n = g.attributes.position!.count / 3;
        expect(n, `${id} ${state}`).toBeGreaterThanOrEqual(100);
        expect(n, `${id} ${state}`).toBeLessThanOrEqual(300);
        expect(Array.from(g.attributes.position!.array).every(Number.isFinite)).toBe(true);
        g.computeBoundingBox();
        return g.boundingBox!;
      });
      expect(box[0]!.max.x - box[0]!.min.x, id).toBeLessThan(1.35);
      expect(box[0]!.min.y, id).toBeLessThan(0.02);
      expect(box[2]!.max.y, id).toBeLessThan(box[0]!.max.y);
    }
  });
  it('the hit nodes share one mesh, and a tap on it finds the right cell', () => {
    const hurt = new HurtNodes3d(new THREE.MeshBasicMaterial());
    const [a, b] = [nodeGeometry('stone', mineBandAt(1), 1), nodeGeometry('iron', mineBandAt(1), 2)];
    hurt.set([{ cell: 7, geo: a }, { cell: 9, geo: b }]);
    hurt.place(7, new THREE.Matrix4().makeTranslation(1.5, 0, 0.5));
    hurt.place(9, new THREE.Matrix4().makeTranslation(4.5, 0, 0.5));
    hurt.mesh.updateMatrixWorld();
    const at = (x: number): number | null => {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, 5, 0.5), new THREE.Vector3(0, -1, 0)).intersectObject(hurt.mesh)[0];
      return hit ? hurt.cellAt(hit.faceIndex!) : null;
    };
    expect([at(1.5), at(4.5), at(3)]).toEqual([7, 9, null]);
    hurt.set([]);
    expect(hurt.mesh.visible).toBe(false);
  });
});
