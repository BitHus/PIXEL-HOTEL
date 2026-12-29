// TRADE WINDOW (3D, owner 1 Dec night, docs/PLAN-TRADE.md): the two-column trade window (your offer / their offer, Lock, Accept,
// the countdown, rarity names, the item card on a tap) run by the pure rules in shared/src/trade.ts.
// DEBUG ONLY for now (?tradetest): the partner is a local pretend trader (tradePartner.ts) that mirrors your offer. NOTHING changes
// hands: the bag is only read (to list what you could offer) and a finished test trade says so. Real trades wait for the server (P5).
import {
  lineBlocked,
  lineFacts,
  lineItemId,
  requestTrade,
  tickTrade,
  tradeStep,
  type GameAPI,
  type Inventory,
  type MaterialId,
  type TradeAction,
  type TradeError,
  type TradeLine,
  type TradeSession,
} from '@pixel-hotel/shared';
import { bagPriority, materialTab } from './inventoryModel3d.ts';
import { el, textButton } from '../../ui/dom.ts';
import { openItemCard } from '../../ui/itemCard.ts';
import { attachItemTip, tipItem } from '../../ui/itemTip.ts';
import { clothingIconUrl, furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox, panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rarityNameEl } from '../../ui/rarityName.ts';
import type { Toast } from '../../ui/toast.ts';
import { mirrorOffer, PARTNER_DELAY_MS, TEST_PARTNER_ID, TEST_PARTNER_NAME, tradeStatus, tradeWarnings } from './tradePartner.ts';
import './trade3d.css';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

export interface Trade3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
}

/** The own side's id in a test trade (the real id comes from the server later). */
const ME = 1;
const ERROR_TEXT: Record<TradeError, string> = {
  not_in_trade: 'You are not in this trade.',
  wrong_phase: 'Not now.',
  not_yours: 'Not yours to answer.',
  too_soon: 'Wait a moment: an offer just changed.',
  empty: 'Put something in first.',
  countdown: 'Wait for the countdown.',
  lookalike: 'Refused: swapping an item for a look-alike. Take it out, or cancel the trade.',
  bad_offer: 'That does not fit in the window.',
};
const BLOCK_TEXT = { untradeable: 'Bound to you', rank_blocked: 'Legendary: not tradeable yet', unknown_item: 'Unknown', not_owned: 'Not in your bag', bad_offer: '', worn: 'Take it off first' } as const;

const iconOf = (l: TradeLine): string =>
  l.kind === 'material' ? materialIconUrl(l.id) : l.kind === 'clothing' ? clothingIconUrl(l.id) : furnitureIconUrl(l.typeId);

