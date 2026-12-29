// ON-NAME (owner 7 Dec, open online test): the PUBLIC NAME card. A signed-in player without a public name cannot go online (the server
// refuses the socket with no_public_name), so the Online tile and the Visit card open this card: one field, the house rules first
// (ui/houseRulesGate.ts), then cloudApi.claimPublicName. The server decides (3-16 letters, digits, spaces; chat filter; unique; once);
// the local check only gives a quicker, clearer text. Lantern Dark sheet (account-sheet classes, ui/accountSheets.css).
import '../../ui/accountSheets.css';
import { newPublicNameProblem } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import { el, textButton } from '../../ui/dom.ts';
import type { HouseRulesGate } from '../../ui/houseRulesGate.ts';
import { sheetShade } from '../../ui/sheetShade.ts';
import { waitWords } from './waitText.ts';

/** Same limits as the server (server/src/rooms.ts cleanPublicName). */
export const PUBLIC_NAME_MIN_LEN = 3;
export const PUBLIC_NAME_MAX_LEN = 16;

/** The typed name in its stored form, or a reason it can never pass (before asking the server). */
export function checkPublicName(text: string): { ok: true; name: string } | { ok: false; why: 'short' | 'long' | 'chars' | 'reserved' } {
  const s = text.trim().replace(/\s+/g, ' ');
  if (s.length < PUBLIC_NAME_MIN_LEN) return { ok: false, why: 'short' };
  if (s.length > PUBLIC_NAME_MAX_LEN) return { ok: false, why: 'long' };
  // AU-1 / AU-2: plain A-Z, digits, spaces; never a staff or game-character name (shared newPublicNameProblem, the server's rule).
  const problem = newPublicNameProblem(s);
  if (problem) return { ok: false, why: problem };
  return { ok: true, name: s };
}

/** The line under the field for a refused name (local check or server answer). */
export function publicNameErrorText(error: string, waitMs?: number): string {
  switch (error) {
    case 'short':
      return `At least ${PUBLIC_NAME_MIN_LEN} letters or digits`;
    case 'long':
      return `At most ${PUBLIC_NAME_MAX_LEN} letters, digits or spaces`;
    case 'chars':
      return 'Only letters A to Z, digits and spaces';
    case 'reserved':
      return 'That name belongs to the game or its staff. Try another one';
    case 'public_name_taken':
      return 'That name is taken. Try another one';
    case 'bad_public_name':
      return 'That name is not allowed. Try another one';
    case 'public_name_set':
      return 'You already have a public name';
    case 'rate_limited':
      return `Too many tries. Wait ${waitWords(waitMs)}`;
    case 'network':
      return 'No connection to the server';
    case 'unauthorized':
      return 'Sign in first (Menu, Account)';
    default:
      return 'The name could not be saved. Try again';
  }
}

export interface PublicNameCardDeps {
  ui: HTMLElement;
  cloud: Pick<CloudApi, 'claimPublicName' | 'publicName'>;
  rules: HouseRulesGate | null;
  /** The name is set (claimed now, or it already was). */
  claimed(name: string): void;
}

export interface PublicNameCard {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
}

export function createPublicNameCard(d: PublicNameCardDeps): PublicNameCard {
  let shade: HTMLElement | null = null;
  const close = (): void => {
    shade?.remove();
    shade = null;
    window.removeEventListener('keydown', onKey, true);
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }
  function open(): void {
    if (shade) return;
    const s = el('div', 'confirm-shade account-shade');
    const box = el('div', 'ui-panel confirm-panel account-sheet public-name-card');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Choose your public name');
    const form = el('form', 'sheet-form');
    const field = el('label', 'sheet-field', 'Public name');
    const input = el('input', 'name-input public-name-input');
    input.type = 'text';
    input.maxLength = PUBLIC_NAME_MAX_LEN;
    input.autocomplete = 'off';
    input.spellcheck = false;
    field.append(input);
    const msg = el('p', 'sheet-message public-name-message');
    msg.setAttribute('role', 'status');
    let busy = false;
    const submit = (): void => {
      if (busy) return;
      const c = checkPublicName(input.value);
      if (!c.ok) {
        msg.textContent = publicNameErrorText(c.why);
        return;
      }
      busy = true;
      msg.textContent = '';
      void (async () => {
        try {
          if (d.rules && !(await d.rules.ensure())) {
            msg.textContent = 'Agree to the house rules to go online';
            return;
          }
          msg.textContent = 'Saving...';
          const r = await d.cloud.claimPublicName(c.name);
          if (shade !== s) return; // closed meanwhile (another account signed in): the name is not this one's
          if (r.ok) {
            close();
            d.claimed(r.value);
            return;
          }
          if (r.error === 'public_name_set') {
            // Claimed before (another device): use that one.
            const now = await d.cloud.publicName();
            if (shade !== s) return;
            if (now.ok && now.value) {
              close();
              d.claimed(now.value);
              return;
            }
          }
          msg.textContent = publicNameErrorText(r.error, r.waitMs);
        } finally {
          busy = false;
        }
      })();
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submit();
    });
    const later = textButton('Not now', close, 'quiet');
    later.type = 'button';
    const go = textButton('Save name', () => {}, 'primary');
    go.type = 'submit';
    const buttons = el('div', 'sheet-buttons');
    buttons.append(later, go);
    const body = el('div', 'sheet-body');
    body.append(
      el('p', 'panel-note', 'Players see this name and use it to visit your room. Use 3–16 letters (A–Z), digits or spaces.'),
      el('p', 'panel-note', 'Never use your real name. You can’t change this name later.'),
      field,
    );
    form.append(body, msg, buttons);
    box.append(el('h2', 'panel-title plate', 'Your public name'), form);
    s.append(box);
    d.ui.append(s);
    sheetShade(s, close);
    shade = s;
    window.addEventListener('keydown', onKey, true);
    input.focus();
  }
  return {
    open,
    close,
    get isOpen() {
      return shade !== null;
    },
  };
}
