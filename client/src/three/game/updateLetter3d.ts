// UPDATE LETTER (3D, owner 3 Dec): on load, when the newest letter (shared/data/updateLetters.json) is newer than the one this device last read,
// Quill the post-pigeon flaps in, drops a sealed letter and flies off; a tap unfolds it on a parchment card. Close (or the letter's end)
// stores the id. 'Past letters' = a little bundle: older letters stay readable. Settings > Controls has an off switch. The read id lives
// on the device (3D page storage), never in the save. Reduced motion = the letter just appears and unfolds without movement.
// `gate` resolves when no letter is waiting or showing; the welcome-back card waits for it (letter first, never both).

// LF1 (review 4 Dec #1): the waiting envelope is ONE 44 px night disc with a candle dot in the LEFT column under the guide lane (placed by
// placeEnv below), hidden while any panel, drawer, question or the emote wheel is open; a save younger than a day gets ONE welcome letter
// and no update letter (shared letterPick).
// MB-1..3 (13 Dec): Quill only flies once the disc can be SEEN (the guide hides it in the first steps: he used to fly past with no
// letter anywhere), he flies TO the disc (was: to the screen middle) and drops the letter into it; bird + letter are baked charms.
import { LETTER_BIRD, LETTER_WRITER, UPDATE_LETTERS, letterDay, letterNote, letterPick, lettersDue, pastLetters, type GameState, type UpdateLetter } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { audio3d } from '../audio/audio3d.ts';
import { bundleArt, sealArt } from './letterArt3d.ts';
import birdUrl from '../../assets/ui/icons/mail_bird.png';
import wingUrl from '../../assets/ui/icons/mail_wing.png';
import letterUrl from '../../assets/ui/icons/mail_letter.png';
import { scrollFade } from '../../ui/scrollFade.ts';
import { takeJustUpdated } from '../../pwa/pwaClient.ts';
import './updateLetter3d.css';

const READ_KEY = 'updateLetterRead';
const OFF_KEY = 'updateLettersOff';
const WELCOME_KEY = 'welcomeLetterRead';
/** U1: after an update reload the landed letter opens by itself after this pause (the drop is seen first). */
const AUTO_OPEN_MS = 700;

