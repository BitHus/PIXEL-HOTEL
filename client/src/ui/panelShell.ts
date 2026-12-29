// The parts every side panel is built from (UI polish step, docs/UI-REFERENCE.md section 3):
//   .panel            the place (left of the button column, ends above the hotbar)
//     .panel-tabs     small icon tabs sitting on the frame's top edge (empty = hidden)
//     .ui-panel       the dark night panel: a title plate and the scrolling body
//     .panel-strip    a slim strip at the foot INSIDE the frame for secondary actions (empty = hidden)
// tabBar fills .panel-tabs: the open tab is raised, warm orange and shows its name.

import { insideHidden } from './lazyDraw.ts';
import { el } from './dom.ts';
import { scrollFade } from './scrollFade.ts';
import { pixelIcon, pixelIconUrl, type IconName } from './pixelIcons.ts';
import { tabIcon } from './tabIcons.ts';

export interface PanelShell {
  /** The whole panel (give this to Panels.add). */
  readonly el: HTMLElement;
  readonly tabs: HTMLElement;
  readonly frame: HTMLElement;
  readonly title: HTMLElement;
  readonly body: HTMLElement;
  readonly strip: HTMLElement;
}

export function panelShell(parent: HTMLElement, cls: string, title = ''): PanelShell {
  const root = el('div', `panel ${cls}`.trim());
  const tabs = el('div', 'panel-tabs');
  const frame = el('div', 'ui-panel panel-frame');
  const head = el('h2', 'panel-title plate', title);
  const body = el('div', 'panel-body');
  scrollFade(body);
  const strip = el('div', 'panel-strip');
  frame.append(head, body);
  frame.append(strip);
  root.append(tabs, frame);
  parent.appendChild(root);
  return { el: root, tabs, frame, title: head, body, strip };
}

