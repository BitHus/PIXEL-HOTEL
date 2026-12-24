// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the parchment TOWN MAP of the castle square. On the square the Worlds button opens this panel
// instead of the Travel map (square/worldsRoute.ts): an inline-SVG town (walls, streets, the ring road, the fountain plaza, the house
// blocks with their roofs, the stall rows), one pin per stall plus the fountain, the notice board, your tavern and the Grand Hotel, a
// 'You are here' dot, and an arrow at each town exit. A tap on a pin walks there (a stall: walk + talk; the tavern / hotel pin walks onto
// that door). The layout is the pure shared townMap(); Lantern Dark family, parchment board, every target at least 44 px. No rules here.
// TM5 MAP POLISH: sign words by the pure label rule (shared townBoardLayout: a word shows only where it fits whole and overlaps nothing,
// so a narrow phone hides the later stalls first), a legend that folds on phones, house names on hover / focus / long press / tap
// (trade-sign houses carry a little mark), festival marks from squareFestivals.json (snow tint, snowy roofs, the dressed pine), and the
// exits read generically from the data (any number, open or closed, the label from the data).
// L2c: while the carnival is on for this page (hook `carnival`), the exit with `to: 'carnival'` shows open as 'Carnival' (shared townExits).
// TM-PHONE (owner 4 Dec 'far too small on a phone'): the board is a window onto a STAGE that can be larger than it. On a phone the panel
// fills the screen height and the stage opens zoomed to fill the board (pan with a finger, pinch, or the + / - buttons; 'Me' centres the
// dot); the label rule runs on the stage's size, so a bigger stage shows more stall words. Desktop opens at the whole town (zoom 1).
// TOWN MAP ZOOM (owner 4 Dec): the words and pins follow the zoom (townMapView.ts townZoomLook: a clamped font, stage CSS variables, the
// label rule re-run with the zoomed sizes) and the level of detail caps the stall words (the opening overview: only the key places).
// TOWN LIST (22 Dec, vault 'De weg vinden' action 4): every place as a row too (the same tap as its pin, the way there in words: townWay.ts).
// A wide window shows the list beside the board; a narrower one swaps board and list with the List / Map button in the tool row.
import {
  exitLegend, exitText, houseTipBox, isCarnivalExit, readingMs, townBoardLayout, townExits, townFestivalMarks, townHere, townMap, townPct, type Point, type ShopSign, type TownBuildingView,
  isPaletteName, paletteColor, STALLS, stallWares, BUILD_CELL, type StallId,
  stormBottleProgress, weeklyBeachOffer, type FestivalStall, type SeenMap, type TownExitView, type TownFestivalMarks, type TownPin,
} from '@pixel-hotel/shared';
import { eventTopLineFor } from '../game/eventTop.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { guidePin } from '../game/guidePin.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { squareFestival } from './squareFestival3d.ts';
import { emblemGrid, STALL_EMBLEMS } from './stallEmblems.ts';
import { labelShift, slideClear, type TownZoomLook, type ViewBox, townFillZoom, townOpenScroll, townZoomLook } from './townMapView.ts';
import { townRows, type TownRow } from './townWay.ts';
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

