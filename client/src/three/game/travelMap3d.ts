// H1 TRAVEL MAP (docs/PLAN-OVERWORLD.md 3, PLAN-WORLD-BLEND W3): the Worlds panel in 3D becomes TRAVEL. A MAP tab (a code-drawn parchment board
// with pins: Your tavern, Your land, Grand Hotel, Lake and woods, Mine tunnel, The crypt) and a ROOMS tab (My room, Popular, New, Search by name).
// Pins come from the pure travelPins(); the rooms list from the pure roomsView(). Offline there is no room list yet: an empty state and your own
// suite. A tap on a pin calls go(place), the same entry the old cards used (places3d.ts), after a short fade. Lantern Dark, 44 px targets.
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Place, PlaceCard } from '../../ui/travelPanel.ts';
import './travelMap3d.css';
import { guidePin } from './guidePin.ts';
import { placeTravelLabels } from './travelLabels.ts';
import { TOWN_PARK_NAME, type StageId } from '@pixel-hotel/shared';
import { stageOpen } from './stageStore.ts';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';
import { TRAVEL_SHEET_TITLE, travelTabStrip, travelTabsShown } from './travelTabs.ts';

/** The map pins: the six places of the plan; 'grand' is the Grand Hotel (H2), 'farm' only outside one-world mode. */
/** 'square' = the castle square market (CS1), only while its flag is on. */
export type PinId = 'tavern' | 'realm' | 'farm' | 'grand' | 'square' | 'lakeside' | 'mine' | 'dungeon';

export interface Pin {
  id: PinId;
  /** The existing place it opens (none = Coming soon). */
  place: Place | null;
  name: string;
  status: string;
  /** null = open; else why not. */
  locked: string | null;
  here: boolean;
  badge?: string;
  /** Position on the board, in percent. */
  x: number;
  y: number;
}

/** Keep the full reason for the pin's accessible name and its tap feedback. */
export function travelLabel(p: Pick<Pin, 'name' | 'locked'>): string {
  const level = /^Opens at level (\d+)\.?$/.exec(p.locked ?? '');
  return level ? p.name + ' · Lv ' + level[1] : p.name;
}

const GRAND_SOON = 'Coming soon';

const LAYOUT: Record<PinId, { place: Place | null; name: string; x: number; y: number; status: string }> = {
  farm: { place: 'farm', name: 'Your farm', x: 22, y: 12, status: 'Crops, soil and seeds' },
  grand: { place: null, name: 'Grand Hotel', x: 78, y: 12, status: 'Meet people, find rooms' },
  square: { place: null, name: 'Castle Square', x: 50, y: 18, status: 'Market stalls: seeds, furniture, blocks, hats, parcels' },
  realm: { place: 'realm', name: 'Your land', x: 22, y: 36, status: 'Build, grow crops and divert water' },
  tavern: { place: 'shop', name: 'Your tavern', x: 50, y: 42, status: 'Earn by serving food and drinks' },
  mine: { place: 'mine', name: 'Mine tunnel', x: 78, y: 62, status: 'Mine ore for the forge' },
  lakeside: { place: 'lakeside', name: 'Lake and woods', x: 22, y: 72, status: 'Fish and chop wood' },
  dungeon: { place: 'dungeon', name: 'The crypt', x: 52, y: 88, status: 'Fight and bring loot home' },
};

/** L2e TOWN PARK: while the park is on the lakeside pin is the town park, on the board just south-west of the castle square
 * (NO CLUTTER 18 Dec: at 30 / 24 its 44 px button covered the farm and land pins on a phone; pins keep 12 % across or 15 % down apart). */
const PARK_PIN = { place: 'lakeside' as Place, name: TOWN_PARK_NAME, x: 36, y: 28, status: 'By the castle square: fish and chop wood' };

const ORDER: readonly PinId[] = ['farm', 'grand', 'square', 'realm', 'tavern', 'mine', 'lakeside', 'dungeon'];

/** The Grand Hotel pin's live state (H2): its status line and whether the player is in it. Absent = Coming soon. */
export interface GrandPin {
  status: string;
  here: boolean;
}

