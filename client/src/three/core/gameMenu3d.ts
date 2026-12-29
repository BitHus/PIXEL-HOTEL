// THE ONE MENU (PLAN-3D-UI slice 2): the Menu button opens one centred Lantern Dark popup with a 3 x 3 grid of big labelled tiles
// (Quests, Skills, Book, Packs, Workshop, Avatar, Worlds, First steps, Settings); Settings is a page inside the same popup (Day / Night,
// Pixel look, Sound and the sliders). A tap outside, the X, Escape or M closes it. It is not a side panel: opening it closes the open
// panel, and any panel that opens closes it (one thing at a time). Tiles keep their aria-labels so the guide pointer finds them; a red
// dot on a tile also shows on the Menu button. No rules here: tiles only call their hooks.
import { fullscreenEntry } from '../../pwa/pwaRules.ts';
import { el, typing } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { HUD_ICON, type HudIcon } from './hudIcons.ts';
import './gameMenu3d.css';

/**
 * The tile order in the grid (a tile added later still lands in its place). BIG-ALL-6 (owner 18 Dec): the event tile ('midwinter', shown only
 * while the event runs or its reward waits) leads the grid, so the prizes are the first thing in the Menu.
 */
export const ORDER: readonly HudIcon[] = ['midwinter', 'shop', 'quests', 'skills', 'book', 'packs', 'workshop', 'emotes', 'photo', 'avatar', 'wardrobe', 'rooms', 'room', 'commissions', 'tryNext', 'pond', 'worlds', 'leave', 'firstSteps', 'online', 'trade', 'account', 'settings'];
/** FIRST HOUR 18 DEC: a tile whose icon is not in ORDER goes LAST (it took order 0 before, so late tiles jumped to the front). */
const tileOrder = (icon: HudIcon): number => {
  const i = ORDER.indexOf(icon);
  return i < 0 ? ORDER.length : i;
};

// 'Start over' is LAST on purpose (owner 18 Dec): the red Reset account row sits at the very bottom of Settings.
export type SettingsGroup = 'Controls' | 'Effects' | 'Sound' | 'Account' | 'App' | 'Debug' | 'Start over';
const GROUPS: readonly SettingsGroup[] = ['Controls', 'Effects', 'Sound', 'Account', 'App', 'Debug', 'Start over'];

