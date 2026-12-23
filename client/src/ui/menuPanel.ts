// The Menu panel (step 9t part C): opened by tapping the bar in play mode (when no guest or mess is on it). Two tabs:
//   Serve: one row per order. Matching orders show who and where. A tap serves that guest.
//   (The Sell tab of the trader is gone since 18 Nov: nothing is sold; gold comes from guests and the dungeon.)
//   Menu: every drink and dish the player owns or has set, each with an On/Off switch, a price stepper (- / +) and the stock;
//         out of stock = off the menu. The price hint (one of the four faces and a short line) sits under the price; the last
//         prices guests paid show beside it. An empty menu says how to fill it (brew, cook).
// The rules (the switch) are in shared/src/menuEdit.ts; this file only draws them. NO PRICE SETTING (owner 13 Dec): the price shows as plain information.

import { EMPTY_MENU_HELP, MENU_HISTORY_LENGTH, TAP_CAP, isDrinkId, getMaterialType, riddleOpen, type Guest, type MenuRowView, type MaterialId, type OrderChip, type Tap } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { attachItemTip, tipItem } from './itemTip.ts';
import { materialIconUrl } from './itemIcon.ts';
import { iconBox, panelShell, tabBar } from './panelShell.ts';
import { pixelIcon } from './pixelIcons.ts';
import { rankName } from './rank.ts';
import { TAPS_HINT, mugGauge } from './tapsPanel.ts';
import { moneyWords } from './moneyWord.ts';
import { serveChoice } from './serveChoice.ts';
import { needsTapRefill } from './ordersStripLogic.ts';

export type MenuTab = 'serve' | 'menu';

export interface MenuHooks {
  /** Serve the order of this guest (the avatar fetches it). */
  serve(guestId: number): void;
  /** Switch a drink or dish on or off. */
  toggle(id: MaterialId, on: boolean): void;
  /** Open the Taps panel (step T1: drinks are served from the taps). */
  openTaps(): void;
}

export interface MenuPanel {
  readonly el: HTMLElement;
  /** The tab to show first when the panel opens. */
  setTab(tab: MenuTab): void;
  /** Redraw with the open orders (guests in phase 'order') and the menu rows. */
  update(orders: readonly Guest[], rows: readonly MenuRowView[], queued: readonly number[], taps?: readonly Tap[], chips?: readonly OrderChip[]): void;
}

/** A small picture for a gauge caption. */
function miniIcon(url: string): HTMLElement {
  const img = el('img', 'mini-icon');
  img.src = url;
  img.alt = '';
  return img;
}

