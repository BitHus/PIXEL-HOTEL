// Tiny DOM helpers for the HTML UI overlay. Every button uses the shared frame style (ui.css).

import { pixelIcon, type IconName } from './pixelIcons.ts';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** Hides or shows `e`, writing only a change. `hidden = true` on a hidden thing is a new write to the browser: every ':has(... [hidden])' rule is
 *  matched again for the whole screen (25 Dec: 60 to 90 ms a time on a slow phone). For anything that runs per frame or on a clock. */
export function setHidden(e: HTMLElement, hidden: boolean): void {
  if (e.hidden !== hidden) e.hidden = hidden;
}

/** A framed text button. */
export function textButton(text: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', `btn ${cls}`.trim(), text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** A framed square icon button; `title` is the tooltip (desktop) and the accessible name. */
export function iconButton(icon: IconName, title: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', `btn icon-btn ${cls}`.trim());
  b.type = 'button';
  b.title = title;
  b.setAttribute('aria-label', title);
  // The short word under the icon on a phone (sizes.css); the old 'map' icon is the Worlds button now.
  b.dataset.label = icon === 'map' || icon === 'worlds' ? 'Worlds' : (title.split(/[ (:,]/)[0] ?? '');
  b.appendChild(pixelIcon(icon));
  b.addEventListener('click', onClick);
  return b;
}

/** A tap on the dim around a sheet closes it. It waits for the click: closing on the press let a finger's click fall through onto the button
 * under the dim (tester 23 Dec: 'Climb out' under 'Are you stuck?'). A press that began on the sheet, or before it opened, never closes it. */
export function onShadeTap(shade: HTMLElement, close: () => void): void {
  let down = false;
  shade.addEventListener('pointerdown', (e) => {
    down = e.target === shade;
  });
  shade.addEventListener('click', (e) => {
    if (down && e.target === shade) close();
    down = false;
  });
}

/** Only handle plain keys on the current surface. A panel must not operate the HUD behind it. */
export function actionKey(e: KeyboardEvent, key: string, target: HTMLElement): boolean {
  if (e.key.toLowerCase() !== key || e.defaultPrevented || e.repeat || e.isComposing ||
      e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || typing(e) || e.target instanceof HTMLSelectElement) return false;
  if (!target.isConnected || target.matches(':disabled, [aria-disabled="true"]') ||
      target.closest('[hidden], [inert], .panel-leaving') || !target.getClientRects().length ||
      getComputedStyle(target).visibility !== 'visible') return false;
  const front = document.querySelectorAll('.panel:not([hidden]), .confirm-shade, [role="dialog"], [role="alertdialog"]');
  for (const layer of front) {
    if (!layer.contains(target) && !layer.closest('[hidden]') && layer.getClientRects().length && getComputedStyle(layer).visibility === 'visible') return false;
  }
  e.preventDefault();
  return true;
}

/** Move focus only. Enter still activates the focused button through its normal click. */
export function stepChoice(e: KeyboardEvent, panel: HTMLElement, selector: string): HTMLButtonElement | undefined {
  const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
  if (!step || !actionKey(e, e.key.toLowerCase(), panel)) return;
  e.stopImmediatePropagation(); // arrow keys also steer the player
  const choices = Array.from(panel.querySelectorAll<HTMLButtonElement>(selector)).filter(b => !b.disabled && b.getClientRects().length);
  const index = choices.findIndex(b => b === document.activeElement);
  const next = choices[index < 0 ? (step > 0 ? 0 : choices.length - 1) : (index + step + choices.length) % choices.length];
  next?.focus();
  return next;
}

/** True when a key event comes from a text field (game keys are ignored then). */
export function typing(e: KeyboardEvent): boolean {
  const t = e.target;
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable);
}
