// 3D HUD (PLAN-3D-UI; no frames on the permanent HUD: frameless outline text, round dark buttons). TOP BAR: left the player chip (your
// own 3D head in an xp ring + "Lv N"; tap = Avatar), right the OPEN / SHUT sign (tavern only), the gem pill (tap = Shop), the rare gold
// pill (only when there is gold) and the Menu button (THE ONE MENU, gameMenu3d.ts: tiles + Settings with Day / Night and Pixel look).
// The right column holds Worlds, Catalog and Build (added by the caller). The buttons only call their hooks. Icons by name: hudIcons.ts.
import { el, iconButton } from '../../ui/dom.ts';
import { createToast, type Toast } from '../../ui/toast.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { loadPrefs } from '../../api/prefs.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from './storage3d.ts';
import { createGameMenu, type GameMenu } from './gameMenu3d.ts';
import { HUD_ICON, type HudIcon } from './hudIcons.ts';
import { setupHudBadges } from './hudBadges.ts';
import { LONG_PRESS_MS } from '@pixel-hotel/shared';
import { clockText } from '../tavern/nightText.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { announceEvent, mountEventPennant } from './eventPennant3d.ts';
import { weekIndexOf } from '@pixel-hotel/shared';
import { moneyFly } from '../fx/moneyFly3d.ts';
import { countUpMs, countUpValue } from '../fx/gemBeat.ts';
import './hud3d.css';

const countReduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
import './toastLane3d.css';

export interface HudHooks {
  toggleNight(): void;
  togglePixel(): void;
  /** Flips the pickup filter (Everything / Rare and better, a device pref); returns the new value. */
  togglePickup(): 'all' | 'rare';
  /** Flips the OPEN sign; resolves to the new state. */
  toggleOpen(): Promise<boolean>;
  /** K1 slice 3: a HOLD on the OPEN sign rings the bell (the tavern night). */
  ringBell(): void;
  worlds(): void;
  catalog(): void;
  /** The player chip: the Avatar panel. */
  avatar(): void;
}

export interface Hud {
  toast: Toast;
  /** The top-left block (player chip + level), for the panel layout (--info-h). */
  info: HTMLElement;
  menu: GameMenu;
  /** The gems (the everyday money, ECON-1) in the gem pill. */
  setGold(gems: number): void;
  /** The rare trade gold: its pill shows only while there is some. */
  setTradeGold(gold: number): void;
  /** Level and the share (0..1) of the way to the next one; `title` = the xp line for the tooltip. */
  setLevel(level: number, part: number, title: string): void;
  /** The head picture (a data URL) on the player chip. */
  setPortrait(url: string): void;
  setOpen(open: boolean): void;
  /** The OPEN sign shows only in the tavern. */
  showOpenSign(on: boolean): void;
  /** K1 slice 3: the night's time left under the OPEN sign (ms; null = no night), 'Last round' in its final minute. */
  setNight(leftMs: number | null, lastRound: boolean): void;
  /** D-TR9: a small button beside the OPEN sign (shown with it, tavern only). */
  addSignButton(b: HTMLElement): void;
  /** Puts a button (Build) into the column after Catalog. */
  addButton(b: HTMLElement): void;
  /** A labelled tile in the one menu (Quests, Skills, Book, Packs, Workshop, Avatar, First steps); returns it (for its dot). */
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
}

/** A dark rounded pill (44 px tall): an icon and an optional number. */
function pill(icon: HudIcon, label: string, on: () => void, cls: string): { b: HTMLButtonElement; text: HTMLElement } {
  const b = el('button', `hud3d-pill ${cls}`);
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  const text = el('span', 'hud3d-pill-n');
  b.append(pixelIcon(HUD_ICON[icon]), text);
  b.addEventListener('click', on);
  return { b, text };
}

/** A new craving week (Monday 00:00 UTC): one notice per week, remembered on this device (the first ever run stays quiet). */
function announceNewCravingsWeek(): void {
  try {
    const store = prefixedStorage(browserStorage());
    const week = weekIndexOf(Date.now());
    const last = store.get('evp-cravings-week');
    store.set('evp-cravings-week', String(week));
    if (last !== null && last !== String(week)) announceEvent({ kind: 'cravings', key: String(week), text: 'New cravings this week: see the chalkboard' });
  } catch {
    /* no storage: no notice */
  }
}

