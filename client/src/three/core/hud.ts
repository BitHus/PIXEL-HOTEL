// 3D HUD (PLAN-3D-UI; owner 28 Dec: loose icons, no frames, hudLoose3d.css). TOP BAR: left the player chip (your own 3D head in an xp
// ring + "Lv N"; tap = Avatar) and the gems (tap = Shop), in the middle the hanging OPEN / CLOSED lantern (tavern only), right the rare gold
// (only when there is gold) and the Menu button (THE ONE MENU, gameMenu3d.ts: tiles + Settings with Day / Night and Pixel look).
// Under Menu hang Worlds and Build (added by the caller). The buttons only call their hooks. Icons by name: hudIcons.ts.
import { firstHint } from '../core/hintOnce.ts';
import { actionKey, el, iconButton } from '../../ui/dom.ts';
import { createToast, type Toast } from '../../ui/toast.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { gemLanding } from '../../ui/gemCrystal.ts';
import { pillGemSpin } from '../../ui/gemSpin.ts';
import { loadPrefs } from '../../api/prefs.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from './storage3d.ts';
import { createGameMenu, type GameMenu } from './gameMenu3d.ts';
import { HUD_ICON, type HudIcon } from './hudIcons.ts';
import { createPlacePill } from './placePill3d.ts';
import type { PlaceKey } from './placeBeat.ts';
import { setupHudBadges } from './hudBadges.ts';
import { LONG_PRESS_MS, RUSH_REMATCH_ENABLED, RUSH_TARGET, TAP_MAX_MOVE_PX } from '@pixel-hotel/shared';
import { clockText } from '../tavern/nightText.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { announceEvent, mountEventPennant } from './eventPennant3d.ts';
import { weekIndexOf } from '@pixel-hotel/shared';
import { harvestGems } from '../fx/harvestGems.ts';
import { moneyFly } from '../fx/moneyFly3d.ts';
import { countUpMs, countUpValue } from '../fx/gemBeat.ts';
import './hud3d.css';
import './hudLoose3d.css';
import lanternUrl from '../../assets/ui/knoppen/lantern-hang.png';

/** GM-1: how long a rise of the gem total waits for its source's own fly() before the HUD flies it itself (ms). */
const GAIN_WAIT_MS = 260;
const countReduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
import './toastLane3d.css';
import '../../ui/layers.css';

export interface HudHooks {
  isNight(): boolean;
  toggleNight(): void;
  togglePixel(): void;
  /** Flips the pickup filter (Everything / Rare and better, a device pref); returns the new value. */
  togglePickup(): 'all' | 'rare';
  /** Flips the OPEN sign; resolves to the new state. */
  toggleOpen(): Promise<boolean>;
  /** Hold OPEN to ring the bell or retry a rush when available; resolves false when the ring was refused. */
  ringBell(): Promise<boolean> | void;
  worlds(): void;
  catalog(): void;
  /** The player chip: the Avatar panel. */
  avatar(): void;
  /** The level beside it: the level card (LEVEL GIFTS). */
  level(): void;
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
  /** LEVEL GIFTS: the red dot on the level (a gift waits). */
  setLevelGift(waits: boolean): void;
  /** The head picture (a data URL) on the player chip. */
  setPortrait(url: string): void;
  setOpen(open: boolean): void;
  /** The OPEN sign shows only in the tavern. */
  showOpenSign(on: boolean): void;
  setHotelPill(place: PlaceKey): void;
  /** Night clock beside OPEN (ms, null = no night), with optional rush progress below. */
  setNight(leftMs: number | null, lastRound: boolean, rush?: string | null): void;
  /** D-TR9: a small button beside the OPEN sign (shown with it, tavern only). */
  addSignButton(b: HTMLElement): void;
  /** Puts the Build button into the column under Worlds. */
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
  const lv = el('button', 'hud3d-lv');
  lv.type = 'button';
  const lvText = el('span', '', 'Lv 1');
  const lvDot = el('span', 'new-dot');
  lvDot.hidden = true;
  lv.append(lvText, lvDot);
  lv.addEventListener('click', h.level);
  // 28 DEC: the gift's red dot sits by the face, so a tap on the face opens the gift while the dot shows; after that the face is your look again.
  chip.addEventListener('click', () => (lvDot.hidden ? h.avatar : h.level)());
  const chipLabel = (): void => {
    chip.title = lvDot.hidden ? 'Avatar: your look' : 'A gift is waiting';
    chip.setAttribute('aria-label', chip.title);
  };
  const lvLabel = (): void => lv.setAttribute('aria-label', `${lvText.textContent}${lvDot.hidden ? '' : ', a gift is waiting'}: your level`);
  info.append(chip, lv);

