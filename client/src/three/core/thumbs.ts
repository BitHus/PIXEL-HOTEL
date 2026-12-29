export function thumbHint(leftHand: boolean): string {
  return leftHand ? 'Right thumb: move. Left thumb: tap or hold.' : 'Left thumb: move. Right thumb: tap or hold.';
}

// TWO THUMBS RESOLVER (docs/PLAN-PHONE-CONTROLS-RUNS.md T1): pure, no DOM, no clock, no three.js. One reducer turns synthetic pointer
// events into intents: thumbStep(state, ev, ctx) -> { state, effects }. The left thumb MOVES (floating stick in the move zone), the right
// thumb DOES (tap / hold on a THING); in a run a floor touch never walks (a ping), far enemies / blocks never auto-walk, a far chest /
// ladder walks there and uses it while the stick is idle. Fishing: every finger is the reel. Mouse and 'Tap only' keep today's classic
// tap + hold-to-walk. Time comes in on the events; send { kind: 'tick', t } every frame so the stick can show and holds can repeat.
// T2 wiring (?controls=thumbs): zoneOf, runTapRoute and actsAtPress drive core/stick3d.ts, core/input.ts and the runs (crypt, mine, realm).
import { HOLD_WALK_MS } from './input.ts';
import { TAP_MOVE_PX, TAP_MS } from './mouseFeel.ts';
import { TWIST_JOIN_MS } from './gestures.ts';
import { angleDelta } from './yawCtl.ts';
import { dragBase, NO_STICK, STICK_R, STICK_ZONE_TOP_PORTRAIT, STICK_ZONE_W, type StickVec, stickVec } from './moveMode.ts';
import {
  PALM_PX,
  STICK_SHOW_MS_RUN,
  THUMB_EDGE_BOTTOM_PX,
  THUMB_EDGE_PX,
  THUMB_MAX_FINGERS,
  THUMB_NUDGE_TAPS,
  THUMB_NUDGE_WINDOW_MS,
  THUMB_REPEAT_MS,
} from './thumbsConfig.ts';

/** What is under the finger (the caller's pick). */
export type ThumbOver = 'enemy' | 'chest' | 'block' | 'ladder' | 'water' | 'floor' | 'none';
export type ThumbPointer = 'touch' | 'pen' | 'mouse';
export type ThumbPlace = 'run' | 'room' | 'realm' | 'fishing';
/** 'thumbs' = the scheme; 'tap' = Tap only (no stick anywhere, classic tap + hold walk). A mouse is always classic. */
export type ThumbStyle = 'thumbs' | 'tap';
export type ThumbZone = 'move' | 'act' | 'top';

export interface ThumbPointerEvent {
  kind: 'down' | 'move' | 'up' | 'cancel';
  id: number;
  x: number;
  y: number;
  t: number;
  pointerType: ThumbPointer;
  /** Contact width (CSS px); a palm is wider than PALM_PX. */
  width?: number;
  /** The thing under the finger now (down: what it pressed; move: re-aim). Default 'none'. */
  over?: ThumbOver;
  /** The thing is within reach of the avatar. */
  inReach?: boolean;
}
/** Time passing without pointer news (the stick shows after a rest, a held block repeats, a hold starts walking). */
export interface ThumbTick {
  kind: 'tick';
  t: number;
}
export type ThumbEvent = ThumbPointerEvent | ThumbTick;

export interface ThumbInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ThumbCtx {
  w: number;
  h: number;
  hand: 'right' | 'left';
  style: ThumbStyle;
  place: ThumbPlace;
  safe: ThumbInsets;
  /** Height of the top bar (CSS px, safe-area top included): fingers above it belong to the HUD. */
  topBar?: number;
}

type Role = 'stick' | 'act' | 'classic' | 'pinch' | 'reel' | 'ignored';

export interface ThumbFinger {
  id: number;
  role: Role;
  zone: ThumbZone;
  touch: boolean;
  x0: number;
  y0: number;
  t0: number;
  x: number;
  y: number;
  moved: boolean;
  over: ThumbOver;
  inReach: boolean;
  /** stick: shown; act: the press hit went out; classic: walking. */
  live: boolean;
  base: { x: number; y: number };
  lastRepeat: number;
  /** act: the press was settled at down (hit or 'far'); its release is not a tap. */
  pressed: boolean;
}

export interface ThumbState {
  fingers: readonly ThumbFinger[];
  stick: StickVec;
  /** A walk-and-use is under way (cancelled by any stick push). */
  walkUse: boolean;
  /** Times of floor taps in the act zone since the last stick use (nudge). */
  floorTaps: readonly number[];
  nudged: boolean;
}

