// THE TILE HUB PATTERN (UI-HUB, owner 4 Dec; docs/UI-REFERENCE.md "Tile hub"): the DOM parts of a hub of big picture tiles with
// sub-pages and a bottom info bar. No game rules and no data here: a panel (ui/shopHubPanel.ts is the first) decides what a tile
// opens. Look: ui/hubTiles.css.
//   hubGrid()          the tile grid (2 per row on a phone; data-cols 2 / 3 / 4 set by fitHubColumns)
//   hubTile(opts)      one tile: a tinted picture card (1 to 3 existing icons), the name as a pill on the card's lower edge, a small
//                      line (count or price); optional NEW corner ribbon and a round corner button ('?')
//   hubCrumbs(...)     the Back chip + the path ("Catalog > Furniture > Seats"); every earlier step is a button
//   hubInfoBar()       the bar at the foot: picture, name, one line, a meta row (price, owned), Back and the one action
import { el } from './dom.ts';
import './hubTiles.css';

export interface HubPicture {
  url: string;
  /** icon = a 32 px item icon (shown at whole multiples); cover = a tall pack cover; swatch = a floor or wall texture; glyph = a UI mark. */
  shape: 'icon' | 'cover' | 'swatch' | 'glyph';
}

export interface HubTileOptions {
  name: string;
  /** The small line under the name: plain text ('7 things') or a node (a price pill). */
  sub?: string | HTMLElement;
  /** 1 to 3 pictures: the first is the big one. */
  pictures: readonly HubPicture[];
  /** A css key: hubTiles.css .hub-tint-<key>. */
  tint: string;
  /** The ONE tile with the candle frame (it spans the row). */
  accent?: boolean;
  /** A short second line (the accent tile shows it; others only read it out). */
  line?: string;
  /** A diagonal NEW corner ribbon (a category that got new things; a marker only). */
  isNew?: boolean;
  /** A small round corner button on the tile (the '?' of a pack: what is inside and the odds). */
  corner?: { mark: string; label: string; run(): void };
  onPick(): void;
}

export function hubGrid(): HTMLElement {
  const g = el('div', 'hub-grid');
  g.dataset.cols = '2';
  return g;
}

function picture(p: HubPicture, cls: string): HTMLImageElement {
  const img = el('img', `${cls} hub-pic-${p.shape}`);
  img.src = p.url;
  img.alt = '';
  img.draggable = false;
  return img;
}

export function hubTile(o: HubTileOptions): HTMLElement {
  const b = el('button', `hub-tile${o.accent ? ' hub-accent' : ''}`);
  b.type = 'button';
  const art = el('span', `hub-art hub-tint-${o.tint}`);
  art.dataset.n = String(Math.min(3, o.pictures.length));
  const [hero, ...rest] = o.pictures;
  if (hero) art.appendChild(picture(hero, 'hub-art-hero'));
  if (rest.length > 0) {
    const side = el('span', 'hub-art-side');
    for (const p of rest.slice(0, 2)) side.appendChild(picture(p, 'hub-art-small'));
    art.appendChild(side);
  }
  const words = el('span', 'hub-words');
  words.appendChild(el('span', 'hub-name', o.name));
  if (o.accent && o.line) words.appendChild(el('span', 'hub-line', o.line));
  if (typeof o.sub === 'string') {
    if (o.sub !== '') words.appendChild(el('span', 'hub-sub', o.sub));
  } else if (o.sub) {
    o.sub.classList.add('hub-sub');
    words.appendChild(o.sub);
  }
  b.append(art, words);
  b.setAttribute('aria-label', [o.name, typeof o.sub === 'string' ? o.sub : (o.sub?.textContent ?? ''), o.line ?? ''].filter((t) => t !== '').join(', '));
  if (o.isNew) {
    b.classList.add('hub-new');
    b.appendChild(el('span', 'hub-ribbon', 'New'));
    b.setAttribute('aria-label', `${b.getAttribute('aria-label')}, new`);
  }
  b.addEventListener('click', o.onPick);
  if (!o.corner) return b;
  // A button may not sit inside a button: the corner button is a sibling laid over the tile's corner.
  const wrap = el('span', 'hub-tile-wrap');
  const c = el('button', 'hub-corner', o.corner.mark);
  c.type = 'button';
  c.title = o.corner.label;
  c.setAttribute('aria-label', o.corner.label);
  c.addEventListener('click', o.corner.run);
  wrap.append(b, c);
  return wrap;
}

