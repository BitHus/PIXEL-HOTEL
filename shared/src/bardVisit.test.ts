import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bardTuneProblems, bardTunes } from './bardBeat.ts';
import {
  bardBeatTunes,
  bardSetEndLine,
  bardSetNotes,
  bardSetStartLine,
  bardSetTeaches,
  bardSetTune,
  bardSpot,
  bardTaughtTunes,
  bardTuneKey,
  bardVisitDue,
  bardWayIn,
  learnBardTune,
  type BardVisitIn,
} from './bardVisit.ts';
import { BARD_GAP_MS, BARD_MIN_SEATED, BARD_SET_MS, BARD_SETTLE_MS } from './config.ts';
import { doorPoint, footprintRect, getFurnitureType, itemBlockers } from './furniture.ts';
import { buildNavGrid, cellAt, isCellFree } from './nav.ts';
import { guestZones, npcGrid, reachableFrom } from './npcNav.ts';
import { addSeen } from './seen.ts';
import { withAle, withItem } from './tavernTest.ts';
import type { GameState } from './gameState.ts';

const due = (o: Partial<BardVisitIn> = {}): boolean =>
  bardVisitDue({ now: 10 * BARD_GAP_MS, hereSince: 10 * BARD_GAP_MS - BARD_SETTLE_MS, lastSetEnd: 0, seated: BARD_MIN_SEATED, open: true, staged: true, ...o });

function guestGridOf(s: GameState) {
  const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
  const grid = npcGrid(buildNavGrid(room, itemBlockers(s.items, room.id)), guestZones(s.items, room));
  return { room, grid };
}

describe('A9 travelling bard: tunes he teaches', () => {
  it('teaches at least three tunes, all clean, and the house tunes stay open', () => {
    const taught = bardTaughtTunes();
    expect(taught.length).toBeGreaterThanOrEqual(3);
    for (const t of taught) expect(bardTuneProblems(t)).toEqual([]);
    const house = bardTunes().filter((t) => t.taught !== true);
    expect(house.length).toBeGreaterThanOrEqual(3);
    expect(bardBeatTunes({}).map((t) => t.id)).toEqual(house.map((t) => t.id));
  });

  it('a learned tune shows in Bard\'s Beat, in data order', () => {
    const [a, b] = bardTaughtTunes();
    const seen = addSeen({}, bardTuneKey(b!.id), 1, 5);
    const ids = bardBeatTunes(seen).map((t) => t.id);
    expect(ids).toContain(b!.id);
    expect(ids).not.toContain(a!.id);
    expect(ids).toEqual(bardTunes().filter((t) => ids.includes(t.id)).map((t) => t.id));
  });

  it('each set is the next unlearned tune; once all are known any tune by the clock', () => {
    const taught = bardTaughtTunes();
    let seen = {};
    for (const t of taught) {
      const set = bardSetTune(seen, 123)!;
      expect(set.id).toBe(t.id);
      expect(bardSetTeaches(seen, set)).toBe(true);
      seen = addSeen(seen, bardTuneKey(t.id), 1, 1);
    }
    const all = bardTunes().map((t) => t.id);
    const later = new Set<string>();
    for (let k = 0; k < all.length * 2; k++) {
      const t = bardSetTune(seen, k * BARD_GAP_MS)!;
      expect(bardSetTeaches(seen, t)).toBe(false);
      later.add(t.id);
    }
    expect(later.size).toBe(all.length);
  });

  it('learning changes only Player.seen, once', () => {
    const s = withAle();
    const t = bardTaughtTunes()[0]!;
    const next = learnBardTune(s, t.id, 777)!;
    expect(next).not.toBeNull();
    expect(next.player.seen[bardTuneKey(t.id)]).toEqual({ count: 1, firstSeenAt: 777 });
    expect(next.player.wallet).toEqual(s.player.wallet);
    expect(next.player.materials).toEqual(s.player.materials);
    expect(next.items).toBe(s.items);
    expect(learnBardTune(next, t.id, 800)).toBeNull();
    expect(learnBardTune(s, bardTunes().find((x) => x.taught !== true)!.id, 1)).toBeNull();
    expect(learnBardTune(s, 'no_such_tune', 1)).toBeNull();
  });
});

