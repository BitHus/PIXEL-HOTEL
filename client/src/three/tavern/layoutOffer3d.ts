// KITCHEN APART (SAVE 56, docs/PLAN-KITCHEN-15DEC.md option 2): an old tavern (the open kitchen annex) is asked ONCE per visit, on entering,
// how it moves into the new tavern (brewhouse, kitchen and hall apart): 'Rearrange for me' or 'Keep mine'. A close (✗, Escape, a tap
// outside) asks again on the next visit; nothing changes until the player picks. The rule is shared/src/tavernLayout.ts; this is only the card.
import type { GameAPI, Room } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import './layoutOffer3d.css';

export const LAYOUT_OFFER_TEXT = {
  title: 'Your tavern grew rooms',
  lead: 'The brewhouse and the kitchen now have their own rooms behind the bar. How do you want to move in?',
  rearrange: 'Rearrange for me',
  rearrangeSub: 'Set up like a new tavern. Your other pieces go near where they stood.',
  keep: 'Keep mine',
  keepSub: 'Your pieces stay. The bar moves to the new bar row; what no longer fits goes to your bag.',
  done: { rearrange: 'Your tavern is set up anew.', keep: 'Moved in. Check your bag for pieces that no longer fit.' },
} as const;

let asking = false;

/** On entering the tavern: asks when the offer stands; after a choice calls `reopen` with the new room (the room switch redraws it). */
export async function maybeAskLayout(o: { api: GameAPI; ui: HTMLElement; toast: Toast; reopen: (room: Room) => Promise<void> }): Promise<void> {
  if (asking || !(await o.api.tavernLayoutOffer())) return;
  asking = true;
  const mode = await ask(o.ui);
  asking = false;
  if (!mode) return;
  const room = await o.api.chooseTavernLayout(mode);
  if (!room) return;
  o.toast(LAYOUT_OFFER_TEXT.done[mode]);
  await o.reopen(room);
}

function ask(parent: HTMLElement): Promise<'rearrange' | 'keep' | null> {
  const t = LAYOUT_OFFER_TEXT;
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