/** STAGED DISCOVERY (shared staging.ts): the staged thing behind each place pin; a pin whose thing is not open yet is not on the map. */
export const PIN_STAGE: Partial<Record<PinId, StageId>> = { realm: 'land', farm: 'land', lakeside: 'lake', mine: 'mine', dungeon: 'crypt' };

/** The pins for these cards. W3: in one-world mode the farm shares Your land, also reached through the tavern. Flag off: every card shows. */
export function travelPins(cards: readonly PlaceCard[], oneWorld: boolean, grand: GrandPin | null = null, square: GrandPin | null = null, open: (id: StageId) => boolean = () => true, park = false): Pin[] {
  const byPlace = new Map(cards.map((c) => [c.place, c] as const));
  const pins: Pin[] = [];
  for (const id of ORDER) {
    const l = id === 'lakeside' && park ? PARK_PIN : id === 'realm' && park && oneWorld ? { ...LAYOUT.realm, x: 20, y: 58 } : LAYOUT[id];
    if (oneWorld && id === 'farm') continue;
    const stage = PIN_STAGE[id];
    if (stage && !open(stage)) continue;
    if (id === 'grand') {
      pins.push({ id, place: null, name: l.name, status: grand?.status ?? l.status, locked: grand ? null : GRAND_SOON, here: grand?.here ?? false, x: l.x, y: l.y });
      continue;
    }
    // CS1: the square pin only exists while its flag is on (no Coming soon pin).
    if (id === 'square') {
      if (square) pins.push({ id, place: null, name: l.name, status: square.status || l.status, locked: null, here: square.here, x: l.x, y: l.y });
      continue;
    }
    const c = l.place ? byPlace.get(l.place) : undefined;
    // A card the host did not make (the realm before its run exists) is not a pin.
    if (!c) continue;
    pins.push({ id, place: l.place, name: l.name, status: c.status || l.status, locked: c.locked, here: c.here, badge: c.badge, x: l.x, y: l.y });
  }
  return pins;
}

// ---------- ROOMS tab ----------

export type RoomsSort = 'mine' | 'popular' | 'new';

export interface RoomRow {
  id: string;
  name: string;
  /** 1 to 5. */
  stars: number;
  /** Ghost rooms of the hotel's townsfolk (always labelled, never shown as players). */
  townsfolk: boolean;
  /** Days since it was made; smaller = newer. */
  ageDays: number;
}

export interface RoomsView {
  rows: RoomRow[];
  /** Why the list is empty (null = it is not). */
  empty: string | null;
}

export const ROOMS_EMPTY = EMPTY_LINES.rooms;

/** Filters, searches by name (case, spaces ignored at the ends) and sorts. Offline `all` is empty until the townsfolk rooms exist (H3). */
export function roomsView(all: readonly RoomRow[], sort: RoomsSort, query: string): RoomsView {
  const q = query.trim().toLowerCase();
  let rows = all.filter((r) => q === '' || r.name.toLowerCase().includes(q));
  if (sort === 'popular') rows = [...rows].sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));
  else if (sort === 'new') rows = [...rows].sort((a, b) => a.ageDays - b.ageDays || a.name.localeCompare(b.name));
  if (rows.length > 0) return { rows, empty: null };
  return { rows, empty: q !== '' ? `No room named "${query.trim()}".` : ROOMS_EMPTY };
}

export interface TravelMapOptions {
  oneWorld: boolean;
  /** A tap on a pin / row that is open and not here. */
  go(place: Place): void;
  /** Opens the player's own suite (My room). */
  myRoom(): void;
  /** The rooms of others (townsfolk now, listed rooms online later). Optional: none = the empty state. */
  rooms?(): RoomRow[];
  /** Opens a listed room read-only (H3); offline: travels to that neighbour's door on its landing. */
  visit?(id: string): void;
  visitAgain?(): string | null;
  revisit?(name: string): Promise<boolean>;
  /** H2: the Grand Hotel pin goes live (status line, here, walk in by the front door). Absent = Coming soon. */
  grand?: { status(): string; here(): boolean; go(): void };
  /** CS1: the castle square pin (flag on). Absent = no pin. */
  square?: { status(): string; here(): boolean; go(): void };
  /** L2e TOWN PARK: the lakeside pin reads 'Town park' and sits by the square. */
  park?: boolean;
  /** P4 ONE TRAVEL SHEET: the Town tab (shown while here() = on the castle square) swaps to the town map. */
  town?: { here(): boolean; open(): void };
}