/** Sets data-cols on the grids inside `host` from its width, now and whenever it changes. `cols` = the pure rule (shared hubColumns). */
export function fitHubColumns(host: HTMLElement, cols: (widthPx: number) => number): () => void {
  const fit = (): void => {
    const w = host.clientWidth;
    if (w <= 0) return;
    const n = String(cols(w));
    for (const g of host.querySelectorAll<HTMLElement>('.hub-grid, .hub-cards')) g.dataset.cols = n;
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(host);
  return fit;
}

/** The Back chip and the path. `steps` = root first; the last one is where you are (plain text), the others go there on a tap. */
export function hubCrumbs(steps: readonly { name: string; go(): void }[], back: () => void): HTMLElement {
  const row = el('div', 'hub-crumbs');
  const b = el('button', 'hub-back');
  b.type = 'button';
  b.setAttribute('aria-label', 'Back');
  b.title = 'Back (Esc)';
  b.append(el('span', 'hub-back-mark'), el('span', 'hub-back-word', 'Back'));
  b.addEventListener('click', back);
  const path = el('div', 'hub-path');
  path.setAttribute('aria-label', steps.map((s) => s.name).join(', then '));
  steps.forEach((s, i) => {
    const last = i === steps.length - 1;
    if (i > 0) path.appendChild(el('span', 'hub-path-sep'));
    if (last) path.appendChild(el('span', 'hub-path-here', s.name));
    else {
      const step = el('button', 'hub-path-step', s.name);
      step.type = 'button';
      step.addEventListener('click', s.go);
      path.appendChild(step);
    }
  });
  row.append(b, path);
  return row;
}

export interface HubInfo {
  picture?: HubPicture | null;
  /** The name; pass a node for a name in its rank colour. */
  name: string | HTMLElement;
  /** ONE line that explains the thing. */
  line: string;
  /** Small nodes under the line (a price pill, 'Own 2'). */
  meta?: readonly HTMLElement[];
  /** Back = one level up (absent = no Back button: the hub's first page). */
  back?: (() => void) | null;
  /** The one action (Buy). `off` = shown greyed out with this label. */
  action?: { label: string; run(): void; off?: boolean } | null;
  /** A quiet second choice between Back and the action ('Try it on'). */
  second?: { label: string; run(): void } | null;
}

export interface HubInfoBar {
  readonly el: HTMLElement;
  set(info: HubInfo): void;
}

export function hubInfoBar(): HubInfoBar {
  const bar = el('div', 'hub-info');
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  return {
    el: bar,
    set(info) {
      const well = el('span', 'hub-info-pic');
      if (info.picture) well.appendChild(picture(info.picture, 'hub-info-img'));
      else well.classList.add('empty');
      const words = el('div', 'hub-info-words');
      const name = typeof info.name === 'string' ? el('span', 'hub-info-name', info.name) : info.name;
      name.classList.add('hub-info-name');
      words.append(name, el('span', 'hub-info-line', info.line));
      if (info.meta && info.meta.length > 0) {
        const meta = el('span', 'hub-info-meta');
        meta.append(...info.meta);
        words.appendChild(meta);
      }
      const acts = el('div', 'hub-info-acts');
      if (info.back) {
        const back = el('button', 'btn hub-info-back', 'Back');
        back.type = 'button';
        back.addEventListener('click', info.back);
        acts.appendChild(back);
      }
      if (info.second) {
        const second = el('button', 'btn hub-info-second', info.second.label);
        second.type = 'button';
        second.addEventListener('click', info.second.run);
        acts.appendChild(second);
      }
      if (info.action) {
        const act = el('button', 'btn primary hub-info-act', info.action.label);
        act.type = 'button';
        act.disabled = info.action.off === true;
        act.addEventListener('click', info.action.run);
        acts.appendChild(act);
      }
      bar.classList.toggle('no-acts', acts.childElementCount === 0);
      bar.replaceChildren(well, words, acts);
    },
  };
}
