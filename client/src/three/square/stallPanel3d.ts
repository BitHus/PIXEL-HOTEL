// CS1 THE STALL PANEL (docs/PLAN-CASTLE-SQUARE.md 1.3): one Lantern Dark side panel (panelShell, one panel at a time) for whichever stall
// you talked to: the sign as the title, the seller's portrait, name and line, the purse, the FRONT TABLE (the first goods) and the rest
// (with a name search over everything); CS2: the front table rotates weekly and names next week's. Every card buys through the catalog's own buy flow (confirm first, then one GameAPI call: the same
// prices and ledger reasons). Cards are the catalog's shop-card look; 44 px targets. No rules here.
// CS3 (RESEARCH-NEXT-BUILDS-3DEC Q4): a stall with FIXED rows shows "Always here" + ONE "This week" row (next week named) + "Also here" (the
// rest, so everything stays for sale); every kind buys through its catalog flow (blocks, styles, hats, the potion); The Square Anvil opens the
// Forge tab of the Workshop and names the crypt key; The Parcel Counter shows the clothes pack cards WITH the odds before buying; R21-PACK-1: block and seed packs sit at the mason and the seed barrow (packSection).
// The soft day cap (stallCap.ts) shows a number only from SQUARE_CAP_SHOW_AT down; at 0 the card says "Back tomorrow".
// CS4: a stall's buys may go through GameAPI.buyAtStall (hooks.buysAt). CS5 THE ODD SHELF: Pim's fixed claw cabinet + this week's shelf of
// other stalls' goods (each card names its home stall; normal prices) + next week's names.
// THE SHELF (Bouwlijst 54, 23 Dec): the goods stand on planks, three pictures wide on a phone, price on the plank's edge; every ware and every
// sentence once. What a thing does, where it goes and what you have is on the card that asks before every buy.
import { DUNGEON_KEY_COST, getStall, isPaletteName, PACK_TYPES, paletteColor, SQUARE_CAP_SHOW_AT, stallWares, type OddRow, type PackType, type StageId, type StallId, type StallRow, type StallView, type StyleKind } from '@pixel-hotel/shared';
import { stylePreviewUrl } from '../../render/stylePaint.ts';
import { haveShort } from '../../ui/buyFacts.ts';
import { el, textButton } from '../../ui/dom.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl, potionIconUrl } from '../../ui/itemIcon.ts';
import { moneyText, moneyWords } from '../../ui/moneyWord.ts';
import { drawPacks, packCard, type PacksData } from '../../ui/packsView.ts';
import { packCoverUrl } from '../../ui/shopArt.ts';
import { panelShell, priceTag } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rankName, setRank } from '../../ui/rank.ts';
import { thumbOfLook } from '../charMaker/thumbs3d.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { cropBoxSection, type CropBoxHooks } from './cropBox3d.ts';
import { sellerLook } from './townDress3d.ts';
import { seedCountIncreased } from './seedReturn.ts';
import { stallSearch } from './stallSearch.ts';
import './stallPanel3d.css';

function shortfall(price: number, gems: number): string {
  return price > gems ? `Need ${moneyText(price - gems)} more` : '';
}

/** The buys a stall row can use (the catalog's own flows: confirm, then one GameAPI call). */
export interface StallBuys {
  buyItem(typeId: string): Promise<void>;
  buySeeds(seed: string): Promise<void>;
  /** CS3: the mason, the weaver, the smith's shelf, the parcel counter and the smith's Forge door. */
  buyBlock(id: string): Promise<void>;
  buyStyle(kind: StyleKind, id: string): Promise<void>;
  buyHat(id: string): Promise<void>;
  /** EI-R2: one more copy of a tailor piece (The Loose Thread). */
  buyClothes(id: string): Promise<void>;
  buyPotion(id: string): Promise<void>;
  openPack(pack: PackType): Promise<void>;
  openForge(): void;
}

