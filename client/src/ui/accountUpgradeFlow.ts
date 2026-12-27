// L8 GUEST UPGRADE + RECOVERY, the pure part (docs/PLAN-GUEST-ACCOUNTS.md 4, 7): texts and steps of the 'Save your game' sheet
// (ui/accountUpgradeSheet.ts draws them). 'upgrade' = a guest picks a name + password (13+ box); 'recover' = name + recovery code +
// a new password. Both end on the RECOVERY CODE screen: shown once, Copy, and it closes only with 'I wrote it down'.
// Nothing is sent before the form passes the same shared rules the server uses. No DOM, no network here.
import { formatRecoveryCode, normalizeRecoveryCode, passwordProblem, usernameProblem } from '@pixel-hotel/shared';
import { accountMessage } from './accountText.ts';

export type UpgradeMode = 'upgrade' | 'recover';

export const UPGRADE_TEXT = {
  title: 'Save your game',
  intro: 'You are playing as a guest: your game is saved for this device only. Pick a name and a password to keep it and to play on any device.',
  keeps: 'Nothing is lost: same tavern, same items.',
  privacy: 'Only a name and a password. No email.',
  nameLabel: 'Name',
  passLabel: 'Password (8 or more)',
  age: 'I am 13 or older',
  save: 'Save my game',
  later: 'Later',
  busy: 'Saving...',
  recoverTitle: 'Use your recovery code',
  recoverIntro: 'Forgot your password? Type your name, your recovery code and a new password.',
  codeLabel: 'Recovery code',
  newPassLabel: 'New password (8 or more)',
  recover: 'Set the new password',
  cancel: 'Cancel',
  codeTitle: 'Your recovery code',
  codeWhy: 'Write this code down and keep it safe. If you ever forget your password, this code is the ONLY way back in: there is no email.',
  codeOnce: 'It is shown only this once. We keep no readable copy.',
  codeNew: 'Your old code is used up. This is your new one.',
  copy: 'Copy',
  copied: 'Copied.',
  copyFailed: 'Could not copy. Please write it down.',
  wrote: 'I wrote it down',
  wroteAsk: 'Sure? Tap again to close. The code will not be shown again.',
  done: 'Saved. You are signed in.',
} as const;

export type UpgradeStep = 'form' | 'busy' | 'code' | 'closed';

export interface UpgradeState {
  mode: UpgradeMode;
  step: UpgradeStep;
  /** A plain line under the form, or ''. */
  message: string;
  /** What is sent while 'busy' (cleared after every answer). */
  form: UpgradeForm | null;
  /** The recovery code as shown ('K7QX-2MHD-...'), only at step 'code'. */
  code: string;
  /** 'I wrote it down' was tapped once (the second tap closes). */
  asked: boolean;
  /** True once the account was upgraded or recovered (also after closing). */
  done: boolean;
}

export interface UpgradeForm {
  username: string;
  password: string;
  age13: boolean;
  /** Recover only: the normalized code. */
  code: string;
}

export type UpgradeEvent =
  | { t: 'submit'; username: string; password: string; age13: boolean; code?: string }
  | { t: 'result'; ok: boolean; recoveryCode?: string; error?: string }
  | { t: 'wrote' }
  | { t: 'cancel' };

export const upgradeStart = (mode: UpgradeMode): UpgradeState => ({ mode, step: 'form', message: '', form: null, code: '', asked: false, done: false });

/** Why the form cannot be sent (a player-facing line), or null. Same rules as the server (shared usernameProblem / passwordProblem). */
export function upgradeFormProblem(mode: UpgradeMode, f: { username: string; password: string; age13: boolean; code?: string }): string | null {
  const name = f.username.trim();
  if (mode === 'upgrade') {
    const up = usernameProblem(name);
    if (up) return accountMessage(up);
  } else {
    if (name.length === 0) return 'Type your name.';
    if (normalizeRecoveryCode(f.code ?? '') === null) return 'The recovery code has 20 letters and digits. Check it once more.';
  }
  const pp = passwordProblem(f.password, name);
  if (pp) return accountMessage(pp);
  if (mode === 'upgrade' && !f.age13) return accountMessage('age_required');
  return null;
}

/** True when the sheet must ask the server now (once per 'busy', with after.form). */
export const upgradeSends = (before: UpgradeState, after: UpgradeState): boolean => before.step !== 'busy' && after.step === 'busy';

export function upgradeNext(s: UpgradeState, e: UpgradeEvent): UpgradeState {
  switch (e.t) {
    case 'submit': {
      if (s.step !== 'form') return s;
      const problem = upgradeFormProblem(s.mode, e);
      if (problem) return { ...s, message: problem };
      return { ...s, step: 'busy', message: '', form: { username: e.username.trim(), password: e.password, age13: e.age13, code: normalizeRecoveryCode(e.code ?? '') ?? '' } };
    }
    case 'result':
      if (s.step !== 'busy') return s;
      if (e.ok && e.recoveryCode) return { ...s, step: 'code', message: '', form: null, code: formatRecoveryCode(normalizeRecoveryCode(e.recoveryCode) ?? e.recoveryCode), done: true };
      return { ...s, step: 'form', form: null, message: accountMessage(e.ok ? 'bad_answer' : (e.error ?? '')) };
    case 'wrote':
      // Two taps: the code can never be shown again, so a slip of the thumb must not close it.
      if (s.step !== 'code') return s;
      return s.asked ? { ...s, step: 'closed', code: '' } : { ...s, asked: true, message: UPGRADE_TEXT.wroteAsk };
    case 'cancel':
      // Only the form can be left. While the server is asked the answer must be shown; the code screen closes only by 'I wrote it down'.
      return s.step === 'form' ? { ...s, step: 'closed', form: null, message: '' } : s;
  }
}