export function createMenuPanel(parent: HTMLElement, hooks: MenuHooks): MenuPanel {
  const shell = panelShell(parent, 'workshop-panel menu-panel tabs-named', 'Bar');
  // A tap on the 3D register opens the bar on pointerup. Its delayed click can
  // land on a newly visible control, including Renown or a menu switch.
  let pressedInside = false;
  shell.el.addEventListener('pointerdown', () => { pressedInside = true; }, true);
  shell.el.addEventListener('pointercancel', () => { pressedInside = false; }, true);
  shell.el.addEventListener('click', e => {
    if (e.detail > 0 && !pressedInside) {
      e.preventDefault();
      e.stopPropagation();
    }
    pressedInside = false;
  }, true);
  const list = el('div', 'catalog-list');
  shell.body.append(list);
  attachItemTip(list, parent);
  let tab: MenuTab = 'serve';
  /** The row whose detail (gauge, price mood, last prices) shows; null = all folded. */
  let focus: MaterialId | null = null;
  let orders: readonly Guest[] = [];
  let rows: readonly MenuRowView[] = [];
  let queued: readonly number[] = [];
  let taps: readonly Tap[] = [];
  let stockKnown = false;
  let chips: readonly OrderChip[] = [];
  const mark = tabBar(
    shell.tabs,
    [['serve', 'food', 'Serve'], ['menu', 'journal', 'Menu']] as const,
    (t) => {
      // The till can reopen on Menu after a recipe trip. Re-selecting that tab
      // should leave the player at the open Regulars list, not jump to the taps.
      if (t === 'menu' && t === tab && shell.body.querySelector('.menu-more[open] .regulars-fold[open]')) return;
      tab = t;
      draw();
      shell.body.scrollTop = 0;
    },
  );

  const serveRow = (g: Guest): HTMLElement => {
    const row = el('div', 'catalog-row');
    // 2.13: an unguessed riddle never shows its wish: the words and a Guess button (the tap opens the guess sheet).
    if (riddleOpen(g.order)) {
      const info = el('div', 'catalog-info');
      info.append(el('div', 'catalog-name', 'A riddle'), el('div', 'catalog-sub', g.order!.riddle!.text));
      row.append(el('div', 'catalog-name riddle-mark', '?'), info, textButton('Guess', () => hooks.serve(g.id)));
      return row;
    }
    const item = g.order!.item;
    // The strip allocates each mug or plate once, in patience order. The panel keeps its own row order.
    const chip = chips.find(c => c.guestId === g.id && c.item === item);
    const ready = chip?.state === 'ready';
    const taken = !ready && queued.includes(g.id);
    const bar = chip?.where === 'bar';
    const waiting = g.warned ? 'Waiting a long time!' : 'Waiting to be served.';
    const status = ready
      ? (bar ? 'Mug ready at the bar.' : isDrinkId(item) ? 'Mug ready for the table.' : 'Plate ready for the table.')
      : taken ? 'Queued for service.' : waiting;
    const info = el('div', 'catalog-info');
    info.append(rankName('div', 'catalog-name', getMaterialType(item).name, item));
    const choice = serveChoice(g, orders, chips, queued);
    const blocked = taken && !choice?.canRedirect;
    const refill = !taken && chip && needsTapRefill(chip, chips, stockKnown ? taps : undefined);
    const action = refill ? 'Taps' : blocked ? (choice ? 'Queued' : 'On the way') : ready ? (bar ? 'Hand over' : 'Deliver') : 'Serve';
    const b = textButton(action, () => {
      if (!list.contains(row)) return;
      if (refill) hooks.openTaps();
      else hooks.serve(g.id);
    }, refill ? 'serve-taps' : '');
    if (choice || refill) {
      info.id = 'serve-for-' + g.id;
      const who = choice?.who ?? (bar ? 'Bar' : 'Table');
      const detail = refill ? [g.order!.request && 'Request', 'Tap empty', (g.warned || chip?.urgent) && 'Urgent'].filter(Boolean).join(' · ') : choice!.status;
      info.append(el('div', 'catalog-sub', who), el('div', 'catalog-sub', detail));
      b.setAttribute('aria-describedby', info.id);
    } else info.append(el('div', 'catalog-sub', (ready || taken) && g.warned ? status + ' ' + waiting : status));
    b.disabled = blocked;
    tipItem(row, item);
    row.append(iconBox(materialIconUrl(item)), info, b);
    return row;
  };

  const menuRow = (r: MenuRowView): HTMLElement[] => {
    const row = el('div', `catalog-row menu-row${r.on && r.stock > 0 ? '' : ' off'}`);
    const info = el('div', 'catalog-info');
    const price = el('div', 'menu-price');
    const num = el('span', 'menu-price-num');
    num.append(pixelIcon('gem-small'), el('b', '', String(r.price)));
    num.title = `${r.price} ${moneyWords()}`;
    price.append(num);
    // DECLUTTER: a row is icon, name (+ the stock as a number), its price (information only), switch. The explanation, mood face, stock gauge and
    // the last prices show only for the FOCUSED row (tap the row; a second tap folds it).
    info.append(rankName('div', 'catalog-name', `${getMaterialType(r.id).name} ×${r.stock}`, r.id));
    const sw = textButton(r.on ? 'On' : 'Off', () => hooks.toggle(r.id, !r.on), `menu-switch${r.on ? ' on' : ''}`);
    sw.setAttribute('aria-pressed', String(r.on));
    sw.setAttribute('aria-label', `${getMaterialType(r.id).name}: ${r.on ? 'on the menu' : 'off the menu'}`);
    sw.title = r.on ? 'On the menu (tap to switch off)' : 'Off the menu (tap to switch on)';
    row.append(iconBox(materialIconUrl(r.id)), info, price, sw);
    row.classList.toggle('focused', focus === r.id);
    tipItem(row, r.id); // 3.15b: hold = item card
    row.dataset.item = r.id; // K1 slice 6: the 3D craving star finds the row's drink or dish
    row.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button')) return;
      focus = focus === r.id ? null : r.id;
      draw();
    });
    if (focus !== r.id) return [row];
    const last = r.history.slice(-MENU_HISTORY_LENGTH);
    const detail = el('div', 'menu-detail');
    detail.append(
      ...(isDrinkId(r.id) ? [mugGauge(Math.min(r.stock, TAP_CAP))] : []),
      el('div', 'catalog-sub', r.stock === 0 ? (isDrinkId(r.id) ? 'Not on a tap: load it to serve it.' : 'Out of stock: it is off the menu until you have more.') : `Worth ${r.baseValue} ${moneyWords()}.${isDrinkId(r.id) ? ` ${r.stock} on tap.` : ''}`),
      el('div', 'catalog-sub', last.length > 0 ? `Guests paid: ${last.join(', ')}` : 'Nobody paid for it yet.'),
    );
    return [row, detail];
  };

  const draw = (): void => {
    mark(tab);
    // I2 FIRST 10 MINUTES: the Serve tab shows the orders first; the tavern folds (renown, regulars, fun, cravings) live on the Menu tab (hud3d.css .menu-tab-serve).
    shell.el.classList.toggle('menu-tab-serve', tab === 'serve');
    if (tab === 'serve') {
      const open = orders.filter((g) => g.phase === 'order' && g.order);
      list.replaceChildren(
        ...(open.length > 0
          ? open.map(serveRow)
          : [el('div', 'panel-info', 'No orders right now. Guests sit down and order after a moment; you can also tap a guest or the bubble above them.')]),
      );
      return;
    }
    const empty = !rows.some((r) => r.on && r.stock > 0);
    // The taps at a glance (step T1): what each holds, and a way to the Taps panel.
    const levels = el('div', 'panel-info tap-levels');
    const gauges = el('div', 'tap-levels-list');
    if (taps.length === 0) gauges.append(el('div', '', TAPS_HINT));
    for (const t of taps) {
      const g = el('div', 'tap-levels-item');
      const name = el('span', 'tap-levels-name');
      name.append(miniIcon(materialIconUrl(t.drink)), el('span', '', getMaterialType(t.drink).name), el('b', '', `${t.mugs}/${TAP_CAP}`));
      g.append(name, mugGauge(t.mugs));
      gauges.append(g);
    }
    levels.append(gauges, textButton('Taps', () => hooks.openTaps(), 'tap-levels-open'));
    list.replaceChildren(
      levels,
      ...(empty ? [el('div', 'panel-info menu-empty-help', EMPTY_MENU_HELP)] : []),
      ...rows.flatMap(menuRow),
    );
  };

  draw();
  return {
    el: shell.el,
    setTab(t) { pressedInside = false; tab = t; draw(); },
    update(o, r, q, t, c = []) { orders = o; rows = r; queued = q; chips = c; stockKnown = !!t; if (t) taps = t; draw(); },
  };
}
