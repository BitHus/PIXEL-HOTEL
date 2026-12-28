// Right edge: square icon buttons stacked vertically. Always there: (Quest), Map, Catalog, Build,
// Dungeon (main.ts adds Quest, Map, Build and Dungeon). The rest (Workshop, Room, Avatar, Chat,
// Settings) sits behind one "More" button that opens a small grid of icons with labels (UI
// polish step); on a wide screen (>= 900 px, ui.css) the grid dissolves and every button stands
// in the column. In the dungeon only Chat and Settings stay (CSS .in-dungeon hides the buttons
// marked room-only).
// The Bag button is NOT in the column (owner, after 9d): it is made here (`bag`) and main.ts puts
// it at the right end of the hotbar.
// Each panel button toggles its panel (Build toggles build mode, buildMode.ts). Keys: I (bag), C (catalog), J (book), Enter (chat), Escape closes the open panel.

import { el, iconButton, typing } from './dom.ts';
import type { PanelName, Panels } from './panels.ts';
import type { IconName } from './pixelIcons.ts';

/** [panel, icon, tooltip, short label in the More grid (null = always in the column, 'hotbar' = next to the hotbar)]. */
const BUTTONS: [PanelName, IconName, string, string | null][] = [
  ['bag', 'bag', 'Bag (I)', 'hotbar'],
  ['catalog', 'catalog', 'Catalog (C)', null],
  ['workshop', 'workshop', 'Workshop: crafting and the Blacksmith', 'Workshop'],
  ['book', 'journal', 'Book: everything you found (J)', 'Book'],
  ['skills', 'skills', 'Skills: spend your skill points', 'Skills'],
  ['room', 'house', 'Remodel', 'Remodel'],
  ['avatar', 'avatar', 'Avatar', 'Avatar'],
  ['chat', 'chat', 'Chat (Enter)', 'Chat'],
  ['settings', 'gear', 'Settings', 'Settings'],
];

/** OWNER 19 Nov: Worlds always stands in the column (never in the More grid), even though it carries a data-more-label for older callers. */
const COLUMN_LABELS = new Set(['Worlds']);
const inColumn = (x: HTMLElement): boolean => !x.dataset.moreLabel || COLUMN_LABELS.has(x.dataset.moreLabel);

/**
 * The right-edge column. Later steps add their buttons here (see CLAUDE.md, UI layout rule).
 * `extra` buttons (Build, Dungeon) go right after the Catalog button. `bag` is the Bag button for the hotbar.
 */
export function createSideButtons(parent: HTMLElement, panels: Panels, extra: readonly HTMLElement[] = []): { col: HTMLElement; bag: HTMLButtonElement; setBookDot(on: boolean): void; setSkillsDot(on: boolean): void } {
  const col = el('div', 'side-buttons');
  const buttons = new Map<PanelName, HTMLButtonElement>();
  const wrap = el('div', 'more-wrap');
  const menu = el('div', 'ui-panel more-menu');
  const setMenu = (open: boolean): void => {
    menu.classList.toggle('open', open);
    mark();
  };
  const more = iconButton('more', 'More', () => setMenu(!menu.classList.contains('open')), 'more-btn');
  more.setAttribute('aria-haspopup', 'true');
  const mark = (): void => {
    for (const [name, b] of buttons) b.classList.toggle('on', panels.open === name);
    more.classList.toggle('on', menu.querySelector('.on') !== null || menu.classList.contains('open'));
  };
  for (const [name, icon, title, label] of BUTTONS) {
    const b = iconButton(icon, title, () => {
      setMenu(false);
      panels.toggle(name);
    }, name === 'chat' || name === 'settings' ? '' : 'room-only');
    buttons.set(name, b);
    if (label === 'hotbar') {
      b.classList.add('hotbar-bag');
    } else if (label === null) {
      col.appendChild(b);
      col.append(...extra.filter(inColumn));
    } else {
      b.classList.add('more-item');
      b.appendChild(el('span', 'more-label', label));
      menu.appendChild(b);
    }
  }
  // DECLUTTER: extras with a data-more-label (Quests, Emote, Account) stand in the More grid; the column keeps Catalog, Build, Dungeon, Worlds, More on every screen size.
  for (const x of extra) {
    if (inColumn(x)) continue;
    x.classList.add('more-item');
    x.appendChild(el('span', 'more-label', x.dataset.moreLabel));
    x.addEventListener('click', () => setMenu(false));
    menu.appendChild(x);
  }
  // Packs (owner 19 Nov: it was tucked away): the first button of the More grid, with a gem badge.
  const packsBtn = extra.find((x) => x.dataset.moreLabel === 'Packs');
  if (packsBtn) menu.prepend(packsBtn);
  wrap.append(more, menu);
  // R14: the emote menu belongs to the More area: it opens beside the More button (where the grid opens), not at the far bottom.
  const emoteMenu = parent.querySelector<HTMLElement>(':scope > .emote-menu');
  if (emoteMenu) wrap.appendChild(emoteMenu);
  col.appendChild(wrap);
  parent.appendChild(col);
  panels.onChange(mark);
  // A press anywhere else closes the grid.
  window.addEventListener('pointerdown', (e) => {
    if (menu.classList.contains('open') && !(e.target instanceof Node && wrap.contains(e.target))) setMenu(false);
  }, true);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    // In the dungeon only Escape (close a panel) works here.
    if (col.closest('.in-dungeon') && e.key !== 'Escape') return;
    if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false);
    else if (e.key === 'Escape' && panels.open !== null) panels.close();
    else if (e.key.toLowerCase() === 'i') panels.toggle('bag');
    else if (e.key.toLowerCase() === 'c') panels.toggle('catalog');
    else if (e.key.toLowerCase() === 'j') panels.toggle('book');
    else return;
    e.preventDefault();
  });
  // The Book's dot (step 9e): something new was found. On the Book button, and on More while the
  // Book button is inside its grid.
  const dots = [buttons.get('book')!, more].map((b) => {
    const d = el('span', 'new-dot');
    d.hidden = true;
    b.appendChild(d);
    return d;
  });
  // MG-7: unspent skill points (shared pointsFree > 0): a dot on the Skills button and on More; game/ calls setSkillsDot.
  const sdots = [buttons.get('skills')!, more].map((b) => {
    const d = el('span', 'new-dot');
    d.hidden = true;
    b.appendChild(d);
    return d;
  });
  return {
    col,
    bag: buttons.get('bag')!,
    setBookDot(on) {
      for (const d of dots) d.hidden = !on;
    },
    setSkillsDot(on) {
      for (const d of sdots) d.hidden = !on;
    },
  };
}
