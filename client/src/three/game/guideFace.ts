// THE GUIDE FROG'S FACE (artist 18 Dec, owner: "the tutorial frog is boring, no personality; bigger, full of character; never over buttons
// or order cards"): the guide card's round button (game/guideCard3d.ts) is the frog himself, a code-drawn pixel portrait (Endesga 32,
// 1 px dark warm outline, light from the top-left) in the lamplighter's acorn cap of the 3D frog (game/frogModel3d.ts). He blinks and
// glances about; when the card speaks (a new step, a cheer, the card opened) he TALKS and grows (small while you play, big while he
// talks: the card is his speech bubble); he beams and hops at what you do (a guest served, a tap loaded, a seed planted), looks
// worried at a 'no' toast. Small sounds through audio3d.frog. Look only: no guide logic, no step, no rule.
import { audio3d } from '../audio/audio3d.ts';
import { toastCue, watchToasts } from '../audio/uiCues3d.ts';
import { hex, reducedMotion } from '../kit.ts';
import { faceGrid, TONE, type FaceMood } from './guideFaceArt.ts';
import { GUIDE_EVENT, type GuideEventDetail } from './guideEvents3d.ts';
import './guideFace.css';

/** The guide events the frog beams at (a real thing done in the world; not walking or turning the view). */
const HAPPY_EVENTS = new Set(['guest_served', 'traveller_served', 'tap_loaded', 'plant_planted', 'turnip_planted', 'brew_started', 'brew_collected', 'dish_stocked', 'plant_harvested', 'fish_caught', 'splice_done', 'wall_piece_hung', 'tree_chopped']);
/** A reaction's ribbit at most this often (ms), so a busy tavern night is not a frog choir; a step's cheer always croaks. */
const REACT_SOUND_GAP_MS = 20_000;

export interface GuideFace {
  readonly el: HTMLElement;
  /** A step was finished: beam, hop, a happy ribbit, then talk the next step in. */
  cheer(): void;
  /** The card opened by the player: a hello. */
  hello(): void;
  /** Big while he talks (the card speaks or is open), small while you play. */
  setBig(on: boolean): void;
}

export function createGuideFace(textEl: HTMLElement): GuideFace {
  const el = document.createElement('span');
  el.className = 'g2-frog';
  el.setAttribute('aria-hidden', 'true');
  const cv = document.createElement('canvas');
  const first = faceGrid('idle');
  cv.width = first[0]!.length;
  cv.height = first.length;
  el.style.setProperty('--fw', String(cv.width));
  el.style.setProperty('--fh', String(cv.height));
  el.appendChild(cv);
  const ctx = cv.getContext('2d');
  let drawn = '';
  const paint = (mood: FaceMood, look: -1 | 0 | 1): void => {
    const key = `${mood}${look}`;
    if (key === drawn || !ctx) return;
    drawn = key;
    ctx.clearRect(0, 0, cv.width, cv.height);
    faceGrid(mood, look).forEach((row, y) => [...row].forEach((ch, x) => {
      const t = TONE[ch];
      if (!t) return;
      ctx.fillStyle = hex(t);
      ctx.fillRect(x, y, 1, 1);
    }));
  };

  let mood: FaceMood = 'idle';
  let moodUntil = 0;
  let talkUntil = 0;
  let look: -1 | 0 | 1 = 0;
  let blinkAt = performance.now() + 2500;
  let lookAt = performance.now() + 4000;
  let lastReactSound = -Infinity;
  const pulse = (cls: string): void => {
    if (reducedMotion()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };
  // One cheap timer (8 a second) and only while the button is on screen; the canvas repaints only when the face changes.
  const tick = (): void => {
    const now = performance.now();
    if (!el.isConnected || el.offsetParent === null) return;
    let m: FaceMood = now < moodUntil ? mood : 'idle';
    if (m === 'idle' && now < talkUntil) m = Math.floor(now / 140) % 2 === 0 ? 'talk' : 'idle';
    if (m === 'idle' && now >= blinkAt) {
      m = 'blink';
      if (now >= blinkAt + 140) blinkAt = now + 2200 + Math.random() * 2600;
    }
    if (now >= lookAt) {
      look = look !== 0 ? 0 : Math.random() < 0.5 ? -1 : 1;
      lookAt = now + (look === 0 ? 2500 + Math.random() * 3500 : 700 + Math.random() * 500);
    }
    el.classList.toggle('talking', now < talkUntil);
    paint(m, look);
  };
  paint('idle', 0);
  window.setInterval(tick, 125);

  const setMood = (m: FaceMood, ms: number): void => {
    mood = m;
    moodUntil = performance.now() + ms;
    tick();
  };
  const talk = (ms: number): void => {
    talkUntil = Math.max(talkUntil, performance.now() + (reducedMotion() ? Math.min(ms, 500) : ms));
  };

  // He reads his line out: a new line on the card = a few mouth flaps (at reading pace, capped).
  let lastLine = textEl.textContent ?? '';
  new MutationObserver(() => {
    const line = textEl.textContent ?? '';
    if (line === lastLine) return;
    lastLine = line;
    talk(Math.min(1800, 500 + line.length * 28));
  }).observe(textEl, { childList: true, characterData: true, subtree: true });

  window.addEventListener(GUIDE_EVENT, (e) => {
    const name = (e as CustomEvent<GuideEventDetail>).detail?.name ?? '';
    if (!HAPPY_EVENTS.has(name) || el.offsetParent === null) return;
    setMood('happy', 1100);
    pulse('hop');
    const now = performance.now();
    if (now - lastReactSound >= REACT_SOUND_GAP_MS) {
      lastReactSound = now;
      audio3d.frog('happy');
    }
  });
  watchToasts((text) => {
    if (el.offsetParent === null || toastCue(text) !== 'error') return;
    setMood('oops', 1300);
    pulse('shake');
  });

  return {
    el,
    cheer() {
      setMood('happy', 1200);
      pulse('hop');
      lastReactSound = performance.now();
      audio3d.frog('happy');
    },
    hello() {
      talk(700);
      pulse('hop');
      audio3d.frog('hello');
    },
    setBig(on) {
      el.classList.toggle('big', on);
    },
  };
}
