import { describe, expect, it } from 'vitest';
import { AXE_COOLDOWN_MS, BUILD_CELL, TREE_HITS } from './config.ts';
import { WOODS_CAST_REACH_PX, WOODS_FORAGE_REGROW_MS, WOODS_REACH_PX, WOODS_ROCK_COOLDOWN_MS, WOODS_ROCK_HITS, WOODS_ROCK_REGROW_MS, WOODS_TREE_REGROW_MS } from './config/woods.ts';
import { lakesideWoodPerHour } from './balanceWorld.ts';
import { findPath } from './nav.ts';
import { createNewPlayer } from './newPlayer.ts';
import { rectsOverlap } from './room.ts';
import { SAVE_VERSION } from './config.ts';
import { readSave } from './save.ts';
import { giveBasicTools } from './toolNeed.ts';
import {
  enteredWoods, hitWoods, riverMid, WOODS, WOODS_NODES, woodsArrival, woodsBlocked, woodsBridge, woodsCast, woodsCell, woodsExitRect, woodsGateAt, woodsGrid, woodsScene,
  woodsStands, woodsState, woodsView, woodsWaterAt,
} from './woods.ts';

const NOW = Date.UTC(2026, 11, 22, 12);
const rng = (v = 0.99) => () => v;
const start = () => giveBasicTools(createNewPlayer(undefined, NOW));
const first = (kind: string) => WOODS_NODES.find((n) => n.kind === kind)!;
const at = (n: { x: number; y: number }) => ({ x: n.x + BUILD_CELL, y: n.y });

describe('the woodland layout', () => {
  const scene = woodsScene();
  const grid = woodsGrid(scene);
  const from = woodsArrival();

  it('keeps every id once and every thing on its own open cell, off the roads out', () => {
    expect(new Set(WOODS_NODES.map((n) => n.id)).size).toBe(WOODS_NODES.length);
    for (const n of WOODS_NODES) {
      const [c, r] = [Math.floor(n.x / BUILD_CELL), Math.floor(n.y / BUILD_CELL)];
      expect(['open', 'forest'], n.id).toContain(woodsCell(c, r));
      if (n.kind === 'patch') expect(woodsBlocked(c, r), n.id).toBe(false);
      const cell = { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL };
      for (const g of ['town', 'land'] as const) expect(rectsOverlap(cell, woodsExitRect(g)), n.id).toBe(false);
    }
  });

  it('reaches every thing on foot, over the bridge, and stands within reach of it', () => {
    for (const n of WOODS_NODES) {
      const ok = woodsStands(n, from).filter((s) => findPath(grid, from, s));
      expect(ok.length, n.id).toBeGreaterThan(0);
      expect(Math.hypot(ok[0]!.x - n.x, ok[0]!.y - n.y)).toBeLessThanOrEqual(WOODS_REACH_PX);
    }
  });

  it('crosses the river only by the bridge', () => {
    const b = woodsBridge();
    const north = { x: 25.5 * BUILD_CELL, y: 9.5 * BUILD_CELL };
    const path = findPath(grid, from, north)!;
    const mid = riverMid(25.5) * BUILD_CELL;
    const i = path.findIndex((p) => p.y <= mid);
    const [a, z] = [path[i - 1]!, path[i]!];
    const x = a.x + ((z.x - a.x) * (a.y - mid)) / (a.y - z.y || 1);
    expect(x).toBeGreaterThan(b.c * BUILD_CELL);
    expect(x).toBeLessThan((b.c + b.w) * BUILD_CELL);
  });

  it('walks to both roads out; you never arrive on one', () => {
    for (const g of ['town', 'land'] as const) {
      const r = woodsExitRect(g);
      expect(findPath(grid, from, { x: r.x + r.w / 2, y: r.y + r.h / 2 }), g).not.toBeNull();
      expect(woodsGateAt(woodsArrival(g), 16), g).toBeNull();
      expect(woodsGateAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 })).toBe(g);
    }
  });

  it('casts from a bank or the jetty into the river, never from the forest', () => {
    const water = { x: 11 * BUILD_CELL, y: 19.5 * BUILD_CELL };
    expect(woodsWaterAt(water)).toBe(true);
    const cast = woodsCast({ x: 11 * BUILD_CELL, y: 27.5 * BUILD_CELL }, water, WOODS_CAST_REACH_PX)!;
    expect(findPath(grid, from, cast.spot)).not.toBeNull();
    expect(woodsWaterAt(cast.spot)).toBe(false);
    expect(woodsCast(from, { x: from.x, y: from.y }, WOODS_CAST_REACH_PX)).toBeNull();
  });
});

