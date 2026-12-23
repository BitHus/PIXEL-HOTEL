// Tiny DOM helpers for the HTML UI overlay. Every button uses the shared frame style (ui.css).

import { pixelIcon, type IconName } from './pixelIcons.ts';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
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

/** True when a key event comes from a text field (game keys are ignored then). */
export function typing(e: KeyboardEvent): boolean {
  const t = e.target;
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable);
}
