// A short message just above the hotbar (save notices, refused actions, sales). TEXT TRIM 15 DEC (owner: texts stay too long): a plain
// toast stays shortTextMs (1.8 s plus 0.35 s per word, at most about 3 s); one with a button (a decision) keeps reading pace
// (readingMs). Then it fades out (TEXT_FADE_MS). A tap on it hides it at once.

import { TEXT_FADE_MS, readingMs, shortTextMs } from '@pixel-hotel/shared';
import type { Rank } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { rarityNameEl } from './rarityName.ts';
import { gemImg } from './panelShell.ts';
import { gemCrystalUrl } from './gemCrystal.ts';
import { moneyWords } from './moneyWord.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import { TOAST_HOLD_MS, TOAST_RECHECK_MS, overlapArea, placeClear, toastMustMove, type Rect } from './layers.ts';
import { guardOver, heldNow, watchHeld } from './pressGuard.ts';
import { holdPush, onToastHold, toastsHeld, type HeldToast } from './toastHold.ts';
import { toastDropped, type ToastSource } from './toastSource.ts';

/** The banner's look from its words (a pure view choice: the text is all the caller gives). good = gold edge, warn = crimson edge. */
export function toastKind(text: string): { icon: IconName | 'gem'; tone: 'good' | 'warn' | 'info'; reward?: number } {
  const t = text.toLowerCase();
  if (t.startsWith('caught: ')) return { icon: 'star', tone: 'good' };
  if (/no enemy|enemy in reach/.test(t)) return { icon: 'sword', tone: 'info' }; // S-19: a miss in a fight is not a book
  // T15-3: a cheer is never an error ("House mark: Full House! +10 xp" matched 'full' and showed the red X).
  if (/full house|house mark|cheers|\+\d+ xp/.test(t)) return { icon: 'star', tone: 'good' };
  if (/^\d+ × .+ in your bag\./.test(t)) return { icon: 'bag', tone: 'good' }; // a batch came out: good news, also when the taps have no room
  if (/it is free/.test(t)) return { icon: 'bag', tone: 'good' }; // a free tool on offer (toolTake3d.ts) is a gift, not a refusal
  if (/not enough|cannot|can't|nothing|refused|too |no .* left|need more|you need|full|blocked|not grown|opens at/.test(t)) return { icon: 'refused', tone: 'warn' };
  // Only these five reward messages report a gem grant. Gold, sale and price notices keep their own icons.
  const grant = /^(?:book reward|quest done|job done|commission done|guide): \+([1-9]\d*) (\w+)\b/.exec(t);
  if (grant && grant[2] === moneyWords()) return { icon: 'gem', tone: 'good', reward: Number(grant[1]) };
  if (/\bgems?\b/.test(t)) return { icon: 'gem', tone: 'good' };
  // Gold ore, a gold vein and a gold bar are materials (24 Dec), never the money.
  if (/\b(?:gold(?! (?:ore|bar|vein)s?\b)|sold|coins?)\b/.test(t)) return { icon: 'coin', tone: 'good' };
  if (/book|recipe/.test(t)) return { icon: 'book', tone: 'good' };
  if (/level|unlocked|new /.test(t)) return { icon: 'level', tone: 'good' };
  if (/^(?:oak|birch|fir|elm): /.test(t)) return { icon: 'wood', tone: 'info' }; // what a tree of the park is like (parkWood3d.ts)
  // 25 Dec: a red book beside a pickaxe or a seed said nothing: things show the bag, the rest a plain star.
  if (/pickaxe|\brod\b|\baxe\b|\bbag\b|seed|turnip|potato|\btool/.test(t)) return { icon: 'bag', tone: 'info' };
  return { icon: 'journal', tone: 'info' };
}

/** A toast text: a plain string, or parts where an item name is {name, rank} and shows in its rarity style (silver / gold / rainbow);
 *  with `icon` (a picture's url) the toast shows that thing instead of guessing a picture from the words. */
export type ToastPart = string | { name: string; rank: Rank; icon?: string };
export type ToastText = string | readonly ToastPart[];

/** The plain words of a toast text (for the look, the reading time and screen readers). */
export function toastPlain(text: ToastText): string {
  return typeof text === 'string' ? text : text.map((p) => (typeof p === 'string' ? p : p.name)).join('');
}

/** A toast text's DOM children: strings as text, rank parts as rarity name spans. */
export function toastNodes(text: ToastText): (string | HTMLElement)[] {
  return typeof text === 'string' ? [text] : text.map((p) => (typeof p === 'string' ? p : rarityNameEl(p.name, p.rank)));
}

/** An optional button in the toast (BG8: "Wear it"). A tap on it runs `run` and hides the toast. */
export interface ToastAction {
  label: string;
  keepDuringDoubleTap?: boolean;
  /** The button shows where a finger may still be holding or tapping (the reel): dead until that finger is up and quiet (pressGuard.ts). */
  guarded?: boolean;
  /** One offer per topic: a newer one takes the place of an older one that still waits (toolTake3d.ts: the sword's offer hid the pickaxe's). */
  topic?: string;
  /** Optional guide target. Keep the selector independent of translated button text. */
  guideTarget?: 'carry-hatch';
  run: () => void;
}

/** `source` (FIRST MINUTES 20 DEC, ui/toastSource.ts): an echo or chatter toast is dropped while what it repeats is on screen. */
export type Toast = ((text: ToastText, action?: ToastAction, source?: ToastSource) => void) & {
  /** No argument clears the lane on room changes. Pass the original parts to dismiss only that message. */
  clear?: (only?: readonly ToastPart[]) => void;
};

/** The avatar's screen column and its head and feet y (CSS px), so the toast can stay clear of it; null = unknown. */
export type ToastAvoid = () => { x: number; top: number; bottom: number } | null;

/** The part of e that shows: its box clipped by every scrolling / clipping parent up to `root` (a row scrolled out of a menu = null). */
function visiblePart(e: HTMLElement, root: HTMLElement): { left: number; top: number; right: number; bottom: number } | null {
  const r = e.getBoundingClientRect();
  let { left, top, right, bottom } = r;
  for (let p = e.parentElement; p && p !== root; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
    const q = p.getBoundingClientRect();
    left = Math.max(left, q.left);
    top = Math.max(top, q.top);
    right = Math.min(right, q.right);
    bottom = Math.min(bottom, q.bottom);
    if (right <= left || bottom <= top) return null;
  }
  return { left, top, right, bottom };
}

/** NO CLUTTER (ui/layers.ts): with `place` on, a toast is put in FREE space: never over a button, a panel, a menu or a card. */
export interface ToastOptions {
  place?: boolean;
}

/** What a toast keeps clear of. [data-toast-avoid] marks anything else that must stay readable. */
const AVOID = 'button, [role="button"], input:not([type="hidden"]), select, .ui-panel, .panel:not([hidden]) > .panel-frame, .hotbar, [data-toast-avoid]';
/** Tall layers that make room for a toast at their bottom when the screen has none (#ui.toast-squeeze, ui/layers.css). */
const SQUEEZE = '.gm3d-back';
/** M1: a chip toast's text longer than this (characters) gets the two-row form (button under the words). */
export const TOAST_CHIP_LONG = 26;
/** Menus, sheets and side panels: a plain toast is never forced over one of these (it waits, then drops). */
const PANELS = '.ui-panel, .panel:not([hidden]) > .panel-frame';

/** What is on screen for a tagged toast (toastSource.ts): read from the UI layer's classes and the open order strip / pour meter. */
function sceneOf(parent: HTMLElement) {
  const c = parent.classList;
  return {
    guideShows: c.contains('g2-on'),
    orderCard: parent.querySelector('.orders-strip:not([hidden]) .orders-chip') !== null,
    pourMeter: parent.querySelector('.pour3d:not([hidden])') !== null,
    teaching: c.contains('g2-teach'),
  };
}

export function createToast(parent: HTMLElement, avoid?: ToastAvoid, opts: ToastOptions = {}): Toast {
  const box = el('div', 'ui-hud toast');
  box.hidden = true;
  box.setAttribute('role', 'status');
  box.style.setProperty('--fade-ms', `${TEXT_FADE_MS}ms`);
  parent.appendChild(box);
  // TOAST LANE (EUI8): while a toast shows, the parent knows its height (--toast-lane-h) so a phone's open panels end above it
  // (three/core/toastLane3d.css); hidden = no lane. Panels never sit under a toast.
  const lane = (): void => {
    const on = !box.hidden;
    parent.classList.toggle('toast-lane', on);
    if (on) parent.style.setProperty('--toast-lane-h', `${Math.ceil(box.getBoundingClientRect().height) + 8}px`);
    else parent.style.removeProperty('--toast-lane-h');
  };
  if (typeof MutationObserver !== 'undefined') new MutationObserver(lane).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(lane).observe(box);
  let showTimer = 0;
  let hideTimer = 0;
  // NO CLUTTER placement state: the shift from the toast's own CSS place, the hold timer, the recheck timer.
  let shift = { dx: 0, dy: 0 };
  let holdTimer = 0;
  let recheckTimer = 0;
  let panelFrame = 0;
  let forced = false;
  // A guarded button (pressGuard.ts): since when it shows (null = none waiting) and its wake-up timer.
  let guardAt: number | null = null;
  let guardTimer = 0;
  watchHeld();
  const wakeGuard = (): void => {
    window.clearTimeout(guardTimer);
    if (guardAt === null) return;
    if (!guardOver(heldNow(), guardAt, performance.now())) {
      guardTimer = window.setTimeout(wakeGuard, 50);
      return;
    }
    guardAt = null;
    const b = box.querySelector('.toast-action');
    b?.classList.remove('toast-wait');
    b?.removeAttribute('aria-disabled');
  };
  const placing = opts.place === true && typeof document !== 'undefined' && typeof document.elementFromPoint === 'function';
  const stopPlacing = (): void => {
    if (panelFrame) window.cancelAnimationFrame(panelFrame);
    panelFrame = 0;
    window.clearTimeout(holdTimer);
    window.clearInterval(recheckTimer);
    parent.classList.remove('toast-squeeze');
    parent.style.removeProperty('--toast-squeeze-b');
  };
  const hide = (): void => {
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    if (placing) window.clearInterval(recheckTimer);
    box.classList.add('fading');
    hideTimer = window.setTimeout(() => (box.hidden = true), TEXT_FADE_MS);
  };
  // Everything visible the toast must keep clear of (a button hidden under a panel does not count; one dimmed under a shade does).
  const blockers = (outsideSqueeze = false): Rect[] => {
    const out: Rect[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (const e of parent.querySelectorAll<HTMLElement>(AVOID)) {
      if (e === box || box.contains(e) || (outsideSqueeze && e.closest(SQUEEZE))) continue;
      const r0 = e.getBoundingClientRect();
      if (r0.width < 4 || r0.height < 4) continue; // not laid out (hidden panels): the cheap test first
      if (e.checkVisibility && !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const b = visiblePart(e, parent);
      if (!b || b.right - b.left < 4 || b.bottom - b.top < 4 || b.right <= 0 || b.bottom <= 0 || b.left >= vw || b.top >= vh) continue;
      const x = Math.min(vw - 1, Math.max(0, (b.left + b.right) / 2));
      const y = Math.min(vh - 1, Math.max(0, (b.top + b.bottom) / 2));
      // Hidden only when a panel, card or button covers its middle; under a see-through shade (the Menu's dim) it still shows.
      const hit = document.elementFromPoint(x, y);
      const cover = hit?.closest(AVOID) ?? null;
      // (Measuring the bottom HUD for a squeeze: what the tall layer hides now shows once it has shrunk, so it counts.)
      if (hit && cover && cover !== e && !e.contains(hit) && !cover.contains(e) && !(outsideSqueeze && cover.closest(SQUEEZE))) continue;
      out.push({ x0: b.left, y0: b.top, x1: b.right, y1: b.bottom });
    }
    const a = avoid?.() ?? null;
    if (a) out.push({ x0: a.x - 20, y0: a.top, x1: a.x + 20, y1: a.bottom });
    return out;
  };
  /** Does the toast (where it stands now) cover an open menu, sheet or side panel? Those are never covered, not even when forced. */
  const overPanel = (): boolean => {
    for (const e of parent.querySelectorAll<HTMLElement>(PANELS)) {
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (e.checkVisibility && !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const b = box.getBoundingClientRect();
      if (Math.min(b.right, r.right) - Math.max(b.left, r.left) > 0 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 0) return true;
    }
    return false;
  };
  /** Puts the toast in free space; returns the area it still covers (0 = clear). */
  const place = (): number => {
    const pe = box.style.pointerEvents;
    box.style.pointerEvents = 'none'; // the blockers' hit test must see through the toast
    // Its own place, measured without the step aside: the step glides (layers.css), so a box read half way gave a wrong place.
    const instant = box.classList.contains('toast-chip');
    const from = box.style.translate;
    box.style.transition = 'none';
    box.style.translate = '';
    const b = box.getBoundingClientRect();
    const natural = { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom };
    const top = Math.max(0, Number.parseFloat(getComputedStyle(parent).getPropertyValue('--safe-top')) || 0);
    const view = { x0: 4, y0: 4 + top, x1: window.innerWidth - 4, y1: window.innerHeight - 4 };
    let p = placeClear(natural, blockers(), view);
    if (p.overlap > 0 && !parent.classList.contains('toast-squeeze')) {
      // No room: a tall menu or drawer makes room at its bottom (toastLane3d.css), then look again.
      // The squeezed layer ends above the bottom HUD (hotbar, orders chips: whatever stands in the lowest quarter) plus the toast.
      const vh = window.innerHeight;
      let band = 0;
      for (const r of blockers(true)) if (r.y1 > vh * 0.75 && r.y0 > vh * 0.5) band = Math.max(band, vh - r.y0);
      parent.style.setProperty('--toast-squeeze-b', `${Math.ceil(band) + 6}px`);
      parent.classList.add('toast-squeeze');
      lane();
      p = placeClear(natural, blockers(), view);
    }
    box.style.pointerEvents = pe;
    shift = { dx: p.dx, dy: p.dy };
    const target = p.dx || p.dy ? `${p.dx}px ${p.dy}px` : '';
    // An action must not glide through a panel, including on the first retry.
    box.style.translate = instant ? target : from;
    void box.offsetWidth;
    box.style.transition = '';
    box.style.translate = target;
    return p.overlap;
  };
  // Still clear? Something opened under the toast (a menu, a drawer): move, or leave early when there is no room.
  const recheck = (retry: () => void): void => {
    if (box.hidden || box.classList.contains('fading')) return;
    const b = box.getBoundingClientRect();
    const me = { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom };
    const onPanel = overPanel();
    const covered = !forced && blockers().some((r) => overlapArea(me, r) > 0);
    if (!toastMustMove({ onPanel, covered, shifted: shift.dx !== 0 || shift.dy !== 0, offView: b.top < 0 || b.bottom > window.innerHeight })) return;
    // Its old step aside was measured for another screen: look again from its own place, and never stay on a panel.
    // (place() says what is still covered; the box itself is still gliding there, so it is not measured again.)
    const overlap = place();
    if (current?.[1]) {
      if (overPanel()) retry();
    } else if (overlap > 0 && (!forced || onPanel)) hide();
  };
  box.addEventListener('pointerdown', (e) => {
    // A tap on the action button is a click on it, not "hide".
    if (e.target instanceof HTMLElement && e.target.closest('.toast-action')) return;
    if (guardAt !== null) return; // still the reeling finger, not a "hide"
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    if (placing) stopPlacing();
    box.hidden = true;
  });
  if (placing && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => { if (box.hidden) stopPlacing(); }).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  }
  let currentParts: readonly ToastPart[] | null = null;
  // F2 (toastHold.ts): lines that came while a catch card was up; they show one by one once it closed.
  let waiting: HeldToast<Parameters<Toast>>[] = [];
  let drainTimer = 0;
  const keyOf = (text: ToastText, action?: ToastAction): string =>
    action ? 'action:' + (action.topic ?? toastPlain(text)) : toastPlain(text);
  /** What the box shows now, as it was asked for. */
  let current: Parameters<Toast> | null = null;
  const drain = (): void => {
    window.clearTimeout(drainTimer);
    if (toastsHeld() || waiting.length === 0) return;
    if (box.hidden) {
      const [next, ...rest] = waiting;
      waiting = rest;
      show(...next!.item);
    }
    if (waiting.length > 0) drainTimer = window.setTimeout(drain, 250);
  };
  onToastHold((held) => {
    if (!held) return drain();
    window.clearTimeout(drainTimer);
    if (box.hidden) return;
    // 25 Dec: it leaves at once (a 900 ms fade slid along under the card); one that still offers something comes back after the card.
    const [text, action] = current ?? [];
    if (text && action && !action.guarded && !action.guideTarget && !box.classList.contains('fading')) {
      waiting = holdPush(waiting, { key: keyOf(text, action), hasAction: true, item: current! });
    }
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    if (placing) stopPlacing();
    box.hidden = true;
  });
  const show: Toast = (input, action, source) => {
    if (source !== undefined && toastDropped(source, sceneOf(parent))) return;
    // A waiting action owns the lane even while invisible. Only a replacement
    // for the same offer may take its place before the player gets to read it.
    const busy = placing && !box.hidden && current?.[1] && !box.classList.contains('fading')
      && keyOf(current[0], current[1]) !== keyOf(input, action);
    if (toastsHeld() || busy) {
      waiting = holdPush(waiting, { key: keyOf(input, action), hasAction: action !== undefined, item: [input, action, source] });
      if (!toastsHeld()) drain();
      return;
    }
    waiting = waiting.filter((w) => w.key !== keyOf(input, action)); // shown now: an older copy never comes back after it
    current = [input, action, source];
    currentParts = typeof input === 'string' || action ? null : input;
    window.clearTimeout(guardTimer);
    guardAt = null;
    const text = toastPlain(input);
    const pic = typeof input === 'string' ? undefined : input.flatMap((p) => (typeof p !== 'string' && p.icon ? [p.icon] : []))[0];
    const kind: ReturnType<typeof toastKind> = pic ? { icon: 'bag', tone: 'info' } : toastKind(text);
    // TESTER 19 DEC M1: a chip toast with a long line ('2 x Roasted turnip in your ...' + Carry to hatch) puts its button under the words
    // (toastLane3d.css .toast-long.toast-chip) so the line is never cut with '...'.
    box.className = `ui-hud toast toast-${kind.tone}${action ? ' toast-chip' : ''}${action && text.length > TOAST_CHIP_LONG ? ' toast-long' : ''}`;
    const icon = pic ? el('img') : kind.icon === 'gem' ? gemImg() : pixelIcon(kind.icon);
    if (pic) icon.setAttribute('src', pic);
    if (kind.reward) icon.setAttribute('src', gemCrystalUrl(kind.reward));
    icon.classList.add('toast-icon');
    const words = el('span', 'toast-text');
    words.append(...toastNodes(input));
    box.replaceChildren(icon, words);
    if (action) {
      const b = el('button', 'btn toast-action', action.label);
      if (action.guideTarget) b.dataset.guideTarget = action.guideTarget;
      b.type = 'button';
      let pressOk = !action.guarded;
      if (action.guarded) {
        guardAt = Number.POSITIVE_INFINITY; // counts from the moment the toast is visible (below)
        b.classList.add('toast-wait');
        b.setAttribute('aria-disabled', 'true');
        b.addEventListener('pointerdown', () => (pressOk = guardAt === null));
      }
      b.addEventListener('click', (e) => {
        if (guardAt !== null || (!pressOk && e.detail !== 0)) return; // detail 0 = the keyboard
        current = null;
        window.clearTimeout(showTimer);
        window.clearTimeout(hideTimer);
        // Keep the pressed button over the floor for a second touch. A new message
        // from the action cancels this timer, including an immediate refusal.
        if (action.keepDuringDoubleTap) {
          b.disabled = true;
          hideTimer = window.setTimeout(() => { box.hidden = true; }, 320);
        } else box.hidden = true;
        action.run();
      });
      box.append(b);
    }
    // A plain toast never swallows a tap meant for the game under it; only a toast with a button takes taps (tap forgiveness, 18 Nov).
    box.style.pointerEvents = action ? 'auto' : 'none';
    box.hidden = false;
    box.classList.remove('fading');
    // Clear of the avatar when possible: if the toast would cover it, it moves to the top band (skin.css .toast-top).
    box.classList.remove('toast-top');
    const a = avoid?.() ?? null;
    if (a) {
      const r = box.getBoundingClientRect();
      if (a.x > r.left - 16 && a.x < r.right + 16 && a.bottom > r.top - 8 && a.top < r.bottom + 8) box.classList.add('toast-top');
    }
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    const life = action ? readingMs(text) : shortTextMs(text);
    const startGuard = (): void => {
      if (guardAt === null) return;
      guardAt = performance.now();
      wakeGuard();
    };
    if (!placing) {
      startGuard();
      showTimer = window.setTimeout(hide, life);
      return;
    }
    // NO CLUTTER: find free room (measured without the rise animation's start offset), else wait for the screen to change.
    stopPlacing();
    forced = false;
    shift = { dx: 0, dy: 0 };
    box.style.translate = '';
    box.style.animation = 'none';
    box.style.visibility = 'hidden';
    lane();
    const reveal = (): void => {
      box.style.visibility = '';
      if (!action) box.style.animation = '';
      startGuard();
      showTimer = window.setTimeout(hide, life);
      recheckTimer = window.setInterval(() => recheck(retry), TOAST_RECHECK_MS);
      if (action) panelFrame = window.requestAnimationFrame(checkPanel);
    };
    // Check before paint: a panel can open between two placement ticks.
    const checkPanel = (): void => {
      if (box.hidden) return;
      if (overPanel()) {
        if (!current || box.classList.contains('fading')) box.hidden = true;
        else retry();
        return;
      }
      panelFrame = window.requestAnimationFrame(checkPanel);
    };
    let waitUntil = performance.now() + TOAST_HOLD_MS;
    const retry = (): void => {
      window.clearTimeout(showTimer);
      window.clearTimeout(guardTimer);
      window.clearInterval(recheckTimer);
      window.cancelAnimationFrame(panelFrame);
      box.style.visibility = 'hidden';
      forced = false;
      waitUntil = performance.now() + TOAST_HOLD_MS;
      tryPlace();
    };
    const tryPlace = (): void => {
      if (box.hidden) return;
      const overlap = place();
      const blocked = action && overPanel();
      if (!blocked && overlap === 0) return reveal();
      // Tester 19 Dec D (360, a bard line over the Menu tiles): never forced over an open menu or panel. Wait for it to close
      // (up to the toast's own life after the hold), then the line is dropped rather than covering the menu. One with a button
      // (the level gift) waits for the panel to close instead.
      if (blocked || (performance.now() >= waitUntil && overPanel())) {
        if (!action && performance.now() >= waitUntil + life) {
          stopPlacing();
          box.hidden = true;
          return;
        }
        holdTimer = window.setTimeout(tryPlace, 250);
        return;
      }
      if (performance.now() >= waitUntil) {
        forced = true; // the screen stayed full: show it on top rather than lose the message
        return reveal();
      }
      holdTimer = window.setTimeout(tryPlace, 250);
    };
    tryPlace();
  };
  show.clear = (only) => {
    // A quick return through a door can leave its hint waiting behind the arrival ribbon.
    waiting = only === undefined ? [] : waiting.filter(({ item }) => item[0] !== only || item[1] !== undefined);
    if (only !== undefined && currentParts !== only) return;
    currentParts = null;
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    if (placing) stopPlacing();
    box.hidden = true;
  };
  return show;
}