export function setupTrade3d(h: Trade3dHooks) {
  const { api, ui, panels, toast } = h;
  const shell = panelShell(ui, 'trade-panel', `Trade with ${TEST_PARTNER_NAME} (test)`);
  const status = el('div', 'trade-status');
  const warn = el('div', 'trade-warn');
  const cols = el('div', 'trade-cols');
  const mineCol = el('div', 'trade-col trade-mine');
  const theirCol = el('div', 'trade-col trade-theirs');
  cols.append(mineCol, theirCol);
  const bagHead = el('div', 'catalog-sub', 'Tap to add from your bag:');
  const bag = el('div', 'trade-bag');
  const note = el('div', 'catalog-sub trade-note', 'Test partner only: nothing changes hands.');
  shell.body.append(status, cols, warn, bagHead, bag, note);
  attachItemTip(shell.body, ui);
  const lockBtn = textButton('Lock', () => act({ t: sOf().sides[0].locked ? 'unlock' : 'lock', by: ME }));
  const acceptBtn = textButton('Accept', () => act({ t: 'accept', by: ME }), 'trade-accept');
  // Cancel any time (the window closes); after a finished or cancelled trade the same button is Close.
  const cancelBtn = textButton('Cancel', () => {
    if (session && session.phase !== 'done' && session.phase !== 'cancelled' && act({ t: 'cancel', by: ME })) toast('Trade cancelled.');
    panels.close();
  }, 'quiet');
  const actions = el('div', 'trade-actions');
  actions.append(lockBtn, acceptBtn, cancelBtn);
  shell.frame.append(actions);

  let session: TradeSession | null = null;
  let inv: Inventory | null = null;
  let timer = 0;
  let partnerTimer = 0;
  let nextId = 1;
  const sOf = (): TradeSession => session!;

  function act(a: TradeAction): boolean {
    if (!session) return false;
    const r = tradeStep(session, a, Date.now());
    if (!r.ok) {
      if (a.by === ME) toast(ERROR_TEXT[r.error]);
      return false;
    }
    const before = session;
    session = r.session;
    if (session.phase === 'done' && before.phase !== 'done') toast('Test trade done: nothing changed hands.');
    draw();
    if (a.by === ME) partnerReact();
    return true;
  }

  /** The pretend partner: mirrors your offer, locks after you, accepts after you. */
  function partnerReact(): void {
    window.clearTimeout(partnerTimer);
    partnerTimer = window.setTimeout(() => {
      if (!session) return;
      session = tickTrade(session, Date.now());
      const [me, them] = session.sides;
      const want = mirrorOffer(me.offer);
      if (session.phase === 'open' && JSON.stringify(want) !== JSON.stringify(them.offer)) act({ t: 'set_offer', by: TEST_PARTNER_ID, offer: want });
      else if (session.phase === 'open' && me.locked && !them.locked) act({ t: 'lock', by: TEST_PARTNER_ID });
      else if (session.phase === 'confirm' && me.accepted && !them.accepted) act({ t: 'accept', by: TEST_PARTNER_ID });
      else draw();
    }, PARTNER_DELAY_MS);
  }

  /** One offer row: icon, name in its rarity style, amount; tap the name = the item card; your rows have a minus. */
  function row(l: TradeLine, mine: boolean, changed: boolean): HTMLElement {
    const f = lineFacts(l);
    const r = el('div', `trade-row${changed ? ' is-new' : ''}`);
    r.append(iconBox(iconOf(l), 'trade-icon'));
    const name = el('button', 'trade-name');
    name.type = 'button';
    name.append(rarityNameEl(f?.name ?? lineItemId(l), f?.rank ?? 'common'));
    if (l.kind !== 'furniture') name.append(el('span', 'trade-qty', ` x${l.qty}`));
    name.addEventListener('click', () => openItemCard(ui, lineItemId(l)));
    tipItem(name, lineItemId(l));
    r.append(name);
    if (mine) r.append(textButton('−', () => removeOne(l), 'small trade-minus'));
    return r;
  }

  const sameLine = (a: TradeLine, b: TradeLine): boolean => a.kind === b.kind && lineItemId(a) === lineItemId(b) && (a.kind !== 'furniture' || (b.kind === 'furniture' && a.uid === b.uid));

  function removeOne(l: TradeLine): void {
    const offer = sOf().sides[0].offer.flatMap((x) => (!sameLine(x, l) ? [x] : x.kind !== 'furniture' && x.qty > 1 ? [{ ...x, qty: x.qty - 1 }] : []));
    act({ t: 'set_offer', by: ME, offer });
  }

  function addOne(l: TradeLine): void {
    const blocked = lineBlocked(l);
    if (blocked) return toast(BLOCK_TEXT[blocked]);
    act({ t: 'set_offer', by: ME, offer: [...sOf().sides[0].offer, l] });
  }

  function column(host: HTMLElement, title: string, offer: readonly TradeLine[], mine: boolean, locked: boolean, accepted: boolean): void {
    const s = sOf();
    const e = s.lastEdit;
    const head = el('div', 'trade-col-head');
    head.append(el('span', 'catalog-name', title), el('span', `trade-badge${locked ? ' on' : ''}`, accepted ? 'Accepted' : locked ? 'Locked' : 'Open'));
    const list = el('div', 'trade-list');
    for (const l of offer) list.append(row(l, mine, !mine && e !== null && e.side === 1 && e.added.some((x) => sameLine(x, l))));
    if (offer.length === 0) list.append(el('div', 'catalog-sub', mine ? EMPTY_LINES.tradeMine : EMPTY_LINES.tradeTheirs));
    host.replaceChildren(head, list);
  }

  function drawBag(): void {
    bag.replaceChildren();
    if (!inv) return;
    const offered = sOf().sides[0].offer;
    const left = (l: TradeLine): number => {
      const o = offered.find((x) => sameLine(x, l));
      return l.kind === 'furniture' ? (o ? 0 : 1) : l.qty - (o && o.kind !== 'furniture' ? o.qty : 0);
    };
    const lines: TradeLine[] = [
      ...(Object.entries(inv.materials) as [MaterialId, number | undefined][]).flatMap(([id, n]): TradeLine[] => ((n ?? 0) > 0 ? [{ kind: 'material', id, qty: n ?? 0 }] : [])),
      ...inv.furniture.map((f): TradeLine => ({ kind: 'furniture', uid: f.uid, typeId: f.typeId })),
    ];
    const priority = (l: TradeLine) => bagPriority(l.kind === 'material' ? materialTab(l.id) : 'other', lineItemId(l));
    lines.sort((a, b) => priority(a) - priority(b));
    for (const l of lines) {
      const n = left(l);
      if (n <= 0) continue;
      const blocked = lineBlocked(l);
      const b = el('button', `slot trade-slot${blocked ? ' is-blocked' : ''}`);
      b.type = 'button';
      const f = lineFacts(l);
      b.title = `${f?.name ?? lineItemId(l)}${blocked ? `: ${BLOCK_TEXT[blocked]}` : ''}`;
      const img = el('img', 'slot-icon');
      img.src = iconOf(l);
      img.alt = '';
      b.append(img);
      if (l.kind !== 'furniture') b.append(el('span', 'slot-count', String(n)));
      if (f) b.dataset.rarity = f.rank;
      tipItem(b, lineItemId(l)); // 3.15b: hold a slot = item card
      b.addEventListener('click', () => addOne(l.kind === 'furniture' ? l : { ...l, qty: 1 }));
      bag.append(b);
    }
  }

  function draw(): void {
    if (!session) return;
    const at = Date.now();
    session = tickTrade(session, at);
    const s = session;
    const [me, them] = s.sides;
    status.textContent = tradeStatus(s, 0, at);
    column(mineCol, 'Your offer', me.offer, true, me.locked, me.accepted);
    column(theirCol, `${TEST_PARTNER_NAME}`, them.offer, false, them.locked, them.accepted);
    warn.replaceChildren(...tradeWarnings(s, 0).map((w) => el('div', 'trade-warn-line', w)));
    const live = s.phase === 'open' || s.phase === 'countdown' || s.phase === 'confirm';
    lockBtn.textContent = me.locked ? 'Unlock' : 'Lock';
    lockBtn.disabled = !live;
    acceptBtn.disabled = s.phase !== 'confirm' || me.accepted;
    acceptBtn.textContent = s.phase === 'countdown' ? `Accept ${Math.max(1, Math.ceil(((s.countdownEndsAt ?? at) - at) / 1000))}` : 'Accept';
    cancelBtn.textContent = live || s.phase === 'request' ? 'Cancel' : 'Close';
    bagHead.hidden = !live;
    bag.hidden = !live;
    if (live) drawBag();
  }

  async function open(): Promise<void> {
    inv = await api.getInventory();
    const at = Date.now();
    // The test partner says yes at once (a real request waits for the other player, TRADE_REQUEST_TTL_MS).
    const asked = requestTrade(nextId++, ME, TEST_PARTNER_ID, at);
    const r = tradeStep(asked, { t: 'accept_request', by: TEST_PARTNER_ID }, at);
    session = r.ok ? r.session : asked;
    panels.show('trade');
    draw();
  }

  panels.add(
    'trade',
    shell.el,
    () => {
      window.clearInterval(timer);
      timer = window.setInterval(draw, 250);
    },
    () => {
      window.clearInterval(timer);
      window.clearTimeout(partnerTimer);
      session = null; // closing the window cancels a test trade (a real one sends 'cancel' to the server)
    },
  );

  return { open };
}
