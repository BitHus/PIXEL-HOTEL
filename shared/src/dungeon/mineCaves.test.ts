import { describe, expect, it } from 'vitest';
import { DIG_CAVE_DIG_MAX, DIG_COLS, DIG_DEPTH_MAX, DIG_EXIT_MIN_DIST, DIG_POCKETS_MAX, DIG_POCKETS_MIN, DIG_ROWS, DIG_TUNNEL_PLUG_MAX, PORTAL_HINT_BLOCKS, PORTAL_PITY_MS, ROPE_UP_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockAt, blockCenter } from './grid.ts';
import { getMineBlock, MINE_BLOCKS, type MineBlockId } from './mineBlocks.ts';
import { caveTypesAt, ENTRY_CAVE, getMineCave, MINE_CAVES } from './mineCaves.ts';
import { blockSteps, generateDigMine } from './mineGen.ts';
import { portalHint, runPortalHint } from './mineStep.ts';
import { newDigRun } from './run.ts';
import { step } from './step.ts';

const SEEDS = Array.from({ length: 40 }, (_, i) => 500 + i * 53);
const cellOf = (p: { x: number; y: number }): number => {
  const b = blockAt(p);
  return b.r * DIG_COLS + b.c;
};

/** Solid blocks to dig (0-1 BFS: open costs 0, a breakable block 1, bedrock never) from a cell to every cell. */
function digBlocks(kinds: readonly (MineBlockId | '')[], from: number): Int32Array {
  const dist = new Int32Array(kinds.length).fill(-1);
  const deque: number[] = [from];
  const best = new Int32Array(kinds.length).fill(1 << 30);
  best[from] = 0;
  while (deque.length > 0) {
    const cell = deque.shift()!;
    if (dist[cell] !== -1) continue;
    dist[cell] = best[cell]!;
    const c = cell % DIG_COLS;
    const r = (cell - c) / DIG_COLS;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= DIG_COLS || nr >= DIG_ROWS) continue;
      const n = nr * DIG_COLS + nc;
      const k = kinds[n]!;
      if (k !== '' && getMineBlock(k).unbreakable) continue;
      const w = k === '' ? 0 : 1;
      if (best[cell]! + w < best[n]!) {
        best[n] = best[cell]! + w;
        if (w === 0) deque.unshift(n);
        else deque.push(n);
      }
    }
  }
  return dist;
}

describe('mineCaves.json', () => {
  it('has unique ids, an entry cave that is never rolled, valid ranges, blocks and mobs', () => {
    const ids = MINE_CAVES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ENTRY_CAVE.id).toBe('entry');
    expect(ENTRY_CAVE.weight).toBe(0);
    const blockIds = new Set(MINE_BLOCKS.map((b) => b.id));
    for (const c of MINE_CAVES) {
      expect(c.size[0]).toBeGreaterThan(0);
      expect(c.size[0]).toBeLessThanOrEqual(c.size[1]);
      expect(c.mobs[0]).toBeLessThanOrEqual(c.mobs[1]);
      expect(c.caveins[0]).toBeLessThanOrEqual(c.caveins[1]);
      expect(c.minDepth).toBeGreaterThanOrEqual(1);
      if (c.fill !== undefined) expect(c.fill).toBeGreaterThan(0);
      if (c.fill !== undefined) expect(c.fill).toBeLessThanOrEqual(1);
      expect(['dark', 'dim', 'normal', 'glow']).toContain(c.light);
      for (const [kind, n] of Object.entries(c.blockMix)) {
        expect(blockIds.has(kind as MineBlockId)).toBe(true);
        expect(getMineBlock(kind as MineBlockId).rare).toBeFalsy();
        expect(n).toBeGreaterThan(0);
      }
      for (const m of c.mobKinds ?? []) expect(['slime', 'bat']).toContain(m);
    }
  });

  it('caveTypesAt: only weighted caves from their minDepth; getMineCave throws on an unknown id', () => {
    expect(caveTypesAt(1).map((c) => c.id).sort()).toEqual(['echo_hall', 'mushroom_grotto']);
    expect(caveTypesAt(3).map((c) => c.id)).toContain('crystal_vault');
    expect(caveTypesAt(DIG_DEPTH_MAX).some((c) => c.id === 'entry')).toBe(false);
    expect(getMineCave('echo_hall').name).toBe('Echo Hall');
    expect(() => getMineCave('nope')).toThrow();
  });
});

