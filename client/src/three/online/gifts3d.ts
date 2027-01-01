// L20 GIFTS (owner 8 Dec: "like Habbo, but the other player RECEIVES it; you can never put it in their room"). The wiring: the player
// card's Gift button opens a PICKER of the giftable bag things (common only, shared net/gift.ts) -> confirm -> the thing leaves the bag
// (GameAPI.giftTake, ledger 'gift') -> the server keeps the gift (cloud giftSend, once-only key) -> settled (GameAPI.giftSettle). A
// send whose answer got lost is sent again with the same key (GIFT_RETRY_MS), a refusal refunds it. The GIFT BOX (Menu tile 'Gifts'):
// each gift Open (server claim -> GameAPI.giftReceive, once per id -> ack) or Refuse (back to the giver); a switch 'Gifts from others'.
// An opened gift that was not acknowledged yet (a crash, a lost answer) is finished by itself at the next look. No free text anywhere.
// HOOK (artist / ui): Lantern Dark .ui-panel + classes gf3d-* (gifts3d.css); a gift line carries data-rank.
import './onlineCards3d.css';
import './gifts3d.css';
import { canRetryGift, giftErrorText, giftFacts, giftForAccount, newGiftKey, type GameAPI, type GiftItem, type GiftOut, type GiftView } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import { el, textButton } from '../../ui/dom.ts';
import { furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox } from '../../ui/panelShell.ts';
import { GIFT_POLL_MS, GIFT_RETRY_MS, giftLine, giftName, giftTileLabel, newGiftIds, sendOutcome } from './giftsModel.ts';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

/** ONLINE POLISH 8 Dec: the thing's real bag icon in a rank-framed slot (the same picture as the bag), or a plain slot for an unknown id. */
function giftIcon(item: GiftItem, cls = ''): HTMLElement {
  const rank = giftFacts(item)?.rank ?? 'common';
  let url = '';
  try {
    url = item.kind === 'material' ? materialIconUrl(item.id, rank) : furnitureIconUrl(item.typeId, rank);
  } catch {
    url = '';
  }
  const box = url ? iconBox(url, `gf3d-icon rank-${rank} ${cls}`) : el('div', `slot gf3d-icon rank-${rank} ${cls}`);
  box.setAttribute('aria-hidden', 'true');
  return box;
}

export interface Gifts3dDeps {
  ui: HTMLElement;
  api: GameAPI;
  cloud: CloudApi;
  toast(text: string): void;
  /** True while a named account is signed in on this device (gifts need one). */
  ready(): boolean;
  /** The Menu tile (made once). */
  addTile(label: string, title: string, on: () => void): HTMLButtonElement;
}

export interface Gifts3d {
  /** The player card's Gift button: pick a thing for this public name. */
  pickFor(name: string): void;
  openBox(): void;
  close(): void;
  tick(now: number): void;
  /** Another account (or none) on this device: the box, the count and the switch of the last one go. */
  reset(): void;
  /** JOB 6: gifts waiting in the box (looks once if not looked yet; waits up to WAIT_READY_MS for the sign in); null = no gifts here. */
  waiting(): Promise<number | null>;
  /** e2e: the last box seen. */
  readonly box: readonly GiftView[];
}