export interface GameMenu {
  /** The round Menu button (the HUD places it). */
  button: HTMLButtonElement;
  /** Adds a labelled tile; `title` is its tooltip and aria-label (the guide pointer finds it by its start). A click closes the menu first. */
  addTile(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** A row under the Menu title for the folded event flags (eventPennant3d.ts); shown on the tiles page only. */
  flags: HTMLElement;
  /** The Settings page body (the groups live inside it). */
  settings: HTMLElement;
  /** One settings group body (UI PASS 1 Dec: Controls / Effects / Sound / Account, a small heading each; empty groups stay hidden). */
  group(name: SettingsGroup): HTMLElement;
  /**
   * Adds a settings row button (Day / Night, Pixel look); an optional hint line under its name; the group defaults to Effects.
   * `visible` (optional) is asked every time the Settings page shows: false hides the row (e.g. 'Delete account' while signed out);
   * a group whose rows are all hidden shows no heading.
   */
  addSetting(name: () => string, on: () => void, hint?: string, group?: SettingsGroup, visible?: () => boolean): HTMLButtonElement;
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
  const fullscreen = el('button', 'btn small gm3d-fullscreen');
  fullscreen.type = 'button';
  const notice = el('div', 'gm3d-opt-hint');
  notice.setAttribute('role', 'status');
  const controls = el('div', 'gm3d-controls');
  controls.append(backBtn, title, fullscreen, x);
  head.append(controls, notice);
  const flags = el('div', 'gm3d-flags');
  const grid = el('div', 'gm3d-grid');
  const settings = el('div', 'gm3d-settings');
  box.append(head, flags, grid, settings);

  // The fullscreen display mode also matches a normal tab after requestFullscreen().
  const entry = () => fullscreenEntry({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    displayStandalone: window.matchMedia?.('(display-mode: standalone)').matches,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  }, document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function'
    && typeof document.exitFullscreen === 'function', !!document.fullscreenElement);
  const syncFullscreen = (): void => {
    const action = entry();
    fullscreen.hidden = !settings.hidden || action === 'hidden';
    fullscreen.textContent = action === 'exit' ? 'Exit full screen' : 'Full screen';
    notice.hidden = true;
  };
  document.addEventListener('fullscreenchange', syncFullscreen);
  fullscreen.addEventListener('click', async () => {
    const action = entry();
    if (action === 'ios-hint') {
      notice.textContent = 'Tap Share, then Add to Home Screen.';
      notice.hidden = !notice.hidden;
      return;
    }
    try {
      if (action === 'exit') await document.exitFullscreen();
      if (action === 'enter') await document.documentElement.requestFullscreen();
    } catch {
      notice.textContent = 'Could not change full screen.';
      notice.hidden = false;
    }
  });
  // The settings groups (each a heading + a body; a group with no rows is hidden).
  const groups = new Map<SettingsGroup, HTMLElement>();
  for (const g of GROUPS) {
    const sec = el('section', 'gm3d-group');
    sec.hidden = true;
    const body = el('div', 'gm3d-group-body');
    sec.append(el('h3', 'gm3d-group-title', g === 'Debug' ? 'Diagnostics' : g), body);
    settings.append(sec);
    groups.set(g, body);
  }
  const group = (g: SettingsGroup): HTMLElement => {
    const body = groups.get(g)!;
    body.parentElement!.hidden = false;
    return body;
  };
  back.append(box);
  ui.append(back);

  const listeners: (() => void)[] = [];
  let isOpen = false;
  /** Rows with a `visible` rule (asked when the Settings page shows). */
  const conditional: { row: HTMLButtonElement; visible: () => boolean }[] = [];
  const syncRows = (): void => {
    if (conditional.length === 0) return;
    for (const c of conditional) c.row.hidden = !c.visible();
    // Only a group that holds such a row is re-judged (the others keep the hidden state their owners set).
    for (const body of new Set(conditional.map((c) => c.row.parentElement))) {
      if (body?.parentElement) body.parentElement.hidden = !Array.from(body.children).some((r) => !(r as HTMLElement).hidden);
    }
  };
  const show = (page: 'tiles' | 'settings'): void => {
    const set = page === 'settings';
    if (set) syncRows();
    grid.hidden = set;
    flags.hidden = set;
    settings.hidden = !set;
    syncFullscreen();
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
    // ONE WORLD LOOK U2: a plum-wood card (lantern.css .ui-card), not a tan .btn; focus / disabled / pressed come with .ui-card.
    const b = el('button', 'ui-card gm3d-tile');
    b.type = 'button';
    b.title = tip;
    b.setAttribute('aria-label', tip);
    b.style.order = String(tileOrder(icon));
    b.dataset.tile = icon;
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

  const addSetting: GameMenu['addSetting'] = (name, on, hint, g = 'Effects', visible) => {
    const b = el('button', 'btn small gm3d-opt');
    b.type = 'button';
    const n = el('span', 'gm3d-opt-name', name());
    b.append(n);
    if (hint) b.append(el('span', 'gm3d-opt-hint', hint));
    b.addEventListener('click', () => {
      on();
      n.textContent = name();
    });
    group(g).append(b);
    if (visible) {
      conditional.push({ row: b, visible });
      syncRows();
    }
    return b;
  };
  show('tiles');

  return {
    button,
    addTile,
    settings,
    flags,
    group,
    addSetting,
    get isOpen() {
      return isOpen;
    },
    open,
    close,
    onChange: (f) => listeners.push(f),
  };
}
