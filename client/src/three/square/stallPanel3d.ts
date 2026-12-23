// CS1 THE STALL PANEL (docs/PLAN-CASTLE-SQUARE.md 1.3): one Lantern Dark side panel (panelShell, one panel at a time) for whichever stall
// you talked to: the sign as the title, the seller's portrait, name and line, the purse, the FRONT TABLE (the first goods) and EVERYTHING
// (the full list, with a name search); CS2: the front table rotates weekly and names next week's. Every card buys through the catalog's own buy flow (confirm first, then one GameAPI call: the same
// prices and ledger reasons). Cards are the catalog's shop-card look; 44 px targets. No rules here.
// CS3 (RESEARCH-NEXT-BUILDS-3DEC Q4): a stall with FIXED rows shows "Always here" + ONE "This week" row (next week named) + "Also here" (the
// rest, so everything stays for sale); every kind buys through its catalog flow (blocks, styles, hats, the potion); The Square Anvil opens the
// Forge tab of the Workshop and names the crypt key; The Parcel Counter shows the clothes pack cards WITH the odds before buying; R21-PACK-1: block and seed packs sit at the mason and the seed barrow (packSection).
// The soft day cap (stallCap.ts) shows a number only from SQUARE_CAP_SHOW_AT down; at 0 the card says "Back tomorrow".
// CS4: a stall's buys may go through GameAPI.buyAtStall (hooks.buysAt). CS5 THE ODD SHELF: Pim's fixed claw cabinet + this week's shelf of
// other stalls' goods (each card names its home stall; normal prices) + next week's names.
import { DUNGEON_KEY_COST, PACK_TYPES, SQUARE_CAP_SHOW_AT, stallWares, type OddRow, type PackType, type StageId, type StallId, type StallRow, type StallView, type StyleKind } from '@pixel-hotel/shared';
import { stylePreviewUrl } from '../../render/stylePaint.ts';
import { haveShort } from '../../ui/buyFacts.ts';
import { el, textButton } from '../../ui/dom.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl, potionIconUrl } from '../../ui/itemIcon.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { drawPacks, packCard } from '../../ui/packsView.ts';
import { packCoverUrl } from '../../ui/shopArt.ts';
import { panelShell, priceTag } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rankName, setRank } from '../../ui/rank.ts';
import { thumbOfLook } from '../charMaker/thumbs3d.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { cropBoxSection, type CropBoxHooks } from './cropBox3d.ts';
import { sellerLook } from './townDress3d.ts';
import { seedCountIncreased } from './seedReturn.ts';
import './stallPanel3d.css';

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

/** What the note under a stall says (where the thing goes). */
const NOTE: Record<StallId, string> = {
  seed_barrow: 'Plant seeds in soil and punch them when grown.',
  plank_peg: 'Goes into your bag. Place it from Build mode at home.',
  hoop_stave: 'Goes into your bag. In Build mode, place prep tables against a stove in your tavern kitchen.',
  chip_chisel: 'Blocks go into your bag. A floor or wall is yours forever: put it on a room from the Room panel at home.',
  loose_thread: 'Hats and clothes are counted: every copy is yours to wear or trade. Wear them from Menu, then Avatar.',
  square_anvil: 'Potions go with you into the dungeon and the mine.',
  odd_shelf: 'Goes into your bag. The claw cabinet stands in your tavern.',
  parcel_counter: 'Clothes only: block packs are at the mason, seed packs at the seed barrow. Every parcel shows what it may hold and the odds before you buy. Paid only with gems earned in play.',
  hook_kettle: 'Goes into your bag. Tables and benches seat your guests; place them from Build mode.',
  tinker_rack: 'Goes into your bag. Lanterns and racks: place them from Build mode at home.',
  bolt_bobbin: 'Goes into your bag. Rugs, banners and curtains: place them from Build mode at home.',
};

