import { describe, expect, it } from 'vitest';
import { BEACH_TIDE_MS, beachAction, stormBottleProgress } from './beach.ts';
import { BUILD_CELL } from './config.ts';
import { SEA_FLOOD, SEA_LOW, SOUTH_BEACH_TOWER_H } from './config/southBeach.ts';
import { applyChange } from './ledger.ts';
import { getFurnitureType } from './furniture.ts';
import { getMaterialType } from './materials.ts';
import { findPath, type NavGrid } from './nav.ts';
import { arrangeState, createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { giveBasicTools } from './toolNeed.ts';
import type { Point } from './types.ts';
import {
  beachBlocked, beachCast, beachCell, beachEvent, beachFind, beachHeight, beachSea, beachStands, beachTideSpots, beachWaterAt, beyondTide, inBeachCave, onSouthBeachExit, SOUTH_BEACH,
  southBeachArrival, southBeachGrid, southBeachScene, towerAt, TOWER, TOWER_RAIL_R, type BeachSecretId,
} from './southBeach.ts';
import { stickGoal } from './stickWalk.ts';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 24, 12);
const px = (x: number, y: number): Point => ({ x: x * BUILD_CELL, y: y * BUILD_CELL });
/** A path that really ends there (findPath walks to the nearest free spot when the goal is out of reach). */
const reach = (grid: NavGrid, from: Point, to: Point): Point[] | null => {
  const p = findPath(grid, from, to);
  const end = p?.[p.length - 1];
  return p && end && Math.hypot(end.x - to.x, end.y - to.y) < BUILD_CELL ? p : null;
};
const start = () => createNewPlayer(undefined, NOW);

it('only exposes kelp in low-water pools, with one harvest per pool per day', () => {
  const pools = SOUTH_BEACH.spots.filter(s => s.kind === 'pool');
  let harvested = 0;
  for (let day = 0; day < 14; day++) {
    const high = NOW + day * DAY;
    const low = high + BEACH_TIDE_MS / 2;
    for (const { id } of pools) {
      expect(beachFind('pool', id, high).sea_kelp).toBeUndefined();
      if (!beachFind('pool', id, low).sea_kelp) continue;
      const action = `beach:dig:${id}`;
      const picked = beachAction(start(), action, low)!;
      expect(picked.player.materials.sea_kelp).toBe(1);
      expect(beachAction(picked, action, low + BEACH_TIDE_MS)).toBeNull();
      harvested++;
    }
  }
  expect(harvested).toBeGreaterThan(0);
});
const lit = (s = start()) => beachAction(beachAction(s, 'beach:storm:shore', NOW)!, 'beach:storm:lighthouse', NOW)!;

