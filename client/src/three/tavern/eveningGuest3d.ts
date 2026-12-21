// GUEST OF THE EVENING (3D): ONE card at the top of the bar's Regulars fold: tonight's guest, the wish in their words, what it takes and
// where it comes from, and 'Give to <name>' once the bag holds it. After the hand-over the same card shows their thanks and the bit of
// their story. Under it at most ONE missed wish that stayed open, with its 'No hurry' line and its own Give button. No rules here: everything comes from the GameAPI (getEveningGuest, giveEveningWish; shared/src/eveningGuest.ts).
import type { EveningGift, EveningGuestView, EveningWhich, EveningWishView, GameAPI } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox } from '../../ui/panelShell.ts';
import type { Toast } from '../../ui/toast.ts';
import { EVENING_TITLE, eveningButton, eveningDoneLine, eveningGiftLines, eveningNeedLine, eveningRefusalText } from './eveningGuestText.ts';

export interface EveningCardHooks {
  api: Pick<GameAPI, 'getEveningGuest' | 'giveEveningWish'>;
  toast: Toast;
  /** Handed over here: the card tells the story step and the keepsake, so no toast repeats them (called before `changed`). */
  told?(gift: EveningGift): void;
  /** After a hand-over: the bag and the tavern view changed. */
  changed(): void | Promise<void>;
  /** Fills the head pictures of a just-drawn card (tonight.ts showTonightFaces). */
  faces(root: HTMLElement): void;
}

export function createEveningCard(h: EveningCardHooks) {
  /** The last hand-over of this session per wish, shown on the card until the guest changes. */
  let gift: EveningGift | null = null;
  let missedGift: { gift: EveningGift; name: string; today: string } | null = null;
  let key = '';
  let busy = false;

  /** One wish: face, thing, name, lines and (while open) its Give button. */
  const wishRow = (card: HTMLElement, w: EveningWishView, which: EveningWhich, lines: [cls: string, text: string][]): HTMLElement => {
    const row = el('div', `catalog-row regular-row evening-${which}${w.have >= w.qty && !w.done ? ' on-menu' : ''}`);
    row.style.flexWrap = 'wrap';
    const icons = el('div');
    icons.style.cssText = 'display:grid;justify-items:center';
    const face = el('img', 'tonight-face');
    face.alt = '';
    face.draggable = false;
    face.width = face.height = 32;
    face.dataset.regular = w.regularId;
    icons.append(face, iconBox(materialIconUrl(w.item)));
    const info = el('div', 'catalog-info');
    info.style.flex = '1 1 125px';
    info.append(el('strong', 'catalog-name', w.name), ...lines.map(([cls, text]) => el('span', `catalog-sub ${cls}`, text)));
    row.append(icons, info);
    const label = eveningButton(w);
    if (label) {
      const button = textButton(label, () => {
        if (busy || !card.contains(button)) return;
        busy = true;
        void h.api.giveEveningWish(which).then(async (r) => {
          if ('refused' in r) h.toast(eveningRefusalText(r.refused, w));
          else {
            if (which === 'today') gift = r;
            else missedGift = { gift: r, name: w.name, today: card.dataset.regular ?? '' };
            h.told?.(r);
          }
          await h.changed();
          await draw(card);
        }).finally(() => { busy = false; });
      }, 'evening-give');
      button.style.minHeight = '44px';
      button.disabled = w.have < w.qty;
      row.append(button);
    }
    return row;
  };
  const said = (g: EveningGift): [string, string][] => eveningGiftLines(g).map((l) => ['evening-said', l]);

  const render = (card: HTMLElement, v: EveningGuestView | null): void => {
    if (!v) {
      card.hidden = true;
      card.replaceChildren();
      key = '';
      return;
    }
    if (gift && (gift.regularId !== v.regularId || !v.done)) gift = null;
    if (missedGift && (v.missed || missedGift.today !== v.regularId)) missedGift = null;
    const next = JSON.stringify([v, gift, missedGift]);
    if (next === key && card.childElementCount > 0) return; // never replace a button under a finger
    key = next;
    card.hidden = false;
    card.dataset.regular = v.regularId;
    card.dataset.kind = v.kind;
    card.dataset.done = String(v.done);
    card.replaceChildren(
      el('strong', 'catalog-name', EVENING_TITLE),
      wishRow(card, v, 'today', !v.done ? [['evening-wish', `"${v.text}"`], ['evening-need', eveningNeedLine(v)]] : gift ? said(gift) : [['evening-said', eveningDoneLine(v)]]),
    );
    const m = v.missed;
    if (m) card.append(wishRow(card, m, 'missed', [['evening-wish', `"${m.text}"`], ['evening-need', eveningNeedLine(m)]]));
    else if (missedGift) {
      const { gift: g, name } = missedGift;
      card.append(wishRow(card, { ...v, regularId: g.regularId, name, item: g.item, qty: g.qty, done: true }, 'missed', said(g)));
    }
    if (card.closest('details[open]')) h.faces(card);
  };

  async function draw(card: HTMLElement): Promise<void> {
    const v = await h.api.getEveningGuest();
    if (card.isConnected) render(card, v);
  }

  return { draw: (card: HTMLElement): void => void draw(card) };
}
