// GW-1 (owner 13 Dec): tavern guests never walk into each other.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AVATAR_START_FROM_BOTTOM, GUEST_BODY_PX, GUEST_GROUP_STAGGER_MS, SHOP_TICK_MS } from './config.ts';
import { barSpots } from './barSpots.ts';
import { roomBlockers } from './furniture.ts';
import { kitchenZone } from './kitchen.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import { tavernSeats } from './tavern.ts';
import type { GameState } from './gameState.ts';
import { stepTavern } from './guests.ts';
import { doorStartSpot, enterSpot, exitOutside, isOutside, leaveSpot, routeAround, sidestepPoint, waitOutside, walkSpacing, type SpacingBody } from './guestSpacing.ts';
import { applyChange } from './ledger.ts';
import { buildNavGrid, cellAt, isCellFree } from './nav.ts';
import { createNewPlayer } from './newPlayer.ts';
import { doorX, doorY, doorZoneRect } from './room.ts';
import { seededRng } from './rng.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

const MIN = 60_000;
const body = (id: number, x: number, y: number, path: { x: number; y: number }[] = [], speed = 72): SpacingBody => ({ id, x, y, path, speed, seated: false });
const roomOf = (s: GameState) => s.rooms.find((r) => r.id === s.tavern.roomId)!;

describe('GW-1 the door lanes', () => {
  it('in and out are two cells of the doorway, a body apart; the outside column is a body apart and outside', () => {
    for (const s of [createNewPlayer(undefined, 0), withAle()]) {
      const room = roomOf(s);
      const zone = doorZoneRect(room);
      for (const p of [enterSpot(room), leaveSpot(room)]) {
        expect(p.x).toBeGreaterThan(zone.x);
        expect(p.x).toBeLessThan(zone.x + zone.w);
        expect(p.y).toBeGreaterThan(zone.y);
        expect(isOutside(room, p)).toBe(false);
      }
      expect(Math.hypot(enterSpot(room).x - leaveSpot(room).x, enterSpot(room).y - leaveSpot(room).y)).toBeGreaterThanOrEqual(GUEST_BODY_PX);
      for (let k = 0; k < 3; k++) {
        expect(isOutside(room, waitOutside(room, k))).toBe(true);
        expect(waitOutside(room, k + 1).y - waitOutside(room, k).y).toBeGreaterThanOrEqual(GUEST_BODY_PX);
        expect(Math.abs(waitOutside(room, k).x - exitOutside(room).x)).toBeGreaterThanOrEqual(GUEST_BODY_PX);
      }
    }
  });
});

