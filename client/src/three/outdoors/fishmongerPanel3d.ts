// THE FISHMONGER'S COUNTER (owner 29 Dec 2026: "a way to just sell the fish"): three tabs. SELL: your fish, best paid first; tap one, choose how
// many, or 'Sell all' at the foot. The price is on the row and on the button, and every sale asks once; a rare fish and your record size stay out
// of 'Sell all' and ask in their own words. BAIT: what it costs, what it brings, one or ten at a time; the bait goes on the hook here.
// GEAR: merrow scales for fishing clothes and a rod; the Drowned Star, once you have one, on top with its two ways, each asked twice.
// No rules here: prices, sizes and what is kept back come from shared fishMarket.ts, every sale goes through GameAPI.
import {
  sameFishStock, type FishConfirmation, baitEffectText, bulkFishRows, FISH_SIZE_NAMES, fishRows, fishSaleGems, getMaterialType, RANK_COLORS, PALETTE, sellAllLines, SHOP_BAITS, FISH_TRADES, fishTradeProblem, getClothing, getFishTrade, getPiece, keepHearted, takesStar, type FishTrade, type GameState, type Player, type FishLine, type FishRow, type GameAPI, type MaterialId, type ShopBait,
} from '@pixel-hotel/shared';
import { confirmBuy, type BuyQuestion } from '../../ui/confirmBuy.ts';
import { el } from '../../ui/dom.ts';
import { clothingIconUrl, gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { gemImg, iconBox, panelShell, priceTag, tabBar } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import type { Toast } from '../../ui/toast.ts';
import { holdToasts } from '../../ui/toastHold.ts';
import { audio3d } from '../audio/audio3d.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import { bagBait, refreshBagBait, setBagBait } from '../game/bagBait.ts';
import { isFavourite, META_KEY, parseMeta } from '../game/inventoryMeta3d.ts';
import './fishmonger3d.css';

export interface FishmongerPanelHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  /** Gems or the bag changed. */
  changed(): void;
  /** Something was sold: the seller is pleased. */
  sold(gems: number): void;
}

type Tab = 'sell' | 'bait' | 'gear';
const TITLES: Readonly<Record<Tab, string>> = { sell: 'Sell fish', bait: 'Buy bait', gear: 'Fishing gear' };
/** A pack of bait. */
const PACK = 10;
const fishCount = (lines: readonly FishLine[]) => lines.reduce((n, l) => n + l.qty, 0) + ' fish';
const many = (n: number, one: string, more = `${one}s`): string => (n === 1 ? one : more);
const sizeWord = (r: Pick<FishRow, 'size'>): string => FISH_SIZE_NAMES[r.size];
export const rowKey = (r: Pick<FishRow, 'id' | 'size'>): string => `${r.id}:${r.size}`;

/** The question before a sale of `qty` of one row (a kept fish asks in its own words). Pure. */
export function saleQuestion(r: FishRow, qty: number): BuyQuestion | null {
  if (r.why === 'heart') return null;
  const price = qty * r.price;
  const base = { name: `${qty > 1 ? `${qty} × ` : ''}${r.name}`, price, yes: 'Sell' };
  if (qty <= r.qty - r.kept) return { ...base, title: 'Sell this fish?', detail: `${sizeWord(r)}, ${r.price} ${many(r.price, 'gem')} each.`, no: 'Not now' };
  if (r.why === 'rare') return { ...base, title: 'Sell a rare fish?', detail: `${sizeWord(r)}. You do not catch this one often.`, no: 'Keep it', risky: true };
  if (r.why === 'possible') return { ...base, title: 'Sell a possible record?', detail: 'Older catches have no saved size. This could be your best one.', no: 'Keep it', risky: true };
  return { ...base, title: 'Sell your best one?', detail: `${sizeWord(r)}: the size of your record. The Fish Book keeps the record.`, no: 'Keep it', risky: true };
}

