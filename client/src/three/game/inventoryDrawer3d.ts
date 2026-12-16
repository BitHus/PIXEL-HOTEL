import { bagBait, createBagFishGoal, setBagBait } from './bagBait.ts';
// INVENTORY DRAWER (2.19, owner 1 Dec: "the inventory you slide UP"; NOTES 3D DRAWERS; patterns of Growtopia / Pixel Worlds, our own look).
// The hotbar row is the drawer's PEEK and stays as it is; a grab handle sits on its top edge. Drag the handle (or swipe up on the hotbar
// with a finger), tap the Bag button or press I: a Lantern Dark sheet slides up under the hotbar, which rides on its top edge. In it: tabs
// (All, Blocks, Seeds, Food & drink, Furniture, Clothes, Other), a search field, a dense grid of icons with counts and rank borders, and
// the picked item's line with its actions (Place, Off hotbar, Keep, Card, Drop). BAG 10 DEC (owner): a TAP on a furniture piece, block or
// seed puts it ON THE HOTBAR and picks it (a block or seed goes into the hand); INSPECT = hold (finger) or right-click (mouse) = the item
// card (ui/itemTip.ts). Drag the handle down, tap outside, Escape or I closes it. The model (which stacks under which tab) is inventoryModel3d.ts; the GameAPI calls stay in inventory3d.ts.
import { baitEffectText, baitFamilyOf, HOTBAR_SLOTS, getMaterialType, isMaterialId, type MaterialId } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { moneyText } from '../../ui/moneyWord.ts';
import { el, typing } from '../../ui/dom.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl, potionIconUrl } from '../../ui/itemIcon.ts';
import { attachItemTip, tipItem } from '../../ui/itemTip.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import { buildSlot } from '../../ui/slot.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import { createDrawer, inventorySpan, type Drawer } from '../core/drawer3d.ts';
import { ownedBlockKits, type BlockKit, filterEntries, INV_TAB_LABEL, INV_TABS, parseTab, inventorySections, TAB_KEY, tabCounts, type InvEntry, type InvTab } from './inventoryModel3d.ts';
import {
  applyGains, isFavourite, isNew, markSeen, META_KEY, nextSort, parseMeta, SORT_LABEL, sortEntries, toggleFavourite, type BagMeta,
} from './inventoryMeta3d.ts';
import './inventoryDrawer3d.css';

const TAB_ICON: Record<InvTab, IconName> = {
  all: 'bag',
  blocks: 'bricks',
  seeds: 'sprout',
  bait: 'fish',
  food: 'food',
  furniture: 'chair',
  clothes: 'shirt',
  tools: 'pickaxe',
  other: 'wood',
};

/** The top bar's height plus a gap: the lifted hotbar never goes under it (CSS px). */
const TOP_CLEAR = 60;

export interface InventoryDrawerHooks {
  ui: HTMLElement;
  /** Device storage (the prefixed 3D one): the NEW marks, hearts and sort mode of this device (SH2, SH3). */
  storage: SaveStorage;
  /** SH2: is this stack held or worn right now (a check on its cell)? */
  equipped(id: string): boolean;
  /** GP3-4 COULD TRY: does this seed get a ring in Seeds (an untried splice pair with another bag seed)? Class `could-try` on its cell. */
  couldTry?(id: string): boolean;
  /** GP3-4: the player tapped a marked seed (one hint; the caller remembers its pairs). */
  couldTryLooked?(id: string): void;
  /** GP3-6 / GP3-12: the loop line for a material ("Next: Root ale at the barrel -> the taps"), or null. */
  next?(id: string): string | null;
  furnitureMix?(id: string): string | null;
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
  /** BAG 10 DEC: a tap on a furniture piece, block or seed: onto the hotbar (hotbarPutSlot) and picked; a block or seed into the hand. */
  use(e: InvEntry): void;
  equip(e: InvEntry): void;
  quick(e: InvEntry): Promise<void>;
  slotAt(index: number): InvEntry | null;
  clearQuick(e: InvEntry): void;
  action(e: InvEntry): string | null;
  /** Put a stack (from the bag or another hotbar slot) into hotbar slot `slot` (0-based). */
  toHotbar(e: InvEntry, slot: number): void;
  /** BAG 10 DEC: a hold or right-click opened an item card (the one-time hint goes). */
  inspected?(): void;
  /** BAG 10 DEC: has this device inspected an item yet (false = the hint line names the gesture)? */
  inspectKnown?(): boolean;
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
}