export function createGifts3d(d: Gifts3dDeps): Gifts3d {
  let panel: HTMLElement | null = null;
  let box: GiftView[] = [];
  let serverOn = false;
  let giftsOff = false;
  let sentToday = 0;
  let polledAt = -Infinity;
  let retriedAt = -Infinity;
  let busy = false;
  const seen = new Set<number>();
  const missingReceipts = new Set<string>();
  let firstLook = true;

  const tile = d.addTile(giftTileLabel(0), 'Gifts: open or refuse gifts other players sent you', () => openBox());
  /** The gift box while it is the open panel (null or stale: closed, or the picker is up). */
  let boxPanel: HTMLElement | null = null;
  const redrawBox = (): void => {
    if (panel && panel === boxPanel) renderBox();
  };
  function openBox(): void {
    renderBox(); // at once, with what we know; fresh when the server answered
    void refresh(performance.now()).then(redrawBox);
  }
  const showTile = (on: boolean): void => {
    tile.style.display = on ? '' : 'none'; // not [hidden]: the card style sets display
  };
  showTile(false);
  const syncTile = (): void => {
    showTile(serverOn && d.ready());
    const label = tile.querySelector('.gm3d-label');
    if (label) label.textContent = giftTileLabel(box.length);
    // JOB 6: the tile's red dot (it shows on the Menu button too, core/hudBadges.ts) while a gift waits.
    const dot = tile.querySelector<HTMLElement>('.new-dot');
    if (dot) dot.hidden = !(serverOn && d.ready()) || box.length === 0;
  };

  function close(): void {
    panel?.remove();
    panel = null;
  }
  function frame(title: string): HTMLElement {
    close();
    const p = el('div', 'ui-panel gf3d-panel');
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', title);
    const head = el('div', 'gf3d-head');
    const x = textButton('×', () => close(), 'gf3d-close');
    x.setAttribute('aria-label', 'Close');
    head.append(el('div', 'gf3d-title', title), x);
    p.append(head);
    for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel'] as const) p.addEventListener(ev, (e) => e.stopPropagation());
    d.ui.append(p);
    panel = p;
    return p;
  }
  /** One gift line: the icon slot + the text (the text keeps its own span so e2e reads it whole). */
  const line = (item: GiftItem, text: string): HTMLElement => {
    const row = el('div', 'gf3d-item');
    row.dataset.rank = giftFacts(item)?.rank ?? 'common';
    const t = el('div', 'gf3d-line', text);
    t.dataset.rank = row.dataset.rank;
    row.append(giftIcon(item), t);
    return row;
  };

  /** Sends one pending gift (first time or again); settles it on a final answer. */
  async function deliver(gift: GiftOut, first: boolean): Promise<void> {
    const { key, to, item } = gift;
    const mine = account;
    const sender = await d.cloud.giftAccount();
    if (mine !== account || !sender || !giftForAccount(key, sender.tag) || !sender.current()) return;
    if (!canRetryGift(gift, Date.now())) {
      // The server might already have deleted the receipt. Neither resend
      // nor refund without proof, even if an older server rejects the lookup.
      const receipt = await d.cloud.giftReceipt(key);
      if (mine !== account || !sender.current()) return;
      if (receipt.ok) await d.api.giftSettle(key, true);
      else if (receipt.error === 'gone') missingReceipts.add(key);
      return;
    }
    const r = await d.cloud.giftSend(to, item, key);
    if (r.ok) {
      await d.api.giftSettle(key, true);
      if (mine !== account || !sender.current()) return;
      sentToday++;
      if (first) d.toast(`Your gift is on its way to ${to}`);
      return;
    }
    if (sendOutcome(r.error) === 'retry') {
      if (first && mine === account && sender.current()) d.toast('No connection: the gift goes out later.');
      return;
    }
    await d.api.giftSettle(key, false);
    if (mine !== account || !sender.current()) return;
    d.toast(`${giftErrorText(r.error)}. ${giftName(item)} is back in your bag`);
  }

  async function pickFor(name: string): Promise<void> {
    const mine = account;
    await refresh(performance.now());
    if (mine !== account) return;
    if (!serverOn) return d.toast(giftErrorText('off'));
    const sender = await d.cloud.giftAccount();
    const pending = await d.api.giftsOut();
    if (mine !== account) return;
    if (!sender?.current()) return d.toast(giftErrorText('blocked'));
    if (sentToday >= 1 || pending.some(o => giftForAccount(o.key, sender.tag) && canRetryGift(o, Date.now()))) return d.toast(giftErrorText('daily_cap'));
    const items = await d.api.giftable();
    if (mine !== account || !sender.current()) return;
    const p = frame(`A gift for ${name}`);
    p.append(el('div', 'gf3d-note', 'One common thing from your bag. One gift a day. They open it or send it back.'));
    if (items.length === 0) p.append(el('div', 'gf3d-note', 'Nothing in your bag can be a gift yet (common things only).'));
    const list = el('div', 'gf3d-list');
    for (const item of items) {
      // A tile: the bag icon in its rank frame over the name (the accessible name stays the thing's name).
      const b = el('button', 'btn gf3d-pick');
      b.type = 'button';
      b.addEventListener('click', () => {
        if (mine === account && sender.current()) confirm(name, item, sender.tag);
      });
      b.dataset.rank = giftFacts(item)?.rank ?? 'common';
      b.setAttribute('aria-label', giftName(item));
      b.append(giftIcon(item), el('span', 'gf3d-pick-name', giftName(item)));
      list.append(b);
    }
    p.append(list);
  }

  function confirm(name: string, item: GiftItem, tag: string): void {
    const mine = account;
    const p = frame('Send this gift?');
    p.append(line(item, `${giftName(item)} to ${name}`));
    const acts = el('div', 'gf3d-acts');
    acts.append(
      textButton('Send', async () => {
        if (busy) return;
        busy = true;
        try {
          const sender = await d.cloud.giftAccount();
          if (mine !== account || sender?.tag !== tag || !sender.current()) return;
          const key = tag + newGiftKey(Math.random);
          const at = Date.now();
          if (!(await d.api.giftTake(item, name, key))) return d.toast(giftErrorText('not_taken')); // mostly a save that could not be written
          close();
          // What the save let go of: a fish goes out in its own size.
          const sent = (await d.api.giftsOut()).find((o) => o.key === key);
          await deliver(sent ?? { key, to: name, item, at }, true);
        } finally {
          busy = false;
        }
      }, 'gf3d-send oc-primary'),
      textButton('Cancel', () => close(), 'gf3d-cancel'),
    );
    p.append(acts);
  }

  /**
   * Open: claim on the server, into the bag once per id, then acknowledge. Another account in between: it stops there; the server keeps
   * the gift as opened, and the next look of its own account finishes it.
   */
  async function open(g: GiftView, quiet = false): Promise<void> {
    const mine = account;
    const c = g.state === 'opened' ? ({ ok: true, value: g } as const) : await d.cloud.giftClaim(g.id);
    if (mine !== account) return;
    if (!c.ok) {
      if (!quiet) d.toast(giftErrorText(c.error));
      return;
    }
    const r = await d.api.giftReceive(c.value.id, c.value.item);
    if (mine !== account) return;
    if (r === 'not_saved') return quiet ? undefined : d.toast('The game could not save. Try again');
    if (r === 'unknown') return quiet ? undefined : d.toast('This gift is newer than your game. Reload the game to open it');
    await d.cloud.giftAck(c.value.id);
    if (!quiet || r === 'added') d.toast(`${giftName(c.value.item)} is in your bag`);
  }

  /** One look at a time (the poll, a tap and the welcome card's ask share it). */
  let looking: Promise<void> | null = null;
  /** The last look got no answer: the box says so. */
  let offline = false;
  /** Counts the accounts (reset): an answer for the last one is dropped. */
  let account = 0;
  function refresh(now: number): Promise<void> {
    if (looking) return looking;
    const mine: Promise<void> = refreshNow(now).finally(() => {
      if (looking === mine) looking = null;
    });
    looking = mine;
    return mine;
  }
  async function refreshNow(now: number): Promise<void> {
    polledAt = now;
    const mine = account;
    const r = await d.cloud.giftBox();
    if (mine !== account) return;
    offline = !r.ok;
    if (!r.ok) return;
    serverOn = r.value.on;
    giftsOff = r.value.off;
    sentToday = r.value.sentToday;
    box = r.value.gifts;
    // Opened but not acknowledged (a crash or a lost answer): finish it now, exactly once per id (the save remembers).
    for (const g of box.filter((x) => x.state === 'opened')) {
      await open(g, true);
      if (mine !== account) return;
    }
    if (box.some((g) => g.state === 'opened')) {
      const again = await d.cloud.giftBox();
      if (mine !== account) return;
      if (again.ok) box = again.value.gifts;
    }
    const fresh = newGiftIds(seen, box);
    for (const id of fresh) seen.add(id);
    if (fresh.length > 0 && !firstLook) d.toast('A gift is waiting (Menu, Gifts).');
    if (fresh.length > 0 && firstLook) d.toast(`${box.length === 1 ? 'A gift is' : `${box.length} gifts are`} waiting (Menu, Gifts)`);
    firstLook = false;
    syncTile();
  }

  function renderBox(): void {
    const p = frame('Gift box');
    boxPanel = p;
    if (offline) p.append(el('div', 'gf3d-note', 'No connection right now. Try again in a moment.'));
    else if (box.length === 0) p.append(el('div', 'gf3d-note', EMPTY_LINES.giftBox));
    for (const g of box) {
      const row = el('div', 'gf3d-row');
      row.append(line(g.item, giftLine(g)));
      const acts = el('div', 'gf3d-acts');
      acts.append(
        textButton(g.returned ? 'Take back' : 'Open', async () => {
          if (busy) return;
          busy = true;
          try {
            await open(g);
            await refresh(performance.now());
            redrawBox();
          } finally {
            busy = false;
          }
        }, 'gf3d-open oc-primary'),
      );
      if (!g.returned && !g.giverGone) {
        acts.append(
          textButton('Send back', async () => {
            if (busy) return;
            busy = true;
            try {
              const r = await d.cloud.giftRefuse(g.id);
              d.toast(r.ok ? 'The gift goes back to its giver' : giftErrorText(r.error));
              await refresh(performance.now());
              redrawBox();
            } finally {
              busy = false;
            }
          }, 'gf3d-refuse'),
        );
      }
      row.append(acts);
      p.append(row);
    }
    const sw = el('div', 'gf3d-switch');
    sw.append(el('span', 'gf3d-note', `Gifts from others: ${giftsOff ? 'Off' : 'On'}`));
    sw.append(
      textButton(giftsOff ? 'Turn on' : 'Turn off', async () => {
        const r = await d.cloud.giftSettings(!giftsOff);
        if (r.ok) giftsOff = r.value;
        else d.toast('That did not work. Try again');
        redrawBox();
      }, 'gf3d-toggle'),
    );
    p.append(sw);
  }

  async function retryPending(): Promise<void> {
    const mine = account;
    for (const o of await d.api.giftsOut()) {
      if (mine !== account) return;
      if (!missingReceipts.has(o.key)) await deliver(o, false);
    }
  }

  return {
    pickFor: (name) => void pickFor(name),
    openBox,
    close,
    reset() {
      account++;
      looking = null;
      box = [];
      serverOn = giftsOff = offline = false;
      sentToday = 0;
      seen.clear();
      missingReceipts.clear();
      firstLook = true;
      polledAt = -Infinity;
      close();
      syncTile();
    },
    tick(now) {
      if (!d.ready()) {
        if (tile.style.display !== 'none') showTile(false);
        return;
      }
      if (busy) return;
      if (now - retriedAt >= GIFT_RETRY_MS) {
        retriedAt = now;
        void retryPending();
      }
      if (now - polledAt >= GIFT_POLL_MS) void refresh(now);
    },
    async waiting() {
      for (let waited = 0; !d.ready() && waited < WAIT_READY_MS; waited += 250) await new Promise((r) => setTimeout(r, 250));
      if (!d.ready()) return null;
      if (polledAt === -Infinity || looking) await refresh(performance.now());
      return serverOn ? box.length : null;
    },
    get box() {
      return box;
    },
  };
}

/** How long the welcome card's gift line waits for the signed-in account to be known (ms). */
const WAIT_READY_MS = 5_000;
