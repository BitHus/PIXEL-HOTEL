import { describe, expect, it } from 'vitest';
import { DIG_DEPTH_MAX, MINE_HOLLOW_CHEST, MINE_HOLLOW_ENABLED, MINE_HOLLOW_LANTERNS, PICKAXE_COOLDOWN_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { generateHollow, hollowLabel, hollowLit, hollowTap, isHollowDepth, ringFlip, ringSolve } from './mineHollow.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { bagLoot } from './runBag.ts';
import { exitChoices, step } from './step.ts';

const states = (n: number): boolean[][] => Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, i) => (m & (1 << i)) !== 0));

/** Every cell the floor reaches from the spawn (4 sides, floor blocks only). */
function reach(r: Pick<DungeonRun, 'map'>): Set<number> {
  const { cols, rows, blocks } = r.map;
  const start = Math.floor(r.map.spawn.y / 32) * cols + Math.floor(r.map.spawn.x / 32);
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length > 0) {
    const cell = todo.pop()!;
    const c = cell % cols;
    for (const n of [c > 0 ? cell - 1 : -1, c < cols - 1 ? cell + 1 : -1, cell - cols, cell + cols]) {
      if (n < 0 || n >= cols * rows || seen.has(n) || blocks[n] !== 'floor') continue;
      seen.add(n);
      todo.push(n);
    }
  }
  return seen;
}
const touches = (open: Set<number>, cell: number, cols: number): boolean => [cell - 1, cell + 1, cell - cols, cell + cols].some((n) => open.has(n));

/** The run at the hollow (a visit started at depth 10, sent deeper). */
function atHollow(seed: number): DungeonRun {
  const r = newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth: DIG_DEPTH_MAX });
  return step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
}

/** Stands the player on the open side of a cell, then taps it (one tap per pickaxe cooldown) `taps` times or until it breaks. */
function tapCell(r: DungeonRun, cell: number, taps = 1): DungeonRun {
  const cols = r.map.cols;
  const side = [cell + cols, cell - cols, cell - 1, cell + 1].find((n) => r.map.blocks[n] === 'floor')!;
  const at = blockCenter(side % cols, Math.floor(side / cols));
  r = { ...r, player: { ...r.player, x: at.x, y: at.y, path: [] } };
  const s = seededRng(5);
  const events: DungeonRun['events'] = [];
  for (let k = 0; k < taps && r.dig!.kinds[cell] !== ''; k++) {
    r = step(r, [{ t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols) }], 0, s);
    events.push(...r.events);
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    events.push(...r.events);
  }
  return { ...r, events };
}

describe('BIG-MINE-1 LANTERN HOLLOW: the ring puzzle', () => {
  it('a ring of 5 or 7 (never 3k) solves from EVERY start; a ring of 6 does not (why the counts are what they are)', () => {
    for (const n of MINE_HOLLOW_LANTERNS) {
      expect(n % 3).not.toBe(0);
      for (const s of states(n)) {
        const taps = ringSolve(s)!;
        expect(taps).not.toBeNull();
        expect(taps.reduce((acc, i) => ringFlip(acc, i), s).every(Boolean)).toBe(true);
      }
    }
    expect(states(6).some((s) => ringSolve(s) === null)).toBe(true);
  });
  it('a flip changes exactly the lantern and its two ring neighbours (wrapping)', () => {
    const lit = [false, false, false, false, false];
    expect(ringFlip(lit, 0)).toEqual([true, true, false, false, true]);
    expect(ringFlip(ringFlip(lit, 3), 3)).toEqual(lit);
  });
});