export interface InventoryDrawer {
  readonly drawer: Drawer;
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** New stacks (after any inventory change). */
  refresh(entries: readonly InvEntry[]): void;
}

export const bagIcon = (e: InvEntry): string =>
  e.kind === 'tool' ? e.icon! : e.kind === 'potion' ? potionIconUrl() : e.kind === 'clothes' ? clothingIconUrl(e.id) : e.kind === 'material' ? materialIconUrl(e.id as MaterialId) : furnitureIconUrl(e.id);

// SH2 badge art: tiny pixel drawings (Endesga colours), crisp at 12 px; original shapes.
const BADGE_SVG = {
  heart:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 7 6' shape-rendering='crispEdges'><path fill='#181425' d='M0 1h2V0h1v1h1V0h1v1h2v3H6v1H5v1H4V5H3V4H1V3H0z'/><path fill='#e43b44' d='M1 1h1v1h1V1h1v1h1V1h1v2H5v1H4v1H3V4H2V3H1z'/><path fill='#ff8a8f' d='M1 1h1v1H1z'/></svg>",
  check:
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 7 6' shape-rendering='crispEdges'><path fill='#181425' d='M5 0h2v2H6v1H5v1H4v1H3v1H2V5H1V4H0V2h2v1h1V2h1V1h1z'/><path fill='#63c74d' d='M5 1h1v1H5v1H4v1H3v1H2V4H1V3h1v1h1V3h1V2h1z'/></svg>",
} as const;
function badgeIcon(kind: keyof typeof BADGE_SVG, label: string): HTMLElement {
  const s = el('span', `inv3d-badge ${kind}`);
  s.title = label;
  s.style.backgroundImage = `url("data:image/svg+xml;utf8,${encodeURIComponent(BADGE_SVG[kind])}")`;
  return s;
}

const isHoldable = (e: InvEntry): boolean => e.kind === 'material' && (e.tab === 'blocks' || e.tab === 'seeds');
/** Furniture, blocks and seeds can sit in the hotbar; other materials and clothes cannot. */
const hotbarable = (e: InvEntry): boolean => e.kind === 'furniture' || isHoldable(e);

/** The chain line ("Next: A -> B -> C", shared chainLine) as a label and one span per step: the css draws a calm arrow before every
 *  later step, so a wrapped line starts with its arrow and a step stays whole when it fits. Screen readers get the plain sentence. */
