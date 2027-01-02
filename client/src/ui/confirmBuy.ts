// "Are you sure?" before spending gems (ECON-1: the everyday money; was gold) (after step 8, owner's request): buying in the Catalog
// (furniture, floors and walls) and upgrading a room. A small centered panel in the frame style
// with the thing's picture, its name and the price, and two buttons: Buy and Cancel. A tap
// outside the panel, ✗ or Escape cancels; Enter activates the focused button. Only one is open at a time.
// UI polish step: when the player's gold is given and the price is higher, the price is red and
// Buy is greyed out. The 3D shop lets players change quantity before confirming.

import { el, onShadeTap, textButton } from './dom.ts';
import { iconBox, priceTag, gemImg } from './panelShell.ts';
import { moneyWords } from './moneyWord.ts';
import type { BuyFacts } from './buyFacts.ts';
import { rankName } from './rank.ts';
import './buyCard.css';
import { pixelIcon } from './pixelIcons.ts';

export interface BuyQuestion {
  /** e.g. "Red carpet". */
  name: string;
  /** e.g. "Floor: unlocked forever, goes on this room now." */
  detail: string;
  /** null = free (no price shown). */
  price: number | null;
  /** Hide the "Free" tag when price is null (a warning, not a purchase). */
  noPrice?: boolean;
  /** A picture (data URL), or none. */
  image?: string;
  /** The panel's title (default: the yes text + " this?"). */
  title?: string;
  /** The text on the yes button (default "Buy"). */
  yes?: string;
  /** The text on the no button (default "Cancel"). */
  no?: string;
  /** Giving something up (Abandon a run): the no button is the gold one with the focus, the yes button stays quiet. */
  risky?: boolean;
  /** More to show under the thing (the dungeon's lunch box picker, step 9b). */
  extra?: HTMLElement;
  /** A selection in extra can change the total and leave nothing to confirm. */
  selection?: (update: (name: string, price: number, enabled: boolean) => void) => void;
  /** What the player has in the price's currency (gems by default): a higher price shows in red and cannot be bought. */
  gold?: number;
  /** What the price is paid in (ECON-1: default gems, the everyday money; 'gold' = the rare trade money). */
  currency?: 'gold' | 'gems';
  /** Choose one or this many before confirming the total (3D shop). */
  batch?: number;
  /** A second way to buy (the seed pack): its own button; the answer is then 'more'. */
  more?: { label: string; price: number };
  /** An extra class on the panel (the 3D shop skin: 'buy-sheet', three/game/shop3d.css). */
  cls?: string;
  /** R21-GT-3: the facts of the one card order (ui/buyFacts.ts): rank and kind, where it goes, what you have. */
  facts?: BuyFacts;
  /** A price in something else than money ("20 Midwinter tickets"), shown in the price's place. */
  otherPrice?: string;
  /** A choice instead of a yes / no (run doors, owner 24 Dec): no answer buttons; a button in `extra` calls `yes` and that tap is the answer. */
  pick?: (yes: () => void) => void;
}

let open: ((ok: boolean | 'more') => void) | null = null;

let holds = 0;
/** Another card that stops a run while it is open (ui/findCard.ts). Call the answer once it closes. */
export function holdWorld(): () => void {
  holds++;
  let on = true;
  return () => {
    if (on) holds--;
    on = false;
  };
}

/** True while a question is on screen (the crypt's run stands still meanwhile). */
export const questionOpen = (): boolean => open !== null || holds > 0;

