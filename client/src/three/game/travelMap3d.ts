// THE WORLD MAP (rebuilt 24 Dec, owner: 'just really the world map and the town map themselves'; design sheet Desktop/Bladen/plekken/
// wereldkaart, left strip): the WORLD page of the one Map screen (World / Town tabs, travelTabs.ts). A painted country (mapArt.ts) with one big
// picture per place, its name on a plaque right under it, winding roads to the places that are open, the others dimmed with a padlock, and a red
// 'You' pointer. DOOR INTENT: one tap PICKS a place (the card under the board says what it is), Go there or a second tap travels through
// go(place), the same entry as before (places3d.ts). The town park and the woodland are ONE spot, 'Park': Go there = the park, The woods = the
// wood behind it. South Beach and the carnival are reached through the town, so their card leads to the square. Under it every place as a row and
// the Grand Hotel's Rooms list (My room, Popular, New, Search by name). Pins come from the pure travelPins(); rooms from roomsView().
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Place, PlaceCard } from '../../ui/travelPanel.ts';
import './travelMap3d.css';
import { guidePin } from './guidePin.ts';
import { placeTravelLabels } from './travelLabels.ts';
import { type MapArt, mapArtCanvas, mapArtImg, paintWorldBoard, type Road } from './mapArt.ts';
import type { StageId } from '@pixel-hotel/shared';
import { lockProgress, stageOpen } from './stageStore.ts';
import { lockPart, type LockProgress, stageLock } from './lockText.ts';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';
import { TRAVEL_SHEET_TITLE, travelTabStrip, travelTabsShown } from './travelTabs.ts';

/** The map's spots. 'grand' = the Grand Hotel (H2), 'farm' only while the old farm room still grows, 'lakeside' = the Park (with the woodland behind
 *  it), 'square' = Castle Square (while its flag is on), 'beach' and 'carnival' = reached through the town. */
export type PinId = 'tavern' | 'realm' | 'farm' | 'grand' | 'square' | 'lakeside' | 'mine' | 'dungeon' | 'beach' | 'carnival';

export interface Pin {
  id: PinId;
  /** The existing place it opens (none = Coming soon, or a place with its own way in). */
  place: Place | null;
  name: string;
  status: string;
  /** null = open; else why not. */
  locked: string | null;
  /** The place's staged thing is not open yet (dimmed, no road). */
  staged?: true;
  here: boolean;
  badge?: string;
  /** GUEST OF THE EVENING: who has an open wish for something from here ('Nell would love 2 copper ore.'); absent = no line. */
  wish?: string;
  /** Reached through Castle Square, never straight from the map. */
  viaTown?: true;
  /** The wood behind the park: closed (why) or open, and whether the player is in it. */
  woods?: { locked: string | null; here: boolean };
  /** The picture's middle on a tall board (a phone) and on a wide one, in percent. */
  x: number;
  y: number;
  wx: number;
  wy: number;
}

const GRAND_SOON = 'Coming soon';

type Spot = Pick<Pin, 'place' | 'name' | 'status' | 'x' | 'y' | 'wx' | 'wy'>;
/** Tall: two columns, five rows (a 312 px board gives every place about 80 x 72 px plus its plaque). Wide: three rows. */
const LAYOUT: Record<PinId, Spot> = {
  mine: { place: 'mine', name: 'Mine tunnel', x: 25, y: 11, wx: 13, wy: 18, status: 'Mine ore for the forge' },
  dungeon: { place: 'dungeon', name: 'The crypt', x: 76, y: 10, wx: 38, wy: 16, status: 'Fight and bring loot home' },
  lakeside: { place: 'lakeside', name: 'Park', x: 24, y: 30, wx: 63, wy: 18, status: 'Fish, chop wood, sit by the pond' },
  grand: { place: null, name: 'Grand Hotel', x: 77, y: 29, wx: 88, wy: 17, status: 'Meet people, find rooms' },
  tavern: { place: 'shop', name: 'Your tavern', x: 24, y: 49, wx: 15, wy: 50, status: 'Earn by serving food and drinks' },
  square: { place: null, name: 'Castle Square', x: 76, y: 48, wx: 48, wy: 50, status: 'Market stalls: seeds, furniture, blocks, hats, parcels' },
  realm: { place: 'realm', name: 'Your land', x: 25, y: 68, wx: 28, wy: 80, status: 'Build, grow crops and divert water' },
  carnival: { place: null, name: 'Carnival', x: 77, y: 67, wx: 82, wy: 51, status: 'Skill games, by the east road' },
  farm: { place: 'farm', name: 'Your farm', x: 25, y: 86.5, wx: 9, wy: 81, status: 'Crops, soil and seeds' },
  beach: { place: null, name: 'South Beach', x: 74, y: 86, wx: 66, wy: 81, status: 'By the south arch of town' },
};

