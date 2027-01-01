// G2: the hands-on pour, as one small state machine. No button: when the avatar waits at the taps (event 'pour_ready') the player PRESSES AND HOLDS THE
// TAP STAND in the world (pointerInput asks claims(screen) first, so a press on the stand belongs to the pour and never walks or pans). While the press lasts
// the mug fills (rules in shared/src/pour.ts), releasing calls onEnd(heldMs, pick). Keyboard fallback: Space or Enter held (not while typing).
// Robust: release always ends it (pointer up/cancel from cameraControl, window pointerup, blur, visibility change, a panel opening, a hold past POUR_HOLD_CAP_MS,
// the guest leaving or the tap emptying: cancel()). The mug is never lost: the API call happens once, on the release.

import { POUR_AWAY_TAP_MS, POUR_HOLD_CAP_MS, POUR_MAX_FILL, POUR_PERFECT_RANGE, firstGlassMs, pickPourTap, pourFill, pourHeldClamp, type Bonuses, type PourPick, type Point } from '@pixel-hotel/shared';

const GLUG_EVERY_MS = 110;
/** A press this close to a stand's centre (CSS px, at least) belongs to it; scaled up with the zoom. */
export const POUR_TOUCH_MIN_PX = 44;

export interface StandSpot {
  standUid: number;
  /** The stand's centre on the screen (CSS px). */
  screen: Point;
  /** Its size scale (the camera zoom): the touch radius grows with it. */
  zoom: number;
}

export interface PourControlHooks {
  /** The stands on the bar, on screen. */
  stands: () => StandSpot[];
  /** The live taps (for choosing the tap). */
  taps: () => readonly { standUid: number; slot: number; drink: string; mugs: number }[];
  drinkName: (id: string) => string;
  /** True when something else owns the pointer (a panel, build, paint, dungeon). */
  blocked: () => boolean;
  onStart: (standUid: number, slot: number) => void;
  onFill: (fill: number, heldMs: number) => void;
  /** Released (or capped): the API call. */
  onEnd: (heldMs: number, pick: { standUid: number; slot: number }) => void;
  glug: (pitch: number) => void;
  toast: (text: string) => void;
  /** OB-1: a quick tap away from the stand while a pour waits (nothing poured). */
  onTapAway?: () => void;
  /**
   * CR5 (cold reader 8 Dec): true while the avatar is on its way to the taps for a pour. A press then is HELD for the pour (it never
   * walks away and cancels it); the fill starts only when the avatar stands at the tap (wait()) and the press is still down.
   */
  coming?: (screen?: Point) => boolean;
  /** POUR AT THE TAP (26 Dec): nothing waits, but this press is on a filled tap the avatar stands at: pouring starts under the finger. */
  atTap?: (screen: Point) => { standUid: number; slot: number } | null;
  /** The press on that tap went down: the caller asks for the pour (GameAPI.pourAt); wait() then starts it if the finger is still down. */
  reach?: (spot: { standUid: number; slot: number }) => void;
  /** POURING VIEW (27 Dec): right after a mug the Hold button asks for the next one at the same tap (null = none left, or a full tray). */
  again?: () => { standUid: number; slot: number } | null;
  /** A quick tap never pours, also not on the stand itself (it says how: onTapAway). */
  holdOnly?: boolean;
  /** CR5: a press went down while the avatar still walks to the tap (say 'Walking to the tap...'). Said once the press lasts POUR_AWAY_TAP_MS. */
  onEarly?: () => void;
  /**
   * COLD READER round 2: a quick TAP (up(tapAt)) while the pour waits or the avatar walks to the tap is offered here first; true = it was
   * a tap on a clear target and acted as a normal room tap (nothing is poured, no 'Hold to pour').
   */
  passTap?: (screen: Point) => boolean;
  now?: () => number;
  /** Smooth pour: the skill bonuses (shorter time to a full mug). */
  skills?: () => Bonuses | undefined;
}

