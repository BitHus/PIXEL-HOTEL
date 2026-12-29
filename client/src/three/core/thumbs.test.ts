import { describe, expect, it } from 'vitest';
import { thumbHint, initThumbs, type ThumbCtx, type ThumbEffect, type ThumbEvent, type ThumbOver, type ThumbPointerEvent, actsAtPress, runTapRoute, thumbStep, zoneOf } from './thumbs.ts';

// Phone portrait 360 x 780: move zone = x < 144 and y > 429 (outside the 16 px edge guard); act zone e.g. (280, 600).
const CTX: ThumbCtx = { w: 360, h: 780, hand: 'right', style: 'thumbs', place: 'run', safe: { top: 0, right: 0, bottom: 0, left: 0 }, topBar: 56 };
const MOVE = { x: 80, y: 650 };
const ACT = { x: 280, y: 600 };

type P = Partial<Omit<ThumbPointerEvent, 'kind'>>;
const down = (id: number, at: { x: number; y: number }, t: number, over: ThumbOver = 'floor', inReach = true, extra: P = {}): ThumbEvent => ({
  kind: 'down',
  id,
  x: at.x,
  y: at.y,
  t,
  pointerType: 'touch',
  width: 20,
  over,
  inReach,
  ...extra,
});
const move = (id: number, at: { x: number; y: number }, t: number, extra: P = {}): ThumbEvent => ({ kind: 'move', id, x: at.x, y: at.y, t, pointerType: 'touch', ...extra });
const up = (id: number, at: { x: number; y: number }, t: number): ThumbEvent => ({ kind: 'up', id, x: at.x, y: at.y, t, pointerType: 'touch' });
const tick = (t: number): ThumbEvent => ({ kind: 'tick', t });

function run(seq: ThumbEvent[], ctx: ThumbCtx = CTX): ThumbEffect[] {
  let s = initThumbs();
  const all: ThumbEffect[] = [];
  for (const ev of seq) {
    const r = thumbStep(s, ev, ctx);
    s = r.state;
    all.push(...r.effects);
  }
  return all;
}
const kinds = (fx: ThumbEffect[]): string[] => fx.map((e) => ('phase' in e ? `${e.kind}:${e.phase}` : e.kind));
const has = (fx: ThumbEffect[], k: string): boolean => kinds(fx).some((x) => x === k || x.startsWith(`${k}:`));
const STICKY = ['stickShow', 'stick', 'stickHide'];

describe('thumbs zones', () => {
  it('move zone = left 40%, portrait lower 45%, top bar is the HUD', () => {
    expect(zoneOf(80, 650, CTX)).toBe('move');
    expect(zoneOf(80, 300, CTX)).toBe('act');
    expect(zoneOf(200, 650, CTX)).toBe('act');
    expect(zoneOf(80, 30, CTX)).toBe('top');
  });
  it('landscape: the zone is full height under the top bar', () => {
    const wide = { ...CTX, w: 780, h: 360 };
    expect(zoneOf(100, 80, wide)).toBe('move');
    expect(zoneOf(400, 300, wide)).toBe('act');
  });
  it('edge guard: 16 px + safe left; bottom safe + 8', () => {
    expect(zoneOf(10, 650, CTX)).toBe('act');
    expect(zoneOf(17, 650, CTX)).toBe('move');
    const notch = { ...CTX, safe: { top: 0, right: 0, bottom: 34, left: 20 } };
    expect(zoneOf(30, 650, notch)).toBe('act');
    expect(zoneOf(40, 650, notch)).toBe('move');
    expect(zoneOf(80, 740, notch)).toBe('act');
    expect(zoneOf(80, 730, notch)).toBe('move');
  });
});

