// The ORDERS STRIP (COD-1, owner playtest 2): at the top of the screen one chip per open order (drink or dish icon, a patience bar,
// a state: waiting, queued, ready). Tap a chip = the same as tapping that guest: the avatar goes to pour it, or carries the ready mug
// there. A small tray counter shows the mugs on the waiter's tray with a button to put them back in the bag.
// The data comes from the pure rule shared/src/tray.ts ordersStrip(); this file only draws it. ORDERS UI 9 DEC: the everyday row (after the
// first-minutes cards) draws each order as a small card (ordersCards.css): the drink or dish on a plate with a patience ring, the guest's
// face, a state look (waiting / going / pouring / ready / hurry), a wooden tray with sockets, a celebration when an order is served.

import { TRAY_MAX, type Tap, type MaterialId, type OrderChip } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { needChip } from './cookingPanel.ts';
import { materialIconUrl } from './itemIcon.ts';
import { setSmallIcon } from './sharpIcon.ts';
import { MATCHING_NEXT, ORDERS_LEARN_CAP, bestGuestForTrayItem, cardsThatFit, chipLeadWord, chipMood, chipTitle, chipVerb, followingGuest, leadChip, matchingOrder, needsTapRefill, perfectReady, serveControls, CARD_PITCH, MORE_BADGE_W, visibleOrders, type Delivery, type OrderMake } from './ordersStripLogic.ts';
import './ordersStrip.css';
import './ordersCards.css';

export interface OrdersStrip {
  /** Guest wearing the visible Next label, if any. */
  readonly nextGuestId: number | null;
  /** Only a real handover starts the next-guest cue. A cancelled order never does. */
  served(guestId: number, item: MaterialId): void;
  /** Draws these chips and the tray; an empty list with an empty tray hides the strip. */
  sync(chips: readonly OrderChip[], tray: readonly MaterialId[], learn?: OrdersLearn, trayPerfect?: readonly boolean[], /** D22: the tray's size now (big tray); absent = TRAY_MAX. */ trayMax?: number, mixedTickets?: readonly Pick<OrderChip, 'guestId' | 'item'>[]): void;
  /** Hides the strip (not in the tavern). */
  hide(): void;
}

/** ORDERS UI 9 DEC: who waits, as their doll colours (CSS colours of the skin and the top). Look only. */
export interface OrderWho {
  skin: string;
  shirt: string;
}

/** FIRST MINUTES: while the tavern is new each chip is a card with a verb line (ordersStripLogic chipVerb); name = the item's name. */
export interface OrdersLearn {
  on: boolean;
  name(item: MaterialId): string;
  taps?: readonly Tap[];
  /** Everyday row: what the orders that run out take to make again (ordersStripLogic orderMakes). ONE card shows it. */
  makes?: readonly OrderMake[];
}

