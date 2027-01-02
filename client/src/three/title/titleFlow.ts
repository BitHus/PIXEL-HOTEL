// THE TITLE, WITHOUT THREE.JS (2 Jan, docs/NOTES.md FIRST LOAD 7): which title shows, Play, and the picture that stays until the game has
// something to show. The start script, the character maker and main.ts use this file; the moving 3D scene (title3d.ts) is a file of its own
// that only comes in where it does not hold up the game (titlePlan.ts). Everywhere else the photo of that scene in three.html is the title.
import './title3d.css';
import { pageSearch } from '../../api/pageQuery.ts';
import { readHints } from '../core/qualityStage3d.ts';
import { INTRO_TEXT } from './introText.ts';
import { LIVE_BY_MS, readLine, titlePlan } from './titlePlan.ts';
import { titleSound } from './titleSound.ts';

/** The last picture of the title stays while the game builds its first one (titleGone); after this long it goes anyway, ms. */
const STAY_MAX_MS = 8000;
const GONE_FADE_MS = 300;
/** One frame for the browser to put the last picture up before the game's start keeps it busy, ms. */
export const SETTLE_MS = 50;
/** WIDE_ASPECT of title3d.ts as a media query (also in three.html and startPicture.ts). */
const WIDE_QUERY = '(min-aspect-ratio: 5/4)';

const words = (): URLSearchParams => new URLSearchParams(pageSearch());

export function titleSkipped(): boolean {
  const q = words();
  return q.has('notitle') || q.has('e2e');
}

/** FIRST LOAD (coder 20 Dec): the title runs ONCE per page. The small start script (boot3d.ts) shows it while the game's code still loads;
 *  main.ts's own call then gets the same promise. */
let shown: Promise<void> | null = null;

/** Shows the title until Play (or a skip) and its play-out; resolves when the game may boot. `ready` (boot3d.ts) = the game's code is in:
 *  Play before that keeps the title on screen with the candle dots, never an empty page. */
export function runTitle3d(parent: HTMLElement = document.body, ready?: Promise<unknown>): Promise<void> {
  shown ??= showTitle(parent, ready);
  return shown;
}

/** The game has something to show (the character maker, the first frame of the tavern): the title's last picture fades away. */
let leave: (() => void) | null = null;
let stayTimer = 0;
/** The first picture takes longer to come (a start on the castle square): the last picture may stay this much longer from now, ms. */
export function titleStay(ms: number): void {
  if (!leave) return;
  window.clearTimeout(stayTimer);
  stayTimer = window.setTimeout(titleGone, ms);
}
export function titleGone(): void {
  window.clearTimeout(stayTimer);
  leave?.();
  leave = null;
}

/** The new player's character is made and the tavern is not there yet: the title's last picture comes back, until titleGone(). */
let comeBack: (() => void) | null = null;
export const titleWait = (): void => comeBack?.();

/** Both ways through Play keep the picture until the maker or the first room is ready. */
export function holdPicture(root: HTMLElement, parent: HTMLElement, cover?: HTMLElement): void {
  let removing = 0;
  const fade = (): void => {
    root.classList.add('coming');
    removing = window.setTimeout(() => root.remove(), GONE_FADE_MS);
  };
  comeBack = () => {
    if (leave) return;
    window.clearTimeout(removing);
    cover?.classList.remove('on');
    if (!root.isConnected) parent.appendChild(root);
    void root.offsetWidth; // from clear, so it fades in
    root.classList.remove('coming');
    leave = fade; // no longest stay here: the game's code may still be on its way (main.ts starts the clock)
  };
  leave = fade;
  titleStay(STAY_MAX_MS);
}

/** The dots and a quiet line where Play was; `late` = they come up only when the wait is long enough to notice. */
export function showWaiting(root: HTMLElement, tag: HTMLElement, late: boolean): void {
  const dots = waitDots();
  tag.textContent = INTRO_TEXT.opening;
  tag.setAttribute('role', 'status');
  tag.classList.remove('gone');
  root.append(dots, tag);
  if (late) for (const e of [dots, tag]) e.classList.add('late'); // the browser runs this by itself, also while the page is busy
}