describe('the lie of South Beach', () => {
  it('the doll stays up on every corner of a lighthouse cell she may stand on', () => {
    const t = SOUTH_BEACH.tower;
    for (let c = Math.floor(t.x) - 7; c <= t.x + 7; c++) {
      for (let r = Math.floor(t.y) - 7; r <= t.y + 7; r++) {
        if (beachCell(c, r) !== 'tower') continue;
        const mid = beachHeight(c + 0.5, r + 0.5);
        for (const [x, y] of [[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99]] as const) {
          expect(Math.abs(beachHeight(c + x, r + y) - mid), `${c + x}, ${r + y}`).toBeLessThan(0.7);
        }
      }
    }
    expect(beachHeight(81.26, 9.26)).toBe(SOUTH_BEACH_TOWER_H); // the landing's outer edge
  });
  const shut = southBeachGrid(southBeachScene(false));
  const open = southBeachGrid(southBeachScene(true));
  const from = southBeachArrival();
  const way = (at: { x: number; y: number }, caveOpen = false) => beachStands(at, from, caveOpen).find((s) => reach(caveOpen ? open : shut, from, s));

  it('reaches every spot, secret, event, person and the bottle from the gate, and stands beside it', () => {
    const b = SOUTH_BEACH;
    const things = [...b.spots, ...Object.values(b.secrets), ...b.events, b.counter, b.keeper, b.harbour, b.bottle];
    for (const t of things) expect(way(t), JSON.stringify(t)).toBeTruthy();
    expect(onSouthBeachExit(from)).toBe(false);
    expect(reach(shut, from, px(b.exit.c + 1.5, b.exit.r + 1.5))).toBeTruthy();
  });

  it('has something to do every ten cells along the walk', () => {
    const b = SOUTH_BEACH;
    const things = [...b.spots, ...Object.values(b.secrets), ...b.events, b.counter, b.keeper, b.harbour, b.bottle, b.tower];
    for (const path of b.paths) for (const [x, y] of path.filter((p) => p[1] > 3)) expect(Math.min(...things.map((t) => Math.hypot(t.x - x, t.y - y))), `${x},${y}`).toBeLessThanOrEqual(10);
  });

  it('opens the sea cave only while the way is open, by the bar alone', () => {
    const cave = px(SOUTH_BEACH.cave.x - 1, SOUTH_BEACH.cave.y);
    expect(reach(shut, from, cave)).toBeNull();
    const path = reach(open, from, cave)!;
    expect(path).toBeTruthy();
    expect(way(SOUTH_BEACH.chest, true)).toBeTruthy();
    expect(beyondTide(cave)).toBe(true);
    expect(beyondTide(from)).toBe(false);
    expect(inBeachCave(SOUTH_BEACH.chest.x, SOUTH_BEACH.chest.y)).toBe(true);
  });

  it('climbs the lighthouse only by the stairs, never a step higher than a stair', () => {
    const { x, y } = SOUTH_BEACH.tower;
    const path = reach(shut, from, px(x + 1.5, y - 0.5))!;
    expect(path).toBeTruthy();
    let last = 0;
    let top = 0;
    let prev = from;
    for (const p of path) {
      const n = Math.max(1, Math.ceil(Math.hypot(p.x - prev.x, p.y - prev.y) / 8));
      for (let i = 1; i <= n; i++) {
        const h = towerAt((prev.x + ((p.x - prev.x) * i) / n) / BUILD_CELL, (prev.y + ((p.y - prev.y) * i) / n) / BUILD_CELL)?.h ?? 0;
        expect(Math.abs(h - last), `${p.x},${p.y}`).toBeLessThan(0.75);
        last = h;
        top = Math.max(top, h);
      }
      prev = p;
    }
    expect(last).toBe(SOUTH_BEACH_TOWER_H);
    expect(top).toBe(SOUTH_BEACH_TOWER_H);
  });

  it('keeps the doll inside the rope on the lighthouse stairs and landing, and the stick still climbs it', () => {
    const t = SOUTH_BEACH.tower;
    const polar = (x: number, y: number) => ({
      r: Math.hypot(x - t.x, y - t.y),
      u: (((TOWER.footDeg - (Math.atan2(y - t.y, x - t.x) * 180) / Math.PI) % 360) + 360) % 360,
    });
    const at = (r: number, u: number): Point => px(t.x + r * Math.cos(((TOWER.footDeg - u) * Math.PI) / 180), t.y + r * Math.sin(((TOWER.footDeg - u) * Math.PI) / 180));
    for (let i = 0; i < shut.blocked.length; i++) {
      if (shut.blocked[i]) continue;
      const mid = polar((((i % shut.cols) + 0.5) * shut.cell) / BUILD_CELL, ((Math.floor(i / shut.cols) + 0.5) * shut.cell) / BUILD_CELL);
      if (mid.r >= TOWER.stairs + 0.5) continue; // the sand round the rock the tower stands on
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const { r, u } = polar((((i % shut.cols) + dx) * shut.cell) / BUILD_CELL, ((Math.floor(i / shut.cols) + dy) * shut.cell) / BUILD_CELL);
        if (r > TOWER.wall + 0.75 && r < TOWER.rocks && u > TOWER.climb0 + 8 && u < TOWER.foot0 - 8) {
          expect(r).toBeLessThanOrEqual(TOWER_RAIL_R);
          expect(u).toBeLessThan(TOWER.land1);
        }
      }
    }
    // The stick still takes her up round the tower to the landing, and pushing straight out never passes the posts.
    let p = at(4.6, 0);
    for (let n = 0; n < 400 && polar(p.x / BUILD_CELL, p.y / BUILD_CELL).u < 305; n++) {
      const to = at(4.5, polar(p.x / BUILD_CELL, p.y / BUILD_CELL).u + 12);
      p = stickGoal(shut, p, { x: to.x - p.x, y: to.y - p.y }, 4);
      const out = at(9, polar(p.x / BUILD_CELL, p.y / BUILD_CELL).u);
      const edge = polar(...((q: Point) => [q.x / BUILD_CELL, q.y / BUILD_CELL] as const)(stickGoal(shut, p, { x: out.x - p.x, y: out.y - p.y }, 96)));
      if (edge.u > 20 && edge.u < 320) expect(edge.r).toBeLessThanOrEqual(TOWER_RAIL_R);
    }
    expect(polar(p.x / BUILD_CELL, p.y / BUILD_CELL).u).toBeGreaterThanOrEqual(305);
    expect(reach(shut, p, from)).toBeTruthy();
  });

  it('keeps every step on the open beach a gentle one, and the shore and market level', () => {
    const b = SOUTH_BEACH;
    for (let y = 0; y < b.h; y += 0.5) for (let x = 0; x < b.w; x += 0.5) {
      if (beachBlocked(Math.floor(x), Math.floor(y), false) || towerAt(x, y) || towerAt(x + 0.25, y)) continue;
      expect(Math.abs(beachHeight(x + 0.25, y) - beachHeight(x, y)), `${x},${y}`).toBeLessThan(0.3);
      if (y > 17.2 || x < 42) expect(beachHeight(x, y), `${x},${y}`).toBe(0);
    }
    expect(beachHeight(b.secrets.bell.x, b.secrets.bell.y)).toBeGreaterThan(1.8);
  });

  it('casts from the pier and the quay into the sea, never into sand', () => {
    const target = px(16.5, 34.5);
    expect(beachWaterAt(target)).toBe(true);
    const foot = beachCast(from, target, false)!;
    expect(beachCell(Math.floor(foot.x / BUILD_CELL), Math.floor(foot.y / BUILD_CELL))).toBe('pier');
    expect(beachCast(from, px(40, 14), false)).toBeNull();
    expect(beachCast(from, px(50, 42), false)).toBeNull();
  });

  it('washes the tide finds up on open sand, spread over the shore', () => {
    for (let id = 0; id < 300; id++) {
      const spots = beachTideSpots(id);
      expect(spots).toHaveLength(4);
      for (const [x, y] of spots) expect(reach(shut, from, px(x, y)), `${id}: ${x},${y}`).toBeTruthy();
      const xs = spots.map((s) => s[0]).sort((a, b) => a - b);
      for (let i = 1; i < 4; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThan(1.9);
    }
    expect(beachTideSpots(7)).toEqual(beachTideSpots(7));
  });
});

