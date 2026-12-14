import { describe, expect, it } from 'vitest';
import { createNewPlayer, DOOR_LEAN_MS, doorY, doorX, doorZoneRect } from '@pixel-hotel/shared';
import { createDoorWatch, doorIntentFresh, doorStep, leansOut, matMiddle, OUT_DOWN, OUT_UP, setDoorSteer, tapsDoorway, type DoorHere, type DoorIntentState } from './doorIntent.ts';

const frame = (key: string | null, o: { walking?: boolean; leaning?: boolean; dtMs?: number } = {}) => ({ key, walking: o.walking ?? false, leaning: o.leaning ?? false, dtMs: o.dtMs ?? 16 });

/** Runs frames through the pure step; returns how often it went and whether the last frame offered the button. */
function run(frames: ReturnType<typeof frame>[], s: DoorIntentState = doorIntentFresh()) {
  let go = 0;
  let offer = false;
  for (const f of frames) {
    const st = doorStep(s, f);
    s = st.s;
    if (st.go) go++;
    offer = st.offer;
  }
  return { go, offer, s };
}

describe('door intent: walking alone never goes (owner 14 Dec)', () => {
  it('a walk that crosses the mat, or ends on it, never goes', () => {
    expect(run([frame(null), frame('d', { walking: true }), frame('d', { walking: true }), frame(null, { walking: true })]).go).toBe(0);
    const ended = run([frame(null), frame('d', { walking: true }), frame('d'), frame('d'), frame('d')]);
    expect(ended.go).toBe(0);
    // ...it offers the door button instead, once standing still on it.
    expect(ended.offer).toBe(true);
  });
  it('no button while walking over the mat, nor on arrival onto it (a room switch)', () => {
    expect(run([frame(null), frame('d', { walking: true })]).offer).toBe(false);
    expect(run([frame('d'), frame('d')]).offer).toBe(false);
    // ...after stepping off once and back, it shows.
    expect(run([frame('d'), frame(null), frame('d')]).offer).toBe(true);
  });
  it('the stick pushed out through the door for DOOR_LEAN_MS goes once; a short push does not', () => {
    const n = Math.ceil(DOOR_LEAN_MS / 16) + 1;
    const push = Array.from({ length: n }, () => frame('d', { leaning: true, walking: true }));
    expect(run([frame(null), ...push]).go).toBe(1);
    // A held push goes once; it needs letting go before it can go again.
    expect(run([frame(null), ...push, ...push]).go).toBe(1);
    expect(run([frame(null), ...push, frame('d'), ...push]).go).toBe(2);
    const short = Array.from({ length: Math.floor(DOOR_LEAN_MS / 16) - 2 }, () => frame('d', { leaning: true }));
    expect(run([frame(null), ...short, frame('d'), ...short]).go).toBe(0);
    // A push works on arrival too (a deliberate push back out), but never off the mat.
    expect(run(push).go).toBe(1);
    expect(run(Array.from({ length: n }, () => frame(null, { leaning: true }))).go).toBe(0);
  });
  it('a push that started on one door does not carry over to the next', () => {
    const half = Array.from({ length: Math.ceil(DOOR_LEAN_MS / 32) }, () => frame('a', { leaning: true }));
    const halfB = Array.from({ length: Math.ceil(DOOR_LEAN_MS / 32) - 1 }, () => frame('b', { leaning: true }));
    expect(run([...half, ...halfB]).go).toBe(0);
  });
  it('leansOut: only a push close to straight out', () => {
    expect(leansOut({ x: 0, y: 1 }, OUT_DOWN)).toBe(true);
    expect(leansOut({ x: 0.5, y: 1 }, OUT_DOWN)).toBe(true);
    expect(leansOut({ x: 1, y: 0.3 }, OUT_DOWN)).toBe(false); // sideways across the mat
    expect(leansOut({ x: 0, y: -1 }, OUT_DOWN)).toBe(false); // back into the room
    expect(leansOut({ x: 0, y: -1 }, OUT_UP)).toBe(true);
    expect(leansOut(null, OUT_DOWN)).toBe(false);
    expect(leansOut({ x: 0, y: 0 }, OUT_DOWN)).toBe(false);
  });
});

describe('door intent: taps on the doorway and the watch', () => {
  const room = createNewPlayer().rooms.find((r) => r.kind === 'shop')!;
  it('the doorway past the mat is the door itself; the mat and the floor are not', () => {
    const x = doorX(room);
    const y = doorY(room);
    expect(tapsDoorway(room, { x, y: y + 20 })).toBe(true);
    expect(tapsDoorway(room, matMiddle(room))).toBe(false);
    expect(tapsDoorway(room, { x, y: y - 100 })).toBe(false);
    expect(tapsDoorway(room, { x: x + 200, y: y + 20 })).toBe(false);
    const z = doorZoneRect(room);
    expect(matMiddle(room)).toEqual({ x: z.x + z.w / 2, y: z.y + z.h / 2 });
  });
  it('the watch goes on a held push and never on standing; inactive never goes', () => {
    let went = 0;
    const d: DoorHere = { key: 'd', out: OUT_DOWN, label: 'Out', go: () => void went++ };
    const w = createDoorWatch();
    w.frame(null, false, 0.016);
    for (let i = 0; i < 60; i++) w.frame(d, false, 0.016);
    expect(went).toBe(0);
    setDoorSteer({ x: 0, y: 1 });
    for (let i = 0; i < 60; i++) w.frame(d, false, 0.016, false);
    expect(went).toBe(0);
    for (let i = 0; i < 60; i++) w.frame(d, false, 0.016);
    expect(went).toBe(1);
    setDoorSteer(null);
  });
});
