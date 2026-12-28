// LIBRARY FOES (28 Dec): the Biting Book and the Ink Spirit: who becomes one, how they move, and that each blow has a fair way out.
import { describe, expect, it } from 'vitest';
import {
  BITE_BOOKS_PER_FLOOR, BOOK_BITE_RANGE_PX, BOOK_BITES_MS, BOOK_RING_PX, INK_KEEP_MAX_PX, INK_KEEP_MIN_PX, INK_LOB_RADIUS_PX, INK_SPIRITS_PER_FLOOR, LIBRARY_FOES_ENABLED,
  PLAYER_DUNGEON_SPEED, ENEMIES, type EnemyKind,
} from '../config.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import type { Point } from '../types.ts';
import { startRun } from './bank.ts';
import { applyDodge } from './dodgeSpawn.ts';
import { foeMoveKind } from './foeMoves.ts';
import { generateFloor } from './generate.ts';
import { applyLibraryFoes } from './libraryFoes.ts';
import { newRun, type DungeonRun, type RunEvent } from './run.ts';
import { distance, enemyTypeOf, step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const at = { x: 176, y: 176 };
const lib = (kind: EnemyKind, dx: number, more: object = {}): DungeonRun => ({ ...testRun({ at, enemies: [{ ...enemyAt(1, at.x + dx, at.y, kind, 500), ...more }] }), fight2: true, foeMoves: true, library: true });
/** Plays until `stop` or 8 s; `walk` = where the player walks now. */
function play(run: DungeonRun, stop: (e: RunEvent) => boolean, walk?: (r: DungeonRun) => Point | null): { r: DungeonRun; ev: RunEvent[] } {
  let r = run;
  const rng = seededRng(3);
  const ev: RunEvent[] = [];
  for (let t = 0; t < 8000; t += 100) {
    const to = walk?.(r);
    r = step(r, to ? [{ t: 'click_point', ...to }] : [], 100, rng);
    ev.push(...r.events);
    if (r.events.some(stop)) break;
  }
  return { r, ev };
}
const hurt = (ev: RunEvent[]): number => ev.filter((e) => e.t === 'enemy_hit').length;
const lands = (ev: RunEvent[]) => ev.flatMap((e) => (e.t === 'foe_land' ? [e] : []));

describe('who becomes one', () => {
  it('a book for a light foe, a spirit for a shooter, by the numbers of the floor; ids and places stay, none is added, one in a library goes first', () => {
    const n = { bite_book: 0, ink_spirit: 0 };
    for (let seed = 1; seed <= 60; seed++) for (const floor of [1, 2, 3]) {
      const base = generateFloor(seed, floor, 2);
      const plan = applyDodge(base, seed, floor).plan; // the shooters
      const got = applyLibraryFoes(plan, seed, floor);
      expect(applyLibraryFoes(plan, seed, floor)).toEqual(got);
      expect(got.enemies.length).toBe(plan.enemies.length);
      const now = { bite_book: 0, ink_spirit: 0 };
      got.enemies.forEach((e, i) => {
        const was = plan.enemies[i]!;
        expect([e.id, e.x, e.y]).toEqual([was.id, was.x, was.y]);
        if (e.kind === was.kind) return;
        expect(e.kind === 'bite_book' ? ['slime', 'bat', 'twin_ooze'] : ['ash_bowman', 'laser_sentinel']).toContain(was.kind);
        now[e.kind as keyof typeof now]++;
      });
      expect(now.bite_book).toBeLessThanOrEqual(BITE_BOOKS_PER_FLOOR[floor - 1]!);
      expect(now.ink_spirit).toBeLessThanOrEqual(INK_SPIRITS_PER_FLOOR[floor - 1]!);
      n.bite_book += now.bite_book;
      n.ink_spirit += now.ink_spirit;
    }
    expect(n.bite_book).toBeGreaterThan(120);
    expect(n.ink_spirit).toBeGreaterThan(60);
    const plan = generateFloor(3, 2, 2);
    const room = plan.map.rooms[1]!;
    const info = plan.map.rooms.map((_, i) => ({ ...(plan.map.roomInfo?.[i] ?? { template: 'rect', theme: 'none' }), theme: i === 1 ? 'library' : 'none' }));
    const enemies = [1, 2, 3, 4].map((id) => enemyAt(id, (room.x + 1.5) * 32 + (id === 3 ? 0 : 9999), (room.y + 1.5) * 32, 'slime'));
    expect(applyLibraryFoes({ ...plan, map: { ...plan.map, roomInfo: info as never }, enemies }, 5, 1).enemies.map((e) => e.kind)).toEqual(['slime', 'slime', 'bite_book', 'slime']);
  });

  it('a new crypt run has them; a run without the switch, or without its fight, does not', () => {
    expect(startRun(createNewPlayer(), 5, 1).run.library).toBe(LIBRARY_FOES_ENABLED ? true : undefined);
    const o = { seed: 4, round: 2 as const, xp: 0, gear: [], potions: 0, fight2: true, foeMoves: true };
    expect(newRun(o).library).toBeUndefined();
    expect(newRun(o).enemies.some((e) => e.kind === 'bite_book')).toBe(false);
    const first = Array.from({ length: 20 }, (_, seed) => newRun({ ...o, seed, dodge: true, mobs: true, mobs2: true, library: true }).enemies.filter((e) => e.kind === 'bite_book').length);
    expect(Math.max(...first)).toBe(1);
    expect(first.filter((x) => x > 0).length).toBeGreaterThan(14); // floor 1, with every other kind taking its share first
    expect(newRun({ ...o, foeMoves: false, library: true }).library).toBeUndefined();
    expect(foeMoveKind({ foeMoves: true }, { kind: 'ink_spirit' })).toBe('lob');
  });
});

describe('what they pay', () => {
  it('each pays as the foe it replaces, and the Book counts the foe itself: its table, and its whole xp (a twin ooze with its two small ones)', () => {
    const xpOf: Partial<Record<EnemyKind, number>> = { slime: 3, bat: 4, twin_ooze: 7, ash_bowman: 6, laser_sentinel: 7 };
    const seen = new Set<EnemyKind>();
    for (let seed = 1; seed <= 60; seed++) for (const floor of [1, 2, 3]) {
      const plan = applyDodge(generateFloor(seed, floor, 2), seed, floor).plan;
      applyLibraryFoes(plan, seed, floor).enemies.forEach((e, i) => {
        const was = plan.enemies[i]!;
        if (e.kind === was.kind || seen.has(was.kind)) return;
        seen.add(was.kind);
        expect(enemyTypeOf(e), was.kind).toBe(enemyTypeOf(was));
        let r: DungeonRun = { ...testRun({ at, enemies: [{ ...e, x: at.x + 20, y: at.y, hp: 1 }] }), fight2: true, foeMoves: true, library: true };
        const ev: RunEvent[] = [];
        r = step(r, [{ t: 'attack', id: e.id, hold: true }], 0, seededRng(1));
        ev.push(...r.events);
        for (let t = 0; t < 3000 && r.enemies.length > 0; t += 100) { r = step(r, [], 100, seededRng(1)); ev.push(...r.events); }
        expect(ev.find((x) => x.t === 'kill'), was.kind).toMatchObject({ xp: xpOf[was.kind] });
        expect(r.kills).toEqual({ [e.kind]: 1 });
      });
    }
    expect([...seen]).toEqual(expect.arrayContaining(['slime', 'bat', 'ash_bowman', 'laser_sentinel']));
    // The live order (run.ts) has twin oozes before the library foes.
    const plan = generateFloor(3, 1, 2);
    const twins = { ...plan, enemies: plan.enemies.map((e) => ({ ...enemyAt(e.id, e.x, e.y, 'twin_ooze') })) };
    const book = applyLibraryFoes(twins, 3, 1).enemies.find((e) => e.kind === 'bite_book')!;
    expect([book.paysAs, enemyTypeOf(book)]).toEqual(['twin_ooze', 'slime']);
  });
});

describe('the Biting Book', () => {
  it('snaps a second time only from its own range', () => {
    const second = (dx: number) => step(lib('bite_book', dx, { hops: 1 }), [], 100, seededRng(1)).enemies[0]!;
    expect(second(BOOK_BITE_RANGE_PX - 2).move).toMatchObject({ kind: 'dive' });
    const far = second(BOOK_BITE_RANGE_PX + 16);
    expect(far.move).toBeUndefined();
    expect(far.hops).toBeUndefined(); // you ran out of its row: it rests
    expect(far.cooldownMs).toBeGreaterThan(0);
  });

  it('circles you on its ring while it rests, always moving', () => {
    let r = lib('bite_book', BOOK_RING_PX, { cooldownMs: 9000 });
    const seen = new Set<number>();
    for (let t = 0; t < 6000; t += 100) {
      const was = r.enemies[0]!;
      r = step(r, [], 100, seededRng(1));
      const e = r.enemies[0]!;
      expect(distance(e, was)).toBeGreaterThan(2);
      expect(Math.abs(distance(e, r.player) - BOOK_RING_PX)).toBeLessThan(10);
      seen.add(Math.floor((Math.atan2(e.y - at.y, e.x - at.x) + Math.PI) / (Math.PI / 2)));
    }
    expect(seen.size).toBeGreaterThanOrEqual(4); // all the way round
  });

  it('standing still: one bite, it stops on you and is not drawn through you', () => {
    const { r, ev } = play(lib('bite_book', 60), (e) => e.t === 'foe_land');
    expect(hurt(ev)).toBe(1);
    expect(r.enemies[0]!.move).toBeUndefined();
    expect(r.enemies[0]!.x).toBeGreaterThan(at.x + 20); // still on its own side
    expect(r.enemies[0]!.cooldownMs).toBeGreaterThan(1000);
  });

  it('a step across the line, twice: two snaps, no hit, then it lies open', () => {
    let hop = -1;
    let to: Point | null = null;
    const { r, ev } = play(lib('bite_book', 60), (e) => e.t === 'opened', (x) => {
      const e = x.enemies[0]!;
      if (!e.move || (e.hops ?? 0) === hop) return null;
      hop = e.hops ?? 0;
      return (to = { x: x.player.x - e.move.dy * 34, y: x.player.y + e.move.dx * 34 });
    });
    expect(to).not.toBeNull();
    expect(hurt(ev)).toBe(0);
    expect(lands(ev).map((e) => e.move)).toEqual(['dive', 'dive']);
    expect(BOOK_BITES_MS).toHaveLength(1);
    expect(r.enemies[0]!.staggerMs).toBeGreaterThan(0);
  });
});

describe('the Ink Spirit', () => {
  it('never moves faster than its own speed, also along a wall or in a corner', () => {
    const map = openMap();
    const max = (ENEMIES.ink_spirit.speed * 100) / 1000;
    for (let x = 33; x < 64; x += 3) for (let y = 33; y < 64; y += 3) for (let a = 0; a < 8; a++) {
      const you = { x: x + 45 * Math.cos((a * Math.PI) / 16), y: y + 45 * Math.sin((a * Math.PI) / 16) };
      const r: DungeonRun = { ...testRun({ map, at: you, enemies: [{ ...enemyAt(1, x, y, 'ink_spirit', 500), cooldownMs: 9000 }] }), fight2: true, foeMoves: true, library: true };
      expect(distance(step(r, [], 100, seededRng(1)).enemies[0]!, { x, y }), `${x},${y} away from ${a}`).toBeLessThanOrEqual(max + 1e-6);
    }
  });

  it('comes to its distance, backs off when you come near, slower than you walk', () => {
    let far = lib('ink_spirit', 140, { cooldownMs: 9000 });
    for (let t = 0; t < 4000; t += 100) far = step(far, [], 100, seededRng(1));
    expect(distance(far.enemies[0]!, far.player)).toBeLessThanOrEqual(INK_KEEP_MAX_PX);
    expect(distance(far.enemies[0]!, far.player)).toBeGreaterThanOrEqual(INK_KEEP_MIN_PX);
    let near = lib('ink_spirit', 40, { cooldownMs: 9000 });
    for (let t = 0; t < 1000; t += 100) near = step(near, [], 100, seededRng(1));
    expect(distance(near.enemies[0]!, near.player)).toBeGreaterThan(70);
    expect(ENEMIES.ink_spirit.speed).toBeLessThan(PLAYER_DUNGEON_SPEED * 0.6);
  });

  it('its blot lands where you stood; the spirit itself stays where it is', () => {
    const { r, ev } = play(lib('ink_spirit', 100), (e) => e.t === 'windup');
    const was = r.enemies[0]!;
    expect(was.move).toMatchObject({ kind: 'lob', x: at.x, y: at.y });
    expect(hurt(ev)).toBe(0);
    const stand = play(r, (e) => e.t === 'foe_land');
    expect(hurt(stand.ev)).toBe(1);
    expect([stand.r.enemies[0]!.x, stand.r.enemies[0]!.y]).toEqual([was.x, was.y]);
    const walked = play(r, (e) => e.t === 'foe_land', () => ({ x: at.x, y: at.y + INK_LOB_RADIUS_PX + 20 }));
    expect(hurt(walked.ev)).toBe(0);
    expect(lands(walked.ev)).toMatchObject([{ move: 'lob', hit: false }]);
  });
});

it('fair: from the first sign you walk out of either blow with at least 0.5 s to spare', () => {
  const walkOut = (px: number): number => (px / PLAYER_DUNGEON_SPEED) * 1000;
  expect(ENEMIES.bite_book.windupMs - walkOut(16)).toBeGreaterThan(500);
  expect(BOOK_BITES_MS[0]! - walkOut(16)).toBeGreaterThan(500);
  expect(ENEMIES.ink_spirit.windupMs - walkOut(INK_LOB_RADIUS_PX)).toBeGreaterThan(500);
});

it('a roll through either opens it', () => {
  for (const kind of ['bite_book', 'ink_spirit'] as const) {
    let r = play(lib(kind, 60), (e) => e.t === 'windup').r;
    while (r.enemies[0]!.windupMs > 100) r = step(r, [], 100, seededRng(1));
    const ev: RunEvent[] = [];
    r = step(r, [{ t: 'dodge', dx: 1, dy: 0 }], 100, seededRng(1));
    ev.push(...r.events);
    for (let i = 0; i < 2; i++) { r = step(r, [], 100, seededRng(1)); ev.push(...r.events); }
    expect(hurt(ev), kind).toBe(0);
    expect(ev.some((e) => e.t === 'opened'), kind).toBe(true);
  }
});