describe('the tide', () => {
  it('starts high, lies low for some minutes and comes back, without a jump', () => {
    const at = (p: number) => beachSea(100 * BEACH_TIDE_MS + p * BEACH_TIDE_MS, BEACH_TIDE_MS);
    expect(at(0).level).toBe(1);
    expect(at(0.6)).toMatchObject({ level: 0, low: true });
    expect((SEA_FLOOD - SEA_LOW) * BEACH_TIDE_MS).toBeGreaterThan(8 * 60_000);
    let last = 1;
    for (let p = 0; p < 2; p += 0.002) {
      expect(Math.abs(at(p).level - last)).toBeLessThan(0.05);
      last = at(p).level;
    }
    for (const p of [0.1, 0.5, 0.95]) {
      const s = at(p);
      expect(beachSea(s.turnsAt + 1, BEACH_TIDE_MS).low).toBe(!s.low);
      expect(s.turnsAt).toBeGreaterThan((100 + p) * BEACH_TIDE_MS);
    }
  });
});

describe('finds', () => {
  it('gives each spot once a day, the same however often you ask, also after a reload', () => {
    const s = giveBasicTools(start());
    let now = { ...s, player: { ...s.player, equipped: { ...s.player.equipped, hand: 'axe' as const } } };
    for (const spot of SOUTH_BEACH.spots) {
      const next = beachAction(now, `beach:dig:${spot.id}`, NOW)!;
      expect(next, spot.id).toBeTruthy();
      const [[id, n]] = Object.entries(beachFind(spot.kind, spot.id, NOW)) as [[string, number]];
      expect((next.player.materials as Record<string, number>)[id]! - ((now.player.materials as Record<string, number>)[id] ?? 0)).toBe(n);
      expect(next.player.wallet).toEqual(s.player.wallet);
      expect(beachAction(next, `beach:dig:${spot.id}`, NOW + 1000)).toBeNull();
      expect(beachAction(next, `beach:dig:${spot.id}`, NOW - DAY)).toBeNull();
      now = next as typeof now;
    }
    const save = readSave(toSaveText(arrangeState(now), NOW));
    if (!save.ok) throw new Error(save.problem);
    expect(beachAction(save.state, 'beach:dig:m1', NOW)).toBeNull();
    expect(beachAction(save.state, 'beach:dig:m1', NOW + DAY)).toBeTruthy();
  });

  it('asks an axe for a crate and refuses what does not exist', () => {
    const bare = { ...start(), player: { ...start().player, gear: [] } };
    expect(beachAction(bare, 'beach:dig:c1', NOW)).toBeNull();
    for (const a of ['beach:dig:zz', 'beach:secret:__proto__', 'beach:secret:x', 'beach:event:x', 'beach:']) expect(beachAction(start(), a, NOW), a).toBeNull();
  });

  it('gives each secret once for good; the bell takes a copper bar', () => {
    expect(beachAction(start(), 'beach:secret:bell', NOW)).toBeNull();
    let s = applyChange(giveBasicTools(start()), { reason: 'debug', materials: { copper_bar: 1 } }, NOW)!;
    s = { ...s, player: { ...s.player, equipped: { ...s.player.equipped, hand: 'pickaxe' } } };
    for (const id of Object.keys(SOUTH_BEACH.secrets) as BeachSecretId[]) {
      const next = beachAction(s, `beach:secret:${id}`, NOW)!;
      expect(next.items.length, id).toBe(s.items.length + 1);
      expect(next.player.wallet).toEqual(s.player.wallet);
      expect(beachAction(next, `beach:secret:${id}`, NOW + 9 * DAY)).toBeNull();
      s = next;
    }
    expect(s.player.materials.copper_bar ?? 0).toBe(0);
  });

  it('opens the cave chest only with the lamp lit, with one keepsake the first time', () => {
    expect(beachAction(start(), 'beach:cave', NOW)).toBeNull();
    const s = lit();
    expect(stormBottleProgress(s.player.seen)).toBe('nella');
    const a = beachAction(s, 'beach:cave', NOW)!;
    expect(a.items.length).toBe(s.items.length + 1);
    expect(beachAction(a, 'beach:cave', NOW + 1)).toBeNull();
    const b = beachAction(a, 'beach:cave', NOW + DAY)!;
    expect(b.items.length).toBe(a.items.length);
  });

  it('has one event a day, never the same two days running, paid once', () => {
    const ids = Array.from({ length: 60 }, (_, d) => beachEvent(NOW + d * DAY).id);
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    expect(new Set(ids).size).toBe(4);
    const e = beachEvent(NOW);
    const s = beachAction(start(), `beach:event:${e.id}`, NOW)!;
    expect(s).toBeTruthy();
    expect(beachAction(s, `beach:event:${e.id}`, NOW + 1)).toBeNull();
    const other = SOUTH_BEACH.events.find((x) => x.id !== e.id)!;
    expect(beachAction(start(), `beach:event:${other.id}`, NOW)).toBeNull();
  });

  it('names only things that exist', () => {
    const b = SOUTH_BEACH;
    for (const list of Object.values(b.loot)) for (const [id] of list) expect(getMaterialType(id), id).toBeTruthy();
    for (const e of b.events) for (const id of Object.keys(e.loot)) expect(getMaterialType(id as 'shell'), id).toBeTruthy();
    for (const f of [...Object.values(b.secrets).map((s) => s.furniture), b.chest.first.furniture]) expect(getFurnitureType(f), f).toBeTruthy();
  });
});
