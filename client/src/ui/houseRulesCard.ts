// HOUSE RULES CARD (Play user-generated-content rule): the short rules text of shared/data/houseRules.json in a Lantern Dark dialog,
// with "I agree" and "Not now". Shown through ui/houseRulesGate.ts (once per account on this device) before the first online share or
// chat. Escape / a tap outside = Not now. It only asks: nothing is stored here.
import './accountSheets.css';
import { HOUSE_RULES } from '@pixel-hotel/shared';
import { PRIVACY_URL } from './deleteAccountFlow.ts';
import { newTabLink } from './deleteAccountSheet.ts';
import { el, textButton } from './dom.ts';
import { sheetShade } from './sheetShade.ts';

let open: ((yes: boolean) => void) | null = null;

/** Shows the card; true = the player tapped "I agree". */
export function askHouseRules(parent: HTMLElement): Promise<boolean> {
  open?.(false);
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade account-shade');
    const box = el('div', 'ui-panel confirm-panel account-sheet house-rules');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', HOUSE_RULES.title);
    const finish = (yes: boolean): void => {
      if (open !== finish) return;
      open = null;
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve(yes);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      finish(false);
    };
    const rules = el('ol', 'sheet-list');
    for (const r of HOUSE_RULES.rules) rules.append(el('li', '', r));
    const agree = textButton(HOUSE_RULES.accept, () => finish(true), 'primary');
    const later = textButton(HOUSE_RULES.decline, () => finish(false), 'quiet');
    const buttons = el('div', 'sheet-buttons');
    buttons.append(later, agree);
    // The text scrolls, the two buttons never do: "I agree" was below the screen on a phone (owner, 29 Dec).
    const body = el('div', 'sheet-body');
    body.append(
      el('p', 'panel-note', HOUSE_RULES.intro),
      rules,
      el('p', 'panel-note', HOUSE_RULES.consequence),
      el('p', 'panel-note', HOUSE_RULES.help),
      newTabLink('Privacy', PRIVACY_URL),
    );
    box.append(el('h2', 'panel-title plate', HOUSE_RULES.title), body, buttons);
    shade.append(box);
    parent.append(shade);
    sheetShade(shade, () => finish(false));
    open = finish;
    window.addEventListener('keydown', onKey, true);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // the name or chat field's keyboard goes first
    agree.focus();
  });
}