export function createOrdersStrip(
  parent: HTMLElement,
  h: {
    onChip: (guestId: number) => void;
    onPutBack: () => void;
    onGrabAll?: () => void;
    onServeAll?: () => void;
    /**
     * CR5 (cold reader 8 Dec, the card says 'Hold anywhere to pour'): a press on a chip; true = the pour took it (it fills while held,
     * onChipRelease ends it) and the click that follows does nothing more. 29 Dec: a waiting drink is taken too: the same press walks there first.
     */
    onChipPress?: (guestId: number) => boolean;
    onChipRelease?: () => void;
    /** ORDERS UI 9 DEC: the waiting guest's doll colours for the face on their card (asked once per card); null = a plain face. */
    who?: (guestId: number) => OrderWho | null;
  },
): OrdersStrip {
  const root = el('div', 'orders-strip');
  root.hidden = true;
  root.setAttribute('role', 'list');
  root.setAttribute('aria-label', 'Open orders');
  parent.appendChild(root);
  // The top stack (UI-CAT): the strip is the top band; the first-steps card and the quest card start below it (skin.css reads --orders-h).
  const setH = (): void => parent.style.setProperty('--orders-h', '0px');
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(setH).observe(root);
  const chipsEl = el('div', 'orders-chips');
  const trayEl = el('div', 'orders-tray');
  const trayIcons = el('span', 'orders-tray-icons');
  const putBack = el('button', 'orders-putback', 'Put back');
  putBack.type = 'button';
  putBack.setAttribute('aria-label', 'Put the tray back in the bag');
  putBack.title = 'Put the mugs on the tray back in the bag';
  putBack.addEventListener('click', (e) => {
    e.stopPropagation();
    h.onPutBack();
  });
  // OA-11: the tray is a small pill of icons (no title); 'Put back' is a small button inside it.
  // Grab all collects matching orders. Serve all makes one tour with the whole tray.
  const bulk = (cls: string, text: string, title: string, on: (() => void) | undefined): HTMLButtonElement => {
    const b = el('button', `orders-bulk ${cls}`, text);
    b.type = 'button';
    b.title = title;
    b.hidden = true;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      on?.();
    });
    return b;
  };
  const grabBtn = bulk('grab-all', 'Grab all', 'Collect matching orders, most urgent first', h.onGrabAll);
  const serveBtn = bulk('serve-all', 'Serve all', 'Walk one tour and serve every order the tray can', h.onServeAll);
  const moreEl = el('button', 'orders-more');
  moreEl.type = 'button';
  let page = 0;
  let pageSize = 0;
  let redraw: (() => void) | undefined;
  let heldGuest: number | null = null;
  moreEl.addEventListener('click', e => {
    e.stopPropagation();
    page++;
    redraw?.();
  });
  moreEl.hidden = true;
  // CALM SCREEN 30 DEC (owner, on the phone: 'that is really far too much'): the tray is the ONE carry control. Serve all lives in it, in the
  // place of Put back, only while it can serve two or more; Grab all waits until the tray is empty again.
  trayEl.append(trayIcons, putBack, serveBtn);
  root.append(chipsEl, moreEl, grabBtn, trayEl);
  const CHIP_CAP: Record<string, number> = { phone: 4, tablet: 5, desktop: 6 };
  const shown = new Map<number, { button: HTMLButtonElement; img: HTMLImageElement; bar: HTMLElement; badge: HTMLElement; verb: HTMLElement; needs: HTMLElement; needsKey: string; item: MaterialId; state: OrderChip['state'] }>();
  const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** ORDERS UI 9 DEC: a card whose guest is gone stays a moment (served = a little celebration, else it fades), then folds away. */
  const leave = (button: HTMLButtonElement, served: boolean): void => {
    if (wasLearning || reduced() || !button.isConnected) return button.remove();
    button.classList.remove('mixed-target');
    button.classList.add('leaving', served ? 'served' : 'gone');
    button.removeAttribute('data-guest');
    button.disabled = true;
    window.setTimeout(() => button.remove(), served ? 900 : 520);
  };
  let trayKey = '-'; // never a real key: the first sync draws the sockets of an empty tray too
  let lastChips: readonly OrderChip[] = [];
  let nextGuestId: number | null = null;
  let wasLearning = false;
  let delivery: Delivery | null = null;
  let trim = 0; // cards taken off after the row was measured past a screen edge (phone)
  let trimFor = '';
  // A tap on a tray icon = hand it to the best open order of that item (the least patient).
  trayIcons.addEventListener('click', (e) => {
    const item = (e.target as HTMLElement).dataset.item as MaterialId | undefined;
    if (!item) return;
    e.stopPropagation();
    const id = bestGuestForTrayItem(lastChips, item);
    if (id !== null) h.onChip(id);
  });
  const strip: OrdersStrip = {
    get nextGuestId() { return nextGuestId; },
    served(guestId, item) {
      delivery = wasLearning ? { guestId, item } : null;
    },
    sync(allChips, tray, learn, trayPerfect, trayMaxNow, mixedTickets) {
      const max = trayMaxNow ?? TRAY_MAX; // D22: the big tray draws BIG_TRAY_MAX sockets
      // CR8 (cold reader 8 Dec): the wide learn cards never shrink to chips UNDER the thumb: the switch waits until no order shows.
      const learning = learn?.on === true || (wasLearning && allChips.length > 0);
      wasLearning = learning;
      delivery = learning ? followingGuest(delivery, allChips) : null;
      root.classList.toggle('learn', learning);
      if (allChips.length !== lastChips.length) page = 0;
      lastChips = allChips;
      redraw = () => strip.sync(allChips, tray, learn, trayPerfect, trayMaxNow, mixedTickets);
      root.hidden = allChips.length === 0 && tray.length === 0;
      const control = serveControls(allChips, tray.length);
      grabBtn.hidden = !control.grabAll;
      serveBtn.hidden = control.serveAll === 0;
      const serveSay = `Serve ${control.serveAll}`;
      if (!serveBtn.hidden && serveBtn.textContent !== serveSay) serveBtn.textContent = serveSay;
      setH();
      const key = `${max}|${tray.map((m, i) => `${m}${trayPerfect?.[i] === true ? '*' : ''}`).join(',')}`;
      if (key !== trayKey) {
        const body = trayKey.split('|')[1] ?? ''; // D22: the key is 'size|mugs'
        const before = body === '' ? 0 : body.split(',').length;
        trayKey = key;
        trayIcons.replaceChildren();
        tray.forEach((item, i) => {
          const img = el('img', 'orders-mug');
          img.alt = '';
          img.draggable = false;
          img.src = materialIconUrl(item);
          img.dataset.item = item;
          if (trayPerfect?.[i] === true) img.classList.add('perfect');
          if (i >= before && !reduced()) img.classList.add('landed');
          trayIcons.appendChild(img);
        });
        for (let i = tray.length; i < max; i++) trayIcons.appendChild(el('span', 'orders-socket'));
      }
      root.classList.toggle('ev', !learning);
      trayEl.hidden = tray.length === 0;
      trayEl.classList.toggle('empty', tray.length === 0);
      trayEl.classList.toggle('full', tray.length >= max);
      putBack.hidden = !control.putBack;
      trayEl.dataset.count = `${tray.length}/${max}`;
      // Measure after drawing this frame: empty sockets are hidden on phones.
      const size = document.documentElement.dataset.size ?? 'desktop';
      const phone = !learning && size === 'phone';
      const trayW = phone && tray.length ? trayEl.offsetWidth : 0;
      const width = innerWidth - 24;
      const fit = cardsThatFit(width, allChips.length, 4, trayW);
      const layout = [width, trayW, allChips.length].join('/');
      if (layout !== trimFor) {
        trim = 0;
        trimFor = layout;
      }
      const cap = learning ? ORDERS_LEARN_CAP : phone ? Math.max(1, fit - trim) : (CHIP_CAP[size] ?? 7);
      if (pageSize !== cap || page * cap >= allChips.length) page = 0;
      pageSize = cap;
      const { chips, targets } = visibleOrders(allChips, cap, mixedTickets, page);
      const hidden = allChips.length - chips.length;
      moreEl.hidden = hidden === 0;
      moreEl.classList.toggle('above', phone && width - trayW < CARD_PITCH + MORE_BADGE_W);
      moreEl.textContent = `+${hidden}`;
      moreEl.title = `Show next orders (${hidden} hidden)`;
      moreEl.setAttribute('aria-label', moreEl.title);
      const ids = new Set(chips.map((c) => c.guestId));
      const still = new Set(allChips.map((c) => c.guestId));
      for (const [id, s] of shown) {
        if (ids.has(id)) continue;
        // Gone from the tavern = the leave animation; only pushed past the cap = away at once.
        if (still.has(id)) s.button.remove();
        else leave(s.button, s.state === 'ready');
        shown.delete(id);
      }
      const stars = perfectReady(allChips, tray, trayPerfect ?? []);
      // The first ready card is the same guest a tap on this tray item serves.
      // Only call it out when another visible order asks for the same thing.
      const firstReady = allChips.find((c) => c.state === 'ready');
      const next = firstReady && chips.includes(firstReady) && matchingOrder(firstReady, chips) ? firstReady : null;
      nextGuestId = next?.guestId ?? null;
      // The ingredients: one card, and only before a mug is on the tray (then you deliver, and the tray takes that room).
      const make = learning || tray.length > 0 ? undefined : learn?.makes?.find((m) => ids.has(m.guestId));
      chips.forEach((c, index) => {
        let s = shown.get(c.guestId);
        if (!s) {
          const button = el('button', 'orders-chip');
          button.type = 'button';
          button.setAttribute('role', 'listitem');
          const img = el('img');
          img.alt = '';
          img.draggable = false;
          const track = el('span', 'orders-patience');
          const bar = el('span', 'orders-patience-fill');
          track.appendChild(bar);
          const badge = el('span', 'orders-where');
          const verb = el('span', 'orders-verb');
          // ORDERS UI 9 DEC: the guest's blocky face (doll colours, a mouth that follows their patience) and the state mark.
          const face = el('span', 'orders-face');
          face.setAttribute('aria-hidden', 'true');
          const look = h.who?.(c.guestId) ?? null;
          if (look) {
            face.classList.add('has-look');
            face.style.setProperty('--skin', look.skin);
            face.style.setProperty('--shirt', look.shirt);
          }
          face.append(el('span', 'orders-face-eyes'), el('span', 'orders-face-mouth'), el('span', 'orders-face-drop'));
          const mark = el('span', 'orders-mark');
          mark.setAttribute('aria-hidden', 'true');
          const needs = el('span', 'orders-needs');
          needs.hidden = true;
          button.append(img, track, badge, verb, face, mark, needs);
          button.classList.add('arriving');
          button.addEventListener('animationend', (e) => {
            if (e.animationName === 'orders-card-in') button.classList.remove('arriving');
          });
          // CR5: a hold on the chip pours while a pour waits (or the avatar walks to the tap for it); no item card on order chips.
          let pressed = false;
          let swallow = false;
          let finger = -1;
          const release = (e: PointerEvent): void => {
            if (!pressed || e.pointerId !== finger) return;
            pressed = false;
            if (heldGuest === c.guestId) heldGuest = null;
            for (const t of ['pointerup', 'pointercancel'] as const) window.removeEventListener(t, release);
            h.onChipRelease?.();
            if (wasLearning) redraw?.();
          };
          button.addEventListener('pointerdown', (e) => {
            swallow = false;
            if (e.button !== 0 || !h.onChipPress?.(c.guestId)) return;
            pressed = true;
            heldGuest = c.guestId;
            swallow = true;
            finger = e.pointerId;
            // On the window, not by pointer capture: the strip may be drawn again or step away under the finger while the avatar walks.
            for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, release);
            if (wasLearning) redraw?.();
          });
          button.addEventListener('contextmenu', (e) => e.preventDefault());
          button.addEventListener('click', (e) => {
            e.stopPropagation();
            if (swallow) {
              swallow = false;
              return;
            }
            h.onChip(c.guestId);
          });
          s = { button, img, bar, badge, verb, needs, needsKey: '', item: c.item, state: c.state };
          setSmallIcon(img, materialIconUrl(c.item), 32);
          shown.set(c.guestId, s);
        }
        if (s.item !== c.item) {
          s.item = c.item;
          setSmallIcon(s.img, materialIconUrl(c.item), 32);
        }
        // Keep the DOM in chip order (least patience first) without rebuilding the buttons.
        // (Leaving cards stay in the row while they fold; they do not count.)
        const live = [...chipsEl.children].filter((x) => !x.classList.contains('leaving'));
        if (live[index] !== s.button) chipsEl.insertBefore(s.button, live[index] ?? null);
        s.state = c.state;
        s.button.dataset.state = c.state;
        s.button.dataset.mood = chipMood(c.patience, c.urgent);
        s.button.classList.toggle('perfect', stars.has(c.guestId));
        s.button.dataset.guest = String(c.guestId); // K1 slice 6: the 3D craving star finds the chip's guest
        s.button.classList.toggle('urgent', c.urgent);
        s.button.dataset.item = c.item; // T13B-6: the guide points at an urgent DRINK order (game/progress3d.ts pointCard)
        s.button.style.setProperty('--p', String(Math.round(c.patience * 100)));
        s.bar.style.width = `${Math.round(c.patience * 100)}%`;
        s.button.dataset.where = c.where;
        s.badge.textContent = c.where === 'bar' ? 'B' : 'T';
        s.button.classList.toggle('mixed-target', targets.has(c));
        const refill = needsTapRefill(c, allChips, learn?.taps);
        s.button.dataset.guideAction = c.riddle !== undefined ? 'guess' : refill ? 'refill' : c.state;
        const matching = learning && matchingOrder(c, chips);
        const following = !matching && delivery?.nextId === c.guestId;
        s.button.classList.toggle('matching-order', matching);
        s.button.classList.toggle('next-guest', following);
        s.button.title = (targets.has(c) ? 'Mixed round · ' : '') + (c === next ? 'Serve next · ' : '') + chipTitle(c, refill);
        // SERVE 17 DEC: the everyday cards wear one short state word each (Pour / Going / Hold / Serve), the next ready one 'Next'.
        // CALM SCREEN 20 DEC: the everyday row has ONE speaking card (the next to serve, else the first) saying what a tap does
        // ('Tap to pour' / 'Tap to serve' / 'Hold to pour'); the other cards wear no word.
        let verbText = learning && learn ? chipVerb(c, learn.name(c.item), chips, refill, heldGuest === c.guestId) : control.cardSpeaks && c === leadChip(chips, next) ? chipLeadWord(c, refill) : ''; // Serve all speaks for them
        if (learning && c === next) verbText = matching ? MATCHING_NEXT : `Next · ${verbText}`;
        if (following && learn) {
          const who = chips.length === 1 ? `Next guest · ${learn.name(c.item)}` : 'Next guest';
          verbText = `${who}\n${chipLeadWord(c, refill)}`;
        }
        if (s.verb.textContent !== verbText) s.verb.textContent = verbText;
        s.verb.hidden = verbText === '';
        s.button.classList.toggle('lead', !learning && verbText !== '');
        const inputs = make?.guestId === c.guestId ? make.inputs : [];
        const needsKey = inputs.map((i) => `${i.id}:${i.have}/${i.need}`).join(',');
        if (s.needsKey !== needsKey) {
          s.needsKey = needsKey;
          s.needs.replaceChildren(...inputs.map((i) => needChip(i.id, i.have, i.need)));
          s.needs.hidden = inputs.length === 0;
          s.button.classList.toggle('has-needs', inputs.length > 0);
          s.button.style.setProperty('--needs', String(inputs.length));
        }
      });
      // Tester 18 Dec (412 wide, 4+ orders: the first card cut at x 0): a safety net under the sum above. Still past an edge on a phone =
      // one card fewer from the next sync on (until the number of orders changes). A card that is folding away does not count.
      if (!learning && size === 'phone' && !root.hidden && cap > 1 && !chipsEl.querySelector('.leaving, .arriving')) {
        const r = root.getBoundingClientRect();
        if (r.width > 0 && (r.left < 0 || r.right > innerWidth)) trim++;
      }
    },
    hide() {
      redraw = undefined;
      page = 0;
      delivery = null;
      nextGuestId = null;
      root.hidden = true;
      setH();
    },
  };
  return strip;
}
