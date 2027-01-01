// THE CATALOG AS A TILE HUB (UI-HUB, owner 4 Dec): the Catalog opens on big picture tiles (2 per row on a phone) instead of a tab row.
// A tile is a category from shared/data/shopHub.json (shared/src/shopHub.ts builds the tree: every sellable thing in exactly one leaf,
// empty tiles hidden, counts); a tap opens its sub-page (sub-tiles or the item cards) with a Back chip and the path.
// Loose goods open the same confirmation as a stall. Room styles keep the trial bar.
// Packs: a pack tile opens that pack's full card (everything inside and the rank odds, the fairness rule) before Buy can be pressed.
// Escape / Back = one step back (picked thing, then one level, then the panel closes). It opens on its first page every time (18 Dec).
// The old tab view stays the fallback (?shophub=0) until the tester has seen this one; both give a CatalogPanel.
import { drawWhenShown, PANEL_SHOW_EVENT } from './lazyDraw.ts';
import {
  BLOCK_PACK, PACK_TYPES, RANK_NAMES, SEED_PACK, SHOP_HUB, buildHub, fitsRoomKind, getBlockType, getFurnitureType, hubBack, hubColumns, hubCountText, hubIsNew,
  hubResolve, hubSearch, shopGoods, styleKey, HUB_TAB_PATHS, CROP_TYPES,
  type HubGood, type HubTile, type Room, type SeedId, type StyleKind,
} from '@pixel-hotel/shared';
import { haveShort, haveText } from './buyFacts.ts';
import { growText, WHERE, type CatalogHooks, type CatalogOptions, type CatalogPanel } from './catalogPanel.ts';
import { el } from './dom.ts';
import { BUILD_STYLES } from './buildStyles.ts';
import { orchardHint } from './itemLinks.ts';
import { anyItemIconUrl } from './itemCard.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl, packIconUrl } from './itemIcon.ts';
import { attachItemTip, tipItem } from './itemTip.ts';
import { moneyText } from './moneyWord.ts';
import { packCard, spareCard, type PacksData } from './packsView.ts';
import { panelShell, priceTag } from './panelShell.ts';
import { pixelIconUrl } from './pixelIcons.ts';
import { rankName, setRank } from './rank.ts';
import { hubCoverUrl, packCoverUrl } from './shopArt.ts';
import { shopRoomFilter } from './shopRoomFilter.ts';
import { fitHubColumns, hubCrumbs, hubGrid, hubInfoBar, hubTile, type HubPicture } from './tileHub.ts';
import { stylePreviewUrl } from '../render/stylePaint.ts';
import { stylePurchase } from './stylePurchase.ts';

export interface ShopHubOptions extends CatalogOptions {
  /** The running season that has a stall (its tile shows first, with the accent frame); null = none. Asked at every redraw. */
  season?(): { id: string; name: string; line?: string } | null;
  /** A tap on the season tile. */
  openEvent?(seasonId: string): void;
  /** Escape at the hub's first page (default: nothing, the game's own Escape closes the panel). */
  close?(): void;
}

const SEEN_KEY = 'pb_hub_seen';

