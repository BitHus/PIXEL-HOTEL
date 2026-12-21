// GUEST OF THE EVENING (3D): ONE card at the top of the bar's Regulars fold: tonight's guest, the wish in their words, what it takes and
// where it comes from, and 'Give to <name>' once the bag holds it. After the hand-over the same card shows their thanks and the bit of
// their story. No rules here: everything comes from the GameAPI (getEveningGuest, giveEveningWish; shared/src/eveningGuest.ts).
import type { EveningGift, EveningGuestView, GameAPI } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox } from '../../ui/panelShell.ts';
import type { Toast } from '../../ui/toast.ts';
import { EVENING_TITLE, eveningButton, eveningDoneLine, eveningGiftLines, eveningNeedLine, eveningRefusalText } from './eveningGuestText.ts';

export interface EveningCardHooks {
  api: Pick<GameAPI, 'getEveningGuest' | 'giveEveningWish'>;
  toast: Toast;
  /** After a hand-over: the bag and the tavern view changed. */
  changed(): void | Promise<void>;
  /** Fills the head pictures of a just-drawn card (tonight.ts showTonightFaces). */
  faces(root: HTMLElement): void;
}

export function createEveningCard(h: EveningCardHooks) {
  /** The last hand-over of this session, shown on the card until the guest changes. */
  let gift: EveningGift | null = null;
  let key = '';
  let busy = false;

  const render = (card: HTMLElement, v: EveningGuestView | null): void => {
    if (!v) {
      card.hidden = true;
      card.replaceChildren();
      key = '';
      return;
    }
    if (gift && gift.regularId !== v.regularId) gift = null;
    const next = JSON.stringify([v, gift]);
    if (next === key && card.childElementCount > 0) return; // never replace a button under a finger
    key = next;
    card.hidden = false;
    card.dataset.regular = v.regularId;
    card.dataset.kind = v.kind;
    card.dataset.done = String(v.done);
    card.replaceChildren();
    const head = el('div', 'catalog-row regular-row' + (v.have >= v.qty && !v.done ? ' on-menu' : ''));
    head.style.flexWrap = 'wrap';
    const icons = el('div');
    icons.style.cssText = 'display:grid;justify-items:center';
    const face = el('img', 'tonight-face');
    face.alt = '';
    face.draggable = false;
    face.width = face.height = 32;
    face.dataset.regular = v.regularId;
    icons.append(face, iconBox(materialIconUrl(v.item)));
    const info = el('div', 'catalog-info');
    info.style.flex = '1 1 125px';
    info.append(el('strong', 'catalog-name', v.name));
    if (v.done) {
      for (const line of gift ? eveningGiftLines(gift) : [eveningDoneLine(v)]) info.append(el('span', 'catalog-sub evening-said', line));
    } else {
      info.append(el('span', 'catalog-sub evening-wish', `"${v.text}"`), el('span', 'catalog-sub evening-need', eveningNeedLine(v)));
    }
    head.append(icons, info);
    const label = eveningButton(v);
    if (label) {
      const button = textButton(label, () => {
        if (busy || !card.contains(button)) return;
        busy = true;
        void h.api.giveEveningWish().then(async (r) => {
          if ('refused' in r) h.toast(eveningRefusalText(r.refused, v));
          else gift = r;
          await h.changed();
          await draw(card);
        }).finally(() => { busy = false; });
      }, 'evening-give');
      button.style.minHeight = '44px';
      button.disabled = v.have < v.qty;
      head.append(button);
    }
    card.append(el('strong', 'catalog-name', EVENING_TITLE), head);
    if (card.closest('details[open]')) h.faces(card);
  };

  async function draw(card: HTMLElement): Promise<void> {
    const v = await h.api.getEveningGuest();
    if (card.isConnected) render(card, v);
  }

  return { draw: (card: HTMLElement): void => void draw(card) };
}
