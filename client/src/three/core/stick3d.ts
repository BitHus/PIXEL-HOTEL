// 3D STICK IN ROOMS (owner 30 Nov, docs/PLAN-CONTROLS-MOBS.md A2/A5, OWNER-DECISIONS 8): the FLOATING STICK of the live 3D rooms. A
// touch finger that lands in the stick zone (core/moveMode.ts: left 40%; in portrait only its lower part) is the stick for its whole
// life: it appears where the thumb lands, drags = walk that way (game/stickWalk3d.ts), lifting = stop. In rooms it never acts (no serve,
// use, punch, place, pour, cast); with 'Move with: Both' a short tap by that thumb still walks to the floor there. In the crypt and the
// mine a short tap that never moved ACTS like any tap (REVIEW 2 DEC M1: hit, open, dig; gestures.ts stickTapRoute). It is half of a pinch
// only when a second finger lands within TWIST_JOIN_MS while it has not moved (REVIEW M4, input.ts). A mouse is never the stick. No rules here.
// TWO THUMBS (?controls=thumbs, docs/PLAN-PHONE-CONTROLS-RUNS.md T2): the zone is core/thumbs.ts zoneOf (16 px edge guard, safe area, top bar,
// mirrored for the left hand); in runs and the realm the stick shows after STICK_SHOW_MS_RUN of rest, and its quick tap acts on a THING only.
import type { Screen } from './input.ts';
import { tapLimits } from './calmControls.ts';
import { pressMs, TAP_MS } from './mouseFeel.ts';
import { dragBase, inStickZone, type MoveMode, NO_STICK, STICK_R, stickOn, type StickVec, stickVec, tapWalkOn } from './moveMode.ts';
import { stickTapRoute } from './gestures.ts';
import { type ThumbCtx, zoneOf } from './thumbs.ts';
import { STICK_SHOW_MS_RUN } from './thumbsConfig.ts';
import './stick3d.css';

export interface Stick3dHooks {
  mode(): MoveMode;
  /** The stick may take a finger now: a room in play mode (no panel or menu, no run, not building or painting). */
  allowed(): boolean;
  /** 'Move with: Both': a short tap by the stick thumb walks to the floor there (it never acts). */
  tapWalk(at: Screen): void;
  /** REVIEW M1: true = a short tap by the stick thumb ACTS here (the crypt and the mine: hit, open, dig), whatever the move mode. */
  tapActs?(): boolean;
  /** AUDIT 2 DEC: true while the realm is on (a quick stick tap there walks; in a room it is a normal room tap through act). */
  inRealm?(): boolean;
  /** The act for such a tap (a run's press + release; in a room the normal room tap: serve, use, sit, walk). */
  act?(at: Screen): void;
  /** TWO THUMBS: the screen context while the scheme is on for this pointer, else null (the old zone and timings). */
  thumbs?(): ThumbCtx | null;
  /** TWO THUMBS hint (core/stickHint3d.ts): the stick showed (engaged) and was pushed for ms (the first-time hint counts drag time). */
  engaged?(): void;
  pushed?(ms: number): void;
}

export interface Stick3d {
  /** core/input.ts hooks.own: true = this finger is the stick now. */
  own(e: PointerEvent): boolean;
  /** The stick's screen vector now (m = 0 when nobody holds it). */
  readonly vec: StickVec;
  /** TWIST OR WALK (gestures.ts pairVerdict): while true the stick neither walks nor shows; false = it goes on from where the thumb is. */
  wait(on: boolean): void;
  /** Lets go (a panel opened, a run started, the phone was turned, the mode changed). */
  release(): void;
  /** Per frame: the faint resting ring shows where the thumb goes (touch seen, stick on, allowed). */
  frame(): void;
}