export interface TravelMap {
  readonly el: HTMLElement;
  refresh(cards: readonly PlaceCard[]): void;
  /** Opens on the Rooms tab, Popular first (the hotel desk, the lift's Find a room). */
  showRooms(): void;
  refreshVisits(): void;
}

type Tab = 'map' | 'rooms';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Use the pins left after discovery and mode filtering. Town park is reached by the square's west road. */
export function travelRoads(pins: readonly Pin[], park: boolean): string[] {
  const byId = new Map(pins.map((pin) => [pin.id, pin] as const));
  const roads: string[] = [];
  for (const pin of pins) {
    if (pin.id === 'tavern') continue;
    const origin = pin.id === 'farm' ? 'realm' : pin.id === 'lakeside' && park ? 'square' : 'tavern';
    const from = byId.get(origin);
    if (from) roads.push(`M${from.x} ${from.y} L${pin.x} ${pin.y}`);
  }
  return roads;
}

/** The parchment board: a lake, a wood, hills and the dotted roads between the pins, all inline SVG on one cream sheet. */
function boardArt(roads: readonly string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'tm-art');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <path d="M6 66 Q14 58 30 62 Q40 70 30 82 Q14 88 6 80 Z" fill="#3a6f9a" opacity=".55"/>
    <path d="M62 54 L72 44 L82 56 L92 50 L96 70 L60 70 Z" fill="#7a5a3a" opacity=".45"/>
    <path d="M60 4 L68 -2 L100 -2 L100 22 L56 22 Z" fill="#8a7d5a" opacity=".35"/>
    <circle cx="12" cy="30" r="4" fill="#3e7a3a" opacity=".5"/><circle cx="8" cy="40" r="3" fill="#3e7a3a" opacity=".5"/>
    <g fill="none" stroke="#5b4326" stroke-width=".9" stroke-dasharray="2 2" stroke-linecap="round" opacity=".75">
      ${roads.map((d) => `<path d="${d}"/>`).join('')}
    </g>`;
  return svg;
}

export function createTravelMap(parent: HTMLElement, opts: TravelMapOptions): TravelMap {
  const shell = panelShell(parent, 'travel-panel worlds-panel travel-map', TRAVEL_SHEET_TITLE);
  let tab: Tab = 'map';
  let sort: RoomsSort = 'mine';
  let query = '';
  let lastCards: readonly PlaceCard[] = [];

  // P4 ONE TRAVEL SHEET (travelTabs.ts): Town (on the square: swaps to the town map) / Places / Rooms; the strip is rebuilt per render
  // because Town comes and goes with the square.
  const tabsHost = el('div', 'tm-tabs-host');
  const content = el('div', 'tm-content');
  shell.body.append(tabsHost, content);

  const reason = el('div', 'tm-reason');
  reason.setAttribute('role', 'status');
  const pinGo = (p: Pin): void => {
    if (p.here) return;
    if (p.locked !== null) {
      reason.textContent = p.name + ' · ' + p.locked;
      reason.hidden = false;
      reason.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (p.id === 'grand') return opts.grand?.go();
    if (p.id === 'square') return opts.square?.go();
    if (p.place) opts.go(p.place);
  };

  function pinButton(p: Pin): HTMLButtonElement {
    const b = el('button', `tm-pin pin-${p.id}${p.here ? ' here' : ''}${p.locked ? ' locked' : ''}`);
    b.type = 'button';
    b.style.left = `${p.x}%`;
    b.style.top = `${p.y}%`;
    const dot = el('span', 'tm-dot');
    dot.setAttribute('aria-hidden', 'true');
    b.append(dot);
    if (p.badge) b.append(el('span', 'btn-badge tm-badge', p.badge));
    // START IN THE TOWN: the pin the guide's current step needs pulses like a guided HUD button (game/guidePin.ts).
    if (guidePin() === p.id && !p.here) b.classList.add('g2-hl');
    const open = p.place !== null || (p.id === 'grand' && opts.grand !== undefined) || (p.id === 'square' && opts.square !== undefined);
    // Locked pins explain access. The destination itself stays unavailable.
    b.disabled = p.here || (!open && p.locked === null);
    b.title = p.locked ?? (p.here ? `You are at ${p.name}` : `Go to ${p.name}`);
    b.setAttribute('aria-label', `${p.name}. ${p.locked ?? (p.here ? 'You are here' : p.status)}`);
    b.addEventListener('click', () => pinGo(p));
    return b;
  }

  function mapTab(): HTMLElement[] {
    const pins = travelPins(lastCards, opts.oneWorld, opts.grand ? { status: opts.grand.status(), here: opts.grand.here() } : null, opts.square ? { status: opts.square.status(), here: opts.square.here() } : null, stageOpen, opts.park === true);
    reason.hidden = true;
    const board = el('div', 'tm-board');
    const art = boardArt(travelRoads(pins, opts.park === true));
    // OWNER 4 DEC: the words live in their own layer, placed by the pure label rule (travelLabels.ts): they never overlap or leave the board.
    const words = el('div', 'tm-words');
    words.setAttribute('aria-hidden', 'true');
    const wordEls = pins.map((p) => el('span', `tm-label${p.here ? ' here' : ''}${p.locked ? ' locked' : ''}`, travelLabel(p)));
    words.append(...wordEls);
    board.append(art, ...pins.map(pinButton), words);
    const place = (): void => {
      const bw = board.clientWidth;
      const bh = board.clientHeight;
      if (bw <= 0 || bh <= 0) return;
      // Measure the whole word (a cap from an earlier pass, e.g. before the pixel font loaded, would cut it short).
      // An absolute word at a big `left` also shrinks to the room on its right: measure it at left 0.
      for (const e of wordEls) {
        e.style.maxWidth = '';
        e.style.left = '0px';
      }
      // Here first, then the guided pin, then data order: the important words win a shared spot.
      const rank = (p: Pin | undefined): number => (p?.here ? 2 : 0) + (p && guidePin() === p.id ? 1 : 0);
      const order = pins.map((_, i) => i).sort((a, b) => rank(pins[b]) - rank(pins[a]) || a - b);
      const boxes = placeTravelLabels(
        order.map((i) => ({ x: ((pins[i]?.x ?? 0) / 100) * bw, y: ((pins[i]?.y ?? 0) / 100) * bh, w: (wordEls[i]?.offsetWidth ?? 0) + 1 /* offsetWidth rounds a 69.4 px word down: an ellipsis */, h: wordEls[i]?.offsetHeight ?? 0 })),
        { w: bw, h: bh },
      );
      order.forEach((i, k) => {
        const e = wordEls[i];
        const box = boxes[k];
        if (!e) return;
        e.style.visibility = box ? '' : 'hidden';
        if (!box) return;
        e.style.left = `${box.x}px`;
        e.style.top = `${box.y}px`;
        e.style.maxWidth = `${box.w}px`;
      });
    };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(place).observe(board);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(place);
    void document.fonts?.ready.then(place);
    // The pixel font may load only once a word first uses it (after `ready`), and the panel's opening animation: place again then.
    document.fonts?.addEventListener?.('loadingdone', place, { once: true });
    window.setTimeout(place, 450);
    const rows = el('div', 'tm-rows');
    for (const p of pins) {
      const r = el('button', `tm-row${p.here ? ' here' : ''}${p.locked ? ' locked' : ''}`);
      r.type = 'button';
      r.append(el('span', 'tm-row-name', p.name), el('span', 'tm-row-sub', p.locked ?? (p.here ? 'You are here' : p.status)));
      if (p.locked) r.append(el('span', 'lock-tag', p.place === null ? 'Soon' : 'Locked'));
      if (p.here) r.append(el('span', 'plate here-tag', 'Here'));
      r.disabled = p.locked !== null || p.here || (p.place === null && !(p.id === 'grand' && opts.grand) && !(p.id === 'square' && opts.square));
      r.addEventListener('click', () => pinGo(p));
      rows.appendChild(r);
    }
    return [board, reason, rows];
  }

  let refreshVisits = (): void => {};
  function roomsTab(): HTMLElement[] {
    const bar = el('div', 'tm-sorts');
    for (const [id, label] of [['mine', 'My room'], ['popular', 'Popular'], ['new', 'New']] as const) {
      const b = el('button', `btn tm-sort${sort === id ? ' on' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => {
        sort = id;
        render();
      });
      bar.appendChild(b);
    }
    const search = el('input', 'tm-search');
    search.type = 'search';
    search.placeholder = 'Search by name';
    search.maxLength = 24;
    search.value = query;
    search.setAttribute('aria-label', 'Search rooms by name');
    const list = el('div', 'tm-rooms');
    let shown: string | null = null;
    const fill = (): void => {
      shown = opts.visitAgain?.() ?? null;
      const items: HTMLElement[] = [];
      if (sort === 'mine') {
        const mine = el('button', 'tm-room mine');
        mine.type = 'button';
        mine.append(el('span', 'tm-row-name', 'My room'), el('span', 'tm-row-sub', 'Your own hotel room'));
        mine.addEventListener('click', () => opts.myRoom());
        items.push(mine);
      }
      const host = shown;
      if (host && opts.revisit && host.toLowerCase().includes(query.trim().toLowerCase())) {
        const again = el('button', 'tm-room tm-again');
        again.type = 'button';
        again.append(el('span', 'tm-row-name', host), el('span', 'tm-row-sub', 'Visit again'));
        again.addEventListener('click', async () => {
          if (again.disabled || !opts.revisit) return;
          if (opts.visitAgain?.() !== host) return fill();
          again.disabled = true;
          try { await opts.revisit(host); }
          finally { again.disabled = false; }
        });
        items.push(again);
      }
      const v = roomsView(opts.rooms?.() ?? [], sort === 'mine' ? 'popular' : sort, query);
      for (const r of sort === 'mine' && query === '' ? [] : v.rows) {
        const b = el('button', 'tm-room');
        b.type = 'button';
        b.append(el('span', 'tm-row-name', r.name), el('span', 'tm-row-sub', `${'*'.repeat(Math.max(1, Math.min(5, r.stars)))}${r.townsfolk ? ' Townsfolk' : ''}`));
        b.addEventListener('click', () => opts.visit?.(r.id));
        items.push(b);
      }
      if (items.length === 0 || (sort === 'mine' && query !== '' && items.length === 1)) items.push(el('p', 'tm-empty', v.empty ?? ROOMS_EMPTY));
      else if (sort === 'mine' && items.length === 1 && (opts.rooms?.().length ?? 0) === 0) items.push(el('p', 'tm-empty', ROOMS_EMPTY));
      list.replaceChildren(...items);
    };
    refreshVisits = () => {
      if ((opts.visitAgain?.() ?? null) !== shown) fill();
    };
    search.addEventListener('input', () => {
      query = search.value;
      fill();
    });
    fill();
    return [bar, search, list];
  }

  function render(): void {
    const strip = travelTabStrip(travelTabsShown(opts.town?.here() ?? false), (t) => {
      if (t === 'town') return opts.town?.open();
      const next: Tab = t === 'rooms' ? 'rooms' : 'map';
      if (next === tab) return;
      tab = next;
      render();
    });
    strip.light(tab === 'rooms' ? 'rooms' : 'places');
    tabsHost.replaceChildren(strip.el);
    content.replaceChildren(...(tab === 'map' ? mapTab() : roomsTab()));
  }

  return {
    el: shell.el,
    refresh(cards) {
      lastCards = cards;
      render();
    },
    refreshVisits() {
      if (tab === 'rooms') refreshVisits();
    },
    showRooms() {
      tab = 'rooms';
      sort = 'popular';
      query = '';
      render();
    },
  };
}

export type { Place, PlaceCard };
