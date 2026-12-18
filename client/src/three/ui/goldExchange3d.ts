// GOLD EXCHANGE (owner 2 Dec, shared/src/goldFurni.ts): a small Lantern Dark panel that turns wallet gold into display pieces (coins, a
// coin bag, an ingot, a gold stack, a vault chest) and melts pieces from the bag back into gold. Lossless, no fee; every action asks first
// (ui/confirmBuy.ts) and goes through GameAPI (mintGold / meltGold). Hidden while the exchange is off (GOLD_FURNI_ENABLED): then it opens
// only from the Settings > Debug row, which turns it on for the session and grants test gold. The item card of a gold piece gets an
// Exchange button while it is on. No rules here.
import { getFurnitureType, type GameAPI, type GoldExchangeView, type GoldPieceId } from '@pixel-hotel/shared';
import { cheatsAllowed } from '../../api/cheatGate.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, textButton } from '../../ui/dom.ts';
import { setItemCardExtra } from '../../ui/itemCard.ts';
import { furnitureIconUrl } from '../../ui/itemIcon.ts';
import { iconBox, panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import type { Toast } from '../../ui/toast.ts';
import type { GameMenu } from '../core/gameMenu3d.ts';
import './goldExchange3d.css';

export interface GoldExchange3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  /** The Menu (for the Debug row). */
  menu: GameMenu;
  /** The wallet or the bag changed (the HUD gold pill, the bag). */
  changed(gold: number): void;
}

/** Test gold the Debug row grants each time. */
export const GOLD_FURNI_DEBUG_GRANT = 500;