export type ThumbEffect =
  | { kind: 'stickShow'; x: number; y: number }
  | { kind: 'stick'; x: number; y: number; m: number }
  | { kind: 'stickHide' }
  | { kind: 'act'; phase: 'down' | 'repeat' | 'up'; id: number; x: number; y: number; over: ThumbOver }
  /** An enemy / block out of reach: target ring or red shake + "Too far"; never a walk. */
  | { kind: 'far'; id: number; x: number; y: number; over: ThumbOver }
  | { kind: 'walkUse'; id: number; x: number; y: number; over: ThumbOver }
  | { kind: 'walkUseCancel' }
  /** Empty floor in a run: a small cell ring, nothing else. */
  | { kind: 'ping'; x: number; y: number }
  /** A classic tap (mouse, Tap only, rooms): the caller's normal tap. */
  | { kind: 'tap'; id: number; x: number; y: number; over: ThumbOver }
  /** Classic hold-to-walk toward the pointer. */
  | { kind: 'walk'; phase: 'start' | 'steer' | 'end'; id: number; x: number; y: number }
  | { kind: 'pinch'; phase: 'start' | 'move' | 'end'; factor: number }
  | { kind: 'twist'; da: number }
  | { kind: 'reel'; phase: 'down' | 'up' }
  | { kind: 'hint'; reason: 'nudge' };

export interface ThumbResult {
  state: ThumbState;
  effects: ThumbEffect[];
}

export function initThumbs(): ThumbState {
  return { fingers: [], stick: NO_STICK, walkUse: false, floorTaps: [], nudged: false };
}

/** The zone of a screen point: 'move' (the stick's corner, mirrored for the left hand, outside the edge guard), 'top' (the top bar) or 'act'. */
export function zoneOf(x: number, y: number, ctx: ThumbCtx): ThumbZone {
  const top = ctx.topBar ?? ctx.safe.top;
  if (y < top) return 'top';
  const xl = ctx.hand === 'left' ? ctx.w - x : x;
  const guardL = THUMB_EDGE_PX + (ctx.hand === 'left' ? ctx.safe.right : ctx.safe.left);
  // The edge guard only keeps the stick away from the edges (back swipe, home bar); a thing there can still be tapped.
  if (xl < guardL || y > ctx.h - ctx.safe.bottom - THUMB_EDGE_BOTTOM_PX) return 'act';
  const portrait = ctx.h >= ctx.w;
  if (xl < ctx.w * STICK_ZONE_W && (!portrait || y > ctx.h * STICK_ZONE_TOP_PORTRAIT)) return 'move';
  return 'act';
}

const PRESS_KINDS: readonly ThumbOver[] = ['enemy', 'block'];
const USE_KINDS: readonly ThumbOver[] = ['chest', 'ladder'];
const isRunLike = (p: ThumbPlace): boolean => p === 'run' || p === 'realm';

/** An enemy or a block: it acts AT THE PRESS (hold repeats); out of reach it is 'far' (never a walk). */
export const actsAtPress = (o: ThumbOver): boolean => PRESS_KINDS.includes(o);

/**
 * What a finished quick tap on the thing (over) does in a run (T2/T3 wiring shares this with the reducer): 'act' = use / hit it here, 'far' = an
 * enemy or block out of reach (target ring / red shake + Too far), or a chest / ladder while the stick walks; 'walkUse' = walk to the
 * chest / ladder and use it (the stick is idle; any stick push cancels); 'ping' = empty floor (a small ring, nothing else); 'none'.
 */
export type RunTapRoute = 'act' | 'far' | 'walkUse' | 'ping' | 'none';
export function runTapRoute(over: ThumbOver, inReach: boolean, stickBusy: boolean): RunTapRoute {
  if (PRESS_KINDS.includes(over)) return inReach ? 'act' : 'far';
  if (over === 'water') return 'act';
  if (USE_KINDS.includes(over)) return inReach ? 'act' : stickBusy ? 'far' : 'walkUse';
  return over === 'floor' ? 'ping' : 'none';
}