export function createPourControl(h: PourControlHooks) {
  const now = h.now ?? (() => performance.now());
  let waiting: { standUid: number; item: string; helped: boolean; slot: number | null; free: boolean } | null = null;
  let press: { startedAt: number; pick: { standUid: number; slot: number }; source: 'pointer' | 'key'; lastGlug: number; near: boolean; /** The first glass: the tap closes by itself in the green. */ helped: boolean; letGo: boolean } | null = null;
  let raf = 0;
  /** CR5: a press that went down while the avatar walked to the tap; the pour begins at wait() if it is still down. */
  let early: 'pointer' | 'key' | null = null;
  /** The 'Walking to the tap' line waits until the early press is clearly a hold (a quick tap may go through: passTap). */
  let earlyTimer: ReturnType<typeof setTimeout> | undefined;
  const clearEarly = (): void => {
    early = null;
    clearTimeout(earlyTimer);
  };
  const keepEarly = (by: 'pointer' | 'key'): void => {
    early = by;
    clearTimeout(earlyTimer);
    earlyTimer = setTimeout(() => early === by && h.onEarly?.(), POUR_AWAY_TAP_MS);
  };

  const nearest = (screen: Point): { spot: StandSpot; side: 0 | 1 } | null => {
    let best: { spot: StandSpot; d: number } | null = null;
    for (const s of h.stands()) {
      const d = Math.hypot(screen.x - s.screen.x, screen.y - s.screen.y);
      if (d <= Math.max(POUR_TOUCH_MIN_PX, 22 * s.zoom) && (!best || d < best.d)) best = { spot: s, d };
    }
    return best ? { spot: best.spot, side: screen.x < best.spot.screen.x ? 0 : 1 } : null;
  };

  const loop = (): void => {
    if (!press) return;
    raf = requestAnimationFrame(loop);
    const held = now() - press.startedAt;
    const goal = press.helped ? firstGlassMs(h.skills?.()) : Infinity;
    const ms = Math.min(held, goal);
    if (press.letGo && held >= goal) return end();
    h.onFill(pourFill(ms, h.skills?.()), ms);
    if (now() - press.lastGlug >= GLUG_EVERY_MS && pourFill(ms, h.skills?.()) < POUR_MAX_FILL) {
      press.lastGlug = now();
      h.glug(Math.min(1, pourFill(ms, h.skills?.()) / POUR_PERFECT_RANGE[1]));
    }
    if (held >= POUR_HOLD_CAP_MS) end(); // the safety cap: a stuck press ends by itself
  };

  const end = (): void => {
    const p = press;
    if (!p) return;
    let ms = now() - p.startedAt;
    if (p.helped && (p.near || ms >= POUR_AWAY_TAP_MS)) {
      const goal = firstGlassMs(h.skills?.());
      if (ms < goal) return void (p.letGo = true); // let go early: the tap runs on to the green, then loop() ends it
      ms = goal;
    }
    press = null;
    cancelAnimationFrame(raf);
    // OB-1: a quick tap away from the stand is not a pour (no mug used); the wait goes on.
    if ((!p.near || h.holdOnly) && ms < POUR_AWAY_TAP_MS) {
      h.onFill(0, 0); // nothing poured: no drop stays in the glass
      h.onTapAway?.();
      return;
    }
    h.onEnd(pourHeldClamp(ms), p.pick);
  };

  const begin = (standUid: number, side: number, source: 'pointer' | 'key', near = true): void => {
    if (!waiting || press) return;
    const pick: PourPick = pickPourTap(h.taps(), standUid, waiting.item, waiting.slot ?? side);
    if (!pick.ok) {
      h.toast(pick.why === 'other' ? `That tap pours ${h.drinkName(pick.drink)}, not ${h.drinkName(waiting.item)}.` : 'That tap is empty.');
      return;
    }
    press = { startedAt: now(), pick: { standUid, slot: pick.slot }, source, lastGlug: 0, near, helped: waiting.helped, letGo: false };
    h.onStart(standUid, pick.slot);
    raf = requestAnimationFrame(loop);
  };

  // Backups: a release anywhere, losing focus, hiding the page, all end the press (the camera control also sends pointer up/cancel).
  const stopPointer = (): void => {
    if (early === 'pointer') clearEarly();
    if (press?.source === 'pointer') end();
  };
  window.addEventListener('pointerup', stopPointer);
  window.addEventListener('pointercancel', stopPointer);
  window.addEventListener('blur', () => end());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) end();
  });
  const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName));
  window.addEventListener('keydown', (e) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || !waiting || press || typing(e.target) || h.blocked()) return;
    e.preventDefault();
    begin(waiting.standUid, 0, 'key');
  });
  window.addEventListener('keyup', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && press?.source === 'key') end();
  });

  return {
    /** The avatar waits at the taps for this order; `helped` = the first glass of a new tavern, which always ends in the green. `slot` = the chosen
     *  tap; `free` = for no guest: only a press on the stand is the pour's, so any other press walks on at once. */
    wait(standUid: number, item: string, helped = false, slot: number | null = null, free = false): void {
      waiting = { standUid, item, helped, slot, free };
      // CR5: the press that went down on the way is still held: the fill starts now, at the tap.
      const held = early;
      clearEarly();
      if (held && !h.blocked()) begin(standUid, 0, held, true);
    },
    /** True while a pour is waited for. */
    get waiting(): { standUid: number; item: string } | null {
      return waiting;
    },
    get pressing(): boolean {
      return press !== null;
    },
    /** OB-1: while a pour waits (and nothing else owns the pointer) a press ANYWHERE on the room belongs to it, like fishing. */
    claims(screen: Point): boolean {
      if (h.blocked()) return false;
      if (waiting) return !waiting.free || nearest(screen) !== null;
      return (h.coming?.(screen) ?? false) || (h.atTap?.(screen) ?? null) !== null;
    },
    /** This press is on the stand itself (the walking stick leaves it alone). */
    onStand(screen: Point): boolean {
      if (h.blocked()) return false;
      return waiting ? nearest(screen) !== null : (h.atTap?.(screen) ?? null) !== null;
    },
    /** The press went down at this point (call after claims() said yes): it pours at the waited stand; near it, the side picks the tap. */
    down(screen: Point): void {
      if (!waiting) {
        // CR5: on the way to the tap: keep the press, pour when the avatar arrives.
        if (h.coming?.(screen)) {
          keepEarly('pointer');
          return;
        }
        const spot = h.atTap?.(screen);
        if (spot) {
          early = 'pointer';
          h.reach?.(spot);
        }
        return;
      }
      const n = nearest(screen);
      const onWaited = n !== null && n.spot.standUid === waiting.standUid;
      begin(waiting.standUid, onWaited ? n.side : 0, 'pointer', onWaited);
    },
    /** MISCLICK-PROOF: the context button or the E key starts the pour at the waited stand (like holding Space); holdEnd() releases it. CR5: near false (the order card) = a quick tap pours nothing (Hold to pour). */
    holdStart(near = true): void {
      if (waiting && !h.blocked()) begin(waiting.standUid, 0, 'key', near);
      else if (!waiting && !h.blocked() && h.coming?.()) {
        keepEarly('key'); // CR5: a hold on the order card on the way to the tap
      } else if (!waiting && !h.blocked()) {
        const spot = h.again?.();
        if (!spot) return;
        early = 'key';
        h.reach?.(spot);
      }
    },
    holdEnd(): void {
      if (early === 'key') clearEarly();
      if (press?.source === 'key') end();
    },
    /**
     * The pointer ended (camera control: pointer up, cancel or a second finger). tapAt = it was a quick still TAP there (by the events'
     * own stamps): a tap on a clear target goes through (passTap) and pours nothing.
     */
    up(tapAt?: Point): void {
      const was = early === 'pointer' || press?.source === 'pointer';
      if (early === 'pointer') clearEarly();
      if (was && tapAt && h.passTap?.(tapAt)) {
        if (press?.source === 'pointer') {
          press = null;
          cancelAnimationFrame(raf);
          h.onFill(0, 0);
        }
        return;
      }
      end();
    },
    /** Nothing to pour any more (the guest left, the tap emptied, a panel opened, another room): no API call, nothing is taken. */
    cancel(): void {
      const was = press !== null || waiting !== null;
      press = null;
      waiting = null;
      clearEarly();
      cancelAnimationFrame(raf);
      void was;
    },
    /** The waiting is over because the pour ran (keeps nothing). */
    done(): void {
      waiting = null;
    },
  };
}