export function setupGoldExchange3d(h: GoldExchange3dHooks) {
  const { api, ui, panels, toast } = h;
  const shell = panelShell(ui, 'gold-exchange-panel', 'Gold exchange');
  const purse = el('div', 'gx-purse');
  const tiles = el('div', 'gx-tiles');
  const pick = el('div', 'gx-pick');
  const qtyText = el('span', 'gx-qty', '1');
  const minus = textButton('-', () => setQty(qty - 1), 'gx-step');
  const plus = textButton('+', () => setQty(qty + 1), 'gx-step');
  minus.setAttribute('aria-label', 'One less');
  plus.setAttribute('aria-label', 'One more');
  const stepper = el('div', 'gx-stepper');
  stepper.append(minus, qtyText, plus);
  const note = el('div', 'catalog-sub gx-note', 'Coins and gold you can place in your rooms and trade. Melting them back gives exactly the same gold.');
  shell.body.append(purse, tiles, pick, stepper, note);
  const mintBtn = textButton('Exchange', () => void mint(), 'gx-mint');
  const meltBtn = textButton('Melt back', () => void melt(), 'quiet gx-melt');
  const actions = el('div', 'gx-actions');
  actions.append(mintBtn, meltBtn);
  shell.frame.append(actions);

  let view: GoldExchangeView | null = null;
  let chosen: GoldPieceId = 'coin_bronze';
  let qty = 1;
  /** Cached for the item card (it is built synchronously). */
  let enabled = false;

  const row = () => view?.rows.find((r) => r.id === chosen) ?? null;
  const nameOf = (id: string): string => getFurnitureType(id).name;

  function setQty(n: number): void {
    const r = row();
    const max = Math.max(1, Math.max(r?.canMint ?? 0, r?.inBag ?? 0));
    qty = Math.max(1, Math.min(max, n));
    draw();
  }

  function draw(): void {
    if (!view) return;
    purse.textContent = `Gold: ${view.gold}   In pieces and gold: ${view.total}`;
    tiles.replaceChildren(
      ...view.rows.map((r) => {
        const b = el('button', `btn gx-tile${r.id === chosen ? ' on' : ''}`);
        b.type = 'button';
        b.title = `${nameOf(r.id)}: ${r.gold} gold`;
        b.setAttribute('aria-label', b.title);
        b.append(iconBox(furnitureIconUrl(r.id), 'gx-icon'), el('span', 'gx-val', String(r.gold)));
        if (r.inBag > 0) b.append(el('span', 'gx-count', `x${r.inBag}`));
        b.addEventListener('click', () => {
          chosen = r.id;
          qty = 1;
          draw();
        });
        return b;
      }),
    );
    const r = row();
    if (!r) return;
    const t = getFurnitureType(r.id);
    pick.replaceChildren(rarityNameEl(t.name, t.rank, 'div'), el('div', 'gx-line', `Holds ${r.gold} gold. In your bag: ${r.inBag}.`));
    qtyText.textContent = String(qty);
    mintBtn.textContent = `Exchange ${qty * r.gold} gold`;
    mintBtn.disabled = !view.enabled || r.canMint < qty;
    meltBtn.textContent = `Melt ${qty} back`;
    meltBtn.disabled = !view.enabled || r.inBag < qty;
  }

  async function refresh(): Promise<void> {
    view = await api.goldExchange();
    enabled = view.enabled;
    setQty(qty);
  }

  function done(next: GoldExchangeView | null, okText: string): void {
    if (!next) {
      toast('Did not work: check your gold and bag.');
      return void refresh();
    }
    view = next;
    toast(okText);
    h.changed(next.gold);
    setQty(qty);
  }

  async function mint(): Promise<void> {
    const r = row();
    if (!view || !r) return;
    const n = qty;
    const ok = await confirmBuy(ui, {
      name: `${n} x ${nameOf(r.id)}`,
      detail: `Turns ${n * r.gold} gold into ${n} ${n === 1 ? 'piece' : 'pieces'} in your bag. Melt them back any time for the same gold.`,
      price: n * r.gold,
      currency: 'gold',
      gold: view.gold,
      image: furnitureIconUrl(r.id),
      title: 'Exchange gold?',
      yes: 'Exchange',
    });
    if (ok !== true) return;
    done(await api.mintGold(r.id, n), `${n} x ${nameOf(r.id)} in your bag.`);
  }

  async function melt(): Promise<void> {
    const r = row();
    if (!view || !r) return;
    const n = qty;
    const ok = await confirmBuy(ui, {
      name: `${n} x ${nameOf(r.id)}`,
      detail: `Melts ${n} ${n === 1 ? 'piece' : 'pieces'} from your bag back into ${n * r.gold} gold. Placed pieces must be picked up first.`,
      price: null,
      noPrice: true,
      image: furnitureIconUrl(r.id),
      title: 'Melt back?',
      yes: 'Melt back',
    });
    if (ok !== true) return;
    done(await api.meltGold(r.id, n), `+${n * r.gold} gold.`);
  }

  /** Opens the panel (on a piece: that piece chosen). Refused with a toast while the exchange is off. */
  async function open(id?: string): Promise<void> {
    await refresh();
    if (!view?.enabled) {
      toast('The gold exchange opens later.');
      return;
    }
    if (id && view.rows.some((r) => r.id === id)) chosen = id as GoldPieceId;
    qty = 1;
    panels.show('goldExchange');
    draw();
  }

  panels.add('goldExchange', shell.el, () => void refresh());
  // The item card of a gold piece: an Exchange button while the exchange is on.
  setItemCardExtra((id, close) => {
    if (!enabled || !view?.rows.some((r) => r.id === id)) return null;
    return textButton('Exchange', () => {
      close();
      void open(id);
    });
  });
  // Settings > Debug: turn the exchange on for this session, grant test gold, open the panel. Dev server and local hosts only
  // (cheatGate.ts, tester 18 Dec HIGH 1): a public host never shows the row, and the API call refuses there too.
  if (api.debugGoldFurni && cheatsAllowed()) {
    const grant = api.debugGoldFurni.bind(api);
    h.menu.addSetting(
      () => `Gold exchange: +${GOLD_FURNI_DEBUG_GRANT} test gold`,
      () =>
        void grant(GOLD_FURNI_DEBUG_GRANT).then((v) => {
          view = v;
          enabled = v.enabled;
          h.changed(v.gold);
          void open();
        }),
      'Test: turns the gold exchange on for this session, adds test gold and opens it (coins, bags, ingots as furniture)',
      'Debug',
    );
  }
  void refresh();
  return { open };
}
