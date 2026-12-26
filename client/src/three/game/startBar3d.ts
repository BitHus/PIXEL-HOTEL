// START BEHIND YOUR BAR (trial, owner Q85; docs/NOTES.md "START BEHIND YOUR BAR (trial)"): the first evening of a bar-start game.
// No rules here: shared/src/startBar.ts keeps the counter (device storage, not the save); this file feeds it the tavern's own events
// (a served order, a perfect pour, a paying guest), shows the evening chip, the "Your first night" card and then the land note, and
// keeps the start table crooked until the player moves it. The guests themselves come by the normal tavern rules.
import './startBar3d.css';
import {
  FIRST_EVENING_NEW, GUIDE_V2_KEY, START_BAR_TEXT, START_NEXT_KEY, START_TRIAL_KEY, barStartGuide, eveningCount, eveningEvent, eveningLine, eveningNext, parseFirstEvening,
  serializeFirstEvening, startSpotsOf, serializeGuideV2, startVariantOf, type FirstEvening, type FirstEveningEvent, type FurnitureItem, type GameAPI, type Room,
  type StartVariant,
} from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el, setHidden } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Toast } from '../../ui/toast.ts';
import type { GameMenu } from '../core/gameMenu3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';

/** The start a NEW game gets: ?start=bar in the address, else the Debug row's stored choice, else today's start. */
export function startChoice(storage: SaveStorage, search: string = pageSearch()): StartVariant {
  const q = new URLSearchParams(search).get('start');
  return startVariantOf(q ?? storage.get(START_NEXT_KEY));
}

/** A new bar-start game was just made: the guide begins at the tap and the first evening begins. Call BEFORE the guide is set up. */
export function beginBarStart(storage: SaveStorage): void {
  storage.set(GUIDE_V2_KEY, serializeGuideV2(barStartGuide()));
  storage.set(START_TRIAL_KEY, serializeFirstEvening(FIRST_EVENING_NEW));
}

/** A new game with today's start: an older trial state on this device must not follow it. */
export function clearBarStart(storage: SaveStorage): void {
  storage.remove(START_TRIAL_KEY);
}

/** The crooked start table: a little turned and one leg short (a look only; moving the table rebuilds its model straight). */
const CROOKED_YAW = 0.16;
const CROOKED_ROLL = 0.04;

export interface StartBar3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  storage: SaveStorage;
  menu: GameMenu;
  room(): Room;
  items(): readonly FurnitureItem[];
  /** A look only: turns and tips one item's model once (room/roomView.ts tilt). */
  tilt(uid: number, yaw: number, roll: number): void;
  inTavern(): boolean;
  /** True while the player's hands are full: a pour waits, a mug is on the tray or an order is queued. */
  busy(): boolean;
  /** Morning: the daylight look (the evening keeps the game's night look). */
  setNight(on: boolean): void;
  /** The land note's button: the Worlds card with the farm. */
  openLand(): void;
}

