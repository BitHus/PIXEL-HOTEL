// UPDATE LETTER (3D, owner 3 Dec): on load, when the newest letter (shared/data/updateLetters.json) is not the one this device last read,
// Quill the post-pigeon flaps in, drops a sealed letter and flies off; a tap unfolds it on a parchment card. Close (or the letter's end)
// stores the id. 'Past letters' = a little bundle: older letters stay readable. Settings > Controls has an off switch. The read id lives
// on the device (3D page storage), never in the save. Reduced motion = the letter just appears and unfolds without movement.
// `gate` resolves when no letter is waiting or showing; the welcome-back card waits for it (letter first, never both).

// LF1 (review 4 Dec #1): the waiting envelope is ONE 44 px night disc with a candle dot in the LEFT column under the guide lane (placed by
// placeEnv below), hidden while any panel, drawer, question or the emote wheel is open; a save younger than a day gets ONE welcome letter
// and no update letter (shared letterPick).
import { LETTER_BIRD, LETTER_WRITER, UPDATE_LETTERS, letterDay, letterPick, lettersDue, pastLetters, type UpdateLetter } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { audio3d } from '../audio/audio3d.ts';
import { birdBody, birdWing, bundleArt, doodleArt, sealArt } from './letterArt3d.ts';
import { scrollFade } from '../../ui/scrollFade.ts';
import './updateLetter3d.css';

const READ_KEY = 'updateLetterRead';
const OFF_KEY = 'updateLettersOff';
const WELCOME_KEY = 'welcomeLetterRead';

export interface UpdateLetter3dHooks {
  storage: SaveStorage;
  ui: HTMLElement;
  letters?: readonly UpdateLetter[];
  /** LF1: how old the save is (ms), null = unknown (an old save). Read when the letter is picked. */
  saveAgeMs?: () => number | null;
}

/** LF1: the envelope's top: 6 px under the lowest of the guide card and the quest chip in the left column (they change height). */
function placeEnv(env: HTMLElement, ui: HTMLElement): void {
  let bottom = 0;
  for (const sel of ['.g2:not([hidden])', '.quest-card:not([hidden])', '.sb3-chip:not([hidden])']) {
    const box = ui.querySelector<HTMLElement>(sel);
    const r = box?.getBoundingClientRect();
    // Only what shares the left column counts (on a wide screen the quest card sits on the right).
    if (r && r.width > 0 && r.left < 120) bottom = Math.max(bottom, r.bottom);
  }
  env.style.top = bottom > 0 ? `${Math.round(bottom + 6)}px` : '';
}

const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-03' -> '3 Dec 2026' for the date stamp (anything else is shown as it is). */
export function letterStamp(id: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(id);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : id;
}

/** R1 (O24): a small feather beside the kicker line (flat SVG mark, ink + clay). */
const FEATHER =
  '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13.5 1.5C8.5 1.8 4.6 5.6 4 10.6l-1.6 3 .9.6 1.7-2.6c5.2-.2 8.6-4.2 8.5-10.1z" fill="#b86f50" stroke="#733e39" stroke-width="1"/><path d="M3.6 13.4 10.5 5" stroke="#733e39" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>';

/** The head of the card: badge over the top edge, kicker 'Barrel Post' + date stamp, the title. */
function letterHead(badge: HTMLElement, stamp: string, title: string): HTMLElement {
  const head = el('div', 'letter-head');
  const from = el('span', 'letter-from');
  from.innerHTML = FEATHER;
  from.append('Barrel Post');
  const kicker = el('div', 'letter-kicker');
  kicker.append(from, el('span', 'letter-date', stamp));
  const text = el('div', 'letter-headtext');
  text.append(kicker, el('h2', 'letter-title', title));
  head.append(badge, text);
  return head;
}

