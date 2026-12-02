// INVENTORY DRAWER (2.19, owner 1 Dec: "the inventory you slide UP"; NOTES 3D DRAWERS; patterns of Growtopia / Pixel Worlds, our own look).
// The hotbar row is the drawer's PEEK and stays as it is; a grab handle sits on its top edge. Drag the handle (or swipe up on the hotbar
// with a finger), tap the Bag button or press I: a Lantern Dark sheet slides up under the hotbar, which rides on its top edge. In it: tabs
// (All, Blocks, Seeds, Food & drink, Furniture, Clothes, Other), a search field, a dense grid of icons with counts and rank borders, and
// the picked item's line with its actions (Place / Hold, Hotbar or To bag, Card, Drop). Drag the handle down, tap outside, Escape or I
// closes it. The model (which stacks under which tab) is inventoryModel3d.ts; the GameAPI calls stay in inventory3d.ts.
import { getMaterialType, isMaterialId, type MaterialId } from '@pixel-hotel/shared';
import { el, typing } from '../../ui/dom.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { attachItemTip, tipItem } from '../../ui/itemTip.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import { setRank } from '../../ui/rank.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import { createDrawer, inventorySpan, type Drawer } from '../core/drawer3d.ts';
import { filterEntries, INV_TAB_LABEL, INV_TABS, tabCounts, type InvEntry, type InvTab } from './inventoryModel3d.ts';
import './inventoryDrawer3d.css';

const TAB_ICON: Record<InvTab, IconName> = {
  all: 'bag',
  blocks: 'bricks',
  seeds: 'sprout',
  food: 'food',
  furniture: 'chair',
  clothes: 'shirt',
  other: 'wood',
};

/** The top bar's height plus a gap: the lifted hotbar never goes under it (CSS px). */
const TOP_CLEAR = 60;

export interface InventoryDrawerHooks {
  ui: HTMLElement;
  /** The hotbar element: the peek row (the handle goes on it, it rides up with the sheet). */
  hotbar: HTMLElement;
  /** The Bag button at the hotbar's right end (toggles the drawer). */
  bagButton: HTMLElement;
  /** May the drawer open now (no run, not placing or painting)? */
  canOpen(): boolean;
  /** The drawer settled open or closed. */
  changed(open: boolean): void;
  /** Furniture: start placing it (the drawer closes). */
  place(id: string): void;
  /** A block or seed: hold it (the drawer closes); false = this place does not take it. */
  hold(id: string): boolean;
  /** Put a bag stack into hotbar slot `slot` (0-based). */
  toHotbar(e: InvEntry, slot: number): void;
  /** Move a hotbar stack back to the bag. */
  toBag(e: InvEntry): void;
  /** The item card. */
  card(id: string): void;
  /** The Drop dialog (materials only). */
  drop(id: string): void;
  /** Can this material be dropped here (a room with floor drops, not noDrop)? */
  canDrop(id: string): boolean;
  /** Is this furniture placeable in the room now (dims the cell otherwise)? */
  usable(id: string): boolean;
  /** The hotbar shows that it is waiting for a slot. */
  choosing(on: boolean): void;
}

