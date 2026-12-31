// 3D DRAWERS (PLAN-BUILD-ORDER 2.19, owner 1 Dec: "the chat you slide DOWN, the inventory you slide UP"; NOTES 3D DRAWERS): the shared
// mechanics of a sheet that slides in from an edge. A drawer has a progress p (0 = closed, only its peek shows; 1 = open). A finger or the
// mouse on a GRAB area (the handle, the peek) drags p along with it; letting go snaps open or closed by the release speed (a flick) or,
// when slow, by the half-way mark. A short tap on a grab area toggles. Reduced motion = no slide. The pure maths are exported for tests;
// createDrawer only feeds pointer events to them. Grab areas are HTML over the canvas, so they never fight the stick (it only takes
// fingers that land on the canvas): a drawer wins only on its own handle and peek.

import { tapLimits } from './calmControls.ts';
import { DEFAULT_TAP, pressMs } from './mouseFeel.ts';

/** Which edge the drawer comes from: 'bottom' opens by dragging UP, 'top' opens by dragging DOWN. */
export type DrawerSide = 'top' | 'bottom';

/** A release faster than this (CSS px per ms, about 500 px/s) toward open or closed decides by direction alone. */
export const DRAWER_FLICK_PX_MS = 0.5;
/** A press that moved less than this (CSS px) and lasted less than DRAWER_TAP_MS is a tap (the room's TAP thresholds). */
export const DRAWER_TAP_PX = DEFAULT_TAP.px;
export const DRAWER_TAP_MS = DEFAULT_TAP.ms;
/** The release speed looks back this far (ms). */
export const DRAWER_VELOCITY_WINDOW_MS = 100;
/** The slide after a release or a toggle (ms; reduced motion: none). */
export const DRAWER_SLIDE_MS = 200;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** The progress while dragging: the start progress plus the finger's travel `dy` (CSS px, + = down) over the span. */
export function dragProgress(start: number, dy: number, span: number, side: DrawerSide): number {
  if (span <= 0) return clamp01(start);
  const toward = side === 'bottom' ? -dy : dy;
  return clamp01(start + toward / span);
}

/** The speed toward OPEN (px/ms) of a screen-y speed `vy` (+ = down). */
export const openSpeed = (vy: number, side: DrawerSide): number => (side === 'bottom' ? -vy : vy);

/** Open or closed after a release at progress `p` with screen-y speed `vy` (px/ms): a flick decides by direction, else the half-way mark. */
export function snapOpen(p: number, vy: number, side: DrawerSide): boolean {
  const v = openSpeed(vy, side);
  if (Math.abs(v) >= DRAWER_FLICK_PX_MS) return v > 0;
  return p >= 0.5;
}

export interface DragSample {
  /** ms */
  t: number;
  /** Screen y, CSS px. */
  y: number;
}

/** The screen-y speed (px/ms) over the last DRAWER_VELOCITY_WINDOW_MS of samples (0 with fewer than two). */
export function releaseVelocity(samples: readonly DragSample[], windowMs = DRAWER_VELOCITY_WINDOW_MS): number {
  const last = samples[samples.length - 1];
  if (!last || samples.length < 2) return 0;
  let first = last;
  for (let i = samples.length - 2; i >= 0; i--) {
    const s = samples[i]!;
    if (last.t - s.t > windowMs) break;
    first = s;
  }
  const dt = last.t - first.t;
  return dt > 0 ? (last.y - first.y) / dt : 0;
}

/** A press that stayed put and was short: a tap. */
export const isTap = (movedPx: number, ms: number, limits = DEFAULT_TAP): boolean => movedPx < limits.px && ms < limits.ms;

/** Below this screen height (CSS px: a phone held sideways) the inventory takes all the room under the top bar. */
export const DRAWER_SHORT_H = 500;
/** The inventory sheet never gets taller than this (CSS px): about 8 rows of 48 px cells. */
export const INVENTORY_SPAN_MAX = 440;

/**
 * The inventory sheet's height (CSS px) on a screen `h` tall: about 60% of the screen (with the hotbar row on top of it), but never so
 * tall that the lifted hotbar reaches under the top bar (`topClear`); a short screen gets all of that room; at least 120 px.
 * `cell` = the bag's cell size: larger cells on a big screen (ui/sharpIcon.ts slotLayout) get three rows' worth of extra height.
 */
export function inventorySpan(h: number, barH: number, topClear: number, cell = 48): number {
  const more = h < DRAWER_SHORT_H ? 0 : 3 * (cell - 48);
  const room = h - topClear - barH - 16;
  // A short screen (phone held sideways) gets 55%, not the whole height (FIXLIST 2 Dec, 5).
  const want = Math.round(h * (h < DRAWER_SHORT_H ? 0.55 : 0.6)) - barH + more;
  // A tall phone (915): 60% is a half-empty sheet under a few items (tester 3 Dec B 6): capped at INVENTORY_SPAN_MAX.
  return Math.max(120, Math.min(want, room, INVENTORY_SPAN_MAX + more));
}

/** The chat sheet's height (CSS px): about 40% of the screen, at least 120, at most 360. */
export function chatSpan(h: number): number {
  return Math.max(120, Math.min(360, Math.round(h * 0.4)));
}

// ---------------------------------------------------------------- DOM part ----------------------------------------------------------------