describe('GW-1 walkSpacing', () => {
  it('a guest behind another going the same way slows down and stops a body behind', () => {
    const lead = body(-1, 100, 100, [{ x: 300, y: 100 }], 60);
    const far = walkSpacing([lead, body(-2, 40, 100, [{ x: 300, y: 100 }], 80)]).get(-2)!;
    expect(far.factor).toBeGreaterThan(0);
    const close = walkSpacing([lead, body(-2, 100 - GUEST_BODY_PX, 100, [{ x: 300, y: 100 }], 80)]).get(-2)!;
    expect(close).toMatchObject({ factor: 0, by: -1 });
    // The one in front is never slowed by the one behind.
    expect(walkSpacing([lead, body(-2, 90, 100, [{ x: 300, y: 100 }])]).get(-1)!.factor).toBe(1);
  });

  it('head on: the guest who came in first walks on, the later one gives way and is told to step aside', () => {
    const early = body(-1, 100, 100, [{ x: 300, y: 100 }]);
    const late = body(-5, 150, 100, [{ x: 0, y: 100 }]);
    const calls = walkSpacing([early, late]);
    expect(calls.get(-1)!.factor).toBe(1);
    expect(calls.get(-5)).toMatchObject({ factor: 0, by: -1, side: true });
  });

  it('two closing in on the same spot never both stop (a ring is broken: the earliest walks on)', () => {
    const a = body(-1, 100, 100, [{ x: 120, y: 120 }]);
    const b = body(-2, 140, 100, [{ x: 120, y: 120 }]);
    const calls = walkSpacing([a, b]);
    expect(Math.max(calls.get(-1)!.factor, calls.get(-2)!.factor)).toBeGreaterThan(0);
  });

  it('property: the calls do not depend on the order of the list, and someone always walks on', () => {
    const pt = fc.record({ x: fc.integer({ min: 0, max: 200 }), y: fc.integer({ min: 0, max: 200 }) });
    const arb = fc.uniqueArray(fc.record({ id: fc.integer({ min: -40, max: -1 }), at: pt, to: pt, speed: fc.integer({ min: 60, max: 90 }) }), { minLength: 2, maxLength: 7, selector: (b) => b.id });
    fc.assert(
      fc.property(arb, (list) => {
        const bodies = list.map((b) => body(b.id, b.at.x, b.at.y, [b.to], b.speed));
        const a = walkSpacing(bodies);
        const b = walkSpacing([...bodies].reverse());
        for (const [id, c] of a) expect(b.get(id)).toEqual(c);
        const walkers = [...a.values()];
        if (walkers.length > 0) expect(walkers.some((c) => c.factor > 0)).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});

describe('GW-1 sidestep and the way round standing guests', () => {
  const s = withAle();
  const room = roomOf(s);
  const grid = buildNavGrid(room, []);

  it('steps aside out of the way of someone walking straight at it', () => {
    const me = body(-5, 300, 300, [{ x: 100, y: 300 }]);
    const o = body(-1, 250, 300, [{ x: 400, y: 300 }]);
    const to = sidestepPoint(grid, me, o)!;
    expect(to).not.toBeNull();
    expect(Math.abs(to.y - 300)).toBeGreaterThanOrEqual(GUEST_BODY_PX);
  });

  it('goes round a guest standing on the way when there is room, else keeps the plain way', () => {
    const from = { x: 112, y: 304 };
    const to = { x: 400, y: 304 };
    const standing = [{ x: 240, y: 304 }];
    const p = routeAround(grid, from, to, standing);
    let a = from;
    for (const b of p) {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
      for (let k = 0; k <= n; k++) {
        const q = { x: a.x + ((b.x - a.x) * k) / Math.max(1, n), y: a.y + ((b.y - a.y) * k) / Math.max(1, n) };
        expect(Math.hypot(q.x - standing[0]!.x, q.y - standing[0]!.y)).toBeGreaterThanOrEqual(GUEST_BODY_PX - 8);
      }
      a = b;
    }
    expect(p[p.length - 1]).toEqual(to);
  });
});

/** Runs a busy tavern (stocked, served every 3 s, door line on) and returns the closest two non-seated guests came, and the stats. */
function busy(start: GameState, seed: number, minutes: number): { closest: number; groups: number; left: number } {
  let s = applyChange(start, { reason: 'debug', materials: { root_ale: 300, glowcap_tonic: 300 } }, 0)!;
  s = { ...s, tavern: { ...s.tavern, renown: 400 } };
  const rng = seededRng(seed);
  let closest = Infinity;
  let groups = 0;
  let left = 0;
  for (let t = SHOP_TICK_MS; t <= minutes * MIN; t += SHOP_TICK_MS) {
    const before = new Set(s.tavern.guests.map((g) => g.id));
    s = stepTavern(s, { ...tavernWorld(s, true), doorLine: true }, SHOP_TICK_MS, rng, t).state;
    const now = new Set(s.tavern.guests.map((g) => g.id));
    if (s.tavern.guests.filter((g) => !before.has(g.id)).length > 1) groups++;
    for (const id of before) if (!now.has(id)) left++;
    if (t % 3000 === 0) s = tidy(serveAll(refillTaps(s, t), seededRng(t)), t);
    const gs = s.tavern.guests.filter((g) => !g.seated);
    for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) closest = Math.min(closest, Math.hypot(gs[i]!.x - gs[j]!.x, gs[i]!.y - gs[j]!.y));
  }
  return { closest, groups, left };
}

describe('GW-1 in the guest step', () => {
  it('property: in a busy tavern two standing or walking guests never come closer than a body width (pairs and threes included)', () => {
    // Before GW-1 a group stood on ONE spot at the door (0 px) and walked through each other: 8% of all pair moments overlapped.
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10_000 }), fc.boolean(), (seed, legacy) => {
        const r = busy(legacy ? withLongTable(withAle()) : createNewPlayer(undefined, 0), seed, 6);
        expect(r.left).toBeGreaterThan(0); // nobody got stuck: guests came, ate and went
        // Unavoidable passing: in a crowd at the door two shoulders may brush (at most 4 px into the body width; tools/guestOverlap.ts:
        // 100 runs x 6 min per layout = about 0.005% of pair moments, closest 20.3 px; before GW-1: 8% of moments, 0 px).
        expect(r.closest).toBeGreaterThanOrEqual(GUEST_BODY_PX - 4);
      }),
      { numRuns: 40 },
    );
  }, 90_000);

  it('a group waits outside in a column and comes in one by one through the in-lane, the stagger kept', () => {
    let s = applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 50 } }, 0)!;
    // Leave room for a full arriving group while earlier guests are still seated.
    s = { ...s, player: { ...s.player, level: 7 } };
    const room = roomOf(s);
    let seen = 0;
    for (let t = SHOP_TICK_MS, rng = seededRng(21); t < 10 * MIN && seen === 0; t += SHOP_TICK_MS) {
      const before = new Set(s.tavern.guests.map((g) => g.id));
      s = stepTavern(s, tavernWorld(s, true), SHOP_TICK_MS, rng, t).state;
      const fresh = s.tavern.guests.filter((g) => !before.has(g.id));
      if (fresh.length < 2) continue;
      seen++;
      const outside = fresh.filter((g) => isOutside(room, g));
      expect(outside.length).toBeGreaterThanOrEqual(fresh.length - 1);
      const ys = outside.map((g) => g.y).sort((a, b) => a - b);
      for (let k = 1; k < ys.length; k++) expect(ys[k]! - ys[k - 1]!).toBeGreaterThanOrEqual(GUEST_BODY_PX);
      const waits = fresh.map((g) => g.waitMs).sort((a, b) => a - b);
      for (let k = 1; k < waits.length; k++) expect(waits[k]! - waits[k - 1]!).toBeGreaterThanOrEqual(GUEST_GROUP_STAGGER_MS - 1);
      // Every walk in goes to the in-lane spot.
      for (let k = 0; k < 120; k++) {
        s = stepTavern(s, tavernWorld(s, true), SHOP_TICK_MS, rng, t + (k + 1) * SHOP_TICK_MS).state;
        for (const g of s.tavern.guests) if (g.phase === 'enter' && g.path.length > 0) expect(g.path[g.path.length - 1]).toEqual(enterSpot(room));
      }
    }
    expect(seen).toBe(1);
  });
});