export interface StallPanelHooks {
  ui: HTMLElement;
  panels: Panels;
  buys: StallBuys;
  /** CS4: the buys of ONE stall (through GameAPI.buyAtStall); without it every stall uses `buys`. */
  buysAt?(stall: StallId): StallBuys;
  /** The stall as the GameAPI sees it now (getSquare). */
  stall(id: StallId): Promise<StallView | null>;
  gems(): number;
  /** CS3: hats and clothes you have (the pack cards tick owned pieces). */
  wardrobe?(): Promise<{ unlocked: readonly string[]; spares: Readonly<Record<string, number>> }>;
  /** R21-GT-3: what stands in your rooms, by id (absent = only the bag counts). */
  placed?(): Promise<Record<string, number>>;
  /** FV13: The Seed Barrow's weekly crop box (absent = no box section). */
  cropBox?: CropBoxHooks;
  walkToTavernDoor?(seed: string): void;
}

export interface StallPanel {
  open(id: StallId, seed?: string): Promise<void>;
  readonly el: HTMLElement;
}

function iconOf(r: StallRow): string {
  switch (r.kind) {
    case 'furniture':
      return furnitureIconUrl(r.id);
    case 'hats':
    case 'clothes':
      return clothingIconUrl(r.id);
    case 'gear':
      return potionIconUrl(r.id as never);
    case 'packs':
      return packCoverUrl(r.id) ?? '';
    case 'styles': {
      const [kind, id] = r.id.split(':') as [StyleKind, string];
      return stylePreviewUrl(kind, id);
    }
    default:
      return materialIconUrl(r.id as never);
  }
}

/** What only this stall has to say, under its goods. Where a thing goes is on the card that asks (ui/buyFacts.ts `where`), so it is not said here too. */
const NOTE: Partial<Record<StallId, string>> = {
  hoop_stave: 'A prep table works when it stands against a stove.',
  parcel_counter: 'Block packs are at the mason, seed packs at the seed barrow. Paid only with gems earned in play.',
};

/** The goods of a stall that come with a later step of the ladder: its lock line closes the note while they wait. */
const LATER_GOODS: Partial<Record<StallId, readonly [StageId, string]>> = { odd_shelf: ['claw', 'The claw machine'], loose_thread: ['tailor', 'Clothes'] };