/** What 'Sell all' leaves in the bag, naming only what is there. Pure. */
export function stayText(rows: readonly FishRow[]): string {
  const stay = rows.reduce((a, r) => a + r.kept, 0);
  if (stay === 0) return 'Everything in the list.';
  const has = (why: FishRow['why']): boolean => rows.some((r) => r.kept > 0 && r.why === why);
  const what = [has('rare') ? 'your rare fish' : '', has('record') ? 'one of your record size' : '', has('possible') ? 'a possible record' : '', has('heart') ? 'what you marked with a heart' : ''].filter(Boolean);
  return `${stay} ${many(stay, 'fish stays', 'fish stay')} in your bag: ${what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what.at(-1)}` : what[0]}.`;
}

const scaleWords = (n: number): string => `${n} merrow ${many(n, 'scale')}`;
/** What a trade costs, in words: '18 merrow scales and 900 gems'. */
const costWords = (t: FishTrade): string => [t.materials.merrow_scale ? scaleWords(t.materials.merrow_scale) : '', t.gems > 0 ? `${t.gems} gems` : ''].filter(Boolean).join(' and ');
/** The questions before a trade: one, or two when the Drowned Star goes. Pure. */
export function tradeQuestions(t: FishTrade): BuyQuestion[] {
  if (t.id === 'star_sale') return [
    { title: 'Sell the Drowned Star?', name: 'Drowned Star', detail: 'About one catch in a thousand brings one up. Fish on, or let it go for gems?', price: -t.gems, yes: 'Sell', no: 'Keep it', risky: true },
    { title: 'Really sell it?', name: 'Drowned Star', detail: 'It is gone for good. It also makes the best rod there is.', price: -t.gems, yes: 'Yes, sell it', no: 'Keep it', risky: true },
  ];
  const rod = t.kind === 'rod';
  const name = rod ? getPiece(t.id as 'merrow_rod').name : getClothing(t.id)?.name ?? t.id;
  const first: BuyQuestion = { title: rod ? 'Trade for this rod?' : 'Trade for this?', name, detail: `${t.gives}${rod ? ' It takes the place of your rod; its fittings stay.' : ' Works while you wear it.'}`, price: null, otherPrice: takesStar(t) ? `Drowned Star and ${costWords(t)}` : costWords(t), yes: 'Trade', no: 'Not now' };
  return takesStar(t) ? [
    { ...first, title: 'Put the star on a rod?', yes: 'Make it', no: 'Keep it', risky: true },
    { title: 'Really use the star?', name, detail: `The Drowned Star and ${costWords(t)} go into this rod for good. You cannot take them out or sell it after.`, price: null, otherPrice: first.otherPrice, yes: 'Yes, make it', no: 'Keep it', risky: true },
  ] : [first];
}

export function setupFishmongerPanel(h: FishmongerPanelHooks) {
  const { api, ui, panels } = h;
  const shell = panelShell(ui, 'fishmonger', 'Fishmonger');
  panels.onChange(() => holdToasts(shell, panels.open === 'fishmonger'));
  let tab: Tab = 'sell';
  let rows: FishRow[] = [];
  let bag: Partial<Record<MaterialId, number>> = {};
  let gems = 0;
  let who: Player | null = null;
  let picked: { key: string; qty: number } | null = null;
  let busy = false;
  /** One line at the top after a sale or a buy. */
  let said = '';
  const mark = tabBar(shell.tabs, [['sell', 'fish', 'Sell'], ['bait', 'rod', 'Bait'], ['gear', 'hat', 'Gear']] as const, (id: Tab) => {
    tab = id;
    said = '';
    picked = null;
    draw();
    shell.body.scrollTop = 0;
  });

  const button = (text: string, cls: string, tap: () => void): HTMLButtonElement => {
    const b = el('button', `btn ${cls}`, text);
    b.type = 'button';
    b.addEventListener('click', tap);
    return b;
  };
  const priced = (text: string, price: number, cls: string, tap: () => void): HTMLButtonElement => {
    const b = button('', cls, tap);
    b.append(el('span', '', text), gemImg('payGem'), el('span', 'fm-n', String(price)));
    return b;
  };
  const picture = (id: string, rank: FishRow['rank']): HTMLElement => {
    const box = iconBox(materialIconUrl(id as MaterialId, rank), 'fm-pic');
    box.style.setProperty('--rank-color', PALETTE[RANK_COLORS[rank]] ?? '#ffffff');
    return box;
  };

  const hearts = () => parseMeta(prefixedStorage(browserStorage()).get(META_KEY));

  async function load(): Promise<void> {
    const [inv, p] = await Promise.all([api.getInventory(), api.getPlayer()]);
    bag = inv.materials;
    gems = p.wallet.gems;
    who = { ...p, materials: bag as Player['materials'] };
    refreshBagBait(bag);
    // The hearts are the bag's own marks on this device; read again each time, they can change while the counter is closed.
    const marks = hearts();
    rows = keepHearted(fishRows({ ...p, materials: bag }), (id) => isFavourite(marks, id));
    if (picked) {
      const r = rows.find((x) => rowKey(x) === picked!.key);
      picked = r ? { key: picked.key, qty: Math.min(picked.qty, r.qty) } : null;
    }
    draw();
  }

  /** One thing at a time: a second tap while a question or a sale runs does nothing. */
  async function once(run: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await run();
    } finally {
      busy = false;
    }
  }

  async function sell(r: FishRow, qty: number): Promise<void> {
    const stock = rows;
    const q = saleQuestion(r, qty);
    if (!q || !(await confirmBuy(ui, { ...q, image: materialIconUrl(r.id as MaterialId, r.rank) }))) return;
    const lines = [{ id: r.id, size: r.size, qty }];
    const changed = await pay(lines, { stock, checked: qty > r.qty - r.kept ? lines : [] });
    if (changed && panels.open === 'fishmonger' && tab === 'sell') {
      const current = rows.find(row => rowKey(row) === rowKey(r));
      if (current && current.qty >= qty) await sell(current, qty);
    }
  }

  /** True when the offer changed and needs a fresh question. */
  async function pay(lines: readonly FishLine[], confirmation: FishConfirmation): Promise<boolean> {
    // A heart may have changed on this device while the question was open.
    const marks = hearts();
    if (confirmation.stock.some(r => isFavourite(marks, r.id) !== (r.why === 'heart'))) {
      said = 'Favourites changed. Nothing sold.';
      await load();
      return true;
    }
    const r = await api.sellFish(lines, confirmation);
    if (!r) said = 'That did not work. Try again.';
    else {
      const n = lines.reduce((a, l) => a + l.qty, 0);
      said = `Sold ${n} fish for ${r.gems} ${many(r.gems, 'gem')}.`;
      audio3d.sfx('coins');
      h.sold(r.gems);
      h.changed();
    }
    await load();
    if (!r && !sameFishStock(confirmation.stock, rows)) {
      said = 'Your fish changed. Nothing sold. Check again.';
      draw();
      return true;
    }
    return false;
  }

  function sellRow(r: FishRow, on: boolean): HTMLElement {
    const box = el('div', `fm-row rk-card-${r.rank}${on ? ' on' : ''}`);
    box.dataset.fish = rowKey(r);
    const head = el('button', 'fm-head');
    head.type = 'button';
    head.disabled = r.why === 'heart';
    head.setAttribute('aria-expanded', String(on));
    const words = el('span', 'fm-words');
    const note = r.why === 'record' ? 'Record, 1 kept' : r.why === 'possible' ? 'Possible record, 1 kept' : r.why === 'rare' ? r.rank.replace('_', ' ') + ', kept back' : r.why === 'heart' ? '♥ Kept' : '';
    words.append(rarityNameEl(r.name, r.rank), el('span', 'fm-sub', `${sizeWord(r)}${note ? ` · ${note}` : ''}`));
    head.append(picture(r.id, r.rank), words, el('span', 'fm-count', `×${r.qty}`), priceTag(r.price, undefined, 'gems', 'payGem'));
    head.addEventListener('click', () => {
      picked = on ? null : { key: rowKey(r), qty: 1 };
      draw();
    });
    box.append(head);
    if (!on || head.disabled) return box;
    const qty = Math.max(1, Math.min(r.qty, picked!.qty));
    const set = (n: number): void => {
      picked = { key: rowKey(r), qty: Math.max(1, Math.min(r.qty, n)) };
      draw();
    };
    const acts = el('div', 'fm-acts');
    if (r.qty > 1) {
      const less = button('−', 'quiet fm-step', () => set(qty - 1));
      less.setAttribute('aria-label', 'One less');
      less.disabled = qty <= 1;
      const more = button('+', 'quiet fm-step', () => set(qty + 1));
      more.setAttribute('aria-label', 'One more');
      more.disabled = qty >= r.qty;
      const all = button('All', 'quiet fm-step', () => set(r.qty));
      all.disabled = qty >= r.qty;
      acts.append(less, el('span', 'fm-qty', String(qty)), more, all);
    }
    acts.append(priced('Sell', qty * r.price, 'primary fm-sell', () => void once(() => sell(r, qty))));
    box.append(acts);
    return box;
  }

  function sellTab(): HTMLElement[] {
    if (rows.length === 0) return [el('p', 'fm-line', 'No fish in your bag. The pond is right behind you: whatever you catch, I buy.')];
    return rows.map((r) => sellRow(r, picked?.key === rowKey(r)));
  }

  function sellAll(): void {
    void once(() => confirmAll(false));
  }

  async function confirmAll(changed: boolean): Promise<void> {
    const stock = rows;
    const offer = bulkFishRows(stock);
    const options = el('div', 'fm-options');
    const checked = new Set<FishRow>();
    const selected = () => sellAllLines(offer, r => checked.has(r));
    for (const r of offer) {
      if (!r.kept) continue;
      const label = el('label');
      const tick = el('input');
      tick.type = 'checkbox';
      tick.disabled = r.why === 'heart';
      tick.addEventListener('change', () => {
        if (tick.checked) checked.add(r);
        else checked.delete(r);
      });
      const reason = tick.disabled ? '♥ Always kept' : r.why === 'rare' ? r.rank.replace('_', ' ') :
        r.why === 'record' ? 'Record' : r.why === 'possible' ? 'Possible record' : 'Aquarium';
      const words = el('span', 'fm-words', r.kept + ' × ' + r.name);
      words.append(el('span', 'fm-sub', sizeWord(r) + ' · ' + reason));
      label.append(tick, words);
      options.append(label);
    }
    const ok = await confirmBuy(ui, {
      title: changed ? 'Fish changed. Sell these fish?' : 'Sell these fish?', name: '', price: 0, yes: 'Sell', no: 'Not now',
      detail: offer.some(r => r.kept && r.why !== 'heart') ? 'Tick any extras to sell them too.' : stayText(offer),
      extra: options,
      selection(update) {
        const refresh = () => {
          const lines = selected();
          update(fishCount(lines), fishSaleGems(lines), lines.length > 0);
        };
        options.addEventListener('change', refresh);
        refresh();
      },
    });
    if (!ok) return;
    const changedStock = await pay(selected(), { stock, checked: [...checked], bulk: true });
    if (changedStock && panels.open === 'fishmonger' && tab === 'sell' && rows.some(r => r.why !== 'heart')) {
      await confirmAll(true);
    }
  }

  const useBait = (b: ShopBait): void => {
    setBagBait({ dish: b.id, family: 'any' });
    audio3d.sfx('click');
    said = `${b.name} is on your hook.`;
    draw();
  };

  function baitRow(b: ShopBait): HTMLElement {
    const have = bag[b.id] ?? 0;
    const onHook = bagBait()?.dish === b.id;
    const box = el('div', `fm-row rk-card-${b.rank}`);
    box.dataset.bait = b.id;
    const head = el('div', 'fm-head');
    const words = el('span', 'fm-words');
    words.append(rarityNameEl(b.name, b.rank), el('span', 'fm-sub', b.gives));
    head.append(picture(b.id, b.rank), words);
    const acts = el('div', 'fm-acts');
    const use = button(onHook ? 'On hook' : 'Use', 'quiet fm-use', () => useBait(b));
    use.disabled = onHook || have === 0;
    acts.append(el('span', 'fm-have', `You have ${have}`), ...(have > 0 ? [use] : []), priced('Buy', b.price, 'primary fm-buy', () => void once(() => buy(b))));
    box.append(head, acts);
    return box;
  }

  async function buy(b: ShopBait): Promise<void> {
    const a = await confirmBuy(ui, {
      title: 'Buy bait?', name: b.name, detail: baitEffectText('any', b.id), price: b.price, gold: gems, image: materialIconUrl(b.id), more: { label: `Buy ${PACK}`, price: b.price * PACK },
    });
    if (!a) return;
    const qty = a === 'more' ? PACK : 1;
    if (!(await api.buyBait(b.id, qty))) said = 'That did not work. Try again.';
    else {
      audio3d.sfx('collect');
      h.changed();
      const free = !bagBait();
      await load();
      if (free) setBagBait({ dish: b.id, family: 'any' });
      said = `${qty} × ${getMaterialType(b.id).name} in your bag${free ? ', one on your hook' : ''}.`;
      return draw();
    }
    await load();
  }

  const baitTab = (): HTMLElement[] => [...SHOP_BAITS.map(baitRow), el('p', 'fm-line', 'No bait? A bare hook always catches something too. One bait goes with every cast.')];

  const tradeName = (t: FishTrade): string => (t.kind === 'rod' ? getPiece(t.id as 'merrow_rod').name : getClothing(t.id)?.name ?? t.id);
  const tradeRank = (t: FishTrade): FishRow['rank'] => (t.id === 'star_rod' ? 'legendary' : t.kind === 'rod' ? 'ultra_rare' : getClothing(t.id)?.rank ?? 'rare');
  const tradeUrl = (t: FishTrade): string => (t.kind === 'rod' ? gearIconUrl(t.id as 'merrow_rod') : clothingIconUrl(t.id)) ?? '';
  const boxOf = (url: string, rank: FishRow['rank']): HTMLElement => {
    const box = iconBox(url, 'fm-pic');
    box.style.setProperty('--rank-color', PALETTE[RANK_COLORS[rank]] ?? '#ffffff');
    return box;
  };
  /** '6' with a scale beside it; red when the bag holds too few. */
  const scales = (n: number, cls = ''): HTMLElement => {
    const e = el('span', `fm-scales${cls}`);
    const i = document.createElement('img');
    i.src = materialIconUrl('merrow_scale');
    i.alt = 'merrow scales';
    e.append(i, String(n));
    return e;
  };

  async function trade(t: FishTrade): Promise<void> {
    for (const q of tradeQuestions(t)) if (!(await confirmBuy(ui, { ...q, image: t.kind === 'sale' ? materialIconUrl('drowned_star') : tradeUrl(t) }))) return;
    if (!(await api.fishTrade(t.id, takesStar(t)))) said = 'That did not work. Try again.';
    else {
      const paid = t.kind === 'sale' ? -t.gems : 0;
      said = t.kind === 'sale' ? `Sold for ${paid} gems. The fishmonger holds it as if it could break.` : t.kind === 'rod' ? `The ${tradeName(t)} is yours. It is in your hand at the next cast.` : `${tradeName(t)} is in your bag. Double-tap it there to wear it.`;
      audio3d.sfx(paid ? 'coins' : 'collect');
      if (takesStar(t)) audio3d.fishCue('landed', 0, 'legendary');
      h.sold(paid || 100);
      h.changed();
    }
    await load();
    shell.body.scrollTop = 0;
  }

  function tradeRow(t: FishTrade): HTMLElement {
    const why = fishTradeProblem({ player: who! } as GameState, t.id);
    const box = el('div', `fm-row rk-card-${tradeRank(t)}`);
    box.dataset.trade = t.id;
    const head = el('div', 'fm-head');
    const words = el('span', 'fm-words');
    words.append(rarityNameEl(tradeName(t), tradeRank(t)), el('span', 'fm-sub', t.gives));
    head.append(boxOf(tradeUrl(t), tradeRank(t)), words);
    const have = t.kind === 'clothing' ? who!.wardrobe[t.id] ?? 0 : 0;
    const acts = el('div', 'fm-acts');
    const n = t.materials.merrow_scale ?? 0;
    acts.append(el('span', 'fm-have', why === 'have' ? (who!.gear.includes(t.id as 'merrow_rod') ? 'Yours' : 'Your rod is better') : have > 0 ? `You have ${have}` : ''));
    if (why !== 'have') {
      acts.append(scales(n, (bag.merrow_scale ?? 0) < n ? ' short' : ''));
      if (t.gems > 0) acts.append(priceTag(t.gems, gems, 'gems', 'payGem'));
      const go = button('Trade', 'primary fm-trade', () => void once(() => trade(t)));
      go.disabled = why !== null;
      acts.append(go);
    }
    box.append(head, acts);
    return box;
  }

  /** The Drowned Star in your bag: its two ways. */
  function starCard(): HTMLElement {
    const [rod, sale] = [getFishTrade('star_rod')!, getFishTrade('star_sale')!];
    const why = fishTradeProblem({ player: who! } as GameState, 'star_rod');
    const box = el('div', 'fm-row fm-star rk-card-legendary');
    box.dataset.trade = 'drowned_star';
    const head = el('div', 'fm-head');
    const words = el('span', 'fm-words');
    words.append(rarityNameEl('Drowned Star', 'legendary'), el('span', 'fm-sub', why === 'have' ? 'You already have its rod. Keep this one, or sell it.' : 'Put it on a rod, the best there is, or sell it.'));
    head.append(boxOf(materialIconUrl('drowned_star'), 'legendary'), words, boxOf(tradeUrl(rod), 'legendary'));
    const acts = el('div', 'fm-acts');
    acts.append(priced('Sell', -sale.gems, 'quiet fm-star-sell', () => void once(() => trade(sale))));
    if (why !== 'have') {
      const n = rod.materials.merrow_scale ?? 0;
      const go = button('Make rod', 'primary fm-star-rod', () => void once(() => trade(rod)));
      go.disabled = why !== null;
      acts.append(scales(n, (bag.merrow_scale ?? 0) < n ? ' short' : ''), go);
    }
    box.append(head, acts);
    return box;
  }

  function gearTab(): HTMLElement[] {
    if (!who) return [];
    const n = bag.merrow_scale ?? 0;
    const purse = el('p', 'fm-line fm-purse');
    purse.append(scales(n), el('span', '', n > 0 ? `merrow ${many(n, 'scale')} in your bag.` : 'Now and then a merrow scale comes up with your fish. I trade gear for those.'));
    return [...((bag.drowned_star ?? 0) > 0 ? [starCard()] : []), purse, ...FISH_TRADES.filter((t) => !takesStar(t)).map(tradeRow)];
  }

  function draw(): void {
    mark(tab);
    shell.title.textContent = TITLES[tab];
    const line = el('p', 'fm-said', said);
    line.setAttribute('role', 'status');
    shell.body.replaceChildren(...(said ? [line] : []), ...(tab === 'sell' ? sellTab() : tab === 'bait' ? baitTab() : gearTab()));
    shell.strip.replaceChildren();
    if (tab !== 'sell' || !rows.some(r => r.why !== 'heart')) return;
    const lines = sellAllLines(bulkFishRows(rows));
    shell.strip.append(lines.length
      ? priced('Sell all · ' + fishCount(lines), fishSaleGems(lines), 'primary fm-all', sellAll)
      : button('Choose fish', 'quiet fm-choose', sellAll));
  }

  panels.add('fishmonger', shell.el, () => {
    said = '';
    picked = null;
    draw();
    void load();
  });
  return {
    open(to: Tab = 'sell'): void {
      tab = to;
      panels.show('fishmonger');
    },
    /** The bag changed elsewhere while the counter is open. */
    refresh: () => (panels.open === 'fishmonger' ? load() : Promise.resolve()),
  };
}
