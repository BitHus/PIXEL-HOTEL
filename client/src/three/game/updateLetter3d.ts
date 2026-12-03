// UPDATE LETTER (3D, owner 3 Dec): on load, when the newest letter (shared/data/updateLetters.json) is not the one this device last read,
// Quill the post-pigeon flaps in, drops a sealed letter and flies off; a tap unfolds it on a parchment card. Close (or the letter's end)
// stores the id. 'Past letters' = a little bundle: older letters stay readable. Settings > Controls has an off switch. The read id lives
// on the device (3D page storage), never in the save. Reduced motion = the letter just appears and unfolds without movement.
// `gate` resolves when no letter is waiting or showing; the welcome-back card waits for it (letter first, never both).

import { LETTER_BIRD, LETTER_WRITER, UPDATE_LETTERS, letterDay, letterToShow, lettersDue, pastLetters, type UpdateLetter } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { audio3d } from '../audio/audio3d.ts';
import { birdBody, birdWing, bundleArt, doodleArt, sealArt } from './letterArt3d.ts';
import './updateLetter3d.css';

const READ_KEY = 'updateLetterRead';
const OFF_KEY = 'updateLettersOff';

export interface UpdateLetter3dHooks {
  storage: SaveStorage;
  ui: HTMLElement;
  letters?: readonly UpdateLetter[];
}

const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function setupUpdateLetter3d(h: UpdateLetter3dHooks) {
  // TESTER 3 DEC 6: a letter waits for its date on the reader's own calendar (local day), so one written ahead never shows early.
  const now = new Date();
  const letters = lettersDue(h.letters ?? UPDATE_LETTERS, letterDay(now.getFullYear(), now.getMonth() + 1, now.getDate()));
  let resolveGate: () => void = () => undefined;
  let gate = Promise.resolve();
  let busy = false;

  const card = el('div', 'letter-card');
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Letter from the Barrel Post');
  h.ui.appendChild(card);

  const markRead = (id: string): void => {
    h.storage.set(READ_KEY, id);
  };
  const isOff = (): boolean => h.storage.get(OFF_KEY) === '1';

  const finish = (): void => {
    card.hidden = true;
    card.replaceChildren();
    busy = false;
    resolveGate();
  };

  /** One letter on the card. `past` adds a Back button instead of the bundle link. */
  function showLetter(l: UpdateLetter, past: boolean): void {
    const title = el('h2', 'letter-title', l.title);
    const date = el('div', 'letter-date', l.id);
    const head = el('div', 'letter-head');
    head.append(el('div', 'letter-headtext'), sealArt(l.seal));
    head.firstElementChild?.append(date, title);
    const body = el('div', 'letter-body');
    body.append(...l.lines.map((t) => el('p', 'letter-line', t)));
    if (l.ps) body.append(el('p', 'letter-ps', l.ps));
    const sign = el('div', 'letter-sign');
    sign.append(doodleArt(l.doodle), el('div', 'letter-by', `With warm regards,\n${LETTER_WRITER}`));
    body.append(sign);

    const foot = el('div', 'letter-foot');
    const close = el('button', 'btn letter-close', 'Close');
    close.type = 'button';
    close.addEventListener('click', () => {
      audio3d.sfx('uiClose');
      finish();
    });
    foot.append(close);
    if (past) {
      const back = el('button', 'letter-link', 'Back');
      back.type = 'button';
      back.addEventListener('click', () => showBundle());
      foot.prepend(back);
    } else if (pastLetters(letters).length > 0) {
      const more = el('button', 'letter-link', 'Past letters');
      more.type = 'button';
      more.addEventListener('click', () => showBundle());
      foot.prepend(more);
    }
    card.replaceChildren(head, body, foot);
  }

  function showBundle(): void {
    const head = el('div', 'letter-head');
    const t = el('div', 'letter-headtext');
    t.append(el('div', 'letter-date', 'Tied with string'), el('h2', 'letter-title', 'Past letters'));
    head.append(t, bundleArt());
    const body = el('div', 'letter-body');
    for (const l of letters) {
      const b = el('button', 'letter-old');
      b.type = 'button';
      b.append(sealArt(l.seal, 2), el('span', 'letter-old-text', `${l.title}`), el('span', 'letter-old-date', l.id));
      b.addEventListener('click', () => {
        audio3d.sfx('click');
        showLetter(l, true);
      });
      body.append(b);
    }
    const foot = el('div', 'letter-foot');
    const close = el('button', 'btn letter-close', 'Close');
    close.type = 'button';
    close.addEventListener('click', finish);
    foot.append(close);
    card.replaceChildren(head, body, foot);
  }

  function unfold(l: UpdateLetter): void {
    markRead(l.id);
    showLetter(l, false);
    card.classList.toggle('letter-unfold', !reduced());
    card.hidden = false;
    audio3d.sfx('click');
    audio3d.tune([[880, 30], [520, 40], [700, 50]]);
  }

  /** Quill flaps in, drops the letter and leaves; then the sealed letter waits for a tap. */
  function deliver(l: UpdateLetter): void {
    busy = true;
    gate = new Promise<void>((r) => (resolveGate = r));
    const env = el('button', 'letter-env');
    env.type = 'button';
    env.setAttribute('aria-label', 'A letter has arrived. Open it');
    const paper = el('span', 'letter-env-paper');
    paper.append(sealArt(l.seal, 3));
    env.append(paper, el('span', 'letter-env-tag', 'A letter!'));
    env.addEventListener('click', () => {
      env.remove();
      unfold(l);
    });
    const still = reduced();
    if (still) {
      h.ui.appendChild(env);
      env.classList.add('letter-env-shown');
      return;
    }
    const bird = el('div', 'letter-bird');
    bird.setAttribute('aria-hidden', 'true');
    const wing = birdWing(3);
    wing.classList.add('letter-wing');
    bird.append(birdBody(4), wing);
    bird.title = LETTER_BIRD;
    bird.addEventListener('animationend', () => bird.remove());
    window.setTimeout(() => {
      h.ui.append(bird);
      audio3d.sfx('uiOpen');
    }, 600);
    window.setTimeout(() => {
      h.ui.appendChild(env);
      env.classList.add('letter-env-shown', 'letter-env-drop');
    }, 1500);
  }

  /** Call once on load: delivers the newest unread letter (unless off). */
  function check(): void {
    if (busy || isOff()) return;
    const l = letterToShow(letters, h.storage.get(READ_KEY));
    if (l) deliver(l);
  }
  check();

  return {
    /** Resolves when no letter is waiting or open (the welcome-back card waits for it). */
    gate: (): Promise<void> => gate,
    pending: (): boolean => busy,
    off: (): boolean => isOff(),
    setOff(v: boolean): void {
      if (v) h.storage.set(OFF_KEY, '1');
      else h.storage.remove(OFF_KEY);
    },
  };
}
