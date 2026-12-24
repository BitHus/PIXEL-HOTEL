import { describe, expect, it } from 'vitest';
import {
  clampPan,
  FREE_LOOK_IDLE_MS,
  FREE_LOOK_OFF,
  FREE_LOOK_WALK_U,
  freeLookPan,
  freeLookStep,
  MID_PAN_START,
  midPanStep,
  midpoint,
  PAN_MARGIN,
  TWO_FINGER_PAN_START_PX,
} from './freeLook.ts';

const at = (x: number, z: number) => ({ x, z });
const frame = (now: number, extra: Partial<Parameters<typeof freeLookStep>[1]> = {}) => ({ now, avatar: at(5, 5), dragging: false, hold: false, acted: false, ...extra });

describe('free look: pan clamp (you can never lose the room)', () => {
  it('inside the room nothing changes', () => expect(clampPan(at(3, 4), 10, 8)).toEqual(at(3, 4)));
  it('a view that already stands farther out is not pulled in with a jump, it only goes no farther', () => {
    expect(clampPan(at(12, 4), 10, 8, 0, at(11.5, 4))).toEqual(at(11.5, 4));
    expect(clampPan(at(11, 4), 10, 8, 0, at(11.5, 4))).toEqual(at(11, 4));
  });
  it('past an edge it stops PAN_MARGIN outside the room', () => {
    expect(clampPan(at(-50, 99), 10, 8)).toEqual(at(-PAN_MARGIN, 8 + PAN_MARGIN));
    expect(clampPan(at(12.5, -2.5), 10, 8, 1)).toEqual(at(11, -1));
  });
});

describe('free look: two-finger pan (gesture arbitration)', () => {
  it('a pure pinch or twist (midpoint jitter under the dead zone) never pans', () => {
    let s = MID_PAN_START;
    for (const d of [3, -2, 4, -3, 2]) {
      const r = midPanStep(s, d, -d);
      expect(r.dx).toBe(0);
      expect(r.dy).toBe(0);
      s = r.state;
    }
    expect(s.engaged).toBe(false);
  });
  it('past the dead zone it engages without a jump, then every move passes in full', () => {
    const a = midPanStep(MID_PAN_START, TWO_FINGER_PAN_START_PX + 4, 0);
    expect(a.state.engaged).toBe(true);
    expect(a.dx).toBeCloseTo(4);
    const b = midPanStep(a.state, -7, 3);
    expect([b.dx, b.dy]).toEqual([-7, 3]);
  });
  it('midpoint of two fingers', () => expect(midpoint({ x: 0, y: 10 }, { x: 20, y: 30 })).toEqual({ x: 10, y: 20 }));
});

describe('free look: re-centre rule', () => {
  it('off = nothing to do', () => expect(freeLookStep(FREE_LOOK_OFF, frame(9999)).recentre).toBe(false));
  it('a pan starts it and anchors the avatar; another pan keeps the first anchor', () => {
    const a = freeLookPan(FREE_LOOK_OFF, 100, at(5, 5));
    expect(a).toEqual({ on: true, lastPanAt: 100, anchor: at(5, 5) });
    expect(freeLookPan(a, 300, at(5.2, 5)).anchor).toEqual(at(5, 5));
  });
  it('stays while idle less than FREE_LOOK_IDLE_MS, eases back after it', () => {
    const s = freeLookPan(FREE_LOOK_OFF, 1000, at(5, 5));
    expect(freeLookStep(s, frame(1000 + FREE_LOOK_IDLE_MS - 1)).recentre).toBe(false);
    const r = freeLookStep(s, frame(1000 + FREE_LOOK_IDLE_MS));
    expect(r.recentre).toBe(true);
    expect(r.state.on).toBe(false);
  });
  it('never re-centres on idle under a dragging finger or in build / paint mode', () => {
    const s = freeLookPan(FREE_LOOK_OFF, 0, at(5, 5));
    expect(freeLookStep(s, frame(60000, { dragging: true })).recentre).toBe(false);
    expect(freeLookStep(s, frame(60000, { hold: true })).recentre).toBe(false);
  });
  it('building: a walk that was still going never pulls the view back, and the idle time starts when build mode ends', () => {
    let s = freeLookPan(FREE_LOOK_OFF, 0, at(5, 5));
    const b = freeLookStep(s, frame(60000, { hold: true, avatar: at(9, 5) }));
    expect(b.recentre).toBe(false);
    s = b.state;
    expect(freeLookStep(s, frame(60016, { avatar: at(9, 5) })).recentre).toBe(false);
    expect(freeLookStep(s, frame(60100, { avatar: at(9 + FREE_LOOK_WALK_U * 1.1, 5) })).recentre).toBe(true);
    expect(freeLookStep(s, frame(60000 + FREE_LOOK_IDLE_MS, { avatar: at(9, 5) })).recentre).toBe(true);
  });
  it('acting (tap to walk, use, sit, serve) eases back at once', () => {
    const s = freeLookPan(FREE_LOOK_OFF, 0, at(5, 5));
    expect(freeLookStep(s, frame(10, { acted: true })).recentre).toBe(true);
  });
  it('the avatar walking past FREE_LOOK_WALK_U eases back; a small shuffle does not', () => {
    const s = freeLookPan(FREE_LOOK_OFF, 0, at(5, 5));
    expect(freeLookStep(s, frame(10, { avatar: at(5 + FREE_LOOK_WALK_U * 0.8, 5) })).recentre).toBe(false);
    expect(freeLookStep(s, frame(10, { avatar: at(5, 5 + FREE_LOOK_WALK_U * 1.1) })).recentre).toBe(true);
  });
  it('a look begun without an avatar anchors on the first known one', () => {
    const s = freeLookPan(FREE_LOOK_OFF, 0, null);
    const r = freeLookStep(s, frame(10));
    expect(r.state.anchor).toEqual(at(5, 5));
  });
});