describe('generateDigMine caves (J5)', () => {
  it('every depth: DIG_POCKETS_MIN..MAX caves, the spawn cave first, valid types, exit far from the spawn', () => {
    for (const seed of SEEDS) {
      for (const depth of [1, 2, 3, 6, DIG_DEPTH_MAX]) {
        const p = generateDigMine(seed, depth);
        expect(p.caves.length).toBeGreaterThanOrEqual(DIG_POCKETS_MIN);
        expect(p.caves.length).toBeLessThanOrEqual(DIG_POCKETS_MAX);
        expect(p.caves[0]!.type).toBe('entry');
        expect(p.caves[0]!.cells).toContain(cellOf(p.map.spawn));
        expect(p.map.caveTypes).toEqual(p.caves.map((c) => c.type));
        for (const cv of p.caves.slice(1)) expect(getMineCave(cv.type).minDepth).toBeLessThanOrEqual(depth);
        const exit = p.map.exit.r * DIG_COLS + p.map.exit.c;
        expect(blockSteps(cellOf(p.map.spawn), exit)).toBeGreaterThanOrEqual(DIG_EXIT_MIN_DIST);
      }
    }
  });

  it('caves are open and apart; every cave is at most DIG_CAVE_DIG_MAX solid blocks of digging from the spawn', () => {
    for (const seed of SEEDS) {
      const p = generateDigMine(seed, 3);
      const all = p.caves.flatMap((c) => c.cells);
      expect(new Set(all).size).toBe(all.length);
      const d = digBlocks(p.dig.kinds, cellOf(p.map.spawn));
      for (const cv of p.caves) {
        for (const cell of cv.cells) expect(p.dig.kinds[cell]).toBe('');
        expect(Math.min(...cv.cells.map((cell) => d[cell]!))).toBeLessThanOrEqual(DIG_CAVE_DIG_MAX);
      }
    }
  });

  it('tunnel plugs are solid, breakable bare-handed, and at most DIG_TUNNEL_PLUG_MAX per tunnel', () => {
    for (const seed of SEEDS) {
      const p = generateDigMine(seed, 4);
      expect(p.plugs.length).toBeLessThanOrEqual(DIG_TUNNEL_PLUG_MAX * (p.caves.length - 1));
      for (const cell of p.plugs) {
        const k = p.dig.kinds[cell]!;
        if (k === '') continue; // a later tunnel may open a plug again
        expect(getMineBlock(k).hard).toBeFalsy();
        expect(getMineBlock(k).unbreakable).toBeFalsy();
      }
    }
  });
});

describe('J6 portal hint and rope up', () => {
  const exit = { c: 20, r: 40 };
  const at = (blocks: number) => {
    const e = blockCenter(exit.c, exit.r);
    return { x: e.x, y: e.y - blocks * 32 };
  };

  it('portalHint: grows as the player gets closer, no arrow out of range, pity covers the whole cave', () => {
    const far = portalHint(at(PORTAL_HINT_BLOCKS + 5), exit, 0);
    expect(far.near).toBe(0);
    expect(far.showArrow).toBe(false);
    const mid = portalHint(at(PORTAL_HINT_BLOCKS / 2), exit, 0);
    const close = portalHint(at(2), exit, 0);
    expect(mid.near).toBeGreaterThan(0);
    expect(close.near).toBeGreaterThan(mid.near);
    expect(close.showArrow).toBe(true);
    expect(close.dy).toBeCloseTo(1);
    expect(portalHint(at(0), exit, 0)).toMatchObject({ near: 1, dx: 0, dy: 0 });
    const pity = portalHint(at(PORTAL_HINT_BLOCKS + 5), exit, PORTAL_PITY_MS);
    expect(pity.pity).toBe(true);
    expect(pity.showArrow).toBe(true);
    expect(pity.near).toBeGreaterThan(0);
  });

  it('runPortalHint: null outside the dig mine, counts the pity from the depth start', () => {
    const r = newDigRun({ seed: 7, xp: 0, gear: [], potions: 0 });
    expect(runPortalHint(r)?.pity).toBe(false);
    expect(runPortalHint({ ...r, timeMs: PORTAL_PITY_MS })?.pity).toBe(true);
    expect(runPortalHint({ ...r, timeMs: PORTAL_PITY_MS, dig: { ...r.dig!, enteredMs: 1000 } })?.pity).toBe(false);
    expect(runPortalHint({ ...r, dig: undefined })).toBeNull();
  });

  it('rope up: banks the visit after ROPE_UP_MS; a walk breaks it', () => {
    const rng = seededRng(3);
    const base = { ...newDigRun({ seed: 7, xp: 0, gear: [], potions: 0 }), enemies: [] };
    base.dig = { ...base.dig!, hazards: [] };
    let r = step(base, [{ t: 'rope_up' }], 0, rng);
    expect(r.events.some((e) => e.t === 'rope_start')).toBe(true);
    r = step(r, [], ROPE_UP_MS - 200, rng);
    expect(r.status).toBe('active');
    r = step(r, [], 300, rng);
    expect(r.status).toBe('left');

    let b = step(base, [{ t: 'rope_up' }], 0, rng);
    b = step(b, [{ t: 'click_point', x: b.player.x + 32, y: b.player.y }], 0, rng);
    expect(b.events.some((e) => e.t === 'rope_broken' && e.why === 'moved')).toBe(true);
    b = step(b, [], ROPE_UP_MS + 500, rng);
    expect(b.status).toBe('active');
  });
});
