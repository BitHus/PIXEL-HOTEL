// DELETE ACCOUNT, the confirm sheet (Lantern Dark, in the confirm-shade like the save-conflict dialog). Steps and texts are
// ui/deleteAccountFlow.ts (pure, tested); this file only draws them and asks the server once, after the second yes.
// Step 1: what is deleted, what stays (the game on this device), the password, a link to privacy.html#delete. Step 2: "for good?".
// Escape / a tap outside = Keep my account (never while the server is asked). Resolves true when the account was deleted.
import './accountSheets.css';
import type { CloudResult } from '../api/cloudSave.ts';
import { DELETE_PASSWORD_MAX, DELETE_TEXT, GUEST_DELETE_TEXT, GUEST_NO_PASSWORD, PRIVACY_DELETE_URL, deleteIntro, deleteNext, deleteQuestion, deleteSends, deleteStart, type DeleteEvent, type DeleteState } from './deleteAccountFlow.ts';
import { el, textButton } from './dom.ts';

export interface DeleteSheetDeps {
  username: string;
  /** cloud.deleteAccount: on success the device is already signed out. */
  deleteAccount(password: string): Promise<CloudResult>;
  /** L8: a guest ('Stop saving online'): no password field (the device secret is the proof), guest words; `username` is not shown. */
  guest?: boolean;
}

let open: (() => void) | null = null;

/** A link that opens in a new tab (the game keeps running behind it). */
export function newTabLink(text: string, href: string, cls = 'sheet-link'): HTMLAnchorElement {
  const a = el('a', cls, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

const list = (items: readonly string[]): HTMLElement => {
  const ul = el('ul', 'sheet-list');
  for (const t of items) ul.append(el('li', '', t));
  return ul;
};

/** Shows the sheet; resolves `deleted` plus a last line for the caller to show (e.g. "Please log in again."). */
export function askDeleteAccount(parent: HTMLElement, d: DeleteSheetDeps): Promise<{ deleted: boolean; message: string }> {
  open?.();
  return new Promise((resolve) => {
    let s: DeleteState = deleteStart();
    const g = d.guest === true;
    const T = g ? { ...DELETE_TEXT, ...GUEST_DELETE_TEXT } : DELETE_TEXT;
    const shade = el('div', 'confirm-shade account-shade');
    const box = el('div', 'ui-panel confirm-panel account-sheet');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', T.title);
    const title = el('h2', 'panel-title plate', T.title);
    const body = el('div', 'sheet-body');
    const message = el('p', 'panel-note sheet-message');
    message.setAttribute('role', 'status');
    const buttons = el('div', 'sheet-buttons');
    const pass = el('input', 'name-input');
    pass.type = 'password';
    pass.maxLength = DELETE_PASSWORD_MAX;
    pass.autocomplete = 'current-password';
    pass.setAttribute('aria-label', 'Password');
    const field = el('label', 'sheet-field', DELETE_TEXT.passwordLabel);
    field.append(pass);

    const finish = (): void => {
      if (open !== cancel) return;
      open = null;
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve({ deleted: s.deleted, message: s.message });
    };
    const send = (e: DeleteEvent): void => {
      const before = s;
      s = deleteNext(s, e);
      if (s === before) return;
      if (deleteSends(before, s)) {
        const password = s.password;
        void d.deleteAccount(password).then(
          (r) => send({ t: 'result', ok: r.ok, error: r.ok ? undefined : r.error }),
          () => send({ t: 'result', ok: false, error: 'network' }),
        );
      }
      if (s.step === 'closed') finish();
      else draw();
    };
    const cancel = (): void => send({ t: 'cancel' });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancel();
      } else if (e.key === 'Enter' && e.target === pass && s.step === 'explain') {
        e.preventDefault();
        send({ t: 'next', password: pass.value });
      }
    };

    function draw(): void {
      body.replaceChildren();
      buttons.replaceChildren();
      message.textContent = s.message;
      title.textContent = s.step === 'done' ? T.doneTitle : T.title;
      if (s.step === 'explain') {
        pass.value = '';
        body.append(
          el('p', 'panel-note', g ? GUEST_DELETE_TEXT.intro : deleteIntro(d.username)),
          el('div', 'sheet-head', DELETE_TEXT.goes),
          list(T.goesList),
          el('div', 'sheet-head', DELETE_TEXT.stays),
          list(T.staysList),
          newTabLink(DELETE_TEXT.more, PRIVACY_DELETE_URL),
        );
        if (!g) body.append(field);
        const keep = textButton(T.cancel, cancel, 'primary');
        const next = textButton(DELETE_TEXT.next, () => send({ t: 'next', password: g ? GUEST_NO_PASSWORD : pass.value }));
        buttons.append(keep, next);
        // Focus the SAFE button: Enter or Space right after opening keeps the account. (No keyboard pops up over the text on a phone.)
        keep.focus();
      } else if (s.step === 'confirm' || s.step === 'busy') {
        const busy = s.step === 'busy';
        body.append(el('p', 'panel-note', g ? GUEST_DELETE_TEXT.question : deleteQuestion(d.username)), el('p', 'panel-note', DELETE_TEXT.confirmNote));
        if (busy) message.textContent = DELETE_TEXT.busy;
        const back = textButton(DELETE_TEXT.back, () => send({ t: 'back' }), 'primary');
        const yes = textButton(T.yes, () => send({ t: 'yes' }), 'danger');
        back.disabled = busy;
        yes.disabled = busy;
        buttons.append(back, yes);
        if (!busy) back.focus();
      } else if (s.step === 'done') {
        body.append(el('p', 'panel-note', T.done));
        const close = textButton(DELETE_TEXT.close, cancel, 'primary');
        buttons.append(close);
        close.focus();
      }
    }

    box.append(title, body, message, buttons);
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
