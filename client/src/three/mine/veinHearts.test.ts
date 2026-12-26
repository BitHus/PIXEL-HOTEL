import { describe, expect, it } from 'vitest';
import { heartGuarded, newCaveRun, DUNGEON_BLOCK, type DungeonRun, type MineBlockId } from '@pixel-hotel/shared';
import { nodeGeometry } from './caveNodes.ts';
import { mineBandAt } from './mineBand.ts';
import type { RockSize } from './mineRocks.ts';
import { nodeCounts } from './mineLayout.ts';
import { aheadDig } from './mineReach.ts';
import { crumbleOrder, heartSign, heartWords, STAIN, trailMarks } from './veinHearts.ts';

const run = ((): DungeonRun => {
  for (let seed = 1; ; seed++) {
    const r = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth: 3 });
    if (r.dig!.hearts!.length === 1) return r;
  }
})();
const heart = run.dig!.hearts![0]!;
const cols = run.map.cols;
const all = new Set(run.dig!.kinds.map((_, i) => i));
const mid = (c: number): [number, number] => [(c % cols) + 0.5, Math.floor(c / cols) + 0.5];
/** The same floor with these cells dug. */
const dug = (cells: readonly number[]): DungeonRun => ({ ...run, dig: { ...run.dig!, kinds: run.dig!.kinds.map((k, i) => (cells.includes(i) ? '' : k)) } });
const rest = heart.vein.filter((c) => c !== heart.cell);

describe('vein hearts in 3D', () => {
  it('the trail thickens toward the heart, stays on its own cells and goes with the heart', () => {
    const marks = trailMarks(run);
    const on = (c: number): number => marks.filter((m) => m.cell === c).length;
    const counts = heart.trail.map(on);
    for (let i = 1; i < counts.length; i++) expect(counts[i]!).toBeGreaterThanOrEqual(counts[i - 1]!);
    expect(counts[counts.length - 1]!).toBeGreaterThanOrEqual(8);
    expect(marks.length).toBeLessThanOrEqual(9 * 8);
    for (const m of marks) expect(Math.floor(m.z) * cols + Math.floor(m.x)).toBe(m.cell);
    expect(STAIN[heart.kind]).toBeDefined();
    expect(trailMarks({ ...run, dig: { ...run.dig!, hearts: [] } })).toEqual([]);
  });

  it('the sign shows beside the heart while the vein stands, and goes when it is hit or the rest is dug', () => {
    const [x, z] = mid(heart.cell);
    expect(heartSign(run, all, x + 1, z)).toMatchObject([{ cell: heart.cell, line: `Dig it last, or ${rest.length} crumble`, risky: true }]);
    expect(heartSign(run, all, x + 4, z)).toBeNull();
    expect(heartSign(run, new Set(), x + 1, z)).toBeNull();
    expect(heartSign({ ...run, dig: { ...run.dig!, hits: { [heart.cell]: 1 } } }, all, x + 1, z)).toBeNull();
    expect(heartSign(dug(rest), all, x + 1, z)).toBeNull();
    expect(heartSign(dug(rest.slice(1)), all, x + 1, z)![0]!.line).toBe('Dig it last, or 1 crumbles');
  });

  it('the words say what you got and what it cost', () => {
    const e = { t: 'vein_heart' as const, cell: 1, kind: 'iron' as const, item: 'iron_ore', qty: 2 };
    expect(heartWords({ ...e, crumbled: [] })).toBe('The whole vein is yours! Its heart gives +2 Iron ore.');
    expect(heartWords({ ...e, crumbled: [4, 5] })).toBe('The heart: +2 Iron ore. The other 2 nodes crumble to stone.');
    expect(heartWords({ ...e, crumbled: [4] })).toBe('The heart: +2 Iron ore. The other node crumbles to stone.');
  });

  it('the vein crumbles outward from the heart, at once with reduced motion', () => {
    const waits = crumbleOrder(rest, heart.cell, cols, false).map((c) => c.wait);
    expect([...waits].sort((a, b) => a - b)).toEqual(waits);
    expect(waits[0]).toBeGreaterThan(0);
    expect(waits[waits.length - 1]).toBeLessThan(1200);
    expect(crumbleOrder(rest, heart.cell, cols, true).every((c) => c.wait === 0)).toBe(true);
  });

  it('there is room to draw every crumbled node as stone', () => {
    expect(nodeCounts(run).get('stone')!).toBe(run.dig!.kinds.filter((k) => k === 'stone').length + rest.length);
  });

  it('the Dig button takes the vein before its heart, and the heart when it is all that is left', () => {
    const lone = (kinds: Record<number, string>): DungeonRun =>
      ({ map: { cols: 5, rows: 5, blocks: [] }, player: { minesMithril: true }, dig: { kinds: Array.from({ length: 25 }, (_, i) => kinds[i] ?? ''), hearts: [{ kind: 'iron', cell: 11, vein: [6, 11], trail: [] }] } }) as unknown as DungeonRun;
    const at = { x: 2.5 * DUNGEON_BLOCK, y: 2.5 * DUNGEON_BLOCK };
    const five = new Set(Array.from({ length: 25 }, (_, i) => i));
    expect(aheadDig(lone({ 11: 'iron', 6: 'iron' }), five, at, { x: 1, y: 0 })).toBe(6);
    expect(aheadDig(lone({ 11: 'iron', 6: 'iron' }), five, at, { x: -1, y: 0 })).toBe(11); // you face it: your choice
    expect(aheadDig(lone({ 11: 'iron' }), five, at, { x: 1, y: 0 })).toBe(11);
    expect(heartGuarded(lone({ 11: 'iron' }).dig, 11)).toBe(0);
  });

  it('the seven ores in four sizes (sheet mijnmaten.png): each clearly higher than the last, in its cell, on the floor, within the triangle limit', () => {
    const box = (kind: MineBlockId, size: RockSize, state: 0 | 1 | 2) => {
      const g = nodeGeometry(kind, mineBandAt(4), state, size);
      const n = g.attributes.position!.count / 3;
      expect(n, `${kind} ${size} ${state}`).toBeGreaterThanOrEqual(size === 'small' ? 40 : 100);
      expect(n, `${kind} ${size} ${state}`).toBeLessThanOrEqual(300);
      expect(Array.from(g.attributes.position!.array).every(Number.isFinite)).toBe(true);
      g.computeBoundingBox();
      return g.boundingBox!;
    };
    for (const kind of Object.keys(STAIN) as MineBlockId[]) {
      const whole = (['small', 'normal', 'big', 'heart'] as const).map((size) => {
        const [a, , c] = ([0, 1, 2] as const).map((state) => box(kind, size, state));
        expect(a!.min.y).toBeLessThan(0.02);
        expect(a!.max.x - a!.min.x, `${kind} ${size}`).toBeLessThan(1.35);
        expect(c!.max.y, `${kind} ${size}`).toBeLessThan(a!.max.y);
        return a!;
      });
      // With the hashed scale (0.92 to 1.04) of the smaller one at its most and the bigger one at its least: still a step up.
      for (let i = 1; i < 4; i++) expect(whole[i]!.max.y * 0.92, `${kind} step ${i}`).toBeGreaterThan(whole[i - 1]!.max.y * 1.04);
      expect(whole[1]!.max.x - whole[1]!.min.x).toBeGreaterThan((whole[0]!.max.x - whole[0]!.min.x) * 1.2);
    }
  });
});