export interface DrawerOptions {
  side: DrawerSide;
  /** The full travel (CSS px) between closed and open. */
  span(): number;
  /** Draws progress p (0..1); `animate` = slide there (false while a finger drags, or reduced motion). */
  apply(p: number, animate: boolean): void;
  /** Called after the drawer settled open or closed (not during a drag). */
  changed?(open: boolean): void;
  /** May it open now (false: a run owns the screen, placing ...)? Default yes. */
  canOpen?(): boolean;
}

export interface Drawer {
  readonly isOpen: boolean;
  /** The drawn progress now (0..1). */
  readonly progress: number;
  /** True while a finger or the mouse drags it. */
  readonly dragging: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** Makes `el` a grab area: drag to move the drawer, a tap runs `tap` (default: toggle). Finger and mouse alike. */
  grab(el: HTMLElement, o?: { tap?: () => void }): void;
  /** Redraws at the current state (after a resize changed the span). */
  relayout(): void;
  /** Ends a press in progress without a pointerup (the tab went to the background); a half drag snaps back. */
  abandonDrag?(): void;
}

export const prefersReducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A press already taken by a grab area (a handle inside another grab area, such as the hotbar's handle). */
const taken = new WeakSet<Event>();

export function createDrawer(o: DrawerOptions): Drawer {
  let open = false;
  let p = 0;
  let drag: { limits: ReturnType<typeof tapLimits>; id: number; startY: number; startX: number; startP: number; t0: number; stamp: number; samples: DragSample[]; moved: boolean; el: HTMLElement } | null = null;

  const settle = (next: boolean): void => {
    if (next && o.canOpen && !o.canOpen()) next = false;
    const was = open;
    open = next;
    p = next ? 1 : 0;
    o.apply(p, !prefersReducedMotion());
    if (was !== open) o.changed?.(open);
  };

  const d: Drawer = {
    get isOpen() {
      return open;
    },
    get progress() {
      return p;
    },
    get dragging() {
      return drag !== null && drag.moved;
    },
    open: () => settle(true),
    close: () => settle(false),
    toggle: () => settle(!open),
    relayout: () => o.apply(p, false),
    grab(el, g = {}) {
      el.style.touchAction = 'none';
      el.addEventListener('pointerdown', (e) => {
        if (drag || taken.has(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
        taken.add(e);
        // HUD 28 DEC (owner: the bag 'sometimes bugs' when pulled up on a PC): a mouse is not captured like a finger, so a quick pull left
        // the 22 px handle before its first move was heard and nothing opened. During a press the WINDOW listens, wherever the pointer is.
        window.addEventListener('pointermove', move, true);
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', cancel, true);
        drag = { limits: tapLimits(e.pointerType), id: e.pointerId, startY: e.clientY, startX: e.clientX, startP: p, t0: performance.now(), stamp: e.timeStamp, samples: [{ t: performance.now(), y: e.clientY }], moved: false, el };
      });
      const deaf = (): void => {
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', up, true);
        window.removeEventListener('pointercancel', cancel, true);
      };
      const move = (e: PointerEvent): void => {
        if (!drag || drag.el !== el) return deaf();
        if (e.pointerId !== drag.id) return;
        // The button came up where nobody heard it (outside the window): the drag is over, it does not stick to the free mouse.
        if (e.pointerType === 'mouse' && e.buttons === 0) return end(e, true);
        const now = performance.now();
        drag.samples.push({ t: now, y: e.clientY });
        if (drag.samples.length > 12) drag.samples.shift();
        const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
        if (!drag.moved && moved < drag.limits.px) return;
        if (!drag.moved && o.canOpen && !open && !o.canOpen()) return;
        if (!drag.moved) {
          drag.moved = true;
          // From here the drag is the drawer's: the pointer stays with the grab area (a slot under the finger gets no tap).
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            /* a synthetic event: no capture */
          }
        }
        p = dragProgress(drag.startP, e.clientY - drag.startY, o.span(), o.side);
        o.apply(p, false);
      };
      const end = (e: PointerEvent, cancelled: boolean): void => {
        if (!drag || drag.el !== el || e.pointerId !== drag.id) return;
        const t = drag;
        drag = null;
        deaf();
        if (!t.moved) {
          if (!cancelled && isTap(0, pressMs(t.stamp, e.timeStamp, t.t0, performance.now()), t.limits)) (g.tap ?? d.toggle)();
          return;
        }
        settle(cancelled ? t.startP >= 0.5 : snapOpen(p, releaseVelocity(t.samples), o.side));
        // The click that follows a drag must not also toggle or pick a slot.
        const swallow = (c: Event): void => {
          c.stopPropagation();
          c.preventDefault();
        };
        t.el.addEventListener('click', swallow, { capture: true, once: true });
        window.setTimeout(() => t.el.removeEventListener('click', swallow, { capture: true }), 0);
      };
      const up = (e: PointerEvent): void => end(e, false);
      const cancel = (e: PointerEvent): void => end(e, true);
    },
  };
  // F12 (owner 4 Dec: the inventory was gone after a tab switch): a press that is cut off by the tab going to the background never gets
  // its pointerup or pointercancel, so `drag` stayed set: every later press on the handle / hotbar was ignored (no way to open the bag)
  // and a half-dragged sheet stayed half open. When the page is hidden (or the window loses focus) the drag ends like a cancel.
  const abandon = (): void => {
    const t = drag;
    if (!t) return;
    drag = null;
    if (t.moved) settle(t.startP >= 0.5);
  };
  d.abandonDrag = abandon;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.hidden && abandon());
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('blur', abandon);
  o.apply(0, false);
  return d;
}