export interface InventoryDrawer {
  readonly drawer: Drawer;
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** True while a stack waits for a hotbar slot (the hotbar's tap goes to assignTo). */
  readonly assigning: boolean;
  assignTo(slot: number): void;
  /** New stacks (after any inventory change). */
  refresh(entries: readonly InvEntry[]): void;
}

const iconOf = (e: InvEntry): string =>
  e.kind === 'clothes' ? clothingIconUrl(e.id) : e.kind === 'material' ? materialIconUrl(e.id as MaterialId) : furnitureIconUrl(e.id);

const isHoldable = (e: InvEntry): boolean => e.kind === 'material' && (e.tab === 'blocks' || e.tab === 'seeds');
/** Furniture, blocks and seeds can sit in the hotbar; other materials and clothes cannot. */
const hotbarable = (e: InvEntry): boolean => e.kind === 'furniture' || isHoldable(e);

export function createInventoryDrawer(h: InventoryDrawerHooks): InventoryDrawer {
  const back = el('div', 'inv3d-back');
  back.hidden = true;
  const sheet = el('div', 'ui-panel inv3d');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Inventory');
  const tabsRow = el('div', 'inv3d-tabs');
  tabsRow.setAttribute('role', 'tablist');
  const find = el('input', 'inv3d-find');
  find.type = 'search';
  find.placeholder = 'Find';
  find.setAttribute('aria-label', 'Find an item');
  find.maxLength = 24;
  const head = el('div', 'inv3d-head');
  head.append(tabsRow, find);
  const grid = el('div', 'inv3d-grid');
  attachItemTip(grid, h.ui);
  const empty = el('div', 'inv3d-empty');
  const info = el('div', 'inv3d-info');
  sheet.append(head, grid, info);
  h.ui.append(back, sheet);

  const handle = el('div', 'inv3d-handle');
  handle.setAttribute('role', 'button');
  handle.setAttribute('aria-label', 'Inventory: drag up or tap');
  handle.title = 'Inventory (I): drag up';
  handle.append(el('span', 'inv3d-grip'));
  h.hotbar.append(handle);

  let tab: InvTab = 'all';
  let query = '';
  let entries: readonly InvEntry[] = [];
  let picked: string | null = null;
  let assign: InvEntry | null = null;

  const tabButtons = new Map<InvTab, { b: HTMLButtonElement; n: HTMLElement }>();
  for (const t of INV_TABS) {
    const b = el('button', 'btn inv3d-tab');
    b.type = 'button';
    b.dataset.tab = t;
    b.setAttribute('role', 'tab');
    b.title = INV_TAB_LABEL[t];
    b.setAttribute('aria-label', INV_TAB_LABEL[t]);
    const n = el('span', 'inv3d-tab-n');
    b.append(pixelIcon(TAB_ICON[t]), el('span', 'inv3d-tab-name', INV_TAB_LABEL[t]), n);
    b.addEventListener('click', () => {
      tab = t;
      draw();
    });
    tabButtons.set(t, { b, n });
    tabsRow.append(b);
  }
  find.addEventListener('input', () => {
    query = find.value;
    draw();
  });
  find.addEventListener('keydown', (e) => {
    // Keys typed here are the field's (I, digits, WASD): only Escape leaves it.
    if (e.key === 'Escape') {
      find.blur();
      return;
    }
    e.stopPropagation();
  });

  const setAssign = (e: InvEntry | null): void => {
    assign = e;
    h.choosing(e !== null);
    drawInfo();
  };

  const button = (label: string, title: string, on: () => void, cls = ''): HTMLButtonElement => {
    const b = el('button', `btn small inv3d-act ${cls}`.trim(), label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', on);
    return b;
  };

  function drawInfo(): void {
    const e = entries.find((x) => x.id === picked);
    if (!e) {
      info.replaceChildren(el('span', 'inv3d-hint', entries.length === 0 ? 'Your bag is empty.' : 'Tap an item to see what you can do with it.'));
      return;
    }
    if (assign && assign.id === e.id) {
      info.replaceChildren(rarityNameEl(e.name, e.rank), el('span', 'inv3d-hint', ': tap a hotbar slot (1 to 6).'), button('Cancel', 'Keep it where it is', () => setAssign(null), 'quiet'));
      return;
    }
    const icon = el('img', 'inv3d-info-icon');
    icon.src = iconOf(e);
    icon.alt = '';
    const words = el('span', 'inv3d-info-words');
    const sub = e.kind === 'clothes' ? `spare x${e.count}` : `x${e.count}${e.kind === 'material' ? `, worth ${getMaterialType(e.id as MaterialId).baseValue} gems each` : ''}`;
    words.append(rarityNameEl(e.name, e.rank), el('span', 'inv3d-info-sub', sub));
    const acts = el('span', 'inv3d-acts');
    if (e.kind === 'furniture') {
      const b = button('Place', 'Place it in this room', () => {
        d.close();
        h.place(e.id);
      }, 'primary');
      b.disabled = e.count === 0 || !h.usable(e.id);
      acts.append(b);
    } else if (isHoldable(e)) {
      const b = button('Hold', e.tab === 'seeds' ? 'Hold the seed to plant it' : 'Hold the block to build with it', () => {
        if (h.hold(e.id)) d.close();
      }, 'primary');
      b.disabled = e.count === 0;
      acts.append(b);
    }
    if (e.hotbar !== null) acts.append(button('To bag', 'Take it off the hotbar', () => h.toBag(e)));
    else if (hotbarable(e) && e.bagSlot) acts.append(button('Hotbar', 'Put it in a hotbar slot', () => setAssign(e)));
    if (e.kind !== 'clothes') acts.append(button('Card', 'What it is made from and used in', () => h.card(e.id)));
    if (e.kind === 'material' && isMaterialId(e.id) && h.canDrop(e.id) && e.count > 0) acts.append(button('Drop', 'Drop some on the floor at your feet', () => h.drop(e.id), 'inv3d-drop'));
    info.replaceChildren(icon, words, acts);
  }

  function draw(): void {
    const counts = tabCounts(entries);
    for (const [t, { b, n }] of tabButtons) {
      const on = t === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
      n.textContent = counts[t] > 0 ? String(counts[t]) : '';
      b.classList.toggle('none', counts[t] === 0 && t !== 'all');
    }
    const shown = filterEntries(entries, tab, query);
    if (picked !== null && !entries.some((e) => e.id === picked)) picked = null;
    const cells = shown.map((e) => {
      const c = el('button', 'inv3d-cell');
      c.type = 'button';
      c.dataset.id = e.id;
      if (e.kind !== 'clothes') tipItem(c, e.id); // 3.15b: hold a cell = item card
      c.title = `${e.name} (${e.count})`;
      c.setAttribute('aria-label', `${e.name}, ${e.count}`);
      setRank(c, e.id, e.rank);
      const img = el('img', 'inv3d-icon');
      img.src = iconOf(e);
      img.alt = '';
      img.draggable = false;
      c.append(img);
      if (e.count > 1 || (e.kind === 'material' && e.count > 0)) c.append(el('span', 'inv3d-n', String(e.count)));
      if (e.hotbar !== null) c.append(el('span', 'inv3d-key', String(e.hotbar + 1)));
      c.classList.toggle('dim', e.count === 0 || (e.kind === 'furniture' && !h.usable(e.id)));
      c.classList.toggle('picked', e.id === picked);
      c.addEventListener('click', () => {
        picked = picked === e.id ? null : e.id;
        if (assign && assign.id !== picked) setAssign(null);
        for (const o of grid.querySelectorAll('.inv3d-cell.picked')) o.classList.remove('picked');
        if (picked) c.classList.add('picked');
        drawInfo();
      });
      return c;
    });
    empty.textContent = entries.length === 0 ? 'Nothing here yet.' : query.trim() !== '' ? 'Nothing by that name.' : `No ${INV_TAB_LABEL[tab].toLowerCase()} in your bag.`;
    grid.replaceChildren(...(cells.length > 0 ? cells : [empty]));
    drawInfo();
  }

  const lifted = (): number => {
    const bar = h.hotbar.offsetHeight || 52;
    return inventorySpan(innerHeight, bar, TOP_CLEAR);
  };
  const d = createDrawer({
    side: 'bottom',
    span: lifted,
    canOpen: h.canOpen,
    apply(p, animate) {
      const span = lifted();
      sheet.style.setProperty('--inv-span', `${span}px`);
      const k = animate ? 'add' : 'remove';
      sheet.classList[k]('drawer-anim');
      h.hotbar.classList[k]('drawer-anim');
      // The sheet comes up from below the screen; the hotbar rides on its top edge.
      sheet.style.transform = `translate(-50%, ${Math.round((1 - p) * (span + 12))}px)`;
      h.hotbar.style.transform = `translate(-50%, ${-Math.round(p * span)}px)`;
      sheet.style.visibility = p > 0 ? 'visible' : 'hidden';
      back.hidden = p <= 0;
      h.ui.classList.toggle('inv3d-on', p > 0);
    },
    changed(open) {
      h.bagButton.classList.toggle('on', open);
      if (!open) {
        setAssign(null);
        find.blur();
      } else draw();
      h.changed(open);
    },
  });
  d.grab(handle);
  // A finger swipe up on the hotbar row also opens (a tap still picks the slot); the mouse drags slots, so it uses the handle.
  d.grab(h.hotbar, { touchOnly: true, tap: () => {} });
  back.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    d.close();
  });
  window.addEventListener('resize', () => d.relayout());
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !d.isOpen || typing(e)) return;
      if (document.querySelector('.confirm-shade')) return; // the item card or the Drop dialog closes first
      e.stopImmediatePropagation();
      d.close();
    },
    true,
  );

  draw();
  return {
    drawer: d,
    get isOpen() {
      return d.isOpen;
    },
    open: () => d.open(),
    close: () => d.close(),
    toggle: () => d.toggle(),
    get assigning() {
      return assign !== null;
    },
    assignTo(slot) {
      const e = assign;
      setAssign(null);
      if (e) h.toHotbar(e, slot);
    },
    refresh(next) {
      entries = next;
      if (assign && !entries.some((e) => e.id === assign?.id && e.bagSlot)) setAssign(null);
      draw();
    },
  };
}
