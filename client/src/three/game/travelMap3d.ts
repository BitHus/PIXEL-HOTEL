// H1 TRAVEL MAP (docs/PLAN-OVERWORLD.md 3, PLAN-WORLD-BLEND W3) -> BIG-ALL-8 THE MAPS (owner 18 Dec, docs/PLAN-MAPS-18DEC.md option A): the
// WORLD page of the one Map screen (World / Town tabs, travelTabs.ts). A drawn parchment board (mapArt.ts): one little drawing per place
// (Your tavern, Castle Square, Your land, Grand Hotel, Town park / Lake and woods, Mine tunnel, The crypt), dotted roads, trees, a compass,
// a place not open yet as a CLOUD with a short hint, and the 'you are here' doll. DOOR INTENT: one tap PICKS a place (the card under the
// board says what it is), Go there or a second tap travels through go(place), the same entry as before (places3d.ts). Under it every place as
// a row and the Grand Hotel's Rooms list (My room, Popular, New, Search by name). Pins come from the pure travelPins(); rooms from roomsView().
// Lantern Dark panel, 44 px targets.
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Place, PlaceCard } from '../../ui/travelPanel.ts';
import './travelMap3d.css';
import { guidePin } from './guidePin.ts';
import { type LabelBox, placeTravelLabels } from './travelLabels.ts';
import { type MapArt, mapArtImg, paintWorldBoard } from './mapArt.ts';
import { TOWN_PARK_NAME, type StageId } from '@pixel-hotel/shared';
import { lockProgress, stageOpen } from './stageStore.ts';
import { lockPart, type LockProgress, stageLock } from './lockText.ts';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';
import { TRAVEL_SHEET_TITLE, travelTabStrip, travelTabsShown } from './travelTabs.ts';

/** The map pins: the six places of the plan; 'grand' is the Grand Hotel (H2), 'farm' only outside one-world mode. */
/** 'square' = the castle square market (CS1), only while its flag is on. */
export type PinId = 'tavern' | 'realm' | 'farm' | 'grand' | 'square' | 'lakeside' | 'woods' | 'mine' | 'dungeon';

export interface Pin {
  id: PinId;
  /** The existing place it opens (none = Coming soon). */
  place: Place | null;
  name: string;
  status: string;
  /** null = open; else why not. */
  locked: string | null;
  /** BIG-ALL-8: a few words under a closed place's cloud on the board ('Level 1 of 3', '120 of 200 renown'); absent while open. */
  hint?: string;
  /** BIG-ALL-8: the place's staged thing is not open yet (a cloud, no road). */
  staged?: true;
  here: boolean;
  badge?: string;
  /** GUEST OF THE EVENING: who has an open wish for something from here ('Nell would love 2 copper ore.'); absent = no line. */
  wish?: string;
  /** Position on the board, in percent. */
  x: number;
  y: number;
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
  woods: { place: 'woods', name: 'The woodland', x: 22, y: 86, status: 'Chop, gather, break rocks and fish the river' },
  dungeon: { place: 'dungeon', name: 'The crypt', x: 52, y: 88, status: 'Fight and bring loot home' },
};

/** L2e TOWN PARK: while the park is on the lakeside pin is the town park, on the board just south-west of the castle square
 * (NO CLUTTER 18 Dec: at 30 / 24 its 44 px button covered the farm and land pins on a phone; pins keep 12 % across or 15 % down apart).
 * TESTER 19 DEC R3 M1: at 36 / 28 its two-line word had no room under the cloud (the tavern) or over it (the castle) and sat on the
 * castle's road; at 24 / 28 the word fits right under its own picture. */
const PARK_PIN = { place: 'lakeside' as Place, name: TOWN_PARK_NAME, x: 24, y: 28, status: 'West of the castle square, over the stone bridge: fish and chop wood' };

const ORDER: readonly PinId[] = ['farm', 'grand', 'square', 'realm', 'tavern', 'mine', 'lakeside', 'woods', 'dungeon'];

