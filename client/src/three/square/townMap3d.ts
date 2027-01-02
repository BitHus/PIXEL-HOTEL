// THE TOWN MAP (rebuilt 24 Dec, owner: 'just really the world map and the town map themselves'; design sheet Desktop/Bladen/plekken/stadskaart,
// left strip): the TOWN page of the one Map screen, opened by the Worlds button on the square (square/worldsRoute.ts). A drawn pixel town
// (townArt.ts) that is the real one: every house, stall, tree and lane at its own cell. Over it one tap target per stall (its hanging sign on
// top), the fountain, the notice board, your tavern and the Grand Hotel, name plaques, a red 'You' pointer where you stand, and an arrow at each
// way out (a padlock while that road is closed: a tap says why). A tap on a place walks there. The layout is the pure shared townMap(); the
// words follow the pure label rule (townBoardLayout: a word shows only where it fits whole and overlaps nothing).
// ZOOM: the board is a window onto the town (one finger pans, pinch or - / + zoom, 'Me' centres you); it opens filled, always at a whole number of
// device px per art px, and - reaches the whole town. HOUSES: hover, focus, a long press or a tap shows a house's name.
// LIST: every place as a row with the way in words (townWay.ts), beside the board on a wide screen, behind List / Map on a phone.
// FESTIVALS (squareFestivals.json): snow, the dressed pine and the event's own stall. Every target at least 44 px. No rules here.
import {
  SQUARE_W, exitText, houseTipBox, isCarnivalExit, readingMs, stallBox, townBoardLayout, townExits, townFestivalMarks, townHere, townMap, townPct, type Point, type PaletteName, type ShopSign, type TownBuildingView,
  isPaletteName, paletteColor, STALLS, stallWares, BUILD_CELL, type StallId,
  stormBottleProgress, weeklyBeachOffer, type FestivalStall, type SeenMap, type TownExitView, type TownPin,
} from '@pixel-hotel/shared';
import { eventTopLineFor } from '../game/eventTop.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { guidePin } from '../game/guidePin.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { squareFestival } from './squareFestival3d.ts';
import { BADGE_H, BADGE_W, stallBadge } from './stallSigns.ts';
import { labelShift, slideClear, type TownZoomLook, type ViewBox, TOWN_KEEP_PAD, townFits, townOpenScroll, townZoomLook } from './townMapView.ts';
import { townRows, type TownRow } from './townWay.ts';
import { TOWN_CELL, TOWN_HEAD, townPicture } from './townArt.ts';
import './townMap3d.css';
import { TRAVEL_SHEET_TITLE, travelTabStrip, travelTabsShown } from '../game/travelTabs.ts';
import { mapArtImg } from '../game/mapArt.ts';

export interface TownMapHooks {
  ui: HTMLElement;
  panels: Panels;
  /** Where the avatar stands now (room px). */
  me(): Point;
  /** A tap on a pin: walk there (the panel closes first). */
  goPin(pin: TownPin): void;
  chestWaiting(): boolean;
  /** A tap on an open exit arrow (any exit id of the town data: shared townExitWalk knows where it walks). */
  goExit(id: string): void;
  /** The Travel map (the button under the board). */
  travel(): void;
  /** P4: the Rooms tab (the Travel sheet on its Rooms tab). */
  rooms?(): void;
  beach(): void;
  beachSeen(): Promise<SeenMap>;
  /** L2c: true while the carnival is on for this page (absent = off: its road stays a grey road for later). */
  carnival?(): boolean;
  /** L2e TOWN PARK: true while the park's road is open (park on + the lake discovered); absent = a grey road for later. */
  park?(): boolean;
}

/** What a visit to the map is about: a way out, or a stall to walk to. */
export type TownAim = 'beach' | 'carnival' | StallId;

export interface TownMap3d {
  readonly el: HTMLElement;
  /** `lookFor` = open on that way out or stall and mark it (else on 'You'). */
  open(lookFor?: TownAim): void;
}

/** A long press on a house shows its name after this (a tap or a hover shows it at once). */
const HOUSE_PRESS_MS = 350;
/** The largest zoom in css px per art px, and one step of the - / + buttons. */
const MAX_K = 4;
const ZOOM_STEP = 1.5;
/** A mouse drag that moved less than this is still a click. */
const DRAG_PX = 8;
/** What hangs on a bracket at the signed houses, in words (townHouses3d.ts hangingThing). */
const SIGN_WORD: Record<ShopSign, string> = { barrel: 'hanging barrel', loaf: 'hanging loaf', candle: 'hanging candle', cloth: 'hanging bolt of cloth', ink: 'hanging ink pot' };
/** The park and the woodland are one place on both maps. */
const PARK_WORD = 'Park';

/** The town picture's width in art px. */
const ART_W = SQUARE_W * TOWN_CELL;

const ARROW: Record<TownExitView['dir'], string> = { up: '↑', down: '↓', left: '←', right: '→' };

