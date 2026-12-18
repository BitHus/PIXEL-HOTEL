// TAVERN CLUTTER 18 DEC: the timber frame's sconces and braces never sit on a window, a lantern or a door; the bread oven gives way.
import { createNewPlayer, DEFAULT_NEW_PLAYER, kitchenRoomRect, OVEN_Z0, OVEN_Z1, shapesFor, wallPieces, type Room } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { kitchenLayout } from './kitchenShell.ts';
import { BRACE_HALF, BRACE_MID, braceFits, sconceFits, wallPoint, wallThings } from './wallClutter.ts';

const DIR: Record<string, [number, number]> = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };

function tavernOf(shape: string): Room {
  const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: shape }, 0);
  return s.rooms.find((r) => r.id === s.tavern.roomId)!;
}

describe('wall dressing keeps clear (wallClutter)', () => {
  for (const shape of shapesFor('shop').map((s) => s.id)) {
    it(`${shape}: no kept sconce within reach of a window, lantern or door; no kept brace through a lantern or door`, () => {
      const room = tavernOf(shape);
      const things = wallThings(room);
      expect(things.some((t) => t.kind === 'window')).toBe(true);
      for (const p of wallPieces(room)) {
        const [nx, nz] = DIR[p.side]!;
        const x = p.c + 0.5 + nx * 0.5;
        const z = p.r + 0.5 + nz * 0.5;
        const post = wallPoint(x, z, nx, nz, -0.5);
        const mid = wallPoint(x, z, nx, nz, BRACE_MID);
        const line = (t: { x: number; z: number }, q: { x: number; z: number }) => (nx !== 0 ? Math.abs(t.x - q.x) < 0.05 ? Math.abs(t.z - q.z) : Infinity : Math.abs(t.z - q.z) < 0.05 ? Math.abs(t.x - q.x) : Infinity);
        if (sconceFits(things, x, z, nx, nz)) for (const t of things) expect(line(t, post), `${p.side} ${p.c},${p.r} sconce by ${t.kind}`).toBeGreaterThanOrEqual(t.half);
        if (braceFits(things, x, z, nx, nz)) for (const t of things.filter((q) => q.kind !== 'window')) expect(line(t, mid)).toBeGreaterThanOrEqual(t.half + BRACE_HALF);
      }
    });
  }
  it('the start tavern: a post right beside a window loses its sconce, the suite lantern drops the brace it hung in', () => {
    const room = tavernOf('square_shop');
    const things = wallThings(room);
    const win = things.find((t) => t.kind === 'window' && t.x === 0)!;
    // The west wall (outward normal -1, 0): the piece below the window has its post on the window's edge.
    expect(sconceFits(things, 0, win.z + 1, -1, 0)).toBe(false);
    const lantern = things.find((t) => t.kind === 'lantern')!;
    expect(lantern).toBeDefined();
    const hit = [-1, 0, 1, 2].map((k) => lantern.z - 0.5 + k).some((zc) => !braceFits(things, 0, Math.floor(zc) + 0.5, -1, 0));
    expect(hit).toBe(true);
  });
});

describe('the bread oven gives way (kitchenLayout)', () => {
  const room = tavernOf('square_shop');
  const k = kitchenRoomRect(room)!;
  const a = { x0: k.x / 32, z0: k.y / 32, x1: (k.x + k.w) / 32, z1: (k.y + k.h) / 32 };
  it('stands when nothing is against its stretch of the west wall', () => {
    expect(kitchenLayout(a, []).oven).not.toBe(false);
    expect(kitchenLayout(a, [], [], [[a.z0 + 2, a.z0 + 4]]).oven).not.toBe(false);
  });
  it('is not built while a piece stands in front of it', () => {
    expect(kitchenLayout(a, [], [], [[a.z0, a.z0 + 1]]).oven).toBe(false);
    expect(kitchenLayout(a, [], [], [[a.z0 + OVEN_Z1 - 0.1, a.z0 + 3]]).oven).toBe(false);
    expect(kitchenLayout(a, [], [], [[a.z0 + OVEN_Z0 - 0.5, a.z0 + OVEN_Z0]]).oven).not.toBe(false);
  });
});