/** The Grand Hotel pin's live state (H2): its status line and whether the player is in it. Absent = Coming soon. */
export interface GrandPin {
  status: string;
  here: boolean;
}

/** STAGED DISCOVERY (shared staging.ts): the staged thing behind each place pin. BIG-ALL-8 THE MAPS (owner 18 Dec): a place whose thing
 *  is not open yet stays on the map as a CLOUD with a short hint (it still opens nothing; the ladder decides when it opens). */
export const PIN_STAGE: Partial<Record<PinId, StageId>> = { realm: 'land', farm: 'land', lakeside: 'lake', woods: 'woods', mine: 'mine', dungeon: 'crypt' };

/** The few words under a locked place's cloud: the first sentence ('Level 1 of 3. Serve guests to level up.' -> 'Level 1 of 3'). */
export function shortLock(locked: string): string {
  return locked.split('. ')[0]!.replace(/\.$/, '');
}

/** The pins for these cards. W3: in one-world mode the farm shares Your land, also reached through the tavern. Flag off: every card shows. */
export function travelPins(cards: readonly PlaceCard[], oneWorld: boolean, grand: GrandPin | null = null, square: GrandPin | null = null, open: (id: StageId) => boolean = () => true, park = false, have: LockProgress = { renown: 0, level: 1 }): Pin[] {
  const byPlace = new Map(cards.map((c) => [c.place, c] as const));
  const pins: Pin[] = [];
  for (const id of ORDER) {
    // While the park is on, Your land moves to the empty south-west (the park takes the north-west; BIG-ALL-8: a cloud's two-line word fits there).
    const l = id === 'lakeside' && park ? PARK_PIN : id === 'realm' && park ? { ...LAYOUT.realm, x: 20, y: 58 } : LAYOUT[id];
    if (oneWorld && id === 'farm') continue;
    const stage = PIN_STAGE[id];
    const closed = stage !== undefined && !open(stage);
    if (id === 'grand') {
      pins.push({ id, place: null, name: l.name, status: grand?.status ?? l.status, locked: grand ? null : GRAND_SOON, ...(grand ? {} : { hint: GRAND_SOON }), here: grand?.here ?? false, x: l.x, y: l.y });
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
    if (closed && stage) {
      const lock = stageLock(stage, have);
      pins.push({ id, place: l.place, name: l.name, status: c.status || l.status, locked: lock.locked, hint: lock.hint, staged: true, here: false, x: l.x, y: l.y });
      continue;
    }
    pins.push({ id, place: l.place, name: l.name, status: c.status || l.status, locked: c.locked, ...(c.locked ? { hint: shortLock(c.locked) } : {}), here: c.here, badge: c.badge, x: l.x, y: l.y });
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
  /** OWN WORLDS: the button 'Your worlds' on the Your land card, and the name of the other world the player is in now. */
  worlds?: { shown(): boolean; hereName(): string | null; open(): void };
  /** GUEST OF THE EVENING: at most one line per place, who a wish is for (tavern/eveningGuestText.ts eveningPlaceLines). */
  wishes?(): Partial<Record<Place, string>>;
}

export interface TravelMap {
  readonly el: HTMLElement;
  refresh(cards: readonly PlaceCard[]): void;
  /** Opens on the Rooms tab, Popular first (the hotel desk, the lift's Find a room). */
  showRooms(): void;
  refreshVisits(): void;
}

type View = 'map' | 'rooms';

/** BIG-ALL-8: the drawing of each place on the World page (the lakeside reads as the town park while the park is on). */
const PIC: Record<PinId, MapArt> = { tavern: 'tavern', realm: 'land', farm: 'land', grand: 'hotel', square: 'square', lakeside: 'lake', woods: 'woods', mine: 'mine', dungeon: 'crypt' };
/** css px per art px of the World page's drawings and parchment (crisp, whole px). */
const ART_SCALE = 2;
/** Half the box of a place's drawing on the board (px): the words keep clear of it. */
const PIC_R = 22;

/** The roads as pin pairs: every discovered place to its origin (the farm from your land, the park from the square's west road, the rest from
 *  your tavern). A place still in its cloud (staged) gets no road. */
export function travelRoadPairs(pins: readonly Pin[], park: boolean): [Pin, Pin][] {
  const byId = new Map(pins.filter((p) => !p.staged).map((pin) => [pin.id, pin] as const));
  const roads: [Pin, Pin][] = [];
  for (const pin of pins) {
    if (pin.id === 'tavern' || pin.staged) continue;
    const origin = pin.id === 'farm' || pin.id === 'woods' ? 'realm' : pin.id === 'lakeside' && park ? 'square' : 'tavern';
    const from = byId.get(origin);
    if (from) roads.push([from, pin]);
  }
  return roads;
}

/** The same roads as SVG path words (percent of the board). */
export function travelRoads(pins: readonly Pin[], park: boolean): string[] {
  return travelRoadPairs(pins, park).map(([a, b]) => `M${a.x} ${a.y} L${b.x} ${b.y}`);
}

/** What the pick card says about a place, and whether its Go button shows. A closed place's lock has its own line under it. */
export function pickLine(p: Pick<Pin, 'here' | 'locked' | 'status'>): { line: string; go: boolean } {
  if (p.here) return { line: 'You are here.', go: false };
  return { line: p.status, go: p.locked === null };
}

export function createTravelMap(parent: HTMLElement, opts: TravelMapOptions): TravelMap {
  const shell = panelShell(parent, 'travel-panel worlds-panel travel-map', TRAVEL_SHEET_TITLE);
  let view: View = 'map';
  let sort: RoomsSort = 'mine';
  let query = '';
  let lastCards: readonly PlaceCard[] = [];
  /** The place picked on the board (one tap picks, Go there or a second tap travels: door intent). */
  let sel: PinId | null = null;

  // BIG-ALL-8: World (this panel) / Town (the town map, swapped in place); the strip is rebuilt per render because Town comes with the square.
  const tabsHost = el('div', 'tm-tabs-host');
  const content = el('div', 'tm-content');
  shell.body.append(tabsHost, content);

  const canGo = (p: Pin): boolean =>
    !p.here && p.locked === null && (p.place !== null || (p.id === 'grand' && opts.grand !== undefined) || (p.id === 'square' && opts.square !== undefined));
  const travelTo = (p: Pin): void => {
    if (!canGo(p)) return;
    if (p.id === 'grand') return opts.grand?.go();
    if (p.id === 'square') return opts.square?.go();
    if (p.place) opts.go(p.place);
  };

  function mapTab(): HTMLElement[] {
    const pins = travelPins(lastCards, opts.oneWorld, opts.grand ? { status: opts.grand.status(), here: opts.grand.here() } : null, opts.square ? { status: opts.square.status(), here: opts.square.here() } : null, stageOpen, opts.park === true, lockProgress());
    const park = opts.park === true;
    const wishes = opts.wishes?.() ?? {};
    for (const p of pins) if (p.place && !p.locked && wishes[p.place]) p.wish = wishes[p.place];
    // The guide's place is picked when the map opens, so one tap on Go there follows the guide.
    const guided = pins.find((p) => p.id === guidePin() && !p.here);
    if (guided && sel !== guided.id) sel = guided.id;
    if (sel && !pins.some((p) => p.id === sel && !p.here)) sel = null;

    const board = el('div', 'tm-board');
    const art = document.createElement('canvas');
    art.className = 'tm-art map-px';
    art.setAttribute('aria-hidden', 'true');
    const doll = mapArtImg('doll', ART_SCALE, 'tm-doll');
    const here = pins.find((p) => p.here);
    doll.hidden = !here;
    // The words live in their own layer, placed by the pure label rule (travelLabels.ts): they never overlap or leave the board.
    const words = el('div', 'tm-words');
    words.setAttribute('aria-hidden', 'true');
    const wordEls = pins.map((p) => {
      const w = el('span', `tm-label${p.here ? ' here' : ''}${p.locked ? ' locked' : ''}`, p.name);
      if (p.locked && p.hint) w.append(el('span', 'tm-hint', p.hint));
      return w;
    });
    words.append(...wordEls);

    // The pick card under the board: the picture, the name, one line, and Go there (only when it can go).
    const pick = el('div', 'tm-pick');
    pick.setAttribute('role', 'status');
    const pickPic = el('span', 'tm-pick-pic');
    const pickName = el('span', 'tm-pick-name');
    const pickLineEl = el('span', 'tm-pick-line');
    const pickText = el('span', 'tm-pick-text');
    const pickWish = el('span', 'tm-wish');
    // A closed place: what is there (the line), then how far you are and how to earn more, with a thin bar.
    const pickLock = el('span', 'tm-pick-lock');
    const pickBar = el('div', 'renown-bar');
    const pickFill = el('div', 'renown-fill');
    pickBar.append(pickFill);
    pickText.append(pickName, pickLineEl, pickLock, pickBar, pickWish);
    const go = el('button', 'btn primary tm-go', 'Go there');
    go.type = 'button';
    const worlds = el('button', 'btn tm-worlds', 'Your worlds');
    worlds.type = 'button';
    worlds.addEventListener('click', () => opts.worlds?.open());
    const acts = el('div', 'tm-acts');
    acts.append(go, worlds);
    const elsewhere = opts.worlds?.hereName() ?? null;
    pick.append(pickPic, pickText, acts);
    // CALM PLACES 20 DEC (tester 20 Dec B: the picked place showed twice, in the pick card and in the list): its row steps out of the list.
    const rowEls: HTMLElement[] = [];
    const showPick = (note?: string): void => {
      const p = pins.find((x) => x.id === sel);
      for (const b of pinEls) b.classList.toggle('sel', b.dataset.pin === sel);
      for (const r of rowEls) r.hidden = r.dataset.pin === sel;
      pickWish.textContent = p?.wish ?? '';
      pickWish.hidden = !p?.wish;
      pickLineEl.hidden = !!p?.wish && note === undefined; // the wish is the reason to go: one line, the card keeps its height
      pickLock.textContent = p?.locked ?? '';
      pickLock.hidden = !p?.locked;
      const part = p?.locked ? lockPart(p.locked) : null;
      pickBar.hidden = part === null;
      pickFill.style.width = `${Math.round((part ?? 0) * 100)}%`;
      worlds.hidden = !(opts.worlds?.shown() ?? false) || !(p ? p.id === 'realm' && !p.locked : elsewhere !== null || here?.id === 'realm');
      if (!p) {
        pickPic.replaceChildren(mapArtImg('compass', ART_SCALE));
        pickName.textContent = here || elsewhere ? `You are at ${here?.name ?? elsewhere}` : 'Where to?';
        pickLineEl.textContent = note ?? 'Tap a place on the map to see it.';
        go.hidden = true;
        delete go.dataset.pin;
        return;
      }
      const l = pickLine(p);
      pickPic.replaceChildren(mapArtImg(p.locked ? 'cloud' : p.id === 'lakeside' && park ? 'park' : PIC[p.id], ART_SCALE));
      pickName.textContent = p.name;
      pickLineEl.textContent = note ?? l.line;
      go.hidden = !(l.go && canGo(p));
      go.dataset.pin = p.id;
      go.classList.toggle('g2-hl', guidePin() === p.id);
    };
    go.addEventListener('click', () => {
      const p = pins.find((x) => x.id === sel);
      if (p) travelTo(p);
    });

    const tapPin = (p: Pin): void => {
      // A second tap on the picked place travels; the first one only picks (nothing travels by accident).
      if (sel === p.id && canGo(p)) return travelTo(p);
      sel = p.id;
      showPick();
    };
    const pinEls = pins.map((p) => {
      const b = el('button', `tm-pin pin-${p.id}${p.here ? ' here' : ''}${p.locked ? ' locked' : ''}`);
      b.type = 'button';
      b.dataset.pin = p.id;
      b.style.left = `${p.x}%`;
      b.style.top = `${p.y}%`;
      b.append(mapArtImg(p.locked ? 'cloud' : p.id === 'lakeside' && park ? 'park' : PIC[p.id], ART_SCALE, 'tm-pic'));
      if (p.badge) b.append(el('span', 'btn-badge tm-badge', p.badge));
      // START IN THE TOWN: the pin the guide's current step needs pulses like a guided HUD button (game/guidePin.ts).
      if (guidePin() === p.id && !p.here) b.classList.add('g2-hl');
      b.title = p.locked ?? (p.here ? `You are at ${p.name}` : p.name);
      b.setAttribute('aria-label', `${p.name}. ${p.locked ?? (p.here ? 'You are here' : p.status)}`);
      b.addEventListener('click', () => tapPin(p));
      return b;
    });
    board.append(art, ...pinEls, doll, words);
    showPick();

    let painted = '';
    const place = (): void => {
      const bw = board.clientWidth;
      const bh = board.clientHeight;
      if (bw <= 0 || bh <= 0) return;
      const px = (p: Pin): { x: number; y: number } => ({ x: (p.x / 100) * bw, y: (p.y / 100) * bh });
      // The parchment, trees, compass and roads: drawn once per board size, 2 css px per art px.
      const W = Math.floor(bw / ART_SCALE);
      const H = Math.floor(bh / ART_SCALE);
      if (painted !== `${W}x${H}`) {
        painted = `${W}x${H}`;
        const a = (p: Pin): { x: number; y: number } => ({ x: px(p).x / ART_SCALE, y: px(p).y / ART_SCALE });
        paintWorldBoard(art, W, H, pins.map(a), travelRoadPairs(pins, park).map(([f, t]) => [a(f).x, a(f).y, a(t).x, a(t).y] as [number, number, number, number]));
        art.style.width = `${W * ART_SCALE}px`;
        art.style.height = `${H * ART_SCALE}px`;
      }
      // You are here: the doll stands just left of your place's drawing, or right of it at the board's edge or when the left side
      // would crowd another place (its word would lose its spot).
      const extra: LabelBox[] = [];
      if (here) {
        const at = px(here);
        const dw = doll.width || 24;
        const dh = doll.height || 44;
        const top = at.y + PIC_R - dh;
        const crowds = (x: number): boolean =>
          x < 0 || x + dw > bw || pins.some((q) => q !== here && Math.abs(px(q).x - (x + dw / 2)) < PIC_R + dw / 2 + 8 && Math.abs(px(q).y - (top + dh / 2)) < PIC_R + dh / 2 + 8);
        const leftSide = at.x - PIC_R - dw + 4;
        const rightSide = at.x + PIC_R - 4;
        const left = !crowds(leftSide) || crowds(rightSide) ? (leftSide >= 0 ? leftSide : rightSide) : rightSide;
        doll.style.left = `${Math.round(left)}px`;
        doll.style.top = `${Math.round(top)}px`;
        extra.push({ x: left, y: top + 10, w: dw, h: dh - 10 });
      }
      // Measure the whole word (a cap from an earlier pass, e.g. before the pixel font loaded, would cut it short).
      for (const e of wordEls) {
        e.style.maxWidth = '';
        e.style.left = '0px';
      }
      // Here first, then the picked and the guided place, then data order: the important words win a shared spot.
      const rank = (p: Pin | undefined): number => (p?.here ? 4 : 0) + (p && p.id === sel ? 2 : 0) + (p && guidePin() === p.id ? 1 : 0);
      const order = pins.map((_, i) => i).sort((a, b) => rank(pins[b]) - rank(pins[a]) || a - b);
      const boxes = placeTravelLabels(
        order.map((i) => {
          const p = pins[i];
          const at = p ? px(p) : { x: 0, y: 0 };
          return { x: at.x, y: at.y, w: (wordEls[i]?.offsetWidth ?? 0) + 1 /* offsetWidth rounds a 69.4 px word down: an ellipsis */, h: wordEls[i]?.offsetHeight ?? 0 };
        }),
        { w: bw, h: bh },
        { r: PIC_R, tail: 0, extra, self: true },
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

    // Every place as a row too (a list for a quick look; a row travels at once: its name is plain).
    const rows = el('div', 'tm-rows');
    for (const p of pins) {
      const r = el('button', `tm-row${p.here ? ' here' : ''}${p.locked ? ' locked' : ''}`);
      r.type = 'button';
      r.dataset.pin = p.id;
      r.hidden = p.id === sel;
      rowEls.push(r);
      r.append(mapArtImg(p.locked ? 'cloud' : p.id === 'lakeside' && park ? 'park' : PIC[p.id], 1, 'tm-row-pic'));
      const t = el('span', 'tm-row-text');
      t.append(el('span', 'tm-row-name', p.name), el('span', 'tm-row-sub', p.locked ?? (p.here ? 'You are here' : p.status)));
      if (p.wish) t.append(el('span', 'tm-wish', p.wish));
      r.append(t);
      if (p.locked) r.append(el('span', 'lock-tag', p.place === null ? 'Soon' : 'Locked'));
      if (p.here) r.append(el('span', 'plate here-tag', 'Here'));
      r.disabled = !canGo(p);
      r.addEventListener('click', () => travelTo(p));
      rows.appendChild(r);
    }
    const roomsBtn = el('button', 'btn tm-rooms-open', 'Rooms in the Grand Hotel');
    roomsBtn.type = 'button';
    roomsBtn.addEventListener('click', () => {
      view = 'rooms';
      render();
    });
    townNote = (line) => {
      if (pins.some((p) => p.id === 'square')) sel = 'square';
      showPick(line);
    };
    return [board, pick, rows, roomsBtn];
  }
  /** The Town tab away from town: says so in the pick card (set by the World page). */
  let townNote: (line: string) => void = () => {};

  let refreshVisits = (): void => {};
  function roomsTab(): HTMLElement[] {
    const back = el('button', 'btn tm-back', 'Back to the map');
    back.type = 'button';
    back.addEventListener('click', () => {
      view = 'map';
      render();
    });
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
    return [back, el('p', 'tm-rooms-title', 'Rooms in the Grand Hotel'), bar, search, list];
  }

  function render(): void {
    const strip = travelTabStrip(travelTabsShown(opts.town !== undefined && opts.square !== undefined), (t) => {
      if (t === 'town') {
        if (opts.town?.here()) return opts.town.open();
        // Away from town the Town page has nothing to walk to: say how to get there (the square is picked, Go there walks in).
        if (view !== 'map') {
          view = 'map';
          render();
        }
        return townNote('The Town page opens in town. Go to Castle Square first.');
      }
      if (view === 'map') return;
      view = 'map';
      render();
    });
    strip.light('world');
    strip.button('town')?.classList.toggle('away', !(opts.town?.here() ?? false));
    tabsHost.replaceChildren(strip.el);
    content.replaceChildren(...(view === 'map' ? mapTab() : roomsTab()));
  }

  return {
    el: shell.el,
    refresh(cards) {
      lastCards = cards;
      render();
    },
    refreshVisits() {
      if (view === 'rooms') refreshVisits();
    },
    showRooms() {
      view = 'rooms';
      sort = 'popular';
      query = '';
      render();
    },
  };
}

export type { Place, PlaceCard };