export function createHud(ui: HTMLElement, panels: Panels, h: HudHooks): Hud {
  // Top-left: the player chip.
  const info = el('div', 'hud3d hud3d-info');
  const chip = el('button', 'hud3d-chip');
  chip.type = 'button';
  chip.title = 'Avatar: your look';
  chip.setAttribute('aria-label', 'Avatar: your look');
  const head = el('img', 'hud3d-head');
  head.alt = '';
  head.draggable = false;
  chip.append(head);
  chip.addEventListener('click', h.avatar);
  const lv = el('span', 'hud3d-lv', 'Lv 1');
  info.append(chip, lv);

  // Top-right: sign, gems, gold, Menu.
  const top = el('div', 'hud3d hud3d-top');
  const signBtn = el('button', 'hud3d-pill hud3d-sign');
  signBtn.type = 'button';
  signBtn.title = 'Open or close the tavern';
  signBtn.setAttribute('aria-label', 'Open or close the tavern');
  // K1 slice 3: a short tap opens or closes; a HOLD (LONG_PRESS_MS) rings the bell and swallows the click that follows.
  let holdTimer = 0;
  let downAt: number | null = null;
  let rang = false;
  const ringNow = (): void => {
    downAt = null;
    rang = true;
    h.ringBell();
  };
  const stopHold = (): void => {
    window.clearTimeout(holdTimer);
    downAt = null;
  };
  signBtn.addEventListener('pointerdown', () => {
    stopHold();
    rang = false;
    downAt = performance.now();
    holdTimer = window.setTimeout(ringNow, LONG_PRESS_MS);
  });
  // A busy frame can hold the timer back: the release also rings when the press lasted long enough.
  signBtn.addEventListener('pointerup', () => {
    const held = downAt !== null && performance.now() - downAt >= LONG_PRESS_MS;
    window.clearTimeout(holdTimer);
    if (held && !rang) ringNow();
    downAt = null;
  });
  for (const ev of ['pointerleave', 'pointercancel'] as const) signBtn.addEventListener(ev, stopHold);
  signBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  signBtn.addEventListener('click', () => {
    if (rang) {
      rang = false;
      return;
    }
    void h.toggleOpen().then((o) => setOpen(o));
  });
  const signWrap = el('span', 'hud3d-signwrap');
  const nightChip = el('span', 'hud3d-night');
  nightChip.hidden = true;
  signWrap.append(signBtn, nightChip);
  const gems = pill('gems', `${moneyWords(true)}: open the catalog`, h.catalog, 'hud3d-gems');
  const gold = pill('gold', 'Gold: rare trade money', h.catalog, 'hud3d-goldpill');
  gold.b.hidden = true;
  const menu = createGameMenu(ui, panels);
  top.append(signWrap, gems.b, gold.b, menu.button);
  // ST3-13 EVENT PENNANT: event notices unfurl under the top bar, then fold into a flag chip inside the Menu popup (no new button).
  mountEventPennant(ui, menu.flags, (f) => menu.onChange(() => menu.isOpen && f()));
  announceNewCravingsWeek();

  // Settings page rows (RUN 3D-1 #13: Pixel look says what it does; the stage draws at a third of the resolution).
  let night = false;
  let pixelOn = false;
  menu.addSetting(() => (night ? 'Day / Night: night' : 'Day / Night: day'), () => {
    h.toggleNight();
    night = !night;
  });
  menu.addSetting(() => (pixelOn ? 'Pixel look: on' : 'Pixel look: off'), () => {
    h.togglePixel();
    pixelOn = !pixelOn;
  }, 'Big chunky pixels, easier on slow phones');
  let pickup: 'all' | 'rare' = 'all';
  try {
    pickup = loadPrefs(prefixedStorage(browserStorage())).pickup;
  } catch {
    /* no storage: the default */
  }
  menu.addSetting(() => (pickup === 'rare' ? 'Pick up: Rare and better' : 'Pick up: Everything'), () => {
    pickup = h.togglePickup();
  }, 'Rare and better: common drops are only taken when you walk onto them', 'Controls');
  // LF6 (Menu 14 -> 10): no Worlds tile; the corner stack's Worlds disc is the one door.

  // The right column: Worlds, Catalog (Shop), Build (HUD CUT, owner 2 Dec: "too many icons on the right"; the compass sits alone under
  // the top bar, the emote wheel is a Menu tile, T and the chat drawer's wheel button, main.ts).
  const col = el('div', 'side-buttons hud3d-col');
  const worlds = iconButton(HUD_ICON.worlds, 'Worlds: travel', h.worlds);
  const catalog = iconButton(HUD_ICON.shop, 'Catalog', h.catalog);
  const slot = el('span', 'hud3d-slot');
  col.append(worlds, catalog, slot);
  ui.append(info, top, col);
  setupHudBadges(ui); // HI4: red dot = collect, gold glow = guide, at most 2 dots, counts cap 9+

  // LF3 PAY JUICE: the gem pill COUNTS UP when flying money lands (fx/moneyFly3d.ts): it shows its number minus the gems still in the
  // air, so a payment is seen arriving instead of the number jumping before the coins get there. Spending (a lower number) shows at once.
  // RJ1: the count starts at the FIRST landing (300 / 500 / 700 / 900 ms by size, ease-out), fixed-width digits (the pill never wobbles),
  // ends exactly on the API total with an 80 ms brightening of the digits.
  const money = moneyFly();
  gems.text.style.fontVariantNumeric = 'tabular-nums';
  let gemTarget = 0;
  let gemShown: number | null = null;
  let countRaf = 0;
  const showGems = (): void => {
    const want = gemTarget - money.pending();
    if (gemShown === null || (want < gemShown && money.pending() === 0) || countReduced()) {
      cancelAnimationFrame(countRaf);
      countRaf = 0;
      gemShown = Math.max(0, gemTarget - (countReduced() ? 0 : money.pending()));
      gems.text.textContent = String(gemShown);
      return;
    }
    if (want <= gemShown) return; // money still in the air: hold the number, it counts up on landing
    cancelAnimationFrame(countRaf);
    const from = gemShown;
    const start = performance.now();
    const ms = countUpMs(want - from);
    const step = (): void => {
      const k = (performance.now() - start) / ms;
      gemShown = countUpValue(from, want, k);
      gems.text.textContent = String(gemShown);
      countRaf = k < 1 ? requestAnimationFrame(step) : 0;
      if (k >= 1 && typeof gems.text.animate === 'function') gems.text.animate([{ filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }], { duration: 80 });
    };
    step();
  };
  money.onLand(showGems);

  let nightOn = false;
  const setOpen =(open: boolean): void => {
    signBtn.replaceChildren(pixelIcon(open ? HUD_ICON.open : HUD_ICON.shut));
    signBtn.classList.toggle('on', open);
    signBtn.title = open ? 'The tavern is OPEN: tap to close, hold to ring the bell' : 'The tavern is SHUT: tap to open';
  };
  setOpen(true);
  return {
    toast: createToast(ui),
    info,
    menu,
    setGold(g) {
      gemTarget = g;
      showGems();
    },
    setTradeGold(g) {
      gold.text.textContent = String(g);
      gold.b.hidden = g <= 0;
    },
    setLevel(level, part, title) {
      lv.textContent = `Lv ${level}`;
      chip.style.setProperty('--xp', String(Math.min(1, Math.max(0, part))));
      lv.title = title;
    },
    setPortrait(url) {
      head.src = url;
    },
    setOpen,
    showOpenSign(on) {
      signBtn.hidden = !on;
      signWrap.hidden = !on;
    },
    setNight(leftMs, last) {
      if (leftMs !== null && !nightOn) announceEvent({ kind: 'night', key: String(Math.floor(Date.now() / 3_600_000)), text: 'Tavern night: guests come twice as often' });
      nightOn = leftMs !== null;
      nightChip.hidden = leftMs === null;
      if (leftMs === null) return;
      const clock = clockText(leftMs);
      nightChip.textContent = last ? `Last ${clock}` : clock;
      nightChip.classList.toggle('last', last);
      nightChip.title = last ? 'Last round: no new guests, finishing guests may order once more' : 'Tavern night: guests come twice as often';
    },
    addSignButton(b) {
      signWrap.append(b);
    },
    addButton(b) {
      slot.replaceWith(b);
    },
    addToMenu: (icon, label, title, on) => menu.addTile(icon, label, title, on),
  };
}
