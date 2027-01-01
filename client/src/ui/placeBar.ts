// The floating button bar shown while placing (step 4b): ✓ Place, ↻ Rotate, ✗ Cancel, just above
// the ghost. ✓ is disabled while the ghost is red. Keys: Enter, R, Escape.

import type { Rect } from '@pixel-hotel/shared';
import { anchorAbove } from './anchorAbove.ts';
import { setHidden, typing } from './dom.ts';

export interface PlaceBarHooks {
  onPlace(): void;
  onRotate(): void;
  onCancel(): void;
  /** 3D (RUN 3D-1 #12): docked at the bottom edge above the hotbar with a word under each glyph (2D: floats over the ghost). */
  docked?: boolean;
}

export interface PlaceBar {
  /** Shows the bar above `ghost` (screen rect), or hides it when null. */
  update(ghost: Rect | null, valid: boolean): void;
  /** The Rotate button (FP1: 3D build mode adds hold = spin to it). */
  readonly rotateButton: HTMLButtonElement;
}

function button(text: string, title: string, cls: string, onClick: () => void, word = ''): HTMLButtonElement {
  const b = document.createElement('button');
  // The word shows only when the bar is docked (CSS .float-bar.docked .fb-word).
  const glyph = document.createElement('span');
  glyph.className = 'fb-glyph';
  glyph.textContent = text;
  const label = document.createElement('span');
  label.className = 'fb-word';
  label.textContent = word;
  b.append(glyph, label);
  b.title = title;
  b.setAttribute('aria-label', title);
  b.className = cls;
  b.addEventListener('mousedown', (e) => e.preventDefault()); // the mouse gives no focus: Enter keeps meaning Place
  b.addEventListener('click', onClick);
  return b;
}

export function createPlaceBar(parent: HTMLElement, hooks: PlaceBarHooks): PlaceBar {
  const bar = document.createElement('div');
  bar.className = hooks.docked ? 'float-bar place-bar docked' : 'float-bar place-bar';
  const place = button('✓', 'Place (Enter)', 'ok', () => hooks.onPlace(), 'Place');
  const rotate = button('↻', 'Rotate (R)', '', () => hooks.onRotate(), 'Rotate');
  const cancel = button('✗', 'Cancel (Esc)', 'no', () => hooks.onCancel(), 'Cancel');
  bar.append(place, rotate, cancel);
  bar.hidden = true;
  parent.appendChild(bar);

  window.addEventListener('keydown', (e) => {
    if (bar.hidden || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    const k = e.key.toLowerCase();
    if (k === 'enter' && (bar.contains(e.target as Node | null) || (e.target as HTMLElement | null)?.tagName === 'BUTTON')) return; // Tab chose a button: Enter is that button
    if (k === 'enter') hooks.onPlace();
    else if (k === 'r') hooks.onRotate();
    else if (k === 'escape') hooks.onCancel();
    else return;
    e.preventDefault();
  });

  return {
    rotateButton: rotate,
    update(ghost, valid) {
      setHidden(bar, ghost === null);
      if (!ghost) return;
      place.disabled = !valid;
      if (!hooks.docked) anchorAbove(bar, ghost);
    },
  };
}
