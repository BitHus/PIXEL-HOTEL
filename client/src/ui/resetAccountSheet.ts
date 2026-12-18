// RESET ACCOUNT, the confirm sheet (the delete-account sheet's look: Lantern Dark in the confirm shade). Steps and texts are
// api/accountReset.ts (pure, tested). Step 1: what goes, what is kept (+ the cloud line when signed in), 'Keep my game' focused.
// Step 2: 'Are you sure?' + type RESET; the red button works only with the word typed. Escape / a tap outside = Keep my game.
// Resolves true only after the second yes; the caller then resets the storage and reloads.
import './accountSheets.css';
import { RESET_TEXT, resetNext, resetStart, resetWordOk, type ResetEvent, type ResetState } from '../api/accountReset.ts';
import { el, textButton } from './dom.ts';

let open: (() => void) | null = null;

const list = (items: readonly string[]): HTMLElement => {
  const ul = el('ul', 'sheet-list');
  for (const t of items) ul.append(el('li', '', t));
  return ul;
};

/** Shows the sheet; `signedIn` adds the cloud line. Resolves true when the player confirmed the reset. */
export function askResetAccount(parent: HTMLElement, signedIn: boolean): Promise<boolean> {
  open?.();
  return new Promise((resolve) => {
    let s: ResetState = resetStart();
    const shade = el('div', 'confirm-shade account-shade');
    const box = el('div', 'ui-panel confirm-panel account-sheet');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', RESET_TEXT.title);
    const title = el('h2', 'panel-title plate', RESET_TEXT.title);
    const body = el('div', 'sheet-body');
    const buttons = el('div', 'sheet-buttons');
    const word = el('input', 'name-input');
    word.type = 'text';
    word.autocomplete = 'off';
    word.spellcheck = false;
    word.maxLength = 12;
    word.setAttribute('aria-label', RESET_TEXT.typeLabel);
    const field = el('label', 'sheet-field', RESET_TEXT.typeLabel);
    field.append(word);

    const finish = (): void => {
      if (open !== cancel) return;
      open = null;
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve(s.confirmed);
    };
    const send = (e: ResetEvent): void => {
      const before = s;
      s = resetNext(s, e);
      if (s === before) return;
      if (s.step === 'closed') finish();
      else draw();
    };
    const cancel = (): void => send({ t: 'cancel' });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancel();
      } else if (e.key === 'Enter' && e.target === word && s.step === 'confirm') {
        e.preventDefault();
        send({ t: 'yes', typed: word.value });
      }
    };

    function draw(): void {
      body.replaceChildren();
      buttons.replaceChildren();
      if (s.step === 'explain') {
        body.append(
          el('p', 'panel-note', RESET_TEXT.intro),
          el('div', 'sheet-head', RESET_TEXT.goes),
          list(RESET_TEXT.goesList),
          el('div', 'sheet-head', RESET_TEXT.stays),
          list(RESET_TEXT.staysList),
        );
        if (signedIn) body.append(el('p', 'panel-note', RESET_TEXT.cloudNote));
        const keep = textButton(RESET_TEXT.cancel, cancel, 'primary');
        buttons.append(keep, textButton(RESET_TEXT.next, () => send({ t: 'next' })));
        keep.focus(); // the SAFE button: Enter or Space right after opening keeps the game
      } else if (s.step === 'confirm') {
        word.value = '';
        body.append(el('p', 'panel-note', RESET_TEXT.confirmQuestion), field);
        const back = textButton(RESET_TEXT.back, () => send({ t: 'back' }), 'primary');
        const yes = textButton(RESET_TEXT.yes, () => send({ t: 'yes', typed: word.value }), 'danger');
        yes.disabled = true;
        word.oninput = () => {
          yes.disabled = !resetWordOk(word.value);
        };
        buttons.append(back, yes);
        back.focus();
      }
    }

    box.append(title, body, buttons);
    shade.append(box);
    shade.addEventListener('pointerdown', (e) => {
      if (e.target === shade) cancel();
    });
    parent.append(shade);
    open = cancel;
    window.addEventListener('keydown', onKey, true);
    draw();
  });
}
