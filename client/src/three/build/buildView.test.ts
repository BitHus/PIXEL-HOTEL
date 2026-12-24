import { describe, expect, it } from 'vitest';
import { dragMoves, EDGE, EDGE_PX_S, edgeScroll, HOLD_GRAB_MS, keepPiece, keepRoom, KEY_PX_S, viewKeysScroll } from './buildView.ts';

describe('one finger in build mode: the view or the piece', () => {
  it('a quick finger drag that starts on furniture moves the view', () => expect(dragMoves({ on: 'piece', mouse: false, restedMs: 80 })).toBe('view'));
  it('hold first, then drag: the piece comes along', () => expect(dragMoves({ on: 'piece', mouse: false, restedMs: HOLD_GRAB_MS })).toBe('piece'));
  it('the ghost and the selected piece follow the finger at once', () => {
    expect(dragMoves({ on: 'ghost', mouse: false, restedMs: 0 })).toBe('piece');
    expect(dragMoves({ on: 'selected', mouse: false, restedMs: 0 })).toBe('piece');
  });
  it('a mouse still drags any piece at once', () => expect(dragMoves({ on: 'piece', mouse: true, restedMs: 0 })).toBe('piece'));
});

describe('a piece at the screen edge scrolls the view', () => {
  const mid = { x: 180, y: 400 };
  it('nothing in the middle', () => expect(edgeScroll(mid, { x: 200, y: 420 }, 360, 780)).toEqual({ x: 0, y: 0 }));
  it('right edge: the floor moves left, faster nearer the edge; the other sides mirror it', () => {
    const near = edgeScroll(mid, { x: 360 - EDGE.right / 2, y: 400 }, 360, 780);
    expect(near.x).toBeCloseTo(-EDGE_PX_S / 2);
    expect(near.y).toBeCloseTo(0);
    expect(edgeScroll(mid, { x: 400, y: 400 }, 360, 780).x).toBe(-EDGE_PX_S);
    expect(edgeScroll(mid, { x: 0, y: 400 }, 360, 780).x).toBe(EDGE_PX_S);
    expect(edgeScroll(mid, { x: 180, y: 0 }, 360, 780).y).toBe(EDGE_PX_S);
    expect(edgeScroll(mid, { x: 180, y: 780 }, 360, 780).y).toBe(-EDGE_PX_S);
  });
  it('a piece picked up beside the edge waits until the finger goes further that way', () => {
    expect(edgeScroll({ x: 340, y: 400 }, { x: 345, y: 390 }, 360, 780).x).toBe(0);
    expect(edgeScroll({ x: 340, y: 400 }, { x: 330, y: 390 }, 360, 780).x).toBe(0);
    expect(edgeScroll({ x: 340, y: 400 }, { x: 356, y: 390 }, 360, 780).x).toBeLessThan(0);
  });
});

describe('the scroll never loses the piece', () => {
  it('goes on while the piece is in view, stops before it leaves on the far side', () => {
    expect(keepPiece({ x: -300, y: 0 }, { x: 200, y: 400 }, 360, 780)).toEqual({ x: -300, y: 0 });
    expect(keepPiece({ x: -300, y: 0 }, { x: 40, y: 400 }, 360, 780).x).toBe(0);
    expect(keepPiece({ x: 300, y: 0 }, { x: 40, y: 400 }, 360, 780).x).toBe(300);
    expect(keepPiece({ x: 0, y: 200 }, { x: 180, y: 700 }, 360, 780).y).toBe(0);
  });
});

describe('the scroll stops where the room ends (24 Dec: it ran off the tavern into the village)', () => {
  const room = (right: number) => (p: { x: number; y: number }): boolean => p.x < right && p.y > 100;
  it('goes on while there is room past the finger, stops at its edge', () => {
    expect(keepRoom({ x: -200, y: 0 }, { x: 350, y: 400 }, room(500))).toEqual({ x: -200, y: 0 });
    expect(keepRoom({ x: -200, y: 0 }, { x: 350, y: 400 }, room(360)).x).toBe(0);
  });
  it('each axis on its own', () => expect(keepRoom({ x: -200, y: 200 }, { x: 350, y: 110 }, room(500))).toEqual({ x: -200, y: 0 }));
  it('is gentle: at most two thirds of a phone width a second', () => expect(EDGE_PX_S).toBeLessThanOrEqual(240));
});

describe('WASD in build mode', () => {
  const run = (dt: number, n: number, dir: { x: number; y: number }, from = { x: 0, y: 0 }): { x: number; y: number } => {
    let v = from;
    for (let i = 0; i < n; i++) v = viewKeysScroll(v, dir, dt);
    return v;
  };
  it('D looks right (the floor moves left), the same at 30 and 120 fps', () => {
    expect(run(1 / 60, 60, { x: 1, y: 0 }).x).toBeCloseTo(-KEY_PX_S, 0);
    expect(run(1 / 30, 3, { x: 1, y: 0 }).x).toBeCloseTo(run(1 / 120, 12, { x: 1, y: 0 }).x, 3);
  });
  it('letting go comes to rest', () => expect(run(1 / 60, 60, { x: 0, y: 0 }, { x: -KEY_PX_S, y: 0 }).x).toBe(0));
});