export function createStick3d(canvas: HTMLElement, ui: HTMLElement, h: Stick3dHooks): Stick3d {
  const div = (cls: string): HTMLDivElement => {
    const d = document.createElement('div');
    d.className = cls;
    d.setAttribute('aria-hidden', 'true');
    return d;
  };
  const rest = div('st3d-rest');
  const baseEl = div('st3d-base');
  const thumbEl = div('st3d-thumb');
  rest.hidden = baseEl.hidden = thumbEl.hidden = true;
  ui.append(rest, baseEl, thumbEl);

  let sawTouch = matchMedia('(pointer: coarse)').matches;
  let held: { limits: ReturnType<typeof tapLimits>; id: number; start: Screen; t: number; stamp: number; base: Screen; last: Screen; moved: boolean; shown: boolean; thumbs: ThumbCtx | null; lastPush: number } | null = null;
  let showTimer = 0;
  let vec: StickVec = NO_STICK;
  let waiting = false;
  const put = (el: HTMLElement, p: Screen): void => {
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
  };
  const show = (base: Screen | null, thumb: Screen | null): void => {
    baseEl.hidden = thumbEl.hidden = !base;
    if (base) put(baseEl, base);
    if (thumb) put(thumbEl, thumb);
  };
  const release = (): void => {
    window.clearTimeout(showTimer);
    held = null;
    waiting = false;
    vec = NO_STICK;
    show(null, null);
  };
  const push = (at: Screen): void => {
    if (!held) return;
    held.base = dragBase(held.base, at, STICK_R);
    vec = stickVec(at.x - held.base.x, at.y - held.base.y, STICK_R);
    show(held.base, at);
    const now = performance.now();
    if (vec.m > 0 && h.pushed) h.pushed(Math.min(100, now - held.lastPush));
    held.lastPush = now;
  };

  canvas.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return;
    const at = { x: e.clientX, y: e.clientY };
    if (Math.hypot(at.x - held.start.x, at.y - held.start.y) >= held.limits.px) held.moved = true;
    // AUDIT 2 DEC: the stick only shows (and steers) once the thumb drags or holds; a quick tap never flashes a ring.
    held.last = at;
    if (waiting || (!held.moved && !held.shown)) return;
    if (!held.shown) h.engaged?.();
    held.shown = true;
    push(at);
  });
  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (!held || e.pointerId !== held.id) return;
    const thumbs = held.thumbs;
    // TWO THUMBS: a stick that showed (a rest of STICK_SHOW_MS_RUN) never acts at release.
    // CR1: timed by the events' own stamps, and a press whose stick never showed (its timer starved by a busy frame) is still a tap.
    const short = !cancelled && !held.moved && (pressMs(held.stamp, e.timeStamp, held.t, performance.now()) < held.limits.ms || (!thumbs && !held.shown)) && !(thumbs && held.shown);
    release();
    if (!short) return;
    const at = { x: e.clientX, y: e.clientY };
    const route = stickTapRoute(h.tapActs?.() ? 'run' : h.inRealm?.() ? 'realm' : 'room', tapWalkOn(h.mode()), thumbs !== null);
    // 'thing': the run's / realm's own press decides (a thing acts, empty floor only pings).
    if (route === 'act' || route === 'thing') h.act?.(at);
    else if (route === 'walk') h.tapWalk(at);
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));
  canvas.addEventListener('lostpointercapture', (e) => end(e, true));
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => document.hidden && release());
  let wide = innerWidth > innerHeight;
  addEventListener('resize', () => {
    // The phone was turned: let go of the stick (the zone moved).
    if (wide === innerWidth > innerHeight) return;
    wide = innerWidth > innerHeight;
    release();
  });

  return {
    own(e) {
      if (e.pointerType === 'mouse') return false;
      sawTouch = true;
      if (held || !stickOn(h.mode()) || !h.allowed()) return false;
      const thumbs = h.thumbs?.() ?? null;
      if (thumbs ? zoneOf(e.clientX, e.clientY, thumbs) !== 'move' : !inStickZone(e.clientX, e.clientY, innerWidth, innerHeight)) return false;
      const at = { x: e.clientX, y: e.clientY };
      const now = performance.now();
      held = { limits: tapLimits(e.pointerType), id: e.pointerId, start: at, t: now, stamp: e.timeStamp, base: at, last: at, moved: false, shown: false, thumbs, lastPush: now };
      const id = e.pointerId;
      // A still hold past the tap time shows the stick where the thumb rests (ready to drag).
      showTimer = window.setTimeout(() => {
        if (!held || held.id !== id || held.shown || waiting) return;
        held.shown = true;
        h.engaged?.();
        show(held.base, held.base);
      }, thumbs && thumbs.place !== 'room' && held.limits.ms === TAP_MS ? STICK_SHOW_MS_RUN : held.limits.ms);
      return true;
    },
    get vec() {
      return vec;
    },
    wait(on) {
      if (waiting === on || (on && !held)) return;
      waiting = on;
      if (on) {
        vec = NO_STICK;
        return show(null, null);
      }
      if (!held?.moved) return;
      if (!held.shown) h.engaged?.();
      held.shown = true;
      push(held.last);
    },
    release,
    frame() {
      const on = sawTouch && stickOn(h.mode()) && h.allowed();
      if (held && !on) release();
      // OWNER 2 DEC: no resting ring any more; the stick shows only under a dragging or holding thumb.
      if (!rest.hidden) rest.hidden = true;
    },
  };
}
