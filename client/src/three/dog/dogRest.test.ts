import { describe, expect, it } from 'vitest';
import type { NavGrid } from '@pixel-hotel/shared';
import { dogRestPath, REST_KEEP_PX } from './dogRest.ts';

const room = (): NavGrid => ({ cols: 8, rows: 6, cell: 32, blocked: Array.from({ length: 48 }, () => false) });

describe('where your dog rests in the tavern', () => {
  it('lies by the fire, clear of the rug, the seats and the door', () => {
    const fire = { x: 16, y: 80 };
    const keep = [{ x: 48, y: 80 }, { x: 128, y: 176 }];
    const end = dogRestPath(room(), { x: 200, y: 150 }, fire, keep)!.at(-1)!;
    for (const k of keep) expect(Math.hypot(end.x - k.x, end.y - k.y)).toBeGreaterThanOrEqual(REST_KEEP_PX);
    expect(Math.hypot(end.x - fire.x, end.y - fire.y)).toBeLessThan(80);
  });
  it('never picks a cell it cannot walk to; a full room gives none', () => {
    const g = room();
    for (let r = 0; r < 6; r++) g.blocked[r * 8 + 3] = true; // a wall between the dog and the fire
    const end = dogRestPath(g, { x: 200, y: 150 }, { x: 16, y: 80 }, [])!.at(-1)!;
    expect(end.x).toBeGreaterThan(128);
    expect(dogRestPath({ ...g, blocked: g.blocked.map(() => true) }, { x: 200, y: 150 }, { x: 16, y: 80 }, [])).toBeNull();
  });
});