describe('thumbs: the 15 unit acceptance cases (PLAN-PHONE-CONTROLS-RUNS T1)', () => {
  it('1. drag 30 px in the move zone = stick, no act and no walk', () => {
    const fx = run([down(1, MOVE, 0), move(1, { x: 95, y: 650 }, 30), move(1, { x: 110, y: 650 }, 60), up(1, { x: 110, y: 650 }, 90)]);
    expect(has(fx, 'stickShow')).toBe(true);
    const push = fx.filter((e) => e.kind === 'stick').at(-1);
    expect(push && push.kind === 'stick' && push.m > 0 && push.x > 0).toBe(true);
    expect(has(fx, 'stickHide')).toBe(true);
    for (const k of ['act', 'walk', 'walkUse', 'ping', 'tap']) expect(has(fx, k)).toBe(false);
  });

  it('2. a 100 ms tap on a block (move zone) = one act, the stick never shows', () => {
    const fx = run([down(1, MOVE, 0, 'block'), tick(50), tick(99), up(1, MOVE, 100)]);
    expect(kinds(fx)).toEqual(['act:down', 'act:up']);
  });

  it('3. the same tap on the floor = a ping only', () => {
    const fx = run([down(1, MOVE, 0, 'floor'), tick(50), up(1, MOVE, 100)]);
    expect(kinds(fx)).toEqual(['ping']);
  });

  it('4. a still hold of 150 ms in the move zone shows the stick; no act at release', () => {
    const fx = run([down(1, MOVE, 0, 'block'), tick(119), tick(121), up(1, MOVE, 150)]);
    expect(kinds(fx)).toEqual(['stickShow', 'stickHide']);
  });

  it('5. act-zone press on a block in reach = act at down, the hold repeats', () => {
    const fx = run([down(1, ACT, 0, 'block'), tick(100), tick(250), tick(400), tick(500), up(1, ACT, 520)]);
    expect(kinds(fx)).toEqual(['act:down', 'act:repeat', 'act:repeat', 'act:up']);
    expect(fx[0]).toMatchObject({ kind: 'act', over: 'block', x: ACT.x, y: ACT.y });
  });

  it('6. a hold on the floor in the act zone never walks', () => {
    const fx = run([down(1, ACT, 0, 'floor'), tick(300), tick(600), move(1, { x: 300, y: 620 }, 700), up(1, { x: 300, y: 620 }, 900)]);
    expect(fx).toEqual([]);
  });

  it('7. stick held + an act-zone tap 50 ms later = both, no pinch', () => {
    const fx = run([
      down(1, MOVE, 0),
      move(1, { x: 110, y: 650 }, 20),
      down(2, ACT, 50, 'enemy'),
      up(2, ACT, 120),
      move(1, { x: 120, y: 650 }, 140),
      up(1, { x: 120, y: 650 }, 200),
    ]);
    expect(has(fx, 'stickShow')).toBe(true);
    expect(kinds(fx).filter((k) => k.startsWith('act'))).toEqual(['act:down', 'act:up']);
    expect(has(fx, 'pinch')).toBe(false);
    expect(has(fx, 'twist')).toBe(false);
  });

  it('8. two act-zone fingers within 180 ms = pinch, no act', () => {
    const fx = run([
      down(1, ACT, 0, 'floor'),
      down(2, { x: 300, y: 400 }, 100, 'chest'),
      move(2, { x: 300, y: 350 }, 150),
      move(1, { x: 260, y: 640 }, 170),
      up(1, { x: 260, y: 640 }, 250),
      up(2, { x: 300, y: 350 }, 260),
    ]);
    expect(kinds(fx)[0]).toBe('pinch:start');
    expect(has(fx, 'pinch:move')).toBe(true);
    expect(fx.filter((e) => e.kind === 'pinch' && e.phase === 'end')).toHaveLength(1);
    for (const k of ['act', 'ping', 'walkUse', 'tap', 'far']) expect(has(fx, k)).toBe(false);
  });

  it('8b. a second finger after 180 ms is its own finger (no pinch)', () => {
    const fx = run([down(1, ACT, 0, 'floor'), down(2, { x: 300, y: 400 }, 200, 'enemy'), up(2, { x: 300, y: 400 }, 260)]);
    expect(has(fx, 'pinch')).toBe(false);
    expect(kinds(fx)).toEqual(['act:down', 'act:up']);
  });

  it('8c. a press hit that a pinch takes over ends its hold (act up, no more repeats)', () => {
    const fx = run([down(1, ACT, 0, 'block'), down(2, { x: 300, y: 400 }, 60), tick(400), up(1, ACT, 500)]);
    expect(kinds(fx)).toEqual(['act:down', 'act:up', 'pinch:start', 'pinch:end']);
  });

  it('9. walk-and-use on a far chest is cancelled by a stick push', () => {
    const fx = run([down(1, ACT, 0, 'chest', false), up(1, ACT, 80), down(2, MOVE, 500), move(2, { x: 120, y: 650 }, 530)]);
    expect(kinds(fx)).toEqual(['walkUse', 'stickShow', 'stick', 'walkUseCancel']);
  });

  it('9b. far enemies and blocks never walk: far at press', () => {
    const fx = run([down(1, ACT, 0, 'enemy', false), up(1, ACT, 80), down(2, ACT, 200, 'block', false), tick(500), up(2, ACT, 600)]);
    expect(kinds(fx)).toEqual(['far', 'far']);
  });

  it('10. fishing: a down anywhere = the reel, the stick is never taken', () => {
    const ctx = { ...CTX, place: 'fishing' as const };
    const fx = run([down(1, MOVE, 0), move(1, { x: 130, y: 650 }, 50), tick(300), down(2, ACT, 320), up(1, MOVE, 400), up(2, ACT, 500)], ctx);
    expect(kinds(fx)).toEqual(['reel:down', 'reel:up']);
  });

  it('10b. a finger still down when the reel ends never becomes the stick', () => {
    let s = initThumbs();
    const fish = { ...CTX, place: 'fishing' as const };
    s = thumbStep(s, down(1, MOVE, 0), fish).state;
    const after = [move(1, { x: 130, y: 650 }, 400), tick(500), up(1, { x: 130, y: 650 }, 600)].flatMap((ev) => {
      const r = thumbStep(s, ev, CTX);
      s = r.state;
      return r.effects;
    });
    expect(after).toEqual([]);
  });

  it('11. a touch at x = 10 px is not the stick', () => {
    const fx = run([down(1, { x: 10, y: 650 }, 0), move(1, { x: 40, y: 650 }, 30), tick(300), up(1, { x: 40, y: 650 }, 400)]);
    for (const k of STICKY) expect(has(fx, k)).toBe(false);
  });

  it('12. a contact 80 px wide (palm) is ignored', () => {
    const fx = run([down(1, ACT, 0, 'block', true, { width: 80 }), tick(300), up(1, ACT, 400), down(2, MOVE, 500, 'floor', true, { width: 80 }), move(2, { x: 130, y: 650 }, 550)]);
    expect(fx).toEqual([]);
  });

  it('12b. a third finger is ignored', () => {
    const fx = run([down(1, MOVE, 0), move(1, { x: 110, y: 650 }, 20), down(2, ACT, 300, 'floor'), down(3, { x: 300, y: 300 }, 320, 'enemy'), up(3, { x: 300, y: 300 }, 360)]);
    expect(has(fx, 'act')).toBe(false);
    expect(has(fx, 'far')).toBe(false);
  });

  it('13. left-handed: the move zone is mirrored to the right', () => {
    const left = { ...CTX, hand: 'left' as const };
    expect(zoneOf(280, 650, left)).toBe('move');
    expect(zoneOf(80, 650, left)).toBe('act');
    expect(zoneOf(350, 650, left)).toBe('act'); // edge guard on the right edge now
    const fx = run([down(1, { x: 280, y: 650 }, 0), move(1, { x: 250, y: 650 }, 30), up(1, { x: 250, y: 650 }, 60)], left);
    expect(kinds(fx)).toEqual(['stickShow', 'stick', 'stickHide']);
    const s = fx.find((e) => e.kind === 'stick');
    expect(s && s.kind === 'stick' && s.x < 0).toBe(true);
    const fx2 = run([down(1, { x: 80, y: 650 }, 0, 'block'), up(1, { x: 80, y: 650 }, 80)], left);
    expect(kinds(fx2)).toEqual(['act:down', 'act:up']);
  });

  it('14. mouse on the floor = walk-steer as today (tap on a quick click)', () => {
    const m = { pointerType: 'mouse' as const };
    const fx = run([
      down(1, MOVE, 0, 'floor', true, m),
      tick(200),
      tick(300),
      move(1, { x: 120, y: 660 }, 400, m),
      { kind: 'up', id: 1, x: 120, y: 660, t: 500, pointerType: 'mouse' },
    ]);
    expect(kinds(fx)).toEqual(['walk:start', 'walk:steer', 'walk:end']);
    for (const k of STICKY) expect(has(fx, k)).toBe(false);
    const click = run([down(1, ACT, 0, 'floor', true, m), { kind: 'up', id: 1, x: ACT.x, y: ACT.y, t: 90, pointerType: 'mouse' }]);
    expect(kinds(click)).toEqual(['tap']);
  });

  it("15. style 'tap' (Tap only) = no stick effects, classic tap + hold walk", () => {
    const tapOnly = { ...CTX, style: 'tap' as const };
    const fx = run([down(1, MOVE, 0), tick(150), tick(320), move(1, { x: 130, y: 650 }, 400), up(1, { x: 130, y: 650 }, 500), down(2, MOVE, 600, 'block'), up(2, MOVE, 650)], tapOnly);
    for (const k of STICKY) expect(has(fx, k)).toBe(false);
    expect(kinds(fx)).toEqual(['walk:start', 'walk:steer', 'walk:end', 'tap']);
  });
});

