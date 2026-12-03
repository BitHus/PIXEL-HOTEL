// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the parchment TOWN MAP of the castle square. On the square the Worlds button opens this panel
// instead of the Travel map (square/worldsRoute.ts): an inline-SVG town (walls, streets, the ring road, the fountain plaza, the house
// blocks with their roofs, the stall rows), one pin per stall plus the fountain, the notice board, your tavern and the Grand Hotel, a
// 'You are here' dot, and an arrow at each town exit (south = the Travel map, north = the Grand Hotel, west / east = roads for later).
// A tap on a pin walks there (a stall: walk + talk; the tavern / hotel pin walks onto that door). The layout is the pure shared townMap();
// Lantern Dark family, parchment board, every target at least 44 px. No rules here.
import { townHere, townMap, townPct, type Point, type TownExit, type TownPin } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { guidePin } from '../game/guidePin.ts';
import './townMap3d.css';

export interface TownMapHooks {
  ui: HTMLElement;
  panels: Panels;
  /** Where the avatar stands now (room px). */
  me(): Point;
  /** A tap on a pin: walk there (the panel closes first). */
  goPin(pin: TownPin): void;
  /** A tap on an open exit arrow (north = the Grand Hotel door, south = the arch). */
  goExit(id: TownExit['id']): void;
  /** The Travel map (the button under the board). */
  travel(): void;
}