/** When this device last opened each tile (for the NEW ribbon). */
function seenTimes(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(globalThis.localStorage?.getItem(SEEN_KEY) ?? '{}');
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function markSeen(id: string, at: number): void {
  try {
    globalThis.localStorage?.setItem(SEEN_KEY, JSON.stringify({ ...seenTimes(), [id]: at }));
  } catch {
    /* private window: the ribbon just stays for its days */
  }
}

/** The picture of a good (the same sources as the old cards). */
function goodPicture(g: HubGood): HubPicture {
  if (g.kind === 'pack') {
    const cover = packCoverUrl(g.id);
    const pack = PACK_TYPES.find((p) => p.id === g.id);
    return cover ? { url: cover, shape: 'cover' } : { url: pack ? packIconUrl(pack.icon) : pixelIconUrl('packs'), shape: 'icon' };
  }
  if (g.kind === 'style') return { url: stylePreviewUrl(...(g.id.split(':') as [StyleKind, string])), shape: 'swatch' };
  if (g.kind === 'hat') return { url: clothingIconUrl(g.id), shape: 'icon' };
  if (g.kind === 'furniture') return { url: furnitureIconUrl(g.id), shape: 'icon' };
  return { url: materialIconUrl(g.id as SeedId), shape: 'icon' };
}

export function createShopHubPanel(parent: HTMLElement, hooks: CatalogHooks, opts: ShopHubOptions = {}): CatalogPanel {
  const packsOnly = opts.packsOnly === true;
  const shell = panelShell(parent, 'catalog-panel hub-panel', 'Catalog');
  const page = el('div', 'tile-hub');
  shell.body.appendChild(page);
  attachItemTip(page, parent);
  const bar = hubInfoBar();
  shell.strip.classList.add('hub-strip');
  shell.strip.appendChild(bar.el);
  const fit = fitHubColumns(shell.body, hubColumns);

  const goods = shopGoods(packsOnly);
  const byKey = new Map(goods.map((g) => [g.key, g]));
  let tiles: HubTile[] = [];
  // FIRST HOUR 18 DEC: the Catalog opens on its first page every time (it reopened inside the last sub-page; a cold player was lost).
  let path: string[] = [];
  let picked: HubGood | null = null;
  let query = '';
  let gems = 0;
  let unlocked: readonly string[] = [];
  let room: Room | null = null;
  let onlyHere = false;
  let buildStyle: typeof BUILD_STYLES[number] | null = null;
  let packsData: PacksData = { gems: 0, unlocked: [], spares: {} };
  let owned: Readonly<Record<string, number>> = {};
  let placed: Readonly<Record<string, number>> = {};

  const search = el('input', 'catalog-search-input hub-search-input');
  search.type = 'search';
  search.autocomplete = 'off';
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });
  search.addEventListener('input', () => {
    query = search.value;
    picked = null;
    draw(false);
  });

  // ---------- what the player has ----------
  const isOwned = (g: HubGood): boolean => (g.kind === 'style' ? unlocked.includes(styleKey(...(g.id.split(':') as [StyleKind, string]))) : false);
  // AU-6: a hat is a counted wardrobe copy (never 'Owned'; the card shows how many you hold).
  const ownCount = (g: HubGood): number =>
    g.kind === 'furniture' || g.kind === 'block' || g.kind === 'seed' ? (owned[g.id] ?? 0) : g.kind === 'hat' && packsData.unlocked.includes(g.id) ? 1 + (packsData.spares[g.id] ?? 0) : 0;
  const placedCount = (g: HubGood): number => (g.kind === 'furniture' || g.kind === 'block' ? (placed[g.id] ?? 0) : 0);
  const purse = (g: HubGood): number => (g.kind === 'pack' ? packsData.gems : gems);

  /** ONE line that explains the thing. */
  const lineOf = (g: HubGood): string => {
    if (g.kind === 'furniture') {
      const t = getFurnitureType(g.id);
      const where = WHERE[t.placeIn];
      return `For ${where}.${room !== null && !fitsRoomKind(t, room) ? ' Not for the room you are in.' : ' It goes into your bag.'}`;
    }
    if (g.kind === 'style') {
      const kind = g.id.startsWith('floor') ? 'floor' : 'wall';
      const where = isOwned(g) ? 'Use Remodel in your own room.' : stylePurchase(room, kind).where;
      return `${kind === 'floor' ? 'Floor' : 'Wall'}. ${where}`;
    }
    if (g.kind === 'block') {
      const b = getBlockType(g.id);
      return `${orchardHint(g.id) ?? 'A block to build with.'} ${b.hardness} punch${b.hardness === 1 ? '' : 'es'} to break. Buy 1 or ${BLOCK_PACK}.`;
    }
    if (g.kind === 'seed') {
      const crop = CROP_TYPES.find((c) => c.seed === g.id);
      return crop ? `Sow it in farm soil: grown in ${growText(crop)}. Buy 1 or ${SEED_PACK}.` : 'Sow it in farm soil.';
    }
    if (g.kind === 'hat') return 'A hat: one more copy in your wardrobe. Choose Wear now after buying or change hats in the Wardrobe.';
    const pack = PACK_TYPES.find((p) => p.id === g.id);
    if (pack?.pool === 'seeds') return `${pack.rolls} block seeds. Repeats stack. See the card for odds.`;
    return `Gives ${pack?.rolls ?? 0} things. What is inside and the odds are on the card above.`;
  };

  const buy = (g: HubGood): void => {
    if (g.kind === 'furniture') hooks.buyItem(g.id);
    else if (g.kind === 'style') hooks.buyStyle(...(g.id.split(':') as [StyleKind, string]));
    else if (g.kind === 'seed') hooks.buySeeds(g.id as SeedId);
    else if (g.kind === 'block') hooks.buyBlock(g.id);
    else if (g.kind === 'hat') hooks.buyHat(g.id);
    else {
      const pack = PACK_TYPES.find((p) => p.id === g.id);
      if (pack) hooks.openPack(pack);
    }
  };

  // ---------- moving ----------
  const go = (next: readonly string[]): void => {
    if (next[0] !== 'furniture') onlyHere = false;
    buildStyle = null;
    path = [...next];
    picked = null;
    query = '';
    search.value = '';
    draw(true);
  };
  const back = (): boolean => {
    if (query !== '' && path.length === 0 && picked === null) {
      query = '';
      search.value = '';
      draw(false);
      return true;
    }
    const step = hubBack(path, picked !== null);
    if (step.t === 'close') return false;
    if (step.t === 'unpick') {
      picked = null;
      draw(false);
    } else go(step.path);
    return true;
  };
  const pick = (g: HubGood): void => {
    picked = picked?.key === g.key && g.kind !== 'pack' ? null : g;
    // A pack opens its own page (the card with the odds); a thing only lights up, so the list keeps its place.
    draw(g.kind === 'pack');
  };

  // ---------- drawing ----------
  const furnitureFilter = (): HTMLElement => {
    const row = el('div', 'hub-room-filter');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Furniture');
    for (const here of [false, true]) {
      const option = el('button', '', here ? 'For this room' : 'All furniture');
      option.type = 'button';
      option.setAttribute('aria-pressed', String(here === onlyHere));
      option.addEventListener('click', () => {
        if (onlyHere === here) return;
        onlyHere = here;
        draw(true);
        page.querySelector<HTMLButtonElement>('.hub-room-filter [aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      row.append(option);
    }
    return row;
  };

  const blockFilter = (): HTMLElement => {
    const row = el('div', 'hub-room-filter');
    row.setAttribute('role', 'group');
    row.classList.add('build-styles');
    row.setAttribute('aria-label', 'Building materials');
    for (const style of [null, ...BUILD_STYLES]) {
      const option = el('button', '', style?.name ?? 'All');
      option.type = 'button';
      option.setAttribute('aria-pressed', String(style === buildStyle));
      option.addEventListener('click', () => {
        if (style === buildStyle) return;
        buildStyle = style;
        picked = null;
        draw(true);
        page.querySelector<HTMLButtonElement>('.hub-room-filter [aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      row.append(option);
    }
    return row;
  };

  const coverPictures = (keys: readonly string[], season: string | null): HubPicture[] =>
    keys.flatMap((k): HubPicture[] => {
      if (k === 'glyph:gem') return [{ url: pixelIconUrl('payGem'), shape: 'glyph' }];
      if (k === 'glyph:event') return [{ url: (season ? anyItemIconUrl(`${season}_ticket`) : null) ?? pixelIconUrl('packs'), shape: 'glyph' }];
      if (k.startsWith('glyph:')) return [{ url: pixelIconUrl(k.slice(6) as Parameters<typeof pixelIconUrl>[0]), shape: 'glyph' }];
      const g = byKey.get(k);
      return g ? [goodPicture(g)] : [];
    });

  const tileEl = (t: HubTile): HTMLElement =>
    hubTile({
      name: t.name,
      sub: hubCountText(t),
      line: t.line,
      tint: t.tint,
      accent: t.accent,
      // F10: a tile with its own baked cover (fx/hubCharms3d.ts) shows that one picture; the others keep their goods pictures
      pictures: ((u) => (u ? [{ url: u, shape: 'cover' as const }] : coverPictures(t.cover, t.link)))(hubCoverUrl(t.id)),
      isNew: hubIsNew(t.since, Date.now(), seenTimes()[t.id] ?? null),
      onPick: () => {
        if (t.kind === 'link') return void opts.openEvent?.(t.link ?? '');
        if (t.since !== null) markSeen(t.id, Date.now());
        go([...hubResolve(tiles, path).map((x) => x.id), t.id]);
      },
    });

  /** A pack as a tile of the Packs page: its cover, its name, its price and the '?' (what is inside and the odds, before any buying). */
  const packTile = (g: HubGood): HTMLElement =>
    hubTile({
      // On the Packs page the word Pack is said by the page: the tile keeps the short name.
      name: g.name.replace(/ pack$/i, ''),
      sub: priceTag(g.price, packsData.gems, 'gems', 'payGem'),
      tint: `pack-${g.id}`,
      pictures: [goodPicture(g)],
      corner: { mark: '?', label: `${g.name}: what is inside and the odds`, run: () => pick(g) },
      onPick: () => pick(g),
    });

  /** One thing as a card, in the one order (R21-GT-3): picture, name, price (or Owned), what you have. A tap opens the purchase card. */
  const goodCard = (g: HubGood): HTMLElement => {
    const has = isOwned(g);
    const poor = !has && purse(g) < g.price;
    const c = el('button', `shop-card hub-card${has ? ' owned' : poor ? ' poor' : ''}${picked?.key === g.key ? ' on' : ''}`);
    c.type = 'button';
    c.dataset.kind = g.kind;
    c.dataset.id = g.id; // FIRST HOUR 18 DEC: the decorate step marks the candle stand by its id
    // T13B-4: the guide's decorate step marks a wall piece inside the catalog (game/guideFocus.ts panelMarkSelectors).
    if (g.kind === 'furniture' && getFurnitureType(g.id).wall === true) c.dataset.wall = '1';
    if (g.kind === 'style') c.setAttribute('aria-pressed', String(picked?.key === g.key));
    else c.setAttribute('aria-haspopup', 'dialog');
    if (g.rank !== null) {
      setRank(c, g.id);
      if (anyItemIconUrl(g.id) !== null) tipItem(c, g.id);
    }
    const icon = el('img', 'shop-card-icon');
    icon.src = goodPicture(g).url;
    icon.alt = '';
    icon.draggable = false;
    c.append(icon, g.rank === null ? el('span', 'shop-card-name', g.name) : rankName('span', 'shop-card-name', g.name, g.id), has ? el('span', 'shop-card-owned', 'Owned') : priceTag(g.price, purse(g), 'gems', 'payGem'));
    // The line is always there (empty at zero), so the price sits at the same height on every card of a row.
    const n = has ? '' : haveShort(ownCount(g), placedCount(g));
    c.appendChild(el('span', 'shop-card-own', n));
    c.setAttribute('aria-label', has ? `${g.name}, owned` : `${g.name}, ${g.price}${n ? `, ${n.toLowerCase()}` : ''}`);
    c.addEventListener('click', () => g.kind === 'style' ? pick(g) : buy(g));
    return c;
  };

  const cards = (list: readonly HubGood[]): HTMLElement => {
    const grid = el('div', 'card-grid hub-cards');
    for (const g of list) grid.appendChild(g.kind === 'pack' ? packTile(g) : goodCard(g));
    return grid;
  };

  const earnPage = (): HTMLElement => {
    const box = el('div', 'hub-earn');
    for (const w of SHOP_HUB.earn) {
      const row = el('div', 'hub-earn-row');
      const img = el('img', 'hub-earn-icon');
      img.src = anyItemIconUrl(w.icon) ?? pixelIconUrl('payGem');
      img.alt = '';
      img.draggable = false;
      const words = el('div', 'hub-earn-words');
      words.append(el('span', 'hub-earn-name', w.name), el('span', 'hub-earn-line', w.line));
      row.append(img, words);
      box.appendChild(row);
    }
    box.appendChild(el('p', 'hub-earn-foot', SHOP_HUB.earnFoot));
    return box;
  };

  /** CS4 FIND IT (packs only): which stall sells a name; nothing is sold from here. */
  const findPage = (): HTMLElement => {
    const box = el('div', 'hub-find');
    search.placeholder = 'Find a thing by name';
    search.setAttribute('aria-label', 'Find a thing by name');
    const row = el('div', 'catalog-search hub-search');
    row.appendChild(search);
    box.append(row, el('div', 'panel-info', 'Everything else is at the square stalls. Type a name to find its stall.'));
    const q = query.trim();
    const found = opts.find?.(q) ?? [];
    for (const f of found) {
      const r = el('div', 'find-row');
      r.dataset.kind = f.kind;
      const icon = el('img', 'find-icon');
      icon.src = f.kind === 'styles' ? stylePreviewUrl(...(f.id.split(':') as [StyleKind, string])) : (anyItemIconUrl(f.id) ?? '');
      icon.alt = '';
      icon.draggable = false;
      const text = el('div', 'find-text');
      text.append(el('span', 'find-name', f.name), el('span', 'find-where', `At ${f.sign} (${f.seller})`));
      r.append(icon, text);
      if (opts.goSquare) {
        const goBtn = el('button', 'btn small find-go', 'Go to the square');
        goBtn.type = 'button';
        goBtn.addEventListener('click', () => opts.goSquare?.(f));
        r.appendChild(goBtn);
      }
      box.appendChild(r);
    }
    if (q !== '' && found.length === 0) box.appendChild(el('p', 'find-none', `No stall sells "${q}". Rarer things drop while you play.`));
    return box;
  };

  const packPage = (g: HubGood): HTMLElement => {
    const box = el('div', 'card-grid pack-list hub-pack-page');
    const pack = PACK_TYPES.find((p) => p.id === g.id);
    if (pack) box.appendChild(packCard(pack, packsData, { open: hooks.openPack }));
    return box;
  };

  const setBar = (here: HubTile | null): void => {
    const goBack = (): void => void back();
    if (picked) {
      const g = picked;
      const has = isOwned(g);
      const short = g.price - purse(g);
      const meta: HTMLElement[] = [has ? el('span', 'hub-owned', 'Owned') : priceTag(g.price, purse(g), 'gems', 'payGem')];
      if (!has && g.kind !== 'pack') meta.push(el('span', 'hub-own', g.kind === 'style' ? 'Not yours yet' : haveText(ownCount(g), placedCount(g))));
      if (!has && short > 0) meta.push(el('span', 'hub-short price-short', `Need ${moneyText(short)} more`));
      const tryOn = g.kind === 'style' && !has ? (hooks.tryStyle?.() ?? null) : null;
      bar.set({
        picture: goodPicture(g),
        name: g.rank === null ? g.name : rankName('span', '', g.name, g.id),
        line: `${g.rank === null ? '' : `${RANK_NAMES[g.rank]}. `}${lineOf(g)}`,
        meta,
        back: goBack,
        second: tryOn && { label: 'Try it on', run: () => tryOn(...(g.id.split(':') as [StyleKind, string])) },
        action: has ? { label: 'Owned', run: () => undefined, off: true } : { label: 'Buy', run: () => buy(g), off: short > 0 },
      });
      return;
    }
    // Nothing picked: the bar names where you are (the Back chip is at the top of the page; Back and Buy come with a picked thing).
    if (here?.id === 'blocks' && buildStyle) {
      const line = buildStyle.name === 'Bridge'
        ? 'Lay three or more full blocks between banks. Leave space for water underneath.'
        : 'Use timber for the walls. Hold Roof tiles in your bag to plan both slopes.';
      return bar.set({ picture: null, name: buildStyle.name, line });
    }
    if (here) return bar.set({ picture: coverPictures(here.cover, here.link)[0] ?? null, name: here.name, line: here.page ? here.line : `${here.line} ${here.kind === 'group' ? 'Tap a tile to look inside.' : 'Tap a thing to read about it.'}` });
    bar.set({ picture: null, name: packsOnly ? 'Packs' : 'The catalog', line: query.trim() !== '' ? 'Tap an item for details. Confirm before buying.' : 'Tap a category to browse. Every purchase needs confirmation.' });
  };

  function draw(top: boolean): void {
    const season = opts.season?.() ?? null;
    const scope = shopRoomFilter(goods, room, path, onlyHere);
    tiles = buildHub(scope.goods, { packsOnly, season });
    const at = hubResolve(tiles, path);
    if (at.length !== path.length) {
      path = at.map((t) => t.id);
      picked = null;
    }
    if (picked && !scope.goods.includes(picked)) picked = null;
    const here = at[at.length - 1] ?? null;
    const keep = shell.body.scrollTop;
    // Both search pages move the input to a detached row, which clears focus.
    const typing = document.activeElement === search;
    const out: HTMLElement[] = [];
    if (here) {
      const steps = [{ name: 'Catalog', go: () => go([]) }, ...at.map((t, i) => ({ name: t.name, go: () => go(path.slice(0, i + 1)) }))];
      if (picked?.kind === 'pack') steps.push({ name: picked.name, go: () => undefined });
      // FIRST HOUR 18 DEC: the Back chip goes up one level in ONE tap (a lit thing is let go on the way; Escape still unpicks first).
      out.push(hubCrumbs(steps, () => {
        if (picked && picked.kind !== 'pack') picked = null;
        void back();
      }));
      if (scope.available) out.push(furnitureFilter());
    }
    if (picked?.kind === 'pack') out.push(packPage(picked));
    else if (!here) {
      if (!packsOnly) {
        search.placeholder = 'Search by name';
        search.setAttribute('aria-label', 'Search the catalog');
        const row = el('div', 'catalog-search hub-search');
        row.appendChild(search);
        out.push(row);
      }
      if (!packsOnly && query.trim() !== '') {
        const hits = hubSearch(goods, query);
        out.push(hits.length > 0 ? cards(hits) : el('p', 'find-none', `Nothing matches "${query.trim()}".`));
      } else {
        const grid = hubGrid();
        for (const t of tiles) grid.appendChild(tileEl(t));
        out.push(grid);
      }
    } else if (here.kind === 'group') {
      const grid = hubGrid();
      for (const t of here.children) grid.appendChild(tileEl(t));
      out.push(grid);
    } else if (here.page === 'earn') out.push(earnPage());
    else if (here.page === 'find') out.push(findPage());
    else {
      if (here.id === 'blocks') {
        out.push(blockFilter());
        const style = buildStyle;
        out.push(cards(style ? style.ids.flatMap(id => here.goods.filter(g => g.id === id)) : here.goods));
      } else out.push(cards(here.goods));
      if (here.goods.some((g) => g.kind === 'pack')) out.push(spareCard(packsData));
    }
    page.replaceChildren(...out);
    page.classList.toggle('hub-in', top);
    if (typing) search.focus();
    fit();
    setBar(here);
    shell.body.scrollTop = top ? 0 : keep;
  }

  // The Menu's Packs tile (and any old 'catalog-tab' sender) opens the matching tile.
  window.addEventListener('catalog-tab', (e) => {
    const to = HUB_TAB_PATHS[(e as CustomEvent<string>).detail];
    if (to) go(hubResolve(buildHub(goods, { packsOnly, season: opts.season?.() ?? null }), to).map((t) => t.id));
  });
  // Escape = one step back while this panel is open (a confirm sheet or a pack opening on top keeps its own Escape).
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || shell.el.hidden || shell.el.classList.contains('panel-leaving') || !shell.el.isConnected) return;
      if (document.querySelector('.confirm-shade, .pack-pop')) return;
      if (!back()) return void opts.close?.();
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  // PERF 17 DEC: a closed Catalog redraws when it opens, not on every bag change (lazyDraw.ts).
  const redraw = drawWhenShown(shell.el, () => draw(false));
  // FIRST HOUR 18 DEC: every open starts on the first page (a Menu tile or the guide still sends its own path after this).
  shell.el.addEventListener(PANEL_SHOW_EVENT, () => {
    if (path.length === 0 && picked === null && query === '') return;
    path = [];
    picked = null;
    query = '';
    search.value = '';
    onlyHere = false;
    buildStyle = null;
    draw(true);
  });

  return {
    el: shell.el,
    refresh(g, u, r, packs) {
      if (packs) {
        packsData = packs;
        owned = packs.owned ?? owned;
        placed = packs.placed ?? placed;
      }
      gems = g;
      unlocked = u;
      if (room && (room.id !== r.id || room.kind !== r.kind)) {
        onlyHere = false;
        picked = null;
      }
      room = r;
      redraw();
    },
  };
}