describe('thumbs: rooms, nudge, pinch maths', () => {
  it('rooms: the stick quick tap is a normal room tap; the stick shows only after 300 ms rest', () => {
    const room = { ...CTX, place: 'room' as const };
    expect(kinds(run([down(1, MOVE, 0, 'floor'), tick(150), up(1, MOVE, 200)], room))).toEqual(['tap']);
    expect(kinds(run([down(1, MOVE, 0), tick(299), tick(301), up(1, MOVE, 320)], room))).toEqual(['stickShow', 'stickHide']);
  });

  it("rooms: while the stick pushes, another finger's floor hold never walks", () => {
    const room = { ...CTX, place: 'room' as const };
    const fx = run([down(1, MOVE, 0), move(1, { x: 130, y: 650 }, 20), down(2, ACT, 300), tick(700), move(2, { x: 290, y: 620 }, 750), up(2, { x: 290, y: 620 }, 800)], room);
    expect(has(fx, 'walk')).toBe(false);
  });

  it('nudge: 3 act-zone floor taps in 10 s without the stick pulse the hint once', () => {
    const seq: ThumbEvent[] = [];
    for (let i = 0; i < 5; i++) seq.push(down(i + 1, ACT, i * 1000), up(i + 1, ACT, i * 1000 + 50));
    const fx = run(seq);
    expect(fx.filter((e) => e.kind === 'hint')).toHaveLength(1);
    expect(kinds(fx).slice(0, 4)).toEqual(['ping', 'ping', 'ping', 'hint']);
    // A stick push in between resets the count.
    const fx2 = run([down(1, ACT, 0), up(1, ACT, 50), down(2, ACT, 500), up(2, ACT, 550), down(3, MOVE, 600), move(3, { x: 130, y: 650 }, 650), up(3, { x: 130, y: 650 }, 700), down(4, ACT, 900), up(4, ACT, 950)]);
    expect(has(fx2, 'hint')).toBe(false);
  });

  it('cross-zone fingers never join a pinch; same-zone move fingers do', () => {
    const cross = run([down(1, MOVE, 0), down(2, ACT, 50), move(2, { x: 300, y: 560 }, 80)]);
    expect(has(cross, 'pinch')).toBe(false);
    const same = run([down(1, MOVE, 0), down(2, { x: 120, y: 500 }, 60), move(2, { x: 130, y: 480 }, 90)]);
    expect(kinds(same)).toContain('pinch:start');
    expect(has(same, 'twist')).toBe(true);
    expect(has(same, 'stickShow')).toBe(false);
  });

  it('the reducer is pure: the old state is not changed', () => {
    const s0 = initThumbs();
    const r = thumbStep(s0, down(1, MOVE, 0), CTX);
    expect(s0.fingers).toHaveLength(0);
    thumbStep(r.state, move(1, { x: 130, y: 650 }, 50), CTX);
    expect(r.state.fingers[0]?.live).toBe(false);
    expect(r.state.stick.m).toBe(0);
  });
});