export interface TownMap3d {
  readonly el: HTMLElement;
  open(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ROOF: Record<string, string> = { crimson: '#a22633', red: '#e43b44', rust: '#be4a2f', slate: '#3a4466', thatch: '#e4a672', shingle: '#733e39', dusk: '#262b44', navy: '#124e89' };
/** TM6: the district grounds as faint tints under the streets. */
const GROUND_TINT: Record<string, string> = { cobble: 'none', setts: '#5a6988', quay: '#c0cbdc', straw: '#e8b796', brick: '#be4a2f' };
const INK = '#181425';
/** A long press on a house shows its name after this (a tap or a hover shows it at once). */
const HOUSE_PRESS_MS = 350;
/** Stage zoom, relative to the whole town fitted in the board. */
const ZOOM_MIN = 1;
const ZOOM_MAX = 4;
const ZOOM_STEP = 1.5;
/** A mouse drag that moved less than this is still a click. */
const DRAG_PX = 8;
/** Below this many px per town cell the houses' trade-sign marks hide (they read as clutter when small). */
const SIGN_CELL_PX = 16;
/** A board this narrow (a phone) opens zoomed to fill it; a wider one opens on the whole town. */
const PHONE_BOARD_PX = 520;

/** The little trade marks of the signed houses (townLook.ts ShopSign), drawn round (0, 0) within about 0.6 cells. Original shapes. */
const SIGN_ART: Record<ShopSign, string> = {
  barrel: '<rect x="-.42" y="-.52" width=".84" height="1.04" rx=".26" fill="#b86f50"/><rect x="-.42" y="-.3" width=".84" height=".12" fill="#3e2731"/><rect x="-.42" y=".18" width=".84" height=".12" fill="#3e2731"/>',
  loaf: '<ellipse cx="0" cy=".05" rx=".56" ry=".36" fill="#e4a672"/><path d="M-.25,-.12 l.12,.26 M.02,-.16 l.12,.26 M.28,-.1 l.1,.2" stroke="#b86f50" stroke-width=".1" fill="none"/>',
  candle: '<rect x="-.16" y="-.12" width=".32" height=".66" fill="#ead4aa"/><circle cx="0" cy="-.36" r=".2" fill="#feae34"/>',
  cloth: '<path d="M-.5,-.42 H.5 V.2 L.25,.5 L0,.2 L-.25,.5 L-.5,.2 Z" fill="#b55088"/><rect x="-.56" y="-.52" width="1.12" height=".14" fill="#ead4aa"/>',
  ink: '<rect x="-.36" y="-.08" width=".72" height=".6" rx=".14" fill="#124e89"/><rect x="-.13" y="-.4" width=".26" height=".36" fill="#124e89"/><path d="M.1,-.3 L.52,-.62" stroke="#ead4aa" stroke-width=".1"/>',
};
const SIGN_WORD: Record<ShopSign, string> = { barrel: 'barrel sign', loaf: 'loaf sign', candle: 'candle sign', cloth: 'cloth sign', ink: 'ink sign' };

/** A trade mark on a small dark disc at (x, y) in cells. */
const signMark = (sign: ShopSign, x: number, y: number): string =>
  `<g class="tw-sign" transform="translate(${x} ${y})"><circle r=".95" fill="${INK}" stroke="#ead4aa" stroke-width=".14"/>${SIGN_ART[sign]}</g>`;

/** The dressed pine of a festival, its foot at (x, y) in cells: three tiers, a star, the festival's bulbs. */
function pineArt(f: TownFestivalMarks, x: number, y: number): string {
  const body = f.garland[0] ?? '#265c42';
  const tip = f.garland[1] ?? '#3e8948';
  const bulbs = f.bulbs.length > 0 ? f.bulbs : ['#feae34'];
  const spots: [number, number][] = [[-0.55, -0.55], [0.5, -0.7], [-0.15, -1.25], [0.35, -1.6], [-0.3, -2.0]];
  return (
    `<g transform="translate(${x} ${y})"><rect x="-.18" y="-.35" width=".36" height=".4" fill="#733e39"/>` +
    `<path d="M-1.15,-.3 H1.15 L0,-1.6 Z" fill="${body}" stroke="${INK}" stroke-width=".12"/>` +
    `<path d="M-.9,-1.05 H.9 L0,-2.2 Z" fill="${tip}" stroke="${INK}" stroke-width=".12"/>` +
    `<path d="M-.62,-1.75 H.62 L0,-2.75 Z" fill="${body}" stroke="${INK}" stroke-width=".12"/>` +
    spots.map(([dx, dy], i) => `<circle cx="${dx}" cy="${dy}" r=".17" fill="${bulbs[i % bulbs.length]}"/>`).join('') +
    `<circle cx="0" cy="-2.85" r=".24" fill="#fee761" stroke="${INK}" stroke-width=".08"/></g>`
  );
}

/** The gaps a side's exits cut into its wall: [from, to] along the wall, merged and in order. */
function wallRuns(len: number, gaps: number[], half: number): [number, number][] {
  const runs: [number, number][] = [];
  let at = 0;
  for (const g of [...gaps].sort((a, b) => a - b)) {
    if (g - half > at) runs.push([at, g - half]);
    at = Math.max(at, g + half);
  }
  if (at < len) runs.push([at, len]);
  return runs;
}

/** The town drawn on parchment, in cell units (viewBox = the town in cells, so the pins' positions line up). */
function townArt(v: ReturnType<typeof townMap>, fest: TownFestivalMarks | null): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${v.w} ${v.h}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'tw-art');
  svg.setAttribute('aria-hidden', 'true');
  const rect = (c: number, r: number, w: number, h: number, fill: string, extra = ''): string => `<rect x="${c}" y="${r}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const parts: string[] = [];
  const snow = fest?.snow === true;
  // VILLAGE 22 DEC: green land with earth paths, the round cobbled plaza, the canal, trees and gardens, as the 3D town shows it.
  parts.push(rect(0, 0, v.w, v.h, '#63c74d', 'opacity=".55"'), rect(0, 0, v.w, v.h, '#3e8948', 'opacity=".35"'));
  const path = (pts: readonly (readonly [number, number])[]): string => pts.map((q, i) => `${i ? 'L' : 'M'}${q[0]},${q[1]}`).join(' ');
  for (const [grow, tone] of [[0.5, '#b86f50'], [0, '#e4a672']] as const)
    for (const st of v.streets) parts.push(`<path d="${path(st.pts)}" fill="none" stroke="${tone}" stroke-width="${st.w + grow}" stroke-linejoin="round" stroke-linecap="round"/>`);
  parts.push(`<circle cx="${v.plaza.col}" cy="${v.plaza.row}" r="${v.plaza.r}" fill="#ead4aa" stroke="#8b9bb4" stroke-width=".5"/>`);
  for (const k of [0.98, 0.72, 0.46]) parts.push(`<circle cx="${v.plaza.col}" cy="${v.plaza.row}" r="${v.plaza.r * k}" fill="none" stroke="#3e2731" stroke-width=".14" opacity=".4"/>`);
  if (v.canal) {
    parts.push(`<path d="${path(v.canal.pts)}" fill="none" stroke="#124e89" stroke-width="${v.canal.w + 0.5}" stroke-linejoin="round" opacity=".55"/>`);
    parts.push(`<path d="${path(v.canal.pts)}" fill="none" stroke="#0099db" stroke-width="${v.canal.w}" stroke-linejoin="round" opacity=".8"/>`);
    for (const br of v.canal.bridges) parts.push(rect(br.c - 0.3, br.r, br.w + 0.6, br.h, br.kind === 'stone' ? '#c0cbdc' : '#b86f50', 'stroke="#3e2731" stroke-width=".18"'));
  }
  const TREE: Record<string, [number, string]> = { oak: [1, '#265c42'], birch: [0.75, '#3e8948'], apple: [0.8, '#3e8948'], pine: [0.8, '#193c3e'], bush: [0.45, '#3e8948'], posy: [0.4, '#f6757a'] };
  for (const pr of v.props) {
    const t = TREE[pr.kind];
    if (t) parts.push(`<circle cx="${pr.rect.c + pr.rect.w / 2}" cy="${pr.rect.r + pr.rect.h / 2}" r="${t[0]}" fill="${t[1]}" opacity=".85"/>`);
    else if (pr.kind === 'garden') parts.push(rect(pr.rect.c + 0.1, pr.rect.r + 0.1, pr.rect.w - 0.2, pr.rect.h - 0.2, '#733e39', 'stroke="#b86f50" stroke-width=".2" opacity=".85"'));
  }
  // Festival snow: a pale tint over the ground (under the houses, so roofs and pins keep their colours).
  if (snow) parts.push(rect(0, 0, v.w, v.h, '#ffffff', 'opacity=".3"'));
  if (v.fountain) {
    const f = v.fountain;
    parts.push(`<circle cx="${f.c + f.w / 2}" cy="${f.r + f.h / 2}" r="${f.w / 2}" fill="#8b9bb4" stroke="#3e2731" stroke-width=".25"/>`);
    parts.push(`<circle cx="${f.c + f.w / 2}" cy="${f.r + f.h / 2}" r="${f.w / 2 - 0.6}" fill="#2ce8f5" opacity=".6"/>`);
  }
  // Houses on their real footprints: the roof seen from above (two slopes and a ridge line; snow on it in a snowy festival); a
  // taller house reads a little darker; your tavern has a warm rim.
  for (const b of v.buildings) {
    const x = b.rect;
    const roof = ROOF[b.roof] ?? '#a22633';
    parts.push(rect(x.c + 0.12, x.r + 0.12, x.w - 0.24, x.h - 0.24, roof, `stroke="${b.tavern ? '#feae34' : '#3e2731'}" stroke-width="${b.tavern ? 0.3 : 0.2}"`));
    parts.push(rect(x.c + 0.12, x.r + 0.12, x.w - 0.24, (x.h - 0.24) / 2, '#ffffff', `opacity="${0.22 - b.floors * 0.05}"`));
    parts.push(`<path d="M${x.c + 0.2},${x.r + x.h / 2} H${x.c + x.w - 0.2}" stroke="#3e2731" stroke-width=".14" opacity=".7"/>`);
    if (snow) parts.push(rect(x.c + 0.25, x.r + 0.25, x.w - 0.5, x.h - 0.5, '#ffffff', 'opacity=".8"'));
  }
  // Stalls: a faint awning patch only (TM-PHONE declutter: the pin on top is the stall's one clear mark).
  for (const s of v.stalls) {
    parts.push(rect(s.rect.c + 0.15, s.rect.r + 0.15, s.rect.w - 0.3, s.rect.h - 0.3, '#feae34', 'opacity=".3"'));
    if (snow) parts.push(rect(s.rect.c + 0.25, s.rect.r + 0.25, s.rect.w - 0.5, 0.4, '#ffffff', 'opacity=".9"'));
  }
  // BIG-ALL-6: the festival's own stall (its pin stands on the booth's middle, 3 x 2 cells), in the pin's green.
  for (const p of v.pins.filter((x) => x.kind === 'event')) {
    parts.push(rect(p.col - 1.35, p.row - 0.85, 2.7, 1.7, '#63c74d', 'opacity=".35"'));
    if (snow) parts.push(rect(p.col - 1.25, p.row - 0.75, 2.5, 0.4, '#ffffff', 'opacity=".9"'));
  }
  // Walls: the castle wall on top, the battlement wall at the bottom, the low side walls; every exit of the data cuts its own gap.
  const wall = '#8b9bb4';
  const side = (dir: TownExitView['dir']): TownExitView[] => v.exits.filter((e) => e.dir === dir);
  parts.push(rect(0, -0.2, v.w, 0.7, wall));
  // TM9: the water gate in the castle wall (the canal's first point).
  if (v.canal?.gate) parts.push(rect(v.canal.gate.col, -0.25, v.canal.w, 0.8, '#0099db', 'stroke="#3e2731" stroke-width=".15"'));
  const south = wallRuns(v.w, side('down').map((e) => e.col), 1.2);
  for (const [a, b] of south) {
    parts.push(rect(a, v.h - 0.5, b - a, 0.7, wall));
  }
  for (const [a, b] of wallRuns(v.h, side('left').map((e) => e.row), 1.4)) parts.push(rect(0, a, 0.5, b - a, wall));
  for (const [a, b] of wallRuns(v.h, side('right').map((e) => e.row), 1.4)) parts.push(rect(v.w - 0.5, a, 0.5, b - a, wall));
  // TM5: the trade marks of the signed houses, at the house front.
  for (const b of v.buildings) if (b.sign) parts.push(signMark(b.sign, b.rect.c + b.rect.w - 0.9, b.rect.r + b.rect.h - 0.7));
  // TM5: festival marks (data: squareFestivals.json): the dressed pine and a fixed scatter of flakes.
  if (fest?.tree) parts.push(pineArt(fest, fest.tree.col + 0.5, fest.tree.row + 1));
  if (fest) for (const k of fest.flakes) parts.push(`<circle cx="${k.col}" cy="${k.row}" r=".16" fill="#ffffff" stroke="#8b9bb4" stroke-width=".06"/>`);
  svg.innerHTML = parts.join('');
  return svg;
}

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
  // You are here: the green ring on the ground and the little doll standing on it (the World page's doll, mapArt.ts).
  const here = el('span', 'tw-here');
  here.setAttribute('aria-label', 'You are here');
  here.append(mapArtImg('doll', 1, 'tw-doll'));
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
  const note = el('p', 'tw-note', 'Tap a stall or a door to walk there.');
  const legend = el('details', 'tw-legend');
  const legendHead = el('summary', 'tw-legend-head', 'Legend');
  const legendList = el('ul', 'tw-legend-list');
  legend.append(legendHead, legendList);
  let legendSet = false;
  // The tool row under the board (never over the map): zoom out, zoom in, find me, then the hint.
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
  tools.append(zOut, zIn, zMe, swap, note);
  const routes = el('div', 'tw-routes');
  routes.append(beach);
  shell.body.append(sheetTabs.el, board, list, tools, legend, routes);

  let pinEls: HTMLButtonElement[] = [];
  /** The town's width / height in cells (the stage keeps it). */
  let aspect = 4 / 3;
  let cols = 48;
  /** 0 = not set yet: the next sizing picks the opening zoom. */
  let zoom = 0;
  let centreMe = false;
  let exitEls: HTMLButtonElement[] = [];
  let exits: TownExitView[] = [];
  /** The last placed layout (stage px): the opening view keeps your tavern's pin and word in sight. */
  let lastLay: ReturnType<typeof townBoardLayout> | null = null;
  /** TOWN MAP ZOOM: how many stalls the town has (the level of detail caps their words) and the look of the last layout. */
  let stallCount = 0;
  let look: TownZoomLook | null = null;
  /** BIG-ALL-6: the festival's own stall on the square this visit (null = none): one more pin, laid out like the key places. */
  let eventStall: FestivalStall | null = null;

  // ---- Text widths: measured in the page with the label's own type (at the zoom's font), so a placed word is never wider than its box. ----
  const widths = new Map<string, number>();
  const ruler = el('span', 'tw-label tw-ruler');
  const measure = (text: string, big: boolean): number => {
    const font = big ? (look?.bigFont ?? 13) : (look?.font ?? 12);
    const key = `${font}${big ? 'B' : 's'}${text}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    ruler.classList.toggle('big', big);
    ruler.textContent = text;
    // offsetWidth, not getBoundingClientRect: the panel's opening scale animation shrank the measured box (a word 3 px wider than its place).
    const w = ruler.isConnected ? ruler.offsetWidth : 0;
    if (w <= 0) return Math.ceil(text.length * font * 0.75) + 8; // not laid out yet: a wide guess, not cached
    widths.set(key, w + 1);
    return w + 1;
  };
  /** TOWN MAP ZOOM: the words and pins follow the zoom by a clamped font / size (CSS variables on the stage: crisp, no scaled bitmap). */
  function applyLook(): TownZoomLook {
    const f = fitSize();
    const next = townZoomLook(zoom > 0 ? zoom : 1, f.w > 0 ? zoomOpen(f) : 1, f.w > 0 ? zoomMax(f) : ZOOM_MAX, stallCount);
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
    const lay = townBoardLayout({ w, h: hgt }, measure, { x: (me.x / 100) * w, y: (me.y / 100) * hgt }, exits, lk, eventStall);
    lastLay = lay;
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
        const s = el('span', `tw-label${l.id === 'tavern' || l.id === 'hotel' ? ' big' : ''}${l.id === 'here' ? ' here' : ''}${exit ? ' exit' : ''}${exit && !exit.open ? ' later' : ''}${exit?.open && isCarnivalExit(exit) ? ' fair' : ''}`, l.text);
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
    const marks = [...lay.pins, ...lay.exits].map((p) => ({ x: p.x - SLIDE_OBSTACLE_R, y: p.y - SLIDE_OBSTACLE_R, w: 2 * SLIDE_OBSTACLE_R, h: 2 * SLIDE_OBSTACLE_R }));
    // 22 Dec: nor on another word ('Midwinter stall' lay under 'Chip & Chisel' at 360 wide). Words already seen here count where they stand now.
    const words = lay.labels.map((l) => ({ x: l.x, y: l.y, w: l.w, h: l.h }));
    lay.labels.forEach((l, i) => {
      const e = labels.children[i] as HTMLElement | undefined;
      if (!e) return;
      const dx = labelShift(l.x, l.w, vx, vw);
      const dy = labelShift(l.y, l.h, vy, vh);
      // A word mostly out of view would slide onto its neighbours: it waits off the board until a scroll brings its place in.
      let away = Math.abs(dx) > l.w / 2 || Math.abs(dy) > l.h / 2;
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
  /** Sets the stage size for zoom `z`, keeping the town point under `anchor` (board px; default the middle) where it was. */
  /** TESTER 4 DEC DAY #4: a phone board OPENS filled (no empty parchment band). Owner 7 Dec: zooming out still reaches the whole town. */
  const zoomOpen = (f: { w: number; h: number; vw: number; vh: number }): number => (f.vw <= PHONE_BOARD_PX ? townFillZoom(f, { w: f.vw, h: f.vh }) : ZOOM_MIN);
  const zoomMax = (f: { w: number; h: number; vw: number; vh: number }): number => Math.max(ZOOM_MAX, zoomOpen(f) * 2);
  function setZoom(z: number, anchor?: { x: number; y: number }): void {
    const f = fitSize();
    if (f.w <= 0 || f.h <= 0) return;
    const lo = ZOOM_MIN;
    const hi = zoomMax(f);
    const next = Math.max(lo, Math.min(hi, z));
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
    // Declutter: the houses' trade-sign marks only show once a cell is big enough to read them.
    stage.classList.toggle('far', w / cols < SIGN_CELL_PX);
    scroller.scrollLeft = fx * w + stage.offsetLeft - a.x;
    scroller.scrollTop = fy * hh + stage.offsetTop - a.y;
    zIn.disabled = next >= hi - 0.01;
    zOut.disabled = next <= lo + 0.01;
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
    const keep: ViewBox[] = [];
    const i = pinEls.findIndex((b) => b.classList.contains('pin-tavern'));
    const spot = i >= 0 ? lastLay?.pins[i] : undefined;
    if (spot) keep.push({ x: spot.x - 22, y: spot.y - 22, w: 44, h: 44 });
    const word = lastLay?.labels.find((l) => l.id === 'tavern');
    if (word) keep.push({ x: word.x, y: word.y, w: word.w, h: word.h });
    const s = townOpenScroll(
      { w: scroller.clientWidth, h: scroller.clientHeight },
      { w: stage.offsetWidth, h: stage.offsetHeight },
      { x: (me.x / 100) * stage.offsetWidth, y: (me.y / 100) * stage.offsetHeight },
      keep,
    );
    scroller.scrollLeft = s.left + stage.offsetLeft;
    scroller.scrollTop = s.top + stage.offsetTop;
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
  zIn.addEventListener('click', () => setZoom(zoom * ZOOM_STEP));
  zOut.addEventListener('click', () => setZoom(zoom / ZOOM_STEP));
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

  /** R21-TR-3: a stall's map pin is a round badge with the SAME emblem as its hanging sign, on the sign's field, ringed in the stall's awning
   * colour (the sign's pixels drawn twice the size, so the browser scales a 56 px picture down to the badge). One picture per stall, made once. */
  const emblemUrls = new Map<StallId, string>();
  const emblemUrl = (id: StallId): string => {
    let url = emblemUrls.get(id);
    if (url === undefined) {
      const grid = emblemGrid(id);
      const c = document.createElement('canvas');
      c.width = c.height = grid.length * 2;
      const g = c.getContext('2d');
      if (g) grid.forEach((row, y) => row.forEach((col, x) => {
        if (!col) return;
        g.fillStyle = paletteColor(col);
        g.fillRect(x * 2, y * 2, 2, 2);
      }));
      try { url = g ? c.toDataURL('image/png') : ''; } catch { url = ''; }
      emblemUrls.set(id, url);
    }
    return url;
  };

  /** A pin's drawn mark (the board and the list show the same one). */
  const pinDot = (p: TownPin): HTMLElement => {
    const dot = el('span', 'tw-dot');
    dot.setAttribute('aria-hidden', 'true');
    const def = p.kind === 'stall' && p.stall ? STALLS.find((x) => x.id === p.stall) : undefined;
    const url = def ? emblemUrl(def.id) : '';
    if (def && url) {
      dot.classList.add('tw-emblem');
      dot.style.backgroundColor = paletteColor(STALL_EMBLEMS[def.id].field);
      dot.style.backgroundImage = `url(${url})`;
      if (isPaletteName(def.awning)) dot.style.borderColor = paletteColor(def.awning);
    }
    return dot;
  };
  /** BIG-ALL-6: the event stall's pin says the event's top line (days left, tickets, pieces in reach) once the card has looked. */
  const pinSub = (p: TownPin): string => (p.event ? eventTopLineFor(p.event) : undefined) || p.sub;

  const pinButton = (p: TownPin): HTMLButtonElement => {
    const b = el('button', `tw-pin pin-${p.id} kind-${p.kind}`);
    b.type = 'button';
    b.append(pinDot(p));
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
    b.append(el('span', 'tw-arrow', ARROW[e.dir]));
    const shut = exitLock(e);
    b.disabled = !e.open && shut === null;
    b.title = exitText(e);
    b.setAttribute('aria-label', e.open ? `${e.label}: walk there` : (shut ?? `${e.label}: a road for later`));
    b.addEventListener('click', () => {
      if (e.open) h.goExit(e.id);
      else if (shut) note.textContent = shut;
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
    mark.append(r.kind === 'pin' ? pinDot(r.pin) : el('span', 'tw-arrow', ARROW[r.exit.dir]));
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

  /** One legend row: a small sample (the map's own classes) and its word. */
  const legendRow = (sample: HTMLElement, word: string): HTMLLIElement => {
    const li = el('li', 'tw-legend-row');
    const box = el('span', 'tw-legend-sample');
    box.setAttribute('aria-hidden', 'true');
    box.appendChild(sample);
    li.append(box, el('span', 'tw-legend-word', word));
    return li;
  };
  const sampleDot = (cls: string): HTMLElement => {
    const s = el('span', `tw-pin ${cls}`);
    s.appendChild(el('span', 'tw-dot'));
    return s;
  };
  const sampleArrow = (kind: 'open' | 'carnival' | 'later'): HTMLElement => {
    const s = el('span', `tw-exit${kind === 'later' ? ' later' : kind === 'carnival' ? ' fair' : ''}`);
    s.appendChild(el('span', 'tw-arrow', '→'));
    return s;
  };
  const sampleSvg = (inner: string, view = '-1 -1 2 2'): HTMLElement => {
    const s = el('span', 'tw-legend-svg');
    s.innerHTML = `<svg xmlns="${SVG_NS}" viewBox="${view}" width="22" height="22">${inner}</svg>`;
    return s;
  };

  function drawLegend(v: ReturnType<typeof townMap>, fest: TownFestivalMarks | null): void {
    const rows: HTMLLIElement[] = [
      legendRow(sampleDot('kind-stall'), 'Stall'),
      ...(eventStall ? [legendRow(sampleDot('kind-event'), eventStall.name)] : []),
      ...(v.canal ? [legendRow(sampleSvg('<rect x="-1" y="-.45" width="2" height=".9" fill="#0099db"/><rect x="-.35" y="-.7" width=".7" height="1.4" fill="#c0cbdc" stroke="#3e2731" stroke-width=".12"/>'), 'Canal and bridge')] : []),
      legendRow(sampleSvg(`<rect x="-.9" y="-.7" width="1.8" height="1.4" fill="#a22633" stroke="#3e2731" stroke-width=".12"/><path d="M-.9,0 H.9" stroke="#3e2731" stroke-width=".12"/>`), 'House (hold for its name)'),
      legendRow(sampleDot('kind-tavern'), 'Door you can walk in'),
      legendRow(el('span', 'tw-here still'), 'You'),
    ];
    for (const r of exitLegend(v.exits)) rows.push(legendRow(sampleArrow(r.kind), r.word));
    const sign = v.buildings.find((b) => b.sign)?.sign;
    if (sign) rows.push(legendRow(sampleSvg(`<circle r=".95" fill="${INK}" stroke="#ead4aa" stroke-width=".14"/>${SIGN_ART[sign]}`, '-1.1 -1.1 2.2 2.2'), 'House with a trade sign'));
    if (fest?.tree) rows.push(legendRow(sampleSvg(pineArt(fest, 0, 0), '-1.5 -3.2 3 3.4'), `${fest.name}: the dressed pine`));
    else if (fest) rows.push(legendRow(sampleSvg('<circle r=".5" fill="#ffffff" stroke="#8b9bb4" stroke-width=".15"/>'), fest.name));
    legendList.replaceChildren(...rows);
    // TM-PHONE declutter: folded at first on every screen (the board gets the room); after that the player's own choice stays.
    if (!legendSet) {
      legendSet = true;
      legend.open = false;
    }
  }

  function draw(): void {
    const current = ++visit;
    task.textContent = '';
    void h.beachSeen().then(seen => {
      if (current !== visit) return;
      const weekly = weeklyBeachOffer(seen, Date.now());
      task.textContent = weekly && !weekly.claimed ? 'Weekly swap' : tasks[stormBottleProgress(seen)];
    }).catch(() => { /* Keep the route available if the player snapshot is unavailable. */ });
    const fair = h.carnival?.() === true;
    const park = h.park?.() === true;
    eventStall = squareFestival()?.stall ?? null;
    const v = townMap(fair, park, eventStall);
    aspect = v.w > 0 && v.h > 0 ? v.w / v.h : 4 / 3;
    cols = v.w > 0 ? v.w : cols;
    stallCount = v.pins.filter((p) => p.kind === 'stall').length;
    zoom = 0;
    centreMe = true;
    const fest = townFestivalMarks(squareFestival());
    exits = townExits(v.exits, fair, park);
    const me = townHere(h.me());
    here.style.left = `${me.x}%`;
    here.style.top = `${me.y}%`;
    hideTip();
    pinEls = v.pins.map(pinButton);
    exitEls = exits.map(exitButton);
    const at = h.me();
    list.replaceChildren(...townRows({ col: at.x / BUILD_CELL, row: at.y / BUILD_CELL }, v.pins, exits).map(listRow));
    list.scrollTop = 0;
    board.classList.toggle('festival', fest !== null);
    board.classList.toggle('snow', fest?.snow === true);
    // Order = who wins a shared spot: houses under everything, then the arrows, the pins, the words, the avatar's dot, the tooltip.
    stage.replaceChildren(townArt(v, fest), ...v.buildings.filter((b) => !b.tavern).map(houseButton), ...exitEls, ...pinEls, labels, here, tip, ruler);
    note.textContent = fest ? `${fest.name} is on. Tap a stall or a door to walk there.` : 'Tap a stall or a door to walk there.';
    drawLegend(v, fest);
    sheetTabs.button('world')?.classList.toggle('g2-hl', guidePin() !== null && guidePin() !== 'tavern');
    sizeStage();
    // The panel may only get its size after this call: size and place again on the next frame.
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => sizeStage());
  }

  h.panels.add('townMap', shell.el, draw);
  return {
    el: shell.el,
    open() {
      h.panels.show('townMap');
    },
  };
}