function chainEl(text: string): HTMLElement {
  const box = el('span', 'inv3d-info-next');
  box.setAttribute('role', 'note');
  box.setAttribute('aria-label', text.replaceAll(' -> ', ', then '));
  const m = /^([^:]+:)\s*(.*)$/.exec(text);
  if (m) box.append(el('span', 'inv3d-next-label', m[1]!));
  for (const step of (m ? m[2]! : text).split(' -> ')) box.append(el('span', 'inv3d-next-step', step));
  return box;
}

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
  // SH3: the hotbar slots as the first row of the bag (tap a slot after picking an item to put it there; drag on a mouse) + Sort.
  const rowEl = el('div', 'inv3d-hotrow');
  const slotsEl = el('div', 'inv3d-slots');
  slotsEl.setAttribute('aria-label', 'Hotbar slots');
  const sortBtn = el('button', 'btn inv3d-sort');
  sortBtn.type = 'button';
  rowEl.append(slotsEl, sortBtn);
  // On a short screen (a phone on its side) the slot row hides (the real hotbar rides right above the sheet) and Sort moves to the head.
  const sortBtn2 = el('button', 'btn inv3d-sort inv3d-sort-head');
  sortBtn2.type = 'button';
  head.append(sortBtn2);
  const grid = el('div', 'inv3d-grid');
  let lastTap: { id: string; at: number } | null = null;
  const inspect = (id: string): void => {
    lastTap = null;
    h.card(id);
  };
  const tipOptions = { mouseHold: true, showCard: inspect };
  attachItemTip(slotsEl, h.ui, h.inspected, tipOptions);
  attachItemTip(grid, h.ui, () => {
    h.inspected?.();
    drawInfo();
  }, tipOptions);
  const empty = el('div', 'inv3d-empty');
  const info = el('div', 'inv3d-info');
  sheet.append(head, rowEl, grid, info);
  h.ui.append(back, sheet);

  const handle = el('div', 'inv3d-handle');
  handle.setAttribute('role', 'button');
  handle.setAttribute('aria-label', 'Inventory: drag up or tap');
  handle.title = 'Inventory (I): drag up';
  handle.append(el('span', 'inv3d-grip'));
  h.hotbar.append(handle);

  // D21: the drawer opens on the last chip of this device (device storage, never the save).
  let tab: InvTab = 'all';
  try {
    tab = parseTab(h.storage.get(TAB_KEY));
  } catch {
    tab = 'all';
  }
  let query = '';
  let kit: BlockKit | null = null;
  let entries: readonly InvEntry[] = [];
  let picked: string | null = null;
  let dragId: string | null = null;
  // SH2 / SH3: the per-device marks (guarded: a blocked storage just means nothing is remembered).
  let stored: string | null = null;
  try {
    stored = h.storage.get(META_KEY);
  } catch {
    stored = null;
  }
  let meta: BagMeta = parseMeta(stored);
  let firstGains = stored === null;
  const saveMeta = (): void => {
    try {
      h.storage.set(META_KEY, JSON.stringify(meta));
    } catch {
      /* not remembered */
    }
  };

  const tabButtons = new Map<InvTab, { b: HTMLButtonElement; n: HTMLElement }>();
  // The selected label expands after draw(). Keep it clear of the right fade without scrolling the page.
  function revealTab(): void {
    const button = tabButtons.get(tab)?.b;
    if (!button) return;
    const strip = tabsRow.getBoundingClientRect();
    const chip = button.getBoundingClientRect();
    const right = strip.right - parseFloat(getComputedStyle(tabsRow).paddingRight);
    if (chip.left < strip.left) tabsRow.scrollLeft -= Math.ceil(strip.left - chip.left);
    else if (chip.right > right) tabsRow.scrollLeft += Math.ceil(chip.right - right);
  }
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
      kit = null;
      grid.scrollTop = 0;
      lastTap = null;
      picked = null;
      try {
        h.storage.set(TAB_KEY, t);
      } catch {
        /* not remembered */
      }
      draw();
      revealTab();
    });
    tabButtons.set(t, { b, n });
    tabsRow.append(b);
  }
  find.addEventListener('input', () => {
    query = find.value;
    grid.scrollTop = 0;
    lastTap = null;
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

  const paintSort = (): void => {
    for (const b of [sortBtn, sortBtn2]) {
      b.replaceChildren(el('span', 'inv3d-sort-k', 'Sort'), el('span', 'inv3d-sort-v', SORT_LABEL[meta.sort]));
      b.title = `Sort: ${SORT_LABEL[meta.sort]} (tap to change)`;
      b.setAttribute('aria-label', b.title);
    }
  };
  for (const b of [sortBtn, sortBtn2])
    b.addEventListener('click', () => {
      meta = { ...meta, sort: nextSort(meta.sort) };
      saveMeta();
      draw();
    });
  const looked = (e: InvEntry): void => {
    if (!isNew(meta, e)) return;
    meta = markSeen(meta, e);
    saveMeta();
  };

  const button = (label: string, title: string, on: () => void, cls = ''): HTMLButtonElement => {
    const b = el('button', `btn small inv3d-act ${cls}`.trim(), label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', on);
    return b;
  };

  function idleHint(): string {
    return 'Tap for hotbar. Double-tap to equip. Hold for info.';
  }

  function toggleBait(e: InvEntry): void {
    const family = baitFamilyOf(e.id);
    if (!family || tab !== 'bait') return;
    setBagBait(bagBait()?.dish === e.id ? null : { dish: e.id, family });
    draw();
  }

  function drawInfo(): void {
    const e = entries.find((x) => x.id === picked);
    info.classList.toggle('equip', !!e && !!h.action(e));
    if (!e) {
      info.replaceChildren(el('span', 'inv3d-hint', entries.length === 0 ? 'Your bag is empty.' : idleHint()));
      return;
    }
    const icon = el('img', 'inv3d-info-icon');
    icon.src = bagIcon(e);
    icon.alt = '';
    const words = el('span', 'inv3d-info-words');
    const where = e.hotbar !== null ? (h.equipped(e.id) && e.kind === 'material' ? `, in your hand (slot ${e.hotbar + 1})` : `, hotbar slot ${e.hotbar + 1}`) : '';
    const family = tab === 'bait' ? baitFamilyOf(e.id) : null;
    if (family) {
      const active = bagBait()?.dish === e.id;
      const use = button(active ? 'Remove' : 'Use bait', e.name, () => toggleBait(e), 'primary');
      words.append(rarityNameEl(e.name, e.rank), el('span', 'inv3d-info-sub', baitEffectText(family)));
      info.replaceChildren(icon, words, use);
      return;
    }
    const action = h.action(e);
    const sub = action ? (h.equipped(e.id) ? 'In use' : 'Double-tap to equip') : e.kind === 'tool' ? e.description ?? 'Automatic' : `x${e.count}${e.kind === 'material' ? `, worth ${moneyText(getMaterialType(e.id as MaterialId).baseValue)} each` : ''}${where}`;
    words.append(rarityNameEl(e.name, e.rank), el('span', 'inv3d-info-sub', sub));
    // GP3-6 / GP3-12: one calm line with where this goes next in the loop (shared chainLine), only when the data has one.
    const next = e.kind === 'material' ? h.next?.(e.id) : e.kind === 'furniture' ? h.furnitureMix?.(e.id) : null;
    const nextEl = next ? chainEl(next) : null;
    const acts = el('span', 'inv3d-acts');
    if (action) acts.append(button(action, action + ' ' + e.name, () => h.equip(e), 'primary'));
    if (e.kind === 'furniture') {
      const b = button('Place', 'Place it in this room', () => {
        d.close();
        h.place(e.id);
      }, 'primary');
      b.disabled = e.count === 0 || !h.usable(e.id);
      acts.append(b);
    }
    if (e.hotbar !== null) acts.append(button('Off hotbar', 'Take it off the hotbar (back into the bag)', () => h.toBag(e)));
    else if (hotbarable(e) && e.bagSlot) acts.append(button('Hotbar', 'Put it on the hotbar', () => h.use(e)));
    const fav = isFavourite(meta, e.id);
    const heart = button(fav ? '♥ Kept' : '♡ Keep', fav ? 'Favourite: it is never dropped or traded by mistake (tap to undo)' : 'Mark as favourite: it is never dropped or traded by mistake', () => {
      meta = toggleFavourite(meta, e.id);
      saveMeta();
      draw();
    });
    if (action) {
      heart.setAttribute('aria-label', fav ? 'Remove favourite' : 'Mark favourite');
      heart.textContent = fav ? '\u2665' : '\u2661';
    }
    heart.classList.toggle('on', fav);
    acts.append(heart);
    acts.append(button('Info', 'Show item info', () => inspect(e.id)));
    if (e.kind === 'material' && isMaterialId(e.id) && h.canDrop(e.id) && e.count > 0) {
      const drop = button('Drop', fav ? 'Favourites are not dropped: take the heart off first' : 'Drop some on the floor at your feet', () => h.drop(e.id), 'inv3d-drop');
      drop.disabled = fav;
      acts.append(drop);
    }
    // The chain line is its own full-width row under the name and the actions (it wraps on two lines at most on a 360 px phone).
    info.replaceChildren(icon, words, acts, ...(nextEl ? [nextEl] : []));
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
    const presets = tab === 'blocks' ? ownedBlockKits(entries) : [];
    if (kit && !presets.includes(kit)) kit = null;
    const sections = inventorySections(sortEntries(filterEntries(entries, tab, query, kit), meta.sort, meta), tab);
    if (picked !== null && !sections.some(group => group.entries.some(e => e.id === picked))) picked = null;
    const cell = (e: InvEntry): HTMLElement => {
      // SH2: a ribbon for new things, a heart for favourites, a check for what is held or worn.
      const marks: HTMLElement[] = [];
      if (isFavourite(meta, e.id)) marks.push(badgeIcon('heart', 'Favourite'));
      if (h.equipped(e.id) || e.id === bagBait()?.dish) marks.push(badgeIcon('check', 'In use'));
      // ST3-5: the shared slot grammar (ui/slot.ts); the aria-label keeps the plain 'name, count' form.
      const c = buildSlot({
        cls: 'inv3d-cell', icon: bagIcon(e), rank: e.rank, count: e.count, alwaysCount: e.kind === 'material',
        label: `${e.name}, ${e.count}`, marks, key: e.hotbar !== null ? String(e.hotbar + 1) : undefined,
      });
      c.dataset.id = e.id;
      tipItem(c, e.id); // 3.15b: hold a cell = item card
      c.title = `${e.name} (${e.count})`;
      if (isNew(meta, e)) {
        c.append(el('span', 'inv3d-new', 'new'));
        c.classList.add('is-new');
      }
      if (hotbarable(e) && e.bagSlot) {
        c.draggable = true; // a mouse drags it onto a hotbar slot in the row above
        c.addEventListener('dragstart', (ev) => {
          ev.dataTransfer?.setData('text/plain', e.id);
          if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
          dragId = e.id;
        });
        c.addEventListener('dragend', () => (dragId = null));
      }
      c.classList.toggle('dim', e.count === 0 || (e.kind === 'furniture' && !h.usable(e.id)));
      c.classList.toggle('picked', e.id === picked);
      c.classList.toggle('could-try', tab === 'seeds' && h.couldTry?.(e.id) === true);
      c.addEventListener('click', () => {
        const at = performance.now();
        const equip = lastTap?.id === e.id && at - lastTap.at <= 380 && (tab === 'bait' || !!h.action(e));
        lastTap = equip ? null : { id: e.id, at };
        picked = e.id;
        looked(e);
        if (c.classList.contains('could-try')) {
          c.classList.remove('could-try');
          h.couldTryLooked?.(e.id);
        }
        c.querySelector('.inv3d-new')?.remove();
        c.classList.remove('is-new');
        for (const o of grid.querySelectorAll('.inv3d-cell.picked')) o.classList.remove('picked');
        if (picked) c.classList.add('picked');
        drawInfo();
        if (tab === 'bait') {
          if (equip) toggleBait(e);
          return;
        }
        if (equip) h.equip(e);
        else if (hotbarable(e)) h.use(e);
        else void h.quick(e).then(drawSlots);
      });
      return c;
    };
    empty.textContent = entries.length === 0 ? 'Nothing here yet.' : query.trim() !== '' ? 'Nothing by that name.' : `No ${INV_TAB_LABEL[tab].toLowerCase()} in your bag.`;
    const nodes: HTMLElement[] = [];
    if (presets.length) {
      // Keep the filter reachable even if the current search has no matches.
      const header = el('div', 'inv3d-group inv3d-kits');
      header.setAttribute('role', 'group');
      header.setAttribute('aria-label', 'Filter owned blocks');
      header.append(pixelIcon(TAB_ICON.blocks), el('span', '', INV_TAB_LABEL.blocks));
      for (const preset of presets) {
        const toggle = button(preset, 'Filter owned ' + preset.toLowerCase() + ' blocks', () => {
          kit = kit === preset ? null : preset;
          lastTap = null;
          grid.scrollTop = 0;
          draw();
          grid.querySelector<HTMLButtonElement>('[data-kit="' + preset + '"]')?.focus({ preventScroll: true });
        }, 'inv3d-kit');
        toggle.dataset.kit = preset;
        toggle.setAttribute('aria-pressed', String(kit === preset));
        toggle.classList.toggle('on', kit === preset);
        header.append(toggle);
      }
      nodes.push(header);
      if (!sections.length) nodes.push(empty);
    }
    for (const section of sections) {
      if (presets.length) {
        nodes.push(...section.entries.map(cell));
        continue;
      }
      const title = el('h3', 'inv3d-group', section.label);
      title.prepend(pixelIcon(TAB_ICON[tab === 'bait' ? 'bait' : section.entries[0]!.tab]));
      nodes.push(title, ...section.entries.map(cell));
    }
    if (tab === 'bait') {
      const header = el('div', 'inv3d-bait');
      const bait = bagBait();
      const label = bait ? getMaterialType(bait.dish as MaterialId).name : 'No bait';
      header.append(el('span', '', label + (bait ? ' on hook' : ' needed to fish')));
      if (bait) header.append(button('Remove', 'Fish without bait', () => { setBagBait(null); draw(); }));
      nodes.unshift(header);
      if (!counts.bait) nodes.push(el('div', 'inv3d-bait', 'Cook a bait dish, such as Roasted turnip.'));
      const holder = el('div', 'inv3d-bait-goal');
      createBagFishGoal(holder);
      nodes.push(holder);
    }
    grid.replaceChildren(...(nodes.length ? nodes : [empty]));
    grid.classList.toggle('grouped', nodes.length > 0);
    paintSort();
    drawSlots();
    drawInfo();
  }

  /** SH3: the six hotbar slots at the top of the bag. */
  function drawSlots(): void {
    const slots: HTMLElement[] = [];
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const e = h.slotAt(i);
      const automatic = e?.kind === 'tool' && (e.id === 'bucket' || e.id === 'watering_can') && h.equipped(e.id);
      const label = e ? `Hotbar ${i + 1}: ${e.name}` : `Hotbar ${i + 1}: empty`;
      const s = buildSlot({
        cls: 'inv3d-slot', icon: e ? bagIcon(e) : null, rank: e?.rank ?? null, count: e?.count ?? 0, alwaysCount: e?.kind === 'material',
        label, key: String(i + 1),
      });
      s.dataset.slot = String(i);
      if (e) { tipItem(s, e.id); s.classList.toggle('picked', e.id === picked); }
      s.title = label;
      // BAG 10 DEC: a filled slot here = tap to take it off; an empty slot takes the picked furniture, block or seed (moves it there).
      const target = picked ? entries.find((x) => x.id === picked) : undefined;
      s.classList.toggle('ready', !e && target !== undefined && hotbarable(target));
      s.classList.toggle('removable', !!e && !automatic);
      s.addEventListener('click', () => {
        if (e) {
          if (picked === e.id) picked = null;
          if (e.hotbar === null) h.clearQuick(e);
          else h.toBag(e);
        } else if (target && hotbarable(target)) h.toHotbar(target, i);
      });
      s.addEventListener('dragover', (ev) => {
        if (dragId) ev.preventDefault();
      });
      s.addEventListener('drop', (ev) => {
        ev.preventDefault();
        const d2 = entries.find((x) => x.id === dragId);
        dragId = null;
        if (d2 && hotbarable(d2)) h.toHotbar(d2, i);
      });
      slots.push(s);
    }
    slotsEl.replaceChildren(...slots);
  }

  // LF9 (polish 9 Dec): the sheet is as tall as its items need (at least FIT_MIN, at most the screen's span): a few items no longer sit
  // over a half-empty sheet, and more of the world stays in view. Measured on the laid-out sheet (it keeps its layout while hidden).
  const FIT_MIN = 260;
  const fitSpan = (): number => {
    const last = grid.lastElementChild as HTMLElement | null;
    if (!last || sheet.offsetHeight === 0) return 0;
    const items = last.offsetTop + last.offsetHeight - grid.offsetTop + 8;
    return sheet.offsetHeight - grid.clientHeight + items;
  };
  const lifted = (): number => {
    const bar = h.hotbar.offsetHeight || 52;
    const full = inventorySpan(innerHeight, bar, TOP_CLEAR);
    const fit = fitSpan();
    return fit > 0 ? Math.min(full, Math.max(FIT_MIN, Math.round(fit))) : full;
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
      lastTap = null;
      if (!open) {
        kit = null;
        find.blur();
      }
      else {
        // D21: the remembered chip opens again, unless it is empty now (a new seed must never hide behind an old chip).
        if (tab !== 'all' && tab !== 'bait' && tabCounts(entries)[tab] === 0) tab = 'all';
        draw();
        revealTab();
      }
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
  window.addEventListener('resize', () => {
    d.relayout();
    if (d.isOpen) revealTab();
  });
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
    refresh(next) {
      entries = next;
      meta = applyGains(meta, next, firstGains);
      firstGains = false;
      saveMeta();
      draw();
    },
  };
}