export interface TownMap3d {
  readonly el: HTMLElement;
  open(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ROOF: Record<string, string> = { crimson: '#a22633', red: '#e43b44' };

/** The town drawn on parchment, in cell units (viewBox = the town in cells, so the pins' percent positions line up). */
function townArt(): SVGSVGElement {
  const v = townMap();
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${v.w} ${v.h}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'tw-art');
  svg.setAttribute('aria-hidden', 'true');
  const rect = (c: number, r: number, w: number, h: number, fill: string, extra = ''): string => `<rect x="${c}" y="${r}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const parts: string[] = [];
  // Roads (cobble lanes) and the plaza.
  for (const x of v.roads) parts.push(rect(x.c, x.r, x.w, x.h, '#c28569', 'opacity=".55"'));
  parts.push(`<circle cx="${v.plaza.col}" cy="${v.plaza.row}" r="${v.plaza.r}" fill="#c28569" opacity=".55"/>`);
  if (v.fountain) {
    const f = v.fountain;
    parts.push(`<circle cx="${f.c + f.w / 2}" cy="${f.r + f.h / 2}" r="${f.w / 2}" fill="#8b9bb4" stroke="#3e2731" stroke-width=".25"/>`);
    parts.push(`<circle cx="${f.c + f.w / 2}" cy="${f.r + f.h / 2}" r="${f.w / 2 - 0.6}" fill="#2ce8f5" opacity=".6"/>`);
  }
  // Houses: a wall block with a roof band; your tavern a little warmer.
  for (const b of v.buildings) {
    const x = b.rect;
    parts.push(rect(x.c + 0.1, x.r + 0.1, x.w - 0.2, x.h - 0.2, b.tavern ? '#e8b796' : '#ead4aa', 'stroke="#3e2731" stroke-width=".2"'));
    parts.push(rect(x.c + 0.1, x.r + 0.1, x.w - 0.2, x.h * 0.55, ROOF[b.roof] ?? '#a22633', 'opacity=".85"'));
  }
  // Stalls: small striped awnings.
  for (const s of v.stalls) parts.push(rect(s.rect.c + 0.15, s.rect.r + 0.15, s.rect.w - 0.3, s.rect.h - 0.3, '#feae34', 'stroke="#3e2731" stroke-width=".2" opacity=".9"'));
  // Walls: the castle wall on top, the battlement wall at the bottom (gap at the arch), the low side walls (gaps at the roads).
  const wall = '#5a6988';
  parts.push(rect(0, -0.2, v.w, 0.7, wall));
  const south = v.exits.find((e) => e.id === 'south');
  const gap = south ? [south.col - 1.2, south.col + 1.2] : [v.w / 2, v.w / 2];
  parts.push(rect(0, v.h - 0.5, gap[0]!, 0.7, wall), rect(gap[1]!, v.h - 0.5, v.w - gap[1]!, 0.7, wall));
  for (let x = 0.4; x < v.w; x += 1.6) if (x < gap[0]! - 0.6 || x > gap[1]!) parts.push(rect(x, v.h - 0.95, 0.8, 0.5, wall));
  for (const e of v.exits.filter((x) => x.dir === 'left' || x.dir === 'right')) {
    const x = e.dir === 'left' ? 0 : v.w - 0.5;
    parts.push(rect(x, 0, 0.5, e.row - 1.4, wall), rect(x, e.row + 1.4, 0.5, v.h - e.row - 1.4, wall));
  }
  svg.innerHTML = parts.join('');
  return svg;
}

const ARROW: Record<TownExit['dir'], string> = { up: '↑', down: '↓', left: '←', right: '→' };

export function createTownMap3d(h: TownMapHooks): TownMap3d {
  const shell = panelShell(h.ui, 'town-map', 'Town map');
  const board = el('div', 'tw-board');
  const here = el('span', 'tw-here');
  here.setAttribute('aria-label', 'You are here');
  const hereLabel = el('span', 'tw-here-label', 'You are here');
  here.appendChild(hereLabel);
  const travel = el('button', 'btn tw-travel', 'Travel map');
  travel.type = 'button';
  travel.addEventListener('click', () => h.travel());
  const note = el('p', 'tw-note', 'Tap a stall or a door to walk there.');
  shell.body.append(board, note, travel);

  const pinButton = (p: TownPin): HTMLButtonElement => {
    const at = townPct(p.col, p.row);
    const b = el('button', `tw-pin pin-${p.id} kind-${p.kind}`);
    b.type = 'button';
    b.style.left = `${at.x}%`;
    b.style.top = `${at.y}%`;
    const dot = el('span', 'tw-dot');
    dot.setAttribute('aria-hidden', 'true');
    b.append(dot, el('span', 'tw-label', p.name));
    b.title = `${p.name}: ${p.sub}`;
    b.setAttribute('aria-label', `${p.name}. ${p.sub}`);
    if (p.id === 'tavern' && guidePin() === 'tavern') b.classList.add('g2-hl');
    b.addEventListener('click', () => h.goPin(p));
    return b;
  };

  const exitButton = (e: TownExit): HTMLButtonElement => {
    const at = townPct(e.col, e.row);
    const b = el('button', `tw-exit exit-${e.id} dir-${e.dir}${e.open ? '' : ' later'}`);
    b.type = 'button';
    b.style.left = `${at.x}%`;
    b.style.top = `${at.y}%`;
    b.append(el('span', 'tw-arrow', ARROW[e.dir]), el('span', 'tw-exit-label', e.open ? e.label : `${e.label} (later)`));
    b.disabled = !e.open;
    b.setAttribute('aria-label', e.open ? e.label : `${e.label}: a road for later`);
    b.addEventListener('click', () => h.goExit(e.id));
    return b;
  };

  function draw(): void {
    const v = townMap();
    const me = townHere(h.me());
    here.style.left = `${me.x}%`;
    here.style.top = `${me.y}%`;
    // Pin labels: stalls show their sign only on wider boards (CSS), the big places always.
    board.replaceChildren(townArt(), ...v.exits.map(exitButton), ...v.pins.map(pinButton), here);
    travel.classList.toggle('g2-hl', guidePin() !== null && guidePin() !== 'tavern');
  }

  h.panels.add('townMap', shell.el, draw);
  return {
    el: shell.el,
    open() {
      h.panels.show('townMap');
    },
  };
}