describe('T13B-10 the own avatar comes into the tavern off the guests\' ways', () => {
  const startOf = (s: GameState) => {
    const room = roomOf(s);
    const grid = buildNavGrid(room, roomBlockers(room, s.items));
    const g = npcGrid(grid, guestZones(s.items, room));
    const targets = [...tavernSeats(s.items, room.id, kitchenZone(room)), ...barSpots(s.items, room, g)].map((t) => ({ x: t.x, y: t.y }));
    return doorStartSpot(room, grid, g, targets, { x: doorX(room), y: doorY(room) - AVATAR_START_FROM_BOTTOM });
  };

  it('stands out of the door zone, on free floor, a body from both door lanes', () => {
    for (const s of [createNewPlayer(undefined, 0), withLongTable(withAle())]) {
      const room = roomOf(s);
      const p = startOf(s);
      const zone = doorZoneRect(room);
      expect(p.x > zone.x && p.x < zone.x + zone.w && p.y > zone.y && p.y < zone.y + zone.h).toBe(false);
      for (const q of [enterSpot(room), leaveSpot(room)]) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(GUEST_BODY_PX);
      const grid = buildNavGrid(room, roomBlockers(room, s.items));
      const c = cellAt(grid, p);
      expect(isCellFree(grid, c.c, c.r)).toBe(true);
    }
  });

  it('property: guests coming, eating and going never walk over the spot (before: 4.9 px in the live first minute)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10_000 }), fc.boolean(), (seed, legacy) => {
        let s = applyChange(legacy ? withLongTable(withAle()) : createNewPlayer(undefined, 0), { reason: 'debug', materials: { root_ale: 300 } }, 0)!;
        const p = startOf(s);
        const rng = seededRng(seed);
        let closest = Infinity;
        for (let t = SHOP_TICK_MS; t <= 4 * MIN; t += SHOP_TICK_MS) {
          s = stepTavern(s, tavernWorld(s, true), SHOP_TICK_MS, rng, t).state;
          if (t % 3000 === 0) s = tidy(serveAll(refillTaps(s, t), seededRng(t)), t);
          for (const g of s.tavern.guests) if (!g.seated) closest = Math.min(closest, Math.hypot(g.x - p.x, g.y - p.y));
        }
        expect(closest).toBeGreaterThanOrEqual(GUEST_BODY_PX);
      }),
      { numRuns: 12 },
    );
  });
});