export function createTownMap3d(h: TownMapHooks): TownMap3d {
  // BIG-ALL-8 THE MAPS (game/travelTabs.ts): the TOWN page of the one Map screen, with the same World / Town strip on top. The World tab is
  // the way out of town on the map (it carries .tw-travel: the guide's pointer glows it when the step's place is not in town).
  const shell = panelShell(h.ui, 'town-map', TRAVEL_SHEET_TITLE);
  const sheetTabs = travelTabStrip(travelTabsShown(true), (t) => {
    if (t === 'world') h.travel();
  });
  sheetTabs.light('town');
  sheetTabs.button('world')?.classList.add('tw-travel');
  const board = el('div', 'tw-board');
  const scroller = el('div', 'tw-scroll');
  const stage = el('div', 'tw-stage');
  scroller.append(stage);
  const zoomBtn = (cls: string, text: string, label: string): HTMLButtonElement => {
    const b = el('button', `btn tw-zbtn ${cls}`, text);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    return b;
  };
  const zIn = zoomBtn('tw-zin', '+', 'Zoom in');
  const zOut = zoomBtn('tw-zout', '-', 'Zoom out');
  const zMe = zoomBtn('tw-zme', 'Me', 'Show where you are');
  board.append(scroller);
  // You are here: the World page's red pointer, its tip on the spot where you stand.
  const here = el('span', 'map-you tw-here', 'You');
  const tip = el('span', 'tw-tip');
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  const labels = el('div', 'tw-labels');
  labels.setAttribute('aria-hidden', 'true');
  const beach = el('button', 'btn primary tw-beach', 'South Beach');
  const task = el('span', 'tw-beach-task');
  const tasks = { shore: 'Find pier bottle', lighthouse: 'Light the tower', nella: 'Visit Nella', done: 'Gather finds' };
  let visit = 0;
  beach.append(task);
  beach.type = 'button';
  beach.addEventListener('click', () => h.beach());
  // One line over the foot of the board, only when a closed road was tapped (it leaves at reading pace).
  const note = el('p', 'tw-note');
  note.setAttribute('role', 'status');
  note.hidden = true;
  let noteTimer = 0;
  const say = (line: string): void => {
    window.clearTimeout(noteTimer);
    note.textContent = line;
    note.hidden = false;
    noteTimer = window.setTimeout(() => { note.hidden = true; }, readingMs(line));
  };
  board.append(note);
  // The tool row under the board (never over the map): zoom out, zoom in, find me, the list.
  const tools = el('div', 'tw-tools');
  // TOWN LIST: the rows, and the button that swaps them with the board where there is no room for both (the choice stays while the page is open).
  const list = el('div', 'tw-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Places in town');
  const swap = zoomBtn('tw-swap', 'List', 'Show every place as a list');
  let listOn = false;
  const showList = (on: boolean): void => {
    listOn = on;
    shell.body.classList.toggle('tw-list-on', on);
    swap.textContent = on ? 'Map' : 'List';
    swap.title = on ? 'Show the town map' : 'Show every place as a list';
    swap.setAttribute('aria-label', swap.title);
  };
  swap.addEventListener('click', () => {
    showList(!listOn);
    if (!listOn) sizeStage(); // the board was not laid out while the list stood in its place
  });
  tools.append(zOut, zIn, zMe, swap);
  const routes = el('div', 'tw-routes');
  routes.append(beach);
  shell.body.append(sheetTabs.el, board, list, tools, routes);

  let pinEls: HTMLButtonElement[] = [];
  /** The town's width / height in cells (the stage keeps it). */
  let aspect = 4 / 3;
  /** Relative to the whole town fitted in the board. 0 = not set yet: the next sizing picks the opening zoom. */
  let zoom = 0;
  let centreMe = false;
  /** The way out this visit is about (Worlds > Carnival > Town map): the map opens on it and marks it. */
  let aim: TownAim | null = null;
  let nextAim: TownAim | null = null;
  const aimExit = (): TownExitView | undefined => (aim === 'beach' || aim === 'carnival' ? exits.find((e) => (aim === 'beach' ? e.id === 'south' : isCarnivalExit(e))) : undefined);
  /** 28 DEC: the stall this visit is about (Try next's chairs). */
  let aimPin: TownPin | undefined;
  let exitEls: HTMLButtonElement[] = [];
  let exits: TownExitView[] = [];
  /** The last placed layout (stage px): the opening view keeps your tavern's pin and word in sight. */
  let lastLay: ReturnType<typeof townBoardLayout> | null = null;
  /** TOWN MAP ZOOM: how many stalls the town has (the level of detail caps their words) and the look of the last layout. */
  let stallCount = 0;
  let look: TownZoomLook | null = null;
  /** BIG-ALL-6: the festival's own stall on the square this visit (null = none): one more pin, laid out like the key places. */
  let chestWaiting = false;
  let eventStall: FestivalStall | null = null;

  // ---- Text widths: measured in the page with the label's own type (at the zoom's font), so a placed word is never wider than its box. ----
  const widths = new Map<string, number>();
  const ruler = el('span', 'map-plaque tw-label tw-ruler');
  const fontOf = (big: boolean): number => (big ? (look?.bigFont ?? 13) : (look?.font ?? 12));
  const widthKey = (text: string, big: boolean): string => `${fontOf(big)}${big ? 'B' : 's'}${text}`;
  /** Words the layout asked for that have no width yet. */
  const asked = new Map<string, { text: string; big: boolean }>();
  const measure = (text: string, big: boolean): number => {
    const key = widthKey(text, big);
    const known = widths.get(key);
    if (known !== undefined) return known;
    asked.set(key, { text, big });
    return Math.ceil(text.length * fontOf(big) * 0.75) + 8; // not laid out yet: a wide guess, not cached
  };
  /** Measures all the asked words in one go (word by word made the browser lay the page out again for each). True = there are new widths. */
  const measureAsked = (): boolean => {
    if (asked.size === 0 || !ruler.isConnected) return false;
    const words = [...asked].map(([key, { text, big }]) => ({ key, e: el('span', `${ruler.className}${big ? ' big' : ''}`, text) }));
    asked.clear();
    ruler.after(...words.map((x) => x.e));
    // offsetWidth, not getBoundingClientRect: the panel's opening scale animation shrank the measured box (a word 3 px wider than its place).
    const found = words.map((x) => x.e.offsetWidth);
    words.forEach((x, i) => {
      x.e.remove();
      if (found[i]! > 0) widths.set(x.key, found[i]! + 1);
    });
    return found.some((w) => w > 0);
  };
  /** TOWN MAP ZOOM: the words and pins follow the zoom by a clamped font / size (CSS variables on the stage: crisp, no scaled bitmap). */
  function applyLook(): TownZoomLook {
    const f = fitSize();
    // The pins and arrows grow with the picture: the label rule keeps the words off the drawn stalls and houses.
    const next = { ...townZoomLook(zoom > 0 ? zoom : 1, f.w > 0 ? zoomOpen(f) : 1, f.w > 0 ? zoomMax(f) : MAX_K, stallCount), pin: Math.max(0.8, artK(f)) };
    if (!look || look.font !== next.font || look.bigFont !== next.bigFont || look.pin !== next.pin) {
      stage.style.setProperty('--tw-font', `${next.font}px`);
      stage.style.setProperty('--tw-lh', `${next.labelH}px`);
      stage.style.setProperty('--tw-bigfont', `${next.bigFont}px`);
      stage.style.setProperty('--tw-bigh', `${next.bigLabelH}px`);
      stage.style.setProperty('--tw-pin', `${next.pin}`);
    }
    stage.dataset.zoomT = next.t.toFixed(2);
    look = next;
    return next;
  }
  const remeasure = (): void => {
    widths.clear();
    layout();
  };
  void document.fonts?.ready.then(remeasure);
  // A pixel font that loads only once a word first uses it (after `ready` resolved) made a cached width 3 px too narrow: measure again.
  document.fonts?.addEventListener?.('loadingdone', remeasure);

  /** Places the dots, the arrows and the words that fit at the board's size now (shared townBoardLayout). */
  function layout(): void {
    const w = stage.clientWidth;
    const hgt = stage.clientHeight;
    if (w <= 0 || hgt <= 0 || pinEls.length === 0) return;
    const me = townHere(h.me());
    const lk = applyLook();
    asked.clear();
    const place = (): ReturnType<typeof townBoardLayout> => townBoardLayout({ w, h: hgt }, measure, { x: (me.x / 100) * w, y: (me.y / 100) * hgt }, exits, lk, eventStall, chestWaiting);
    let lay = place();
    if (measureAsked()) lay = place();
    lastLay = lay;
    here.style.left = `${(me.x / 100) * w}px`;
    here.style.top = `${(me.y / 100) * hgt}px`;
    here.classList.toggle('under', lay.hereUnder);
    lay.pins.forEach((s, i) => {
      const b = pinEls[i];
      if (!b) return;
      b.style.left = `${s.x}px`;
      b.style.top = `${s.y}px`;
    });
    lay.exits.forEach((s, i) => {
      const b = exitEls[i];
      if (!b) return;
      b.style.left = `${s.x}px`;
      b.style.top = `${s.y}px`;
    });
    labels.replaceChildren(
      ...lay.labels.map((l) => {
        const exit = l.id.startsWith('exit:') ? exits.find((e) => `exit:${e.id}` === l.id) : undefined;
        const s = el('span', `map-plaque tw-label${l.id === 'tavern' || l.id === 'hotel' ? ' big' : ''}${exit ? ' exit' : ''}${exit && !exit.open ? ' later' : ''}${exit?.open && isCarnivalExit(exit) ? ' fair' : ''}`, l.text);
        s.style.left = `${l.x}px`;
        s.style.top = `${l.y}px`;
        // T19C-4: a tap on a stall's word opens that stall (the word owns its tap, so it never falls through to a neighbour's 44 px target).
        const pinOf = pinEls.find((b) => b.classList.contains(`pin-${l.id}`));
        if (pinOf) {
          s.classList.add('tap');
          s.addEventListener('click', () => pinOf.click());
        }
        return s;
      }),
    );
    keepLabelsInView();
  }
  /** TESTER 4 DEC DAY 2 #6: the stage is bigger than the board (a phone opens zoomed to fill it), so a word at the board's edge was cut
   *  ('rand Hotel'). A word that crosses the visible edge slides inside it (labelShift) when at most half of it is cut; a word mostly out of view hides. */
  const SLIDE_OBSTACLE_R = 13; // px: the drawn pin or arrow (the 44 px hit area is bigger)
  function keepLabelsInView(): void {
    const lay = lastLay;
    if (!lay) return;
    const vx = scroller.scrollLeft - stage.offsetLeft;
    const vy = scroller.scrollTop - stage.offsetTop;
    const vw = scroller.clientWidth;
    const vh = scroller.clientHeight;
    const stalls = new Set(pinEls.flatMap((b, i) => (b.matches('.kind-stall, .kind-event') ? [lay.pins[i]?.id] : [])));
    const marks = [...lay.pins, ...lay.exits].map((p) => stalls.has(p.id) ? stallBox(p, look?.pin ?? 1) : ({ x: p.x - SLIDE_OBSTACLE_R, y: p.y - SLIDE_OBSTACLE_R, w: 2 * SLIDE_OBSTACLE_R, h: 2 * SLIDE_OBSTACLE_R }));
    // 22 Dec: nor on another word ('Midwinter stall' lay under 'Chip & Chisel' at 360 wide). Words already seen here count where they stand now.
    const words = lay.labels.map((l) => ({ x: l.x, y: l.y, w: l.w, h: l.h }));
    lay.labels.forEach((l, i) => {
      const e = labels.children[i] as HTMLElement | undefined;
      if (!e) return;
      const dx = labelShift(l.x, l.w, vx, vw);
      const dy = labelShift(l.y, l.h, vy, vh);
      // A word mostly out of view would slide onto its neighbours: it waits off the board until a scroll brings its place in.
      // Nor does it name a place that is itself out of view.
      const at = lay.pins.find((p) => p.id === l.id) ?? lay.exits.find((x) => `exit:${x.id}` === l.id);
      const gone = at !== undefined && (at.x < vx || at.x > vx + vw || at.y < vy || at.y > vy + vh - 12);
      let away = gone || Math.abs(dx) > l.w / 2 || Math.abs(dy) > l.h / 2;
      let sx = dx;
      let sy = dy;
      if (!away && (dx !== 0 || dy !== 0)) {
        // T19-3: the slide must not land on a pin or an arrow (the hotel's word hid its own pin at 360 wide).
        const clear = slideClear({ x: l.x, y: l.y, w: l.w, h: l.h }, dx, dy, { x: vx, y: vy, w: vw, h: vh }, [...marks, ...words.filter((_, j) => j !== i)]);
        if (clear) { sx = clear.dx; sy = clear.dy; } else away = true;
      }
      words[i] = away ? { x: -1e6, y: -1e6, w: 0, h: 0 } : { x: l.x + sx, y: l.y + sy, w: l.w, h: l.h };
      const t = away || (sx === 0 && sy === 0) ? '' : `translate(${sx}px, ${sy}px)`;
      if (e.style.transform !== t) e.style.transform = t;
      const vis = away ? 'hidden' : '';
      if (e.style.visibility !== vis) e.style.visibility = vis;
    });
  }
  let labelFrame = 0;
  scroller.addEventListener('scroll', () => {
    if (labelFrame) return;
    labelFrame = requestAnimationFrame(() => {
      labelFrame = 0;
      keepLabelsInView();
    });
  }, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => sizeStage()).observe(scroller);
    new ResizeObserver(() => layout()).observe(stage);
  }

  // ---- Zoom and pan: the stage = the whole town fitted in the board (zoom 1) times the zoom; the board scrolls over it. ----
  /** The whole town fitted in the board, in px, and the board's own size (all 0 while the panel is not laid out). */
  function fitSize(): { w: number; h: number; vw: number; vh: number } {
    const vw = scroller.clientWidth;
    const vh = scroller.clientHeight;
    const w = Math.min(vw, vh * aspect);
    return { w, h: w / aspect, vw, vh };
  }
  /** css px per art px at this zoom. */
  const artK = (f: { w: number }, z = zoom > 0 ? zoom : 1): number => (f.w * z) / ART_W;
  /** A scale that is a whole number of device px per art px (every pixel of the picture stays square). */
  const wholeK = (k: number, round: (n: number) => number): number => {
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    return Math.max(1, round(k * dpr - 0.001)) / dpr;
  };
  /** The opening zoom fills the board both ways (sky and castle wall included). */
  const zoomOpen = (f: { w: number; h: number; vw: number; vh: number }): number =>
    Math.max(1, (wholeK(Math.max(f.vw / ART_W, f.vh / (ART_W / aspect + TOWN_HEAD)), Math.ceil) * ART_W) / f.w);
  const zoomMax = (f: { w: number; h: number; vw: number; vh: number }): number => Math.max(zoomOpen(f), (MAX_K * ART_W) / f.w);
  /** Sets the stage size for zoom `z` (the whole town, or the nearest crisp scale), keeping the town point under `anchor` (board px; default the
   *  middle) where it was. */
  function setZoom(z: number, anchor?: { x: number; y: number }): void {
    const f = fitSize();
    if (f.w <= 0 || f.h <= 0) return;
    const hi = zoomMax(f);
    const next = z <= 1.01 ? 1 : Math.max(1, Math.min(hi, (wholeK(artK(f, z), Math.round) * ART_W) / f.w));
    const a = anchor ?? { x: f.vw / 2, y: f.vh / 2 };
    const oldW = stage.offsetWidth || f.w;
    const oldH = stage.offsetHeight || f.h;
    const fx = (scroller.scrollLeft + a.x - stage.offsetLeft) / oldW;
    const fy = (scroller.scrollTop + a.y - stage.offsetTop) / oldH;
    zoom = next;
    const w = Math.round(f.w * next);
    const hh = Math.round(f.h * next);
    stage.style.width = `${w}px`;
    stage.style.height = `${hh}px`;
    // The sky and the castle stand above the town's first row; a small town sits in the middle of the board.
    const head = Math.round(TOWN_HEAD * artK(f));
    const top = head + Math.max(0, Math.floor((f.vh - hh - head) / 2));
    stage.style.marginTop = `${top}px`;
    // Beside and above a small town the same sky and grass go on.
    const k = artK(f);
    scroller.style.background = `linear-gradient(#0099db ${top - 39 * k}px, #2ce8f5 0 ${top - 20 * k}px, #265c42 0 ${top}px, #63c74d 0) local`;
    scroller.scrollLeft = fx * w + stage.offsetLeft - a.x;
    scroller.scrollTop = fy * hh + stage.offsetTop - a.y;
    zIn.disabled = next >= hi - 0.01;
    zOut.disabled = next <= 1.01;
    layout();
  }
  /** Scrolls so the avatar's dot is in the middle of the board. */
  function showMe(): void {
    const me = townHere(h.me());
    scroller.scrollLeft = (me.x / 100) * stage.offsetWidth + stage.offsetLeft - scroller.clientWidth / 2;
    scroller.scrollTop = (me.y / 100) * stage.offsetHeight + stage.offsetTop - scroller.clientHeight / 2;
  }
  /** TESTER 4 DEC DAY #1: the opening view: 'You' in the middle, moved the least so your tavern's pin and its word (the first target)
   *  are fully on the board too when they fit together (square/townMapView.ts). */
  function showOpen(): void {
    const me = townHere(h.me());
    const boxes = (id: string): ViewBox[] => {
      const out: ViewBox[] = [];
      const spot = lastLay?.pins.find((p) => p.id === id);
      if (spot) out.push({ x: spot.x - 22, y: spot.y - 22, w: 44, h: 44 });
      const word = lastLay?.labels.find((l) => l.id === id);
      if (word) out.push({ x: word.x, y: word.y, w: word.w, h: word.h });
      return out;
    };
    const goal = aimExit();
    const you = { x: (me.x / 100) * stage.offsetWidth, y: (me.y / 100) * stage.offsetHeight };
    const view = { w: scroller.clientWidth, h: scroller.clientHeight };
    if (goal) {
      const at = lastLay?.exits.find((e) => e.id === goal.id);
      const word = boxes(`exit:${goal.id}`)[0];
      if (at) {
        // The way out in the middle, its word whole; you too when both fit.
        const s = townOpenScroll(view, { w: stage.offsetWidth, h: stage.offsetHeight }, at, [{ x: at.x - 22, y: at.y - 22, w: 44, h: 44 }, ...(word ? [word] : [])]);
        scroller.scrollLeft = s.left + stage.offsetLeft;
        scroller.scrollTop = s.top + stage.offsetTop;
        return;
      }
    }
    if (aimPin) {
      const at = lastLay?.pins.find((p) => p.id === aimPin?.id);
      if (at) {
        const s = townOpenScroll(view, { w: stage.offsetWidth, h: stage.offsetHeight }, at, boxes(aimPin.id));
        scroller.scrollLeft = s.left + stage.offsetLeft;
        scroller.scrollTop = s.top + stage.offsetTop;
        return;
      }
    }
    // The fountain, the heart of the town, comes along when it fits with you and your tavern.
    const both = [...boxes('tavern'), ...boxes('fountain')];
    const withFountain = townFits(view, you, both);
    const keep = withFountain ? both : boxes('tavern');
    const s = townOpenScroll(
      view,
      { w: stage.offsetWidth, h: stage.offsetHeight },
      you,
      keep,
    );
    scroller.scrollLeft = s.left + stage.offsetLeft;
    // The castle and the sky show too while you stay in sight.
    const foot = Math.max(you.y + 30, ...(withFountain ? both.map((b) => b.y + b.h + TOWN_KEEP_PAD) : []));
    const over = foot + stage.offsetTop - view.h;
    scroller.scrollTop = over <= 0 ? 0 : withFountain ? over : s.top + stage.offsetTop;
  }
  /** The board got a (new) size. The opening zoom fills the board (on a tall phone board the town is wider than it), later the same zoom. */
  function sizeStage(): void {
    const f = fitSize();
    if (f.w <= 0 || f.h <= 0) return;
    const first = zoom === 0;
    setZoom(first ? zoomOpen(f) : zoom);
    if (first || centreMe) {
      centreMe = false;
      showOpen();
    }
  }
  /** One button step: at least one crisp scale further. */
  const stepZoom = (by: number): void => {
    const before = zoom;
    setZoom(zoom * by);
    if (zoom === before) setZoom(by > 1 ? zoom * 2 : 1);
  };
  zIn.addEventListener('click', () => stepZoom(ZOOM_STEP));
  zOut.addEventListener('click', () => stepZoom(1 / ZOOM_STEP));
  zMe.addEventListener('click', () => showMe());
  // Pinch (two fingers): zoom round the fingers' middle. One finger pans natively (the board scrolls).
  let pinch: { d: number; z: number } | null = null;
  const touchDist = (t: TouchList): number => Math.hypot((t[0]?.clientX ?? 0) - (t[1]?.clientX ?? 0), (t[0]?.clientY ?? 0) - (t[1]?.clientY ?? 0));
  scroller.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) pinch = { d: touchDist(e.touches) || 1, z: zoom };
    },
    { passive: true },
  );
  scroller.addEventListener(
    'touchmove',
    (e) => {
      const a = e.touches[0];
      const b = e.touches[1];
      if (!pinch || e.touches.length !== 2 || !a || !b) return;
      if (e.cancelable) e.preventDefault();
      const r = scroller.getBoundingClientRect();
      setZoom(pinch.z * (touchDist(e.touches) / pinch.d), { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top });
    },
    { passive: false },
  );
  const endPinch = (e: TouchEvent): void => {
    if (e.touches.length < 2) pinch = null;
  };
  scroller.addEventListener('touchend', endPinch, { passive: true });
  scroller.addEventListener('touchcancel', endPinch, { passive: true });
  // Desktop: drag with the mouse to pan, Ctrl + wheel to zoom (a plain wheel scrolls). A drag never clicks a pin.
  let drag: { x: number; y: number; sl: number; st: number; moved: boolean } | null = null;
  let swallowUntil = 0;
  scroller.addEventListener('pointerdown', (e) => {
    swallowUntil = 0; // A new press starts a separate click, even just after a drag.
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sl: scroller.scrollLeft, st: scroller.scrollTop, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_PX) return;
    drag.moved = true;
    scroller.classList.add('dragging');
    scroller.scrollLeft = drag.sl - dx;
    scroller.scrollTop = drag.st - dy;
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    scroller.classList.remove('dragging');
    // The click that follows a drag lands on whatever is under the mouse: swallow it.
    if (moved) swallowUntil = performance.now() + 250;
  });
  scroller.addEventListener(
    'click',
    (e) => {
      if (performance.now() < swallowUntil) e.stopPropagation();
    },
    { capture: true },
  );
  scroller.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = scroller.getBoundingClientRect();
      setZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), { x: e.clientX - r.left, y: e.clientY - r.top });
    },
    { passive: false },
  );

  // ---- House names: hover, keyboard focus, a long press or a tap shows the name near the house; it leaves at reading pace. ----
  let tipTimer = 0;
  let pressTimer = 0;
  let tipFor: HTMLElement | null = null;
  function hideTip(): void {
    window.clearTimeout(tipTimer);
    tip.hidden = true;
    tipFor?.classList.remove('on');
    tipFor = null;
  }
  function showTip(b: TownBuildingView, btn: HTMLElement, stay: boolean): void {
    window.clearTimeout(tipTimer);
    tipFor?.classList.remove('on');
    tipFor = btn;
    btn.classList.add('on');
    tip.textContent = b.name;
    tip.hidden = false;
    tip.style.left = '0px';
    tip.style.top = '0px';
    const r = tip.getBoundingClientRect();
    const w = stage.clientWidth;
    const hgt = stage.clientHeight;
    const at = townPct(b.rect.c + b.rect.w / 2, b.rect.r + b.rect.h / 2);
    const box = houseTipBox({ w, h: hgt }, (at.x / 100) * w, (at.y / 100) * hgt, Math.ceil(r.width) || b.name.length * 8 + 12, Math.ceil(r.height) || 22);
    if (box) {
      tip.style.left = `${box.x}px`;
      tip.style.top = `${box.y}px`;
    }
    if (!stay) tipTimer = window.setTimeout(hideTip, readingMs(b.name));
  }

  const houseButton = (b: TownBuildingView): HTMLButtonElement => {
    const at = townPct(b.rect.c + b.rect.w / 2, b.rect.r + b.rect.h / 2);
    const btn = el('button', `tw-house${b.sign ? ` sign-${b.sign}` : ''}`);
    btn.type = 'button';
    btn.style.left = `${at.x}%`;
    btn.style.top = `${at.y}%`;
    btn.setAttribute('aria-label', b.sign ? `${b.name}, a house with a ${SIGN_WORD[b.sign]}` : `${b.name}, a house`);
    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') showTip(b, btn, true);
    });
    btn.addEventListener('pointerleave', (e) => {
      window.clearTimeout(pressTimer);
      if (e.pointerType === 'mouse') hideTip();
    });
    btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => showTip(b, btn, false), HOUSE_PRESS_MS);
    });
    btn.addEventListener('pointercancel', () => window.clearTimeout(pressTimer));
    btn.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press must not open the browser's menu
    btn.addEventListener('focus', () => showTip(b, btn, true));
    btn.addEventListener('blur', hideTip);
    btn.addEventListener('click', () => {
      window.clearTimeout(pressTimer);
      showTip(b, btn, false);
    });
    return btn;
  };

  /** A stall's map pin is the stall's own plain sign board (stallSigns.ts: its awning colour and shape), nothing drawn on it: the same words
   * ("the green arched sign") fit the pin and the stall. One picture per stall, made once. */
  const boardUrls = new Map<StallId, string>();
  const boardUrl = (id: StallId, awning: PaletteName): string => {
    let url = boardUrls.get(id);
    if (url === undefined) {
      const c = document.createElement('canvas');
      c.width = BADGE_W;
      c.height = BADGE_H;
      const g = c.getContext('2d');
      if (g) stallBadge(id, awning).forEach((row, y) => row.forEach((col, x) => {
        if (!col) return;
        g.fillStyle = paletteColor(col);
        g.fillRect(x, y, 1, 1);
      }));
      try { url = g ? c.toDataURL('image/png') : ''; } catch { url = ''; }
      boardUrls.set(id, url);
    }
    return url;
  };

  /** A pin's drawn mark (the board and the list show the same one). */
  const pinDot = (p: TownPin, row = false): HTMLElement => {
    // The town's own picture shows a place that is no stall; its row shows the same drawing small.
    if (p.kind === 'chest') return el('span', 'tw-dot tw-chest');
    if (row && p.kind !== 'stall') return mapArtImg(p.kind === 'event' ? 'stall' : p.kind, 1);
    const dot = el('span', 'tw-dot');
    dot.setAttribute('aria-hidden', 'true');
    const def = p.kind === 'stall' && p.stall ? STALLS.find((x) => x.id === p.stall) : undefined;
    const url = def && isPaletteName(def.awning) ? boardUrl(def.id, def.awning) : '';
    if (url) {
      dot.classList.add('tw-plain');
      dot.style.backgroundImage = `url(${url})`;
    }
    return dot;
  };
  /** BIG-ALL-6: the event stall's pin says the event's top line (days left, tickets, pieces in reach) once the card has looked. */
  const pinSub = (p: TownPin): string => (p.event ? eventTopLineFor(p.event) : undefined) || p.sub;

  const pinButton = (p: TownPin): HTMLButtonElement => {
    const b = el('button', `tw-pin pin-${p.id} kind-${p.kind}`);
    b.type = 'button';
    if (p.kind === 'stall' || p.kind === 'chest') b.append(pinDot(p));
    const sub = pinSub(p);
    b.title = `${p.name}: ${sub}`;
    b.setAttribute('aria-label', `${p.name}. ${sub}`);
    if (p.id === 'tavern' && guidePin() === 'tavern') b.classList.add('g2-hl');
    b.addEventListener('click', () => h.goPin(p));
    return b;
  };

  /** A closed road's lock line, said under the board on a tap; null = open, or no lock of yours. */
  const exitLock = (e: TownExitView): string | null => (e.open ? null : e.to === 'park' ? stageLockLine('lake') : e.to === 'carnival' ? stageLockLine('carnival') : null);

  const exitButton = (e: TownExitView): HTMLButtonElement => {
    const fair = e.open && isCarnivalExit(e);
    const b = el('button', `tw-exit dir-${e.dir}${e.open ? '' : ' later'}${fair ? ' fair' : ''}`);
    b.type = 'button';
    b.dataset.exit = e.id;
    b.append(e.open ? el('span', 'tw-arrow', ARROW[e.dir]) : mapArtImg('lock', 2));
    const shut = exitLock(e);
    b.disabled = !e.open && shut === null;
    b.title = exitText(e);
    b.setAttribute('aria-label', e.open ? `${e.label}: walk there` : (shut ?? `${e.label}: a road for later`));
    b.addEventListener('click', () => {
      if (e.open) h.goExit(e.id);
      else if (shut) say(shut);
    });
    return b;
  };

  /** TOWN LIST: one row = the pin's (or the arrow's) own mark, the name, what is there and the way in words. The tap is the pin's own tap. */
  const listRow = (r: TownRow): HTMLButtonElement => {
    const id = r.kind === 'pin' ? r.pin.id : `exit-${r.exit.id}`;
    const b = el('button', `tw-row row-${id}`);
    b.type = 'button';
    const mark = el('span', `tw-row-mark${r.kind === 'pin' ? ` tw-pin kind-${r.pin.kind}` : ` tw-exit${isCarnivalExit(r.exit) ? ' fair' : ''}`}`);
    mark.setAttribute('aria-hidden', 'true');
    mark.append(r.kind === 'pin' ? pinDot(r.pin, true) : el('span', 'tw-arrow', ARROW[r.exit.dir]));
    const text = el('span', 'tw-row-text');
    const sub = r.kind === 'exit' ? '' : r.pin.stall ? stallWares(r.pin.stall) : pinSub(r.pin);
    text.append(el('span', 'tw-row-name', r.kind === 'pin' ? r.pin.name : r.exit.label));
    if (sub && r.kind === 'pin' && r.pin.kind !== 'fountain') text.append(el('span', 'tw-row-sub', sub));
    text.append(el('span', 'tw-row-way', r.way));
    b.append(mark, text);
    if (id === 'tavern' && guidePin() === 'tavern') b.classList.add('g2-hl');
    b.addEventListener('click', () => (r.kind === 'pin' ? h.goPin(r.pin) : h.goExit(r.exit.id)));
    return b;
  };

  function draw(): void {
    const current = ++visit;
    aim = nextAim;
    nextAim = null;
    task.textContent = '';
    void h.beachSeen().then(seen => {
      if (current !== visit) return;
      const weekly = weeklyBeachOffer(seen, Date.now());
      task.textContent = weekly && !weekly.claimed ? 'Weekly swap' : tasks[stormBottleProgress(seen)];
    }).catch(() => { /* Keep the route available if the player snapshot is unavailable. */ });
    const fair = h.carnival?.() === true;
    const park = h.park?.() === true;
    eventStall = squareFestival()?.stall ?? null;
    chestWaiting = h.chestWaiting();
    const v = townMap(fair, park, eventStall, chestWaiting);
    aspect = v.w > 0 && v.h > 0 ? v.w / v.h : 4 / 3;
    stallCount = v.pins.filter((p) => p.kind === 'stall').length;
    zoom = 0;
    centreMe = true;
    const fest = townFestivalMarks(squareFestival());
    const named = new Set(v.pins.map((p) => p.name));
    // A way out named like a pin is that pin (the Grand Hotel's door): no second mark beside the castle gate.
    exits = townExits(v.exits, fair, park).filter((e) => !named.has(e.label)).map((e) => (e.to === 'park' ? { ...e, label: PARK_WORD } : e));
    hideTip();
    aimPin = v.pins.find((p) => p.stall !== undefined && p.stall === aim);
    pinEls = v.pins.map(pinButton);
    exitEls = exits.map(exitButton);
    const at = h.me();
    list.replaceChildren(...townRows({ col: at.x / BUILD_CELL, row: at.y / BUILD_CELL }, v.pins, exits).map(listRow));
    list.scrollTop = 0;
    // Order = who wins a shared spot: houses under everything, then the arrows, the pins, the words, the avatar's dot, the tooltip.
    const art = townPicture(v, fest);
    if (art) art.className = 'tw-art map-px';
    stage.replaceChildren(...(art ? [art] : []), ...v.buildings.filter((b) => !b.tavern).map(houseButton), ...exitEls, ...pinEls, labels, here, tip, ruler);
    note.hidden = true;
    const goal = aimExit();
    if (goal) {
      showList(false);
      exitEls.find((b) => b.dataset.exit === goal.id)?.classList.add('g2-hl');
      // The arrow to the beach stands at the foot of the board, where the line would cover it.
      if (goal.open && aim === 'carnival') say(`${goal.label}: tap the arrow to walk there.`);
    }
    if (aimPin) {
      showList(false);
      pinEls.find((b) => b.classList.contains(`pin-${aimPin!.id}`))?.classList.add('g2-hl');
      say(`${aimPin.name}: tap it to walk there.`);
    }
    sheetTabs.button('world')?.classList.toggle('g2-hl', guidePin() !== null && guidePin() !== 'tavern');
    sizeStage();
    // The panel may only get its size after this call: size and place again on the next frame.
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => sizeStage());
  }

  h.panels.add('townMap', shell.el, draw);
  return {
    el: shell.el,
    open(lookFor) {
      nextAim = lookFor ?? null;
      h.panels.show('townMap');
    },
  };
}
