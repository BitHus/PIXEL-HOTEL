import { describe, expect, it } from 'vitest';
import { createNewPlayer, doorX, doorY, doorZoneRect, type Point } from '@pixel-hotel/shared';
import { setDoorSteer } from './doorIntent.ts';
import { withFrontDoor } from './tavernFrontDoor.ts';

const room = createNewPlayer().rooms.find((r) => r.kind === 'shop')!;
const z = doorZoneRect(room);
const onDoor = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
const inside = { x: z.x + z.w / 2, y: z.y - 96 };
const doorway = { x: doorX(room), y: doorY(room) + 24 };

function rig(active = true, walking = () => false) {
  let pos = { ...inside };
  let left = 0;
  let walkedTo: Point | null = null;
  const inner = { tap: () => false, update: () => undefined, enter: () => undefined };
  const p = withFrontDoor(inner, {
    room: () => room,
    me: () => pos,
    walking,
    active: () => active,
    leave: () => void left++,
    walkTo: (to, then) => {
      walkedTo = to;
      pos = { ...to };
      then();
    },
  });
  return { p, move: (q: Point) => (pos = { ...q }), left: () => left, walkedTo: () => walkedTo };
}

const frames = (r: ReturnType<typeof rig>, n: number) => {
  for (let i = 0; i < n; i++) r.p.update(0.016, 0, 0);
};

describe('tavern front door: only when meant (owner 14 Dec, T14-1)', () => {
  it('stepping onto the mat and standing there stays inside', () => {
    const r = rig();
    frames(r, 1);
    r.move(onDoor);
    frames(r, 120);
    expect(r.left()).toBe(0);
  });
  it('a walk that crosses the mat or ends on it stays inside', () => {
    let walking = true;
    const r = rig(true, () => walking);
    r.move(onDoor);
    frames(r, 3);
    r.move(inside);
    walking = false;
    frames(r, 3);
    walking = true;
    r.move(onDoor);
    frames(r, 3);
    walking = false;
    frames(r, 30);
    expect(r.left()).toBe(0);
  });
  it('a floor tap on the mat only walks (the router); a second tap while standing on it steps out', () => {
    const r = rig();
    expect(r.p.tap({} as never, onDoor)).toBe(false);
    expect(r.left()).toBe(0);
    r.move(onDoor);
    expect(r.p.tap({} as never, onDoor)).toBe(true);
    expect(r.left()).toBe(1);
  });
  it('a tap on the doorway itself walks onto the mat and steps out', () => {
    const r = rig();
    expect(r.p.tap({} as never, doorway)).toBe(true);
    expect(r.walkedTo()).toEqual(onDoor);
    expect(r.left()).toBe(1);
  });
  it('the stick pushed out through the door steps out; pushed sideways it does not', () => {
    const r = rig();
    frames(r, 1);
    r.move(onDoor);
    setDoorSteer({ x: 1, y: 0 });
    frames(r, 60);
    expect(r.left()).toBe(0);
    setDoorSteer({ x: 0, y: 1 });
    frames(r, 60);
    expect(r.left()).toBe(1);
    setDoorSteer(null);
  });
  it('switched off (build mode, a panel, square off): no tap, no push', () => {
    const off = rig(false);
    off.move(onDoor);
    expect(off.p.tap({} as never, onDoor)).toBe(false);
    expect(off.p.tap({} as never, doorway)).toBe(false);
    setDoorSteer({ x: 0, y: 1 });
    frames(off, 60);
    setDoorSteer(null);
    expect(off.left()).toBe(0);
  });
});
