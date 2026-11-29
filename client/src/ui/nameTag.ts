// The name tag above an avatar (step 9g-1, Settings -> Name tags). One HTML plate (.nametag in ui.css) placed in screen px each frame.
// RUN 16: the plate gives way (is not drawn) while it would sit under the orders strip or its tray chips (`avoid`).

import type { Point } from '@pixel-hotel/shared';
import { el } from './dom.ts';

export interface NameTag {
  setEnabled(on: boolean): void;
  /** `at`: screen point just under the avatar's feet (null hides the tag, e.g. in the dungeon). */
  update(name: string, at: Point | null): void;
}

export interface PlateRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** True when the plate overlaps one of the rects (grown by `pad` px): then the plate gives way. Empty rects never block. */
export function plateBlocked(plate: PlateRect, avoid: readonly PlateRect[], pad = 4): boolean {
  return avoid.some(
    (r) => r.right > r.left && r.bottom > r.top && plate.left < r.right + pad && plate.right > r.left - pad && plate.top < r.bottom + pad && plate.bottom > r.top - pad,
  );
}

/** The orders strip and its tray chips while they show (the strip lives in the tavern; looked up once it exists). */
export function ordersStripAvoid(): () => PlateRect[] {
  let strip: HTMLElement | null = null;
  return () => {
    strip ??= document.querySelector<HTMLElement>('.orders-strip');
    if (!strip || strip.hidden) return [];
    return [strip.getBoundingClientRect()];
  };
}

export function createNameTag(parent: HTMLElement, enabled: boolean, avoid: () => readonly PlateRect[] = () => []): NameTag {
  const tag = el('div', 'nametag own');
  tag.hidden = true;
  parent.appendChild(tag);
  let on = enabled;
  let shownName = '';
  return {
    setEnabled(v) {
      on = v;
      if (!on) tag.hidden = true;
    },
    update(name, at) {
      if (!on || !at || name === '') {
        tag.hidden = true;
        return;
      }
      if (name !== shownName) {
        tag.textContent = name;
        shownName = name;
      }
      tag.hidden = false;
      // The plate hangs below the feet: its transform puts the bottom edge at the point, so move it down by its own height.
      tag.style.left = `${Math.round(at.x)}px`;
      tag.style.top = `${Math.round(at.y + tag.offsetHeight)}px`;
      const rects = avoid();
      tag.style.visibility = rects.length > 0 && plateBlocked(tag.getBoundingClientRect(), rects) ? 'hidden' : '';
    },
  };
}