/** The Odd Shelf before the claw step of the ladder (staging.json 'claw'). */
const NOTE_NO_CLAW = 'Goes into your bag.';
/** The goods of a stall that come with a later step of the ladder: its lock line closes the note while they wait. */
const LATER_GOODS: Partial<Record<StallId, readonly [StageId, string]>> = { odd_shelf: ['claw', 'The claw machine'], loose_thread: ['tailor', 'Clothes'] };

export function createStallPanel(h: StallPanelHooks): StallPanel {
  const shell = panelShell(h.ui, 'stall-panel', 'Stall');
  let current: StallId | null = null;
  let query = '';
  let openPackId: string | null = null; // R21-PACK-1: the pack row whose card (odds + Buy) is unfolded
  let visit = 0;
  let placed: Record<string, number> = {};
  // A held confirmation key must not activate the newly focused seed or return button.
  shell.el.addEventListener('keydown', e => {
    if (current === 'seed_barrow' && e.key === 'Enter' && e.repeat) e.preventDefault();
  }, true);

  /** One ware in the one order (R21-GT-3): picture, name, price, what you have, Buy. */
  function card(r: StallRow, gems: number): HTMLElement {
    const done = r.dayLeft === 0;
    const short = !r.have && !done && gems < r.price;
    const c = el('button', `shop-card${r.have ? ' owned' : short || done ? ' poor' : ''}`);
    c.type = 'button';
    setRank(c, r.id, r.rank);
    const icon = el('img', 'shop-card-icon');
    icon.src = iconOf(r);
    icon.alt = '';
    icon.draggable = false;
    c.append(icon, rankName('span', 'shop-card-name', r.name, r.id), r.have ? el('span', 'shop-card-owned', 'Owned') : priceTag(r.price, gems));
    if (short) c.appendChild(el('span', 'shop-card-short', `Need ${r.price - gems} more`));
    const have = r.have ? '' : haveShort(r.owned, r.kind === 'furniture' || r.kind === 'blocks' ? (placed[r.id] ?? 0) : 0);
    if (have) c.appendChild(el('span', 'shop-card-own', have));
    if (r.dayLeft !== null && r.dayLeft > 0 && r.dayLeft <= SQUARE_CAP_SHOW_AT) c.appendChild(el('span', 'shop-card-short stall-left', `${r.dayLeft} more today`));
    if (!r.have) c.appendChild(el('span', 'shop-card-buy', done ? 'Back tomorrow' : short ? 'Too dear' : 'Buy'));
    c.setAttribute('aria-label', r.have ? `${r.name}, owned` : done ? `${r.name}, back tomorrow` : `${r.name}, ${r.price} ${moneyWords()}${have ? `, ${have.toLowerCase()}` : ''}`);
    c.disabled = r.have || done;
    if (r.kind === 'seeds') c.dataset.seed = r.id;
    c.addEventListener('click', () => void buy(r, c));
    return c;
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

  /** R21-PACK-1: the packs of a stall that also sells loose goods (blocks, seeds): one slim row per pack with its price; a tap unfolds the pack's
   * own card under it. Only that card has the Buy button, so the odds are always seen before buying (CLAUDE.md 13). */
  function packSection(v: StallView, gems: number): HTMLElement[] {
    const packs = packsOf(v);
    if (packs.length === 0) return [];
    const rows = el('div', 'card-grid stall-pack-rows');
    const box = el('div', 'stall-packs');
    const fill = (): void => {
      const pack = packs.find((p) => p.id === openPackId);
      box.replaceChildren(...(pack ? [packCard(pack, { gems, unlocked: [], spares: {} }, { open: buyPack })] : []));
      if (pack) foldPieces(box);
      box.hidden = !pack;
      rows.replaceChildren(...packs.map((p) => {
        const on = p === pack;
        const c = el('button', `shop-card stall-pack${gems < p.gemPrice ? ' poor' : ''}${on ? ' on' : ''}`);
        c.type = 'button';
        c.dataset.pack = p.id;
        const icon = el('img', 'shop-card-icon');
        icon.src = packCoverUrl(p.id) ?? '';
        icon.alt = '';
        icon.draggable = false;
        c.append(icon, el('span', 'shop-card-name', p.name), priceTag(p.gemPrice, gems), el('span', 'shop-card-buy', on ? 'Close' : 'Odds'));
        c.setAttribute('aria-expanded', String(on));
        c.setAttribute('aria-label', `${p.name}, ${p.gemPrice} ${moneyWords()}, ${on ? 'close the card' : 'see the odds and buy'}`);
        c.addEventListener('click', () => {
          openPackId = on ? null : p.id;
          fill();
          rows.querySelector<HTMLButtonElement>(`[data-pack="${p.id}"]`)?.focus({ preventScroll: true });
        });
        return c;
      }));
    };
    fill();
    return [el('h3', 'stall-sub', 'Packs'), rows, box];
  }

  const grid = (rows: readonly StallRow[], gems: number, cls = ''): HTMLElement => {
    const g = el('div', `card-grid ${cls}`.trim());
    for (const r of rows) g.appendChild(card(r, gems));
    return g;
  };

  /** The searchable list (Everything, or Also here at a fixed-row stall). */
  function searchList(v: StallView, rows: readonly StallRow[], gems: number, title: string): HTMLElement[] {
    const all = el('div', 'card-grid stall-all');
    const empty = el('p', 'stall-empty', 'Nothing here by that name.');
    const fill = (): void => {
      const q = query.trim().toLowerCase();
      const shown = rows.filter((r) => q === '' || r.name.toLowerCase().includes(q));
      all.replaceChildren(...shown.map((r) => card(r, gems)));
      empty.hidden = shown.length > 0;
    };
    const out: HTMLElement[] = [el('h3', 'stall-sub', `${title} (${rows.length})`)];
    // A short list needs no search.
    if (rows.length > 12) {
      const search = el('input', 'stall-search') as HTMLInputElement;
      search.type = 'search';
      search.placeholder = 'Search this stall';
      search.setAttribute('aria-label', `Search ${v.sign}`);
      search.autocomplete = 'off';
      search.value = query;
      search.addEventListener('keydown', (e) => e.stopPropagation());
      search.addEventListener('input', () => {
        query = search.value;
        fill();
      });
      out.push(search);
    }
    fill();
    out.push(all, empty);
    return out;
  }

  /** CS2: the weekly front table + Everything (the seed barrow and the carpenter). */
  function frontTableBody(v: StallView, gems: number): HTMLElement[] {
    // A short list (the seed barrow) is all front table: then only Everything shows (no list twice).
    // CS2 (owner CQ3): the front table is a weekly spotlight, the same for everyone; next week's is named so nothing is a surprise.
    const nextNames = v.next.filter((r) => !v.front.some((f) => f.id === r.id)).map((r) => r.name);
    const nextLine = nextNames.length > 0 ? [el('p', 'stall-next', `Next week on the front table: ${nextNames.join(', ')}.`)] : [];
    const spotlight = v.rows.length > v.front.length ? [el('h3', 'stall-sub', 'On the front table this week'), grid(v.front, gems, 'stall-front'), ...nextLine] : [];
    return [...spotlight, ...searchList(v, v.rows, gems, 'Everything')];
  }

  /** CS3 (Q4): Always here (the fixed rows) + This week (one row, next week named) + Also here (the rest: everything stays for sale). */
  async function fixedBody(v: StallView, gems: number): Promise<HTMLElement[]> {
    const out: HTMLElement[] = [];
    if (v.opens === 'forge') {
      const forge = textButton('Open the forge', () => h.buys.openForge(), 'primary stall-forge');
      out.push(forge, el('p', 'stall-next', 'Smelt ore into bars and make weapons, armor and tools: the same forge, the same fees.'));
    }
    if (v.opens === 'packs') {
      // The catalog's own pack cards: every possible thing and the rank odds in percent, before buying (CLAUDE.md 13).
      const box = el('div', 'stall-packs');
      const w = (await h.wardrobe?.()) ?? { unlocked: [], spares: {} };
      drawPacks(box, { gems, unlocked: w.unlocked, spares: w.spares }, { open: buyPack }, packsOf(v));
      foldPieces(box);
      out.push(el('h3', 'stall-sub', 'Parcels'), box);
      return out;
    }
    if (v.fixed.length > 0) out.push(el('h3', 'stall-sub', v.opens === 'forge' ? 'Run supplies' : 'Always here'), grid(v.fixed, gems, 'stall-fixed'));
    if (v.odd && v.odd.length > 0) out.push(...oddBody(v.odd, v.nextOdd ?? [], gems));
    if (v.opens === 'forge') out.push(el('p', 'stall-next', `The crypt key costs ${DUNGEON_KEY_COST} ${moneyWords()}, paid at the crypt door (free when you have less).`));
    if (v.weekly) {
      out.push(el('h3', 'stall-sub', 'This week'), grid([v.weekly], gems, 'stall-weekly'));
      if (v.nextWeekly && v.nextWeekly.id !== v.weekly.id) out.push(el('p', 'stall-next', `Next week: ${v.nextWeekly.name}.`));
    }
    const shown = new Set([...v.fixed.map((r) => r.id), v.weekly?.id]);
    const rest = v.rows.filter((r) => !shown.has(r.id));
    if (rest.length > 0) out.push(...searchList(v, rest, gems, 'Also here'));
    return out;
  }

  /** CS5 THE ODD SHELF: this week's picks from the other stalls (a spotlight: the same price, and always sold at their own stall too). */
  function oddBody(odd: readonly OddRow[], next: readonly string[], gems: number): HTMLElement[] {
    const g = el('div', 'card-grid stall-odd');
    for (const r of odd) {
      const c = card(r, gems);
      c.appendChild(el('span', 'stall-from', `From ${r.fromSign}`));
      g.appendChild(c);
    }
    const out: HTMLElement[] = [el('h3', 'stall-sub', 'On the odd shelf this week'), g, el('p', 'stall-next', 'Borrowed from the other stalls: the same price, and they always sell it too.')];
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
    const v = all.opens === 'packs' ? all : { ...all, rows: all.rows.filter((r) => r.kind !== 'packs') };
    const packs = all.opens === 'packs' ? [] : packSection(all, gems);
    shell.title.textContent = v.sign;
    const head = el('div', 'stall-head');
    const portrait = el('img', 'stall-portrait');
    portrait.alt = '';
    portrait.draggable = false;
    try {
      portrait.src = thumbOfLook(sellerLook(v.seller.role), 'head');
    } catch {
      portrait.hidden = true;
    }
    const who = el('div', 'stall-who');
    // SHOP VIEW 21 DEC: the purse is the header pill (no second purse row); name + wares share one line, the quote is one clamped line.
    const nameRow = el('span', 'stall-namerow');
    nameRow.append(el('span', 'stall-seller', v.seller.name), el('span', 'stall-wares', stallWares(v.id)));
    who.append(nameRow, el('q', 'stall-line', v.seller.line));
    head.append(portrait, who);
    // STAGED: a new player's Odd Shelf has no claw cabinet yet, but this week's shelf is there; with nothing at all it says so.
    const odd = v.odd?.length ?? 0;
    const body = v.fixed.length > 0 || v.opens !== null || odd > 0 ? await fixedBody(v, gems)
      : v.rows.length === 0 && packs.length === 0 ? closedBody(v) : frontTableBody(v, gems);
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
    const note = el('p', 'panel-info stall-note', `${v.id === 'odd_shelf' && v.fixed.length === 0 ? NOTE_NO_CLAW : NOTE[v.id]} Prices are the same for everyone.${later ? ` ${later}` : ''}`);
    shell.body.replaceChildren(head, ...packs, ...(box ? [box] : []), ...body, note);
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
        const target = shell.body.querySelector<HTMLButtonElement>(`.stall-all [data-seed="${seed}"]`);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'center' });
      }
    },
  };
}