export interface UpdateLetter3dHooks {
  storage: SaveStorage;
  ui: HTMLElement;
  letters?: readonly UpdateLetter[];
  context: () => { state: GameState; at: number };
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

/** MB-1: the disc can really be seen (no guide / panel / place rule hides it, the tab is shown, it is on screen). */
function canSee(env: HTMLElement): boolean {
  if (!env.isConnected || document.visibilityState !== 'visible') return false;
  const cs = getComputedStyle(env);
  if (cs.display === 'none' || cs.visibility !== 'visible') return false;
  const r = env.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
}

/** A charm picture (baked PNG) for the bird and the letter. */
function img(src: string, cls: string): HTMLImageElement {
  const i = document.createElement('img');
  i.src = src;
  i.alt = '';
  i.className = cls;
  i.draggable = false;
  return i;
}

const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-03' -> '3 Dec 2026' for the date stamp (anything else is shown as it is). */
export function letterStamp(id: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:-(\d{2}))?$/.exec(id);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  if (!m || !month) return id;
  const date = `${Number(m[3])} ${month} ${m[1]}`;
  return m[4] ? `${date} \u00b7 ${Number(m[4])}` : date;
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
  // Reading from Settings is independent of the delivery, including a welcome still in its envelope.
  let browsing = false;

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
    if (browsing) {
      browsing = false;
      return;
    }
    busy = false;
    resolveGate();
  };

  /** One letter on the card. `past` adds a Back button instead of the bundle link. */
  function showLetter(l: UpdateLetter, past: boolean, welcome = false): void {
    const head = letterHead(badgeOf(sealArt(l.seal, 3)), welcome ? 'Welcome' : letterStamp(l.id), l.title);
    const body = el('div', 'letter-body');
    scrollFade(body);
    const note = letterNote(l, h.context());
    if (note) body.append(el('strong', '', 'Update'), el('p', 'letter-line', note), el('strong', '', 'Original letter'));
    body.append(...l.lines.map((t) => el('p', 'letter-line', t)));
    if (l.ps) body.append(el('p', 'letter-ps', l.ps));
    const sign = el('div', 'letter-sign');
    sign.append(el('div', 'letter-by', `With warm regards,\n${LETTER_WRITER}`));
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

  /** MB-2: Quill flies in from the right edge to the waiting disc, hovers over it, lets the letter fall in (onDrop) and flies off up-left. */
  function fly(env: HTMLElement, onDrop: () => void): void {
    const bird = el('div', 'letter-bird');
    bird.setAttribute('aria-hidden', 'true');
    bird.title = LETTER_BIRD;
    const carry = img(letterUrl, 'letter-carry');
    bird.append(img(wingUrl, 'letter-wing letter-wing-far'), carry, img(birdUrl, 'letter-bird-body'), img(wingUrl, 'letter-wing'));
    h.ui.append(bird);
    audio3d.sfx('uiOpen');
    const r = env.getBoundingClientRect();
    const bw = bird.offsetWidth || 64;
    // the letter hangs under his feet: hovering here puts it right over the disc
    const hx = Math.round(r.left + r.width / 2 - bw * 0.42);
    const hy = Math.round(r.top + r.height / 2 - bw * 1.02);
    const W = window.innerWidth;
    const at = (x: number, y: number, offset: number, easing = 'ease-in-out'): Keyframe => ({ transform: `translate(${Math.round(x)}px, ${Math.round(y)}px)`, offset, easing });
    const MS = 3200;
    const anim = bird.animate(
      [
        at(W + 24, hy + 50, 0, 'ease-out'),
        at((W + hx) / 2, hy - 46, 0.3, 'ease-in-out'),
        at(hx, hy, 0.52),
        at(hx, hy - 7, 0.6),
        at(hx, hy, 0.68, 'ease-in'),
        at(hx - 50, hy - 110, 0.84, 'linear'),
        at(-bw - 40, hy - 240, 1),
      ],
      { duration: MS, fill: 'forwards' },
    );
    window.setTimeout(() => {
      carry.classList.add('letter-carry-gone');
      onDrop();
    }, MS * 0.62);
    void anim.finished.then(() => bird.remove(), () => bird.remove());
  }

  /** The sealed letter waits in its disc; Quill brings it only once the disc can be seen (MB-1), and flies TO it (MB-2). */
  function deliver(l: UpdateLetter, welcome: boolean, autoOpen = false): void {
    busy = true;
    gate = new Promise<void>((r) => (resolveGate = r));
    const env = el('button', 'letter-env');
    env.type = 'button';
    env.setAttribute('aria-label', 'A letter has arrived. Open it');
    env.title = 'A letter!';
    // LF1: one 44 px night disc, no caption pill; it follows the left column while it waits. MB-3: the baked sealed letter inside.
    const disc = el('span', 'letter-env-paper');
    disc.append(img(letterUrl, 'letter-env-art'));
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
      if (!card.hidden || env.classList.contains('letter-env-opening') || env.classList.contains('letter-env-await')) return;
      // R1: the disc pops (~120 ms), then the card slides in; reduced motion opens at once.
      if (reduced()) {
        open();
        return;
      }
      env.classList.add('letter-env-opening');
      window.setTimeout(open, 120);
    });
    // In the layout from the start (so the guide / panel rules can hide it), but empty and untappable until Quill has brought it.
    env.classList.add('letter-env-shown', 'letter-env-await');
    h.ui.appendChild(env);
    placeEnv(env, h.ui);
    place = window.setInterval(() => placeEnv(env, h.ui), 500);
    const started = performance.now();
    let seen = 0;
    const watch = window.setInterval(() => {
      if (!env.isConnected) {
        window.clearInterval(watch);
        return;
      }
      if (performance.now() - started < 600) return;
      // two checks in a row: the disc stands still (the left column settles) before he aims at it
      seen = canSee(env) ? seen + 1 : 0;
      if (seen < 2) return;
      window.clearInterval(watch);
      const land = (): void => {
        env.classList.remove('letter-env-await');
        if (!reduced()) env.classList.add('letter-env-drop');
        // U1: the player reloaded from the 'New: <title>' chip: the letter that chip named opens by itself once it has landed.
        if (autoOpen) window.setTimeout(() => env.isConnected && env.click(), AUTO_OPEN_MS);
      };
      if (reduced()) land();
      else fly(env, land);
    }, 250);
  }

  /** Call once on load: delivers the newest unread letter, or the welcome letter to a new save (unless off). */
  function check(): void {
    const justUpdated = takeJustUpdated(); // read once, also when no letter waits (a fix without a letter)
    if (busy || isOff()) return;
    const pick = letterPick(letters, h.storage.get(READ_KEY), h.storage.get(WELCOME_KEY) === '1', h.saveAgeMs?.() ?? null);
    if (pick) deliver(pick.letter, pick.kind === 'welcome', justUpdated && pick.kind === 'update');
  }
  check();

  return {
    /** Resolves when no letter is waiting or open (the welcome-back card waits for it). */
    gate: (): Promise<void> => gate,
    pending: (): boolean => busy || browsing,
    /** Explicit reading works even with deliveries off. Never mark a delivery or the welcome as read here. */
    openNews(): boolean {
      const latest = letters[0];
      if (!latest) return false;
      if (!card.hidden || h.ui.querySelector('.letter-env-opening')) return true;
      browsing = true;
      showLetter(latest, false);
      card.hidden = false;
      return true;
    },
    off: (): boolean => isOff(),
    setOff(v: boolean): void {
      if (v) h.storage.set(OFF_KEY, '1');
      else h.storage.remove(OFF_KEY);
    },
  };
}
