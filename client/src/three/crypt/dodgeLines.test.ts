import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, newRun, step, windupProgressOf, type DungeonRun } from '@pixel-hotel/shared';
import { DODGE_CUES, dashSpans, dodgeLines, lineLit } from './dodgeLines.ts';

const U = DUNGEON_BLOCK;

/** A flagged run in one open 12 x 12 room: the player at block (2, 5), a bowman 4 blocks to the right or a sentinel 2 blocks below. */
function runWith(kinds: ('ash_bowman' | 'laser_sentinel')[]): DungeonRun {
  const run = newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0, dodge: true });
  const cols = 12;
  const blocks: DungeonRun['map']['blocks'] = [];
  for (let r = 0; r < cols; r++) for (let c = 0; c < cols; c++) blocks.push(c > 0 && r > 0 && c < cols - 1 && r < cols - 1 ? 'floor' : 'wall');
  const at = { x: 2.5 * U, y: 5.5 * U };
  const proto = { mimic: false, hp: 99, maxHp: 99, windupMs: 0, cooldownMs: 0, path: [], repathMs: 0 };
  return {
    ...run,
    map: { seed: 1, n: 1, round: 2, cols, rows: cols, blocks, rooms: [{ x: 1, y: 1, w: 10, h: 10 }], spawn: at, exit: { c: 10, r: 10 } },
    player: { ...run.player, ...at },
    chests: [],
    dodge: { ...run.dodge!, emitters: [] },
    enemies: kinds.map((kind, i) => ({ ...proto, id: i + 1, kind, x: kind === 'ash_bowman' ? at.x + 4 * U : at.x, y: kind === 'ash_bowman' ? at.y : at.y + 2 * U })),
  };
}

function advance(run: DungeonRun, ticks: number): DungeonRun {
  let r = run;
  for (let i = 0; i < ticks; i++) r = step(r, [], 100, () => 0.5);
  return r;
}

describe('L7 dodge lines (draw plan)', () => {
  it('nothing to draw in a run without the flag', () => {
    const run = newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0 });
    expect(dodgeLines(run, () => 0)).toEqual([]);
  });

  it('an aiming bowman gives a dashed aim line from it past the player, then a locked one', () => {
    let r = advance(runWith(['ash_bowman']), 2);
    const e = () => r.enemies[0]!;
    expect(e().windupMs).toBeGreaterThan(0);
    let lines = dodgeLines(r, (x) => windupProgressOf(r, x));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.kind).toBe('aim');
    expect(lines[0]!.x1).toBeCloseTo(e().x / U);
    expect(lines[0]!.x2).toBeLessThan(r.player.x / U);
    r = advance(r, 4);
    lines = dodgeLines(r, (x) => windupProgressOf(r, x));
    expect(lines[0]!.kind).toBe('aim_locked');
    expect(lines[0]!.k).toBeGreaterThan(0.5);
  });

  it('a sentinel gives a warning line that turns into a burning beam', () => {
    let r = advance(runWith(['laser_sentinel']), 2);
    let lines = dodgeLines(r, () => 0);
    expect(lines.map((l) => l.kind)).toEqual(['warn']);
    expect(lines[0]!.x1).toBe(lines[0]!.x2);
    const k0 = lines[0]!.k;
    r = advance(r, 4);
    expect(dodgeLines(r, () => 0)[0]!.k).toBeGreaterThan(k0);
    r = advance(r, 4);
    lines = dodgeLines(r, () => 0);
    expect(lines.map((l) => l.kind)).toEqual(['fire']);
    expect(lines[0]!.k).toBe(1);
  });

  it('3.2b: a pawing Tomb Ram shows its locked lane as a warning line toward the player; none while it walks', () => {
    const base = runWith([]);
    const proto = { mimic: false, hp: 99, maxHp: 99, windupMs: 0, cooldownMs: 0, path: [], repathMs: 0 };
    let r: DungeonRun = { ...base, enemies: [{ ...proto, id: 1, kind: 'tomb_ram', x: base.player.x + 4 * U, y: base.player.y }] };
    expect(dodgeLines(r, () => 0)).toEqual([]);
    r = advance(r, 1);
    const lines = dodgeLines(r, (x) => windupProgressOf(r, x));
    expect(lines.map((l) => l.kind)).toEqual(['warn']);
    expect(lines[0]!.x2).toBeLessThan(r.player.x / U);
    expect(DODGE_CUES.charge.length).toBeGreaterThan(0);
  });

  it('dashes: whole spans inside the line, marching with the offset', () => {
    expect(dashSpans(1, 0.3, 0.2)).toEqual([[0, 0.3], [0.5, 0.8]]);
    const moved = dashSpans(1, 0.3, 0.2, 0.1);
    expect(moved[0]![0]).toBeCloseTo(0.1);
    for (const [a, b] of dashSpans(3.3, 0.3, 0.2, 7.77)) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(3.3);
      expect(b).toBeGreaterThan(a);
    }
    expect(dashSpans(0, 0.3, 0.2)).toEqual([]);
    expect(dashSpans(1, 0, 0.2)).toEqual([]);
  });

  it('a line shows only when part of it is lit', () => {
    const l = { x1: 1.5, z1: 2.5, x2: 6.5, z2: 2.5 };
    expect(lineLit(l, new Set([2 * 10 + 6]), 10)).toBe(true);
    expect(lineLit(l, new Set([3 * 10 + 6]), 10)).toBe(false);
  });

  it('every tell has its own sound cue', () => {
    const tunes = Object.values(DODGE_CUES).map((t) => JSON.stringify(t));
    expect(tunes.length).toBe(6); // 4 L7 tells + 3.2b charge and burst
    expect(new Set(tunes).size).toBe(tunes.length);
    for (const t of Object.values(DODGE_CUES)) for (const [hz, ms] of t) expect(hz > 100 && ms > 20).toBe(true);
  });
});