/** Play in the title's own look (`early` = the button three.html already shows). */
export function playButton(early: HTMLButtonElement | null): HTMLButtonElement {
  const play = early ?? document.createElement('button');
  play.onclick = null;
  play.removeAttribute('id');
  play.className = 'title3d-play';
  play.type = 'button';
  play.textContent = INTRO_TEXT.play;
  return play;
}

/** INTRO POLISH: one short warm line above Play says what the game is. */
export function titleTag(): HTMLElement {
  const tag = document.createElement('div');
  tag.className = 'title3d-tag';
  tag.textContent = INTRO_TEXT.titleTag;
  return tag;
}

async function showTitle(parent: HTMLElement, ready?: Promise<unknown>): Promise<void> {
  const splash = document.getElementById('boot-splash');
  if (titleSkipped()) return splash?.remove();
  const early = document.getElementById('boot-play') as HTMLButtonElement | null;
  if (!splash || !early) return (await import('./title3d.ts')).showLiveTitle(parent, ready);
  // Play was already pressed while this script was loading. No renderer or second tap needed.
  if (early.disabled) return pressedEarly(splash, early, parent, ready);

  const plan = words().has('poster') ? 'live' : titlePlan(readHints(), readLine()); // ?poster: tools/title-poster.mjs photographs the scene
  if (plan === 'photo') return photoTitle(splash, early, parent, ready);
  // Play on the photo works meanwhile (three.html switches it off at the press).
  const pressed = new Promise<null>((ok) => early.addEventListener('click', () => ok(null), { once: true }));
  const late = plan === 'quick' ? new Promise<null>((ok) => window.setTimeout(ok, Math.max(0, LIVE_BY_MS - performance.now()), null)) : null;
  const scene = import('./title3d.ts').catch(() => null); // no line for it: the photo is a whole title too
  const live = await Promise.race([scene, pressed, ...(late ? [late] : [])]);
  if (early.disabled) return pressedEarly(splash, early, parent, ready);
  return live ? live.showLiveTitle(parent, ready) : photoTitle(splash, early, parent, ready);
}

/** Play was pressed on the bare start picture: its own dots show until the game's code is in. */
async function pressedEarly(splash: HTMLElement, early: HTMLElement, parent: HTMLElement, ready?: Promise<unknown>): Promise<void> {
  early.remove();
  splash.classList.add('title3d', 'gone');
  await ready;
  holdPicture(splash, parent);
}

/** The photo as the title: the live title's Play and line, at the same places, over the start picture. */
function photoTitle(splash: HTMLElement, early: HTMLButtonElement, parent: HTMLElement, ready?: Promise<unknown>): Promise<void> {
  const play = playButton(early);
  const tag = titleTag();
  splash.querySelector('.title3d-dots')?.remove();
  splash.classList.add('title3d');
  splash.append(tag);
  const wide = matchMedia(WIDE_QUERY);
  const turn = (): void => void splash.classList.toggle('wide', wide.matches);
  turn();
  wide.addEventListener('change', turn); // a phone that is turned
  play.focus({ preventScroll: true });
  return new Promise((resolve, reject) => {
    play.addEventListener('click', () => {
      play.disabled = true;
      play.classList.add('pressed');
      titleSound.coinBurst();
      titleSound.frog();
      showWaiting(splash, tag, false);
      Promise.resolve(ready).then(() => {
        play.remove();
        splash.classList.add('gone');
        holdPicture(splash, parent);
        setTimeout(resolve, SETTLE_MS);
      }, reject);
    }, { once: true });
  });
}

/** Three breathing candle dots where Play was (the same as in three.html's start picture, styled there). */
function waitDots(): HTMLElement {
  const dots = document.createElement('div');
  dots.className = 'title3d-dots';
  dots.setAttribute('aria-hidden', 'true');
  dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  return dots;
}