export function thumbStep(state: ThumbState, ev: ThumbEvent, ctx: ThumbCtx): ThumbResult {
  const s: { fingers: ThumbFinger[]; stick: StickVec; walkUse: boolean; floorTaps: number[]; nudged: boolean } = {
    fingers: state.fingers.map((f) => ({ ...f, base: { ...f.base } })),
    stick: state.stick,
    walkUse: state.walkUse,
    floorTaps: [...state.floorTaps],
    nudged: state.nudged,
  };
  const fx: ThumbEffect[] = [];
  const done = (): ThumbResult => ({ state: s, effects: fx });

  const stickShowMs = isRunLike(ctx.place) || ctx.place === 'fishing' ? STICK_SHOW_MS_RUN : TAP_MS;
  const showStick = (f: ThumbFinger): void => {
    f.live = true;
    fx.push({ kind: 'stickShow', x: f.base.x, y: f.base.y });
  };
  const pushStick = (f: ThumbFinger): void => {
    f.base = dragBase(f.base, { x: f.x, y: f.y }, STICK_R);
    const v = stickVec(f.x - f.base.x, f.y - f.base.y, STICK_R);
    s.stick = v;
    fx.push({ kind: 'stick', x: v.x, y: v.y, m: v.m });
    if (v.m > 0) {
      s.floorTaps = [];
      if (s.walkUse) {
        s.walkUse = false;
        fx.push({ kind: 'walkUseCancel' });
      }
    }
  };
  const stickBusy = (): boolean => s.stick.m > 0;
  const hold = (f: ThumbFinger, t: number): void => {
    if (f.role === 'stick' && !f.live && t - f.t0 >= stickShowMs) showStick(f);
    else if (f.role === 'act' && f.live && f.over === 'block' && f.inReach && t - f.lastRepeat >= THUMB_REPEAT_MS) {
      f.lastRepeat = t;
      fx.push({ kind: 'act', phase: 'repeat', id: f.id, x: f.x, y: f.y, over: f.over });
    } else if (f.role === 'classic' && !f.live && !f.moved && t - f.t0 >= HOLD_WALK_MS && !(ctx.place === 'room' && stickBusy())) {
      f.live = true;
      fx.push({ kind: 'walk', phase: 'start', id: f.id, x: f.x, y: f.y });
    }
  };
  /** A finished quick tap in a run / the realm, by either thumb. */
  const runTap = (f: ThumbFinger, t: number): void => {
    const o = f.over;
    const route = runTapRoute(o, f.inReach, stickBusy());
    if (route === 'far') fx.push({ kind: 'far', id: f.id, x: f.x, y: f.y, over: o });
    else if (route === 'act') {
      fx.push({ kind: 'act', phase: 'down', id: f.id, x: f.x, y: f.y, over: o });
      fx.push({ kind: 'act', phase: 'up', id: f.id, x: f.x, y: f.y, over: o });
    } else if (route === 'walkUse') {
      s.walkUse = true;
      fx.push({ kind: 'walkUse', id: f.id, x: f.x, y: f.y, over: o });
    } else if (route === 'ping') {
      fx.push({ kind: 'ping', x: f.x, y: f.y });
      if (f.zone !== 'act') return;
      s.floorTaps = [...s.floorTaps.filter((ft) => t - ft <= THUMB_NUDGE_WINDOW_MS), t];
      if (!s.nudged && s.floorTaps.length >= THUMB_NUDGE_TAPS) {
        s.nudged = true;
        s.floorTaps = [];
        fx.push({ kind: 'hint', reason: 'nudge' });
      }
    }
  };
  /** Ends a finger's own business without a tap (it joined a pinch, was cancelled, or lifted after a drag / hold). */
  const endQuiet = (f: ThumbFinger): void => {
    if (f.role === 'stick' && f.live) {
      s.stick = NO_STICK;
      fx.push({ kind: 'stickHide' });
    } else if (f.role === 'act' && f.live) fx.push({ kind: 'act', phase: 'up', id: f.id, x: f.x, y: f.y, over: f.over });
    else if (f.role === 'classic' && f.live) fx.push({ kind: 'walk', phase: 'end', id: f.id, x: f.x, y: f.y });
    f.live = false;
  };
  const pinchPair = (): ThumbFinger[] => s.fingers.filter((f) => f.role === 'pinch');

  if (ev.kind === 'tick') {
    for (const f of s.fingers) hold(f, ev.t);
    return done();
  }

  if (ev.kind === 'down') {
    const touch = ev.pointerType !== 'mouse';
    const counted = s.fingers.filter((f) => f.role !== 'ignored');
    const f: ThumbFinger = {
      id: ev.id,
      role: 'ignored',
      zone: zoneOf(ev.x, ev.y, ctx),
      touch,
      x0: ev.x,
      y0: ev.y,
      t0: ev.t,
      x: ev.x,
      y: ev.y,
      moved: false,
      over: ev.over ?? 'none',
      inReach: ev.inReach ?? false,
      live: false,
      base: { x: ev.x, y: ev.y },
      lastRepeat: ev.t,
      pressed: false,
    };
    s.fingers = s.fingers.filter((g) => g.id !== ev.id);
    s.fingers.push(f);
    if ((touch && (ev.width ?? 0) > PALM_PX) || counted.length >= THUMB_MAX_FINGERS || f.zone === 'top') return done();
    if (ctx.place === 'fishing') {
      f.role = 'reel';
      if (!counted.some((g) => g.role === 'reel')) fx.push({ kind: 'reel', phase: 'down' });
      return done();
    }
    // SAME-ZONE PINCH: a second touch finger in the same zone, while the first is young and still, makes both a pinch / twist.
    const first = counted[0];
    if (
      touch &&
      first &&
      first.touch &&
      first.zone === f.zone &&
      (first.role === 'stick' || first.role === 'act' || first.role === 'classic') &&
      ev.t - first.t0 <= TWIST_JOIN_MS &&
      !first.moved
    ) {
      endQuiet(first);
      first.role = 'pinch';
      f.role = 'pinch';
      fx.push({ kind: 'pinch', phase: 'start', factor: 1 });
      return done();
    }
    const thumbs = ctx.style === 'thumbs' && touch;
    if (!thumbs) {
      f.role = 'classic';
      return done();
    }
    if (f.zone === 'move' && !counted.some((g) => g.role === 'stick')) {
      f.role = 'stick';
      return done();
    }
    if (ctx.place === 'room') {
      f.role = 'classic';
      return done();
    }
    f.role = 'act';
    if (PRESS_KINDS.includes(f.over)) {
      f.pressed = true;
      if (f.inReach) {
        f.live = true;
        fx.push({ kind: 'act', phase: 'down', id: f.id, x: f.x, y: f.y, over: f.over });
      } else fx.push({ kind: 'far', id: f.id, x: f.x, y: f.y, over: f.over });
    }
    return done();
  }

  const f = s.fingers.find((g) => g.id === ev.id);
  if (!f) return done();

  if (ev.kind === 'move') {
    const pinch = f.role === 'pinch' ? pinchPair() : [];
    const other = pinch.find((g) => g.id !== f.id);
    const px = f.x;
    const py = f.y;
    f.x = ev.x;
    f.y = ev.y;
    if (Math.hypot(f.x - f.x0, f.y - f.y0) >= TAP_MOVE_PX) f.moved = true;
    if (ev.over !== undefined) f.over = ev.over;
    if (ev.inReach !== undefined) f.inReach = ev.inReach;
    if (f.role === 'pinch' && other) {
      const d0 = Math.hypot(px - other.x, py - other.y);
      const d1 = Math.hypot(f.x - other.x, f.y - other.y);
      if (d0 > 0 && d1 !== d0) fx.push({ kind: 'pinch', phase: 'move', factor: d1 / d0 });
      const da = angleDelta(Math.atan2(py - other.y, px - other.x), Math.atan2(f.y - other.y, f.x - other.x));
      if (da !== 0) fx.push({ kind: 'twist', da });
    } else if (f.role === 'stick') {
      if (!f.live && f.moved) showStick(f);
      if (f.live) pushStick(f);
    } else if (f.role === 'classic' && f.live && !(ctx.place === 'room' && stickBusy())) {
      fx.push({ kind: 'walk', phase: 'steer', id: f.id, x: f.x, y: f.y });
    }
    hold(f, ev.t);
    return done();
  }

  // up / cancel
  s.fingers = s.fingers.filter((g) => g.id !== f.id);
  const tap = ev.kind === 'up' && !f.moved && ev.t - f.t0 < TAP_MS;
  if (f.role === 'reel') {
    if (ctx.place === 'fishing' && !s.fingers.some((g) => g.role === 'reel')) fx.push({ kind: 'reel', phase: 'up' });
    return done();
  }
  if (f.role === 'pinch') {
    fx.push({ kind: 'pinch', phase: 'end', factor: 1 });
    // The partner never taps or walks afterwards.
    for (const g of s.fingers) if (g.role === 'pinch') g.role = 'ignored';
    return done();
  }
  if (f.role === 'ignored') return done();
  const wasLive = f.live;
  endQuiet(f);
  if (!tap || wasLive) return done();
  if (f.role === 'classic' || (f.role === 'stick' && ctx.place === 'room')) {
    fx.push({ kind: 'tap', id: f.id, x: ev.x, y: ev.y, over: f.over });
  } else if (f.role === 'stick' || (f.role === 'act' && !f.pressed)) runTap(f, ev.t);
  return done();
}