export function setupStartBar3d(h: StartBar3dHooks) {
  const { api, ui, panels, toast, storage } = h;
  const text = START_BAR_TEXT;
  let ev: FirstEvening | null = parseFirstEvening(storage.get(START_TRIAL_KEY));
  const save = (): void => {
    if (ev) storage.set(START_TRIAL_KEY, serializeFirstEvening(ev));
  };

  // ---------- the evening chip (next to the pinned guide button) ----------
  const chip = el('div', 'sb3-chip ui-panel');
  chip.setAttribute('role', 'status');
  const line = el('span', 'sb3-line');
  const count = el('span', 'sb3-count');
  chip.append(line, count);
  ui.appendChild(chip);

  // ---------- the "first night" card ----------
  const card = panelShell(ui, 'night-card-panel sb3-card', text.card.title);
  const cardLead = el('div', 'catalog-sub sb3-lead', text.card.lead);
  const rows = el('div', 'catalog-list night-card');
  card.body.append(cardLead, rows);
  const lock = el('button', 'btn', text.card.close);
  lock.type = 'button';
  lock.addEventListener('click', () => panels.close());
  card.strip.append(lock);
  panels.add('firstNight', card.el, undefined, () => {
    if (ev?.stage !== 'card') return;
    step(eveningNext(ev));
  });

  // ---------- the land note ----------
  const land = panelShell(ui, 'night-card-panel sb3-land', text.land.title);
  const note = el('div', 'sb3-note', text.land.note);
  land.body.append(el('div', 'catalog-sub sb3-lead', text.land.lead), note, el('div', 'catalog-sub sb3-later', text.land.later));
  const go = el('button', 'btn', text.land.go);
  go.type = 'button';
  const stay = el('button', 'btn', text.land.stay);
  stay.type = 'button';
  let wentToLand = false;
  go.addEventListener('click', () => {
    wentToLand = true;
    panels.close();
    h.openLand();
  });
  stay.addEventListener('click', () => panels.close());
  land.strip.append(stay, go);
  panels.add('landNote', land.el, undefined, () => {
    if (ev?.stage !== 'land') return;
    step(eveningNext(ev));
    if (!wentToLand) toast(text.land.toast);
  });

  function drawCard(): void {
    if (!ev) return;
    const list: [string, string][] = [
      [text.card.rows.guests, String(ev.served)],
      [text.card.rows.gems, String(ev.gems)],
      ...(ev.perfect > 0 ? [[text.card.rows.perfect, String(ev.perfect)] as [string, string]] : []),
    ];
    rows.replaceChildren(
      ...list.map(([k, v]) => {
        const row = el('div', 'night-row');
        row.append(el('span', 'night-k', k), el('span', 'night-v', v));
        return row;
      }),
    );
  }

  function draw(): void {
    const on = ev?.stage === 'evening';
    setHidden(chip, !on || !h.inTavern());
    if (!ev || !on) return;
    line.textContent = eveningLine(ev);
    count.textContent = eveningCount(ev);
  }

  function step(next: FirstEvening): void {
    ev = next;
    save();
    draw();
  }

  function feed(e: FirstEveningEvent): void {
    if (!ev || ev.stage !== 'evening') return;
    step(eveningEvent(ev, e));
  }

  api.onTavern((e) => {
    if (e.t === 'served') feed({ t: 'served' });
    if (e.t === 'poured' && e.grade === 'perfect') feed({ t: 'perfect' });
    if (e.t === 'collected') feed({ t: 'paid', gems: e.gains.reduce((n, g) => n + g.count, 0) });
  });

  // The card and the note wait for a quiet moment in the tavern: nothing open, not mid-pour (a panel never cuts into the player's hands).
  let showAt = 0;
  window.setInterval(() => {
    crook();
    draw();
    if (!ev || (ev.stage !== 'card' && ev.stage !== 'land')) return;
    if (!h.inTavern() || panels.open !== null || h.menu.isOpen || h.busy()) return void (showAt = 0);
    if (showAt === 0) return void (showAt = performance.now() + (ev.stage === 'card' ? 1200 : 900));
    if (performance.now() < showAt) return;
    showAt = 0;
    if (ev.stage === 'card') {
      drawCard();
      panels.show('firstNight');
    } else {
      h.setNight(false);
      wentToLand = false;
      panels.show('landNote');
    }
  }, 300);

  /** The table on its start spot is crooked on a bar-start save (once per model: a move rebuilds the model straight on its new spot). */
  function crook(): void {
    if (!ev || !h.inTavern()) return;
    const room = h.room();
    const home = startSpotsOf(room)?.table; // KITCHEN APART: the apart tavern's own start spots
    const table = home ? h.items().find((i) => i.typeId === 'table' && i.x === home.x && i.y === home.y && i.facing === 'down') : undefined;
    if (table) h.tilt(table.uid, CROOKED_YAW, CROOKED_ROLL);
  }

  // ---------- Debug: the start of the NEXT new game, and the evening again on this save ----------
  h.menu.addSetting(
    () => `New game start: ${startVariantOf(storage.get(START_NEXT_KEY)) === 'bar' ? 'Behind your bar (trial)' : 'Classic'}`,
    () => {
      if (startVariantOf(storage.get(START_NEXT_KEY)) === 'bar') storage.remove(START_NEXT_KEY);
      else storage.set(START_NEXT_KEY, 'bar');
    },
    'Trial: the next NEW game starts behind your own shabby bar (same as ?start=bar)',
    'Debug',
  );
  h.menu.addSetting(
    () => 'Replay the first evening',
    () => {
      h.setNight(true);
      step({ ...FIRST_EVENING_NEW });
      toast(text.welcome);
    },
    'Trial: the first-evening chip, the first night card and the land note run again on this save',
    'Debug',
  );

  if (ev?.stage === 'evening' && ev.served === 0) toast(text.welcome);
  draw();
  return {
    /** The trial's state (tests, the e2e hook); null = this save is not a bar start. */
    get state(): FirstEvening | null {
      return ev;
    },
  };
}

export type StartBar3d = ReturnType<typeof setupStartBar3d>;
