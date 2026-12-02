// CS1 THE STALL PANEL (docs/PLAN-CASTLE-SQUARE.md 1.3): one Lantern Dark side panel (panelShell, one panel at a time) for whichever stall
// you talked to: the sign as the title, the seller's portrait, name and line, the purse, the FRONT TABLE (the first goods) and EVERYTHING
// (the full list, with a name search); CS2: the front table rotates weekly and names next week's. Every card buys through the catalog's own buy flow (confirm first, then one GameAPI call: the same
// prices and ledger reasons). Cards are the catalog's shop-card look; 44 px targets. No rules here.
import type { StallId, StallRow, StallView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { gemImg, panelShell, priceTag } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rankName, setRank } from '../../ui/rank.ts';
import { thumbOfLook } from '../charMaker/thumbs3d.ts';
import { roleLook } from '../people/roles3d.ts';
import './stallPanel3d.css';

/** The buys a stall row can use (the catalog's own flows: confirm, then one GameAPI call). */
export interface StallBuys {
  buyItem(typeId: string): Promise<void>;
  buySeeds(seed: string): Promise<void>;
}

export interface StallPanelHooks {
  ui: HTMLElement;
  panels: Panels;
  buys: StallBuys;
  /** The stall as the GameAPI sees it now (getSquare). */
  stall(id: StallId): Promise<StallView | null>;
  gems(): number;
}

export interface StallPanel {
  open(id: StallId): Promise<void>;
  readonly el: HTMLElement;
}

const iconOf = (r: StallRow): string => (r.kind === 'furniture' ? furnitureIconUrl(r.id) : materialIconUrl(r.id as never));

export function createStallPanel(h: StallPanelHooks): StallPanel {
  const shell = panelShell(h.ui, 'stall-panel', 'Stall');
  let current: StallId | null = null;
  let query = '';

  function card(r: StallRow, gems: number): HTMLElement {
    const short = !r.have && gems < r.price;
    const c = el('button', `shop-card${r.have ? ' owned' : short ? ' poor' : ''}`);
    c.type = 'button';
    setRank(c, r.id, r.rank);
    const icon = el('img', 'shop-card-icon');
    icon.src = iconOf(r);
    icon.alt = '';
    icon.draggable = false;
    c.append(icon, rankName('span', 'shop-card-name', r.name, r.id), r.have ? el('span', 'shop-card-owned', 'Owned') : priceTag(r.price, gems));
    if (short) c.appendChild(el('span', 'shop-card-short', `Need ${r.price - gems} more`));
    if (r.owned > 0 && !r.have) c.appendChild(el('span', 'shop-card-own', `Own ${r.owned}`));
    if (!r.have) c.appendChild(el('span', 'shop-card-buy', short ? 'Too dear' : 'Buy'));
    c.setAttribute('aria-label', r.have ? `${r.name}, owned` : `${r.name}, ${r.price} ${moneyWords()}`);
    c.disabled = r.have;
    c.addEventListener('click', () => void buy(r));
    return c;
  }

  async function buy(r: StallRow): Promise<void> {
    if (r.kind === 'seeds') await h.buys.buySeeds(r.id);
    else if (r.kind === 'furniture') await h.buys.buyItem(r.id);
    else return;
    // The panel may have been closed by the buy flow (first piece -> placing); else redraw the prices and counts.
    if (current && h.panels.open === 'stall') await draw();
  }

  async function draw(): Promise<void> {
    if (!current) return;
    const v = await h.stall(current);
    if (!v) return;
    const gems = h.gems();
    shell.title.textContent = v.sign;
    const head = el('div', 'stall-head');
    const portrait = el('img', 'stall-portrait');
    portrait.alt = '';
    portrait.draggable = false;
    try {
      portrait.src = thumbOfLook(roleLook(v.seller.role), 'head');
    } catch {
      portrait.hidden = true;
    }
    const who = el('div', 'stall-who');
    who.append(el('span', 'stall-seller', v.seller.name), el('q', 'stall-line', v.seller.line));
    head.append(portrait, who);
    const purse = el('div', 'purse-strip');
    purse.append(el('span', 'purse-label', 'Your purse'), gemImg(), el('span', 'purse-amount', String(gems)));

    const front = el('div', 'card-grid stall-front');
    for (const r of v.front) front.appendChild(card(r, gems));
    const search = el('input', 'stall-search') as HTMLInputElement;
    search.type = 'search';
    search.placeholder = 'Search this stall';
    search.setAttribute('aria-label', `Search ${v.sign}`);
    search.autocomplete = 'off';
    search.value = query;
    search.addEventListener('keydown', (e) => e.stopPropagation());
    const all = el('div', 'card-grid stall-all');
    const empty = el('p', 'stall-empty', 'Nothing here by that name.');
    const fill = (): void => {
      const q = query.trim().toLowerCase();
      const rows = v.rows.filter((r) => q === '' || r.name.toLowerCase().includes(q));
      all.replaceChildren(...rows.map((r) => card(r, gems)));
      empty.hidden = rows.length > 0;
    };
    search.addEventListener('input', () => {
      query = search.value;
      fill();
    });
    fill();
    const note = el('p', 'panel-info stall-note', v.id === 'seed_barrow' ? 'Plant seeds in soil and punch them when grown. Prices are the same for everyone.' : 'Goes into your bag. Place it from Build mode at home. Prices are the same for everyone.');
    // A short list (the seed barrow) is all front table: then only Everything shows (no list twice).
    // CS2 (owner CQ3): the front table is a weekly spotlight, the same for everyone; next week's is named so nothing is a surprise.
    const nextNames = v.next.filter((r) => !v.front.some((f) => f.id === r.id)).map((r) => r.name);
    const nextLine = nextNames.length > 0 ? [el('p', 'stall-next', `Next week on the front table: ${nextNames.join(', ')}.`)] : [];
    const spotlight = v.rows.length > v.front.length ? [el('h3', 'stall-sub', 'On the front table this week'), front, ...nextLine] : [];
    shell.body.replaceChildren(head, purse, ...spotlight, el('h3', 'stall-sub', `Everything (${v.rows.length})`), search, all, empty, note);
  }

  h.panels.add('stall', shell.el, undefined, () => {
    current = null;
    query = '';
  });

  return {
    el: shell.el,
    async open(id) {
      current = id;
      query = '';
      shell.body.replaceChildren();
      h.panels.show('stall');
      await draw();
    },
  };
}
