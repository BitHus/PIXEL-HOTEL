// The hotbar (step 5): one row of HOTBAR_SLOTS square slots, centered at the bottom, in a dark
// wood frame. Icons only; a small count in the corner for stacks. A slot whose type is not in
// the inventory (or cannot go in this room) is dimmed. The last used slot gets a bright border.
// Tap a slot: place that item, or (step 9b) pick that seed for planting (main.ts). Long-press a slot: move it back to the bag. Number keys
// tap a slot. Slots carry data-area="hotbar" so a stack dragged from the bag can drop on them.

import { setRank } from './rank.ts';
import { HOTBAR_SLOTS, isMaterialId } from '@pixel-hotel/shared';
import { el, typing } from './dom.ts';
import { furnitureIconUrl, materialIconUrl } from './itemIcon.ts';
import { attachPress } from './press.ts';

export interface HotbarHooks {
  /** Read live overlay state for shortcuts only. Pointer taps still work in the bag. */
  overlays?: { menu: { readonly isOpen: boolean }; panels: { readonly open: string | null } };
  onTap(index: number): void;
  onHold(index: number): void;
}

export interface HotbarSlotView {
  typeId: string | null;
  icon?: string;
  count: number;
  /** False when it cannot be placed now (none left, or wrong room). */
  usable: boolean;
  /** Shown at 0 too (the potions and the lunch box of a run). */
  keep?: boolean;
  name: string;
}

export interface Hotbar {
  readonly el: HTMLElement;
  refresh(slots: readonly HotbarSlotView[]): void;
  setHidden(hidden: boolean): void;
  setSelected(index: number | null): void;
  /** Highlights the slots while an item is being put in the hotbar. */
  setChoosing(on: boolean): void;
}

/** Also accept the physical number row on layouts where the unshifted key is a symbol. */
export function hotbarKey(key: string, code: string, count: number, overlays?: HotbarHooks['overlays']): number | null {
  if (overlays && (overlays.menu.isOpen || overlays.panels.open !== null)) return null;
  const digit = /^[1-9]$/.test(key) ? key : /^Digit[1-9]$/.test(code) ? code.slice(-1) : '';
  return digit && Number(digit) <= count ? Number(digit) - 1 : null;
}

