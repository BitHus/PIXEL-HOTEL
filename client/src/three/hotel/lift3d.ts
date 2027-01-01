// THE LIFT PLATE (GH3, docs/PLAN-GRAND-HOTEL.md 3): a bottom sheet (Lantern Dark, brass trim, at most 372 px tall, above the hotbar) with a
// column of round brass keys: L Lobby, 1 Lantern Landing, 2 Kettle Landing, * My room, ? Find a room. The floor you are on is lit and
// disabled. It closes on a tap outside, on Escape and when the avatar walks off the lift spot (hotel3d.ts). PC: 1, 2, L keys. Landscape
// phone: a left side sheet 280 px wide (CSS). The rows come from shared grandHotel.ts liftButtons; no rules here.
import type { LiftButton } from '@pixel-hotel/shared';
import { el, typing } from '../../ui/dom.ts';
import './lift3d.css';

export interface LiftSheet {
  readonly isOpen: boolean;
  open(buttons: readonly LiftButton[]): void;
  close(): void;
}

export function createLiftSheet(ui: HTMLElement, pick: (id: LiftButton['id']) => void): LiftSheet {
  const root = el('div', 'hotel-lift ui-panel');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Lift');
  const head = el('div', 'hl-head');
  const title = el('h2', 'hl-title plate', 'Lift');
  const x = el('button', 'btn hl-close', 'Close');
  x.type = 'button';
  x.addEventListener('click', () => close());
  head.append(title, x);
  const list = el('div', 'hl-list');
  root.append(head, list);
  ui.appendChild(root);
  let rows: readonly LiftButton[] = [];

  const choose = (b: LiftButton): void => {
    if (b.current) return;
    close();
    pick(b.id);
  };
  const outside = (e: PointerEvent): void => {
    if (!root.hidden && !root.contains(e.target as Node)) close();
  };
  const keys = (e: KeyboardEvent): void => {
    if (root.hidden || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typing(e)) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      return close();
    }
    const k = e.key.toUpperCase();
    const b = rows.find((r) => r.key === k);
    if (b) {
      e.preventDefault();
      e.stopImmediatePropagation(); // Lift floors also have hotbar numbers.
      if (!e.repeat) choose(b);
    }
  };

  function close(): void {
    if (root.hidden) return;
    root.hidden = true;
    removeEventListener('pointerdown', outside, true);
    removeEventListener('keydown', keys, true);
  }

  return {
    get isOpen() {
      return !root.hidden;
    },
    open(buttons) {
      rows = buttons;
      list.replaceChildren(
        ...buttons.map((b) => {
          const r = el('button', `hl-row${b.current ? ' current' : ''}`);
          r.type = 'button';
          r.disabled = b.current;
          r.append(el('span', 'hl-key', b.key), el('span', 'hl-label', b.label), el('span', 'hl-sub', b.current ? 'You are here' : b.sub));
          r.addEventListener('click', () => choose(b));
          return r;
        }),
      );
      if (!root.hidden) return;
      root.hidden = false;
      // The press that opened it must not close it: listen from the next frame.
      requestAnimationFrame(() => {
        if (root.hidden) return;
        addEventListener('pointerdown', outside, true);
        addEventListener('keydown', keys, true);
      });
    },
    close,
  };
}
