// THE ONE MENU (PLAN-3D-UI slice 2): the Menu button opens one centred Lantern Dark popup with a 3 x 3 grid of big labelled tiles
// (Quests, Skills, Book, Packs, Workshop, Avatar, Worlds, First steps, Settings); Settings is a page inside the same popup (Day / Night,
// Pixel look, Sound and the sliders). A tap outside, the X, Escape or M closes it. It is not a side panel: opening it closes the open
// panel, and any panel that opens closes it (one thing at a time). Tiles keep their aria-labels so the guide pointer finds them; a red
// dot on a tile also shows on the Menu button. No rules here: tiles only call their hooks.
import { el, typing } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { HUD_ICON, type HudIcon } from './hudIcons.ts';
import './gameMenu3d.css';

/** The tile order in the grid (a tile added later still lands in its place). */
const ORDER: readonly HudIcon[] = ['quests', 'skills', 'book', 'packs', 'workshop', 'avatar', 'room', 'commissions', 'worlds', 'firstSteps', 'settings'];

export interface GameMenu {
  /** The round Menu button (the HUD places it). */
  button: HTMLButtonElement;
  /** Adds a labelled tile; `title` is its tooltip and aria-label (the guide pointer finds it by its start). A click closes the menu first. */
  addTile(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** The Settings page body: rows go in here (audio3d.mountSettings too). */
  settings: HTMLElement;
  /** Adds a settings row button (Day / Night, Pixel look); an optional hint line under its name. */
  addSetting(name: () => string, on: () => void, hint?: string): HTMLButtonElement;
  readonly isOpen: boolean;
  open(page?: 'tiles' | 'settings'): void;
  close(): void;
  /** Called after the menu opened or closed. */
  onChange(f: () => void): void;
}

export function createGameMenu(ui: HTMLElement, panels: Panels): GameMenu {
  const back = el('div', 'gm3d-back');
  back.hidden = true;
  const box = el('div', 'ui-panel gm3d');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Menu');
  const head = el('div', 'gm3d-head');
  const title = el('h2', 'gm3d-title', 'Menu');
  const backBtn = el('button', 'btn small gm3d-backbtn', '‹ Back');
  backBtn.type = 'button';
  backBtn.setAttribute('aria-label', 'Back to the menu');
  const x = el('button', 'btn gm3d-x', '✗');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close the menu');
  head.append(backBtn, title, x);
  const grid = el('div', 'gm3d-grid');
  const settings = el('div', 'gm3d-settings');
  box.append(head, grid, settings);
  back.append(box);
  ui.append(back);

  const listeners: (() => void)[] = [];
  let isOpen = false;
  const show = (page: 'tiles' | 'settings'): void => {
    const set = page === 'settings';
    grid.hidden = set;
    settings.hidden = !set;
    backBtn.hidden = !set;
    title.textContent = set ? 'Settings' : 'Menu';
  };
  const close = (): void => {
    if (!isOpen) return;
    isOpen = false;
    back.hidden = true;
    button.classList.remove('on');
    for (const l of listeners) l();
  };
  const open = (page: 'tiles' | 'settings' = 'tiles'): void => {
    // Not during a run (the crypt or the mine own the screen; their HUD has no menu).
    if (document.body.classList.contains('in-crypt3d') || document.body.classList.contains('in-mine3d')) return;
    if (panels.open !== null) panels.close();
    show(page);
    isOpen = true;
    back.hidden = false;
    button.classList.add('on');
    for (const l of listeners) l();
  };

  const button = el('button', 'btn icon-btn gm3d-btn');
  button.type = 'button';
  button.title = 'Menu (M)';
  button.setAttribute('aria-label', 'Menu (M)');
  button.dataset.label = 'Menu';
  button.append(pixelIcon(HUD_ICON.menu));
  button.addEventListener('click', () => (isOpen ? close() : open()));

  x.addEventListener('click', close);
  backBtn.addEventListener('click', () => show('tiles'));
  back.addEventListener('pointerdown', (e) => {
    if (e.target === back) {
      e.preventDefault();
      close();
    }
  });
  panels.onChange(() => {
    if (panels.open !== null) close();
  });
  window.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (e.key === 'Escape' && isOpen) {
      e.stopImmediatePropagation();
      close();
    } else if ((e.key === 'm' || e.key === 'M') && !e.repeat) {
      if (isOpen) close();
      else open();
    }
  }, true);

  const addTile: GameMenu['addTile'] = (icon, label, tip, on) => {
    const b = el('button', 'btn gm3d-tile');
    b.type = 'button';
    b.title = tip;
    b.setAttribute('aria-label', tip);
    b.style.order = String(Math.max(0, ORDER.indexOf(icon)));
    const dot = el('span', 'new-dot');
    dot.hidden = true;
    b.append(pixelIcon(HUD_ICON[icon]), el('span', 'gm3d-label', label), dot);
    b.addEventListener('click', () => {
      close();
      on();
    });
    grid.append(b);
    return b;
  };
  // The Settings tile: the tile click closes the menu, open('settings') shows it again on its page.
  addTile('settings', 'Settings', 'Settings: sound, music, day and night, pixel look', () => open('settings'));

  const addSetting: GameMenu['addSetting'] = (name, on, hint) => {
    const b = el('button', 'btn small gm3d-opt');
    b.type = 'button';
    const n = el('span', 'gm3d-opt-name', name());
    b.append(n);
    if (hint) b.append(el('span', 'gm3d-opt-hint', hint));
    b.addEventListener('click', () => {
      on();
      n.textContent = name();
    });
    settings.append(b);
    return b;
  };
  show('tiles');

  return {
    button,
    addTile,
    settings,
    addSetting,
    get isOpen() {
      return isOpen;
    },
    open,
    close,
    onChange: (f) => listeners.push(f),
  };
}
