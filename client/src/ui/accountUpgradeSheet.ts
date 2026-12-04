// L8 'Save your game' sheet (guest -> name + password) and the 'Use your recovery code' sheet, both ending on the RECOVERY CODE screen
// (Copy, 'I wrote it down'). Lantern Dark, in the confirm-shade like the Delete account sheet. Steps and texts are
// ui/accountUpgradeFlow.ts (pure, tested); this file only draws them and asks the server once per submit.
// Escape / a tap outside = Later, only on the form: the code screen closes only with 'I wrote it down'.
import './accountSheets.css';
import type { CloudResult } from '../api/cloudSave.ts';
import { UPGRADE_TEXT, upgradeNext, upgradeSends, upgradeStart, type UpgradeEvent, type UpgradeForm, type UpgradeMode, type UpgradeState } from './accountUpgradeFlow.ts';
import { PRIVACY_URL } from './deleteAccountFlow.ts';
import { newTabLink } from './deleteAccountSheet.ts';
import { el, textButton } from './dom.ts';

export interface UpgradeSheetDeps {
  mode: UpgradeMode;
  /** cloud.upgrade or cloud.recover: on success the device is signed in under the name. */
  send(form: UpgradeForm): Promise<CloudResult<{ recoveryCode: string }>>;
  /** Puts text on the clipboard; false / a throw = could not. Default: navigator.clipboard. */
  copy?(text: string): Promise<boolean>;
}

let open: (() => void) | null = null;

const clipboardCopy = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

function input(type: string, label: string, max: number, autocomplete: AutoFill): { field: HTMLElement; box: HTMLInputElement } {
  const box = el('input', 'name-input');
  box.type = type;
  box.maxLength = max;
  box.autocomplete = autocomplete;
  box.setAttribute('autocapitalize', 'off');
  box.spellcheck = false;
  const field = el('label', 'sheet-field', label);
  field.append(box);
  return { field, box };
}

/** Shows the sheet; resolves `done` (true = the account now has a name, or the password was set anew). */
export function askUpgrade(parent: HTMLElement, d: UpgradeSheetDeps): Promise<{ done: boolean }> {
  open?.();
  return new Promise((resolve) => {
    let s: UpgradeState = upgradeStart(d.mode);
    const recover = d.mode === 'recover';
    const shade = el('div', 'confirm-shade account-shade');
    const box = el('div', 'ui-panel confirm-panel account-sheet');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const title = el('h2', 'panel-title plate');
    const body = el('div', 'sheet-body');
    const message = el('p', 'panel-note sheet-message');
    message.setAttribute('role', 'status');
    const buttons = el('div', 'sheet-buttons');
    const name = input('text', UPGRADE_TEXT.nameLabel, 16, 'username');
    const code = input('text', UPGRADE_TEXT.codeLabel, 40, 'off');
    const pass = input('password', recover ? UPGRADE_TEXT.newPassLabel : UPGRADE_TEXT.passLabel, 72, 'new-password');
    const ageRow = el('label', 'sheet-check');
    const age = el('input');
    age.type = 'checkbox';
    ageRow.append(age, el('span', '', UPGRADE_TEXT.age));
    let drawn: UpgradeState['step'] | null = null;

    const finish = (): void => {
      if (open !== cancel) return;
      open = null;
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve({ done: s.done });
    };
    const send = (e: UpgradeEvent): void => {
      const before = s;
      s = upgradeNext(s, e);
      if (s === before) return;
      if (upgradeSends(before, s) && s.form) {
        void d.send(s.form).then(
          (r) => send(r.ok ? { t: 'result', ok: true, recoveryCode: r.recoveryCode } : { t: 'result', ok: false, error: r.error }),
          () => send({ t: 'result', ok: false, error: 'network' }),
        );
      }
      if (s.step === 'closed') finish();
      else draw();
    };
    const submit = (): void => send({ t: 'submit', username: name.box.value, password: pass.box.value, age13: age.checked, code: code.box.value });
    const cancel = (): void => send({ t: 'cancel' });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancel();
      } else if (e.key === 'Enter' && s.step === 'form' && e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') {
        e.preventDefault();
        submit();
      }
    };

    function draw(): void {
      message.textContent = s.step === 'busy' ? UPGRADE_TEXT.busy : s.message;
      box.setAttribute('aria-label', s.step === 'code' ? UPGRADE_TEXT.codeTitle : recover ? UPGRADE_TEXT.recoverTitle : UPGRADE_TEXT.title);
      title.textContent = box.getAttribute('aria-label');
      const busy = s.step === 'busy';
      if (s.step === 'form' || busy) {
        // The fields are kept between a refusal and the next try (only the password is cleared), so the form is built once.
        if (drawn !== 'form' && drawn !== 'busy') {
          body.replaceChildren();
          if (recover) body.append(el('p', 'panel-note', UPGRADE_TEXT.recoverIntro), name.field, code.field, pass.field);
          else body.append(el('p', 'panel-note', UPGRADE_TEXT.intro), el('p', 'panel-note', UPGRADE_TEXT.keeps), name.field, pass.field, ageRow, el('p', 'panel-note', UPGRADE_TEXT.privacy), newTabLink('Privacy', PRIVACY_URL));
        }
        if (drawn === 'busy' && !busy) pass.box.value = '';
        const go = textButton(recover ? UPGRADE_TEXT.recover : UPGRADE_TEXT.save, submit, 'primary');
        const later = textButton(recover ? UPGRADE_TEXT.cancel : UPGRADE_TEXT.later, cancel);
        go.disabled = busy;
        later.disabled = busy;
        buttons.replaceChildren(later, go);
      } else if (s.step === 'code') {
        if (drawn !== 'code') {
          pass.box.value = '';
          code.box.value = '';
          const shown = el('div', 'sheet-code', s.code);
          shown.setAttribute('aria-label', `Recovery code: ${s.code.split('').join(' ')}`);
          body.replaceChildren(el('p', 'panel-note', recover ? UPGRADE_TEXT.codeNew : UPGRADE_TEXT.done), shown, el('p', 'panel-note', UPGRADE_TEXT.codeWhy), el('p', 'panel-note', UPGRADE_TEXT.codeOnce));
          const copy = textButton(UPGRADE_TEXT.copy, () => {
            const text = s.code;
            void (d.copy ?? clipboardCopy)(text).then(
              (ok) => (message.textContent = ok ? UPGRADE_TEXT.copied : UPGRADE_TEXT.copyFailed),
              () => (message.textContent = UPGRADE_TEXT.copyFailed),
            );
          });
          const wrote = textButton(UPGRADE_TEXT.wrote, () => send({ t: 'wrote' }), 'primary');
          buttons.replaceChildren(copy, wrote);
          copy.focus();
        }
      }
      drawn = s.step;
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