describe('runTapRoute (T2/T3: the runs share the reducer tap rule)', () => {
  it('enemy / block: act in reach, far out of reach (never a walk)', () => {
    expect(runTapRoute('enemy', true, false)).toBe('act');
    expect(runTapRoute('enemy', false, false)).toBe('far');
    expect(runTapRoute('block', false, true)).toBe('far');
    expect(actsAtPress('enemy') && actsAtPress('block') && !actsAtPress('chest')).toBe(true);
  });
  it('chest / ladder: use in reach, walk-and-use while the stick is idle, far while it walks', () => {
    expect(runTapRoute('chest', true, true)).toBe('act');
    expect(runTapRoute('chest', false, false)).toBe('walkUse');
    expect(runTapRoute('ladder', false, true)).toBe('far');
  });
  it('floor = ping, water acts, nothing = none', () => {
    expect(runTapRoute('floor', true, false)).toBe('ping');
    expect(runTapRoute('water', false, false)).toBe('act');
    expect(runTapRoute('none', true, false)).toBe('none');
  });
});

it('names the moving thumb first for either hand', () => {
  expect(thumbHint(true)).toMatch(/^Right thumb: move.*Left thumb: tap/);
  expect(thumbHint(false)).toMatch(/^Left thumb: move.*Right thumb: tap/);
});
