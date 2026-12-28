// DELETE ACCOUNT, the pure part (Play account-deletion rule, docs/PLAN-PLAY-STORE.md): the texts and the steps of the confirm sheet
// (ui/deleteAccountSheet.ts draws them). Two confirms: 1 read what goes + type the password, 2 a plain "delete for good?" question.
// Nothing is sent before the second yes. No DOM, no network here.
import { accountMessage } from './accountText.ts';

/** Where the privacy page lives: RELATIVE, so it works under /PIXEL-HOTEL/ (GitHub Pages), /preview/<branch>/ and / (pocketbarrel.com). */
export const PRIVACY_URL = './privacy.html';
/** The "Seeing, correcting or deleting your data" part of that page (client/public/privacy.html id="delete"). */
export const PRIVACY_DELETE_URL = `${PRIVACY_URL}#delete`;
/** bcrypt reads 72 bytes at most (the server refuses longer). */
export const DELETE_PASSWORD_MAX = 72;

/** tools/ops/backup-db.sh keeps the whole database for 14 days; a deleted account rolls out of it with the copies. */
const SAFETY_COPY = 'A safety copy of our server, for about 14 days. Then it is gone too.';

export const DELETE_TEXT = {
  row: 'Delete account',
  rowHint: 'Removes your account and cloud save from our server for good. The game on this device stays',
  title: 'Delete account',
  goes: 'Deleted from our server, for good:',
  goesList: ['Your account and its name', 'Your cloud save and its older versions', 'Your shared rooms, public name and block list', 'Every device is signed out'],
  stays: 'Stays:',
  staysList: ['The game saved on this device. You can keep playing here without an account.', 'Reports you sent stay for safety, no longer tied to you.', SAFETY_COPY],
  passwordLabel: 'Type your password to go on',
  more: 'More about your data',
  next: 'Continue',
  cancel: 'Keep my account',
  confirmNote: 'This cannot be undone. Nobody can bring the account or the cloud save back, not even us.',
  yes: 'Yes, delete it for good',
  back: 'Go back',
  busy: 'Deleting...',
  doneTitle: 'Account deleted',
  done: 'Your account and cloud save are gone from our server. The game on this device is still here, and you are signed out.',
  close: 'Close',
} as const;

/** L8: a GUEST has no password; the sheet sends this in its place (cloud.deleteAccount uses the device secret and ignores it). */
export const GUEST_NO_PASSWORD = '(guest)';
/** L8: the same sheet for a guest ('Stop saving online'): other words, no password field, the same two confirms. */
export const GUEST_DELETE_TEXT = {
  title: 'Stop saving online',
  intro: 'You are playing as a guest.',
  goesList: ['Your guest save and its older versions', 'The link between this device and that save'],
  staysList: ['The game saved on this device. You can keep playing here.', 'A guest has no name and no shared rooms.', SAFETY_COPY],
  cancel: 'Keep saving online',
  question: 'Delete your guest save from our server for good?',
  yes: 'Yes, delete it',
  doneTitle: 'Online saving stopped',
  done: 'Your guest save is gone from our server. The game on this device is still here. Menu > Account can switch online saving on again.',
} as const;

/** "Signed in as Ann." */
export const deleteIntro = (username: string): string => `You are signed in as ${username}.`;
/** The second question. */
export const deleteQuestion = (username: string): string => `Delete the account ${username} for good?`;

export type DeleteStep = 'explain' | 'confirm' | 'busy' | 'done' | 'closed';

export interface DeleteState {
  step: DeleteStep;
  /** The password typed at step 1 (kept only while the sheet is open; cleared after every answer). */
  password: string;
  /** A plain line under the field (wrong password, no network), or ''. */
  message: string;
  /** How it ended once step is 'closed' or 'done'. */
  deleted: boolean;
}

export type DeleteEvent =
  | { t: 'next'; password: string }
  | { t: 'back' }
  | { t: 'yes' }
  | { t: 'cancel' }
  | { t: 'result'; ok: boolean; error?: string };

export const deleteStart = (): DeleteState => ({ step: 'explain', password: '', message: '', deleted: false });

/** A password that can be sent: something typed, not longer than the server reads (counted in bytes when a counter is given). */
export function passwordUsable(password: string, bytes: (s: string) => number = (s) => s.length): boolean {
  return password.length > 0 && bytes(password) <= DELETE_PASSWORD_MAX;
}

/** True when the sheet must ask the server now (the caller sends state.password exactly once per 'busy'). */
export const deleteSends = (before: DeleteState, after: DeleteState): boolean => before.step !== 'busy' && after.step === 'busy';

/** The next state. Unknown or out-of-place events change nothing (a double tap, Escape while deleting). */
export function deleteNext(s: DeleteState, e: DeleteEvent): DeleteState {
  switch (e.t) {
    case 'next':
      if (s.step !== 'explain') return s;
      if (!passwordUsable(e.password)) return { ...s, password: '', message: 'Type your password first.' };
      return { ...s, step: 'confirm', password: e.password, message: '' };
    case 'back':
      return s.step === 'confirm' ? { ...s, step: 'explain', password: '', message: '' } : s;
    case 'yes':
      return s.step === 'confirm' && s.password ? { ...s, step: 'busy', message: '' } : s;
    case 'cancel':
      // While the server is asked the sheet stays: the answer must be shown. After 'done' closing keeps deleted = true.
      return s.step === 'busy' || s.step === 'closed' ? s : { ...s, step: 'closed', password: '', message: '' };
    case 'result':
      if (s.step !== 'busy') return s;
      if (e.ok) return { step: 'done', password: '', message: '', deleted: true };
      // The session ended meanwhile (another device deleted or logged out): nothing to confirm any more.
      if (e.error === 'unauthorized') return { step: 'closed', password: '', message: accountMessage('unauthorized'), deleted: false };
      return { step: 'explain', password: '', message: accountMessage(e.error ?? ''), deleted: false };
  }
}