const ORDER: readonly PinId[] = ['farm', 'grand', 'square', 'realm', 'tavern', 'mine', 'lakeside', 'dungeon', 'carnival', 'beach'];

/** The Grand Hotel pin's live state (H2): its status line and whether the player is in it. Absent = Coming soon. */
export interface GrandPin {
  status: string;
  here: boolean;
}

/** STAGED DISCOVERY (shared staging.ts): the staged thing behind each place. A place whose thing is not open yet stays on the map, dimmed
 *  with a padlock (it opens nothing; the ladder decides when it opens). */
export const PIN_STAGE: Partial<Record<PinId, StageId>> = { realm: 'land', farm: 'land', lakeside: 'lake', mine: 'mine', dungeon: 'crypt', carnival: 'carnival' };

/** The places reached through the town, while they exist on this page. */
export interface TownWays {
  beach?: { here: boolean };
  carnival?: { here: boolean };
}

/** The pins for these cards. W3: in one-world mode the farm shares Your land, also reached through the tavern. Flag off: every card shows. */
export function travelPins(cards: readonly PlaceCard[], oneWorld: boolean, grand: GrandPin | null = null, square: GrandPin | null = null, open: (id: StageId) => boolean = () => true, have: LockProgress = { renown: 0, level: 1 }, ways: TownWays = {}): Pin[] {
  const byPlace = new Map(cards.map((c) => [c.place, c] as const));
  const pins: Pin[] = [];
  for (const id of ORDER) {
    if (oneWorld && id === 'farm') continue;
    const l = LAYOUT[id];
    const stage = PIN_STAGE[id];
    const closed = stage !== undefined && !open(stage);
    const lock = closed && stage ? { locked: stageLock(stage, have).locked, staged: true as const, here: false } : {};
    if (id === 'grand') {
      pins.push({ ...l, id, status: grand?.status || l.status, locked: grand ? null : GRAND_SOON, here: grand?.here ?? false });
      continue;
    }
    // CS1: the square pin only exists while its flag is on (no Coming soon pin); so do the places behind the town.
    if (id === 'square') {
      if (square) pins.push({ ...l, id, status: square.status || l.status, locked: null, here: square.here });
      continue;
    }
    if (id === 'beach' || id === 'carnival') {
      const w = ways[id];
      if (w && square) pins.push({ ...l, id, locked: null, here: w.here, viaTown: true, ...lock });
      continue;
    }
    const c = l.place ? byPlace.get(l.place) : undefined;
    // A card the host did not make (the realm before its run exists) is not a pin.
    if (!c) continue;
    const pin: Pin = { ...l, id, status: c.status || l.status, locked: c.locked, here: c.here, badge: c.badge, ...lock };
    // THE PARK: the town park and the woodland are one spot; the wood keeps its own step on the ladder.
    const wood = id === 'lakeside' ? byPlace.get('woods') : undefined;
    if (wood) pin.woods = { locked: open('woods') ? wood.locked : stageLock('woods', have).locked, here: wood.here };
    pins.push(pin);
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
  /** South Beach and the carnival, reached through the town: only while they exist on this page. */
  ways?(): TownWays;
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

/** The drawing of each place. */
const PIC: Record<PinId, MapArt> = { tavern: 'tavern', realm: 'land', farm: 'farm', grand: 'hotel', square: 'square', lakeside: 'park', mine: 'mine', dungeon: 'crypt', beach: 'beach', carnival: 'carnival' };
/** css px per art px: 2, and 3 on a roomy wide board (always whole, so every pixel stays square). */
export function worldScale(w: number, h: number): number {
  return w >= 700 && h >= 430 ? 3 : 2;
}
/** Half a picture's box in art px: its plaque sits right under it, over its foot. */
const PIC_R = 15;
/** The country road every open place hangs on, in percent of the board: tall (north to south) and wide (west to east, then down to the sea). */
const SPINE: { tall: Road[]; wide: Road[] } = {
  tall: [[[52, 9], [47, 17], [54, 26], [48, 37], [47, 46], [53, 56], [47, 66], [53, 76], [49, 90]]],
  wide: [[[-3, 39], [16, 35], [31, 38], [47, 35], [64, 39], [80, 36], [103, 41]], [[31, 38], [33, 52], [44, 68], [47, 80], [48, 92]]],
};
/** A rounded road through these points. */
function bend(pts: Road): Road {
  const out: [number, number][] = [];
  const at = (i: number): readonly [number, number] => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = (k: 0 | 1, t: number): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    for (let t = 0; t < 1; t += 0.2) out.push([f(0, t), f(1, t)]);
  }
  out.push([...at(pts.length - 1)] as [number, number]);
  return out;
}
/** The roads in percent: the country road and a side road to every place that is open (a place not open yet has none). */
export function travelRoads(pins: readonly Pin[], wide: boolean): Road[] {
  const main = SPINE[wide ? 'wide' : 'tall'].map(bend);
  const all = main.flat();
  const side = pins.filter((p) => !p.staged).map((p): Road => {
    const to: [number, number] = wide ? [p.wx, p.wy + 6] : [p.x, p.y + 3];
    const from = all.reduce((a, b) => (Math.hypot(b[0] - to[0], b[1] - to[1]) < Math.hypot(a[0] - to[0], a[1] - to[1]) ? b : a));
    return [from, to];
  });
  return [...main, ...side];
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
    !p.here && p.locked === null && (p.place !== null || p.viaTown === true || (p.id === 'grand' && opts.grand !== undefined) || (p.id === 'square' && opts.square !== undefined));
  const travelTo = (p: Pin): void => {
    if (!canGo(p)) return;
    if (p.id === 'grand') return opts.grand?.go();
    if (p.viaTown) return opts.square?.here() && opts.town ? opts.town.open() : opts.square?.go();
    if (p.id === 'square') return opts.square?.go();
    if (p.place) opts.go(p.place);
  };

  function mapTab(): HTMLElement[] {
    const grand = opts.grand ? { status: opts.grand.status(), here: opts.grand.here() } : null;
    const square = opts.square ? { status: opts.square.status(), here: opts.square.here() } : null;
    const pins = travelPins(lastCards, opts.oneWorld, grand, square, stageOpen, lockProgress(), opts.ways?.() ?? {});
    const wishes = opts.wishes?.() ?? {};
    for (const p of pins) if (p.place && !p.locked) p.wish = wishes[p.place] ?? (p.woods && !p.woods.locked ? wishes.woods : undefined);
    const inPin = (p: Pin): boolean => p.here || (p.woods?.here ?? false);
    // The guide's place is picked when the map opens, so one tap on Go there follows the guide.
    const guided = pins.find((p) => p.id === guidePin() && !p.here);
    if (guided && sel !== guided.id) sel = guided.id;
    if (sel && !pins.some((p) => p.id === sel && !p.here)) sel = null;
    const here = pins.find(inPin);

    const board = el('div', 'tm-board');
    const art = document.createElement('canvas');
    art.className = 'tm-art map-px';
    art.setAttribute('aria-hidden', 'true');
    // You are here: a red pointer over your place (its name is on the plaque under it).
    const you = el('span', 'map-you', 'You');
    you.setAttribute('aria-hidden', 'true');
    you.hidden = !here;
    // The names live in their own layer, placed by the pure label rule (travelLabels.ts): they never overlap or leave the board.
    const words = el('div', 'tm-words');
    words.setAttribute('aria-hidden', 'true');
    const wordEls = pins.map((p) => el('span', `map-plaque tm-label${inPin(p) ? ' here' : ''}${p.locked ? ' locked' : ''}`, p.name));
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
    const woods = el('button', 'btn tm-worlds tm-woods', 'The woods');
    woods.type = 'button';
    woods.addEventListener('click', () => opts.go('woods'));
    const worlds = el('button', 'btn tm-worlds', 'Your worlds');
    worlds.type = 'button';
    worlds.addEventListener('click', () => opts.worlds?.open());
    const acts = el('div', 'tm-acts');
    acts.append(go, woods, worlds);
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
      const shut = p?.locked ?? (p?.woods?.locked ? `The woods: ${p.woods.locked.split('. ')[0]!.replace(/\.$/, '')}` : null);
      pickLock.textContent = shut ?? '';
      pickLock.hidden = shut === null;
      const part = p?.locked ? lockPart(p.locked) : null;
      pickBar.hidden = part === null;
      pickFill.style.width = `${Math.round((part ?? 0) * 100)}%`;
      worlds.hidden = !(opts.worlds?.shown() ?? false) || !(p ? p.id === 'realm' && !p.locked : elsewhere !== null || here?.id === 'realm');
      const wood = (p ?? here)?.woods;
      woods.hidden = !wood || wood.locked !== null || wood.here || (p?.locked ?? null) !== null;
      const shown = p ?? here;
      pickPic.replaceChildren(shown ? mapArtImg(PIC[shown.id], 1, '', shown.locked !== null) : mapArtImg('doll', 2));
      if (!p) {
        pickName.textContent = here || elsewhere ? `You are at ${here ? (here.here ? here.name : 'the woods') : elsewhere}` : 'Where to?';
        pickLineEl.textContent = note ?? 'Tap a place on the map to see it.';
        go.hidden = true;
        delete go.dataset.pin;
        return;
      }
      const l = pickLine(p);
      pickName.textContent = p.name;
      pickLineEl.textContent = note ?? l.line;
      go.hidden = !(l.go && canGo(p));
      go.textContent = p.viaTown ? (opts.square?.here() ? 'Town map' : 'To town') : 'Go there';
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
    const pics = pins.map((p) => mapArtImg(PIC[p.id], 1, 'tm-pic', p.locked !== null));
    const pinEls = pins.map((p, i) => {
      const b = el('button', `tm-pin pin-${p.id}${inPin(p) ? ' here' : ''}${p.locked ? ' locked' : ''}`);
      b.type = 'button';
      b.dataset.pin = p.id;
      b.append(pics[i]!);
      if (p.locked) b.append(mapArtImg('lock', 2, 'tm-lock'));
      if (p.badge) b.append(el('span', 'btn-badge tm-badge', p.badge));
      // START IN THE TOWN: the pin the guide's current step needs pulses like a guided HUD button (game/guidePin.ts).
      if (guidePin() === p.id && !p.here) b.classList.add('g2-hl');
      b.title = p.locked ?? (p.here ? `You are at ${p.name}` : p.name);
      b.setAttribute('aria-label', `${p.name}. ${p.locked ?? (p.here ? 'You are here' : p.status)}`);
      b.addEventListener('click', () => tapPin(p));
      return b;
    });
    board.append(art, ...pinEls, words, you);
    showPick();

    let painted = '';
    const place = (): void => {
      const bw = board.clientWidth;
      const bh = board.clientHeight;
      if (bw <= 0 || bh <= 0) return;
      const wide = bw > bh * 1.15;
      const k = worldScale(bw, bh);
      const px = (p: Pin): { x: number; y: number } => ({ x: Math.round(((wide ? p.wx : p.x) / 100) * bw), y: Math.round(((wide ? p.wy : p.y) / 100) * bh) });
      const W = Math.ceil(bw / k);
      const H = Math.ceil(bh / k);
      // The country, the roads and the pictures' size: once per board size.
      if (painted !== `${W}x${H}x${k}`) {
        painted = `${W}x${H}x${k}`;
        paintWorldBoard(art, W, H, pins.map((p) => ({ x: px(p).x / k, y: px(p).y / k })), travelRoads(pins, wide).map((r) => r.map(([a, b]) => [(a / 100) * W, (b / 100) * H] as const)));
        art.style.width = `${W * k}px`;
        art.style.height = `${H * k}px`;
        board.style.setProperty('--tm-font', k > 2 ? '16px' : '14px');
        pins.forEach((p, i) => {
          const c = mapArtCanvas(PIC[p.id]);
          const pic = pics[i]!;
          if (c) {
            pic.width = c.width * k;
            pic.height = c.height * k;
          }
          pinEls[i]!.style.left = `${px(p).x}px`;
          pinEls[i]!.style.top = `${px(p).y}px`;
        });
      }
      if (here) {
        const at = px(here);
        you.style.left = `${at.x}px`;
        you.style.top = `${Math.max(you.offsetHeight + 10, at.y + 1)}px`; // its tip rests on the roof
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
        order.map((i) => ({ ...px(pins[i]!), w: (wordEls[i]?.offsetWidth ?? 0) + 1 /* offsetWidth rounds a 69.4 px word down: an ellipsis */, h: wordEls[i]?.offsetHeight ?? 0 })),
        { w: bw, h: bh },
        { r: PIC_R * k, tail: 0, self: true },
      );
      order.forEach((i, n) => {
        const e = wordEls[i];
        const box = boxes[n];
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
    const addRow = (p: Pin, name: string, sub: string, state: { locked: boolean; here: boolean; tag: string }, go: (() => void) | null): void => {
      const r = el('button', `tm-row${state.here ? ' here' : ''}${state.locked ? ' locked' : ''}`);
      r.type = 'button';
      r.dataset.pin = name === p.name ? p.id : 'woods';
      r.hidden = p.id === sel;
      rowEls.push(r);
      r.append(mapArtImg(PIC[p.id], 1, 'tm-row-pic', state.locked));
      const t = el('span', 'tm-row-text');
      t.append(el('span', 'tm-row-name', name), el('span', 'tm-row-sub', sub));
      if (p.wish && name === p.name) t.append(el('span', 'tm-wish', p.wish));
      r.append(t);
      if (state.locked) r.append(el('span', 'lock-tag', state.tag));
      if (state.here) r.append(el('span', 'plate here-tag', 'Here'));
      r.disabled = go === null;
      if (go) r.addEventListener('click', go);
      rows.appendChild(r);
    };
    for (const p of pins) {
      addRow(p, p.name, p.locked ?? (p.here ? 'You are here' : p.status), { locked: p.locked !== null, here: p.here, tag: p.id === 'grand' ? 'Soon' : 'Locked' }, canGo(p) ? () => travelTo(p) : null);
      const w = p.locked ? undefined : p.woods;
      if (w) addRow(p, 'The woods', w.locked ?? (w.here ? 'You are here' : 'Behind the park: gather, chop, break rocks, fish the river'), { locked: w.locked !== null, here: w.here, tag: 'Locked' }, w.locked || w.here ? null : () => opts.go('woods'));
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
    const side = el('div', 'tm-side');
    side.append(pick, rows, roomsBtn);
    return [board, side];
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