/** Resolves true for one, 'more' for the larger purchase and false on cancellation. */
export function confirmBuy(parent: HTMLElement, q: BuyQuestion): Promise<boolean | 'more'> {
  open?.(false);
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade');
    const box = el('div', `ui-panel confirm-panel${q.cls ? ` ${q.cls}` : ''}`);
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');

    const finish = (ok: boolean | 'more'): void => {
      if (open !== finish) return;
      open = null;
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve(ok);
    };
    const short = (price: number | null): boolean => price !== null && q.gold !== undefined && q.gold < price;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' && e.key !== 'Enter') {
        // No game key (1 to 8, I, B, walking) works behind the question; the browser still does its own (Tab, Space, typing).
        const at = e.target as HTMLElement | null;
        if (!(at?.tagName === 'INPUT' && box.contains(at))) e.stopImmediatePropagation();
        return;
      }
      // Ours only: no panel closing, no chat opening behind the question.
      e.preventDefault();
      e.stopImmediatePropagation();
      // Holding Enter on the opener or Review must not buy from the next sheet.
      if (e.key === 'Escape') return finish(false);
      // A name typed in the question itself: Enter is its yes.
      const at = e.target as HTMLElement | null;
      if (!e.repeat && at?.tagName === 'INPUT' && !q.selection && box.contains(at)) return void (yes.disabled || yes.click());
      if (!e.repeat && e.target instanceof HTMLButtonElement && box.contains(e.target)) e.target.click();
    };

    const close = el('button', 'btn panel-close', '✗');
    close.type = 'button';
    close.setAttribute('aria-label', 'Cancel');
    close.addEventListener('click', () => finish(false));

    // R21-GT-3 ONE CARD ORDER: picture, name, rank and kind, what it is, where it goes, price, what you have, then the buttons.
    const ordered = !!q.batch || q.facts !== undefined || (q.cls ?? '').split(' ').includes('buy-sheet');
    const what = el('div', `confirm-what inset${ordered ? ' buy-card' : ''}`);
    const currency = q.currency ?? 'gems';
    box.classList.toggle('confirm-gems', currency === 'gems');
    if (q.image) what.appendChild(iconBox(q.image, 'confirm-icon'));
    const info = el('div', 'confirm-info');
    const priceFor = (total: number | null): HTMLElement => {
      const tag = total === null ? el('div', 'catalog-price', 'Free') : priceTag(total, q.gold, currency, 'payGem');
      tag.classList.add('hang-tag');
      return tag;
    };
    const missing = short(q.price) ? [el('div', 'confirm-short price-short', `Not enough ${currency === 'gems' ? moneyWords() : currency}.`)] : [];
    const quantities = q.batch && q.price !== null ? el('div', 'buy-quantities') : null;
    const band = el('div', 'buy-band');
    const showBand = (total: number | null): void => {
      band.replaceChildren();
      if (q.otherPrice) band.append(el('div', 'catalog-price hang-tag', q.otherPrice));
      else if (!q.noPrice) band.append(priceFor(total));
      if (q.facts) band.append(el('div', 'buy-have', q.facts.have));
    };
    if (ordered) {
      const f = q.facts;
      info.append(f?.id ? rankName('div', 'catalog-name', q.name, f.id) : el('div', 'catalog-name', q.name));
      if (f) info.append(el('div', 'buy-rank', f.kind));
      if (!quantities) showBand(q.price);
      what.append(info, el('div', 'catalog-sub', q.detail), ...(f ? [el('div', 'buy-where', f.where)] : []), ...(quantities ? [quantities] : []), band, ...missing);
    } else {
      info.append(el('div', 'catalog-name', q.name), el('div', 'catalog-sub', q.detail));
      if (q.otherPrice) info.append(el('div', 'catalog-price', q.otherPrice));
      else if (!q.noPrice) info.append(priceFor(q.price));
      info.append(...missing);
      what.appendChild(info);
    }

    // The shop slip: your purse, the price, a dashed rule and what is left (only when we know what the player has).
    const slip = el('div', 'slip');
    const showSlip = (total: number | null): void => {
      if (total === null || q.gold === undefined) return;
      const line = (label: string, n: number, cls = ''): HTMLElement => {
        const r = el('div', `slip-row ${cls}`.trim());
        const amount = el('span', 'slip-amount');
        amount.append(currency === 'gems' ? gemImg('payGem') : pixelIcon('coin'), el('span', '', String(n)));
        r.append(el('span', 'slip-label', label), el('span', 'slip-dots'), amount);
        return r;
      };
      // RUN 3D-2 #6: short of money, the last line says how much is missing (not "Left 0").
      const last = short(total) ? line('Missing', total - q.gold, 'price-short') : line('Left', q.gold - total, 'slip-total');
      // The ordered card has the price in its own band right above: the slip then only says purse and left.
      slip.replaceChildren(line('Your purse', q.gold), ...(ordered ? [] : [line('Price', total)]), el('div', 'slip-rule'), last);
    };

    let answer: true | 'more' = true;
    const yes = textButton(q.price === null ? (q.yes ?? 'Buy') : `${q.yes ?? 'Buy'} for ${q.price}`, () => finish(answer));
    yes.classList.add('confirm-yes', q.risky ? 'quiet' : 'primary');
    yes.disabled = short(q.price);
    q.selection?.((name, price, enabled) => {
      info.replaceChildren(el('div', 'catalog-name', name), el('div', 'catalog-sub', q.detail), priceFor(price));
      yes.textContent = `${q.yes ?? 'Buy'} for ${price}`;
      yes.disabled = !enabled || short(price);
    });
    const no = textButton(q.no ?? 'Cancel', () => finish(false));
    no.classList.add(q.risky ? 'primary' : 'quiet');
    const buttons = el('div', 'confirm-buttons');
    buttons.append(...(q.risky ? [yes, no] : [no, yes]));
    if (quantities && q.batch && q.price !== null) {
      const unit = q.price;
      const batch = q.batch;
      const one = textButton('1', () => select(1));
      const many = textButton(String(batch), () => select(batch));
      quantities.append(el('span', '', 'Quantity'), one, many);
      slip.setAttribute('aria-live', 'polite');
      const select = (count: number): void => {
        const total = unit * count;
        answer = count === 1 ? true : 'more';
        one.setAttribute('aria-pressed', String(count === 1));
        many.setAttribute('aria-pressed', String(count === batch));
        one.classList.toggle('primary', count === 1);
        many.classList.toggle('primary', count === batch);
        showBand(total);
        showSlip(total);
        yes.textContent = `Buy ${count} for ${total}`;
        yes.disabled = short(total);
      };
      select(1);
    } else showSlip(q.price);
    if (q.more) {
      const more = textButton(`${q.more.label} for ${q.more.price}`, () => finish('more'));
      more.classList.add('confirm-yes', 'primary');
      more.disabled = short(q.more.price);
      buttons.append(more);
    }

    box.append(close, el('h2', 'panel-title plate', q.title ?? `${q.yes ?? 'Buy'} this?`), what, ...(slip.childElementCount > 0 ? [slip] : []), ...(q.extra ? [q.extra] : []), ...(q.pick ? [] : [buttons]));
    q.pick?.(() => finish(true));
    shade.appendChild(box);
    // A tap on the dark area around the panel cancels.
    onShadeTap(shade, () => finish(false));
    parent.appendChild(shade);
    open = finish;
    window.addEventListener('keydown', onKey, true);
    (yes.disabled || q.risky ? no : yes).focus({ preventScroll: true });
  });
}
