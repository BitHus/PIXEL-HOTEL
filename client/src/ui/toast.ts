// A short message just above the hotbar (save notices, refused actions, sales). TEXT TRIM 15 DEC (owner: texts stay too long): a plain
// toast stays shortTextMs (1.8 s plus 0.35 s per word, at most about 3 s); one with a button (a decision) keeps reading pace
// (readingMs). Then it fades out (TEXT_FADE_MS). A tap on it hides it at once.

import { TEXT_FADE_MS, readingMs, shortTextMs } from '@pixel-hotel/shared';
import type { Rank } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { rarityNameEl } from './rarityName.ts';
import { gemImg } from './panelShell.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';

/** The banner's look from its words (a pure view choice: the text is all the caller gives). good = gold edge, warn = crimson edge. */
export function toastKind(text: string): { icon: IconName | 'gem'; tone: 'good' | 'warn' | 'info' } {
  const t = text.toLowerCase();
  if (t.startsWith('caught: ')) return { icon: 'star', tone: 'good' };
  if (/no enemy|enemy in reach/.test(t)) return { icon: 'sword', tone: 'info' }; // S-19: a miss in a fight is not a book
  // T15-3: a cheer is never an error ("House mark: Full House! +10 xp" matched 'full' and showed the red X).
  if (/full house|house mark|cheers|\+\d+ xp/.test(t)) return { icon: 'star', tone: 'good' };
  if (/not enough|cannot|can't|nothing|refused|too |no .* left|need more|you need|full|blocked|not grown|opens at/.test(t)) return { icon: 'refused', tone: 'warn' };
  if (/gem/.test(t)) return { icon: 'gem', tone: 'good' };
  if (/gold|sold|coin/.test(t)) return { icon: 'coin', tone: 'good' };
  if (/book|recipe/.test(t)) return { icon: 'book', tone: 'good' };
  if (/level|unlocked|new /.test(t)) return { icon: 'level', tone: 'good' };
  return { icon: 'journal', tone: 'info' };
}

/** A toast text: a plain string, or parts where an item name is {name, rank} and shows in its rarity style (silver / gold / rainbow). */
export type ToastPart = string | { name: string; rank: Rank };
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
  /** Optional guide target. Keep the selector independent of translated button text. */
  guideTarget?: 'carry-hatch';
  run: () => void;
}

export type Toast = ((text: ToastText, action?: ToastAction) => void) & {
  /** No argument clears the lane on room changes. Pass the original parts to dismiss only that message. */
  clear?: (only?: readonly ToastPart[]) => void;
};

/** The avatar's screen column and its head and feet y (CSS px), so the toast can stay clear of it; null = unknown. */
export type ToastAvoid = () => { x: number; top: number; bottom: number } | null;

export function createToast(parent: HTMLElement, avoid?: ToastAvoid): Toast {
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
  const hide = (): void => {
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    box.classList.add('fading');
    hideTimer = window.setTimeout(() => (box.hidden = true), TEXT_FADE_MS);
  };
  box.addEventListener('pointerdown', (e) => {
    // A tap on the action button is a click on it, not "hide".
    if (e.target instanceof HTMLElement && e.target.closest('.toast-action')) return;
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    box.hidden = true;
  });
  let currentParts: readonly ToastPart[] | null = null;
  const show: Toast = (input, action) => {
    currentParts = typeof input === 'string' || action ? null : input;
    const text = toastPlain(input);
    const kind = toastKind(text);
    box.className = `ui-hud toast toast-${kind.tone}${action ? ' toast-chip' : ''}`;
    const icon = kind.icon === 'gem' ? gemImg() : pixelIcon(kind.icon);
    icon.classList.add('toast-icon');
    const words = el('span', 'toast-text');
    words.append(...toastNodes(input));
    box.replaceChildren(icon, words);
    if (action) {
      const b = el('button', 'btn toast-action', action.label);
      if (action.guideTarget) b.dataset.guideTarget = action.guideTarget;
      b.type = 'button';
      b.addEventListener('click', () => {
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
    showTimer = window.setTimeout(hide, action ? readingMs(text) : shortTextMs(text));
  };
  show.clear = (only) => {
    if (only !== undefined && currentParts !== only) return;
    currentParts = null;
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    box.hidden = true;
  };
  return show;
}
