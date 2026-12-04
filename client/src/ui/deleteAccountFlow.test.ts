import { describe, expect, it } from 'vitest';
import { DELETE_TEXT, PRIVACY_DELETE_URL, PRIVACY_URL, deleteIntro, deleteNext, deleteQuestion, deleteSends, deleteStart, passwordUsable, type DeleteEvent, type DeleteState } from './deleteAccountFlow.ts';

const run = (events: DeleteEvent[], from: DeleteState = deleteStart()): DeleteState => events.reduce(deleteNext, from);

describe('delete account: the steps', () => {
  it('needs the password, then a second yes, before anything is sent', () => {
    let s = deleteStart();
    expect(s.step).toBe('explain');
    expect(deleteNext(s, { t: 'yes' })).toBe(s); // no shortcut past the password
    const typed = deleteNext(s, { t: 'next', password: 'pw123456' });
    expect(typed).toMatchObject({ step: 'confirm', password: 'pw123456' });
    expect(deleteSends(s, typed)).toBe(false);
    s = deleteNext(typed, { t: 'yes' });
    expect(s.step).toBe('busy');
    expect(deleteSends(typed, s)).toBe(true);
    expect(deleteSends(s, deleteNext(s, { t: 'yes' }))).toBe(false); // a double tap sends once
  });

  it('an empty or too long password stays on the first step with a plain line', () => {
    for (const pw of ['', 'x'.repeat(73)]) {
      const s = deleteNext(deleteStart(), { t: 'next', password: pw });
      expect(s).toMatchObject({ step: 'explain', password: '', message: 'Type your password first.' });
    }
    expect(passwordUsable('é'.repeat(40), (t) => new TextEncoder().encode(t).length)).toBe(false); // 80 bytes
    expect(passwordUsable('é'.repeat(36), (t) => new TextEncoder().encode(t).length)).toBe(true);
  });

  it('Go back and Keep my account forget the typed password and delete nothing', () => {
    const back = run([{ t: 'next', password: 'pw123456' }, { t: 'back' }]);
    expect(back).toEqual(deleteStart());
    for (const before of [[], [{ t: 'next', password: 'pw123456' }]] as DeleteEvent[][]) {
      const s = run([...before, { t: 'cancel' }]);
      expect(s).toEqual({ step: 'closed', password: '', message: '', deleted: false });
    }
  });

  it('while the server is asked nothing can close or re-send', () => {
    const busy = run([{ t: 'next', password: 'pw123456' }, { t: 'yes' }]);
    for (const e of [{ t: 'cancel' }, { t: 'back' }, { t: 'yes' }, { t: 'next', password: 'other' }] as DeleteEvent[]) expect(deleteNext(busy, e)).toBe(busy);
  });

  it('success ends on the done step with the password gone; closing it keeps deleted', () => {
    const done = run([{ t: 'next', password: 'pw123456' }, { t: 'yes' }, { t: 'result', ok: true }]);
    expect(done).toEqual({ step: 'done', password: '', message: '', deleted: true });
    expect(deleteNext(done, { t: 'cancel' })).toMatchObject({ step: 'closed', deleted: true });
  });

  it('a wrong password or a server problem goes back to step 1 with a plain message, the password cleared', () => {
    const wrong = run([{ t: 'next', password: 'nope' }, { t: 'yes' }, { t: 'result', ok: false, error: 'bad_password' }]);
    expect(wrong).toEqual({ step: 'explain', password: '', message: 'Wrong password. Nothing was deleted.', deleted: false });
    expect(run([{ t: 'next', password: 'pw123456' }, { t: 'yes' }, { t: 'result', ok: false, error: 'rate_limited' }]).message).toMatch(/Too many tries/);
    expect(run([{ t: 'next', password: 'pw123456' }, { t: 'yes' }, { t: 'result', ok: false, error: 'network' }]).message).toMatch(/Could not reach the server/);
    // and it can be tried again
    expect(run([{ t: 'next', password: 'pw123456' }, { t: 'yes' }], wrong).step).toBe('busy');
  });

  it('an ended session closes the sheet: not deleted, please log in again', () => {
    const s = run([{ t: 'next', password: 'pw123456' }, { t: 'yes' }, { t: 'result', ok: false, error: 'unauthorized' }]);
    expect(s).toEqual({ step: 'closed', password: '', message: 'Please log in again.', deleted: false });
  });

  it('a stray result changes nothing', () => {
    const s = deleteStart();
    expect(deleteNext(s, { t: 'result', ok: true })).toBe(s);
  });
});

describe('delete account: the texts', () => {
  it('say what goes, that the device save stays, and that it cannot be undone', () => {
    expect(DELETE_TEXT.goesList.join(' ')).toMatch(/cloud save/);
    expect(DELETE_TEXT.goesList.join(' ')).toMatch(/shared rooms/);
    expect(DELETE_TEXT.staysList.join(' ')).toMatch(/on this device/);
    expect(DELETE_TEXT.confirmNote).toMatch(/cannot be undone/);
    expect(DELETE_TEXT.done).toMatch(/on this device is still here/);
    expect(deleteIntro('Ann')).toBe('You are signed in as Ann.');
    expect(deleteQuestion('Ann')).toBe('Delete the account Ann for good?');
    const all = JSON.stringify(DELETE_TEXT);
    expect(all).not.toMatch(/[–—!]/);
    expect(all).not.toMatch(/\binn\b/i);
  });
  it('the privacy links are relative (they work under /PIXEL-HOTEL/ and under /)', () => {
    expect(PRIVACY_URL).toBe('./privacy.html');
    expect(PRIVACY_DELETE_URL).toBe('./privacy.html#delete');
    expect(new URL(PRIVACY_DELETE_URL, 'https://bithus.github.io/PIXEL-HOTEL/').href).toBe('https://bithus.github.io/PIXEL-HOTEL/privacy.html#delete');
    expect(new URL(PRIVACY_URL, 'https://pocketbarrel.com/').href).toBe('https://pocketbarrel.com/privacy.html');
    expect(new URL(PRIVACY_URL, 'https://pocketbarrel.com/preview/x/index.html').href).toBe('https://pocketbarrel.com/preview/x/privacy.html');
  });
});
