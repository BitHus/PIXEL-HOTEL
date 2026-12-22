// KITCHEN APART (SAVE 56, docs/PLAN-KITCHEN-15DEC.md option 2): an old tavern (the open kitchen annex) is asked ONCE per visit, on entering,
// how it moves into the new tavern (brewhouse, kitchen and hall apart): 'Rearrange for me' or 'Keep mine'. A close (✗, Escape, a tap
// outside) asks again on the next visit; nothing changes until the player picks. The rule is shared/src/tavernLayout.ts; this is only the card.
import { type GameAPI, getFurnitureType, type Room } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { bagGainNames, keepToast } from './layoutBagNote.ts';
import type { Toast } from '../../ui/toast.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import './layoutOffer3d.css';

export const LAYOUT_OFFER_TEXT = {
  title: 'More room behind the bar',
  lead: 'The kitchen gets its own room on the right. How should we set up your tavern?',
  rearrange: 'Rearrange for me',
  rearrangeSub: 'Set up like a new tavern. Your other pieces go near where they stood.',
  keep: 'Keep mine',
  keepSub: 'Keep your layout. We move the bar, barrel and stove into position. Anything that no longer fits goes to your bag.',
  done: { rearrange: 'Your tavern is set up anew.' },
} as const;

/** TAVERN 22 DEC: the cellar door card (an apart tavern that still has its brewhouse wing). Asked once: a choice or a close ends it on this device. */
export const CELLAR_OFFER_TEXT = {
  title: 'A door beside the bar',
  lead: 'Your cellar can open in the wall left of the bar, with your brewing barrels beside it.',
  rearrange: 'Move the door',
  rearrangeSub: 'The brewhouse goes. Everything in it moves into the tavern, or to your bag if there is no room. The rest stays where it is.',
  keep: 'Keep my brewhouse',
  keepSub: 'The cellar door is in the brewhouse wall. Your pieces stay.',
  done: 'Your cellar door is left of the bar now.',
  blocked: 'Make some room on the floor left of the bar first.',
} as const;

/** Device key (3D storage): '1' = the cellar door card was closed without a choice; it does not come back (the side door simply stays). */
export const CELLAR_OFFER_CLOSED_KEY = 'pixel-hotel.cellar-door-offer-closed';

/** The cellar door card waits until the guide is over or there is a cellar to walk to, and never returns after a close. Pure. */
export function cellarCardDue(s: { guideOn: boolean; cellarBuilt: boolean; closed: boolean }): boolean {
  return !s.closed && (s.cellarBuilt || !s.guideOn);
}

let asking = false;

/** On entering the tavern: asks when the offer stands; after a choice calls `reopen` with the new room (the room switch redraws it). */
export async function maybeAskLayout(o: {
  api: GameAPI; ui: HTMLElement; toast: Toast; storage: SaveStorage;
  /** True while the 0-100 guide runs. */
  guideOn: () => boolean;
  reopen: (room: Room) => Promise<void>;
}): Promise<void> {
  if (asking) return;
  const kind = await o.api.tavernLayoutOffer();
  if (!kind || asking) return;
  if (kind === 'cellar') {
    const cellarBuilt = (await o.api.getPlayer()).cellarRoomId !== undefined;
    if (asking || !cellarCardDue({ guideOn: o.guideOn(), cellarBuilt, closed: o.storage.get(CELLAR_OFFER_CLOSED_KEY) === '1' })) return;
  }
  asking = true;
  const answer = await ask(o.ui, kind === 'cellar' ? CELLAR_OFFER_TEXT : LAYOUT_OFFER_TEXT);
  asking = false;
  if (!answer) {
    if (kind === 'cellar') o.storage.set(CELLAR_OFFER_CLOSED_KEY, '1');
    return;
  }
  if (kind === 'cellar') {
    const had = (await o.api.getInventory()).furniture;
    const room = await o.api.chooseTavernLayout(answer === 'rearrange' ? 'cellar' : 'sidedoor');
    if (!room) return void o.toast(CELLAR_OFFER_TEXT.blocked);
    const inBag = bagGainNames(had, (await o.api.getInventory()).furniture, (id) => getFurnitureType(id).name);
    if (answer === 'rearrange') o.toast(inBag ? `${CELLAR_OFFER_TEXT.done} In your bag: ${inBag}.` : CELLAR_OFFER_TEXT.done);
    await o.reopen(room);
    return;
  }
  const mode = answer;
  const bagBefore = (await o.api.getInventory()).furniture;
  const room = await o.api.chooseTavernLayout(mode);
  if (!room) return;
  // T15B-2: Keep mine names the pieces that went to the bag (the bag before and after the choice).
  const names = mode === 'keep' ? bagGainNames(bagBefore, (await o.api.getInventory()).furniture, (id) => getFurnitureType(id).name) : '';
  o.toast(mode === 'keep' ? keepToast(names) : LAYOUT_OFFER_TEXT.done.rearrange);
  await o.reopen(room);
}

type OfferText = { title: string; lead: string; rearrange: string; rearrangeSub: string; keep: string; keepSub: string };

function ask(parent: HTMLElement, t: OfferText): Promise<'rearrange' | 'keep' | null> {
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade');
    const box = el('div', 'ui-panel confirm-panel layout-offer');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const finish = (v: 'rearrange' | 'keep' | null): void => {
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      finish(null);
    };
    const close = el('button', 'btn panel-close', '✗');
    close.type = 'button';
    close.setAttribute('aria-label', 'Later');
    close.addEventListener('click', () => finish(null));
    const what = el('div', 'confirm-what inset');
    const info = el('div', 'confirm-info');
    // Step 2 look (layoutOffer3d.css): the lead, then one option row per choice (its name over what happens), the recommended one warm.
    const opt = (name: string, sub: string, rec: boolean): HTMLElement => {
      const row = el('div', `catalog-sub layout-offer-opt${rec ? ' recommended' : ''}`);
      row.append(el('b', '', name), document.createTextNode(sub));
      return row;
    };
    info.append(el('div', 'catalog-sub layout-offer-lead', t.lead), opt(t.rearrange, t.rearrangeSub, true), opt(t.keep, t.keepSub, false));
    what.append(info);
    const keep = textButton(t.keep, () => finish('keep'));
    keep.classList.add('quiet');
    const rearrange = textButton(t.rearrange, () => finish('rearrange'));
    rearrange.classList.add('confirm-yes', 'primary');
    const buttons = el('div', 'confirm-buttons');
    buttons.append(keep, rearrange);
    box.append(close, el('h2', 'panel-title plate', t.title), what, buttons);
    shade.append(box);
    shade.addEventListener('pointerdown', (e) => {
      if (e.target === shade) finish(null);
    });
    parent.append(shade);
    window.addEventListener('keydown', onKey, true);
    rearrange.focus();
  });
}