  // Top-right: sign, gems, gold, Menu.
  const top = el('div', 'hud3d hud3d-top');
  const signBtn = el('button', 'hud3d-pill hud3d-sign');
  signBtn.type = 'button';
  signBtn.title = 'Open or close the tavern';
  signBtn.setAttribute('aria-label', 'Open or close the tavern');
  // Touch can keep sending events to the sign even when the finger slides away.
  let holdTimer = 0;
  let press: PointerEvent | null = null;
  const toast = createToast(ui, undefined, { place: true }); // NO CLUTTER: toasts go in free space (ui/layers.ts)
  let skipClick = false;
  const cancelPress = (): void => {
    window.clearTimeout(holdTimer);
    signBtn.classList.toggle('holding', false);
    if (press) skipClick = true;
    press = null;
  };
  const ring = (): void => {
    if (signBtn.hidden || signWrap.hidden) return;
    if (signOpen) {
      // GUEST RAMP: a refused ring (bell before rank 1, resting) neither swings the lantern nor marks it learned.
      void Promise.resolve(h.ringBell()).then((ok) => {
        if (ok === false) return;
        learnBell();
        swing();
      });
    } else toast('Tap the lantern to open the tavern first.');
  };
  const ringNow = (): void => {
    if (!press) return;
    cancelPress();
    ring();
  };
  window.addEventListener?.('keydown', (e) => {
    if (press) return;
    if (actionKey(e, 'o', signBtn)) signBtn.click();
    if (actionKey(e, 'l', signBtn)) ring();
  });
  signBtn.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelPress();
    skipClick = false;
    press = e;
    signBtn.classList.add('holding');
    holdTimer = window.setTimeout(ringNow, LONG_PRESS_MS);
  });
  const checkDrag = (e: PointerEvent): void => {
    if (press?.pointerId === e.pointerId && Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) >= TAP_MAX_MOVE_PX) cancelPress();
  };
  signBtn.addEventListener('pointermove', checkDrag);
  // A busy frame can hold the timer back: the release also rings when the press lasted long enough.
  signBtn.addEventListener('pointerup', (e) => {
    checkDrag(e);
    if (press?.pointerId !== e.pointerId) return;
    window.clearTimeout(holdTimer);
    if (e.timeStamp - press.timeStamp >= LONG_PRESS_MS) ringNow();
    signBtn.classList.toggle('holding', false);
    press = null;
  });
  for (const ev of ['pointerleave', 'pointercancel'] as const) signBtn.addEventListener(ev, (e) => {
    if (press?.pointerId === e.pointerId) cancelPress();
  });
  signBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  signBtn.addEventListener('click', (e) => {
    if (skipClick && e.detail !== 0) return; // Keyboard activation still works after a cancelled touch.
    void h.toggleOpen().then((o) => {
      setOpen(o);
      if (o && !bellLearned && !nightOn && firstHint('tavern.bell')) toast('Open! Hold the lantern to ring the bell.');
    });
  });
  const signWrap = el('span', 'hud3d-signwrap');
  const nightChip = el('span', 'hud3d-night');
  const nightClock = el('span');
  const rushBadge = el('span', 'hud3d-rush');
  // Compare only the score prefix. Both the rush and Mixed round redraw their clocks every second.
  let lastScore: { served: number; target: number } | null = null;
  const showRush = (label?: string | null): void => {
    const won = label?.startsWith('✓');
    const score = label?.match(/^(\d+)\/(\d+)\b/);
    const next = won ? { served: RUSH_TARGET, target: RUSH_TARGET }
      : score ? { served: Number(score[1]), target: Number(score[2]) } : null;
    rushBadge.hidden = !label;
    rushBadge.textContent = label ? (label.includes('✓') ? label : `Serve ${label}`) : '';
    if (lastScore && next && next.target === lastScore.target && next.served > lastScore.served && !countReduced()) {
      rushBadge.animate?.([
        { offset: 0, backgroundColor: '#80511c', color: '#fff4bd', boxShadow: '0 0 7px #feae34' },
      ], { duration: 420, easing: 'ease-out' });
    }
    lastScore = next;
  };
  nightChip.setAttribute('role', 'timer');
  nightChip.append(nightClock, rushBadge);
  nightChip.hidden = true;
  signWrap.append(signBtn, nightChip);
  const gems = pill('gems', `${moneyWords(true)}: open the catalog`, h.catalog, 'hud3d-gems');
  // The sign under the pill, shown only while the guide points at the gems (guideCard3d.css).
  gems.b.append(el('span', 'hud3d-shop-sign', 'Store'));
  const gold = pill('gold', 'Gold: rare trade money', h.catalog, 'hud3d-goldpill');
  gold.b.hidden = true;
  const menu = createGameMenu(ui, panels);
  const placePill = createPlacePill();
  // OWNER 28 DEC: the gems are loose, an icon and a number beside the portrait.
  info.append(gems.b);
  top.append(signWrap, placePill, gold.b, menu.button);
  // ST3-13 EVENT PENNANT: event notices unfurl under the top bar, then fold into a flag chip inside the Menu popup (no new button).
  mountEventPennant(ui, menu.flags, (read) => menu.onChange(() => {
    if (!menu.isOpen && !menu.flags.hidden) read();
  }));
  announceNewCravingsWeek();

  // Settings page rows (RUN 3D-1 #13: Pixel look says what it does; the stage draws at a third of the resolution).
  let pixelOn = false;
  menu.addSetting(() => (h.isNight() ? 'Day / Night: night' : 'Day / Night: day'), () => h.toggleNight());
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
  }, 'Choose which drops come to you. Walk over the rest to pick them up.', 'Controls');
  // LF6 (Menu 14 -> 10): no Worlds tile; the corner stack's Worlds disc is the one door.

  // Keep the DOM and keyboard order in sync with the stack below Menu.
  const col = el('div', 'side-buttons hud3d-col');
  const worlds = iconButton(HUD_ICON.worlds, 'Worlds: travel (V)', h.worlds);
  window.addEventListener?.('keydown', (e) => {
    if (actionKey(e, 'v', worlds)) worlds.click();
  });
  const slot = el('span', 'hud3d-slot');
  // HUD 27 DEC (S27-4: the globe hung at 106, 129 or 156 px, by how many discs the place had above it): Worlds is always first, right
  // under Menu; Build, that comes and goes per place, hangs below it. OWNER 28 DEC: no other button here (Catalog and events are in the Menu).
  col.append(worlds, slot);
  menu.addTile('shop', 'Catalog', 'Catalog: furniture, styles and packs', h.catalog);
  ui.append(info, top, col);
  setupHudBadges(ui); // HI4: red dot = collect, gold glow = guide, at most 2 dots, counts cap 9+

  // LF3 PAY JUICE: the gem pill COUNTS UP when flying money lands (fx/moneyFly3d.ts): it shows its number minus the gems still in the
  // air, so a payment is seen arriving instead of the number jumping before the coins get there. Spending (a lower number) shows at once.
  // RJ1: the count starts at the FIRST landing (300 / 500 / 700 / 900 ms by size, ease-out), fixed-width digits (the pill never wobbles),
  // ends exactly on the API total with an 80 ms brightening of the digits.
  const money = moneyFly();
  const pending = () => money.pending() + harvestGems.pending();
  gems.text.style.fontVariantNumeric = 'tabular-nums';
  let gemTarget = 0;
  let gemShown: number | null = null;
  let countRaf = 0;
  const showGems = (): void => {
    gems.b.classList.toggle('long', gemTarget > 99_999); // six digits and more: a smaller number, clear of the lantern
    const want = gemTarget - pending();
    if (gemShown === null || (want < gemShown && pending() === 0) || countReduced()) {
      cancelAnimationFrame(countRaf);
      countRaf = 0;
      gemShown = Math.max(0, gemTarget - (countReduced() ? 0 : pending()));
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
  // G4 (owner 21 Dec 'GEM FLIGHT CLARIFIED'): when a stone reaches the character, the pill's gem icon turns once (the stone's baked
  // 12-frame strip, steps(12)), swells by the stone's size, the number flashes and counts up (ui/gemSpin.ts); a running turn is never cut.
  const gemIcon = gems.b.querySelector('.pixel-icon, img');
  const crystal = gemIcon?.querySelector('image');
  const catchGem = pillGemSpin(gemIcon, crystal, gems.text);
  let lastLandAt = -Infinity;
  const hopGem = (piece: number): void => {
    if (!gemIcon || countReduced()) return;
    catchGem(piece);
  };
  money.onLand((amount) => {
    if (amount > 0) lastLandAt = performance.now();
  });
  money.onLand(gemLanding(crystal, showGems, hopGem, countReduced));
  // GM-1: a gem gain that nobody flew (a commission, a deed, a gift, a Book step, any later source) still flies into the pill: when the
  // total rises with nothing in the air, wait GAIN_WAIT_MS for the source's own fly(); whatever is still unflown then flies from the
  // middle of the screen (where the avatar stands) and the number counts up as it lands.
  let gainTimer = 0;
  let gainSum = 0;
  // A cancelled harvest effect never withholds an already credited balance.
  harvestGems.onSkip(() => {
    window.clearTimeout(gainTimer);
    gainTimer = gainSum = 0;
    gemShown = null;
    showGems();
  });
  const raiseGems = (g: number): void => {
    const rise = g - gemTarget;
    gemTarget = g;
    if (rise > 0) harvestGems.observe(rise, money.pending());
    // Inventory and the tavern store can report the same gain before its source effect arrives.
    if (rise === 0 && gainTimer && !countReduced()) return;
    if (rise < 0 && pending()) {
      harvestGems.clear();
      // Spending during the flight from the avatar to the counter must also be visible immediately.
      cancelAnimationFrame(countRaf);
      countRaf = 0;
      gemShown = g;
      gems.text.textContent = String(g);
      return;
    }
    // G4: a gem that already reached the character (arrive) just before this total: it is that gem, count up now.
    if (gemShown === null || rise <= 0 || countReduced() || (pending() > 0 && gainTimer === 0) || !money.canFly() || performance.now() - lastLandAt < GAIN_WAIT_MS) {
      showGems();
      return;
    }
    gainSum += rise;
    window.clearTimeout(gainTimer);
    const waitFrom = performance.now();
    gainTimer = window.setTimeout(() => {
      gainTimer = 0;
      const unseen = Math.min(gainSum, gemTarget - (gemShown ?? gemTarget)) - pending();
      gainSum = 0;
      // G4 GEM FLIGHT CLARIFIED: nothing flies up to the HUD; a gain with no effect of its own reaches the character: the pill turns
      // the stone, clinks and counts up. A landing during the wait was this gain's own effect: just count.
      if (unseen >= 1 && lastLandAt < waitFrom) money.arrive(unseen, { clink: true });
      showGems();
    }, GAIN_WAIT_MS);
  };

  let nightOn = false;
  // THE LANTERN (owner 28 Dec, proposal D): it hangs from the top edge, lit = open, dark = closed (hudLoose3d.css). A tap toggles and lets it
  // swing; holding still rings the bell.
  const hang = el('span', 'hl-hang');
  const lamp = el('img', 'hl-lamp');
  lamp.src = lanternUrl;
  lamp.alt = '';
  lamp.draggable = false;
  hang.append(el('span', 'hl-chain'), lamp);
  const word = el('span', 'hl-word', 'Open');
  signBtn.append(hang, word);
  const swing = (): void => {
    hang.classList.remove('hl-swing');
    void hang.offsetWidth; // restart the swing
    hang.classList.add('hl-swing');
  };
  hang.addEventListener('animationend', () => hang.classList.remove('hl-swing'));
  // Until the bell was rung once on this device (a device pref), opening the tavern names the hold. The title and aria label keep saying it.
  const BELL_KEY = 'bell-learned';
  let bellLearned = false;
  try {
    bellLearned = prefixedStorage(browserStorage()).get(BELL_KEY) === '1';
  } catch {
    /* no storage: the hint stays */
  }
  function learnBell(): void {
    if (bellLearned) return;
    bellLearned = true;
    try {
      prefixedStorage(browserStorage()).set(BELL_KEY, '1');
    } catch {
      /* no storage: hidden for this session */
    }
  }
  let signOpen: boolean | null = null;
  const labelSign = (): void => {
    signBtn.title = !signOpen ? 'The tavern is CLOSED: tap to open'
      : nightOn ? (RUSH_REMATCH_ENABLED ? 'The tavern is OPEN: tap to close, hold to race again when available' : 'The tavern is OPEN: tap to close')
      : 'The tavern is OPEN: tap to close, hold to ring the bell';
    signBtn.title += signOpen ? ' [O] Close, [L] Bell' : ' [O]';
    signBtn.setAttribute('aria-label', signBtn.title);
  };
  const setOpen = (open: boolean): void => {
    if (signOpen === open) return;
    const turns = signOpen !== null;
    signOpen = open;
    labelSign();
    word.textContent = open ? 'Open' : 'Closed';
    signBtn.classList.toggle('on', open);
    if (!turns) return;
    cancelPress();
    swing();
  };
  setOpen(true);
  ui.classList.add('sign-on');
  return {
    toast,
    info,
    menu,
    setGold(g) {
      raiseGems(g);
    },
    setTradeGold(g) {
      gold.text.textContent = String(g);
      gold.b.hidden = g <= 0;
    },
    setLevel(level, part, title) {
      lvText.textContent = `Lv ${level}`;
      lvLabel();
      chip.style.setProperty('--xp', String(Math.min(1, Math.max(0, part))));
      lv.title = title;
    },
    setLevelGift(waits) {
      lvDot.hidden = !waits;
      chipLabel();
      lvLabel();
    },
    setPortrait(url) {
      head.src = url;
    },
    setOpen,
    setHotelPill(place) {
      placePill.hidden = place !== 'grand' && place !== 'hotel' && place !== 'visit';
    },
    showOpenSign(on) {
      if (!on) cancelPress();
      signBtn.hidden = !on;
      signWrap.hidden = !on;
      ui.classList.toggle('sign-on', on); // the centred things under the top bar start below the lantern (hudLoose3d.css)
    },
    setNight(leftMs, last, rush) {
      // Reloading during the last round must not advertise arrivals over the closing card.
      if (leftMs !== null && !last && !nightOn) announceEvent({ kind: 'night', key: String(Math.floor(Date.now() / 3_600_000)), text: 'Tavern night: guests come twice as often' });
      if (nightOn !== (leftMs !== null)) {
        cancelPress();
        nightOn = leftMs !== null;
        labelSign();
      }
      nightChip.hidden = leftMs === null;
      showRush(leftMs === null ? null : rush);
      if (leftMs === null) return;
      const clock = clockText(leftMs);
      nightClock.textContent = last ? `Last ${clock}` : clock;
      nightChip.classList.toggle('last', last);
      const phase = last ? 'Last round: no new guests, finishing guests may order once more' : 'Tavern night: guests come twice as often';
      nightChip.title = `${phase}. ${clock} left.${rush ? ` Service rush: ${rushBadge.textContent}` : ''}`;
      nightChip.setAttribute('aria-label', nightChip.title);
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