describe('A9 travelling bard: when he comes', () => {
  it('comes after the settle time, with an audience, open sign up, staged in, after the gap', () => {
    expect(due()).toBe(true);
    expect(due({ hereSince: null })).toBe(false);
    expect(due({ open: false })).toBe(false);
    expect(due({ staged: false })).toBe(false);
    expect(due({ seated: BARD_MIN_SEATED - 1 })).toBe(false);
    expect(due({ hereSince: 10 * BARD_GAP_MS - BARD_SETTLE_MS + 1 })).toBe(false);
    expect(due({ lastSetEnd: 10 * BARD_GAP_MS - BARD_GAP_MS + 1 })).toBe(false);
    expect(due({ lastSetEnd: 9 * BARD_GAP_MS })).toBe(true);
  });

  it('never comes during the gap after a full set (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e12 }), fc.integer({ min: 0, max: BARD_GAP_MS - 1 }), fc.integer({ min: 0, max: 30 }), (end, since, seated) =>
        !due({ now: end + since, lastSetEnd: end, hereSince: 0, seated }),
      ),
    );
  });
});

describe('A9 travelling bard: the set', () => {
  it('fills about two minutes with whole rounds, every note inside the set, in order', () => {
    for (const t of bardTunes()) {
      const notes = bardSetNotes(t);
      expect(notes.length % t.notes.length).toBe(0);
      expect(notes.length / t.notes.length).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < notes.length; i++) expect(notes[i]!.ms).toBeGreaterThan(notes[i - 1]!.ms);
      const last = notes[notes.length - 1]!;
      expect(last.ms + last.lenMs).toBeLessThanOrEqual(BARD_SET_MS);
      expect(last.ms + last.lenMs).toBeGreaterThan(BARD_SET_MS * 0.6);
    }
  });

  it('a very short set still plays one round', () => {
    const t = bardTunes()[0]!;
    expect(bardSetNotes(t, 10).length).toBe(t.notes.length);
  });

  it('lines name the tune and stay short', () => {
    const t = bardTaughtTunes()[0]!;
    for (const line of [bardSetStartLine(t, true), bardSetStartLine(t, false), bardSetEndLine(t, true), bardSetEndLine(t, false)]) {
      expect(line).toContain(t.name);
      expect(line.split(' ').length).toBeLessThanOrEqual(12);
    }
  });
});

describe('A9 travelling bard: where he plays', () => {
  it('a free guest cell the door reaches, away from the doorway', () => {
    const s = withAle();
    const { room, grid } = guestGridOf(s);
    const spot = bardSpot(room, s.items, grid)!;
    expect(spot).not.toBeNull();
    const c = cellAt(grid, spot);
    expect(isCellFree(grid, c.c, c.r)).toBe(true);
    expect(reachableFrom(grid, doorPoint(room))).toContain(c.r * grid.cols + c.c);
    const door = doorPoint(room);
    expect(Math.hypot(spot.x - door.x, spot.y - door.y)).toBeGreaterThan(64);
    const way = bardWayIn(room, grid, spot);
    expect(way[0]).toEqual(door);
    expect(way[way.length - 1]).toEqual(spot);
  });

  it('plays on placed Stage boards', () => {
    const base = withAle();
    const { room } = guestGridOf(base);
    // Try floor cells until the boards fit somewhere free (a 2 x 2 rug-like piece).
    const type = getFurnitureType('stage_boards');
    let placed: GameState | null = null;
    for (let y = room.h - 64; y > 128 && !placed; y -= 32) {
      for (let x = 64; x < room.w - 64 && !placed; x += 32) {
        const s = withItem(base, 9001, 'stage_boards', x, y);
        const { grid } = guestGridOf(s);
        const r = footprintRect(s.items.find((i) => i.uid === 9001)!, type);
        const mid = cellAt(grid, { x: r.x + r.w / 2, y: r.y + r.h / 2 });
        const free = isCellFree(grid, mid.c, mid.r) && reachableFrom(grid, doorPoint(room)).includes(mid.r * grid.cols + mid.c);
        const door = doorPoint(room);
        if (free && Math.hypot(r.x + r.w / 2 - door.x, r.y + r.h / 2 - door.y) > 120) placed = s;
      }
    }
    expect(placed).not.toBeNull();
    const { grid } = guestGridOf(placed!);
    const spot = bardSpot(room, placed!.items, grid)!;
    const r = footprintRect(placed!.items.find((i) => i.uid === 9001)!, type);
    expect(spot.x).toBeGreaterThanOrEqual(r.x);
    expect(spot.x).toBeLessThanOrEqual(r.x + r.w);
    expect(spot.y).toBeGreaterThanOrEqual(r.y);
    expect(spot.y).toBeLessThanOrEqual(r.y + r.h);
  });
});