function badgeOf(art: HTMLElement, bundle = false): HTMLElement {
  const b = el('span', bundle ? 'letter-badge letter-badge-bundle' : 'letter-badge');
  b.setAttribute('aria-hidden', 'true');
  b.append(art);
  return b;
}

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

  // POLISH 7 DEC: on a PC Escape closes an open letter like every panel (same as Got it / Close); before, Escape went past it to
  // the panel under it and the letter stayed on top.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || card.hidden) return;
      e.stopPropagation();
      audio3d.sfx('uiClose');
      finish();
    },
    true,
  );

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
  function showLetter(l: UpdateLetter, past: boolean, welcome = false): void {
    const head = letterHead(badgeOf(sealArt(l.seal, 3)), welcome ? 'Welcome' : letterStamp(l.id), l.title);
    const body = el('div', 'letter-body');
    scrollFade(body);
    body.append(...l.lines.map((t) => el('p', 'letter-line', t)));
    if (l.ps) body.append(el('p', 'letter-ps', l.ps));
    const sign = el('div', 'letter-sign');
    sign.append(doodleArt(l.doodle), el('div', 'letter-by', `With warm regards,\n${LETTER_WRITER}`));
    body.append(sign);

    const foot = el('div', 'letter-foot');
    const close = el('button', 'btn letter-close', past ? 'Close' : 'Got it');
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
    } else if (!welcome && pastLetters(letters).length > 0) {
      const more = el('button', 'letter-link', 'Past letters');
      more.type = 'button';
      more.addEventListener('click', () => showBundle());
      foot.prepend(more);
    }
    card.replaceChildren(head, body, foot);
  }

  function showBundle(): void {
    const head = letterHead(badgeOf(bundleArt(2), true), `${letters.length} letters`, 'Past letters');
    const body = el('div', 'letter-body');
    scrollFade(body);
    for (const l of letters) {
      const b = el('button', 'letter-old');
      b.type = 'button';
      b.append(sealArt(l.seal, 2), el('span', 'letter-old-text', `${l.title}`), el('span', 'letter-old-date', letterStamp(l.id)));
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

  function unfold(l: UpdateLetter, welcome: boolean): void {
    if (welcome) {
      // LF1: the welcome letter stands for every update so far: the newest due one counts as read, so no changelog follows tomorrow.
      h.storage.set(WELCOME_KEY, '1');
      if (letters[0]) markRead(letters[0].id);
    } else markRead(l.id);
    showLetter(l, false, welcome);
    const still = reduced();
    card.classList.toggle('letter-unfold', !still);
    card.classList.toggle('letter-fade', still);
    card.hidden = false;
    audio3d.sfx('click');
    audio3d.tune([[880, 30], [520, 40], [700, 50]]);
  }

  /** Quill flaps in, drops the letter and leaves; then the sealed letter waits for a tap. */
  function deliver(l: UpdateLetter, welcome: boolean): void {
    busy = true;
    gate = new Promise<void>((r) => (resolveGate = r));
    const env = el('button', 'letter-env');
    env.type = 'button';
    env.setAttribute('aria-label', 'A letter has arrived. Open it');
    env.title = 'A letter!';
    // LF1: one 44 px night disc (the seal inside, a candle dot), no caption pill; it follows the left column while it waits.
    const disc = el('span', 'letter-env-paper');
    disc.append(sealArt(l.seal, 2));
    // TESTER 4 DEC DAY #2: a new save starts on the castle square, so the WELCOME disc shows there too (updateLetter3d.css).
    if (welcome) env.classList.add('letter-env-welcome');
    env.append(disc);
    let place = 0;
    const open = (): void => {
      window.clearInterval(place);
      env.remove();
      unfold(l, welcome);
    };
    env.addEventListener('click', () => {
      if (env.classList.contains('letter-env-opening')) return;
      // R1: the disc pops (~120 ms), then the card slides in; reduced motion opens at once.
      if (reduced()) {
        open();
        return;
      }
      env.classList.add('letter-env-opening');
      window.setTimeout(open, 120);
    });
    const show = (): void => {
      h.ui.appendChild(env);
      placeEnv(env, h.ui);
      place = window.setInterval(() => placeEnv(env, h.ui), 500);
    };
    const still = reduced();
    if (still) {
      show();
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
      show();
      env.classList.add('letter-env-shown', 'letter-env-drop');
    }, 1500);
  }

  /** Call once on load: delivers the newest unread letter, or the welcome letter to a new save (unless off). */
  function check(): void {
    if (busy || isOff()) return;
    const pick = letterPick(letters, h.storage.get(READ_KEY), h.storage.get(WELCOME_KEY) === '1', h.saveAgeMs?.() ?? null);
    if (pick) deliver(pick.letter, pick.kind === 'welcome');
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