/** Puts icon tabs in `host`; returns the function that marks the open one. */
export function tabBar<T extends string>(host: HTMLElement, defs: readonly (readonly [T, IconName, string, item?: string])[], onPick: (id: T) => void): (id: T) => void {
  const buttons = defs.map(([id, icon, label, item]) => {
    const b = el('button', 'btn tab-btn');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(tabIcon(icon, item), el('span', 'tab-name', label));
    b.addEventListener('click', () => onPick(id));
    host.appendChild(b);
    return [id, b] as const;
  });
  // A row wider than its panel scrolls sideways: the edge with more tabs behind it fades (.more-left / .more-right), an edge with
  // nothing behind it stays sharp, so a tab is never cut off by the frame without a hint (owner 4 Dec, Book "Furniture" clipped).
  const edges = (): void => {
    if (insideHidden(host)) return; // PERF 17 DEC: a hidden panel's tab row reads no layout (the ResizeObserver catches up on show)
    const over = host.scrollWidth - host.clientWidth;
    host.classList.toggle('more-left', over > 1 && host.scrollLeft > 1);
    host.classList.toggle('more-right', over > 1 && host.scrollLeft < over - 1);
  };
  host.addEventListener('scroll', edges, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(edges).observe(host);
  return (open) => {
    for (const [id, b] of buttons) {
      b.classList.toggle('on', id === open);
      // A tab row that scrolls (phone): bring the open tab into view, sideways only.
      if (id === open && !insideHidden(host) && host.scrollWidth > host.clientWidth) host.scrollLeft = Math.max(0, b.offsetLeft - (host.clientWidth - b.offsetWidth) / 2);
    }
    edges();
  };
}

/** A small framed icon box (a slot that is not a button) holding a picture or a pixel icon. */
export function iconBox(content: string | SVGSVGElement | HTMLElement, cls = ''): HTMLElement {
  const box = el('div', `slot ${cls}`.trim());
  if (typeof content === 'string') {
    const img = el('img', 'slot-icon');
    img.src = content;
    img.alt = '';
    img.draggable = false;
    box.appendChild(img);
  } else box.appendChild(content);
  return box;
}

/** Long help folded behind a small pixel "?" icon: tap it to read. Each text becomes one paragraph. */
export function helpFold(...texts: string[]): HTMLElement {
  const d = el('details', 'help-fold');
  const sum = el('summary', 'help-q');
  sum.setAttribute('aria-label', 'Help');
  sum.title = 'Help';
  sum.append(pixelIcon('help'));
  d.append(sum, ...texts.map((t) => el('div', 'panel-info help-text', t)));
  return d;
}

/** Why a button is greyed out, in one short line under it. */
export function reasonLine(text: string): HTMLElement {
  return el('div', 'recipe-reason', text);
}

/** A price with the gem icon (or the coin for 'gold'); red when `gold` (what the player has) is too little. */
// ECON-1: everyday prices are gems (the default); 'gold' is the rare trade money.
export function priceTag(price: number, gold?: number, currency: 'gold' | 'gems' = 'gems', icon: 'gem-small' | 'payGem' = 'gem-small'): HTMLElement {
  const p = el('span', `catalog-price${gold !== undefined && gold < price ? ' price-short' : ''}`);
  p.append(currency === 'gems' ? gemImg(icon) : pixelIcon('coin'), el('span', '', String(price)));
  return p;
}

// ---------- FIXLIST O19 (owner 3 Dec): THE HEADER PURSE ----------
// On a phone a side panel covers the top HUD row (chip, OPEN sign, gem pill, Menu): money panels (Catalog, stalls, Workshop, Skills,
// Gold exchange) keep the gems in sight with a small gem pill in their header, left of the close disc. It mirrors the HUD gem pill's
// number (that pill stays in the DOM, only hidden), so no panel needs a new hook; no HUD pill (the 2D game) = the purse stays hidden.
// CSS: three/game/progress3d.css (O19 block); shown on phones only (the desktop HUD stays visible next to the centred panel).

/** Where the purse reads its number: the HUD gem pill (three/core/hud.ts). */
export const PURSE_SOURCE = '#ui .hud3d-gems .hud3d-pill-n';

/** A small gem pill (gem-small + number) for a panel header; `frame` = the .panel-frame that also holds the close disc. */
export function panelPurse(frame: HTMLElement): HTMLElement {
  const purse = el('div', 'panel-purse');
  purse.setAttribute('aria-label', 'Your gems');
  purse.hidden = true;
  purse.append(gemImg(frame.closest('.shop3d') ? 'payGem' : 'gem-small'), el('span', 'panel-purse-n'));
  frame.insertBefore(purse, frame.querySelector('.panel-body'));
  return purse;
}

/** The text a purse shows for the HUD pill's text: digits only (a pill shows e.g. "1,250"); null = nothing to show. */
export function purseText(source: string | null | undefined): string | null {
  const t = (source ?? '').trim();
  return /\d/.test(t) ? t : null;
}

let purseWatch: MutationObserver | null = null;
let purseWatched: HTMLElement | null = null;

/** Copies the HUD gem number into every header purse and keeps doing so while it changes (one observer for all). */
export function syncPurses(root: ParentNode = document): void {
  const src = root.querySelector<HTMLElement>(PURSE_SOURCE);
  const text = purseText(src?.textContent);
  for (const p of root.querySelectorAll<HTMLElement>('.panel-purse')) {
    p.hidden = text === null;
    const n = p.querySelector('.panel-purse-n');
    if (n && text !== null && n.textContent !== text) n.textContent = text;
  }
  if (src && src !== purseWatched && typeof MutationObserver === 'function') {
    purseWatch?.disconnect();
    purseWatch = new MutationObserver(() => syncPurses(root));
    purseWatch.observe(src, { characterData: true, childList: true, subtree: true });
    purseWatched = src;
  }
}

/** The small gem picture (the second currency) next to a gem price. */
export function gemImg(icon: 'gem-small' | 'payGem' = 'gem-small'): HTMLElement {
  const img = el('img', 'gem-img');
  img.src = pixelIconUrl(icon);
  img.alt = 'gems';
  img.draggable = false;
  return img;
}
