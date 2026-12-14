import { describe, expect, it } from 'vitest';
import { createNewPlayer, doorZoneRect } from '@pixel-hotel/shared';
import { frontDoorLeaves, withFrontDoor } from './tavernFrontDoor.ts';

const room = createNewPlayer().rooms.find((r) => r.kind === 'shop')!;
const z = doorZoneRect(room);
const onDoor = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
const inside = { x: z.x + z.w / 2, y: z.y - 96 };

function rig(active = true, walking = () => false) {
  let pos = { ...inside };
  let left = 0;
  const inner = { tap: () => false, update: () => undefined, enter: () => undefined };
  const p = withFrontDoor(inner, { room: () => room, me: () => pos, walking, active: () => active, leave: () => void left++ });
  return { p, move: (q: { x: number; y: number }) => (pos = { ...q }), left: () => left };
}

describe('tavern front door (cold reader round 3)', () => {
  it('stepping onto the door zone from inside leaves once', () => {
    const r = rig();
    r.p.update(0.016, 0, 0);
    r.move(onDoor);
    r.p.update(0.016, 0, 0);
    r.p.update(0.016, 0, 0);
    expect(r.left()).toBe(1);
  });
  it('a walk that only crosses the door zone stays inside; one that ends there leaves (T14-1)', () => {
    let walking = true;
    const r = rig(true, () => walking);
    r.move(onDoor);
    r.p.update(0.016, 0, 0);
    r.move(inside);
    walking = false;
    r.p.update(0.016, 0, 0);
    expect(r.left()).toBe(0);
    walking = true;
    r.move(onDoor);
    r.p.update(0.016, 0, 0);
    walking = false;
    r.p.update(0.016, 0, 0);
    expect(r.left()).toBe(1);
  });
  it('arriving ON the door (room switch, load) never leaves by itself', () => {
    const r = rig();
    r.move(onDoor);
    r.p.enter?.(room);
    r.p.update(0.016, 0, 0);
    expect(r.left()).toBe(0);
  });
  it('a tap on the door while standing on it leaves; switched off (build mode, square off) never', () => {
    const r = rig();
    r.move(onDoor);
    r.p.enter?.(room);
    expect(r.p.tap({} as never, onDoor)).toBe(true);
    expect(r.left()).toBe(1);
    const off = rig(false);
    off.p.update(0.016, 0, 0);
    off.move(onDoor);
    off.p.update(0.016, 0, 0);
    expect(off.left()).toBe(0);
    expect(frontDoorLeaves(false, true, false)).toBe(false);
  });
});