describe('chopping, breaking, picking', () => {
  it('fells a tree in the lake hits, pays wood once, no gems, and grows it back', () => {
    const t = first('tree');
    let s = start();
    const gems = s.player.wallet;
    const wood = s.player.materials.wood ?? 0;
    let now = NOW;
    for (let i = 1; i < TREE_HITS; i++) {
      const r = hitWoods(s, t.id, at(t), now, rng());
      expect(r.result).toMatchObject({ kind: 'hit', hits: i });
      expect(hitWoods(r.state, t.id, at(t), now + 1, rng()).result.kind).toBe('cooldown');
      s = r.state;
      now += AXE_COOLDOWN_MS;
    }
    const done = hitWoods(s, t.id, at(t), now, rng());
    expect(done.result.kind).toBe('done');
    expect(done.state.player.materials.wood).toBeGreaterThanOrEqual(wood + 2);
    expect(done.state.player.wallet).toEqual(gems);
    expect(hitWoods(done.state, t.id, at(t), now + WOODS_TREE_REGROW_MS - 1, rng()).result.kind).toBe('resting');
    expect(hitWoods(done.state, t.id, at(t), now + WOODS_TREE_REGROW_MS, rng()).result).toMatchObject({ kind: 'hit', hits: 1 });
  });

  it('breaks a rock for coal and picks a patch for its crop', () => {
    const rock = first('rock');
    let s = start();
    let now = NOW;
    for (let i = 0; i < WOODS_ROCK_HITS; i++, now += WOODS_ROCK_COOLDOWN_MS) s = hitWoods(s, rock.id, at(rock), now, rng(0.2)).state;
    expect(s.player.materials.coal ?? 0).toBeGreaterThan(0);
    expect(woodsView(s, now).find((n) => n.id === rock.id)!.leftMs).toBeGreaterThan(0);
    const berry = WOODS_NODES.find((n) => n.forage === 'berry')!;
    const before = s.player.materials.berry ?? 0;
    const p = hitWoods(s, berry.id, at(berry), now, rng());
    expect(p.state.player.materials.berry).toBe(before + 1);
    expect(hitWoods(p.state, berry.id, at(berry), now + 1000, rng()).result.kind).toBe('resting');
    expect(woodsView(p.state, now + WOODS_FORAGE_REGROW_MS).every((n) => n.leftMs === 0)).toBe(true);
  });

  it('refuses without the tool, from afar, and an unknown id; nothing changes', () => {
    const t = first('tree');
    const bare = createNewPlayer(undefined, NOW);
    for (const [s, id, p, problem] of [[bare, t.id, at(t), 'tool'], [start(), t.id, { x: t.x + 400, y: t.y }, 'reach'], [start(), t.id, { x: NaN, y: 0 }, 'reach'], [start(), 'x', at(t), 'unknown']] as const) {
      const r = hitWoods(s, id, p, NOW, rng());
      expect(r.result).toEqual({ kind: 'refused', problem });
      expect(r.state).toBe(s);
    }
  });

  it('a clock that ran back never locks a thing for longer than its own time', () => {
    const t = first('tree');
    const s = { ...start(), woods: { nodes: { [t.id]: { at: NOW + 9e9 } }, readyAt: NOW + 9e9 } };
    expect(woodsView(s, NOW).find((n) => n.id === t.id)!.leftMs).toBe(WOODS_TREE_REGROW_MS);
    const other = WOODS_NODES.filter((n) => n.kind === 'tree')[1]!;
    expect(hitWoods(s, other.id, at(other), NOW, rng()).result.kind).toBe('hit');
  });
});

describe('the save', () => {
  it('needs no bump: an older save without the field and one with it both read back whole', () => {
    const s = enteredWoods(start());
    const t = first('tree');
    const used = hitWoods(s, t.id, at(t), NOW, rng()).state;
    for (const state of [start(), used]) {
      const back = readSave(JSON.stringify({ version: SAVE_VERSION, savedAt: NOW, state }));
      expect(back.ok && back.state.woods).toEqual(state.woods);
    }
  });
  it('reads a broken field as a whole wood', () => {
    for (const bad of [null, 3, 'x', { nodes: 4 }, { nodes: { t1: null, t2: { hits: 'a' } }, readyAt: 'z' }]) expect(woodsState({ woods: bad as never })).toEqual({ nodes: {} });
  });
});

describe('balance: a place to go to, not a faster lake', () => {
  it('gives less wood in an hour than the lake', () => {
    const trees = WOODS.trees.length;
    expect(trees * (3_600_000 / WOODS_TREE_REGROW_MS) * 2.5).toBeLessThan(lakesideWoodPerHour() * 0.6);
  });
  it('gives little ore: under 20 coal and 6 ore an hour', () => {
    const rocks = WOODS.rocks.length * (3_600_000 / WOODS_ROCK_REGROW_MS);
    expect(rocks * 1.5).toBeLessThan(20);
    expect(rocks * 0.52).toBeLessThan(6);
  });
});
