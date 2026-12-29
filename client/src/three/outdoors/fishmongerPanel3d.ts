// THE FISHMONGER'S COUNTER (owner 29 Dec 2026: "a way to just sell the fish"): two tabs. SELL: your fish, best paid first; tap one, choose how
// many, or 'Sell all' at the foot. The price is on the row and on the button, and every sale asks once; a rare fish and your record size stay out
// of 'Sell all' and ask in their own words. BAIT: what it costs, what it brings, one or ten at a time; the bait goes on the hook here.
// No rules here: prices, sizes and what is kept back come from shared fishMarket.ts, every sale goes through GameAPI.
import {
  baitEffectText, FISH_SIZE_NAMES, fishRows, fishSaleGems, getMaterialType, RANK_COLORS, PALETTE, sellAllLines, SHOP_BAITS, type FishLine, type FishRow, type GameAPI, type MaterialId, type ShopBait,
} from '@pixel-hotel/shared';
import { confirmBuy, type BuyQuestion } from '../../ui/confirmBuy.ts';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { gemImg, iconBox, panelShell, priceTag, tabBar } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { bagBait, refreshBagBait, setBagBait } from '../game/bagBait.ts';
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

type Tab = 'sell' | 'bait';
/** A pack of bait. */
const PACK = 10;
const many = (n: number, one: string, more = `${one}s`): string => (n === 1 ? one : more);
const sizeWord = (r: Pick<FishRow, 'size'>): string => FISH_SIZE_NAMES[r.size];
export const rowKey = (r: Pick<FishRow, 'id' | 'size'>): string => `${r.id}:${r.size}`;

/** The question before a sale of `qty` of one row (a kept fish asks in its own words). Pure. */
export function saleQuestion(r: FishRow, qty: number): BuyQuestion {
  const price = qty * r.price;
  const base = { name: `${qty > 1 ? `${qty} × ` : ''}${r.name}`, price, yes: 'Sell' };
  if (qty <= r.qty - r.kept) return { ...base, title: 'Sell this fish?', detail: `${sizeWord(r)}, ${r.price} ${many(r.price, 'gem')} each.`, no: 'Not now' };
  if (r.why === 'rare') return { ...base, title: 'Sell a rare fish?', detail: `${sizeWord(r)}. You do not catch this one often.`, no: 'Keep it', risky: true };
  return { ...base, title: 'Sell your best one?', detail: `${sizeWord(r)}: the size of your record. The Fish Book keeps the record.`, no: 'Keep it', risky: true };
}

export function setupFishmongerPanel(h: FishmongerPanelHooks) {
  const { api, ui, panels } = h;
  const shell = panelShell(ui, 'fishmonger', 'Fishmonger');
  let tab: Tab = 'sell';
  let rows: FishRow[] = [];
  let bag: Partial<Record<MaterialId, number>> = {};
  let gems = 0;
  let picked: { key: string; qty: number } | null = null;
  let busy = false;
  /** One line at the top after a sale or a buy. */
  let said = '';
  const mark = tabBar(shell.tabs, [['sell', 'fish', 'Sell'], ['bait', 'rod', 'Bait']] as const, (id: Tab) => {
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

  async function load(): Promise<void> {
    const [inv, p] = await Promise.all([api.getInventory(), api.getPlayer()]);
    bag = inv.materials;
    gems = p.wallet.gems;
    refreshBagBait(bag);
    rows = fishRows({ ...p, materials: bag });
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

  async function sell(lines: readonly FishLine[], q: BuyQuestion, kept: boolean): Promise<void> {
    if (!(await confirmBuy(ui, q))) return;
    const r = await api.sellFish(lines, kept);
    if (!r) said = 'That did not work. Try again.';
    else {
      const n = lines.reduce((a, l) => a + l.qty, 0);
      said = `Sold ${n} fish for ${r.gems} ${many(r.gems, 'gem')}.`;
      audio3d.sfx('coins');
      h.sold(r.gems);
      h.changed();
    }
    await load();
  }

  function sellRow(r: FishRow, on: boolean): HTMLElement {
    const box = el('div', `fm-row rk-card-${r.rank}${on ? ' on' : ''}`);
    box.dataset.fish = rowKey(r);
    const head = el('button', 'fm-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(on));
    const words = el('span', 'fm-words');
    const note = r.why === 'record' ? 'Record, 1 kept' : r.why === 'rare' ? 'Rare, kept back' : '';
    words.append(rarityNameEl(r.name, r.rank), el('span', 'fm-sub', `${sizeWord(r)}${note ? ` · ${note}` : ''}`));
    head.append(picture(r.id, r.rank), words, el('span', 'fm-count', `×${r.qty}`), priceTag(r.price, undefined, 'gems', 'payGem'));
    head.addEventListener('click', () => {
      picked = on ? null : { key: rowKey(r), qty: 1 };
      draw();
    });
    box.append(head);
    if (!on) return box;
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
    acts.append(priced('Sell', qty * r.price, 'primary fm-sell', () => void once(() => sell([{ id: r.id, size: r.size, qty }], { ...saleQuestion(r, qty), image: materialIconUrl(r.id as MaterialId, r.rank) }, qty > r.qty - r.kept))));
    box.append(acts);
    return box;
  }

  function sellTab(): HTMLElement[] {
    if (rows.length === 0) return [el('p', 'fm-line', 'No fish in your bag. The pond is right behind you: whatever you catch, I buy.')];
    return rows.map((r) => sellRow(r, picked?.key === rowKey(r)));
  }

  function sellAll(): void {
    const lines = sellAllLines(rows);
    const n = lines.reduce((a, l) => a + l.qty, 0);
    const stay = rows.reduce((a, r) => a + r.kept, 0);
    void once(() => sell(lines, {
      title: 'Sell all these fish?', name: `${n} fish`, price: fishSaleGems(lines), yes: 'Sell', no: 'Not now',
      detail: stay > 0 ? `${stay} ${many(stay, 'fish stays', 'fish stay')} in your bag: rare ones and your record size.` : 'Everything in the list.',
      image: materialIconUrl(lines[0]!.id as MaterialId),
    }, false));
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

  function draw(): void {
    mark(tab);
    shell.title.textContent = tab === 'sell' ? 'Sell fish' : 'Buy bait';
    const line = el('p', 'fm-said', said);
    line.setAttribute('role', 'status');
    shell.body.replaceChildren(...(said ? [line] : []), ...(tab === 'sell' ? sellTab() : baitTab()));
    const lines = tab === 'sell' ? sellAllLines(rows) : [];
    shell.strip.replaceChildren(...(lines.length > 0 ? [priced('Sell all', fishSaleGems(lines), 'primary fm-all', sellAll)] : []));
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