describe('BIG-MINE-1 LANTERN HOLLOW: the floor', () => {
  it('is seeded, a quiet disc: no mobs, no hazards, no ore; ring + chest + ladder clod all reachable; the start is never solved', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const h = generateHollow(seed * 977);
      expect(generateHollow(seed * 977)).toEqual(h);
      const d = h.dig;
      expect(h.enemies).toEqual([]);
      expect(d.hazards).toEqual([]);
      expect(d.rare).toEqual([]);
      expect(d.kinds.filter((k) => k !== '' && k !== 'bedrock' && !['lantern_dark', 'lantern_lit', 'hollow_chest', 'dirt'].includes(k))).toEqual([]);
      const hollow = d.hollow!;
      expect(MINE_HOLLOW_LANTERNS).toContain(hollow.lanterns.length);
      expect(new Set(hollow.lanterns).size).toBe(hollow.lanterns.length);
      expect(d.kinds[hollow.chest]).toBe('hollow_chest');
      expect(d.kinds[h.ladder]).toBe('dirt');
      const lit = hollowLit(d);
      expect(lit.every(Boolean)).toBe(false);
      expect(ringSolve(lit)).not.toBeNull();
      const open = reach(h);
      for (const cell of [...hollow.lanterns, hollow.chest, h.ladder]) expect(touches(open, cell, h.map.cols), `seed ${seed} cell ${cell}`).toBe(true);
    }
  });
  it('the HUD word counts lit lanterns, then what to do with the open chest', () => {
    const d = generateHollow(5).dig;
    const n = d.hollow!.lanterns.length;
    expect(hollowLabel(d)).toBe(`lanterns ${hollowLit(d).filter(Boolean).length}/${n}`);
    expect(hollowLabel({ ...d, hollow: { ...d.hollow!, open: true } })).toBe('dig the chest');
    const taken = d.kinds.slice();
    taken[d.hollow!.chest] = '';
    expect(hollowLabel({ kinds: taken, hollow: { ...d.hollow!, open: true } })).toBe('chest empty');
    expect(hollowLabel(undefined)).toBeNull();
    expect(hollowTap(d, d.hollow!.chest)).toBeNull();
  });
});

describe('BIG-MINE-1 LANTERN HOLLOW: in the run', () => {
  it('a visit has one floor past the last depth (off with hollow:false); depth 10 leads into it, the hollow only lets you leave', () => {
    if (!MINE_HOLLOW_ENABLED) return;
    expect(newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0 }).maxFloors).toBe(DIG_DEPTH_MAX + 1);
    expect(newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, hollow: false }).maxFloors).toBe(DIG_DEPTH_MAX);
    const r = atHollow(77);
    expect(r.floor).toBe(DIG_DEPTH_MAX + 1);
    expect(isHollowDepth(r.floor)).toBe(true);
    expect(r.dig!.hollow).toBeDefined();
    expect(r.enemies).toEqual([]);
    expect(exitChoices(r)).toEqual(['leave', 'stay']);
  });
  it('the chest stays shut until every lantern burns; solving opens it; it pays its sure items once, never gems or gold', () => {
    if (!MINE_HOLLOW_ENABLED) return;
    for (const seed of [77, 1234, 99991]) {
      let r = atHollow(seed);
      const h = r.dig!.hollow!;
      r = tapCell(r, h.chest, 4);
      expect(r.events.some((e) => e.t === 'hollow_locked')).toBe(true);
      expect(r.dig!.kinds[h.chest]).toBe('hollow_chest');
      const taps = ringSolve(hollowLit(r.dig!))!;
      for (const i of taps) {
        r = tapCell(r, h.lanterns[i]!);
        expect(r.events.some((e) => e.t === 'hollow_lantern' && e.cell === h.lanterns[i])).toBe(true);
        expect(r.map.blocks[h.lanterns[i]!]).toBe('wall'); // a lantern never breaks
      }
      expect(hollowLit(r.dig!).every(Boolean)).toBe(true);
      expect(r.dig!.hollow!.open).toBe(true);
      r = tapCell(r, h.chest, 12);
      expect(r.dig!.kinds[h.chest]).toBe('');
      expect(r.events.filter((e) => e.t === 'hollow_chest')).toHaveLength(1);
      // SAVE 95: it goes closed into the bag at home, its sure items inside; nothing of it in the run bag or on the floor.
      expect(r.events.filter((e) => e.t === 'chest_found')).toMatchObject([{ chest: 'mine_hollow', loot: MINE_HOLLOW_CHEST }]);
      r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'leave' }], 0, seededRng(2));
      const got = [...bagLoot(r.bag), ...bagLoot(r.banked)];
      expect(got.filter((g) => MINE_HOLLOW_CHEST.some((l) => l.item === g.item))).toEqual([]);
      expect(r.bag.gems + r.bag.gold).toBe(0);
    }
  });
  it('a lantern tap after solving keeps the chest open', () => {
    if (!MINE_HOLLOW_ENABLED) return;
    let r = atHollow(4242);
    const h = r.dig!.hollow!;
    for (const i of ringSolve(hollowLit(r.dig!))!) r = tapCell(r, h.lanterns[i]!);
    r = tapCell(r, h.lanterns[0]!);
    expect(hollowLit(r.dig!).every(Boolean)).toBe(false);
    expect(r.dig!.hollow!.open).toBe(true);
    expect(r.events.some((e) => e.t === 'hollow_open')).toBe(false);
  });
});