export function createStallPanel(h: StallPanelHooks): StallPanel {
  const shell = panelShell(h.ui, 'stall-panel', 'Stall');
  let current: StallId | null = null;
  let query = '';
  let openPackId: string | null = null; // R21-PACK-1: the pack row whose card (odds + Buy) is unfolded
  let visit = 0;
  let tailorVisit: number | undefined;
  let placed: Record<string, number> = {};
  // A held confirmation key must not activate the newly focused seed or return button.
  shell.el.addEventListener('keydown', e => {
    if (current === 'seed_barrow' && e.key === 'Enter' && e.repeat) e.preventDefault();
  }, true);

  /** THE SHELF (Bouwlijst 54): one ware on the plank: its picture, its price on the plank's edge, its name. A tap asks first (the catalog's own
   *  confirm card, with where it goes and what you have); a price you cannot pay is red, and the card says what is missing. */
  function card(r: StallRow, gems: number): HTMLElement {
    const from = 'fromSign' in r && typeof r.fromSign === 'string' ? r.fromSign : '';
    const done = r.dayLeft === 0;
    const short = r.have || done ? '' : shortfall(r.price, gems);
    const c = el('button', `shop-card shelf-good${r.have ? ' owned' : short || done ? ' poor' : ''}`);
    c.type = 'button';
    setRank(c, r.id, r.rank);
    const icon = el('img', 'shop-card-icon');
    icon.src = iconOf(r);
    icon.alt = '';
    icon.draggable = false;
    c.append(icon, r.have ? el('span', 'shop-card-owned', 'Owned') : done ? el('span', 'shop-card-owned', 'Tomorrow') : priceTag(r.price, gems));
    if (short) c.append(el('span', 'stall-short price-short', short));
    c.append(rankName('span', 'shop-card-name', r.name, r.id));
    if (from) c.append(el('span', 'stall-from', `Also at ${from}`));
    // One short number on the shelf; how many of those stand somewhere is on the card.
    const have = r.have ? '' : haveShort(r.owned + (r.kind === 'furniture' || r.kind === 'blocks' ? (placed[r.id] ?? 0) : 0));
    const left = r.dayLeft !== null && r.dayLeft > 0 && r.dayLeft <= SQUARE_CAP_SHOW_AT ? `${r.dayLeft} more today` : '';
    if (left || have) c.appendChild(el('span', left ? 'shop-card-short stall-left' : 'shop-card-own', left || have));
    const own = from ? `, also at ${from}` : '';
    c.title = `${r.name}${own}`;
    const status = r.have ? 'owned' : done ? 'back tomorrow' : [moneyText(r.price), short, left, have.toLowerCase()].filter(Boolean).join(', ');
    c.setAttribute('aria-label', `${r.name}, ${status}${own}`);
    c.disabled = r.have || done;
    if (r.kind === 'styles') c.dataset.kind = 'style';
    if (r.kind === 'seeds') c.dataset.seed = r.id;
    c.addEventListener('click', () => void buy(r, c));
    return c;
  }

  /** Next week's goods as small pictures, so nothing is a surprise and nothing is a list to read. */
  function nextRow(rows: readonly StallRow[]): HTMLElement[] {
    if (rows.length === 0) return [];
    const line = el('div', 'stall-next stall-next-row');
    line.append(el('span', '', 'Next week'), ...rows.map((r) => {
      const i = el('img');
      i.src = iconOf(r);
      i.alt = r.name;
      i.title = r.name;
      i.draggable = false;
      return i;
    }));
    return [line];
  }

  async function buy(r: StallRow, source: HTMLButtonElement): Promise<void> {
    const started = visit;
    const b = current && h.buysAt ? h.buysAt(current) : h.buys;
    if (r.kind === 'seeds') await b.buySeeds(r.id);
    else if (r.kind === 'furniture') await b.buyItem(r.id);
    else if (r.kind === 'blocks') await b.buyBlock(r.id);
    else if (r.kind === 'hats') await b.buyHat(r.id);
    else if (r.kind === 'clothes') await b.buyClothes(r.id);
    else if (r.kind === 'gear') await b.buyPotion(r.id);
    else if (r.kind === 'styles') {
      const [kind, id] = r.id.split(':') as [StyleKind, string];
      await b.buyStyle(kind, id);
    }
    // The panel may have been closed by the buy flow (first piece -> placing); else redraw the prices and counts.
    if (started === visit && current && h.panels.open === 'stall') await draw(r, source);
  }

  const packsOf = (v: StallView): PackType[] => v.rows.flatMap((r) => (r.kind === 'packs' ? PACK_TYPES.filter((p) => p.id === r.id) : []));
  const buyPack = (p: PackType): void => {
    const at = current;
    void h.buys.openPack(p).then(() => (current === at && h.panels.open === 'stall' ? draw() : undefined));
  };

  /** SHOP VIEW 21 DEC: the rank odds stay on the card (the fairness rule); the long lists of every possible piece fold under one tap per rank,
   * so a phone sees more than one parcel's price and Buy before it scrolls. */
  function foldPieces(box: HTMLElement): void {
    for (const row of box.querySelectorAll<HTMLElement>('.pack-odds-row')) {
      const chips = row.querySelector<HTMLElement>('.pack-chips');
      if (!chips) continue;
      const more = el('details', 'pack-more');
      more.append(el('summary', 'pack-more-sum', 'Show every piece'), ...Array.from(row.querySelectorAll<HTMLElement>(':scope > .pack-note')), chips);
      row.append(more);
    }
  }

  /** R21-PACK-1: the packs of a stall that also sells loose goods (blocks, seeds): every pack on the shelf with its price; a tap unfolds the pack's
   * own card under it. Only that card has the Buy button, so the odds are always seen before buying (CLAUDE.md 13). */
  function packSection(v: StallView, data: PacksData): HTMLElement[] {
    const { gems } = data;
    const packs = packsOf(v);
    if (packs.length === 0) return [];
    const rows = el('div', 'card-grid stall-shelf stall-pack-rows');
    const box = el('div', 'stall-packs');
    const fill = (): void => {
      const pack = packs.find((p) => p.id === openPackId);
      box.replaceChildren(...(pack ? [packCard(pack, data, { open: buyPack })] : []));
      if (pack) foldPieces(box);
      box.hidden = !pack;
      rows.replaceChildren(...packs.map((p) => {
        const on = p === pack;
        const c = el('button', `shop-card shelf-good stall-pack${gems < p.gemPrice ? ' poor' : ''}${on ? ' on' : ''}`);
        c.type = 'button';
        c.dataset.pack = p.id;
        const icon = el('img', 'shop-card-icon');
        icon.src = packCoverUrl(p.id) ?? '';
        icon.alt = '';
        icon.draggable = false;
        const short = shortfall(p.gemPrice, gems);
        c.append(icon, priceTag(p.gemPrice, gems));
        if (short) c.append(el('span', 'stall-short price-short', short));
        c.append(el('span', 'shop-card-name', p.name));
        c.setAttribute('aria-expanded', String(on));
        c.setAttribute('aria-label', `${p.name}, ${moneyText(p.gemPrice)}${short ? ', ' + short : ''}, ${on ? 'close the card' : 'see the odds and buy'}`);
        c.addEventListener('click', () => {
          openPackId = on ? null : p.id;
          fill();
          rows.querySelector<HTMLButtonElement>(`[data-pack="${p.id}"]`)?.focus({ preventScroll: true });
          if (!on) box.scrollIntoView({ block: 'start' });
        });
        return c;
      }));
    };
    fill();
    return [el('h3', 'stall-sub', 'Packs'), rows, box];
  }

  const grid = (rows: readonly StallRow[], gems: number, cls = ''): HTMLElement => {
    const g = el('div', `card-grid stall-shelf ${cls}`.trim());
    for (const r of rows) g.appendChild(card(r, gems));
    return g;
  };

  /** Keep the input mounted while replacing the whole display, including weekly rows and packs. */
  function showShelf(v: StallView, data: PacksData, head: HTMLElement, normal: HTMLElement[]): void {
    const catalog = [...v.rows, ...(v.odd ?? [])];
    const forge = v.opens === 'forge' ? textButton('Open the forge', () => h.buys.openForge(), 'primary stall-forge') : null;
    if (forge) normal.unshift(forge);
    if (!catalog.length) return shell.body.replaceChildren(head, ...normal);
    const search = el('input', 'stall-search');
    search.type = 'search';
    search.placeholder = 'Search this stall';
    search.setAttribute('aria-label', `Search ${v.sign}`);
    search.autocomplete = 'off';
    search.value = query;
    // Typing is no walking; Escape clears the text first (the browser), and on an empty field closes the stall.
    search.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' && !search.value) h.panels.close();
    });
    const list = el('div', 'stall-list');
    const fill = (): void => {
      query = search.value;
      if (!query.trim()) {
        const packs = v.opens === 'packs' ? [] : packSection(v, data);
        list.replaceChildren(head, ...packs, ...normal);
        return;
      }
      const { goods, packs } = stallSearch(catalog, query);
      const results = packSection({ ...v, rows: packs }, data);
      if (goods.length) results.push(grid(goods, data.gems, 'stall-all'));
      if (!results.length) results.push(el('p', 'stall-empty', 'Nothing here by that name.'));
      list.replaceChildren(...(forge ? [forge] : []), ...results);
    };
    search.addEventListener('input', fill);
    fill();
    shell.body.replaceChildren(search, list);
  }

  /** CS2: the weekly front table + the rest (the seed barrow and the carpenter). Every ware stands on the shelf once. */
  function frontTableBody(v: StallView, gems: number): HTMLElement[] {
    // A short list (the seed barrow) is all front table: one shelf, no heading needed for two.
    // CS2 (owner CQ3): the front table is a weekly spotlight, the same for everyone; next week's is shown so nothing is a surprise.
    if (v.rows.length <= v.front.length) return [el('h3', 'stall-sub', 'On the shelf'), grid(v.rows, gems, 'stall-all')];
    const front = new Set(v.front.map((r) => r.id));
    return [el('h3', 'stall-sub', 'This week in front'), grid(v.front, gems, 'stall-front'), ...nextRow(v.next.filter((r) => !front.has(r.id))),
      el('h3', 'stall-sub', 'Also here'), grid(v.rows.filter((r) => !front.has(r.id)), gems, 'stall-all')];
  }

  /** CS3 (Q4): Always here (the fixed rows) + This week (one row, next week named) + Also here (the rest: everything stays for sale). */
  function fixedBody(v: StallView, data: PacksData): HTMLElement[] {
    const { gems } = data;
    const out: HTMLElement[] = [];
    if (v.opens === 'forge') {
      out.push(el('p', 'stall-next', 'Smelt ore into bars and make weapons, armour and tools: the same forge, the same fees.'));
    }
    if (v.opens === 'packs') {
      // The catalog's own pack cards: every possible thing and the rank odds in percent, before buying (CLAUDE.md 13).
      const box = el('div', 'stall-packs');
      drawPacks(box, data, { open: buyPack }, packsOf(v));
      foldPieces(box);
      out.push(el('h3', 'stall-sub', 'Parcels'), box);
      return out;
    }
    if (v.fixed.length > 0) out.push(el('h3', 'stall-sub', v.opens === 'forge' ? 'Run supplies' : 'Always here'), grid(v.fixed, gems, 'stall-fixed'));
    if (v.odd && v.odd.length > 0) out.push(...oddBody(v.odd, v.nextOdd ?? [], gems));
    if (v.opens === 'forge') out.push(el('p', 'stall-next', `The crypt key costs ${DUNGEON_KEY_COST} ${moneyWords()}, paid at the crypt door (free when you have less).`));
    if (v.weekly) {
      out.push(el('h3', 'stall-sub', 'This week'), grid([v.weekly], gems, 'stall-weekly'));
      if (v.nextWeekly && v.nextWeekly.id !== v.weekly.id) out.push(...nextRow([v.nextWeekly]));
    }
    const shown = new Set([...v.fixed.map((r) => r.id), v.weekly?.id]);
    const rest = v.rows.filter((r) => !shown.has(r.id));
    if (rest.length > 0) out.push(el('h3', 'stall-sub', 'Also here'), grid(rest, gems, 'stall-all'));
    return out;
  }

  /** CS5 THE ODD SHELF: this week's picks from the other stalls (a spotlight: the same price, and always sold at their own stall too). */
  function oddBody(odd: readonly OddRow[], next: readonly string[], gems: number): HTMLElement[] {
    const g = grid(odd, gems, 'stall-odd');
    const out: HTMLElement[] = [el('h3', 'stall-sub', 'This week'), g, el('p', 'stall-next', 'Borrowed from the other stalls: the same price, and they always sell it too.')];
    if (next.length > 0) out.push(el('p', 'stall-next', `Next week: ${next.join(', ')}.`));
    return out;
  }

  /** Nothing to sell right now: say so and when to come back, never an empty list. */
  function closedBody(v: StallView): HTMLElement[] {
    const next = v.nextOdd ?? [];
    return [el('h3', 'stall-sub', 'Closed for now'),
      el('p', 'stall-next', next.length > 0 ? `Next pick on Monday: ${next.join(', ')}.` : 'Nothing on the counter this week. New goods come on Monday.')];
  }

  async function draw(picked?: StallRow, source?: HTMLButtonElement): Promise<void> {
    if (!current) return;
    const started = visit;
    const all = await h.stall(current);
    if (!all) return;
    placed = (await h.placed?.()) ?? {};
    const gems = h.gems();
    // R21-PACK-1: packs have their own rows; the loose goods lists never hold them (the parcel counter shows only packs).
    const wardrobe = all.opens === 'packs' ? await h.wardrobe?.() : null;
    const data = { gems, ...(wardrobe ?? { unlocked: [], spares: {} }) };
    const v = { ...all, rows: all.opens === 'packs' ? all.rows : stallSearch(all.rows, '').goods };
    shell.title.textContent = v.sign;
    // The panel wears the stall's own awning (woodwork.css): the same colour as the cloth over its counter in town.
    const cloth = getStall(current)?.awning ?? '';
    if (isPaletteName(cloth)) shell.el.setAttribute('style', `--awning: ${paletteColor(cloth)}`);
    const head = el('div', 'stall-head');
    const portrait = el('img', 'stall-portrait');
    portrait.alt = '';
    portrait.draggable = false;
    try {
      portrait.src = thumbOfLook({ ...sellerLook(v.seller.role), town: false }, 'head');
    } catch {
      portrait.hidden = true;
    }
    const who = el('div', 'stall-who');
    // SHOP VIEW 21 DEC: the purse is the header pill (no second purse row); name + wares share one line, then the seller's own words, whole.
    const nameRow = el('span', 'stall-namerow');
    nameRow.append(el('span', 'stall-seller', v.seller.name), el('span', 'stall-wares', stallWares(v.id)));
    if (v.id === 'loose_thread' && all.rows.some(r => r.kind === 'clothes')) tailorVisit ??= started;
    const greeting = tailorVisit === started ? 'Pick out a pair of clogs! Open Menu, then Wardrobe to wear them.' : v.seller.line;
    who.append(nameRow, el('q', 'stall-line', greeting));
    head.append(portrait, who);
    // STAGED: a new player's Odd Shelf has no claw cabinet yet, but this week's shelf is there; with nothing at all it says so.
    const odd = v.odd?.length ?? 0;
    const body = v.fixed.length > 0 || v.opens !== null || odd > 0 ? fixedBody(v, data)
      : all.rows.length === 0 ? closedBody(v) : frontTableBody(v, gems);
    // FV13: the weekly crop box sits on top of The Seed Barrow's goods.
    const box = v.id === 'seed_barrow' && h.cropBox ? await cropBoxSection(h.cropBox, () => void (current === 'seed_barrow' ? draw() : undefined)) : null;
    if (current !== v.id || started !== visit) return;
    const restore = current === 'seed_barrow' && picked?.kind === 'seeds' && source &&
      (document.activeElement === document.body || document.activeElement === source);
    const section = source?.closest('.stall-front') ? '.stall-front' : '.stall-all';
    let destination: HTMLButtonElement | undefined;
    const walk = h.walkToTavernDoor;
    if (walk && picked && seedCountIncreased(picked, v)) {
      const back = textButton('Walk to tavern door', () => {
        if (visit !== started || current !== 'seed_barrow' || h.panels.open !== 'stall') return;
        h.panels.close();
        walk(picked.id);
      }, 'seed-return');
      shell.strip.replaceChildren(back);
      destination = back;
    }
    const goods = LATER_GOODS[v.id];
    const later = goods ? stageLockLine(...goods) : null;
    const words = [NOTE[v.id], later].filter(Boolean).join(' ');
    const note = words ? [el('p', 'panel-info stall-note', words)] : [];
    showShelf(all, data, head, [...(box ? [box] : []), ...body, ...note]);
    if (restore) {
      const card = shell.body.querySelector<HTMLButtonElement>(`${section} [data-seed="${picked.id}"]`);
      (destination ?? card)?.focus({ preventScroll: true });
    }
  }

  h.panels.add('stall', shell.el, undefined, () => {
    visit++;
    shell.strip.replaceChildren();
    current = null;
    query = '';
    openPackId = null;
  });

  return {
    el: shell.el,
    async open(id, seed) {
      const started = ++visit;
      shell.strip.replaceChildren();
      current = id;
      query = '';
      openPackId = null;
      shell.body.replaceChildren();
      h.panels.show('stall');
      await draw();
      if (seed && id === 'seed_barrow' && started === visit && h.panels.open === 'stall') {
        const target = shell.body.querySelector<HTMLButtonElement>(`.stall-shelf [data-seed="${seed}"]`);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'center' });
      }
    },
  };
}
