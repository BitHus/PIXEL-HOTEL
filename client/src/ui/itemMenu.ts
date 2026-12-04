// The item menu (build mode only): tap or long-press a placed item to select it and a small menu
// pops up above it: Rotate, Pick up, with an info card on the side showing the item's name. There
// is no Move button (owner, after 9e): a selected item moves by dragging it, or by tapping the
// spot where it should go.
// main.ts closes it when the player taps elsewhere or leaves build mode.

import type { FurnitureType, Rect } from '@pixel-hotel/shared';
import { anchorAbove } from './anchorAbove.ts';

export interface ItemMenuHooks {
  onRotate(uid: number): void;
  onPickUp(uid: number): void;
  /** Build helpers (3D, H3): "Copy" places another of the same type from the bag; "Centre" centres a wall item on its wall. Both stay hidden until setActions shows them. */
  onDuplicate?(uid: number): void;
  onAlign?(uid: number): void;
  /** 3D (RUN 3D-1 #12): the menu docks at the bottom edge above the hotbar (it does not float over the room) and every button
   *  shows its word under the glyph; the name sits on its own line above the buttons. 2D leaves it off (floating, glyphs only). */
  docked?: boolean;
}

export interface ItemMenu {
  /** The uid of the item the menu is open for, or null. */
  readonly uid: number | null;
  /** canPick: false hides Pick up (the old counter, the last bar piece of a tavern: shared canPickUp). */
  open(uid: number, type: FurnitureType, canPick?: boolean, line?: string | null): void;
  close(): void;
  /** Shows the build helper buttons for the open item: duplicate 'on' | 'dim' (greyed: none in the bag; a tap still calls onDuplicate so it can say so) | null (hidden), and the centre button. */
  setActions(a: { duplicate: 'on' | 'dim' | null; align: boolean }): void;
  /** Keeps the menu above the item (screen rect); call every frame. */
  follow(item: Rect | null): void;
  /** The Rotate button (FP1: 3D build mode adds hold = spin to it). */
  readonly rotateButton: HTMLButtonElement;
}

function button(icon: string, title: string, onClick: () => void, word = title): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = 'round';
  // The word shows only when the menu is docked (CSS .float-bar.docked .fb-word).
  const glyph = document.createElement('span');
  glyph.className = 'fb-glyph';
  glyph.textContent = icon;
  const label = document.createElement('span');
  label.className = 'fb-word';
  label.textContent = word;
  b.append(glyph, label);
  b.title = title;
  b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}

export function createItemMenu(parent: HTMLElement, hooks: ItemMenuHooks): ItemMenu {
  const menu = document.createElement('div');
  menu.className = hooks.docked ? 'float-bar item-menu docked' : 'float-bar item-menu';
  const card = document.createElement('div');
  card.className = 'item-card';
  const name = document.createElement('div');
  name.className = 'item-name';
  // An optional second line (build mode: the comfort of a tavern seat). Empty = hidden.
  const line = document.createElement('span');
  line.className = 'item-line';
  card.append(name, line);
  const buttons = document.createElement('div');
  buttons.className = 'item-buttons';

  let uid: number | null = null;
  const act = (f: (uid: number) => void) => () => {
    if (uid !== null) f(uid);
  };
  const pickUp = button('⤓', 'Pick up', act(hooks.onPickUp));
  const done = button('✓', 'Done', () => self.close());
  done.classList.add('ok');
  const dupe = button('⧉', 'Duplicate: place another of this type from your bag', act((u) => hooks.onDuplicate?.(u)), 'Copy');
  const align = button('↔', 'Align to centre of the wall', act((u) => hooks.onAlign?.(u)), 'Centre');
  dupe.hidden = true;
  align.hidden = true;
  const rotate = button('↻', 'Rotate', act(hooks.onRotate));
  buttons.append(rotate, dupe, align, done, pickUp);
  menu.append(buttons, card);
  menu.hidden = true;
  parent.appendChild(menu);

  window.addEventListener('keydown', (e) => {
    if (uid !== null && e.key === 'Escape') self.close();
  });

  const self: ItemMenu = {
    rotateButton: rotate,
    get uid() {
      return uid;
    },
    open(next, type, canPick = type.noPickup !== true, extra = null) {
      uid = next;
      name.textContent = type.name;
      line.textContent = extra ?? '';
      line.hidden = !extra;
      // The last bar piece of a tavern (and the old counter) can be moved and rotated, never picked up.
      pickUp.hidden = !canPick;
      dupe.hidden = true;
      align.hidden = true;
      menu.hidden = false;
    },
    setActions(a) {
      dupe.hidden = a.duplicate === null || !hooks.onDuplicate;
      dupe.classList.toggle('dim', a.duplicate === 'dim');
      dupe.setAttribute('aria-disabled', String(a.duplicate === 'dim'));
      align.hidden = !a.align || !hooks.onAlign;
    },
    close() {
      uid = null;
      menu.hidden = true;
    },
    follow(item) {
      if (uid === null) return;
      if (!item) return self.close();
      if (!hooks.docked) anchorAbove(menu, item);
    },
  };
  return self;
}
