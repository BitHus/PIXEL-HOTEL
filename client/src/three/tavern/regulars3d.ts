// G4 REGULARS (3D): a name tag with a small crown over every regular in the tavern (HTML over the world, placed each frame, taps go through),
// a toast when a regular walks in (first meeting or a return), and the "Regulars" fold in the bar's Menu panel (who you met, what they love,
// whether it is on the menu now). No rules here: guests carry Guest.regular, visits are Player.seen (shared/src/regulars.ts).
import { placedMarkOf } from '../core/worldMarkStore.ts';
import { ORDERS_LEARN_RENOWN } from '../../ui/ordersStripLogic.ts';
import { MARK, markThing } from '../core/worldMarks.ts';
import type * as THREE from 'three';
import { regularOf, regularRows, regularVisits } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import { regularArrivalText, regularRowText, regularsFoldTitle, regularTagText } from './regularsText.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Regulars3dHooks {
  store: TavernStore;
  toast: Toast;
  /** Screen spot (CSS px) of a world point. */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** A guest's head (world units), null when not drawn. */
  headOf(id: number): THREE.Vector3 | null;
  /** The ids guests can order now (menu rows on and in stock). */
  menuIds(): string[];
}

/** A tiny pixel crown (inline SVG, 7 x 5 px art, crisp), so no font glyph is needed. Class hooks for the artist: regular-tag, regular-crown, regular-name. */
function crown(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 7 5');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', 'regular-crown');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'width:14px;height:10px;margin-right:3px;vertical-align:-1px';
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M0 0h1v1h1v1h1V0h1v2h1V1h1V0h1v5H0z');
  path.setAttribute('fill', '#feae34');
  svg.append(path);
  return svg;
}

/** The gap between an order mark and the name above it (CSS px). */
const NAME_OVER_MARK_PX = 3;
const TAG_CSS = 'position:absolute;transform:translate(-50%,-100%);white-space:nowrap;font:inherit;font-size:11px;line-height:1;padding:2px 5px;border-radius:6px;background:rgba(24,20,37,0.78);color:#feae34;pointer-events:none';

export function setupRegulars3d(ui: HTMLElement, h: Regulars3dHooks) {
  const layer = el('div', 'regular-tags');
  layer.style.cssText = 'position:absolute;inset:0;z-index:12;pointer-events:none;overflow:hidden';
  ui.append(layer);
  const tags = new Map<number, HTMLElement>();
  /** Guest ids already greeted with a toast this session (one toast per visit). */
  const greeted = new Set<number>();
  let first = true;

  const sync = (): void => {
    const here = h.store.view.guests.filter((g) => g.regular && g.phase !== 'leave');
    const ids = new Set(here.map((g) => g.id));
    for (const [id, tag] of tags) {
      if (!ids.has(id)) {
        tag.remove();
        tags.delete(id);
      }
    }
    for (const g of here) {
      const r = regularOf(g.regular);
      if (!r) continue;
      if (!tags.has(g.id)) {
        const tag = el('div', 'regular-tag');
        tag.style.cssText = TAG_CSS;
        tag.append(crown(), el('span', 'regular-name', regularTagText(r)));
        tags.set(g.id, tag);
        layer.append(tag);
      }
      // The toast once per visit; regulars already inside when the tavern view first loads (a reload) are not announced.
      if (!greeted.has(g.id)) {
        greeted.add(g.id);
        // CR8 (cold reader 8 Dec: "Hob Wicket is back" on the very first day): no regular toasts while the tavern is new (first minutes focus).
        if (!first && h.store.view.renown.renown >= ORDERS_LEARN_RENOWN) h.toast(regularArrivalText(r, regularVisits(h.store.player.seen, r.id)));
      }
    }
    first = false;
  };
  h.store.onChange(sync);
  sync();

  /** The "Regulars" fold in the bar's Menu panel (menuGroups3d puts it after the renown row). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let fold = panel.querySelector<HTMLDetailsElement>('details.regulars-fold');
    if (!fold) {
      fold = document.createElement('details');
      fold.className = 'menu-fold regulars-fold';
      fold.append(document.createElement('summary'), el('div', 'regulars-list'));
      list.parentElement.insertBefore(fold, list);
    }
    const rows = regularRows(h.store.player.seen, h.menuIds());
    fold.querySelector('summary')!.textContent = regularsFoldTitle(rows);
    fold.querySelector('.regulars-list')!.replaceChildren(...rows.map((r) => el('div', `catalog-sub regular-row${r.met ? '' : ' unmet'}${r.favOnMenu ? ' on-menu' : ''}`, regularRowText(r))));
  };

  return {
    decorateMenu,
    /** Every frame: the tags follow the heads. */
    update(): void {
      for (const [id, tag] of tags) {
        const head = h.headOf(id);
        if (!head) {
          tag.style.display = 'none';
          continue;
        }
        head.y += 0.35;
        const p = h.toScreen(head);
        // WORLD MARKS (4 Dec): a guest's order mark hangs over the same head: the name sits just above it, never on it.
        const mark = placedMarkOf(markThing('guest', id));
        const y = mark ? Math.min(p.y, mark.y - MARK.order / 2 - NAME_OVER_MARK_PX) : p.y;
        tag.style.display = '';
        tag.style.left = `${Math.round(mark ? mark.x : p.x)}px`;
        tag.style.top = `${Math.round(y)}px`;
      }
    },
  };
}