export function createHotbar(parent: HTMLElement, hooks: HotbarHooks, capacity = HOTBAR_SLOTS): Hotbar {
  const bar = el('div', 'ui-hud hotbar');
  let countShown = capacity;
  // The name plate above the selected slot (a pure view of the slot names the client already passes).
  const plate = el('div', 'plate hotbar-name');
  plate.hidden = true;
  plate.setAttribute('aria-hidden', 'true');
  let selected: number | null = null;
  const names: string[] = [];
  plate.style.transform = 'translateX(-50%)';
  const showName = (): void => {
    const n = selected === null ? '' : (names[selected] ?? '');
    // CALM PLACES 20 DEC: a new name replays the plate's show (3D CSS fades it out after a few seconds: hud3d calm rules).
    if (plate.textContent !== n || plate.dataset.slot !== String(selected)) {
      plate.classList.remove('fresh');
      void plate.offsetWidth;
      plate.classList.add('fresh');
    }
    plate.dataset.slot = String(selected);
    plate.textContent = n;
    plate.hidden = n === '';
    // Centred over the chosen slot (the bar is the plate's offset parent).
    const slot = selected === null ? undefined : slots[selected]?.root;
    if (!slot) return;
    // FIRST HOUR 18 DEC (tester: 'Turnip seeds x3' over the first slot ran off the left edge): the plate stays 4 px inside the screen.
    const want = slot.offsetLeft + slot.offsetWidth / 2;
    const half = plate.offsetWidth / 2;
    const barLeft = bar.getBoundingClientRect().left;
    let lo = 4 + half - barLeft;
    let hi = window.innerWidth - 4 - half - barLeft;
    // HUD 27 DEC (S27b-6: 'Dirt block x19' lay over Jump and the hand): it also ends beside the round buttons in the corner (left-handed: the other side).
    for (const b of document.querySelectorAll('.hb3d > button')) {
      const r = b.getBoundingClientRect();
      if (r.width === 0) continue;
      if ((r.left + r.right) / 2 > window.innerWidth / 2) hi = Math.min(hi, r.left - 6 - half - barLeft);
      else lo = Math.max(lo, r.right + 6 + half - barLeft);
    }
    plate.style.left = `${half > 0 && lo <= hi ? Math.min(hi, Math.max(lo, want)) : want}px`;
  };
  const slots: { root: HTMLElement; img: HTMLImageElement; count: HTMLElement }[] = [];
  for (let i = 0; i < capacity; i++) {
    const root = el('div', 'slot hotbar-slot');
    root.dataset.area = 'hotbar';
    root.dataset.index = String(i);
    root.setAttribute('role', 'button');
    const img = el('img', 'slot-icon');
    img.alt = '';
    img.draggable = false;
    const count = el('span', 'slot-count');
    root.append(el('span', 'slot-key', String(i + 1)), img, count);
    attachPress(root, { onTap: () => hooks.onTap(i), onHold: () => hooks.onHold(i) });
    // Press feedback under 100 ms: the slot sinks while the finger is down (skin.css .pressed).
    const release = (): void => root.classList.remove('pressed');
    root.addEventListener('pointerdown', () => root.classList.add('pressed'));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(ev, release);
    bar.appendChild(root);
    root.classList.add('is-empty');
    slots.push({ root, img, count });
  }
  bar.appendChild(plate);
  parent.appendChild(bar);

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e) || e.target instanceof HTMLSelectElement || bar.hidden) return;
    const index = hotbarKey(e.key, e.code, countShown, hooks.overlays);
    if (index !== null && slots[index]?.root.getClientRects().length) hooks.onTap(index);
  });

  return {
    el: bar,
    refresh(views) {
      if (capacity > HOTBAR_SLOTS) {
        countShown = Math.min(capacity, views.length);
        bar.classList.toggle('hotbar-wide', countShown > HOTBAR_SLOTS);
        slots.forEach(({ root }, i) => {
          if (i >= countShown) root.remove();
          else if (!root.parentElement) bar.insertBefore(root, plate);
        });
      }
      views.forEach((view, i) => {
        const v = view.count > 0 || view.keep ? view : { ...view, typeId: null };
        const s = slots[i];
        if (!s) return;
        s.img.hidden = v.typeId === null;
        if (v.typeId !== null) s.img.src = v.icon ?? (isMaterialId(v.typeId) ? materialIconUrl(v.typeId) : furnitureIconUrl(v.typeId));
        else {
          s.img.removeAttribute('src');
          if (selected === i) { selected = null; s.root.classList.remove('selected', 'just-selected'); }
        }
        // Every stack shows its count: seeds always (also 1), furniture from 2.
        s.count.textContent = v.typeId !== null && (v.count > 1 || (isMaterialId(v.typeId) && v.count > 0) || (view.keep && v.typeId.startsWith('@'))) ? String(v.count) : '';
        s.root.classList.toggle('dim', v.typeId !== null && !v.usable);
        setRank(s.root, v.typeId);
        s.root.title = v.typeId === null ? 'Empty slot' : `${v.name} (${v.count})`;
        s.root.classList.toggle('is-empty', v.typeId === null);
        names[i] = v.typeId === null ? '' : v.count > 1 ? `${v.name} x${v.count}` : v.name;
      });
      showName();
    },
    setHidden(hidden) {
      bar.hidden = hidden;
    },
    setSelected(index) {
      slots.forEach((s, i) => {
        const was = s.root.classList.contains('selected');
        s.root.classList.toggle('selected', i === index);
        // A short stepped pop on the newly chosen slot (skin.css .just-selected).
        if (i === index && !was) {
          s.root.classList.remove('just-selected');
          void s.root.offsetWidth;
          s.root.classList.add('just-selected');
        }
      });
      selected = index;
      showName();
    },
    setChoosing(on) {
      bar.classList.toggle('choosing', on);
    },
  };
}
